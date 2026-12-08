"""App setup for the Swap & Sell marketplace API."""
import sqlite3
from flasgger import Swagger
from flask import Flask, jsonify
from flask_cors import CORS
from items import items_bp
from messages import messages_bp
from notifications import notifications_bp
from purchase_requests import requests_bp
from users import users_bp

app = Flask(__name__)
CORS(app)

swagger = Swagger(
    app,
    template={
        "info": {
            "title": "Swap & Sell API",
            "description": "REST API for the Swap & Sell student marketplace.",
            "version": "1.0",
        }
    },
)

DB_PATH = "database.db"

def get_db_connection():
    """
    To make database connection
    """
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row  # Allows accessing columns by name
    return conn

app.register_blueprint(items_bp)
app.register_blueprint(users_bp)
app.register_blueprint(requests_bp)
app.register_blueprint(notifications_bp)
app.register_blueprint(messages_bp)


@app.route("/api/health", methods=["GET"])
def health():
    """Check that the API is running
    Returns a simple status payload. Useful for confirming the server
    (or Docker container) started correctly.
    ---
    tags:
      - Health
    responses:
      200:
        description: The API is up and responding
        schema:
          type: object
          properties:
            status:
              type: string
              example: ok
    """
    return jsonify({"status": "ok"}), 200

if __name__ == "__main__":
    app.run(debug=True, port=5001)
