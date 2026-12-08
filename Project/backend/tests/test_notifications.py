"""Tests for buyer purchase requests and seller notifications (real database mode).

Each test gets its own throwaway database file, so nothing touches database.db.
Run from the backend folder with:  python -m pytest
"""
import pytest
from flask import Flask

import init_db
import notifications
import purchase_requests

# Seed data (see init_db.py): listing 2 belongs to seller user 2; user 1 is a buyer.
VALID = {"item_id": 2, "buyer_id": 1, "budget": 55, "request": "Expecting a baby"}


@pytest.fixture()
def client(tmp_path, monkeypatch):
    db_file = str(tmp_path / "test.db")
    monkeypatch.setattr(init_db, "DB_PATH", db_file)
    monkeypatch.setattr(purchase_requests, "DATABASE_NAME", db_file)
    monkeypatch.setattr(notifications, "DATABASE_NAME", db_file)
    init_db.init_db()
    app = Flask(__name__)
    app.register_blueprint(purchase_requests.requests_bp)
    app.register_blueprint(notifications.notifications_bp)
    return app.test_client()


def test_request_is_saved_and_visible_to_seller(client):
    response = client.post("/request_buyer", json=VALID)
    assert response.status_code == 201
    request_id = response.get_json()["request_id"]

    listed = client.get("/request_seller?item_id=2").get_json()
    assert [row["request_id"] for row in listed] == [request_id]
    assert listed[0]["budget"] == 55.0
    assert listed[0]["reason"] == "Expecting a baby"


def test_request_seller_returns_both_column_and_mock_field_names(client):
    """The Requests page reads table columns; the listing page and mock data use aliases."""
    client.post("/request_buyer", json=VALID)
    row = client.get("/request_seller?item_id=2").get_json()[0]
    for column in ("request_id", "listing_id", "buyer_id", "proposed_budget", "reason",
                   "status", "created_at", "pickup_option", "preferred_location",
                   "max_distance_miles", "pickup_time", "needs_delivery"):
        assert column in row
    assert row["item_id"] == row["listing_id"] == 2
    assert row["budget"] == row["proposed_budget"] == 55.0


def test_seller_gets_a_notification(client):
    request_id = client.post("/request_buyer", json=VALID).get_json()["request_id"]

    data = client.get("/notifications?user_id=2").get_json()
    assert data["unread_count"] == 1
    note = data["notifications"][0]
    assert note["type"] == "new_request"
    assert note["request_id"] == request_id
    assert note["listing_id"] == 2
    assert "Baby stroller" in note["message"]
    assert "55.00" in note["message"]


def test_buyer_is_not_notified(client):
    client.post("/request_buyer", json=VALID)
    data = client.get("/notifications?user_id=1").get_json()
    assert data["unread_count"] == 0
    assert data["notifications"] == []


def test_duplicate_pending_request_rejected_and_not_notified(client):
    assert client.post("/request_buyer", json=VALID).status_code == 201
    second = client.post("/request_buyer", json={**VALID, "budget": 50})
    assert second.status_code == 400
    assert client.get("/notifications?user_id=2").get_json()["unread_count"] == 1


def test_seller_cannot_request_own_item(client):
    response = client.post("/request_buyer", json={**VALID, "buyer_id": 2})
    assert response.status_code == 400
    assert client.get("/notifications?user_id=2").get_json()["notifications"] == []


@pytest.mark.parametrize("change", [
    {"budget": -1},
    {"budget": "55"},
    {"request": "   "},
    {"request": "x" * 501},
    {"item_id": "2"},
    {"item_id": 999},
])
def test_invalid_requests_rejected(client, change):
    assert client.post("/request_buyer", json={**VALID, **change}).status_code == 400


def test_mark_all_read(client):
    client.post("/request_buyer", json=VALID)
    response = client.put("/notifications_read", json={"user_id": 2})
    assert response.get_json()["updated"] == 1
    assert client.get("/notifications?user_id=2").get_json()["unread_count"] == 0
    unread = client.get("/notifications?user_id=2&unread_only=true").get_json()
    assert unread["notifications"] == []


def test_cannot_mark_someone_elses_notifications(client):
    client.post("/request_buyer", json=VALID)
    response = client.put("/notifications_read", json={"user_id": 3, "notification_ids": [1]})
    assert response.get_json()["updated"] == 0
    assert client.get("/notifications?user_id=2").get_json()["unread_count"] == 1


def test_notifications_input_validation(client):
    assert client.get("/notifications").status_code == 400
    assert client.put("/notifications_read", json={}).status_code == 400
    bad_ids = client.put("/notifications_read", json={"user_id": 2, "notification_ids": ["x"]})
    assert bad_ids.status_code == 400