"""One-time, read-only MongoDB source import into an empty relational database."""

from __future__ import annotations

import os
from datetime import date, datetime, time, timezone
from decimal import Decimal
from uuid import UUID

import click
from flask.cli import with_appcontext
from sqlalchemy import func, select
from sqlalchemy.exc import SQLAlchemyError

from .database import TABLES, _values, get_db


class ImportValidationError(ValueError):
    pass


def _json_safe(value):
    """Convert BSON-like values while retaining document content in JSON columns."""
    if value is None or isinstance(value, (str, int, float, bool)):
        return value
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, (UUID, Decimal)) or type(value).__name__ == 'ObjectId':
        return str(value)
    if isinstance(value, (list, tuple)):
        return [_json_safe(item) for item in value]
    if isinstance(value, dict):
        if any(not isinstance(key, str) for key in value):
            raise ImportValidationError('JSON object keys must be strings')
        return {key: _json_safe(item) for key, item in value.items()}
    raise ImportValidationError(f'Unsupported value type: {type(value).__name__}')


def _identifier(value):
    if isinstance(value, bool) or value is None:
        raise ImportValidationError('Missing or invalid _id')
    if isinstance(value, (int, str, UUID)) or type(value).__name__ == 'ObjectId':
        identifier = str(value)
        if identifier and len(identifier) <= 36:
            return identifier
    raise ImportValidationError('Missing or invalid _id')


def _appointment(document):
    doc = dict(document)
    status = str(doc.get('status') or 'pending').strip().lower()
    if doc.get('cancelled') or status in {'cancelled', 'canceled'}:
        status = 'cancelled'
    elif status == 'completed':
        status = 'completed'
    elif status in {'approved', 'confirmed'}:
        status = 'confirmed'
    elif status == 'pending':
        status = 'pending'
    else:
        raise ImportValidationError('Unknown appointment status')
    doc['status'] = status
    doc['active'] = status in {'pending', 'confirmed'}
    doc['cancelled'] = status == 'cancelled'
    doc['consulted'] = bool(doc.get('consulted')) or status == 'completed'
    if not doc.get('contact') and doc.get('phone'):
        doc['contact'] = doc['phone']
    combined = doc.get('datetime')
    if not doc.get('date') and isinstance(combined, datetime):
        doc['date'] = combined.date()
    if not doc.get('time') and isinstance(combined, datetime):
        doc['time'] = combined.time()
    date_value = doc.get('date')
    if isinstance(date_value, datetime):
        date_value = date_value.date()
    if isinstance(date_value, date):
        doc['date'] = date_value.isoformat()
    elif isinstance(date_value, str):
        try:
            doc['date'] = date.fromisoformat(date_value.strip()).isoformat()
        except ValueError as exc:
            raise ImportValidationError('Invalid appointment date') from exc
    else:
        raise ImportValidationError('Missing appointment date')
    time_value = doc.get('time')
    if isinstance(time_value, time):
        doc['time'] = time_value.strftime('%H:%M')
    elif isinstance(time_value, str):
        for fmt in ('%H:%M', '%H:%M:%S', '%I:%M %p'):
            try:
                doc['time'] = datetime.strptime(time_value.strip(), fmt).strftime('%H:%M')
                break
            except ValueError:
                continue
        else:
            raise ImportValidationError('Invalid appointment time')
    else:
        raise ImportValidationError('Missing appointment time')
    if not isinstance(doc.get('clinic_name'), str) or not doc['clinic_name'].strip():
        raise ImportValidationError('Missing clinic name')
    if not doc.get('created_at'):
        fallback = doc.get('timestamp') or getattr(doc.get('_id'), 'generation_time', None)
        if fallback:
            doc['created_at'] = fallback
    return doc


def _row(table, document):
    if not isinstance(document, dict):
        raise ImportValidationError('Record must be an object')
    identifier = _identifier(document.get('_id'))
    if table.name == 'appointments':
        document = _appointment(document)
    values = _values(table, document)
    values['id'] = identifier
    for column in table.c:
        value = values.get(column.name)
        if value is None:
            continue
        if column.name == 'extra':
            values[column.name] = _json_safe(value)
        elif isinstance(column.type, type(table.c.id.type)) and getattr(column.type, 'length', None):
            if not isinstance(value, str) or len(value) > column.type.length:
                raise ImportValidationError(f'Invalid {column.name}: expected text at most {column.type.length} characters')
        elif column.type.__class__.__name__ == 'DateTime':
            if not isinstance(value, datetime):
                raise ImportValidationError(f'Invalid {column.name}: expected datetime')
            if value.tzinfo is None:
                values[column.name] = value.replace(tzinfo=timezone.utc)
        elif column.type.__class__.__name__ == 'Boolean':
            if not isinstance(value, bool):
                raise ImportValidationError(f'Invalid {column.name}: expected boolean')
        elif column.type.__class__.__name__ == 'Float':
            if isinstance(value, bool) or not isinstance(value, (int, float, Decimal)):
                raise ImportValidationError(f'Invalid {column.name}: expected number')
            values[column.name] = float(value)
        elif column.type.__class__.__name__ == 'Text' and not isinstance(value, str):
            raise ImportValidationError(f'Invalid {column.name}: expected text')
    return values


def prepare_rows(source):
    """Materialize and validate all mapped collections before opening a write transaction."""
    rows = {}
    email_set = set()
    slot_set = set()
    for name, table in TABLES.items():
        seen_ids = set()
        rows[name] = []
        for number, document in enumerate(source[name].find({}), start=1):
            try:
                row = _row(table, document)
                if row['id'] in seen_ids:
                    raise ImportValidationError('Duplicate _id')
                seen_ids.add(row['id'])
                if name in {'users', 'appointments'} and not row.get('email'):
                    raise ImportValidationError('Missing email')
                if name == 'users':
                    email = row['email'].lower()
                    if email in email_set:
                        raise ImportValidationError('Duplicate normalized user email')
                    email_set.add(email)
                if name == 'appointments' and row.get('active') is True:
                    slot = tuple(row.get(key) for key in ('email', 'clinic_name', 'date', 'time'))
                    if all(value is not None for value in slot):
                        if slot in slot_set:
                            raise ImportValidationError('Duplicate active user appointment slot')
                        slot_set.add(slot)
                rows[name].append(row)
            except ImportValidationError as exc:
                raise ImportValidationError(f'{name} record {number}: {exc}') from exc
    return rows


def import_rows(engine, rows):
    """Check emptiness and insert as one transaction; a failure rolls everything back."""
    with engine.begin() as connection:
        for table in TABLES.values():
            if connection.execute(select(func.count()).select_from(table)).scalar_one():
                raise ImportValidationError('Target database is not empty; import requires an empty target')
        for name, table in TABLES.items():
            if rows[name]:
                connection.execute(table.insert(), rows[name])


@click.command('import-mongo')
@click.option('--dry-run', is_flag=True, help='Validate and count records without writing to PostgreSQL.')
@with_appcontext
def import_mongo_command(dry_run):
    """Import legacy MongoDB collections into an empty initialized database."""
    uri, database_name = os.getenv('MONGO_SOURCE_URI'), os.getenv('MONGO_SOURCE_DB')
    if not uri or not database_name:
        raise click.ClickException('Set MONGO_SOURCE_URI and MONGO_SOURCE_DB')
    try:
        from pymongo import MongoClient
    except ImportError as exc:
        raise click.ClickException('Install pymongo to run the MongoDB import') from exc
    client = None
    try:
        client = MongoClient(uri, serverSelectionTimeoutMS=10000)
        client.admin.command('ping')
        rows = prepare_rows(client[database_name])
        if not dry_run:
            import_rows(get_db().engine, rows)
    except (ImportValidationError, SQLAlchemyError) as exc:
        message = str(exc) if isinstance(exc, ImportValidationError) else 'Target database operation failed'
        raise click.ClickException(message) from exc
    except Exception as exc:
        raise click.ClickException('MongoDB source read failed') from exc
    finally:
        if client is not None:
            client.close()
    counts = ', '.join(f'{name}={len(items)}' for name, items in rows.items())
    click.echo(f'{"Validated" if dry_run else "Imported"}: {counts}')
