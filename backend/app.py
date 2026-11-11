import json
import requests
from flask import Flask, request, Response, send_from_directory
from flask_cors import CORS

OLLAMA_URL = "http://localhost:11434/api/chat"
MODEL = "llama3.2:1b"
FRONTEND_DIR = "../frontend"

app = Flask(__name__, static_folder=FRONTEND_DIR, static_url_path="")
CORS(app)

@app.get("/")
def index():
    return send_from_directory(FRONTEND_DIR, "index.html")

@app.post("/chat")
def chat():
    messages = request.json["messages"]

    def generate():
        with requests.post(
            OLLAMA_URL,
            json={"model": MODEL, "messages": messages, "stream": True},
            stream=True,
        ) as r:
            for line in r.iter_lines():
                if line:
                    data = json.loads(line)
                    yield data.get("message", {}).get("content", "")

    return Response(generate(), mimetype="text/plain")

if __name__ == "__main__":
    app.run(debug=True)