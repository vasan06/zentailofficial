"""Public editorial content, administrator edits and the private contact inbox."""

import re
from contextlib import contextmanager
from datetime import datetime, timezone
from urllib.parse import urlsplit
from uuid import uuid4

from flask import Blueprint, current_app, jsonify
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from werkzeug.exceptions import BadRequest, NotFound

from ..database import (
    DatabaseError,
    contact_messages,
    get_db,
    studio_audit,
    studio_content,
)
from ..repositories import serialize_document
from ..security import current_user, limiter, require_admin
from .auth import EMAIL
from .catalog import identifier, payload, text

bp = Blueprint("studio", __name__)
COLLECTIONS = ("guides", "breeds", "clinics", "products")
SPECIES = {"dog", "cat", "rabbit", "bird", "fish", "small-mammal", "reptile", "horse"}
HOST = re.compile(r"(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}", re.ASCII)
LOCAL_IMAGE = re.compile(r"/static/(?:[\w-]+/)*[\w-]+\.(?:jpg|png|webp|jpeg|avif|svg)", re.I)
SITE_FIELDS = {
    "brand": 60,
    "headline": 120,
    "accent": 100,
    "intro": 500,
    "about": 6000,
    "footer": 500,
    "notice": 300,
    "imageAlt": 300,
    "contactIntro": 500,
    **{key + "Intro": 500 for key in ("breeds", "care", "products", "clinics", "play")},
    **{key + "Title": 90 for key in ("breeds", "care", "products", "clinics", "play")},
    "email": 254,
    "phone": 40,
}


@contextmanager
def transaction():
    """Audit rows and their associated edits always commit together."""
    try:
        with get_db().engine.begin() as conn:
            yield conn
    except SQLAlchemyError as exc:
        raise DatabaseError("Could not access the studio") from exc


def _fields(data, limits, optional=()):
    values = {}
    for key, limit in limits.items():
        value = text(data, key, required=key not in optional, limit=limit)
        if re.search(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\ud800-\udfff]", value):
            raise BadRequest(f"Invalid {key}")
        if key == "email" and value and not EMAIL.fullmatch(value):
            raise BadRequest("Enter a valid email address")
        if (
            key == "phone"
            and value
            and not (
                re.fullmatch(r"\+?[0-9 ().-]+", value) and 6 <= len(re.sub(r"\D", "", value)) <= 15
            )
        ):
            raise BadRequest("Enter a valid phone number")
        values[key] = value
    return values


def _link(data, key, optional=False):
    value = text(data, key, required=not optional, limit=2048)
    if not value or (key == "image" and LOCAL_IMAGE.fullmatch(value)):
        return value
    try:
        url = urlsplit(value)
        if (
            url.scheme == "https"
            and url.username is None
            and HOST.fullmatch(url.hostname or "")
            and url.port in {None, 443}
            and not re.search(r"[\s\\\x00-\x1f\x7f\ud800-\udfff]", value)
        ):
            return value
    except ValueError:
        pass
    raise BadRequest(f"Use a valid HTTPS link for {key}")


def _coordinate(data, key, limit):
    value = data.get(key)
    if value is None or value == "":
        return None
    if isinstance(value, (int, float, str)) and not isinstance(value, bool):
        try:
            number = float(value)
            if -limit <= number <= limit:
                return number
        except (ValueError, OverflowError):
            pass
    raise BadRequest(f"Invalid {key} coordinate")


def validate_content(kind, data):
    """Only explicit, display-safe fields belong in the public document."""
    if kind == "site":
        doc = _fields(data, SITE_FIELDS, optional={"notice", "email", "phone"})
        doc["image"] = _link(data, "image", optional=True)
        return doc
    if kind not in COLLECTIONS:
        raise NotFound("Unknown collection")
    doc = _fields(data, {"name": 200, "summary": 1000})
    doc["image"] = _link(data, "image", optional=True)
    if kind == "clinics":
        doc.update(_fields(data, {"city": 100, "address": 500, "phone": 40}))
        doc["lat"] = _coordinate(data, "lat", 90)
        doc["lng"] = _coordinate(data, "lng", 180)
        if (doc["lat"] is None) != (doc["lng"] is None):
            raise BadRequest("Enter both coordinates or leave both empty")
        doc["booking"] = _link(data, "booking", optional=True)
    else:
        species = text(data, "species", required=True, limit=30)
        if species not in SPECIES:
            raise BadRequest("Choose a listed animal group")
        doc["species"] = species
    if kind == "products":
        doc.update(_fields(data, {"merchant": 150}))
        doc["url"] = _link(data, "url")
    else:
        doc["source"] = _link(data, "source")
    if kind in {"guides", "breeds"}:
        doc.update(_fields(data, {"body": 12000}))
    return doc


def _audit(conn, action, kind, record_id):
    conn.execute(
        studio_audit.insert().values(
            id=str(uuid4()),
            actor=current_user()["email"],
            action=action,
            kind=kind,
            record_id=record_id,
            created_at=datetime.now(timezone.utc),
        )
    )


def _match(kind, record_id):
    return (studio_content.c.kind == kind) & (studio_content.c.id == record_id)


def get_clinic(clinic_id):
    """Resolve a published clinic, never an arbitrary booking destination."""
    if not isinstance(clinic_id, str) or len(clinic_id) > 36:
        return None
    with transaction() as conn:
        doc = conn.scalar(select(studio_content.c.data).where(_match("clinics", clinic_id)))
    return dict(doc, id=clinic_id) if doc else None


@bp.get("/api/studio")
def content():
    result = {kind: [] for kind in COLLECTIONS}
    with transaction() as conn:
        for row in conn.execute(select(studio_content).order_by(studio_content.c.position)):
            if row.kind == "site":
                result["site"] = row.data
            else:
                result[row.kind].append(dict(row.data, id=row.id))
    result["timezone"] = current_app.config["CLINIC_TIMEZONE"]
    return jsonify(result)


@bp.put("/api/studio/site")
@require_admin
def edit_site():
    site = validate_content("site", payload())
    with transaction() as conn:
        conn.execute(studio_content.update().where(_match("site", "site")).values(data=site))
        _audit(conn, "update", "site", "site")
    return jsonify(success=True, site=site)


@bp.post("/api/studio/<kind>")
@require_admin
def add_record(kind):
    if kind not in COLLECTIONS:
        raise NotFound("Unknown collection")
    doc = validate_content(kind, payload())
    record_id = str(uuid4())
    with transaction() as conn:
        conn.execute(studio_content.insert().values(id=record_id, kind=kind, data=doc))
        _audit(conn, "create", kind, record_id)
    return jsonify(success=True, record=dict(doc, id=record_id)), 201


@bp.put("/api/studio/<kind>/<record_id>")
@require_admin
def edit_record(kind, record_id):
    if kind not in COLLECTIONS:
        raise NotFound("Unknown collection")
    record_id = identifier(record_id)
    doc = validate_content(kind, payload())
    with transaction() as conn:
        result = conn.execute(
            studio_content.update().where(_match(kind, record_id)).values(data=doc)
        )
        if not result.rowcount:
            raise NotFound("Entry not found")
        _audit(conn, "update", kind, record_id)
    return jsonify(success=True, record=dict(doc, id=record_id))


@bp.delete("/api/studio/<kind>/<record_id>")
@require_admin
def remove_record(kind, record_id):
    if kind not in COLLECTIONS:
        raise NotFound("Unknown collection")
    record_id = identifier(record_id)
    with transaction() as conn:
        result = conn.execute(studio_content.delete().where(_match(kind, record_id)))
        if not result.rowcount:
            raise NotFound("Entry not found")
        _audit(conn, "delete", kind, record_id)
    return jsonify(success=True)


@bp.post("/api/contact")
@limiter.limit("5 per minute; 20 per hour")
def contact():
    fields = _fields(payload(), {"name": 100, "email": 254, "message": 4000})
    with transaction() as conn:
        conn.execute(
            contact_messages.insert().values(
                id=str(uuid4()), created_at=datetime.now(timezone.utc), **fields
            )
        )
    return jsonify(success=True), 201


def _recent(table, limit):
    query = select(table).order_by(table.c.created_at.desc()).limit(limit)
    with transaction() as conn:
        return jsonify(serialize_document([dict(row) for row in conn.execute(query).mappings()]))


@bp.get("/api/admin/messages")
@require_admin
def messages():
    return _recent(contact_messages, 200)


@bp.delete("/api/admin/messages/<message_id>")
@require_admin
def delete_message(message_id):
    message_id = identifier(message_id)
    with transaction() as conn:
        result = conn.execute(contact_messages.delete().where(contact_messages.c.id == message_id))
        if not result.rowcount:
            raise NotFound("Message not found")
        _audit(conn, "delete", "messages", message_id)
    return jsonify(success=True)


@bp.get("/api/admin/audit")
@require_admin
def audit():
    return _recent(studio_audit, 100)
