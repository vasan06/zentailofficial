"""Aggregate operational metrics without storing visitor IPs or precise location."""

from datetime import datetime, timedelta, timezone

from flask import Blueprint, jsonify

from zentail.database import get_db
from zentail.repositories import serialize_document
from zentail.security import limiter, require_admin

from .appointments import normalized
from .catalog import payload, text

bp = Blueprint("analytics", __name__)


@bp.get("/admin/stats")
@require_admin
def stats():
    db = get_db()
    now = datetime.now(timezone.utc)
    docs = [normalized(doc) for doc in db.appointments.find()]
    response = {
        "products": db.products.count_documents({}),
        "breeds": db.breeds.count_documents({}),
        "total_bookings": len(docs),
        "emergency_count": sum(
            doc["urgent"] and doc["status"] in {"pending", "confirmed"} for doc in docs
        ),
    }
    for period, days in [("daily", 1), ("monthly", 30), ("yearly", 365)]:
        response[f"visit_{period}"] = db.analytics_visits.count_documents(
            {"timestamp": {"$gte": now - timedelta(days=days)}}
        )
    response["top_events"] = [
        {"label": doc["_id"], "count": doc["count"]}
        for doc in db.analytics_events.aggregate(
            [
                {"$group": {"_id": "$label", "count": {"$sum": 1}}},
                {"$sort": {"count": -1}},
                {"$limit": 5},
            ]
        )
    ]
    return jsonify(response)


@bp.get("/api/admin/analytics")
@require_admin
def analytics():
    db = get_db()
    pages = list(
        db.analytics_visits.aggregate(
            [
                {"$group": {"_id": "$page", "count": {"$sum": 1}}},
                {"$sort": {"count": -1}},
            ]
        )
    )
    events = list(
        db.analytics_events.aggregate(
            [
                {
                    "$group": {
                        "_id": {"type": "$event_type", "label": "$label"},
                        "count": {"$sum": 1},
                    }
                },
                {"$sort": {"count": -1}},
                {"$limit": 20},
            ]
        )
    )
    return jsonify(
        serialize_document(
            {
                "total_visits": db.analytics_visits.count_documents({}),
                "page_stats": pages,
                "event_stats": events,
            }
        )
    )


@bp.post("/track-event")
@limiter.limit("60 per minute")
def track_event():
    data = payload()
    doc = {
        key: text(data, key, required=True, limit=200) for key in ("event_type", "label", "page")
    }
    doc["timestamp"] = datetime.now(timezone.utc)
    get_db().analytics_events.insert_one(doc)
    return jsonify(status="ok")
