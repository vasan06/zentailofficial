from datetime import datetime, timedelta, timezone
from uuid import uuid4

from conftest import authenticate, csrf


def booking(**updates):
    payload = {
        "owner_name": "Owner",
        "phone": "+919876543210",
        "pet_name": "Milo",
        "pet_type": "Dog",
        "clinic_name": "Test Clinic",
        "date": (datetime.now(timezone.utc) + timedelta(days=7)).strftime("%Y-%m-%d"),
        "time": "10:30",
        "reason": "Routine checkup",
    }
    return {**payload, **updates}


def listed(client, **updates):
    clinic = client.get("/api/studio").json["clinics"][0]
    return booking(clinic_id=clinic["id"], **updates)


def test_booking_uses_session_identity_and_blocks_duplicate(client, db, user_headers):
    payload = listed(client, email="victim@example.com")
    response = client.post("/api/appointments", json=payload, headers=user_headers)
    assert response.status_code == 201, response.get_json()
    appointment = db.appointments.find_one()
    assert appointment["email"] == "owner@example.com"
    assert appointment["status"] == "pending"
    assert client.post("/api/appointments", json=payload, headers=csrf(client)).status_code == 409
    assert db.appointments.count_documents({}) == 1


def test_same_clinic_slot_for_different_users_is_allowed(client, db, user_headers):
    assert (
        client.post("/api/appointments", json=listed(client), headers=user_headers).status_code
        == 201
    )
    authenticate(client, db, email="second@example.com")
    assert (
        client.post("/api/appointments", json=listed(client), headers=csrf(client)).status_code
        == 201
    )


def test_appointments_are_private(client, db, user_headers):
    identifier = db.appointments.insert_one(
        {**booking(), "email": "someone@example.com", "status": "pending", "active": True}
    ).inserted_id
    response = client.get("/api/my-appointments")
    assert response.status_code == 200
    assert str(identifier) not in response.get_data(as_text=True)
    assert client.get("/api/my-appointments/someone@example.com").status_code == 403


def test_appointment_validation(client, db, user_headers):
    for payload in [
        {},
        listed(client, date="not-a-date"),
        listed(client, time="99:99"),
        listed(client, date="2000-01-01"),
        listed(client, owner_name={"$ne": None}),
    ]:
        assert (
            client.post("/api/appointments", json=payload, headers=csrf(client)).status_code == 400
        )
    assert db.appointments.count_documents({}) == 0


def test_invalid_and_missing_appointment_ids(client, admin_headers):
    for action in ["approve", "cancel", "reopen", "consulted", "complete", "delete"]:
        assert (
            client.post(
                f"/admin/appointments/{action}/bad-id",
                json={"reason": "Clinic closed"},
                headers=csrf(client),
            ).status_code
            == 400
        )
        assert (
            client.post(
                f"/admin/appointments/{action}/{uuid4()}",
                json={"reason": "Clinic closed"},
                headers=csrf(client),
            ).status_code
            == 404
        )


def test_cancel_reopen_updates_consistent_flags(client, db, admin_headers):
    identifier = db.appointments.insert_one(
        {**booking(), "email": "owner@example.com", "status": "pending", "active": True}
    ).inserted_id
    response = client.post(
        f"/admin/appointments/cancel/{identifier}",
        json={"reason": "Clinic closed"},
        headers=csrf(client),
    )
    assert response.status_code == 200
    appointment = db.appointments.find_one({"_id": identifier})
    assert appointment["status"] == "cancelled" and appointment["active"] is False
    assert (
        client.post(
            f"/admin/appointments/reopen/{identifier}", json={}, headers=csrf(client)
        ).status_code
        == 200
    )
    appointment = db.appointments.find_one({"_id": identifier})
    assert appointment["status"] == "pending" and appointment["active"] is True
    assert not appointment.get("cancelled") and not appointment.get("consulted")


def test_unprivileged_appointment_mutation_denied(client, db, user_headers):
    identifier = db.appointments.insert_one(
        {**booking(), "email": "owner@example.com", "status": "pending"}
    ).inserted_id
    assert (
        client.post(f"/admin/appointments/approve/{identifier}", headers=user_headers).status_code
        == 403
    )
    assert db.appointments.find_one({"_id": identifier})["status"] == "pending"


def test_appointment_lifecycle_rejects_invalid_transitions(client, db, admin_headers):
    identifier = db.appointments.insert_one(
        {**booking(), "email": "owner@example.com", "status": "pending", "active": True}
    ).inserted_id
    assert (
        client.post(f"/admin/appointments/complete/{identifier}", headers=csrf(client)).status_code
        == 409
    )
    assert (
        client.post(f"/admin/appointments/approve/{identifier}", headers=csrf(client)).status_code
        == 200
    )
    assert (
        client.post(f"/admin/appointments/approve/{identifier}", headers=csrf(client)).status_code
        == 409
    )
    assert (
        client.post(f"/admin/appointments/consulted/{identifier}", headers=csrf(client)).status_code
        == 200
    )
    record = db.appointments.find_one({"_id": identifier})
    assert record["consulted"] is True and record["status"] == "confirmed"
    assert (
        client.post(f"/admin/appointments/complete/{identifier}", headers=csrf(client)).status_code
        == 200
    )
    record = db.appointments.find_one({"_id": identifier})
    assert record["status"] == "completed" and record["active"] is False


def test_request_requires_published_clinic_and_valid_phone(client, user_headers):
    for invalid in [booking(), booking(clinic_id=str(uuid4())), listed(client, phone="none")]:
        result = client.post("/api/appointments", json=invalid, headers=user_headers)
        assert result.status_code == 400
    response = client.post(
        "/api/appointments", json=listed(client, clinic_name="Spoof"), headers=user_headers
    )
    assert (
        response.json["appointment"]["clinic_name"]
        == client.get("/api/studio").json["clinics"][0]["name"]
    )


def test_withdrawal_requires_pending_status_and_same_owner(client, db, user_headers):
    response = client.post("/api/appointments", json=listed(client), headers=user_headers)
    url = f"/api/appointments/{response.json['id']}/cancel"
    other = authenticate(client, db, email="second@example.test")
    assert client.post(url, headers=other).status_code == 404
    owner = authenticate(client, db)
    assert client.post(url, headers=owner).status_code == 200
    assert client.post(url, headers=owner).status_code == 404
    assert not db.appointments.find_one()["active"]
