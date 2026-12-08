"""Item endpoints: create, view and filter listings."""
import sqlite3
from flask import Blueprint, jsonify, request, current_app

from mock_data import ITEMS, USERS

items_bp = Blueprint("items", __name__)

DATABASE_NAME = "database.db"

def _get_db_connection():
    conn = sqlite3.connect(DATABASE_NAME)
    conn.row_factory = sqlite3.Row
    return conn


@items_bp.route("/listing_buyer", methods=["GET"])
def listing_buyer():
    """Return one item by its id.
    ---
    tags: [Items]
    parameters:
      - {name: item_id, in: query, type: integer, required: true}
    responses:
      200:
        description: The item
      400:
        description: item_id missing or not a number
      404:
        description: Item not found
    """
    item_id = request.args.get("item_id", type=int)
    if item_id is None:
        return jsonify({"message": "item_id is required and must be an integer"}), 400
    if current_app.config.get("TESTING"): #The mockdata for testing
        for item in ITEMS:
            if item["item_id"] == item_id:
                return jsonify(item), 200
        return jsonify({"message": "item not found"}), 404
    conn = _get_db_connection() #Database connection
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM LISTINGS WHERE listing_id = ?', (item_id,))
    row = cursor.fetchone()
    conn.close()
    if row is None:
        return jsonify({'message': 'item not found'}), 404
    return jsonify(dict(row)), 200

@items_bp.route("/filter", methods=["GET"])
def filter_items():
    """Return active items that match price, location and item name filters.
    ---
    tags: [Items]
    parameters:
      - {name: price, in: query, type: number, required: false}
      - {name: location, in: query, type: string, required: false}
      - {name: item, in: query, type: string, required: false}
    responses:
      200:
        description: List of matching items
    """
    max_price = request.args.get("price", type=float)
    location = request.args.get("location", "").lower()
    name = request.args.get("item", "").lower()
    results = []
    if current_app.config.get("TESTING"): #The mockdata for testing
        for item in ITEMS:
            if item["status"] != "active":
                continue
            if max_price is not None and item["price"] > max_price:
                continue
            if location and location not in item["location"].lower():
                continue
            if name and name not in item["title"].lower():
                continue
            results.append(item)
        return jsonify(results), 200
    conn = _get_db_connection() #Database connection
    cursor = conn.cursor()
    query = 'SELECT * FROM LISTINGS WHERE status = ?'
    params = ['active']
    if max_price is not None:
        query += ' AND asking_price <= ?'
        params.append(max_price)
    if location:
        query += ' AND LOWER(pickup_location) LIKE ?'
        params.append(f"%{location}%")
    if name:
        query += ' AND LOWER(title) LIKE ?'
        params.append(f"%{name}%")
    cursor.execute(query, params)
    rows = cursor.fetchall()
    conn.close()
    results = [dict(row) for row in rows]
    return jsonify(results), 200

def _validate_listing(body):
    """Return an error message if the new listing is invalid, otherwise None."""
    if not isinstance(body, dict):
        return "request body must be JSON"
    for field in ("title", "description"):
        value = body.get(field)
        if not isinstance(value, str) or not value.strip():
            return f"{field} is required and must be text"
    price = body.get("price")
    if isinstance(price, bool) or not isinstance(price, (int, float)) or price < 0:
        return "price is required and must be a number 0 or more"
    photos = body.get("photos")
    if not isinstance(photos, list) or not 2 <= len(photos) <= 3:
        return "photos must be a list of 2 to 3 image names"
    if not any(user["user_id"] == body.get("seller_id") for user in USERS):
        return "seller_id must belong to an existing user"
    return None

@items_bp.route("/listing_seller", methods=["POST"])
def listing_seller():
    """Create a new listing from the JSON body.
    ---
    tags: [Items]
    parameters:
      - name: body
        in: body
        required: true
        schema:
          type: object
          properties:
            seller_id: {type: integer, example: 1}
            title: {type: string, example: "Mini fridge"}
            description: {type: string, example: "Works great"}
            price: {type: number, example: 40}
            location: {type: string, example: "Storrs, CT"}
            photos: {type: array, items: {type: string}, example: ["f1.jpg", "f2.jpg"]}
    responses:
      201:
        description: Listing created; returns message and item_id
      400:
        description: Invalid input
    """
    body = request.get_json(silent=True)
    problem = _validate_listing(body)
    if problem:
        return jsonify({"message": problem}), 400
    if current_app.config.get("TESTING"): #The mockdata for testing
        new_item = {
            "item_id": max(item["item_id"] for item in ITEMS) + 1,
            "seller_id": body["seller_id"],
            "title": body["title"].strip(),
            "description": body["description"].strip(),
            "price": float(body["price"]),
            "location": body.get("location", ""),
            "photos": body["photos"],
            "status": "active",
        }
        ITEMS.append(new_item)
        return jsonify({"message": "success", "item_id": new_item["item_id"]}), 201
    conn = _get_db_connection() #Database connection
    cursor = conn.cursor()
    try:
        cursor.execute(
            """
            INSERT INTO LISTINGS 
            (seller_id, title, description, asking_price, pickup_location, status, created_at)
            VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
            """,
            (
                body['seller_id'],
                body['title'].strip(),
                body['description'].strip(),
                float(body['price']),
                body.get('location', ''),
                'active'
            )
        )
        conn.commit()
        new_item_id = cursor.lastrowid
    except sqlite3.IntegrityError as e:
        conn.close()
        return jsonify({'message': f'Database error: {str(e)}'}), 400
    conn.close()
    return jsonify({'message': 'success', 'item_id': new_item_id}), 201
