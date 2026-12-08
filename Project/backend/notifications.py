"""Notification endpoints: users list their notifications and mark them read."""
import sqlite3
from flask import Blueprint, jsonify, request

notifications_bp = Blueprint("notifications", __name__)

DATABASE_NAME = "database.db"


def _get_db_connection():
    conn = sqlite3.connect(DATABASE_NAME)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def _is_int(value):
    return isinstance(value, int) and not isinstance(value, bool)


@notifications_bp.route("/notifications", methods=["GET"])
def list_notifications():
    """List a user's notifications, newest first.
    ---
    tags: [Notifications]
    parameters:
      - {name: user_id, in: query, type: integer, required: true}
      - {name: unread_only, in: query, type: boolean, required: false}
    responses:
      200:
        description: Object with unread_count and a notifications list
      400:
        description: user_id missing or not a number
    """
    user_id = request.args.get("user_id", type=int)
    if user_id is None:
        return jsonify({"message": "user_id is required and must be an integer"}), 400
    unread_only = request.args.get("unread_only", "false").lower() == "true"

    conn = _get_db_connection()
    try:
        cursor = conn.cursor()
        query = ("SELECT notification_id, type, request_id, listing_id, message, "
                 "is_read, created_at FROM NOTIFICATIONS WHERE user_id = ?")
        if unread_only:
            query += " AND is_read = 0"
        query += " ORDER BY notification_id DESC"
        cursor.execute(query, (user_id,))
        rows = [dict(row) for row in cursor.fetchall()]
        cursor.execute(
            "SELECT COUNT(*) FROM NOTIFICATIONS WHERE user_id = ? AND is_read = 0",
            (user_id,))
        unread_count = cursor.fetchone()[0]
    finally:
        conn.close()
    return jsonify({"unread_count": unread_count, "notifications": rows}), 200


@notifications_bp.route("/notifications_read", methods=["PUT"])
def mark_notifications_read():
    """Mark notifications as read. Omit notification_ids to mark all of them.
    ---
    tags: [Notifications]
    parameters:
      - name: body
        in: body
        required: true
        schema:
          type: object
          properties:
            user_id: {type: integer, example: 2}
            notification_ids: {type: array, items: {type: integer}, example: [1, 2]}
    responses:
      200:
        description: Notifications marked read; returns how many were updated
      400:
        description: Invalid input
    """
    body = request.get_json(silent=True)
    if not isinstance(body, dict) or not _is_int(body.get("user_id")):
        return jsonify({"message": "user_id is required and must be an integer"}), 400
    ids = body.get("notification_ids")
    if ids is not None and (not isinstance(ids, list) or not all(_is_int(i) for i in ids)):
        return jsonify({"message": "notification_ids must be a list of integers"}), 400

    conn = _get_db_connection()
    try:
        cursor = conn.cursor()
        # The user_id filter means nobody can mark someone else's notifications.
        if ids is None:
            cursor.execute(
                "UPDATE NOTIFICATIONS SET is_read = 1 WHERE user_id = ? AND is_read = 0",
                (body["user_id"],))
        elif ids:
            marks = ",".join("?" for _ in ids)
            cursor.execute(
                f"UPDATE NOTIFICATIONS SET is_read = 1 "
                f"WHERE user_id = ? AND is_read = 0 AND notification_id IN ({marks})",
                (body["user_id"], *ids))
        updated = cursor.rowcount if ids != [] else 0
        conn.commit()
    finally:
        conn.close()
    return jsonify({"message": "success", "updated": updated}), 200
