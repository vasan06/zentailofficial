"""Legacy archive access is restricted to administrators."""

from datetime import datetime, timezone
from io import BytesIO
from math import isfinite
from pathlib import Path
from urllib.parse import urlsplit
from uuid import uuid4

from flask import Blueprint, current_app, jsonify, request
from PIL import Image, UnidentifiedImageError
from werkzeug.exceptions import BadRequest

from zentail.database import get_db
from zentail.repositories import parse_document_id, serialize_document
from zentail.security import require_admin

bp = Blueprint("catalog", __name__)


def text(data, key, *, required=False, limit=500):
    value = data.get(key, "")
    if not isinstance(value, str) or len(value.strip()) > limit:
        raise BadRequest(f"Invalid {key}")
    value = value.strip()
    if required and not value:
        raise BadRequest(f"{key} is required")
    return value


def identifier(value):
    try:
        return parse_document_id(value)
    except ValueError as exc:
        raise BadRequest("Invalid record ID") from exc


def payload():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise BadRequest("A JSON object is required")
    return data


def safe_url(value, local=False):
    if not isinstance(value, str) or len(value) > 2048:
        raise BadRequest("Invalid URL")
    try:
        parsed = urlsplit(value)
        # Access validates malformed ports as well as malformed bracketed hosts.
        parsed.port
    except ValueError as exc:
        raise BadRequest("Use a valid HTTP or HTTPS URL") from exc
    if local and value.startswith("/static/") and not parsed.netloc:
        return value
    if parsed.scheme not in {"http", "https"} or not parsed.hostname or parsed.username is not None:
        raise BadRequest("Use a valid HTTP or HTTPS URL")
    return value


@bp.get("/api/products")
@require_admin
def products():
    return jsonify(serialize_document(list(get_db().products.find())))


@bp.get("/api/products/<product_id>")
@require_admin
def product(product_id):
    doc = get_db().products.find_one({"_id": identifier(product_id)})
    if not doc:
        return jsonify(error="Product not found"), 404
    return jsonify(serialize_document(doc))


@bp.post("/api/product/add")
@require_admin
def add_product():
    data = payload()
    doc = {
        key: text(data, key, required=key in {"name", "category"}, limit=200)
        for key in ("name", "category", "type", "brand", "unit")
    }
    for field in ("price", "quantity"):
        value = data.get(field)
        if isinstance(value, bool):
            raise BadRequest(f"Invalid {field}")
        try:
            value = float(value)
        except (ValueError, TypeError):
            raise BadRequest(f"Invalid {field}")
        if not isfinite(value) or value < 0 or value > 100000000:
            raise BadRequest(f"Invalid {field}")
        doc[field] = value
    doc["image"] = safe_url(text(data, "image", required=True, limit=2048), local=True)
    markets = data.get("marketplaces", [])
    if not isinstance(markets, list) or len(markets) > 20:
        raise BadRequest("Invalid marketplaces")
    doc["marketplaces"] = []
    for market in markets:
        if not isinstance(market, dict):
            raise BadRequest("Invalid marketplace")
        name = text(market, "name", required=True, limit=100)
        url = safe_url(market.get("url", market.get("link", "")))
        doc["marketplaces"].append({"name": name, "url": url, "link": url})
    doc["created_at"] = datetime.now(timezone.utc)
    result = get_db().products.insert_one(doc)
    return jsonify(success=True, product_id=str(result.inserted_id)), 201


@bp.delete("/api/products/delete/<product_id>")
@require_admin
def delete_product(product_id):
    result = get_db().products.delete_one({"_id": identifier(product_id)})
    return (
        jsonify(success=True) if result.deleted_count else (jsonify(error="Product not found"), 404)
    )


@bp.get("/api/breeds")
@require_admin
def breeds():
    return jsonify(serialize_document(list(get_db().breeds.find())))


@bp.post("/api/breeds")
@require_admin
def add_breed():
    data = request.form if request.mimetype == "multipart/form-data" else payload()
    doc = {
        key: text(
            data,
            key,
            required=key in {"name", "species"},
            limit=5000 if key == "about" else 200,
        )
        for key in ("name", "species", "purpose", "lifespan", "about")
    }
    upload = request.files.get("image")
    doc["image"] = ""
    destination = None
    if upload and upload.filename:
        try:
            content = upload.read(5 * 1024 * 1024 + 1)
            if len(content) > 5 * 1024 * 1024:
                raise BadRequest("Image must be at most 5 MB")
            with Image.open(BytesIO(content)) as img:
                if img.format not in {"PNG", "JPEG", "WEBP"} or img.width * img.height > 16000000:
                    raise BadRequest("Upload a PNG, JPEG or WebP image under 16 megapixels")
                img.load()
                name = f"{uuid4().hex}.webp"
                folder = Path(current_app.config["UPLOAD_FOLDER"])
                folder.mkdir(parents=True, exist_ok=True)
                destination = folder / name
                img.convert("RGB").save(destination, format="WEBP", quality=90)
                doc["image"] = f"/static/uploads/{name}"
        except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as exc:
            raise BadRequest("Invalid image content") from exc
    doc["created_at"] = datetime.now(timezone.utc)
    try:
        result = get_db().breeds.insert_one(doc)
    except Exception:
        if destination:
            destination.unlink(missing_ok=True)
        raise
    return jsonify(success=True, id=str(result.inserted_id)), 201


@bp.delete("/api/breeds/<breed_id>")
@require_admin
def delete_breed(breed_id):
    result = get_db().breeds.delete_one({"_id": identifier(breed_id)})
    return (
        jsonify(success=True) if result.deleted_count else (jsonify(error="Breed not found"), 404)
    )
