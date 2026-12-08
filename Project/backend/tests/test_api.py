
"""HTTP tests for the Swap & Sell Marketplace API."""

from copy import deepcopy

import pytest

from main import app
from mock_data import ITEMS, MESSAGES, REQUESTS, USERS, MOCK_2FA_CODE

import pyotp

@pytest.fixture
def client():
    """Create a Flask test client."""
    app.config["TESTING"] = True
    with app.test_client() as test_client:
        yield test_client


@pytest.fixture(autouse=True)
def restore_mock_data():
    """Restore mock data after each test."""
    original_items = deepcopy(ITEMS)
    original_users = deepcopy(USERS)
    original_messages = deepcopy(MESSAGES)
    original_requests = deepcopy(REQUESTS)

    yield

    ITEMS[:] = original_items
    USERS[:] = original_users
    MESSAGES[:] = original_messages
    REQUESTS[:] = original_requests


# Health endpoint

def test_health(client):
    """Health endpoint returns the expected response."""
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.get_json() == {"status": "ok"}


# Items endpoints

def test_listing_buyer(client):
    """Buyer can retrieve an existing listing."""
    assert ITEMS
    item = ITEMS[0]

    response = client.get(
        "/listing_buyer",
        query_string={"item_id": item["item_id"]},
    )

    assert response.status_code == 200
    assert response.get_json() == item


def test_listing_buyer_invalid_id(client):
    """Missing item ID returns HTTP 400."""
    response = client.get("/listing_buyer")

    assert response.status_code == 400


def test_filter_items(client):
    """Filtering returns only active listings."""
    response = client.get("/filter")

    assert response.status_code == 200
    assert all(
        item["status"] == "active"
        for item in response.get_json()
    )


def test_filter_items_by_price(client):
    """Price filter excludes listings above the specified price."""
    response = client.get("/filter", query_string={"price": 10})

    assert response.status_code == 200
    assert all(
        item["price"] <= 10
        for item in response.get_json()
    )


def test_listing_seller(client):
    """Seller can create a valid listing."""
    assert USERS

    response = client.post(
        "/listing_seller",
        json={
            "seller_id": USERS[0]["user_id"],
            "title": "Test Desk",
            "description": "A desk for testing",
            "price": 40,
            "location": "Storrs, CT",
            "photos": ["desk1.jpg", "desk2.jpg"],
        },
    )

    assert response.status_code == 201
    assert response.get_json()["message"] == "success"


def test_listing_seller_invalid_input(client):
    """Invalid listing input returns HTTP 400."""
    response = client.post(
        "/listing_seller",
        json={"title": "", "price": -1},
    )

    assert response.status_code == 400


# User endpoints

def test_login(client):
    """Valid credentials successfully log in."""
    assert USERS
    user = USERS[0]

    response = client.post(
        "/login",
        json={
            "username": user["username"],
            "password": user["password"],
        },
    )

    assert response.status_code == 200
    assert response.get_json()["user_id"] == user["user_id"]


def test_login_invalid_credentials(client):
    """Incorrect credentials return HTTP 401."""
    response = client.post(
        "/login",
        json={"username": "unknown_user", "password": "wrong_password"},
    )

    assert response.status_code == 401


def test_signup(client):
    """A new user can create an account."""
    response = client.post(
        "/signup",
        json={
            "username": "test_signup_user",
            "password": "Password123",
            "location": "Storrs, CT",
        },
    )

    assert response.status_code == 201
    assert response.get_json()["message"] == "success"


def test_signup_invalid_input(client):
    """A short password is rejected."""
    response = client.post(
        "/signup",
        json={"username": "test_user", "password": "abc"},
    )

    assert response.status_code == 400


def test_two_factor(client):
    """Correct two-factor code is accepted."""
    response = client.post(
        "/2FA",
        json={"code": MOCK_2FA_CODE},
    )

    assert response.status_code == 200


def test_two_factor_invalid_code(client):
    """Incorrect six-digit code is rejected."""
    wrong_code = "000000" if MOCK_2FA_CODE != "000000" else "999999"

    response = client.post("/2FA", json={"code": wrong_code})

    assert response.status_code == 401


def test_send_message(client):
    """A valid message can be sent between two users."""
    assert len(USERS) >= 2

    response = client.post(
        "/message",
        json={
            "sender_id": USERS[0]["user_id"],
            "receiver_id": USERS[1]["user_id"],
            "text": "Is the item still available?",
        },
    )

    assert response.status_code == 201


def test_send_message_invalid_user(client):
    """A message involving an unknown user is rejected."""
    assert USERS

    response = client.post(
        "/message",
        json={
            "sender_id": -1,
            "receiver_id": USERS[0]["user_id"],
            "text": "Hello!",
        },
    )

    assert response.status_code == 404


def test_settings(client):
    """Settings returns the location for an existing user."""
    assert USERS
    user = USERS[0]

    response = client.get(
        "/settings",
        query_string={"user_id": user["user_id"]},
    )

    assert response.status_code == 200
    assert response.get_json()["location"] == user["location"]


def test_settings_unknown_user(client):
    """Unknown user ID returns HTTP 404."""
    response = client.get(
        "/settings",
        query_string={"user_id": -1},
    )

    assert response.status_code == 404


# Purchase request endpoints

def test_request_buyer(client):
    """A valid buyer can submit a purchase request."""
    item = next(
        (item for item in ITEMS if item["status"] == "active"),
        None,
    )
    assert item is not None

    buyer = next(
        (user for user in USERS
         if user["user_id"] != item["seller_id"]),
        None,
    )
    assert buyer is not None

    response = client.post(
        "/request_buyer",
        json={
            "item_id": item["item_id"],
            "buyer_id": buyer["user_id"],
            "budget": 50,
            "request": "I am interested in this item.",
        },
    )

    assert response.status_code == 201
    assert response.get_json()["message"] == "success"


def test_request_buyer_invalid_item(client):
    """A request for an unknown item is rejected."""
    assert USERS

    response = client.post(
        "/request_buyer",
        json={
            "item_id": -1,
            "buyer_id": USERS[0]["user_id"],
            "budget": 50,
            "request": "I am interested.",
        },
    )

    assert response.status_code == 400


def test_request_seller(client):
    """Seller can retrieve requests for an existing item."""
    assert ITEMS
    item = ITEMS[0]

    response = client.get(
        "/request_seller",
        query_string={"item_id": item["item_id"]},
    )

    assert response.status_code == 200
    assert isinstance(response.get_json(), list)


def test_request_seller_unknown_item(client):
    """Unknown item returns HTTP 404."""
    response = client.get(
        "/request_seller",
        query_string={"item_id": -1},
    )

    assert response.status_code == 404


def test_request_accept(client):
    """Seller can accept a pending purchase request."""
    item = next(
        (item for item in ITEMS if item["status"] == "active"),
        None,
    )
    assert item is not None

    buyer = next(
        (user for user in USERS
         if user["user_id"] != item["seller_id"]),
        None,
    )
    assert buyer is not None

    create_response = client.post(
        "/request_buyer",
        json={
            "item_id": item["item_id"],
            "buyer_id": buyer["user_id"],
            "budget": 50,
            "request": "Please consider my offer.",
        },
    )
    assert create_response.status_code == 201
    request_id = create_response.get_json()["request_id"]

    response = client.put(
        "/request_accept",
        json={
            "request_id": request_id,
            "seller_id": item["seller_id"],
            "accept": True,
            "code": MOCK_2FA_CODE,
        },
    )

    assert response.status_code == 200
    assert item["status"] == "sold"


def test_request_accept_rejects_wrong_seller(client):
    """A different user cannot accept the seller's request."""
    item = next(
        (item for item in ITEMS if item["status"] == "active"),
        None,
    )
    assert item is not None

    buyer = next(
        (user for user in USERS
         if user["user_id"] != item["seller_id"]),
        None,
    )
    assert buyer is not None

    create_response = client.post(
        "/request_buyer",
        json={
            "item_id": item["item_id"],
            "buyer_id": buyer["user_id"],
            "budget": 50,
            "request": "Please consider my offer.",
        },
    )
    assert create_response.status_code == 201
    request_id = create_response.get_json()["request_id"]

    response = client.put(
        "/request_accept",
        json={
            "request_id": request_id,
            "seller_id": buyer["user_id"],
            "accept": True,
        },
    )

    assert response.status_code == 403


def _make_pending_request(client):
    """Create a fresh pending request and return (item, request_id)."""
    item = next(i for i in ITEMS if i["status"] == "active")
    buyer = next(u for u in USERS if u["user_id"] != item["seller_id"])
    response = client.post(
        "/request_buyer",
        json={
            "item_id": item["item_id"],
            "buyer_id": buyer["user_id"],
            "budget": 20,
            "request": "Testing 2FA on accept.",
        },
    )
    assert response.status_code == 201
    return item, response.get_json()["request_id"]


def test_request_accept_without_code_is_rejected(client):
    """Accepting with no 2FA code returns 400 and does not sell the item."""
    item, request_id = _make_pending_request(client)
    response = client.put(
        "/request_accept",
        json={"request_id": request_id, "seller_id": item["seller_id"], "accept": True},
    )
    assert response.status_code == 400
    assert item["status"] == "active"


def test_request_accept_with_bad_code_format(client):
    """Codes that are not exactly 6 digits return 400."""
    item, request_id = _make_pending_request(client)
    for bad_code in ["12345", "abcdef", "1234567", 123456]:
        response = client.put(
            "/request_accept",
            json={
                "request_id": request_id,
                "seller_id": item["seller_id"],
                "accept": True,
                "code": bad_code,
            },
        )
        assert response.status_code == 400


def test_request_accept_with_wrong_code(client):
    """A well-formed but wrong code returns 401 and does not sell the item."""
    item, request_id = _make_pending_request(client)
    wrong = "000000" if MOCK_2FA_CODE != "000000" else "111111"
    response = client.put(
        "/request_accept",
        json={
            "request_id": request_id,
            "seller_id": item["seller_id"],
            "accept": True,
            "code": wrong,
        },
    )
    assert response.status_code == 401
    assert item["status"] == "active"


def test_request_reject_does_not_need_code(client):
    """Rejecting an offer works without a 2FA code."""
    item, request_id = _make_pending_request(client)
    response = client.put(
        "/request_accept",
        json={"request_id": request_id, "seller_id": item["seller_id"], "accept": False},
    )
    assert response.status_code == 200


def test_2fa_setup_and_verify(client):
    """User can set up 2FA and confirm it with a code from the authenticator."""
    user = USERS[0]
    setup = client.post("/2fa/setup", json={"user_id": user["user_id"]})
    assert setup.status_code == 200
    secret = pyotp.parse_uri(setup.get_json()["otpauth_uri"]).secret

    bad = client.post(
        "/2fa/verify_setup", json={"user_id": user["user_id"], "code": "12ab56"}
    )
    assert bad.status_code == 400

    good = client.post(
        "/2fa/verify_setup",
        json={"user_id": user["user_id"], "code": pyotp.TOTP(secret).now()},
    )
    assert good.status_code == 200


def test_2fa_setup_unknown_user(client):
    """Setting up 2FA for a user that does not exist returns 404."""
    response = client.post("/2fa/setup", json={"user_id": 99999})
    assert response.status_code == 404
