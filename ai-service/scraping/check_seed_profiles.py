from __future__ import annotations

import json
import sys
from typing import Any

import httpx

try:
    from .classifiers import map_research_domains
    from .enrich import enrich_profile_html
except ImportError:
    from classifiers import map_research_domains
    from enrich import enrich_profile_html


def inspect_urls(urls: list[str]) -> list[dict[str, Any]]:
    results: list[dict[str, Any]] = []
    headers = {"User-Agent": "Mozilla/5.0 (compatible; EurekaSeedCheck/1.0)"}

    with httpx.Client(headers=headers, timeout=20, follow_redirects=True) as client:
        for raw_url in urls:
            entry: dict[str, Any] = {"input_url": raw_url}
            try:
                resp = client.get(raw_url)
                entry["status_code"] = resp.status_code
                entry["final_url"] = str(resp.url)
                if resp.status_code < 400:
                    enriched = enrich_profile_html(resp.text, base_url=str(resp.url))
                    enriched["research_domains"] = map_research_domains(
                        enriched.get("research_areas") or [],
                        lab_name=enriched.get("lab_name"),
                        programs=enriched.get("program_tags") or (),
                        snippet=enriched.get("opening_summary"),
                    )
                    entry["enriched"] = enriched
            except Exception as exc:
                entry["error"] = str(exc)
            results.append(entry)
    return results


if __name__ == "__main__":
    urls = sys.argv[1:]
    if not urls:
        print("Usage: python check_seed_profiles.py <url1> <url2> ...")
        raise SystemExit(1)
    print(json.dumps(inspect_urls(urls), indent=2, ensure_ascii=False))