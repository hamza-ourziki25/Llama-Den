import json
import os
import shutil

SRC = "working_models.json"
DST = "models.json"
RAW_BACKUP = "all_models.json"

KEEP = {"ok", "limited"}

# Local model (not tested by the filter script)
OLLAMA = [{"id": "llama3.2:1b", "name": "llama3.2:1b", "status": "ok", "free": True}]


def is_raw_list(path):
    """True if the file is the old output of list_models.py (lists of plain strings)."""
    try:
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
        return any(
            isinstance(v, list) and v and isinstance(v[0], str)
            for v in data.values()
        )
    except Exception:
        return False


def main():
    # Don't destroy the old raw models.json: move it to all_models.json
    if os.path.exists(DST) and is_raw_list(DST) and not os.path.exists(RAW_BACKUP):
        shutil.move(DST, RAW_BACKUP)
        print(f"Old {DST} (full list) saved as {RAW_BACKUP}")

    with open(SRC, encoding="utf-8") as f:
        tested = json.load(f)

    out = {"ollama": OLLAMA}

    for provider, models in tested.items():
        seen, items = set(), []
        for m in models:
            if m.get("status") not in KEEP or m["id"] in seen:
                continue
            seen.add(m["id"])
            items.append({
                "id": m["id"],
                "name": m["id"].split("/")[-1],
                "status": m["status"],                  # ok | limited
                "free": m["id"].endswith(":free") or provider in ("groq", "nvidia", "google"),
            })
        items.sort(key=lambda x: x["id"].lower())
        out[provider] = items

    with open(DST, "w", encoding="utf-8") as f:
        json.dump(out, f, indent=2, ensure_ascii=False)

    print(f"\nSaved to {DST}")
    for provider, items in out.items():
        limited = sum(1 for i in items if i["status"] == "limited")
        print(f"  {provider:<11} {len(items):>3} models  ({limited} limited)")
    print(f"  {'TOTAL':<11} {sum(len(v) for v in out.values()):>3}")


if __name__ == "__main__":
    main()