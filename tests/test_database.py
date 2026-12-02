"""Isolated persistence contract checks: no configured Mongo server is contacted."""

from datetime import datetime, timezone

import mongomock
import pytest
from bson import ObjectId
from flask import Flask
from pymongo.errors import DuplicateKeyError

from zentail.database import DatabaseUnavailable, ensure_indexes, get_db, init_db, migration_plan
from zentail.repositories import parse_document_id, serialize_document


def database_app():
    app = Flask(__name__)
    app.config["DATABASE"] = mongomock.MongoClient(tz_aware=True).zentail
    init_db(app)
    return app, app.config["DATABASE"]


def appointment(**overrides):
    return dict(
        email="person@example.com",
        clinic_name="Clinic",
        date="2027-01-05",
        time="09:00",
        status="pending",
        active=True,
        consulted=False,
        cancelled=False,
        **overrides,
    )


def test_database_injection_and_missing_configuration():
    app, db = database_app()
    with app.app_context():
        assert get_db() is db
    unconfigured = Flask(__name__)
    init_db(unconfigured)
    with unconfigured.app_context(), pytest.raises(DatabaseUnavailable):
        get_db()


def test_migration_preflights_all_records_before_writing():
    app, db = database_app()
    db.users.insert_many([{"email": " Person@example.com "}, {"email": "person@example.com"}])
    result = app.test_cli_runner().invoke(args=["migrate-db"])
    assert result.exit_code != 0
    assert db.users.find_one()["email"] == " Person@example.com "


def test_cli_dry_run_normalizes_legacy_dates_without_writing():
    app, db = database_app()
    db.users.insert_one({"email": " PERSON@example.com "})
    db.appointments.insert_one(
        {
            "email": " PERSON@example.com ",
            "clinic_name": " Clinic ",
            "datetime": datetime(2027, 1, 5, 9),
            "status": "Cancelled",
        }
    )
    result = app.test_cli_runner().invoke(args=["migrate-db", "--dry-run"])
    assert result.exit_code == 0, result.output
    assert "2 record(s) would be normalized" in result.output
    assert db.users.find_one()["email"] == " PERSON@example.com "
    result = app.test_cli_runner().invoke(args=["migrate-db"])
    assert result.exit_code == 0, result.output
    record = db.appointments.find_one()
    assert record["email"] == "person@example.com"
    assert (record["date"], record["time"]) == ("2027-01-05", "09:00")
    assert record["status"] == "cancelled" and record["active"] is False
    assert not migration_plan(db)
    assert app.test_cli_runner().invoke(args=["init-db"]).exit_code == 0


def test_index_prevents_same_user_double_booking_but_allows_other_users():
    _, db = database_app()
    ensure_indexes(db)
    db.appointments.insert_one(appointment())
    with pytest.raises(DuplicateKeyError):
        db.appointments.insert_one(appointment())
    other = appointment()
    other["email"] = "other@example.com"
    db.appointments.insert_one(other)
    cancelled = appointment()
    cancelled.update(status="cancelled", active=False, cancelled=True)
    db.appointments.insert_one(cancelled)


def test_duplicate_legacy_active_slots_fail_preflight():
    _, db = database_app()
    first = appointment()
    second = appointment()
    second["time"] = "09:00 AM"
    db.appointments.insert_many([first, second])
    with pytest.raises(ValueError, match="Duplicate active appointments"):
        migration_plan(db)


def test_legacy_numeric_ids_and_digit_only_objectids():
    assert parse_document_id("42") == 42
    assert parse_document_id("123456789012345678901234") == ObjectId("123456789012345678901234")
    for invalid in (True, {}, [], None, "invalid", "-1", -1, 2**64, str(2**64)):
        with pytest.raises(ValueError):
            parse_document_id(invalid)


def test_serialization_does_not_mutate_documents():
    oid = ObjectId()
    document = {"_id": oid, "created_at": datetime(2027, 1, 5), "nested": [oid]}
    serialized = serialize_document(document)
    assert serialized["_id"] == str(oid)
    assert serialized["created_at"] == datetime(2027, 1, 5, tzinfo=timezone.utc).isoformat()
    assert serialized["nested"] == [str(oid)]
    assert document["_id"] is oid


def test_consultation_does_not_silently_complete_legacy_booking():
    _, db = database_app()
    record = appointment()
    record.update(status="confirmed", consulted=True)
    db.appointments.insert_one(record)
    assert migration_plan(db) == []
