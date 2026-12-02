"""JSON boundary helpers for PostgreSQL records and legacy numeric IDs."""

import re
from datetime import date, datetime, timezone
from uuid import UUID


def parse_document_id(value):
    if isinstance(value, bool):
        raise ValueError("Invalid document ID")
    if isinstance(value, int):
        value = str(value)
    if not isinstance(value, str):
        raise ValueError("Invalid document ID")
    value = value.strip()
    try:
        return str(UUID(value))
    except ValueError:
        pass
    if re.fullmatch(r"[0-9a-fA-F]{24}", value):
        return value.lower()
    if value.isascii() and value.isdecimal() and len(value) <= 19 and int(value) <= 2**63 - 1:
        return value
    raise ValueError("Invalid document ID")


def serialize_document(value):
    """Copy values into JSON-safe data without mutating database records."""
    if isinstance(value, UUID):
        return str(value)
    if isinstance(value, datetime):
        if value.tzinfo is None:
            value = value.replace(tzinfo=timezone.utc)
        return value.astimezone(timezone.utc).isoformat()
    if isinstance(value, date):
        return value.isoformat()
    if isinstance(value, dict):
        return {key: serialize_document(item) for key, item in value.items()}
    if isinstance(value, (tuple, list)):
        return [serialize_document(item) for item in value]
    return value
