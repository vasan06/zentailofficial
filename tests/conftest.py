"""Isolated application fixtures using a fresh SQLite database per test."""

import pytest
from werkzeug.security import generate_password_hash


@pytest.fixture
def app(tmp_path):
    from zentail import create_app
    from zentail.database import metadata

    application = create_app(
        {
            "TESTING": True,
            "SECRET_KEY": "test-only-not-a-deployment-secret",
            "DATABASE_URL": f"sqlite:///{tmp_path / 'test.sqlite3'}",
            "SESSION_COOKIE_SECURE": False,
            "RATELIMIT_ENABLED": False,
            "UPLOAD_FOLDER": str(tmp_path / "uploads"),
            "MAIL_SUPPRESS_SEND": True,
        }
    )
    metadata.create_all(application.extensions["zentail_db"].engine)
    return application


@pytest.fixture
def db(app):
    return app.extensions["zentail_db"]


@pytest.fixture
def client(app):
    return app.test_client()


def csrf(client):
    response = client.get("/api/auth/csrf")
    assert response.status_code == 200
    return {"X-CSRF-Token": response.get_json()["csrf_token"]}


def authenticate(client, db, *, role="user", email="owner@example.com"):
    existing = db.users.find_one({"email": email})
    if not existing:
        db.users.insert_one(
            {
                "name": "Test Owner",
                "email": email,
                "role": role,
                "password_hash": generate_password_hash("StrongPass123!"),
            }
        )
    response = client.post(
        "/api/user/login", json={"email": email, "password": "StrongPass123!"}, headers=csrf(client)
    )
    assert response.status_code == 200, response.get_json()
    return csrf(client)


@pytest.fixture
def user_headers(client, db):
    return authenticate(client, db)


@pytest.fixture
def admin_headers(client, db):
    return authenticate(client, db, role="admin", email="staff@example.com")
