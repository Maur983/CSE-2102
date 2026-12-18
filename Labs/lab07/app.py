from flask import Flask
# Create a new Flask web application instance

app = Flask(__name__)
# Define a URL path; this one responds to the homepage.

@app.route('/')
def hello_world():
    return '<h1>Hello CSE2102 student, from Flask & Docker</h1>'
# Start the Flask development server when the script is run

if __name__ == "__main__":
# starts a local web server in debug mode.
    app.run(debug=True)