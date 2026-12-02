"""One-time import preflight and atomicity checks without a MongoDB server."""

from datetime import datetime, timezone

import pytest
from sqlalchemy import create_engine, func, select

from zentail.database import TABLES, metadata
from zentail.mongo_import import ImportValidationError, import_rows, prepare_rows


class SourceCollection:
    def __init__(self, records):
        self.records = records

    def find(self, query):
        assert query == {}
        return iter(self.records)


def source(**collections):
    return {name: SourceCollection(collections.get(name, [])) for name in TABLES}


def test_import_preserves_ids_and_normalizes_email():
    rows = prepare_rows(source(users=[{'_id': 17, 'email': ' User@Example.Com ', 'profile': {'a': 1}}]))
    engine = create_engine('sqlite://')
    metadata.create_all(engine)
    import_rows(engine, rows)
    with engine.connect() as connection:
        record = connection.execute(select(TABLES['users'])).one()
    assert record.id == '17'
    assert record.email == 'user@example.com'
    assert record.extra == {'profile': {'a': 1}}
    with pytest.raises(ImportValidationError, match='not empty'):
        import_rows(engine, rows)


def test_duplicate_normalized_email_fails_preflight():
    with pytest.raises(ImportValidationError, match='Duplicate normalized user email'):
        prepare_rows(source(users=[
            {'_id': 'a', 'email': 'X@EXAMPLE.COM'},
            {'_id': 'b', 'email': ' x@example.com '},
        ]))


def test_duplicate_active_slot_fails_preflight():
    slot = {'email': 'A@EXAMPLE.COM', 'clinic_name': 'Clinic', 'date': '2026-12-03', 'time': '09:00 AM', 'status': 'PENDING'}
    with pytest.raises(ImportValidationError, match='Duplicate active user appointment slot'):
        prepare_rows(source(appointments=[{'_id': 'a', **slot}, {'_id': 'b', **slot}]))


def test_import_rolls_back_all_tables_on_target_constraint_failure():
    rows = prepare_rows(source(users=[{'_id': 'a', 'email': 'a@example.com'}], products=[{'_id': 'b', 'name': 'Food'}]))
    engine = create_engine('sqlite://')
    metadata.create_all(engine)
    # Simulate a target-side integrity failure after the user insert.
    from sqlalchemy import event
    @event.listens_for(engine, 'before_cursor_execute')
    def fail_product_insert(conn, cursor, statement, parameters, context, executemany):
        if statement.startswith('INSERT INTO products'):
            raise RuntimeError('simulated failure')
    with pytest.raises(RuntimeError, match='simulated failure'):
        import_rows(engine, rows)
    with engine.connect() as connection:
        assert connection.execute(select(func.count()).select_from(TABLES['users'])).scalar_one() == 0


def test_legacy_appointment_normalization():
    rows = prepare_rows(source(appointments=[{
        '_id': 'abcdef123456abcdef123456', 'email': ' OWNER@EXAMPLE.COM ',
        'clinic_name': 'Clinic', 'date': '2026-12-03', 'time': '09:00 PM',
        'status': 'Approved', 'phone': '12345',
    }]))
    row = rows['appointments'][0]
    assert row['id'] == 'abcdef123456abcdef123456'
    assert row['email'] == 'owner@example.com'
    assert row['time'] == '21:00'
    assert row['status'] == 'confirmed'
    assert row['active'] is True
    assert row['contact'] == '12345'


def test_datetime_only_appointment_and_unknown_status():
    base = {'_id': 'legacy', 'email': 'owner@example.com', 'clinic_name': 'Clinic',
            'datetime': datetime(2026, 12, 3, 9, 30, tzinfo=timezone.utc)}
    row = prepare_rows(source(appointments=[dict(base, status='pending')]))['appointments'][0]
    assert (row['date'], row['time']) == ('2026-12-03', '09:30')
    with pytest.raises(ImportValidationError, match='Unknown appointment status'):
        prepare_rows(source(appointments=[dict(base, status='mystery')]))
