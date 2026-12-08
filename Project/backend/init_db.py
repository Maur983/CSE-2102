"""Creating a database"""
import sqlite3
import os

DB_PATH = "database.db"


def init_db():
    """Create the tables (if missing), migrate older databases, and seed mock data."""
    db_exists = os.path.exists(DB_PATH)
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute("PRAGMA foreign_keys = ON;")

    cursor.execute('''
        CREATE TABLE IF NOT EXISTS USERS (
            user_id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT,
            email TEXT UNIQUE,
            password_hash TEXT,
            location TEXT,
            created_at TEXT,
            username TEXT UNIQUE,
            totp_secret TEXT,
            twofa_enabled INTEGER DEFAULT 0
        )
    ''')

    # Add 2FA columns to databases created before TT2-2
    for column_sql in (
        "ALTER TABLE USERS ADD COLUMN totp_secret TEXT",
        "ALTER TABLE USERS ADD COLUMN twofa_enabled INTEGER DEFAULT 0",
    ):
        try:
            cursor.execute(column_sql)
        except sqlite3.OperationalError:
            pass  # column already exists

    cursor.execute('''
        CREATE TABLE IF NOT EXISTS LISTINGS (
            listing_id INTEGER PRIMARY KEY AUTOINCREMENT,
            seller_id INTEGER,
            title TEXT,
            description TEXT,
            asking_price REAL,
            condition TEXT,
            pickup_location TEXT,
            status TEXT,
            created_at TEXT,
            FOREIGN KEY (seller_id) REFERENCES USERS (user_id)
        )
    ''')

    cursor.execute('''
        CREATE TABLE IF NOT EXISTS BUYER_REQUESTS (
            request_id INTEGER PRIMARY KEY AUTOINCREMENT,
            listing_id INTEGER,
            buyer_id INTEGER,
            proposed_budget REAL,
            reason TEXT,
            preferred_location TEXT,
            max_distance_miles REAL,
            pickup_option TEXT,
            needs_delivery INTEGER,
            pickup_time TEXT,
            status TEXT,
            created_at TEXT,
            FOREIGN KEY (listing_id) REFERENCES LISTINGS (listing_id),
            FOREIGN KEY (buyer_id) REFERENCES USERS (user_id)
        )
    ''')

    # Migration for databases created before the reason column existed
    cursor.execute("PRAGMA table_info(BUYER_REQUESTS)")
    if "reason" not in [col[1] for col in cursor.fetchall()]:
        cursor.execute("ALTER TABLE BUYER_REQUESTS ADD COLUMN reason TEXT")

    cursor.execute('''
        CREATE TABLE IF NOT EXISTS MESSAGES (
            message_id INTEGER PRIMARY KEY AUTOINCREMENT,
            sender_id INTEGER,
            receiver_id INTEGER,
            request_id INTEGER,
            message_text TEXT,
            created_at TEXT,
            is_read INTEGER,
            FOREIGN KEY (sender_id) REFERENCES USERS (user_id),
            FOREIGN KEY (receiver_id) REFERENCES USERS (user_id),
            FOREIGN KEY (request_id) REFERENCES BUYER_REQUESTS (request_id)
        )
    ''')

    cursor.execute('''
        CREATE TABLE IF NOT EXISTS REVIEWS (
            review_id INTEGER PRIMARY KEY AUTOINCREMENT,
            reviewer_id INTEGER,
            reviewed_user_id INTEGER,
            rating INTEGER,
            comment TEXT,
            created_at TEXT,
            FOREIGN KEY (reviewer_id) REFERENCES USERS (user_id),
            FOREIGN KEY (reviewed_user_id) REFERENCES USERS (user_id)
        )
    ''')

    cursor.execute('''
        CREATE TABLE IF NOT EXISTS REQUEST_REVIEW (
            review_id INTEGER PRIMARY KEY AUTOINCREMENT,
            request_id INTEGER,
            seller_id INTEGER,
            decision TEXT,
            notes TEXT,
            reviewed_at TEXT,
            FOREIGN KEY (request_id) REFERENCES BUYER_REQUESTS (request_id),
            FOREIGN KEY (seller_id) REFERENCES USERS (user_id)
        )
    ''')

    # Notifications shown to a user (e.g. a seller told about a new buyer request)
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS NOTIFICATIONS (
            notification_id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            type TEXT,
            request_id INTEGER,
            listing_id INTEGER,
            message TEXT,
            is_read INTEGER DEFAULT 0,
            created_at TEXT,
            FOREIGN KEY (user_id) REFERENCES USERS (user_id),
            FOREIGN KEY (request_id) REFERENCES BUYER_REQUESTS (request_id),
            FOREIGN KEY (listing_id) REFERENCES LISTINGS (listing_id)
        )
    ''')

    # Seed mock data for first run
    users_data = [
        (1, "Dani Ortiz", "dani@example.com", "Password123",
         "Raleigh, NC", "2026-10-01", "dani_ortiz"),
        (2, "Marcus Lee", "marcus@example.com", "Password123",
         "Storrs, CT", "2026-10-01", "marcus_lee"),
        (3, "Priya S", "priya@example.com", "Password123",
         "Stamford, CT", "2026-10-01", "priya_s"),
    ]
    cursor.executemany('''
        INSERT OR IGNORE INTO USERS
        (user_id, name, email, password_hash, location, created_at, username)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    ''', users_data)

    listings_data = [
        (1, 1, "Desk lamp", "LED lamp, three brightness levels",
         15.0, "Good", "Storrs, CT", "active", "2026-10-01"),
        (2, 2, "Baby stroller", "Lightly used stroller, folds flat",
         60.0, "Like New", "Raleigh, NC", "active", "2026-10-01"),
        (3, 3, "Calculus textbook", "Stewart Calculus 8th edition, some highlighting",
         0.0, "Fair", "Stamford, CT", "active", "2026-10-01"),
    ]
    cursor.executemany('''
        INSERT OR IGNORE INTO LISTINGS
        (listing_id, seller_id, title, description, asking_price,
         condition, pickup_location, status, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ''', listings_data)

    requests_data = [
        (1, 1, 2, 15.0, "Campus", 5.0, "Pickup", 0, "Evening", "pending", "2026-10-02"),
        (2, 1, 3, 12.0, "Library", 10.0, "Pickup", 0, "Night", "pending", "2026-10-02"),
    ]
    cursor.executemany('''
        INSERT OR IGNORE INTO BUYER_REQUESTS
        (request_id, listing_id, buyer_id, proposed_budget, preferred_location,
         max_distance_miles, pickup_option, needs_delivery, pickup_time, status, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ''', requests_data)

    conn.commit()
    conn.close()

    if not db_exists:
        print("Database initialized and mock data seeded successfully!")
    else:
        print("Database already exists. Verified schema.")


if __name__ == "__main__":
    init_db()
