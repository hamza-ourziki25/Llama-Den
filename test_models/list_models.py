import os
import json
import sys
import requests

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass  # fine if the keys are already in the environment

TIMEOUT = 20


def env(*names):
    """Return the first env var that is set (handles the INVIDIA/NVIDIA typo)."""
    for n in names:
        if os.getenv(n):
            return os.getenv(n).strip()
    return None


def get_openai_style(url, key):
    """Groq and NVIDIA use the OpenAI format: {"data": [{"id": ...}]}"""
    r = requests.get(url, headers={"Authorization": f"Bearer {key}"}, timeout=TIMEOUT)
    r.raise_for_status()
    return sorted(m["id"] for m in r.json().get("data", []))


def groq(key):
    return get_openai_style("https://api.groq.com/openai/v1/models", key)


def nvidia(key):
    return get_openai_style("https://integrate.api.nvidia.com/v1/models", key)


def google(key):
    models, token = [], None
    while True:
        params = {"pageSize": 1000}
        if token:
            params["pageToken"] = token
        r = requests.get(
            "https://generativelanguage.googleapis.com/v1beta/models",
            headers={"x-goog-api-key": key},
            params=params,
            timeout=TIMEOUT,
        )
        r.raise_for_status()
        data = r.json()
        for m in data.get("models", []):
            # keep only models that can chat
            if "generateContent" in m.get("supportedGenerationMethods", []):
                models.append(m["name"].replace("models/", ""))
        token = data.get("nextPageToken")
        if not token:
            break
    return sorted(models)


def openrouter(key):
    r = requests.get(
        "https://openrouter.ai/api/v1/models",
        headers={"Authorization": f"Bearer {key}"},
        timeout=TIMEOUT,
    )
    r.raise_for_status()
    out = []
    for m in r.json().get("data", []):
        p = m.get("pricing", {})
        free = str(p.get("prompt")) == "0" and str(p.get("completion")) == "0"
        out.append(m["id"] + ("  [free]" if free else ""))
    return sorted(out)


PROVIDERS = {
    "groq":       (("GROQ_API_KEY",), groq),
    "nvidia":     (("NVIDIA_API_KEY", "INVIDIA_API_KEY"), nvidia),
    "google":     (("GOOGLE_API_KEY",), google),
    "openrouter": (("OPENROUTER_API_KEY",), openrouter),
}


def main():
    search = sys.argv[1].lower() if len(sys.argv) > 1 else None  # optional filter
    result = {}

    for name, (env_names, fetch) in PROVIDERS.items():
        print(f"\n=== {name.upper()} ===")
        key = env(*env_names)
        if not key:
            print(f"  skipped: {env_names[0]} not found")
            continue
        try:
            models = fetch(key)
        except requests.HTTPError as e:
            print(f"  error {e.response.status_code}: {e.response.text[:200]}")
            continue
        except Exception as e:
            print(f"  error: {e}")
            continue

        if search:
            models = [m for m in models if search in m.lower()]
        result[name] = models
        print(f"  {len(models)} models")
        for m in models:
            print(f"  - {m}")

    with open("models.json", "w", encoding="utf-8") as f:
        json.dump(result, f, indent=2, ensure_ascii=False)
    print("\nSaved to models.json")


if __name__ == "__main__":
    main()