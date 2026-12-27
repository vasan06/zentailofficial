"""Private pet profiles and staff moderation. Roles remain CLI-only."""

from uuid import uuid4

from flask import Blueprint, jsonify
from sqlalchemy import select
from werkzeug.exceptions import BadRequest, NotFound

from ..database import pet_profiles, users
from ..security import current_user, limiter, require_admin, require_user
from .catalog import identifier, payload
from .studio import SPECIES, _audit, _fields, transaction

bp = Blueprint("household", __name__)


def profile():
    fields = _fields(payload(), {"name": 90, "species": 30, "breed": 150}, {"breed"})
    if fields["species"] not in SPECIES | {"other"}:
        raise BadRequest("Choose a pet type")
    return fields


@bp.get("/api/pets")
@require_user
def pets():
    with transaction() as conn:
        rows = conn.execute(
            select(pet_profiles.c.id, pet_profiles.c.data)
            .where(pet_profiles.c.owner == current_user()["id"])
            .order_by(pet_profiles.c.id)
        )
        return jsonify([dict(row.data, id=row.id) for row in rows])


@bp.post("/api/pets")
@require_user
@limiter.limit("30 per hour")
def add_pet():
    fields, pet_id = profile(), str(uuid4())
    with transaction() as conn:
        conn.execute(
            pet_profiles.insert().values(id=pet_id, owner=current_user()["id"], data=fields)
        )
    return jsonify(dict(fields, id=pet_id)), 201


def owned(pet_id):
    return (pet_profiles.c.id == identifier(pet_id)) & (
        pet_profiles.c.owner == current_user()["id"]
    )


@bp.put("/api/pets/<pet_id>")
@require_user
def update_pet(pet_id):
    fields = profile()
    with transaction() as conn:
        if not conn.execute(
            pet_profiles.update().where(owned(pet_id)).values(data=fields)
        ).rowcount:
            raise NotFound("Pet not found")
    return jsonify(dict(fields, id=pet_id))


@bp.delete("/api/pets/<pet_id>")
@require_user
def delete_pet(pet_id):
    with transaction() as conn:
        if not conn.execute(pet_profiles.delete().where(owned(pet_id))).rowcount:
            raise NotFound("Pet not found")
    return jsonify(success=True)


@bp.get("/api/admin/users")
@require_admin
def accounts():
    fields = users.c.id, users.c.name, users.c.email, users.c.role, users.c.disabled
    with transaction() as conn:
        return jsonify(
            [
                dict(row, role="admin" if row.role == "admin" else "user")
                for row in conn.execute(select(*fields).order_by(users.c.email)).mappings()
            ]
        )


@bp.patch("/api/admin/users/<user_id>")
@require_admin
def moderate(user_id):
    data = payload()
    if set(data) != {"disabled"} or type(data["disabled"]) is not bool:
        raise BadRequest("Choose whether to disable this account")
    user_id = identifier(user_id)
    disabled = data["disabled"]
    with transaction() as conn:
        # Rotate the session version on every change so enabling access cannot
        # revive old sessions. Check the role again at write time.
        target = (users.c.id == user_id) & users.c.role.is_distinct_from("admin")
        extra = conn.scalar(select(users.c.extra).where(target).with_for_update())
        if extra is None:
            raise NotFound("Member account not found")
        changed = conn.execute(
            users.update()
            .where(target)
            .values(disabled=disabled, extra={**extra, "session_version": str(uuid4())})
        )
        if not changed.rowcount:
            raise NotFound("Member account not found")
        _audit(conn, "disable" if disabled else "enable", "users", user_id)
    return jsonify(success=True)
