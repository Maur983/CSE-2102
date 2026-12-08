"""Chat endpoints: read the conversation between a buyer and a seller about one request.

Sending a message is POST /message (in users.py). Every conversation belongs to one
purchase request and has exactly two people: that request's buyer and the item's seller.
"""
import sqlite3
from flask import Blueprint, jsonify, request, current_app

from mock_data import ITEMS, MESSAGES, REQUESTS

messages_bp = Blueprint("messages", __name__)

DATABASE_NAME = "database.db"


def _get_db_connection():
    conn = sqlite3.connect(DATABASE_NAME)
    conn.row_factory = sqlite3.Row
    return conn


def request_parties(request_id):
    """Return the buyer, seller and listing of a purchase request, or None if it does not exist."""
    if current_app.config.get("TESTING"):
        buy_request = next((r for r in REQUESTS if r["request_id"] == request_id), None)
        if buy_request is None:
            return None
        item = next((i for i in ITEMS if i["item_id"] == buy_request["item_id"]), None)
        if item is None:
            return None
        return {
            "buyer_id": buy_request["buyer_id"],
            "seller_id": item["seller_id"],
            "listing_id": item["item_id"],
            "title": item["title"],
        }

    conn = _get_db_connection()
    try:
        row = conn.execute(
            """
            SELECT BR.buyer_id, L.seller_id, L.listing_id, L.title
            FROM BUYER_REQUESTS BR
            JOIN LISTINGS L ON BR.listing_id = L.listing_id
            WHERE BR.request_id = ?
            """,
            (request_id,),
        ).fetchone()
    finally:
        conn.close()
    return dict(row) if row else None


@messages_bp.route("/messages", methods=["GET"])
def list_messages():
    """Get the conversation about one purchase request, oldest message first.
    Only the request's buyer and the item's seller can read it. Messages
    addressed to user_id are marked as read.
    ---
    tags: [Messages]
    parameters:
      - {name: request_id, in: query, type: integer, required: true}
      - {name: user_id, in: query, type: integer, required: true}
    responses:
      200:
        description: Object with item_title, buyer_id, seller_id and a messages list
      400:
        description: request_id or user_id missing or not a number
      403:
        description: user_id is not the buyer or the seller of this request
      404:
        description: Request not found
    """
    request_id = request.args.get("request_id", type=int)
    user_id = request.args.get("user_id", type=int)
    if request_id is None or user_id is None:
        return jsonify({"message": "request_id and user_id are required and must be integers"}), 400

    parties = request_parties(request_id)
    if parties is None:
        return jsonify({"message": "request_id must belong to an existing request"}), 404
    if user_id not in (parties["buyer_id"], parties["seller_id"]):
        return jsonify({"message":"Access restricted: Only buyer and seller of this item."}),403

    if current_app.config.get("TESTING"):  # mock data for tests
        conversation = [
            {
                "message_id": position,
                "sender_id": m["sender_id"],
                "receiver_id": m["receiver_id"],
                "request_id": m["request_id"],
                "text": m["text"],
                "created_at": m.get("created_at"),
                "is_read": 1,
            }
            for position, m in enumerate(MESSAGES, start=1)
            if m.get("request_id") == request_id
        ]
    else:
        conn = _get_db_connection()
        try:
            cursor = conn.cursor()
            cursor.execute(
                """
                SELECT message_id, sender_id, receiver_id, request_id,
                       message_text AS text, created_at, is_read
                FROM MESSAGES
                WHERE request_id = ?
                ORDER BY message_id ASC
                """,
                (request_id,),
            )
            conversation = [dict(row) for row in cursor.fetchall()]
            cursor.execute(
                "UPDATE MESSAGES SET is_read = 1 "
                "WHERE request_id = ? AND receiver_id = ? AND is_read = 0",
                (request_id, user_id),
            )
            conn.commit()
        finally:
            conn.close()

    return jsonify({
        "request_id": request_id,
        "item_title": parties["title"],
        "buyer_id": parties["buyer_id"],
        "seller_id": parties["seller_id"],
        "messages": conversation,
    }), 200
