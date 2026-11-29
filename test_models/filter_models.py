import os
import re
import sys
import json
import time
import requests
from concurrent.futures import ThreadPoolExecutor

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

TIMEOUT = 40
INCLUDE_PAID_OPENROUTER = "--paid" in sys.argv   # by default only test :free models

# Chat endpoints (all OpenAI-compatible)
PROVIDERS = {
    "groq": {
        "url": "https://api.groq.com/openai/v1/chat/completions",
        "keys": ("GROQ_API_KEY",),
        "workers": 3,
    },
    "nvidia": {
        "url": "https://integrate.api.nvidia.com/v1/chat/completions",
        "keys": ("NVIDIA_API_KEY", "INVIDIA_API_KEY"),
        "workers": 3,
    },
    "google": {
        "url": "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
        "keys": ("GOOGLE_API_KEY",),
        "workers": 2,
    },
    "openrouter": {
        "url": "https://openrouter.ai/api/v1/chat/completions",
        "keys": ("OPENROUTER_API_KEY",),
        "workers": 4,
    },
}

# Models that are not text chat models
SKIP = re.compile(
    r"whisper|orpheus|embed|tts|image|guard|safeguard|safety|lyria|transcribe|"
    r"nvclip|video-detector|gliner|topic-control|computer-use|robotics|"
    r"antigravity|deep-research|banana|audio|voxtral|ui-tars|schematron|"
    r"morph-|relace|moderation|rerank|hy-mt|riva-translate|:batch|"
    r"^~|openrouter/(auto|bodybuilder|fusion|pareto)",
    re.I,
)


def get_key(names):
    for n in names:
        if os.getenv(n):
            return os.getenv(n).strip()
    return None


def test_model(provider, key, model):
    """Returns (status, detail). status: ok | limited | no"""
    cfg = PROVIDERS[provider]
    body = {
        "model": model,
        "messages": [{"role": "user", "content": "Say hi"}],
        "max_tokens": 16,
        "stream": False,
    }
    headers = {"Authorization": f"Bearer {key}"}

    for attempt in range(2):
        try:
            r = requests.post(cfg["url"], json=body, headers=headers, timeout=TIMEOUT)
        except Exception as e:
            return "no", f"network: {type(e).__name__}"

        if r.status_code == 200:
            return "ok", ""

        text = r.text[:300].replace("\n", " ")

        if r.status_code == 429:
            # Google returns 429 with "limit: 0" when the model isn't in your free tier
            if "limit: 0" in text:
                return "no", "no free quota"
            if attempt == 0:
                time.sleep(3)
                continue
            return "limited", "rate limited (you have access)"

        return "no", f"{r.status_code} {text[:120]}"

    return "no", "unknown"


def candidates(provider, models):
    out = []
    for m in models:
        name = m.replace("  [free]", "").strip()
        is_free = "[free]" in m
        if SKIP.search(name):
            continue
        if provider == "openrouter" and not INCLUDE_PAID_OPENROUTER and not is_free:
            continue
        out.append(name)
    return out


def main():
    with open("models.json", encoding="utf-8") as f:
        all_models = json.load(f)

    result = {}

    for provider, cfg in PROVIDERS.items():
        key = get_key(cfg["keys"])
        if not key:
            print(f"\n=== {provider.upper()} === skipped ({cfg['keys'][0]} missing)")
            continue

        models = candidates(provider, all_models.get(provider, []))
        print(f"\n=== {provider.upper()} === testing {len(models)} models...")

        def run(m):
            return m, *test_model(provider, key, m)

        with ThreadPoolExecutor(max_workers=cfg["workers"]) as pool:
            results = list(pool.map(run, models))

        working = []
        for m, status, detail in results:
            if status in ("ok", "limited"):
                tag = "OK     " if status == "ok" else "LIMITED"
                print(f"  [{tag}] {m}")
                working.append({"id": m, "status": status})
            else:
                print(f"  [  no  ] {m}   {detail}")

        result[provider] = working
        print(f"  -> {len(working)}/{len(models)} usable")

    with open("working_models.json", "w", encoding="utf-8") as f:
        json.dump(result, f, indent=2, ensure_ascii=False)
    print("\nSaved to working_models.json")


if __name__ == "__main__":
    main()