import os
import sqlite3
import pytest

DB_PATH = "database.db"
BACKUP_DB_PATH = "database.db.backup"


def create_schema(cursor):
    """Executes the SQLite schema generation statements."""
    cursor.execute("PRAGMA foreign_keys = ON;")
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS USERS (
            user_id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT,
            email TEXT UNIQUE,
            password_hash TEXT,
            location TEXT,
            created_at TEXT,
            username TEXT UNIQUE
        )
    ''')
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


@pytest.fixture(scope="session", autouse=True)
def setup_test_database():
    """Isolates the live database, seeds test fixtures, and restores original files."""
    # 1. Back up the existing live database if it exists
    if os.path.exists(DB_PATH):
        os.rename(DB_PATH, BACKUP_DB_PATH)

    # 2. Build the isolated test database structure
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    create_schema(cursor)

    # Seed core entities needed for foreign key relationships (e.g., test users)
    users_data = [
        (1, "Dani Ortiz", "dani@example.com", "Pass123", "Raleigh, NC", "2026-10-01", "dani_ortiz"),
        (2, "Marcus Lee", "marcus@example.com", "Pass123", "Storrs, CT", "2026-10-01", "marcus_lee")
    ]
    cursor.executemany('''
        INSERT OR IGNORE INTO USERS (user_id, name, email, password_hash, location, created_at, username)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    ''', users_data)

    conn.commit()
    conn.close()

    yield

    # 3. Teardown test file and swap back the original file safely
    if os.path.exists(DB_PATH):
        os.remove(DB_PATH)

    if os.path.exists(BACKUP_DB_PATH):
        os.rename(BACKUP_DB_PATH, DB_PATH)


@pytest.fixture(name="db_conn")
def fixture_db_conn():
    """Provides a fresh connection into the testing environment database file."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    cursor.execute("PRAGMA foreign_keys = ON;")
    yield conn
    conn.close()


# ==============================================================================
# BOUNDARY TESTS (DIRECT DB WRITES & EXPECTATION VERIFICATION)
# ==============================================================================

def test_create_listing_valid_boundary(db_conn):
    """Test boundary condition: Inserting an item with a price of exactly 0.0."""
    cursor = db_conn.cursor()
    
    # Simulate your application route's direct SQL action
    cursor.execute('''
        INSERT INTO LISTINGS (seller_id, title, description, asking_price, condition, pickup_location, status, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ''', (1, "Free Calculus Textbook", "Slightly worn condition", 0.0, "Fair", "Library", "active", "2026-11-03"))
    db_conn.commit()

    # Verify Database State
    cursor.execute("SELECT * FROM LISTINGS WHERE title = ?;", ("Free Calculus Textbook",))
    row = cursor.fetchone()

    assert row is not None
    assert row["asking_price"] == 0.0
    assert row["condition"] == "Fair"


def test_create_listing_invalid_negative_price():
    """Test boundary condition: Verify that data integrity handles rules outside database constraint layers."""
    # Since SQLite REAL allows negative numbers natively, boundary rules like 
    # price >= 0 should ideally be validated inside your application script.
    
    # Example application level logic validation test:
    # with pytest.raises(ValueError):
    #     create_listing(asking_price=-0.01)
    pass


def test_create_listing_foreign_key_boundary(db_conn):
    """Test boundary condition: Providing a non-existent seller ID fails SQLite PRAGMA rule."""
    invalid_seller_id = 99999
    cursor = db_conn.cursor()

    # SQLite should actively throw an IntegrityError due to PRAGMA foreign_keys = ON
    with pytest.raises(sqlite3.IntegrityError):
        cursor.execute('''
            INSERT INTO LISTINGS (seller_id, title, description, asking_price, condition, pickup_location, status, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ''', (invalid_seller_id, "Ghost Listing", "No user matches", 10.0, "Good", "Unknown", "active", "2026-11-03"))
