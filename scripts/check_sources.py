from __future__ import annotations

import json
import os
import sys
from pathlib import Path

import httpx
from bs4 import BeautifulSoup

REPO_ROOT = Path(__file__).resolve().parents[1]
SOURCES_PATH = REPO_ROOT / "ai-service" / "scraping" / "sources.json"


def main() -> None:
    if not SOURCES_PATH.exists():
        print(f"Missing sources file: {SOURCES_PATH}", file=sys.stderr)
        sys.exit(1)

    sources = json.loads(SOURCES_PATH.read_text(encoding="utf-8"))
    headers = {"User-Agent": os.getenv("SCRAPE_USER_AGENT", "Mozilla/5.0")}
    allow_insecure = os.getenv("SCRAPE_ALLOW_INSECURE_SSL") == "1"

    with httpx.Client(headers=headers, timeout=15, follow_redirects=True, verify=True) as client:
        for src in sources:
            if src.get("status") != "verified":
                continue
            short = src["institution_short"]
            url = src["source_url"]
            try:
                resp = client.get(url)
            except httpx.ConnectError as exc:
                if allow_insecure and "CERTIFICATE_VERIFY_FAILED" in str(exc):
                    with httpx.Client(
                        headers=headers, timeout=15, follow_redirects=True, verify=False
                    ) as insecure:
                        resp = insecure.get(url)
                else:
                    print(f"{short:5s} -> ERR: {exc}")
                    continue
            except Exception as exc:
                print(f"{short:5s} -> ERR: {exc}")
                continue

            soup = BeautifulSoup(resp.text, "lxml")
            elements = len(soup.select("article, .faculty-card, .views-row, tr, .card, .profile, li"))
            print(f"{short:5s} -> {resp.status_code} | len={len(resp.text)} | elements={elements}")


if __name__ == "__main__":
    main()