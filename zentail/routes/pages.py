"""Serve React documents on known navigation paths, never swallow API 404s."""

from datetime import datetime, timezone
from pathlib import Path

from flask import Blueprint, current_app, jsonify, redirect, send_from_directory
from pymongo.errors import PyMongoError

from zentail.database import get_db
from zentail.security import current_user

bp = Blueprint("pages", __name__)


def document():
    dist = Path(current_app.config["FRONTEND_DIST"])
    if not (dist / "index.html").is_file():
        return jsonify(
            error="Frontend is not built. Run npm ci and npm run build in frontend."
        ), 503
    return send_from_directory(dist, "index.html")


@bp.get("/assets/<path:filename>")
def assets(filename):
    return send_from_directory(Path(current_app.config["FRONTEND_DIST"]) / "assets", filename)


@bp.get("/")
@bp.get("/create-account")
@bp.get("/home")
@bp.get("/products")
@bp.get("/breeds")
@bp.get("/about")
@bp.get("/privacy")
@bp.get("/vet-locator")
@bp.get("/product-detail/<product_id>")
def public_page(product_id=None):
    return document()


@bp.get("/book-slot")
@bp.get("/appointment-success/<appointment_id>")
def account_page(appointment_id=None):
    if not current_user():
        return redirect("/")
    return document()


@bp.get("/admin")
@bp.get("/admin/products")
@bp.get("/admin/bookings")
@bp.get("/admin/breeds")
@bp.get("/admin/analytics")
@bp.get("/add-product")
def admin_page():
    user = current_user()
    if not user:
        return redirect("/")
    if user["role"] != "admin":
        return redirect("/home")
    return document()


def init_page_tracking(app):
    @app.after_request
    def track_page(response):
        from flask import request

        if (
            request.method == "GET"
            and request.endpoint in {"pages.public_page", "pages.account_page", "pages.admin_page"}
            and response.status_code == 200
        ):
            try:
                get_db().analytics_visits.insert_one(
                    {"page": request.path, "timestamp": datetime.now(timezone.utc)}
                )
            except PyMongoError:
                app.logger.warning("Page analytics unavailable")
        return response


@bp.get("/static/uploads/<path:filename>")
def uploaded_image(filename):
    return send_from_directory(current_app.config["UPLOAD_FOLDER"], filename)
