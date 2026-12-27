"""Application factory: configuration and wiring, with no import-time database IO."""

import os
from datetime import timedelta
from pathlib import Path

from dotenv import load_dotenv
from flask import Flask, jsonify
from werkzeug.exceptions import HTTPException


def create_app(config=None):
    load_dotenv()
    root = Path(__file__).resolve().parent.parent
    app = Flask(__name__, static_folder=str(root / "static"), static_url_path="/static")
    app.config.from_mapping(
        SECRET_KEY=os.getenv("SECRET_KEY"),
        DATABASE_URL=os.getenv("DATABASE_URL"),
        CLINIC_TIMEZONE=os.getenv("CLINIC_TIMEZONE", "Asia/Kolkata"),
        MAX_CONTENT_LENGTH=6 * 1024 * 1024,
        UPLOAD_FOLDER=os.getenv("UPLOAD_FOLDER", str(root / "static" / "uploads")),
        FRONTEND_DIST=str(root / "frontend" / "dist"),
        PERMANENT_SESSION_LIFETIME=timedelta(hours=12),
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Lax",
        SESSION_COOKIE_SECURE=os.getenv("SESSION_COOKIE_SECURE", "true").lower() == "true",
        RATELIMIT_STORAGE_URI=os.getenv("RATELIMIT_STORAGE_URI", "memory://"),
        FIREBASE_ENABLED=os.getenv("FIREBASE_ENABLED", "false").lower() == "true",
        FIREBASE_PROJECT_ID=os.getenv("FIREBASE_PROJECT_ID"),
        MAIL_SERVER=os.getenv("MAIL_SERVER"),
        MAIL_PORT=int(os.getenv("MAIL_PORT", "587")),
        MAIL_USE_TLS=os.getenv("MAIL_USE_TLS", "true").lower() == "true",
        MAIL_USE_SSL=os.getenv("MAIL_USE_SSL", "false").lower() == "true",
        MAIL_USERNAME=os.getenv("MAIL_USERNAME"),
        MAIL_PASSWORD=os.getenv("MAIL_PASSWORD"),
        MAIL_DEFAULT_SENDER=os.getenv("MAIL_DEFAULT_SENDER") or os.getenv("MAIL_USERNAME"),
    )
    if config:
        app.config.update(config)
    if app.testing and not app.config["SECRET_KEY"]:
        app.config["SECRET_KEY"] = "isolated-test-secret-not-for-production"
    if not app.config["SECRET_KEY"]:
        raise RuntimeError("Set SECRET_KEY to a strong random secret before starting ZenTail")
    from zoneinfo import ZoneInfo

    ZoneInfo(app.config["CLINIC_TIMEZONE"])
    from .database import DatabaseError, DuplicateKeyError, init_db
    from .security import init_security

    if (
        not app.config.get("DATABASE_URL")
        and not app.config.get("DATABASE")
        and not app.config.get("LOCAL_DEVELOPMENT")
    ):
        raise RuntimeError("Set DATABASE_URL for PostgreSQL in production")
    init_db(app)
    from .mongo_import import import_mongo_command

    app.cli.add_command(import_mongo_command)
    init_security(app)
    if app.config["MAIL_SERVER"]:
        from flask_mail import Mail

        app.extensions["zentail_mail"] = Mail(app)
    from .routes import analytics, appointments, auth, catalog, household, pages, studio

    for blueprint in (
        auth.bp,
        household.bp,
        catalog.bp,
        appointments.bp,
        analytics.bp,
        pages.bp,
        studio.bp,
    ):
        app.register_blueprint(blueprint)
    pages.init_page_tracking(app)

    @app.get("/health")
    def health():
        return jsonify(status="ok")

    @app.errorhandler(HTTPException)
    def http_error(error):
        return jsonify(error=error.description), error.code

    @app.errorhandler(DuplicateKeyError)
    def duplicate_error(error):
        return jsonify(error="This record conflicts with an existing record"), 409

    @app.errorhandler(DatabaseError)
    def database_error(error):
        app.logger.warning("Database operation unavailable: %s", type(error).__name__)
        return jsonify(error="Service temporarily unavailable. Please try again later."), 503

    @app.errorhandler(Exception)
    def unexpected_error(error):
        app.logger.error("Unhandled application error: %s", type(error).__name__)
        return jsonify(error="An unexpected error occurred"), 500

    return app
