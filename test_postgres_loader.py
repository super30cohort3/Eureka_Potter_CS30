import json
import sys
from datetime import datetime, timezone
from uuid import uuid4
from pathlib import Path
from dotenv import load_dotenv

scraping_dir = Path("ai-service/scraping")
sys.path.insert(0, str(scraping_dir.resolve()))

from loaders.postgres_upsert import upsert_professors_pg

load_dotenv()

fixture_name = (
    sys.argv[1]
    if len(sys.argv) > 1
    else "professors_pilot_seed.jsonl"
)

fixture = scraping_dir / "fixtures" / fixture_name

print("Using fixture:", fixture)

with fixture.open(encoding="utf-8") as file:
    records = [
        json.loads(line)
        for line in file
        if line.strip()
    ]

print("Records loaded from fixture:", len(records))



now = datetime.now(timezone.utc)

manifest = {
    "run_id": f"test-{uuid4().hex}",
    "collection": "professors",
    "scope": "pilot_test",
    "started_at": now.isoformat(),
    "finished_at": now.isoformat(),
    "fetched_count": len(records),
    "valid_count": len(records),
    "upserted_count": 0,
    "modified_count": 0,
    "error_count": 0,
    "errors": [],
}

summary = upsert_professors_pg(records, manifest)

print("PostgreSQL loader result:", summary)