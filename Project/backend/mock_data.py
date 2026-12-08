"""Mock data used by the API until the database is connected."""

USERS = [
    {"user_id": 1, "username": "dani_ortiz", "password": "Password123",
     "location": "Raleigh, NC"},
    {"user_id": 2, "username": "marcus_lee", "password": "Password123",
     "location": "Storrs, CT"},
    {"user_id": 3, "username": "priya_s", "password": "Password123",
     "location": "Stamford, CT"},
]

ITEMS = [
    {"item_id": 1, "seller_id": 1, "title": "Desk lamp",
     "description": "LED lamp, three brightness levels", "price": 15.0,
     "location": "Storrs, CT", "photos": ["lamp1.jpg", "lamp2.jpg"],
     "status": "active"},
    {"item_id": 2, "seller_id": 2, "title": "Baby stroller",
     "description": "Lightly used stroller, folds flat", "price": 60.0,
     "location": "Raleigh, NC", "photos": ["stroller1.jpg", "stroller2.jpg"],
     "status": "active"},
    {"item_id": 3, "seller_id": 3, "title": "Calculus textbook",
     "description": "Stewart Calculus 8th edition, some highlighting",
     "price": 0.0, "location": "Stamford, CT",
     "photos": ["book1.jpg", "book2.jpg"], "status": "active"},
]

REQUESTS = [
    {"request_id": 1, "item_id": 1, "buyer_id": 2, "budget": 15.0,
     "reason": "I need a desk lamp for my dorm", "status": "pending"},
    {"request_id": 2, "item_id": 1, "buyer_id": 3, "budget": 12.0,
     "reason": "Mine broke and I study at night", "status": "pending"},
]

MESSAGES = []

MOCK_2FA_CODE = "123456"
