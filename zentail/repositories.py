"""Shared BSON boundary helpers; legacy numeric product IDs remain supported."""

from datetime import date, datetime, timezone

from bson import ObjectId


def parse_document_id(value):
    if isinstance(value, ObjectId):
        return value
    if isinstance(value, int) and not isinstance(value, bool):
        if 0 <= value <= 2**63 - 1:
            return value
        raise ValueError("Invalid document ID")
    if not isinstance(value, str):
        raise ValueError("Invalid document ID")
    value = value.strip()
    # ObjectIds consisting solely of digits must not become integer IDs.
    if ObjectId.is_valid(value):
        return ObjectId(value)
    if value.isascii() and value.isdecimal() and len(value) <= 19:
        identifier = int(value)
        if identifier <= 2**63 - 1:
            return identifier
    raise ValueError("Invalid document ID")


def serialize_document(value):
    """Copy values into JSON-safe data without mutating database documents."""
    if isinstance(value, ObjectId):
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
