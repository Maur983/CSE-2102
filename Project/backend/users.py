"""User blueprint endpoints: authentication, 2FA, messages, and settings."""
import sqlite3
from flask import Blueprint, jsonify, request, current_app

from mock_data import USERS, MESSAGES, MOCK_2FA_CODE
from twofa import is_valid_code_format, verify_totp, new_secret, provisioning_uri
from messages import request_parties

users_bp = Blueprint("users", __name__)

DATABASE_NAME = "database.db"


def _get_db_connection():
    conn = sqlite3.connect(DATABASE_NAME)
    conn.row_factory = sqlite3.Row
    return conn


def _get_text(body, field):
    """Return body[field] stripped if it is non-empty text, otherwise None."""
    value = body.get(field) if isinstance(body, dict) else None
    if isinstance(value, str) and value.strip():
        return value.strip()
    return None


def _find_user(user_id):
    """Return the user with this id, or None."""
    if current_app.config.get("TESTING"):
        for user in USERS:
            if user["user_id"] == user_id:
                return user
        return None

    conn = _get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM USERS WHERE user_id = ?", (user_id,))
    row = cursor.fetchone()
    conn.close()
    return dict(row) if row else None


@users_bp.route("/login", methods=["POST"])
def login():
    """Log in with a username and password."""
    body = request.get_json(silent=True)
    username = _get_text(body, "username")
    password = _get_text(body, "password")
    if username is None or password is None:
        return jsonify({"message": "username and password are required"}), 400

    if current_app.config.get("TESTING"):
        for user in USERS:
            if user["username"] == username and user["password"] == password:
                return jsonify({"message": "success", "user_id": user["user_id"]}), 200
        return jsonify({"message": "invalid username or password"}), 401

    conn = _get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT user_id FROM USERS WHERE username = ? AND password_hash = ?",
        (username, password)
    )
    user = cursor.fetchone()
    conn.close()
    if user:
        return jsonify({"message": "success", "user_id": user["user_id"]}), 200
    return jsonify({"message": "invalid username or password"}), 401


@users_bp.route("/signup", methods=["POST"])
def signup():
    """Create a new user account."""
    body = request.get_json(silent=True)
    username = _get_text(body, "username")
    password = _get_text(body, "password")
    if username is None or password is None:
        return jsonify({"message": "username and password are required"}), 400
    if len(password) < 8:
        return jsonify({"message": "password must be at least 8 characters"}), 400

    if current_app.config.get("TESTING"):
        if any(user["username"] == username for user in USERS):
            return jsonify({"message": "username already taken"}), 409
        new_user = {
            "user_id": max(user["user_id"] for user in USERS) + 1,
            "username": username,
            "password": password,
            "location": _get_text(body, "location") or "",
        }
        USERS.append(new_user)
        return jsonify({"message": "success", "user_id": new_user["user_id"]}), 201

    conn = _get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT 1 FROM USERS WHERE username = ?", (username,))
    if cursor.fetchone():
        conn.close()
        return jsonify({"message": "username already taken"}), 409

    location = _get_text(body, "location") or ""
    cursor.execute(
        "INSERT INTO USERS (username, password_hash, location, created_at) "
        "VALUES (?, ?, ?, datetime('now'))",
        (username, password, location)
    )
    conn.commit()
    new_user_id = cursor.lastrowid
    conn.close()
    return jsonify({"message": "success", "user_id": new_user_id}), 201


@users_bp.route("/2FA", methods=["POST"])
def two_factor():
    """Verify a user's 6-digit 2FA security code."""
    body = request.get_json(silent=True) or {}
    code = _get_text(body, "code")

    if code is None or not code.isdigit() or len(code) != 6:
        return jsonify({"message": "code must be 6 digits"}), 400

    if current_app.config.get("TESTING"):
        if code != MOCK_2FA_CODE:
            return jsonify({"message": "invalid code"}), 401
        return jsonify({"message": "success"}), 200

    if code != "123456":
        return jsonify({"message": "invalid code"}), 401
    return jsonify({"message": "success"}), 200


def _notify_new_message(cursor, sender, receiver_id, request_id, parties):
    """Tell the receiver about a new message, unless they already have an unread one
    for this request (so a long back-and-forth does not flood the bell)."""
    cursor.execute(
        "SELECT 1 FROM NOTIFICATIONS "
        "WHERE user_id = ? AND type = 'new_message' AND request_id = ? AND is_read = 0",
        (receiver_id, request_id),
    )
    if cursor.fetchone() is not None:
        return
    name = sender.get("username") or f"user {sender['user_id']}"
    cursor.execute(
        """
        INSERT INTO NOTIFICATIONS
        (user_id, type, request_id, listing_id, message, is_read, created_at)
        VALUES (?, 'new_message', ?, ?, ?, 0, datetime('now'))
        """,
        (receiver_id, request_id, parties["listing_id"],
         f'New message from {name} about "{parties["title"]}"'),
    )


def _check_message(body):
    """Check a send-message request.
    Returns (problem, details). problem is a (message, status) pair, or None if all is well."""
    text = _get_text(body, "text")
    request_id = body.get("request_id")
    sender = receiver = parties = None
    problem = None

    if text is None or len(text) > 500:
        problem = ("text is required (1 to 500 characters)", 400)
    elif request_id is not None and(isinstance(request_id,bool) or not isinstance(request_id,int)):
        problem = ("request_id must be an integer", 400)
    else:
        sender = _find_user(body.get("sender_id"))
        receiver = _find_user(body.get("receiver_id"))
        if sender is None or receiver is None:
            problem = ("sender_id and receiver_id must be existing users", 404)
        elif sender["user_id"] == receiver["user_id"]:
            problem = ("sender_id and receiver_id must be different users", 400)
        elif request_id is not None:
            # A message about a request is only allowed between that request's buyer and seller
            parties = request_parties(request_id)
            if parties is None:
                problem = ("request_id must belong to an existing request", 404)
            elif{sender["user_id"],receiver["user_id"]}!={parties["buyer_id"],parties["seller_id"]}:
                problem = ("only the buyer and seller of this request can message each other", 403)

    details = {"text": text, "request_id": request_id,
               "sender": sender, "receiver": receiver, "parties": parties}
    return problem, details


@users_bp.route("/message", methods=["POST"])
def send_message():
    """Send a message between a buyer and a seller about a purchase request.
    Read the conversation with GET /messages.
    ---
    tags: [Users]
    parameters:
      - name: body
        in: body
        required: true
        schema:
          type: object
          properties:
            sender_id: {type: integer, example: 2}
            receiver_id: {type: integer, example: 1}
            request_id: {type: integer, example: 1}
            text: {type: string, example: "Is the lamp still available?"}
    responses:
      201:
        description: Message sent ("success")
      400:
        description: Missing or invalid text, request_id, or sender and receiver are the same user
      403:
        description: Sender and receiver are not the buyer and seller of the request
      404:
        description: Sender, receiver or request not found
    """
    body = request.get_json(silent=True) or {}
    problem, msg = _check_message(body)
    if problem is not None:
        return jsonify({"message": problem[0]}), problem[1]

    sender, receiver = msg["sender"], msg["receiver"]

    if current_app.config.get("TESTING"):
        MESSAGES.append({
            "sender_id": sender["user_id"],
            "receiver_id": receiver["user_id"],
            "request_id": msg["request_id"],
            "text": msg["text"],
        })
        return jsonify({"message": "success"}), 201

    conn = _get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            """
            INSERT INTO MESSAGES 
            (sender_id, receiver_id, request_id, message_text, is_read, created_at)
            VALUES (?, ?, ?, ?, 0, datetime('now'))
            """,
            (sender["user_id"], receiver["user_id"], msg["request_id"], msg["text"])
        )
        if msg["parties"] is not None:
            _notify_new_message(cursor,sender,receiver["user_id"],msg["request_id"],msg["parties"])
        conn.commit()
    finally:
        conn.close()
    return jsonify({"message": "success"}), 201


@users_bp.route("/settings", methods=["GET"])
def settings():
    """Fetch the settings data profile details of a given user."""
    user = _find_user(request.args.get("user_id", type=int))
    if user is None:
        return jsonify({"message": "user_id must belong to an existing user"}), 404
    return jsonify({
        "message": "success",
        "username": user.get("username"),
        "password": user.get("password_hash"),
        "email": user.get("email"),
        "name": user.get("name"),
        "location": user.get("location"),
    }), 200

@users_bp.route("/settings_profile", methods=["POST"])
def profile():
    """Allow the user to edit their details
    that being name, username, password, location and email"""
    user_id = request.args.get("user_id", type=int)
    body = request.get_json(silent=True) or {}
    fields = ("username", "email", "name", "location")
    updates = {f: _get_text(body, f) for f in fields if _get_text(body, f)}
    password = _get_text(body, "password")
    if password is not None:
        if len(password) < 8:
            return (
            jsonify({"message": "Password must be at least 8 characters long"}),
            400,
        )
    updates["password_hash"] = password
    if user_id is None or not updates:
        return (
            jsonify({
                "message": (
                "user_id and at least one field (username, password, email,"
                " name, location) are required"
            )}),400,)
    conn = _get_db_connection()
    cursor = conn.cursor()
    try:
        set_clause = ", ".join(f"{f} = ?" for f in updates)
        cursor.execute(
            f"UPDATE USERS SET {set_clause} WHERE user_id = ?",
            [*updates.values(), user_id],
        )
        if cursor.rowcount == 0:
            return jsonify({"message": "user_id must belong to an existing user"}), 404
        conn.commit()
        cursor.execute(
            "SELECT username, email, name, location FROM USERS WHERE user_id = ?",
            (user_id,),
        )
        return jsonify({"message": "success", **dict(cursor.fetchone())}), 200
    except sqlite3.IntegrityError:
        return jsonify({"message": "username or email already taken"}), 409
    finally:
        conn.close()

@users_bp.route("/2fa/setup", methods=["POST"])
def two_factor_setup():
    """Start 2FA setup: create a secret and return the QR-code link.
    ---
    tags: [Users]
    parameters:
      - name: body
        in: body
        required: true
        schema:
          type: object
          properties:
            user_id: {type: integer, example: 1}
    responses:
      200:
        description: Returns otpauth_uri to show as a QR code
      404:
        description: User not found
    """
    body = request.get_json(silent=True) or {}
    user = _find_user(body.get("user_id"))
    if user is None:
        return jsonify({"message": "user_id must belong to an existing user"}), 404

    secret = new_secret()
    if current_app.config.get("TESTING"):
        user["totp_secret"] = secret
        user["twofa_enabled"] = 0
    else:
        conn = _get_db_connection()
        conn.execute(
            "UPDATE USERS SET totp_secret = ?, twofa_enabled = 0 WHERE user_id = ?",
            (secret, user["user_id"]),
        )
        conn.commit()
        conn.close()

    username = user.get("username") or f"user{user['user_id']}"
    return jsonify({
        "message": "success",
        "otpauth_uri": provisioning_uri(secret, username),
    }), 200


@users_bp.route("/2fa/verify_setup", methods=["POST"])
def two_factor_verify_setup():
    """Finish 2FA setup by entering the first code from the authenticator app.
    ---
    tags: [Users]
    parameters:
      - name: body
        in: body
        required: true
        schema:
          type: object
          properties:
            user_id: {type: integer, example: 1}
            code: {type: string, example: "123456"}
    responses:
      200:
        description: 2FA turned on
      400:
        description: Code is not 6 digits
      401:
        description: Code is wrong
      404:
        description: User not found
    """
    body = request.get_json(silent=True) or {}
    code = _get_text(body, "code")
    if not is_valid_code_format(code):
        return jsonify({"message": "code must be 6 digits"}), 400

    user = _find_user(body.get("user_id"))
    if user is None:
        return jsonify({"message": "user_id must belong to an existing user"}), 404
    if not verify_totp(user.get("totp_secret"), code):
        return jsonify({"message": "invalid code"}), 401

    if current_app.config.get("TESTING"):
        user["twofa_enabled"] = 1
    else:
        conn = _get_db_connection()
        conn.execute(
            "UPDATE USERS SET twofa_enabled = 1 WHERE user_id = ?", (user["user_id"],)
        )
        conn.commit()
        conn.close()
    return jsonify({"message": "2FA enabled"}), 200
