"""Persistence contract checks against isolated SQL databases."""

import os
from datetime import datetime, timezone
from uuid import UUID, uuid4

import pytest
from flask import Flask

from zentail.database import (
    DatabaseUnavailable,
    DuplicateKeyError,
    get_db,
    init_db,
    metadata,
)
from zentail.repositories import parse_document_id, serialize_document


def appointment(**overrides):
    return {
        "email": "person@example.com",
        "clinic_name": "Clinic",
        "date": "2027-01-05",
        "time": "09:00",
        "status": "pending",
        "active": True,
        "consulted": False,
        "cancelled": False,
        **overrides,
    }


def test_database_injection_and_missing_configuration(tmp_path):
    app = Flask(__name__)
    app.config["DATABASE_URL"] = f"sqlite:///{tmp_path / 'contract.sqlite3'}"
    init_db(app)
    with app.app_context():
        assert get_db() is app.extensions["zentail_db"]
    unconfigured = Flask(__name__)
    init_db(unconfigured)
    with unconfigured.app_context(), pytest.raises(DatabaseUnavailable):
        get_db()


def test_cli_creates_schema_and_is_idempotent(app, db):
    runner = app.test_cli_runner()
    assert runner.invoke(args=["init-db"]).exit_code == 0
    db.users.insert_one({"email": "person@example.com"})
    assert runner.invoke(args=["init-db"]).exit_code == 0
    assert db.users.count_documents({"email": "person@example.com"}) == 1


def test_user_email_uniqueness_is_case_insensitive(db):
    db.users.insert_one({"email": "person@example.com"})
    with pytest.raises(DuplicateKeyError):
        db.users.insert_one({"email": "PERSON@example.com"})


def test_index_prevents_same_user_double_booking_but_allows_other_users(db):
    db.appointments.insert_one(appointment())
    with pytest.raises(DuplicateKeyError):
        db.appointments.insert_one(appointment())
    db.appointments.insert_one(appointment(email="other@example.com"))
    db.appointments.insert_one(appointment(status="cancelled", active=False, cancelled=True))


def test_generated_ids_are_canonical_uuids(db):
    identifier = db.products.insert_one({"name": "Food"}).inserted_id
    assert identifier == str(UUID(identifier))
    assert db.products.find_one({"_id": identifier})["name"] == "Food"


def test_legacy_numeric_ids_and_uuids():
    identifier = str(uuid4())
    assert parse_document_id(identifier) == identifier
    assert parse_document_id("42") == "42"
    for invalid in (True, {}, [], None, "invalid", "-1", -1, 2**64, str(2**64)):
        with pytest.raises(ValueError):
            parse_document_id(invalid)


def test_serialization_does_not_mutate_documents():
    identifier = uuid4()
    document = {"_id": identifier, "created_at": datetime(2027, 1, 5), "nested": [identifier]}
    serialized = serialize_document(document)
    assert serialized["_id"] == str(identifier)
    assert serialized["created_at"] == datetime(2027, 1, 5, tzinfo=timezone.utc).isoformat()
    assert serialized["nested"] == [str(identifier)]
    assert document["_id"] is identifier


@pytest.mark.skipif(not os.getenv("TEST_POSTGRES_URL"), reason="isolated PostgreSQL URL not supplied")
def test_postgres_ddl_and_partial_unique_constraint():
    """Run only against an explicitly supplied disposable test database."""
    from sqlalchemy import create_engine, inspect, text
    from sqlalchemy.engine import make_url

    url = os.environ["TEST_POSTGRES_URL"]
    parsed = make_url(url)
    assert parsed.get_backend_name() == "postgresql"
    assert parsed.database == "zentail", "Expected the disposable zentail test database"
    engine = create_engine(url)
    try:
        metadata.create_all(engine)
        assert {"users", "appointments", "products"}.issubset(inspect(engine).get_table_names())
        with engine.connect() as conn:
            indexes = conn.execute(text("SELECT indexdef FROM pg_indexes WHERE tablename = 'appointments'"))
            assert any("WHERE (active IS TRUE)" in row[0] for row in indexes)
    finally:
        engine.dispose()
