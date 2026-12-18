from flask import Flask, request, jsonify
# Create a new Flask web application instance
app = Flask(__name__)
# Define a URL path; this one responds to the homepage.

@app.route('/')
def hello_world():
    return '<h1>Hello CSE2102 student, from Flask & Docker</h1>'
# Start the Flask development server when the script is run

@app.route("/get_example")
def get_example():
    value = request.args.get("myvalue")
    return f"<h1>My value is: {value}</h1>"

@app.route("/post_example", methods=["POST"])
def post_example():
    postparm = request.json["mypostparm"]
    parm2 = request.json["parm2"]
    return jsonify({"received": postparm}, {"received": parm2})

if __name__ == "__main__":
# starts a local web server in debug mode.
    app.run(debug=True)