from flask import Flask, request,jsonify
from flasgger import Swagger
import requests

app = Flask(__name__)
swagger = Swagger(app)

@app.route('/')
def home_page():
    """
    This the home page
    """
    return "<h1> This is the home page</h1>"

@app.route('/info')
def show_my_info():
    """
    This is the get request
    """
    data = request.args.get('name')
    return f"<h1>Hello {data} how are you</h1>"

@app.route('/add_info', methods=['POST'])
def add_information():
    """
    This is the post request
    """
    data = request.get_json()
    param1 = data["uni"]
    param2 = data["course"]
    return jsonify(message = f"Thank you for sending {param1} and the course {param2}")

@app.route('/weather')
def get_weather():
    """
    This is will access someone else
    """
    url = "https://api.open.com/v1.forecast"
    params = {"latitude":40.01, "longitude":-72.24, "current":"temperature_2m"}
    response = requests.get(url, params=params)
    weather_data = response.json()
    return jsonify(weather_data)

if __name__ == "__main__":
    app.run(debug=True)
