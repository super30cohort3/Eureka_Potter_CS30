import json
from pathlib import Path
from collections import Counter

path = Path("ai-service/scraping/fixtures/professors_live_run.jsonl")

with path.open(encoding="utf-8") as file:
    records = [json.loads(line) for line in file if line.strip()]

print("TOTAL RECORDS:", len(records))

# Check missing information
for field in [
    "full_name",
    "institution",
    "department_raw",
    "profile_url",
    "email",
    "designation",
    "research_areas",
    "tracks",
]:
    missing = sum(
        not record.get(field)
        for record in records
    )
    print(f"Missing {field}: {missing}")

# Institution distribution
print("\nINSTITUTION COUNTS:")
for institution, count in sorted(
    Counter(r["institution_short"] for r in records).items()
):
    print(f"{institution}: {count}")

# Track distribution
print("\nTRACK COUNTS:")
track_counts = Counter(
    track
    for record in records
    for track in record.get("tracks", [])
)
for track, count in sorted(track_counts.items()):
    print(f"{track}: {count}")

# Duplicate names within the same institution
name_pairs = [
    (
        r["institution_short"],
        r["full_name"].strip().lower()
    )
    for r in records
]

duplicates = [
    (key, count)
    for key, count in Counter(name_pairs).items()
    if count > 1
]

print("\nDuplicate name/institution combinations:", len(duplicates))
for item, count in duplicates:
    print(item, ":", count)