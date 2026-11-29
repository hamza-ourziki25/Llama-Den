import os
import json
import requests

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

SRC = "models.json"
FREE_ONLY = "models_free.json"

key = os.getenv("OPENROUTER_API_KEY", "").strip()
r = requests.get(
    "https://openrouter.ai/api/v1/models",
    headers={"Authorization": f"Bearer {key}"},
    timeout=30,
)
r.raise_for_status()

# real pricing: free only if both prompt and completion cost 0
price_free = {}
for m in r.json().get("data", []):
    p = m.get("pricing", {})
    try:
        price_free[m["id"]] = float(p.get("prompt", 1)) == 0 and float(p.get("completion", 1)) == 0
    except (TypeError, ValueError):
        price_free[m["id"]] = False

with open(SRC, encoding="utf-8") as f:
    data = json.load(f)

for m in data.get("openrouter", []):
    m["free"] = price_free.get(m["id"], m["id"].endswith(":free"))

# full list with the corrected flag
with open(SRC, "w", encoding="utf-8") as f:
    json.dump(data, f, indent=2, ensure_ascii=False)

# only free models
free = {p: [m for m in items if m["free"]] for p, items in data.items()}
with open(FREE_ONLY, "w", encoding="utf-8") as f:
    json.dump(free, f, indent=2, ensure_ascii=False)

print("Saved models.json (corrected) and models_free.json (free only)\n")
for p in data:
    print(f"  {p:<11} {len(free[p]):>3} free / {len(data[p]):>3} total")