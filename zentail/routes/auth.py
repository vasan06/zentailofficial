"""Authentication endpoints. Administrative roles are provisioned out of band."""

from datetime import datetime, timezone
from uuid import uuid4

import bcrypt
import click
from flask import Blueprint, current_app, jsonify, request, session
from werkzeug.security import check_password_hash, generate_password_hash

from ..database import DatabaseError, DuplicateKeyError, get_db
from ..security import csrf_token, current_user, limiter

bp = Blueprint("auth", __name__, cli_group=None)
# A fixed valid hash makes nonexistent-account password checks nontrivial, too.
DUMMY_HASH = generate_password_hash("dummy-password-never-used-for-login")


def _body():
    value = request.get_json(silent=True)
    return value if isinstance(value, dict) else {}


def normalize_email(value):
    """Apply the same bounded address checks to account and contact forms."""
    if not isinstance(value, str):
        return None
    value = value.strip().lower()
    if len(value) > 254 or not value.isprintable() or any(c.isspace() for c in value):
        return None
    local, _, domain = value.partition("@")
    if not local or "@" in domain or "." not in domain or not all(domain.split(".")):
        return None
    return value


def _verify(stored, password):
    if not isinstance(stored, str):
        check_password_hash(DUMMY_HASH, password)
        return False
    try:
        if stored.startswith(("$2a$", "$2b$", "$2y$")):
            encoded = password.encode("utf-8")
            return len(encoded) <= 72 and bcrypt.checkpw(encoded, stored.encode("utf-8"))
        return check_password_hash(stored, password)
    except (ValueError, TypeError):
        return False


def _establish(record):
    session.clear()
    session["user"] = {"id": str(record["_id"]), "version": record.get("session_version")}
    session.permanent = True
    user = {
        "id": str(record["_id"]),
        "name": record.get("name", ""),
        "email": record["email"],
        "role": "admin" if record.get("role") == "admin" else "user",
    }
    return jsonify(
        success=True,
        user=user,
        csrf_token=csrf_token(),
        redirect="/admin" if user["role"] == "admin" else "/account",
    )


@bp.get("/api/auth/csrf")
def get_csrf():
    return jsonify(csrf_token=csrf_token())


@bp.get("/api/session-user")
def session_user():
    user = current_user()
    return jsonify(user=user, authenticated=user is not None, csrf_token=csrf_token())


@bp.post("/api/user/register")
@limiter.limit("5 per minute; 30 per hour")
def register():
    data = _body()
    email, password, name = (
        normalize_email(data.get("email")),
        data.get("password"),
        data.get("name"),
    )
    if not email or not isinstance(name, str) or not 1 <= len(name.strip()) <= 100:
        return jsonify(error="Enter a valid name and email address."), 400
    if not isinstance(password, str) or not 8 <= len(password) <= 128:
        return jsonify(error="Use a password between 8 and 128 characters."), 400
    db = get_db()
    if db.users.find_one({"email": email}):
        return jsonify(error="This email is already registered."), 409
    record = {
        "email": email,
        "name": name.strip(),
        "role": "user",
        "password_hash": generate_password_hash(password),
        "created_at": datetime.now(timezone.utc),
    }
    try:
        result = db.users.insert_one(record)
    except DuplicateKeyError:
        return jsonify(error="This email is already registered."), 409
    return jsonify(
        success=True,
        id=str(result.inserted_id),
        message="Account created. Please sign in.",
    ), 201


@bp.post("/api/user/login")
@limiter.limit("10 per minute; 60 per hour")
def login():
    data = _body()
    email, password = normalize_email(data.get("email")), data.get("password")
    if not email or not isinstance(password, str) or not 1 <= len(password) <= 128:
        return jsonify(error="Invalid email or password."), 401
    record = get_db().users.find_one({"email": email})
    verified = _verify(record.get("password_hash") if record else None, password)
    if not record or not verified or record.get("disabled", False):
        return jsonify(error="Invalid email or password."), 401
    return _establish(record)


@bp.post("/api/user/logout")
@bp.post("/logout")
def logout():
    session.clear()
    return jsonify(success=True, csrf_token=csrf_token())


@bp.post("/firebase-login")
@limiter.limit("10 per minute")
def firebase_login():
    if not current_app.config.get("FIREBASE_ENABLED", False):
        return jsonify(error="Firebase sign-in is not enabled. Use email and password."), 400
    token = _body().get("id_token")
    if not isinstance(token, str) or not 1 <= len(token) <= 10000:
        return jsonify(error="A verified identity token is required."), 401
    try:
        import firebase_admin
        from firebase_admin import auth

        try:
            firebase_app = firebase_admin.get_app()
        except ValueError:
            firebase_app = firebase_admin.initialize_app(
                options={"projectId": current_app.config.get("FIREBASE_PROJECT_ID")}
            )
        claims = auth.verify_id_token(token, app=firebase_app, check_revoked=True)
    except ImportError:
        return jsonify(error="Firebase sign-in is unavailable."), 503
    except Exception:
        return jsonify(error="The identity token could not be verified."), 401
    email = normalize_email(claims.get("email"))
    if not email or claims.get("email_verified") is not True:
        return jsonify(error="A verified email address is required."), 401
    # Explicit linking only: avoid granting access to a privileged local account by email.
    record = get_db().users.find_one({"firebase_uid": claims["uid"]})
    if not record or record.get("disabled", False):
        return jsonify(error="This Firebase identity is not linked to an account."), 403
    return _establish(record)


@bp.cli.command("set-admin")
@click.argument("email")
@click.option("--revoke", is_flag=True, help="Remove administrator access instead.")
def set_admin(email, revoke):
    """Explicitly provision an existing account; never infer roles from email."""
    normalized = normalize_email(email)
    if not normalized:
        raise click.ClickException("Enter a valid existing account email.")
    try:
        result = get_db().users.update_one(
            {"email": normalized, "disabled": {"$ne": True}},
            {"$set": {"role": "user" if revoke else "admin", "session_version": str(uuid4())}},
        )
    except DatabaseError as exc:
        raise click.ClickException(
            "Could not update the account. Check database configuration."
        ) from exc
    if not result.matched_count:
        raise click.ClickException("No active account with that email exists.")
    click.echo("Administrator access revoked." if revoke else "Administrator access granted.")
