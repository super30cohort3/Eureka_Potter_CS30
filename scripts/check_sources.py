from __future__ import annotations

import json
import os
import sys
from pathlib import Path

import httpx
from bs4 import BeautifulSoup

REPO_ROOT = Path(__file__).resolve().parents[1]
SOURCES_PATH = REPO_ROOT / "ai-service" / "scraping" / "sources.json"

FALLBACK_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
}


def _get_with_fallback(
    url: str,
    headers: dict[str, str],
    allow_insecure: bool,
) -> httpx.Response:
    def _request(verify: bool, hdrs: dict[str, str]) -> httpx.Response:
        with httpx.Client(
            headers=hdrs,
            timeout=20,
            follow_redirects=True,
            verify=verify,
        ) as client:
            return client.get(url)

    try:
        resp = _request(True, headers)
    except httpx.ConnectError as exc:
        if allow_insecure and "CERTIFICATE_VERIFY_FAILED" in str(exc):
            resp = _request(False, headers)
        else:
            raise

    if resp.status_code == 403:
        try:
            retry = _request(False if allow_insecure else True, FALLBACK_HEADERS)
            if retry.status_code < 403:
                return retry
        except Exception:
            pass
    return resp


def main() -> None:
    if not SOURCES_PATH.exists():
        print(f"Missing sources file: {SOURCES_PATH}", file=sys.stderr)
        sys.exit(1)

    include_unverified = os.getenv("INCLUDE_UNVERIFIED", "1") == "1"
    allow_insecure = os.getenv("SCRAPE_ALLOW_INSECURE_SSL") == "1"
    headers = {
        "User-Agent": os.getenv("SCRAPE_USER_AGENT", FALLBACK_HEADERS["User-Agent"]),
        "Accept": FALLBACK_HEADERS["Accept"],
    }

    sources = json.loads(SOURCES_PATH.read_text(encoding="utf-8"))
    counts: dict[str, int] = {}

    for src in sources:
        status = src.get("status", "unverified")
        if status not in {"verified", "soft_404", "js_shell"} and not include_unverified:
            continue

        short = src["institution_short"]
        url = src["source_url"]
        try:
            resp = _get_with_fallback(url, headers, allow_insecure)
        except Exception as exc:
            counts["ERR"] = counts.get("ERR", 0) + 1
            print(f"{short:6s} [{status:10s}] -> ERR  | {exc}")
            continue

        soup = BeautifulSoup(resp.text, "lxml")
        elements = len(soup.select("article, .faculty-card, .views-row, tr, .card, .profile, li"))
        body_len = len(resp.text)

        if resp.status_code == 200 and elements > 0:
            outcome = "OK"
        elif resp.status_code == 200:
            outcome = "JS_SHELL"
        elif resp.status_code == 404 and body_len > 20000 and elements > 0:
            outcome = "SOFT_404"
        elif resp.status_code == 403:
            outcome = "BLOCKED_403"
        else:
            outcome = f"HTTP_{resp.status_code}"

        counts[outcome] = counts.get(outcome, 0) + 1
        print(
            f"{short:6s} [{status:10s}] -> {outcome:11s} "
            f"(code={resp.status_code} | len={body_len:7d} | elements={elements})"
        )

    print("\nSummary:", counts)


if __name__ == "__main__":
    main()