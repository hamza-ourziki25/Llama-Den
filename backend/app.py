import os
import json
import requests
from flask import Flask, request, Response, send_from_directory

OLLAMA_URL = os.getenv("OLLAMA_URL", "http://localhost:11434") + "/api/chat"
MODEL = "llama3.2:1b"
FRONTEND_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "frontend")

app = Flask(__name__, static_folder=FRONTEND_DIR, static_url_path="")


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
    app.run(host="0.0.0.0", port=5000)