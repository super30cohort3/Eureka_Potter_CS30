from __future__ import annotations

import json
import os
import time
from datetime import datetime, timezone
from pathlib import Path

import httpx
from bs4 import BeautifulSoup

from config import DEFAULT_USER_AGENT, REQUEST_DELAY_SECONDS, REQUEST_TIMEOUT_SECONDS
from dedupe import build_embedding_text, infer_tracks, make_raw_hash, make_source_key
from loaders.mongo_upsert import upsert_professors
from schemas import ProfessorRecord, ScrapeRunManifest

BASE_DIR = Path(__file__).resolve().parent
SOURCES_PATH = BASE_DIR / "sources.json"
OUT_JSONL = BASE_DIR / "fixtures" / "professors_pilot_seed.jsonl"


def fetch_html(client: httpx.Client, url: str) -> str:
    resp = client.get(url)
    resp.raise_for_status()
    return resp.text


def parse_directory_links(html: str, source: dict) -> list[ProfessorRecord]:
    """Generic safe baseline extractor; override per institute for exact selectors."""
    soup = BeautifulSoup(html, "lxml")
    records: list[ProfessorRecord] = []

    for card in soup.select("article, .faculty-card, .views-row, tr"):
        text = " ".join(card.get_text(" ", strip=True).split())
        if len(text) < 10 or len(text) > 1200:
            continue

        link = card.find("a", href=True)
        name_el = card.find(["h2", "h3", "h4", "strong"])
        if not name_el:
            continue

        full_name = name_el.get_text(" ", strip=True)
        if len(full_name) < 3 or any(bad in full_name.lower() for bad in ["faculty", "department", "search"]):
            continue

        profile_url = link["href"] if link and link["href"].startswith("http") else source["source_url"]
        tracks = infer_tracks(source["department_raw"], [text])
        raw_hash = make_raw_hash(text)
        source_key = make_source_key(
            source["institution_short"], source["department_raw"], full_name, profile_url
        )

        rec = ProfessorRecord(
            source_key=source_key,
            full_name=full_name,
            designation=None,
            institution=source["institution"],
            institution_short=source["institution_short"],
            institution_type=source["institution_type"],
            state_or_city=source.get("city_state"),
            country="India",
            department_raw=source["department_raw"],
            tracks=tracks,
            research_areas=[],
            lab_name=None,
            email=None,
            profile_url=profile_url,
            scholar_or_dblp_url=None,
            accepting_students=None,
            embedding_text=build_embedding_text(
                source["institution_short"], source["department_raw"], tracks, None, []
            ),
            source=f"{source['institution_short'].lower()}_faculty",
            source_url=source["source_url"],
            raw_hash=raw_hash,
            status="active",
        )
        records.append(rec)

    return records


def main() -> None:
    started_at = datetime.now(timezone.utc)
    run_id = f"run_{started_at.strftime('%Y%m%d_%H%M%S')}"
    sources = json.loads(SOURCES_PATH.read_text(encoding="utf-8"))

    all_records: dict[str, dict] = {}
    errors: list[dict] = []
    fetched_count = 0

    with httpx.Client(
        headers={"User-Agent": os.getenv("SCRAPE_USER_AGENT", DEFAULT_USER_AGENT)},
        timeout=REQUEST_TIMEOUT_SECONDS,
        follow_redirects=True,
    ) as client:
        for src in sources:
            if src.get("status") != "verified":
                continue
            try:
                html = fetch_html(client, src["source_url"])
                fetched_count += 1
                for rec in parse_directory_links(html, src):
                    all_records[rec.source_key] = rec.model_dump(mode="json")
                time.sleep(REQUEST_DELAY_SECONDS)
            except Exception as exc:
                errors.append({"source_url": src["source_url"], "reason": str(exc)})

    OUT_JSONL.parent.mkdir(parents=True, exist_ok=True)
    with OUT_JSONL.open("w", encoding="utf-8") as f:
        for doc in all_records.values():
            f.write(json.dumps(doc, ensure_ascii=False) + "\n")

    manifest = ScrapeRunManifest(
        run_id=run_id,
        started_at=started_at,
        finished_at=datetime.now(timezone.utc),
        fetched_count=fetched_count,
        valid_count=len(all_records),
        error_count=len(errors),
        errors=errors,
    ).model_dump(mode="json")

    mongo_uri = os.getenv("MONGODB_URI")
    db_name = os.getenv("MONGODB_DB", "eureka")
    if mongo_uri and all_records:
        summary = upsert_professors(mongo_uri, db_name, list(all_records.values()), manifest)
        print("MongoDB upsert:", summary)
    else:
        print(f"Dry-run complete: {len(all_records)} records written to {OUT_JSONL}")


if __name__ == "__main__":
    main()