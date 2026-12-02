"""Session authorization, CSRF protection and response security policy."""

import hmac
import secrets
from functools import wraps

from flask import g, jsonify, request, session
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address

from .database import get_db
from .repositories import parse_document_id

limiter = Limiter(key_func=get_remote_address, default_limits=[])


def csrf_token():
    if not isinstance(session.get("_csrf"), str):
        session["_csrf"] = secrets.token_urlsafe(32)
    return session["_csrf"]


def current_user():
    """Resolve identity and privilege from storage, never from client claims."""
    if hasattr(g, "zentail_user"):
        return g.zentail_user
    identity = session.get("user")
    g.zentail_user = None
    if not isinstance(identity, dict) or not identity.get("id"):
        return None
    try:
        identifier = parse_document_id(identity["id"])
    except ValueError:
        session.pop("user", None)
        return None
    record = get_db().users.find_one({"_id": identifier})
    if record and not record.get("disabled", False):
        g.zentail_user = {
            "id": str(record["_id"]),
            "email": record.get("email", ""),
            "name": record.get("name", ""),
            "role": "admin" if record.get("role") == "admin" else "user",
        }
    else:
        session.pop("user", None)
    return g.zentail_user


def require_user(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        if not current_user():
            return jsonify(error="Please sign in to continue."), 401
        return view(*args, **kwargs)

    return wrapped


def require_admin(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        user = current_user()
        if not user:
            return jsonify(error="Please sign in to continue."), 401
        if user["role"] != "admin":
            return jsonify(error="Administrator access required."), 403
        return view(*args, **kwargs)

    return wrapped


def init_security(app):
    app.config.setdefault("SESSION_COOKIE_HTTPONLY", True)
    if not app.config.get("SESSION_COOKIE_SAMESITE"):
        app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
    app.config.setdefault("RATELIMIT_STORAGE_URI", "memory://")
    limiter.init_app(app)

    @app.before_request
    def protect_mutations():
        if request.method not in {"GET", "HEAD", "OPTIONS"}:
            expected = session.get("_csrf", "")
            provided = request.headers.get("X-CSRF-Token", "")
            if (
                not isinstance(expected, str)
                or not expected
                or not provided
                or not provided.isascii()
                or len(provided) > 128
                or not hmac.compare_digest(expected, provided)
            ):
                return jsonify(
                    error="Your session expired. Refresh and try again.",
                    code="csrf_failed",
                ), 403

    @app.after_request
    def response_headers(response):
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "camera=(), microphone=()"
        # Maps and existing public fonts require these explicit third-party origins.
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com; "
            "font-src 'self' data: https://fonts.gstatic.com https://cdnjs.cloudflare.com; "
            "img-src 'self' data: blob: https:; connect-src 'self' https://router.project-osrm.org https://nominatim.openstreetmap.org; "
            "frame-src https://www.google.com https://maps.google.com; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'"
        )
        if request.path.startswith(("/api/", "/admin", "/firebase-login")):
            response.headers["Cache-Control"] = "no-store"
        if request.is_secure:
            response.headers["Strict-Transport-Security"] = "max-age=31536000"
        return response
