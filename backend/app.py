import os
import json
import requests
from flask import Flask, request, Response, jsonify, send_from_directory

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
FRONTEND_DIR = os.path.join(BASE_DIR, "..", "frontend")
MODELS_FILE = os.path.abspath(
    os.path.join(BASE_DIR, "..", "test_models", "models_free.json")
)

OLLAMA_URL = os.getenv("OLLAMA_URL", "http://localhost:11434") + "/api/chat"
OLLAMA_MODEL = "llama3.2:1b"

# OpenAI-compatible providers: chat endpoint + env var names for the key
PROVIDERS = {
    "groq": {
        "url": "https://api.groq.com/openai/v1/chat/completions",
        "keys": ("GROQ_API_KEY",),
    },
    "nvidia": {
        "url": "https://integrate.api.nvidia.com/v1/chat/completions",
        "keys": ("NVIDIA_API_KEY", "INVIDIA_API_KEY"),
    },
    "google": {
        "url": "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
        "keys": ("GOOGLE_API_KEY",),
    },
    "openrouter": {
        "url": "https://openrouter.ai/api/v1/chat/completions",
        "keys": ("OPENROUTER_API_KEY",),
    },
}

CONNECT_TIMEOUT = 10
READ_TIMEOUT = 120

app = Flask(__name__, static_folder=None)


def page(name):
    return send_from_directory(os.path.join(FRONTEND_DIR, "html"), name)

# ---------- routes ----------

@app.get("/")
def index():
    return page("index.html")


@app.get("/<name>.html")          # /index.html, /history.html
def html_page(name):
    return page(name + ".html")


@app.get("/css/<path:filename>")
def css_files(filename):
    return send_from_directory(os.path.join(FRONTEND_DIR, "css"), filename)


@app.get("/js/<path:filename>")
def js_files(filename):
    return send_from_directory(os.path.join(FRONTEND_DIR, "js"), filename)


# ---------- helpers ----------

def get_key(provider):
    for name in PROVIDERS[provider]["keys"]:
        value = os.getenv(name)
        if value:
            return value.strip()
    return None


def load_models():
    """Read models_free.json on every call, so edits apply without a restart."""
    try:
        with open(MODELS_FILE, encoding="utf-8") as f:
            data = json.load(f)
    except FileNotFoundError:
        data = {}

    # Ollama only gets the one model, whatever the file says
    data["ollama"] = [{"id": OLLAMA_MODEL, "name": OLLAMA_MODEL, "status": "ok", "free": True}]

    # hide providers that have no API key
    return {
        p: items
        for p, items in data.items()
        if p == "ollama" or (p in PROVIDERS and get_key(p))
    }


def error(message, status=400):
    return jsonify({"error": message}), status


def upstream_error_message(r):
    """Pull a readable message out of a failed provider response."""
    try:
        data = r.json()
        if isinstance(data, list) and data:
            data = data[0]
        err = data.get("error", data)
        if isinstance(err, dict):
            err = err.get("message") or json.dumps(err)
        return str(err)[:300]
    except Exception:
        return r.text[:300]


# ---------- stream readers (both yield plain text chunks) ----------

def read_ollama(r):
    with r:
        for line in r.iter_lines():
            if not line:
                continue
            data = json.loads(line)
            if "error" in data:
                yield f"\n\n[error: {data['error']}]"
                return
            yield data.get("message", {}).get("content", "")


def read_openai_sse(r):
    r.encoding = "utf-8"  # without this, accents and emoji can come out broken
    with r:
        for line in r.iter_lines(decode_unicode=True):
            if not line or not line.startswith("data:"):
                continue
            payload = line[5:].strip()
            if payload == "[DONE]":
                break
            try:
                data = json.loads(payload)
            except json.JSONDecodeError:
                continue
            if "error" in data:
                msg = data["error"]
                msg = msg.get("message", msg) if isinstance(msg, dict) else msg
                yield f"\n\n[error: {msg}]"
                return
            choices = data.get("choices") or []
            if not choices:
                continue
            text = (choices[0].get("delta") or {}).get("content")
            if text:
                yield text



@app.get("/models")
def models():
    return jsonify(load_models())


@app.post("/chat")
def chat():
    body = request.get_json(silent=True) or {}
    messages = body.get("messages")
    provider = body.get("provider", "ollama")
    model = body.get("model") or (OLLAMA_MODEL if provider == "ollama" else None)

    if not isinstance(messages, list) or not messages:
        return error("messages is required")

    # Only models from the file are allowed, so nobody can use your keys
    # on paid or unknown models.
    allowed = load_models()
    if provider not in allowed:
        return error(f"Unknown provider or missing API key: {provider}")
    if model not in {m["id"] for m in allowed[provider]}:
        return error(f"Model not allowed for {provider}: {model}")
    
    print(f"[chat] provider={provider} model={model} messages={len(messages)}", flush=True)
    # Connect BEFORE streaming, so a failure becomes a real HTTP error
    try:
        if provider == "ollama":
            r = requests.post(
                OLLAMA_URL,
                json={"model": model, "messages": messages, "stream": True},
                stream=True,
                timeout=(CONNECT_TIMEOUT, READ_TIMEOUT),
            )
            reader = read_ollama
        else:
            cfg = PROVIDERS[provider]
            headers = {"Authorization": f"Bearer {get_key(provider)}"}
            if provider == "openrouter":
                headers["X-Title"] = "Llama Den"
            r = requests.post(
                cfg["url"],
                json={"model": model, "messages": messages, "stream": True},
                headers=headers,
                stream=True,
                timeout=(CONNECT_TIMEOUT, READ_TIMEOUT),
            )
            reader = read_openai_sse
    except requests.RequestException as e:
        return error(f"Could not reach {provider}: {type(e).__name__}", 502)

    if r.status_code != 200:
        msg = upstream_error_message(r)
        r.close()
        return error(f"{provider} said {r.status_code}: {msg}", r.status_code if r.status_code in (401, 403, 429) else 502)

    return Response(
        reader(r),
        mimetype="text/plain",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, threaded=True)