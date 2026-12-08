"""Tests for the buyer and seller chat (POST /message and GET /messages).

The real-database tests give each test its own throwaway database file, so nothing touches
database.db. The mock-data tests use the same TESTING mode as the rest of the suite.
Run from the backend folder with:  python -m pytest
"""
import sqlite3
from copy import deepcopy

import pytest
from flask import Flask

import init_db
import messages
import mock_data
import notifications
import purchase_requests
import users

# Seed data (see init_db.py): request 1 is user 2's request for listing 1, which user 1 sells.
# User 3 also has a request on that listing (request 2), so in request 1's chat user 3 is an outsider.
BUYER, SELLER, OUTSIDER = 2, 1, 3


def _make_app():
    app = Flask(__name__)
    for blueprint in (users.users_bp, messages.messages_bp,
                      purchase_requests.requests_bp, notifications.notifications_bp):
        app.register_blueprint(blueprint)
    return app


@pytest.fixture()
def client(tmp_path, monkeypatch):
    db_file = str(tmp_path / "test.db")
    monkeypatch.setattr(init_db, "DB_PATH", db_file)
    for module in (users, messages, purchase_requests, notifications):
        monkeypatch.setattr(module, "DATABASE_NAME", db_file)
    init_db.init_db()
    app = _make_app()
    test_client = app.test_client()
    test_client.db_file = db_file
    return test_client


def send(client, sender, receiver, text, request_id=1):
    return client.post("/message", json={
        "sender_id": sender, "receiver_id": receiver, "request_id": request_id, "text": text,
    })


def read(client, user_id, request_id=1):
    return client.get(f"/messages?request_id={request_id}&user_id={user_id}")


# ---------- real database ----------

def test_buyer_and_seller_can_chat(client):
    assert send(client, BUYER, SELLER, "Is the lamp still available?").status_code == 201
    assert send(client, SELLER, BUYER, "Yes it is!").status_code == 201

    for viewer in (BUYER, SELLER):
        data = read(client, viewer).get_json()
        assert data["buyer_id"] == BUYER
        assert data["seller_id"] == SELLER
        assert data["item_title"] == "Desk lamp"
        assert [(m["sender_id"], m["text"]) for m in data["messages"]] == [
            (BUYER, "Is the lamp still available?"),
            (SELLER, "Yes it is!"),
        ]


def test_success_message_and_text_is_trimmed(client):
    response = send(client, BUYER, SELLER, "   hello   ")
    assert response.get_json() == {"message": "success"}
    assert read(client, SELLER).get_json()["messages"][0]["text"] == "hello"


def test_conversation_is_empty_before_anyone_writes(client):
    assert read(client, BUYER).get_json()["messages"] == []


def test_conversations_are_separate_per_request(client):
    send(client, BUYER, SELLER, "about request 1", request_id=1)
    send(client, OUTSIDER, SELLER, "about request 2", request_id=2)

    assert [m["text"] for m in read(client, SELLER, 1).get_json()["messages"]] == ["about request 1"]
    assert [m["text"] for m in read(client, SELLER, 2).get_json()["messages"]] == ["about request 2"]


def test_outsider_cannot_read_or_write(client):
    assert send(client, OUTSIDER, SELLER, "let me in").status_code == 403
    assert send(client, BUYER, OUTSIDER, "wrong person").status_code == 403
    assert read(client, OUTSIDER).status_code == 403


def test_cannot_message_yourself(client):
    assert send(client, BUYER, BUYER, "hi me").status_code == 400


def test_unknown_request_or_user(client):
    assert send(client, BUYER, SELLER, "hi", request_id=999).status_code == 404
    assert read(client, BUYER, request_id=999).status_code == 404
    assert send(client, 999, SELLER, "hi").status_code == 404


@pytest.mark.parametrize("change", [
    {"text": ""},
    {"text": "   "},
    {"text": "x" * 501},
    {"request_id": "1"},
    {"request_id": True},
])
def test_invalid_message_input(client, change):
    body = {"sender_id": BUYER, "receiver_id": SELLER, "request_id": 1, "text": "hi", **change}
    assert client.post("/message", json=body).status_code == 400


def test_message_without_a_request_still_works(client):
    """The original /message behaviour (no request context) is unchanged."""
    response = client.post("/message", json={"sender_id": BUYER, "receiver_id": SELLER, "text": "hello"})
    assert response.status_code == 201


def test_read_requires_numeric_ids(client):
    assert client.get("/messages").status_code == 400
    assert client.get("/messages?request_id=1").status_code == 400
    assert client.get("/messages?request_id=abc&user_id=1").status_code == 400


def test_receiver_gets_one_notification_until_they_read_it(client):
    send(client, BUYER, SELLER, "first")
    send(client, BUYER, SELLER, "second")  # the seller already has an unread one

    data = client.get(f"/notifications?user_id={SELLER}").get_json()
    notes = [n for n in data["notifications"] if n["type"] == "new_message"]
    assert len(notes) == 1
    assert notes[0]["request_id"] == 1
    assert notes[0]["listing_id"] == 1
    assert "marcus_lee" in notes[0]["message"]
    assert "Desk lamp" in notes[0]["message"]

    # Once they have seen it, the next message notifies them again
    client.put("/notifications_read", json={"user_id": SELLER})
    send(client, BUYER, SELLER, "third")
    data = client.get(f"/notifications?user_id={SELLER}").get_json()
    assert len([n for n in data["notifications"] if n["type"] == "new_message"]) == 2


def test_sender_is_not_notified(client):
    send(client, BUYER, SELLER, "hi")
    data = client.get(f"/notifications?user_id={BUYER}").get_json()
    assert [n for n in data["notifications"] if n["type"] == "new_message"] == []


def test_reading_marks_messages_to_you_as_read(client):
    send(client, BUYER, SELLER, "to the seller")
    send(client, SELLER, BUYER, "to the buyer")

    read(client, SELLER)  # the seller opens the chat

    rows = sqlite3.connect(client.db_file).execute(
        "SELECT receiver_id, is_read FROM MESSAGES ORDER BY message_id").fetchall()
    assert rows == [(SELLER, 1), (BUYER, 0)]


# ---------- mock data (TESTING mode) ----------

@pytest.fixture()
def mock_client():
    originals = {name: deepcopy(getattr(mock_data, name)) for name in ("MESSAGES", "REQUESTS", "ITEMS", "USERS")}
    app = _make_app()
    app.config["TESTING"] = True
    yield app.test_client()
    for name, original in originals.items():
        getattr(mock_data, name)[:] = original


def test_mock_buyer_and_seller_can_chat(mock_client):
    # Mock data: request 1 is user 2's request for item 1, sold by user 1
    assert send(mock_client, 2, 1, "Is the lamp still available?").status_code == 201
    data = read(mock_client, 1).get_json()
    assert data["buyer_id"] == 2 and data["seller_id"] == 1
    assert [m["text"] for m in data["messages"]] == ["Is the lamp still available?"]


def test_mock_outsider_is_refused(mock_client):
    assert send(mock_client, 3, 1, "hi").status_code == 403
    assert read(mock_client, 3).status_code == 403


def test_mock_unknown_request(mock_client):
    assert read(mock_client, 1, request_id=999).status_code == 404