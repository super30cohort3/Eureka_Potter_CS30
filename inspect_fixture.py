
import json
from pathlib import Path

base = Path("ai-service/scraping/fixtures")

for name in ["professors_live_run.jsonl", "professors_pilot_seed.jsonl"]:
    path = base / name

    print(f"\nFILE: {name}")
    print("Exists:", path.exists())

    if not path.exists():
        continue

    with path.open(encoding="utf-8") as file:
        records = [json.loads(line) for line in file if line.strip()]

    keys = [r.get("source_key") for r in records]

    print("Total records:", len(records))
    print("Unique source keys:", len(set(keys)))
    print("Duplicate source keys:", len(keys) - len(set(keys)))

    print("Institution counts:")
    for institution in sorted(set(r.get("institution_short") for r in records)):
        count = sum(r.get("institution_short") == institution for r in records)
        print(f"  {institution}: {count}")
