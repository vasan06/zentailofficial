from conftest import authenticate, csrf


def test_registration_login_logout(client, db):
    response = client.post(
        "/api/user/register",
        json={"name": "Owner", "email": " NEW@Example.com ", "password": "StrongPass123!"},
        headers=csrf(client),
    )
    assert response.status_code == 201
    user = db.users.find_one({"email": "new@example.com"})
    assert user and user["role"] == "user"
    assert user["password_hash"] != "StrongPass123!"
    response = client.post(
        "/api/user/login",
        json={"email": "new@example.com", "password": "StrongPass123!"},
        headers=csrf(client),
    )
    assert response.status_code == 200
    assert client.get("/api/session-user").status_code == 200
    assert client.post("/api/user/logout", headers=csrf(client)).status_code == 200
    assert client.get("/api/my-appointments").status_code == 401


def test_registration_cannot_assign_admin(client, db):
    response = client.post(
        "/api/user/register",
        json={
            "name": "Owner",
            "email": "admin-in-name@example.com",
            "password": "StrongPass123!",
            "role": "admin",
        },
        headers=csrf(client),
    )
    assert response.status_code == 201
    assert db.users.find_one({"email": "admin-in-name@example.com"})["role"] == "user"


def test_duplicate_normalized_email_rejected(client, db, user_headers):
    response = client.post(
        "/api/user/register",
        json={"name": "Other", "email": "OWNER@EXAMPLE.COM", "password": "StrongPass123!"},
        headers=csrf(client),
    )
    assert response.status_code == 409
    assert db.users.count_documents({"email": "owner@example.com"}) == 1


def test_csrf_required_for_mutations(client):
    response = client.post(
        "/api/user/register",
        json={"name": "Owner", "email": "a@example.com", "password": "StrongPass123!"},
    )
    assert response.status_code in (400, 403)
    assert client.post(
        "/api/user/login", json={}, headers={"X-CSRF-Token": "forged"}
    ).status_code in (400, 403)


def test_forged_firebase_email_cannot_authenticate(client):
    response = client.post(
        "/firebase-login", json={"email": "admin@example.com"}, headers=csrf(client)
    )
    assert response.status_code in (400, 401, 403, 404, 503)
    assert client.get("/api/admin/fetch_bookings").status_code == 401


def test_admin_requires_current_database_role(client, db, admin_headers):
    assert client.get("/api/admin/fetch_bookings").status_code == 200
    db.users.update_one({"email": "staff@example.com"}, {"$set": {"role": "user"}})
    assert client.get("/api/admin/fetch_bookings").status_code == 403


def test_ordinary_user_cannot_access_admin(client, user_headers):
    for path in ["/api/admin/fetch_bookings", "/admin/stats", "/api/admin/analytics"]:
        assert client.get(path).status_code == 403
    assert client.post("/api/product/add", json={}, headers=user_headers).status_code == 403


def test_bad_password_and_non_string_inputs_are_client_errors(client, db):
    authenticate(client, db)
    for password in ["wrong-password", {"$ne": None}, None]:
        response = client.post(
            "/api/user/login",
            json={"email": "owner@example.com", "password": password},
            headers=csrf(client),
        )
        assert response.status_code in (400, 401)


def test_session_cookie_security_headers(client):
    response = client.get("/api/auth/csrf")
    assert response.headers["X-Content-Type-Options"] == "nosniff"
    cookie = response.headers.get("Set-Cookie", "")
    assert "HttpOnly" in cookie and "SameSite=Lax" in cookie


def test_login_rotates_csrf_and_logout_invalidates_session(client, db):
    before = csrf(client)
    authenticate(client, db)
    assert client.post("/api/user/logout", headers=before).status_code == 403
    assert client.post("/api/user/logout", headers=csrf(client)).status_code == 200
    assert client.get("/api/admin/fetch_bookings").status_code == 401


def test_deleted_or_disabled_user_loses_access(client, db, user_headers):
    db.users.update_one({"email": "owner@example.com"}, {"$set": {"disabled": True}})
    assert client.get("/api/my-appointments").status_code == 401


def test_unauthenticated_sensitive_endpoints_are_closed(client):
    for path in [
        "/api/my-appointments",
        "/api/my-appointments/person@example.com",
        "/api/admin/fetch_bookings",
        "/api/admin/analytics",
        "/admin/stats",
    ]:
        assert client.get(path).status_code == 401


def test_invalid_auth_bodies_and_unicode_csrf_are_handled(client):
    for path in ["/api/user/login", "/api/user/register"]:
        assert client.post(
            path, json=["not", "an", "object"], headers=csrf(client)
        ).status_code in (400, 401)
    assert client.post("/api/user/logout", headers={"X-CSRF-Token": "é"}).status_code == 403


def test_legacy_bcrypt_password_can_login_and_malformed_hash_cannot(client, db):
    import bcrypt

    db.users.insert_one(
        {
            "email": "legacy@example.com",
            "name": "Legacy",
            "role": "user",
            "password_hash": bcrypt.hashpw(b"StrongPass123!", bcrypt.gensalt()).decode(),
        }
    )
    assert (
        client.post(
            "/api/user/login",
            json={"email": "legacy@example.com", "password": "StrongPass123!"},
            headers=csrf(client),
        ).status_code
        == 200
    )
    db.users.update_one({"email": "legacy@example.com"}, {"$set": {"password_hash": "$2b$invalid"}})
    assert (
        client.post(
            "/api/user/login",
            json={"email": "legacy@example.com", "password": "StrongPass123!"},
            headers=csrf(client),
        ).status_code
        == 401
    )


def test_admin_cli_requires_existing_account_and_can_revoke(app, db):
    runner = app.test_cli_runner()
    assert runner.invoke(args=["set-admin", "missing@example.com"]).exit_code != 0
    db.users.insert_one({"email": "cli@example.com", "name": "CLI", "role": "user"})
    result = runner.invoke(args=["set-admin", "cli@example.com"])
    assert result.exit_code == 0, result.output
    assert db.users.find_one({"email": "cli@example.com"})["role"] == "admin"
    result = runner.invoke(args=["set-admin", "cli@example.com", "--revoke"])
    assert result.exit_code == 0, result.output
    assert db.users.find_one({"email": "cli@example.com"})["role"] == "user"


def test_session_expiry_is_twelve_hours(app):
    from datetime import timedelta

    assert app.permanent_session_lifetime == timedelta(hours=12)


def test_admin_products_document_requires_admin(client, db):
    from conftest import authenticate

    assert client.get("/admin/products").status_code == 302
    authenticate(client, db)
    response = client.get("/admin/products")
    assert response.status_code == 302 and response.location.endswith("/home")
