"""Editorial publishing, directory and private contact workflow contracts."""

from uuid import UUID

import pytest
from conftest import authenticate, csrf

from zentail.database import TABLES
from zentail.routes.studio import COLLECTIONS, SPECIES, get_clinic


def test_studio_ready_on_clean_install(client):
    response = client.get("/api/studio")
    assert response.status_code == 200
    data = response.get_json()
    assert set(data) == {"site", "timezone", *COLLECTIONS}
    assert data["site"]["brand"]
    for kind in COLLECTIONS:
        assert data[kind]
        ids = {UUID(row["id"]) for row in data[kind]}
        assert len(ids) == len(data[kind])
    for kind in ("guides", "breeds"):
        assert {row["species"] for row in data[kind]} == SPECIES
        assert all(row["source"].startswith("https://") for row in data[kind])
    assert not {"studio_content", "studio_audit", "contact_messages"} & set(TABLES)


def test_studio_privileges_and_csrf(client, db):
    record_id = client.get("/api/studio").json["guides"][0]["id"]
    for status, headers in [(401, csrf(client)), (403, None)]:
        if headers is None:
            headers = authenticate(client, db)
        assert client.get("/api/admin/messages").status_code == status
        assert client.get("/api/admin/audit").status_code == status
        assert client.put("/api/studio/site", json={}, headers=headers).status_code == status
        assert client.post("/api/studio/guides", json={}, headers=headers).status_code == status
        assert (
            client.delete(f"/api/admin/messages/{record_id}", headers=headers).status_code == status
        )
        assert (
            client.delete(f"/api/studio/guides/{record_id}", headers=headers).status_code == status
        )
    headers = authenticate(client, db, role="admin", email="editor@example.com")
    assert client.delete(f"/api/studio/guides/{record_id}").status_code == 403
    db.users.update_one({"email": "editor@example.com"}, {"$set": {"role": "user"}})
    assert client.put("/api/studio/site", json={}, headers=headers).status_code == 403


@pytest.mark.parametrize("kind", COLLECTIONS)
def test_add_update_and_delete_by_id(client, admin_headers, kind):
    path = f"/api/studio/{kind}"
    doc = client.get("/api/studio").json[kind][0]
    new = dict(doc, name="New listing", private_email="staff@example.com")
    response = client.post(path, headers=admin_headers, json=new)
    assert response.status_code == 201
    row = response.json["record"]
    assert doc["id"] != row["id"] and "private_email" not in row
    target = f"{path}/{row['id']}"
    modified = dict(row, name="Updated listing", image="/static/pets/portrait.webp")
    response = client.put(target, headers=admin_headers, json=modified)
    assert response.status_code == 200 and response.json["record"] == modified
    assert modified in client.get("/api/studio").json[kind]
    assert client.delete(target, headers=admin_headers).status_code == 200
    assert client.delete(target, headers=admin_headers).status_code == 404
    assert modified not in client.get("/api/studio").json[kind]
    log = client.get("/api/admin/audit").json
    assert [entry["action"] for entry in log] == ["delete", "update", "create"]
    assert all(entry["record_id"] == row["id"] and entry["kind"] == kind for entry in log)


def test_reinitializing_keeps_edits_and_removals(app, client, admin_headers):
    data = client.get("/api/studio").json
    site = dict(
        data["site"],
        headline="A new heading",
        phone="+91 98765 43210",
        image="https://media-1.example.org:443/pets/headline.webp",
        email="editor+site@pets.example.org",
    )
    assert client.put("/api/studio/site", headers=admin_headers, json=site).json["site"] == site
    clinic = data["clinics"][0]
    with app.app_context():
        assert get_clinic(clinic["id"]) == clinic
        assert get_clinic(data["breeds"][0]["id"]) is None
    assert (
        client.delete(f"/api/studio/breeds/{clinic['id']}", headers=admin_headers).status_code
        == 404
    )
    assert (
        client.delete(f"/api/studio/clinics/{clinic['id']}", headers=admin_headers).status_code
        == 200
    )
    assert app.test_cli_runner().invoke(args=["init-db"]).exit_code == 0
    with app.app_context():
        assert get_clinic(clinic["id"]) is None
    assert app.test_client().get("/api/studio").json == dict(
        data, site=site, clinics=data["clinics"][1:]
    )


def test_invalid_or_unsafe_records_are_not_published(client, admin_headers):
    initial = client.get("/api/studio").json
    unsafe_image = dict(initial["site"], image="data:text/html,unsafe")
    assert (
        client.put("/api/studio/site", json=unsafe_image, headers=admin_headers).status_code == 400
    )
    for kind, field, value in [
        ("clinics", "lat", "NaN"),
        ("clinics", "lng", 181),
        ("clinics", "lat", True),
        ("clinics", "phone", "not a number"),
        ("clinics", "booking", "https://user@store.example/path"),
        ("breeds", "species", []),
        ("guides", "source", "javascript:alert(1)"),
        ("products", "url", "//store.example/path"),
        ("products", "url", "http://store.example/path"),
        ("products", "url", "https://[broken.com"),
        ("products", "url", "https://bad-.example.com"),
        ("products", "url", "https://store..example.com"),
        ("products", "url", "https://" + "a" * 64 + ".example.org"),
        ("products", "url", "https://store.example:8443/"),
        ("products", "url", "https://store.example\\@other.example"),
        ("products", "image", "/static/../private.png"),
        ("products", "image", "/static/%2e%2e/private.png"),
        ("products", "image", "/static/pets//profile.jpg"),
        ("products", "image", "/static/pets/profile.webp.html"),
        ("products", "image", "/static/pets/.png"),
        ("products", "summary", "ignored\x00text"),
        ("products", "name", " " * 4),
    ]:
        doc = {**initial[kind][0], field: value}
        response = client.post(f"/api/studio/{kind}", json=doc, headers=admin_headers)
        assert response.status_code == 400, (kind, field, value)
    assert client.post("/api/studio/site", json={}, headers=admin_headers).status_code == 404
    assert client.get("/api/studio").json == initial
    assert client.get("/api/admin/audit").json == []


def test_contact_inbox_is_private_and_removable(client, db):
    message = {"name": "Pet owner", "email": "owner@example.com", "message": "A question"}
    assert client.post("/api/contact", json=message).status_code == 403
    for bad in [
        {"email": "wrong"},
        {"email": "owner@pets..example"},
        {"email": "owner@@pets.example"},
        {"email": "a b@pets.example"},
        {"message": ""},
        {"message": "a" * 4001},
    ]:
        response = client.post("/api/contact", json={**message, **bad}, headers=csrf(client))
        assert response.status_code == 400
    response = client.post("/api/contact", json=message, headers=csrf(client))
    assert response.status_code == 201 and response.json == {"success": True}
    assert "owner@example.com" not in client.get("/api/studio").text
    headers = authenticate(client, db, role="admin", email="staff@example.com")
    (incoming,) = client.get("/api/admin/messages").json
    assert incoming == dict(message, id=incoming["id"], created_at=incoming["created_at"])
    path = f"/api/admin/messages/{incoming['id']}"
    assert client.delete(path, headers=headers).status_code == 200
    assert client.delete(path, headers=headers).status_code == 404
    assert client.get("/api/admin/messages").json == []
    audit = client.get("/api/admin/audit")
    assert audit.json[0]["record_id"] == incoming["id"]
    assert message["email"] not in audit.text and message["message"] not in audit.text
