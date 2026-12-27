"""Bookings are scoped to the signed-in owner; staff manage explicit states."""

import re
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

from flask import Blueprint, current_app, jsonify, request
from werkzeug.exceptions import BadRequest

from zentail.database import DuplicateKeyError, get_db
from zentail.repositories import serialize_document
from zentail.security import current_user, limiter, require_admin, require_user

from .catalog import identifier, payload, text
from .studio import get_clinic

bp = Blueprint("appointments", __name__)
EMERGENCIES = (
    "accident",
    "vomiting",
    "injury",
    "bleeding",
    "emergency",
    "fracture",
    "surgery",
)


def normalized(doc):
    doc = dict(doc)
    status = str(doc.get("status", "pending")).lower()
    if doc.get("cancelled") or status == "cancelled":
        status = "cancelled"
    elif status == "completed":
        status = "completed"
    doc["status"] = status
    doc["contact"] = doc.get("contact") or doc.get("phone") or ""
    doc["urgent"] = any(word in str(doc.get("reason", "")).lower() for word in EMERGENCIES)
    return serialize_document(doc)


@bp.post("/api/appointments")
@bp.post("/book-slot")
@require_user
@limiter.limit("12 per hour")
def create_appointment():
    data = request.form if request.mimetype == "application/x-www-form-urlencoded" else payload()
    clinic = get_clinic(data.get("clinic_id"))
    if not clinic:
        raise BadRequest("Select a listed clinic before requesting a visit.")
    doc = {
        "clinic_id": clinic["id"],
        "clinic_name": clinic["name"],
    }
    doc.update(
        {
            key: text(data, key, required=True, limit=2000 if key == "reason" else 200)
            for key in (
                "owner_name",
                "pet_name",
                "pet_type",
                "date",
                "time",
                "reason",
            )
        }
    )
    doc["breed"] = text(data, "breed", limit=200)
    doc["contact"] = text(
        {"contact": data.get("contact", data.get("phone", ""))},
        "contact",
        required=True,
        limit=40,
    )
    if not re.fullmatch(r"\+?[0-9 ().-]+", doc["contact"]) or not (
        6 <= len(re.sub(r"\D", "", doc["contact"])) <= 15
    ):
        raise BadRequest("Enter a valid contact number.")
    try:
        date = datetime.strptime(doc["date"], "%Y-%m-%d").date()
        now = datetime.now(ZoneInfo(current_app.config["CLINIC_TIMEZONE"]))
        doc["date"] = date.isoformat()
        for fmt in ("%H:%M", "%I:%M %p"):
            try:
                time = datetime.strptime(doc["time"], fmt).time()
                doc["time"] = time.strftime("%H:%M")
                break
            except ValueError:
                continue
        else:
            raise ValueError()
        if datetime.combine(date, time, tzinfo=now.tzinfo) <= now:
            raise ValueError()
    except ValueError as exc:
        raise BadRequest("Choose a future date and time at the clinic") from exc
    doc.update(
        email=current_user()["email"],
        status="pending",
        active=True,
        cancelled=False,
        consulted=False,
        cancel_reason="",
        created_at=datetime.now(timezone.utc),
    )
    slot = {key: doc[key] for key in ("email", "clinic_name", "date", "time")}
    # Friendly check supplements the database unique index, which handles concurrent requests.
    if get_db().appointments.find_one({**slot, "active": True}):
        return jsonify(error="You already have an appointment for this clinic and time"), 409
    try:
        result = get_db().appointments.insert_one(doc)
    except DuplicateKeyError:
        return jsonify(error="You already have an appointment for this clinic and time"), 409
    return jsonify(success=True, id=str(result.inserted_id), appointment=normalized(doc)), 201


@bp.get("/api/my-appointments")
@bp.get("/api/my-appointments/<email>")
@require_user
def my_appointments(email=None):
    user = current_user()
    if email is not None and email.strip().lower() != user["email"] and user["role"] != "admin":
        return jsonify(error="Access denied"), 403
    query_email = email.strip().lower() if email else user["email"]
    return jsonify(
        [
            normalized(doc)
            for doc in get_db().appointments.find({"email": query_email}).sort("created_at", -1)
        ]
    )


@bp.get("/api/appointments/<appointment_id>")
@require_user
def appointment(appointment_id):
    user = current_user()
    query = {"_id": identifier(appointment_id)}
    if user["role"] != "admin":
        query["email"] = user["email"]
    doc = get_db().appointments.find_one(query)
    return jsonify(normalized(doc)) if doc else (jsonify(error="Appointment not found"), 404)


@bp.post("/api/appointments/<appointment_id>/cancel")
@require_user
def withdraw(appointment_id):
    # Only withdraw pending requests. A confirmed appointment needs a call to the clinic.
    result = get_db().appointments.update_one(
        {"_id": identifier(appointment_id), "email": current_user()["email"], "status": "pending"},
        {
            "$set": {
                "status": "cancelled",
                "active": False,
                "cancelled": True,
                "cancel_reason": "Withdrawn by owner",
                "updated_at": datetime.now(timezone.utc),
            }
        },
    )
    if not result.matched_count:
        return jsonify(error="Pending request not found"), 404
    return jsonify(success=True)


@bp.get("/api/admin/fetch_bookings")
@require_admin
def bookings():
    docs = [normalized(doc) for doc in get_db().appointments.find().sort("created_at", -1)]
    return jsonify(sorted(docs, key=lambda doc: not doc["urgent"]))


TRANSITIONS = {
    "approve": ({"pending"}, "confirmed"),
    "cancel": ({"pending", "confirmed"}, "cancelled"),
    "reopen": ({"cancelled", "completed"}, "pending"),
    "consulted": ({"confirmed"}, "confirmed"),
    "complete": ({"confirmed"}, "completed"),
}


@bp.post("/admin/appointments/<action>/<appointment_id>")
@require_admin
def transition(action, appointment_id):
    collection = get_db().appointments
    record_id = identifier(appointment_id)
    doc = collection.find_one({"_id": record_id})
    if not doc:
        return jsonify(error="Appointment not found"), 404
    if action == "delete":
        collection.delete_one({"_id": record_id})
        return jsonify(success=True)
    if action not in TRANSITIONS:
        return jsonify(error="Unknown appointment action"), 404
    allowed, status = TRANSITIONS[action]
    if normalized(doc)["status"] not in allowed:
        return jsonify(error="This action is not available for the current appointment status"), 409
    patch = {
        "status": status,
        "active": status in {"pending", "confirmed"},
        "cancelled": status == "cancelled",
        "consulted": action == "consulted" or status == "completed",
        "cancel_reason": "",
        "updated_at": datetime.now(timezone.utc),
    }
    if action == "cancel":
        patch["cancel_reason"] = text(payload(), "reason", required=True, limit=2000)
    if status == "confirmed":
        patch["confirmed_at"] = datetime.now(timezone.utc)
    if status == "completed":
        patch["completed_at"] = datetime.now(timezone.utc)
    # Match the observed status and flags so concurrent transitions cannot overwrite one another.
    query = {
        "_id": record_id,
        "status": doc.get("status"),
        "cancelled": doc.get("cancelled"),
        "consulted": doc.get("consulted"),
    }
    try:
        result = collection.update_one(query, {"$set": patch})
    except DuplicateKeyError:
        return jsonify(error="Another active appointment already occupies this user’s slot"), 409
    if not result.matched_count:
        return jsonify(error="Appointment changed; refresh and try again"), 409
    notification_sent = None
    if action == "cancel" and current_app.config.get("MAIL_SERVER"):
        try:
            from flask_mail import Message

            mail = current_app.extensions["zentail_mail"]
            message = Message(
                "Appointment cancelled - ZenTail",
                recipients=[doc["email"]],
                body=f"Hello {doc.get('owner_name', '')}, your appointment for {doc.get('pet_name', '')} has been cancelled. Reason: {patch['cancel_reason']}",
            )
            mail.send(message)
            notification_sent = True
        except Exception:
            current_app.logger.warning("Cancellation saved, but email delivery failed")
            notification_sent = False
    return jsonify(success=True, notification_sent=notification_sent)
