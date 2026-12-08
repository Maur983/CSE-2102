# cse2102-fall26-Team26
# Group Members:
Mauricio Paz Soldan mps23007

Alexandria Freeman alf23023

Aqueelah Irshad- asi23006

Ishaan Naik-isn23004

https://uconn-team-lb13ngo1.atlassian.net/jira/software/projects/TT2/boards/36?filter=&groupBy=none

https://www.figma.com/design/Sm77A0XTq6vTRS7jFYmaFd/Milestone-3?node-id=0-1&t=qr6Fx41oBNyYX02u-1
## Running the Backend

### Option 1: Run directly (development environment)
1. Open a terminal in the repo root and go to the backend folder:
   ```
   cd backend
   ```
2. Create and activate a virtual environment (Windows PowerShell):
   ```
   python -m venv venv
   .\venv\Scripts\Activate.ps1
   ```
3. Install dependencies:
   ```
   pip install -r requirements.txt
   ```
4. Start the API:
   ```
   python main.py
   ```
5. Open http://localhost:5001/apidocs to view and test the API.

### Option 2: Run with Docker
Docker image names must be lowercase, so our image is named `team26-backend`.

1. Install and start Docker Desktop.
2. From the repo root, build the images:
   ```
   docker build -t team26-backend ./backend
   docker build -t team26-frontend ./frontend
   ```
3. Run the containers:
   ```
   docker run -d -p 5001:5001 --name team26-backend team26-backend
   docker run -d -p 5173:5173 --name team26-frontend team26-frontend
   ```
4. Open http://localhost:5001/apidocs to view and test the API.
5. To stop and remove the container:
   ```
   docker rm -f team26-backend
   docker rm -f team26-frontend
   ```
### Run the Database intialization file
   Please CD to cse-2102-fall26-Team26\backend, and run the initialization script to set up database
   python init_db.py

### 1. Run the database initialization file
   next, run main.py to start the server

# Run the frontend
   Builds the React SPA in /frontend (Vite + React Router + Bootstrap).
      Login screen (matches Figma Feature 1) → POST /login
      Browse screen with search → GET /filter (steel thread: React → Flask → SQLite)
      Navbar to switch screens; Browse is protected behind login; Log out
# How to run:
1. Backend: cd backend → .\venv\Scripts\Activate.ps1 → python init_db.py → python main.py (port 5001)
2. Frontend: cd frontend → npm install → npm run dev → open http://localhost:5173
3. Log in as dani_ortiz / Password123
