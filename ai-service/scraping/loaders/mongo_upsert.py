from __future__ import annotations

from pymongo import MongoClient, UpdateOne
from pymongo.errors import BulkWriteError


def upsert_professors(
    mongo_uri: str,
    db_name: str,
    records: list[dict],
    run_manifest: dict | None = None,
    batch_size: int = 500,
) -> dict:
    client = MongoClient(mongo_uri)
    db = client[db_name]
    col = db["professors"]

    col.create_index("source_key", unique=True)
    col.create_index("institution_short")
    col.create_index("tracks")
    col.create_index("status")

    total_upserted = 0
    total_modified = 0
    write_errors: list[dict] = []

    for i in range(0, len(records), batch_size):
        chunk = records[i : i + batch_size]
        ops = [
            UpdateOne(
                {"source_key": doc["source_key"]},
                {
                    "$set": {k: v for k, v in doc.items() if k != "source_key"},
                    "$setOnInsert": {"source_key": doc["source_key"]},
                },
                upsert=True,
            )
            for doc in chunk
        ]
        try:
            res = col.bulk_write(ops, ordered=False)
            total_upserted += res.upserted_count
            total_modified += res.modified_count
        except BulkWriteError as exc:
            details = exc.details
            total_upserted += details.get("nUpserted", 0)
            total_modified += details.get("nModified", 0)
            write_errors.extend(details.get("writeErrors", [])[:20])

    summary = {
        "upserted_count": total_upserted,
        "modified_count": total_modified,
        "error_count": len(write_errors),
        "errors": write_errors,
    }

    if run_manifest is not None:
        run_manifest.update(summary)
        db["scrape_runs"].insert_one(run_manifest)

    return summary