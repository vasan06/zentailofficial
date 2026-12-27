from conftest import authenticate, csrf


def test_private_pet_lifecycle(client, db, user_headers):
    pet = {"name": "Poppy", "species": "dog", "breed": "Beagle"}
    response = client.post("/api/pets", json={**pet, "owner": "someone"}, headers=user_headers)
    assert response.status_code == 201
    pet_id = response.json["id"]
    path = "/api/pets/" + pet_id
    assert client.get("/api/pets").json == [{**pet, "id": pet_id}]
    assert client.put(path, json={**pet, "name": "Max"}, headers=user_headers).json["name"] == "Max"
    headers = authenticate(client, db, email="second@example.test")
    assert client.get("/api/pets").json == []
    assert client.put(path, json=pet, headers=headers).status_code == 404
    assert client.delete(path, headers=headers).status_code == 404
    headers = authenticate(client, db)
    assert client.delete(path, headers=headers).status_code == 200
    assert client.get("/api/pets").json == []


def test_closed_endpoints_and_input_validation(client, db):
    assert client.get("/api/pets").status_code == 401
    headers = authenticate(client, db)
    assert client.post("/api/pets", json={"name": "Max", "species": "dog"}).status_code == 403
    assert client.post("/api/pets", json={"species": "cat"}, headers=headers).status_code == 400
    assert client.get("/api/admin/users").status_code == 403
    assert (
        client.patch("/api/admin/users/1", json={"disabled": True}, headers=headers).status_code
        == 403
    )


def test_access_controls_are_revocable_without_exposing_passwords(app, client, db, admin_headers):
    member = app.test_client()
    authenticate(member, db)
    people = client.get("/api/admin/users").json
    assert all(set(person) == {"name", "id", "email", "role", "disabled"} for person in people)
    staff = next(p for p in people if p["role"] == "admin")
    owner = next(p for p in people if p["role"] == "user")

    def update(person, **data):
        return client.patch("/api/admin/users/" + person["id"], json=data, headers=csrf(client))

    assert update(staff, disabled=True).status_code == 404
    assert update(owner, disabled=False, role="admin").status_code == 400
    assert update(owner, disabled="true").status_code == 400
    assert update(owner, disabled=True).status_code == 200
    assert update(owner, disabled=False).status_code == 200
    assert member.get("/api/pets").status_code == 401
    assert client.get("/api/admin/audit").json[0]["action"] == "enable"


def test_cli_role_change_requires_sign_in_again(app, client, db, user_headers):
    runner = app.test_cli_runner()
    for args in [[], ["--revoke"]]:
        assert runner.invoke(args=["set-admin", *args, "owner@example.com"]).exit_code == 0
        assert client.get("/api/admin/users").status_code == 401
        authenticate(client, db)
        assert client.get("/api/admin/users").status_code == (403 if args else 200)


def test_legacy_member_roles_and_archive_permissions(client, db):
    member = db.users.insert_one({"email": "old@example.test", "name": "Sam"}).inserted_id
    for path in ["/api/products", "/api/breeds", "/api/products/4"]:
        assert client.get(path).status_code == 401
    headers = authenticate(client, db, role="admin", email="staff@example.com")
    row = next(person for person in client.get("/api/admin/users").json if person["id"] == member)
    assert row["role"] == "user"
    assert (
        client.patch(
            "/api/admin/users/" + member, json={"disabled": True}, headers=headers
        ).status_code
        == 200
    )
