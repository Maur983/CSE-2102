"""This is the app python file to test dockerfiles"""
from flask import Flask, request,jsonify

app = Flask(__name__)

@app.route('/')
def home_page():
    """
    This the home page
    """
    return "<h1> This is the home page</h1>"

@app.route('/add')
def add():
    """
    This is the get request
    """
    a = int(request.args.get("first",0))
    b = int(request.args.get("second",0))
    final = a+b
    return f"<h1>Result of a+b is {final}</h1>"


@app.route('/sub', methods=['POST'])
def sub():
    """
    This is the post request
    """
    data = request.get_json()
    a = int(data.get("first"))
    b = int(data.get("second"))
    final = a-b
    return jsonify(message = f"Result of a-b is {final}")


if __name__ == "__main__":
    app.run(debug=True)
