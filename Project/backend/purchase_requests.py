"""Request endpoints: buyers send requests, sellers view and accept them."""
import sqlite3
from flask import Blueprint, jsonify, request, current_app

from mock_data import ITEMS, REQUESTS, USERS, MOCK_2FA_CODE
from twofa import is_valid_code_format, verify_totp

requests_bp = Blueprint("purchase_requests", __name__)

DATABASE_NAME = "database.db"


def _get_db_connection():
    conn = sqlite3.connect(DATABASE_NAME)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")  # SQLite enforces FKs per connection
    return conn


def _is_int(value):
    """True for real integers (bool is a subclass of int, so exclude it)."""
    return isinstance(value, int) and not isinstance(value, bool)


def _find(rows, id_field, value):
    """Return the row whose id field matches value, or None."""
    for row in rows:
        if row[id_field] == value:
            return row
    return None


def _validate_fields(body):
    """Checks shared by mock and DB modes: types, budget and request text."""
    if not isinstance(body, dict):
        return "request body must be JSON"
    if not _is_int(body.get("item_id")):
        return "item_id must be an available item"
    if not _is_int(body.get("buyer_id")):
        return "buyer_id must be an existing user who is not the seller"
    budget = body.get("budget")
    if isinstance(budget, bool) or not isinstance(budget, (int, float)) or budget < 0:
        return "budget is required and must be a number 0 or more"
    reason = body.get("request")
    if not isinstance(reason, str) or not reason.strip() or len(reason) > 500:
        return "request is required (1 to 500 characters)"
    return None


def _validate_mock(body):
    problem = _validate_fields(body)
    if problem:
        return problem
    item = _find(ITEMS, "item_id", body["item_id"])
    if item is None or item["status"] != "active":
        return "item_id must be an available item"
    buyer = _find(USERS, "user_id", body["buyer_id"])
    if buyer is None or buyer["user_id"] == item["seller_id"]:
        return "buyer_id must be an existing user who is not the seller"
    # The duplicate-pending-request rule applies to the real database only
    # (see _validate_request); the mock data already contains pending requests.
    return None


def _validate_request(body):
    """Return an error message if a buyer request is invalid, otherwise None."""
    problem = _validate_fields(body)
    if problem:
        return problem

    conn = _get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute("SELECT status, seller_id FROM LISTINGS WHERE listing_id = ?",
                       (body["item_id"],))
        item = cursor.fetchone()
        if item is None or item["status"] != "active":
            return "item_id must be an available item"

        cursor.execute("SELECT 1 FROM USERS WHERE user_id = ?", (body["buyer_id"],))
        if cursor.fetchone() is None or body["buyer_id"] == item["seller_id"]:
            return "buyer_id must be an existing user who is not the seller"

        cursor.execute(
            "SELECT 1 FROM BUYER_REQUESTS "
            "WHERE listing_id = ? AND buyer_id = ? AND status = 'pending'",
            (body["item_id"], body["buyer_id"]))
        if cursor.fetchone() is not None:
            return "you already have a pending request for this item"
    finally:
        conn.close()
    return None


@requests_bp.route("/request_buyer", methods=["POST"])
def request_buyer():
    """Buyer sends a purchase request for an item.
    ---
    tags: [Requests]
    parameters:
      - name: body
        in: body
        required: true
        schema:
          type: object
          properties:
            item_id: {type: integer, example: 2}
            buyer_id: {type: integer, example: 1}
            budget: {type: number, example: 55}
            request: {type: string, example: "Expecting a baby in the spring"}
    responses:
      201:
        description: Request sent; returns message and request_id
      400:
        description: Invalid input, or buyer already has a pending request for the item
    """
    body = request.get_json(silent=True)
    testing = current_app.config.get("TESTING")
    problem = _validate_mock(body) if testing else _validate_request(body)
    if problem:
        return jsonify({"message": problem}), 400

    if testing:  # mock data for tests
        new_request = {
            "request_id": max((row["request_id"] for row in REQUESTS), default=0) + 1,
            "item_id": body["item_id"],
            "buyer_id": body["buyer_id"],
            "budget": float(body["budget"]),
            "reason": body["request"].strip(),
            "status": "pending",
        }
        REQUESTS.append(new_request)
        return jsonify({"message": "success", "request_id": new_request["request_id"]}), 201

    conn = _get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute("SELECT seller_id, title FROM LISTINGS WHERE listing_id = ?",
                       (body["item_id"],))
        listing = cursor.fetchone()
        if listing is None:
            return jsonify({"message": "item_id must be an available item"}), 400
        cursor.execute(
            """
            INSERT INTO BUYER_REQUESTS
            (listing_id, buyer_id, proposed_budget, reason, status, created_at)
            VALUES (?, ?, ?, ?, 'pending', datetime('now'))
            """,
            (body["item_id"], body["buyer_id"],
             float(body["budget"]), body["request"].strip()),
        )
        new_request_id = cursor.lastrowid
        # Tell the seller. Same transaction as the request: both are saved or neither.
        cursor.execute(
            """
            INSERT INTO NOTIFICATIONS
            (user_id, type, request_id, listing_id, message, is_read, created_at)
            VALUES (?, 'new_request', ?, ?, ?, 0, datetime('now'))
            """,
            (listing["seller_id"], new_request_id, body["item_id"],
             f'New request for "{listing["title"]}" with a ${float(body["budget"]):.2f} budget'),
        )
        conn.commit()
    finally:
        conn.close()
    return jsonify({"message": "success", "request_id": new_request_id}), 201


@requests_bp.route("/request_seller", methods=["GET"])
def request_seller():
    """Seller views requests for an item, highest budget first.
    ---
    tags: [Requests]
    parameters:
      - {name: item_id, in: query, type: integer, required: true}
      - {name: min_budget, in: query, type: number, required: false}
    responses:
      200:
        description: List of requests
      400:
        description: item_id missing
      404:
        description: Item not found
    """
    item_id = request.args.get("item_id", type=int)
    min_budget = request.args.get("min_budget", default=0.0, type=float)
    if item_id is None:
        return jsonify({"message": "item_id is required"}), 400

    if current_app.config.get("TESTING"):  # mock data for tests
        if _find(ITEMS, "item_id", item_id) is None:
            return jsonify({"message": "item_id must belong to an existing item"}), 404
        results = [row for row in REQUESTS
                   if row["item_id"] == item_id and row["budget"] >= min_budget]
        results.sort(key=lambda row: row["budget"], reverse=True)
        return jsonify(results), 200

    conn = _get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute("SELECT 1 FROM LISTINGS WHERE listing_id = ?", (item_id,))
        if cursor.fetchone() is None:
            return jsonify({"message": "item_id must belong to an existing item"}), 404
        # All table columns (the Requests page reads proposed_budget, pickup_option,
        # listing_id, ...) plus the item_id / budget names the mock data uses.
        cursor.execute(
            """
            SELECT *, listing_id AS item_id, proposed_budget AS budget
            FROM BUYER_REQUESTS
            WHERE listing_id = ? AND proposed_budget >= ?
            ORDER BY proposed_budget DESC
            """,
            (item_id, min_budget),
        )
        results = [dict(row) for row in cursor.fetchall()]
    finally:
        conn.close()
    return jsonify(results), 200


def _check_mock_code(body):
    """Return an error response if the mock 2FA code is missing or wrong, else None."""
    if not is_valid_code_format(body.get("code")):
        return jsonify({"message": "code must be 6 digits"}), 400
    if body["code"] != MOCK_2FA_CODE:
        return jsonify({"message": "invalid or expired code"}), 401
    return None


def _request_accept_mock(body):
    buy_request = _find(REQUESTS, "request_id", body.get("request_id"))
    if buy_request is None:
        return jsonify({"message": "request_id must belong to an existing request"}), 404
    if not isinstance(body.get("accept"), bool):
        return jsonify({"message": "accept must be true or false"}), 400
    item = _find(ITEMS, "item_id", buy_request["item_id"])
    if body.get("seller_id") != item["seller_id"]:
        return jsonify({"message": "only the seller of this item can respond"}), 403
    if buy_request["status"] != "pending" or item["status"] != "active":
        return jsonify({"message": "this request has already been handled"}), 400

    if body["accept"]:
        code_error = _check_mock_code(body)
        if code_error:
            return code_error
        buy_request["status"] = "accepted"
        item["status"] = "sold"
        for row in REQUESTS:
            if row["item_id"] == item["item_id"] and row["status"] == "pending":
                row["status"] = "rejected"
        result = {"message": "request accepted, item marked sold"}
    else:
        buy_request["status"] = "rejected"
        result = {"message": "request rejected"}
    return jsonify(result), 200


def _seller_code_error(row, code):
    """Return (body, status) if the seller's 2FA check fails, otherwise None."""
    if not is_valid_code_format(code):
        return {"message": "code must be 6 digits"}, 400
    if not row["twofa_enabled"]:
        return {
            "message": "set up two-factor authentication before accepting",
            "needs_setup": True,
        }, 403
    if not verify_totp(row["totp_secret"], code):
        return {"message": "invalid or expired code"}, 401
    return None


@requests_bp.route("/request_accept", methods=["PUT"])
def request_accept():
    """Seller accepts (true) or rejects (false) a pending request.
    Accepting requires a 6-digit code from the seller's authenticator app.
    ---
    tags: [Requests]
    parameters:
      - name: body
        in: body
        required: true
        schema:
          type: object
          properties:
            request_id: {type: integer, example: 1}
            seller_id: {type: integer, example: 1}
            accept: {type: boolean, example: true}
            code: {type: string, example: "123456"}
    responses:
      200:
        description: Request accepted or rejected
      400:
        description: Bad accept value or code format, or request already handled
      401:
        description: 2FA code is wrong or expired
      403:
        description: Not the seller, or seller has not set up 2FA
      404:
        description: Request not found
    """
    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        body = {}
    if current_app.config.get("TESTING"):
        return _request_accept_mock(body)

    conn = _get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            """
            SELECT BR.status AS req_status, L.status AS list_status, L.seller_id,
                   BR.listing_id, U.totp_secret, U.twofa_enabled
            FROM BUYER_REQUESTS BR
            JOIN LISTINGS L ON BR.listing_id = L.listing_id
            JOIN USERS U ON L.seller_id = U.user_id
            WHERE BR.request_id = ?
            """,
            (body.get("request_id"),)
        )
        row = cursor.fetchone()
        res_body = {"message": "success"}
        status_code = 200
        if row is None:
            res_body = {"message": "request_id must belong to an existing request"}
            status_code = 404
        elif not isinstance(body.get("accept"), bool):
            res_body = {"message": "accept must be true or false"}
            status_code = 400
        elif body.get("seller_id") != row["seller_id"]:
            res_body = {"message": "only the seller of this item can respond"}
            status_code = 403
        elif row["req_status"] != "pending" or row["list_status"] != "active":
            res_body = {"message": "this request has already been handled"}
            status_code = 400
        elif body["accept"] and (code_error := _seller_code_error(row, body.get("code"))):
            res_body, status_code = code_error
        elif not body["accept"]:
            cursor.execute(
                "UPDATE BUYER_REQUESTS SET status = 'rejected' WHERE request_id = ?",
                (body["request_id"],)
            )
            conn.commit()
            res_body = {"message": "request rejected"}
        else:
            cursor.execute(
                "UPDATE BUYER_REQUESTS SET status = 'accepted' WHERE request_id = ?",
                (body["request_id"],)
            )
            cursor.execute(
                "UPDATE LISTINGS SET status = 'sold' WHERE listing_id = ?",
                (row["listing_id"],)
            )
            cursor.execute(
                "UPDATE BUYER_REQUESTS SET status = 'rejected' "
                "WHERE listing_id = ? AND status = 'pending'",
                (row["listing_id"],)
            )
            conn.commit()
            res_body = {"message": "request accepted, item marked sold"}
    finally:
        conn.close()
    return jsonify(res_body), status_code
