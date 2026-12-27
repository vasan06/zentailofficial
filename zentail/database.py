"""SQLAlchemy-backed persistence with a small document-style route adapter."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from types import SimpleNamespace
from uuid import uuid4

import click
from flask import current_app
from flask.cli import with_appcontext
from sqlalchemy import (
    JSON,
    Boolean,
    Column,
    DateTime,
    Float,
    Index,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    and_,
    create_engine,
    event,
    func,
    select,
    true,
)
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.pool import StaticPool


class DatabaseError(Exception):
    """A persistence operation failed."""


class DatabaseUnavailable(DatabaseError):
    pass


class DuplicateKeyError(DatabaseError):
    pass


metadata = MetaData()


def _table(name, fields):
    return Table(
        name,
        metadata,
        Column("id", String(36), primary_key=True),
        *(Column(field, kind) for field, kind in fields.items()),
        Column("extra", JSON, nullable=False, default=dict),
    )


users = _table(
    "users",
    {
        "email": String(254),
        "name": String(100),
        "role": String(20),
        "password_hash": Text,
        "firebase_uid": String(256),
        "disabled": Boolean,
        "created_at": DateTime(timezone=True),
    },
)
products = _table(
    "products",
    {
        "name": String(200),
        "category": String(200),
        "type": String(200),
        "brand": String(200),
        "unit": String(200),
        "price": Float,
        "quantity": Float,
        "image": Text,
        "created_at": DateTime(timezone=True),
    },
)
breeds = _table(
    "breeds",
    {
        "name": String(200),
        "species": String(200),
        "purpose": String(200),
        "lifespan": String(200),
        "about": Text,
        "image": Text,
        "created_at": DateTime(timezone=True),
    },
)
appointments = _table(
    "appointments",
    {
        "email": String(254),
        "clinic_name": String(200),
        "date": String(10),
        "time": String(5),
        "status": String(20),
        "active": Boolean,
        "cancelled": Boolean,
        "consulted": Boolean,
        "owner_name": String(200),
        "pet_name": String(200),
        "pet_type": String(200),
        "breed": String(200),
        "contact": String(40),
        "reason": Text,
        "cancel_reason": Text,
        "created_at": DateTime(timezone=True),
        "updated_at": DateTime(timezone=True),
        "confirmed_at": DateTime(timezone=True),
        "completed_at": DateTime(timezone=True),
    },
)
analytics_visits = _table(
    "analytics_visits",
    {
        "page": String(500),
        "timestamp": DateTime(timezone=True),
    },
)
analytics_events = _table(
    "analytics_events",
    {
        "event_type": String(200),
        "label": String(200),
        "page": String(200),
        "timestamp": DateTime(timezone=True),
    },
)
# Preserve legacy operational records even though current routes no longer query them.
vet_locations = _table("vet_locations", {})
counters = _table("counters", {})
Index("user_email_unique", func.lower(users.c.email), unique=True)
Index(
    "active_user_slot_unique",
    appointments.c.email,
    appointments.c.clinic_name,
    appointments.c.date,
    appointments.c.time,
    unique=True,
    postgresql_where=appointments.c.active.is_(True),
    sqlite_where=appointments.c.active.is_(True),
)
Index("appointments_email_created_at", appointments.c.email, appointments.c.created_at)
Index("breeds_name", breeds.c.name)
Index("visits_timestamp", analytics_visits.c.timestamp)
Index("events_timestamp", analytics_events.c.timestamp)
TABLES = {table.name: table for table in metadata.tables.values()}


# Only the tables above are legacy MongoDB import targets. Keep the studio and
# its inbox out of that adapter so imports cannot replace editorial records.
pet_profiles = Table(
    "pet_profiles",
    metadata,
    Column("id", String(36), primary_key=True),
    Column("owner", String(36), nullable=False, index=True),
    Column("data", JSON, nullable=False),
)
studio_content = Table(
    "studio_content",
    metadata,
    Column("position", Integer, primary_key=True),
    Column("id", String(36), nullable=False, unique=True),
    Column("kind", String(20), nullable=False),
    Column("data", JSON, nullable=False),
)
contact_messages = Table(
    "contact_messages",
    metadata,
    Column("id", String(36), primary_key=True),
    Column("name", String(100), nullable=False),
    Column("email", String(254), nullable=False),
    Column("message", Text, nullable=False),
    Column("created_at", DateTime(timezone=True), nullable=False, index=True),
)
studio_audit = Table(
    "studio_audit",
    metadata,
    Column("id", String(36), primary_key=True),
    Column("actor", String(254), nullable=False),
    Column("action", String(20), nullable=False),
    Column("kind", String(20), nullable=False),
    Column("record_id", String(36), nullable=False),
    Column("created_at", DateTime(timezone=True), nullable=False, index=True),
)


@event.listens_for(studio_content, "after_create")
def _seed_studio(table, connection, **_):
    """Seed once with the schema. Re-running init-db preserves edits and deletions."""
    from .routes.studio import COLLECTIONS, validate_content

    root = Path(__file__).parent / "content"
    rows = []
    for kind in ("site", *COLLECTIONS):
        initial = json.loads((root / f"{kind}.json").read_text(encoding="utf-8"))
        for doc in [initial] if kind == "site" else initial:
            record_id = "site" if kind == "site" else str(uuid4())
            rows.append({"kind": kind, "id": record_id, "data": validate_content(kind, doc)})
    connection.execute(table.insert(), rows)


def _db_error(exc):
    if isinstance(exc, IntegrityError):
        raise DuplicateKeyError("A unique constraint was violated") from exc
    raise DatabaseError("Database operation failed") from exc


def _document(row):
    values = dict(row._mapping)
    extra = values.pop("extra") or {}
    values["_id"] = values.pop("id")
    for key, value in values.items():
        if isinstance(value, datetime) and value.tzinfo is None:
            values[key] = value.replace(tzinfo=timezone.utc)
    return {**{k: v for k, v in values.items() if v is not None}, **extra}


def _values(table, doc):
    known = set(table.c.keys()) - {"id", "extra"}
    values = {key: value for key, value in doc.items() if key in known}
    if table.name in {"users", "appointments"} and isinstance(values.get("email"), str):
        values["email"] = values["email"].strip().lower()
    values["extra"] = {key: value for key, value in doc.items() if key not in known | {"_id"}}
    return values


def _where(table, query):
    clauses = []
    for key, expected in (query or {}).items():
        column = table.c.get("id" if key == "_id" else key)
        if column is None:
            raise ValueError(f"Unsupported query field: {key}")
        if isinstance(expected, dict):
            for op, value in expected.items():
                if op == "$ne":
                    clauses.append(column.is_distinct_from(value))
                elif op == "$gte":
                    clauses.append(column >= value)
                else:
                    raise ValueError(f"Unsupported query operator: {op}")
        elif expected is None:
            clauses.append(column.is_(None))
        else:
            clauses.append(column == expected)
    return and_(*clauses) if clauses else true()


class Cursor:
    def __init__(self, docs):
        self.docs = docs

    def sort(self, key, direction=1):
        self.docs.sort(key=lambda doc: (doc.get(key) is None, doc.get(key)), reverse=direction < 0)
        return self

    def __iter__(self):
        return iter(self.docs)


class Collection:
    def __init__(self, engine, table):
        self.engine, self.table = engine, table

    def find(self, query=None):
        try:
            with self.engine.connect() as conn:
                docs = [
                    _document(row)
                    for row in conn.execute(select(self.table).where(_where(self.table, query)))
                ]
            return Cursor(docs)
        except SQLAlchemyError as exc:
            _db_error(exc)

    def find_one(self, query=None):
        return next(iter(self.find(query)), None)

    def count_documents(self, query):
        try:
            with self.engine.connect() as conn:
                return conn.execute(
                    select(func.count()).select_from(self.table).where(_where(self.table, query))
                ).scalar_one()
        except SQLAlchemyError as exc:
            _db_error(exc)

    def insert_one(self, doc):
        identifier = str(doc.get("_id") or uuid4())
        values = _values(self.table, doc)
        values["id"] = identifier
        try:
            with self.engine.begin() as conn:
                conn.execute(self.table.insert().values(**values))
        except SQLAlchemyError as exc:
            _db_error(exc)
        doc["_id"] = identifier
        return SimpleNamespace(inserted_id=identifier)

    def update_one(self, query, update):
        if set(update) != {"$set"}:
            raise ValueError("Only $set updates are supported")
        patch = update["$set"]
        try:
            with self.engine.begin() as conn:
                row = conn.execute(
                    select(self.table).where(_where(self.table, query)).limit(1)
                ).first()
                if row is None:
                    return SimpleNamespace(matched_count=0, modified_count=0)
                before = _document(row)
                values = _values(self.table, {**before, **patch})
                result = conn.execute(
                    self.table.update()
                    .where(and_(self.table.c.id == before["_id"], _where(self.table, query)))
                    .values(**values)
                )
                return SimpleNamespace(
                    matched_count=result.rowcount, modified_count=result.rowcount
                )
        except SQLAlchemyError as exc:
            _db_error(exc)

    def delete_one(self, query):
        try:
            with self.engine.begin() as conn:
                row = conn.execute(
                    select(self.table.c.id).where(_where(self.table, query)).limit(1)
                ).first()
                if row is None:
                    return SimpleNamespace(deleted_count=0)
                result = conn.execute(self.table.delete().where(self.table.c.id == row.id))
                return SimpleNamespace(deleted_count=result.rowcount)
        except SQLAlchemyError as exc:
            _db_error(exc)

    def aggregate(self, pipeline):
        if not pipeline or "$group" not in pipeline[0]:
            raise ValueError("Aggregation must begin with $group")
        group = pipeline[0]["$group"]
        if group.get("count") != {"$sum": 1}:
            raise ValueError("Unsupported aggregation accumulator")
        key_spec = group["_id"]
        names = list(key_spec) if isinstance(key_spec, dict) else None
        paths = list(key_spec.values()) if names else [key_spec]
        if any(not isinstance(path, str) or not path.startswith("$") for path in paths):
            raise ValueError("Unsupported aggregation key")
        columns = [self.table.c[path[1:]] for path in paths]
        query = select(*columns, func.count().label("count")).group_by(*columns)
        for stage in pipeline[1:]:
            if "$sort" in stage:
                field, direction = next(iter(stage["$sort"].items()))
                if field != "count":
                    raise ValueError("Unsupported aggregation sort")
                query = query.order_by(func.count().desc() if direction < 0 else func.count().asc())
            elif "$limit" in stage:
                query = query.limit(stage["$limit"])
            else:
                raise ValueError("Unsupported aggregation stage")
        try:
            with self.engine.connect() as conn:
                rows = conn.execute(query).all()
        except SQLAlchemyError as exc:
            _db_error(exc)
        return [
            {"_id": dict(zip(names, row[: len(columns)])) if names else row[0], "count": row[-1]}
            for row in rows
        ]


class Database:
    def __init__(self, engine):
        self.engine = engine
        for name, table in TABLES.items():
            setattr(self, name, Collection(engine, table))

    def __getitem__(self, name):
        return getattr(self, name)


def get_db():
    database = current_app.extensions.get("zentail_db")
    if database is None:
        raise DatabaseUnavailable("Database is not configured")
    return database


def init_db(app):
    url = app.config.get("DATABASE_URL") or app.config.get("DATABASE")
    local_fallback = not url and app.config.get("LOCAL_DEVELOPMENT")
    if local_fallback:
        local_path = Path(
            app.config.get("LOCAL_DB_PATH") or Path(app.instance_path) / "zentail-dev.sqlite3"
        )
        local_path.parent.mkdir(parents=True, exist_ok=True)
        url = f"sqlite:///{local_path}"
    if url:
        if not isinstance(url, str):
            raise ValueError("DATABASE_URL must be a SQLAlchemy URL")
        options = {"pool_pre_ping": True}
        if url in ("sqlite://", "sqlite:///:memory:"):
            options.update(connect_args={"check_same_thread": False}, poolclass=StaticPool)
        engine = create_engine(url, **options)
        app.extensions["zentail_db"] = Database(engine)
        if local_fallback:
            metadata.create_all(engine)
            app.logger.warning(
                "Using local SQLite database at %s; configure DATABASE_URL for PostgreSQL",
                local_path,
            )
    app.cli.add_command(init_db_command)


@click.command("init-db")
@with_appcontext
def init_db_command():
    """Create relational tables and indexes (no destructive migration)."""
    try:
        metadata.create_all(get_db().engine)
    except SQLAlchemyError as exc:
        raise click.ClickException("Database schema initialization failed") from exc
    click.echo("Database schema is ready.")
