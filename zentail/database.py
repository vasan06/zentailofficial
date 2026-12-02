"""Application-scoped Mongo access and explicit, non-destructive schema setup.

Run ``flask migrate-db`` on a backed-up database before ``flask init-db``.
No connection checks or database writes happen during application import.
"""

from datetime import datetime

import click
from flask import current_app
from flask.cli import with_appcontext
from pymongo import ASCENDING, MongoClient
from pymongo.errors import PyMongoError


class DatabaseUnavailable(PyMongoError):
    pass


def get_db():
    database = current_app.extensions.get("zentail_db")
    if database is None:
        raise DatabaseUnavailable("Database is not configured")
    return database


def init_db(app):
    database = app.config.get("DATABASE")
    if database is None and app.config.get("MONGO_URI"):
        client = MongoClient(
            app.config["MONGO_URI"],
            connect=False,
            tz_aware=True,
            serverSelectionTimeoutMS=app.config.get("MONGO_TIMEOUT_MS", 5000),
        )
        app.extensions["zentail_mongo_client"] = client
        database = client[app.config.get("MONGO_DB_NAME", "zentail_products_db")]
    app.extensions["zentail_db"] = database
    app.cli.add_command(init_db_command)
    app.cli.add_command(migrate_db_command)


def _normalise_appointment(doc):
    status = str(doc.get("status", "pending")).lower()
    if doc.get("cancelled") or status == "cancelled":
        status = "cancelled"
    elif status == "completed":
        status = "completed"
    if status not in {"pending", "confirmed", "completed", "cancelled"}:
        raise ValueError("Unrecognised appointment status; review legacy records")
    legacy_datetime = doc.get("datetime")
    raw_time = str(
        doc.get("time")
        or (legacy_datetime.strftime("%H:%M") if isinstance(legacy_datetime, datetime) else "")
    ).strip()
    for fmt in ("%H:%M", "%I:%M %p"):
        try:
            slot_time = datetime.strptime(raw_time, fmt).strftime("%H:%M")
            break
        except ValueError:
            pass
    else:
        raise ValueError("Invalid legacy appointment time; review records before migration")
    raw_date = doc.get("date") or legacy_datetime
    slot_date = (
        raw_date.strftime("%Y-%m-%d") if isinstance(raw_date, datetime) else str(raw_date or "")
    )
    try:
        slot_date = datetime.strptime(slot_date, "%Y-%m-%d").strftime("%Y-%m-%d")
    except ValueError as exc:
        raise ValueError(
            "Invalid legacy appointment date; review records before migration"
        ) from exc
    email = str(doc.get("email", "")).strip().lower()
    clinic = str(doc.get("clinic_name", "")).strip()
    if not email or not clinic:
        raise ValueError("Missing legacy appointment email or clinic")
    return {
        "email": email,
        "clinic_name": clinic,
        "date": slot_date,
        "time": slot_time,
        "status": status,
        "active": status in {"pending", "confirmed"},
        "consulted": status == "completed"
        or (status == "confirmed" and doc.get("consulted") is True),
        "cancelled": status == "cancelled",
    }


def migration_plan(database):
    """Preflight the entire migration before writing; never merge/delete records."""
    updates, emails, slots = [], set(), set()
    for doc in database.users.find():
        email = str(doc.get("email", "")).strip().lower()
        if not email or email in emails:
            raise ValueError("Missing or duplicate normalized user emails; resolve manually")
        emails.add(email)
        if doc.get("email") != email:
            updates.append(("users", doc["_id"], {"email": email}))
    for doc in database.appointments.find():
        patch = _normalise_appointment(doc)
        if patch["active"]:
            key = tuple(patch[field] for field in ("email", "clinic_name", "date", "time"))
            if key in slots:
                raise ValueError(
                    "Duplicate active appointments for one user and slot; resolve manually"
                )
            slots.add(key)
        if any(doc.get(key) != value for key, value in patch.items()):
            updates.append(("appointments", doc["_id"], patch))
    return updates


def ensure_indexes(database):
    if migration_plan(database):
        raise ValueError("Legacy normalization required: run flask migrate-db first")
    database.users.create_index("email", unique=True, name="user_email_unique")
    database.appointments.create_index(
        [(field, ASCENDING) for field in ("email", "clinic_name", "date", "time")],
        unique=True,
        partialFilterExpression={"active": True},
        name="active_user_slot_unique",
    )
    database.appointments.create_index([("email", ASCENDING), ("created_at", -1)])
    database.breeds.create_index("name")
    database.analytics_visits.create_index("timestamp")
    database.analytics_events.create_index("timestamp")


@click.command("init-db")
@with_appcontext
def init_db_command():
    """Preflight existing data and create indexes. Run with application writes paused."""
    try:
        ensure_indexes(get_db())
    except (ValueError, PyMongoError) as exc:
        raise click.ClickException(
            "Database initialization failed; check connectivity and legacy data. "
            + (str(exc) if isinstance(exc, ValueError) else "")
        ) from exc
    click.echo("Database indexes are ready.")


@click.command("migrate-db")
@click.option("--dry-run", is_flag=True, help="Preflight and report changes without writing.")
@with_appcontext
def migrate_db_command(dry_run):
    """Normalize legacy data without deleting records. Back up and pause writes first."""
    try:
        database = get_db()
        updates = migration_plan(database)
        if not dry_run:
            for collection, identifier, patch in updates:
                database[collection].update_one({"_id": identifier}, {"$set": patch})
        click.echo(
            f"{len(updates)} record(s) {'would be normalized' if dry_run else 'normalized'}."
        )
    except (ValueError, PyMongoError) as exc:
        raise click.ClickException(
            "Migration failed; check connectivity and legacy data. "
            + (str(exc) if isinstance(exc, ValueError) else "")
        ) from exc
