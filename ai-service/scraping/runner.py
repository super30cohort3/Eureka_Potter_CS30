from __future__ import annotations

import asyncio
import io
import json
import os
import re
from pathlib import Path
from typing import Any
from urllib.parse import urljoin

import httpx
from bs4 import BeautifulSoup

from dedupe import (
    build_embedding_text,
    infer_tracks,
    make_raw_hash,
    make_source_key,
)
from enrich import enrich_profile_html, extract_designation, extract_email, extract_research_areas

REPO_ROOT = Path(__file__).resolve().parents[2]
SCRAPE_DIR = Path(__file__).resolve().parent
SOURCES_PATH = SCRAPE_DIR / "sources.json"
DEFAULT_FIXTURE = SCRAPE_DIR / "fixtures" / "professors_live_run.jsonl"

NAME_RE = re.compile(
    r"^(?:Prof\.?|Dr\.?|Mr\.?|Ms\.?|Mrs\.?)\s+[A-Z][A-Za-z.\s'-]{2,70}$"
)
ROLE_ONLY_RE = re.compile(
    r"^(?:chair|institute|associate|assistant|visiting|emeritus|adjunct)?\s*"
    r"(?:professor(?:\s+of\s+practice)?|faculty|head(?:\s+of\s+department)?|hod|dean|director)$",
    re.I,
)
INLINE_AREAS_RE = re.compile(
    r"(?:research\s+(?:areas?|interests?|focus)|areas?\s+of\s+(?:interest|research)|specialization|topics?)\s*[:\-]\s*(.+)",
    re.I,
)


def _extract_pdf_text(content: bytes) -> str:
    try:
        from pypdf import PdfReader  # type: ignore
    except Exception:
        return ""
    try:
        reader = PdfReader(io.BytesIO(content))
        return "\n".join((page.extract_text() or "") for page in reader.pages)
    except Exception:
        return ""


async def _fetch_playwright_html(url: str) -> str:
    if os.getenv("SCRAPE_ENABLE_PLAYWRIGHT", "0") != "1":
        return ""
    try:
        from playwright.async_api import async_playwright  # type: ignore
    except Exception:
        return ""
    try:
        async with async_playwright() as p:
            browser = await p.chromium.launch(headless=True)
            page = await browser.new_page()
            await page.goto(url, wait_until="networkidle", timeout=25000)
            html = await page.content()
            await browser.close()
            return html
    except Exception:
        return ""


def _extract_inline_research_areas(text: str, max_items: int = 12) -> list[str]:
    match = INLINE_AREAS_RE.search(text)
    if not match:
        return []
    tail = re.split(r"\b(?:email|phone|office|publications?|courses?)\b\s*[:\-]?", match.group(1), maxsplit=1, flags=re.I)[0]
    parts = re.split(r"[,;|•/]+", tail)
    areas: list[str] = []
    seen: set[str] = set()
    for part in parts:
        cleaned = " ".join(part.split()).strip(" .:-")
        key = cleaned.lower()
        if 2 <= len(cleaned) <= 90 and key not in seen:
            seen.add(key)
            areas.append(cleaned)
            if len(areas) >= max_items:
                break
    return areas


def _is_valid_faculty_name(name: str, text: str) -> bool:
    cleaned = " ".join(name.split()).strip(" .:-")
    if not cleaned or len(cleaned) > 80:
        return False
    if ROLE_ONLY_RE.match(cleaned):
        return False
    if cleaned.lower().startswith(("professor of practice", "department of", "view profile", "read more")):
        return False
    return bool(NAME_RE.match(cleaned) or ("professor" in text.lower() and len(cleaned.split()) >= 2))


def _parse_directory_records(source: dict[str, Any], html: str, base_url: str) -> list[dict[str, Any]]:
    soup = BeautifulSoup(html, "lxml")
    for tag in soup(["script", "style", "noscript"]):
        tag.decompose()

    short = source["institution_short"]
    institution = source["institution"]
    track_hint = source.get("track_hint", "CSE")
    department_raw = f"{short} {track_hint}"

    candidates = soup.select("article, .faculty-card, .views-row, .card, .profile, tr, li")
    records: list[dict[str, Any]] = []
    seen_keys: set[str] = set()

    for node in candidates:
        text = " ".join(node.get_text(" ", strip=True).split())
        if len(text) < 12 or len(text) > 1500:
            continue

        headings = node.find_all(["h2", "h3", "h4", "strong", "a"])
        name = ""
        for h in headings:
            candidate = " ".join(h.get_text(" ", strip=True).split())
            if _is_valid_faculty_name(candidate, text):
                name = candidate
                break
        if not name:
            continue

        link = node.find("a", href=True)
        profile_url = urljoin(base_url, link["href"]) if link else None
        email = extract_email(node, text)
        designation = extract_designation(text)
        research_areas = extract_research_areas(node) or _extract_inline_research_areas(text)

        rec = _normalize_record({
            "full_name": name,
            "designation": designation,
            "institution": institution,
            "institution_short": short,
            "institution_type": "public",
            "state_or_city": "India",
            "country": "India",
            "department_raw": department_raw,
            "track_hint": track_hint,
            "research_areas": research_areas,
            "lab_name": None,
            "email": email,
            "profile_url": profile_url,
            "scholar_or_dblp_url": None,
            "accepting_students": None,
            "source": "web_scrape",
            "source_url": base_url,
            "status": "active" if source.get("status") == "verified" else "unverified",
            "raw_snippet": text[:600],
        })
        if rec["source_key"] not in seen_keys:
            seen_keys.add(rec["source_key"])
            records.append(rec)

    return records


def _normalize_record(rec: dict[str, Any]) -> dict[str, Any]:
    out = dict(rec)
    short = out.get("institution_short") or "UNK"
    dept = out.get("department_raw") or short
    full_name = out.get("full_name") or ""
    profile_url = out.get("profile_url")

    out["source_key"] = out.get("source_key") or make_source_key(short, dept, full_name, profile_url)
    out["tracks"] = infer_tracks(
        dept,
        out.get("research_areas") or [],
        designation=out.get("designation"),
        snippet=out.get("raw_snippet"),
        track_hint=out.get("track_hint"),
    )
    out["embedding_text"] = build_embedding_text(
        institution_short=short,
        department_raw=dept,
        tracks=out["tracks"],
        lab_name=out.get("lab_name"),
        research_areas=out.get("research_areas") or [],
        designation=out.get("designation"),
        full_name=full_name,
    )
    hash_basis = json.dumps(
        {
            "source_key": out["source_key"],
            "full_name": full_name,
            "designation": out.get("designation"),
            "email": out.get("email"),
            "profile_url": profile_url,
            "tracks": out["tracks"],
            "research_areas": out.get("research_areas") or [],
            "raw_snippet": out.get("raw_snippet") or "",
        },
        sort_keys=True,
        ensure_ascii=False,
    )
    out["raw_hash"] = make_raw_hash(hash_basis)
    return out


async def scrape_directories_async(sources: list[dict[str, Any]]) -> list[dict[str, Any]]:
    headers = {
        "User-Agent": os.getenv(
            "SCRAPE_USER_AGENT",
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        )
    }
    verify_ssl = os.getenv("SCRAPE_ALLOW_INSECURE_SSL") != "1"
    all_records: list[dict[str, Any]] = []

    async with httpx.AsyncClient(
        headers=headers, timeout=25, follow_redirects=True, verify=verify_ssl
    ) as client:
        for src in sources:
            url = src["source_url"]
            html = ""
            try:
                resp = await client.get(url)
                if resp.status_code < 400 or (resp.status_code == 404 and len(resp.text) > 20000):
                    content_type = resp.headers.get("content-type", "").lower()
                    if "pdf" in content_type or url.lower().endswith(".pdf"):
                        pdf_text = _extract_pdf_text(resp.content)
                        html = f"<html><body><pre>{pdf_text}</pre></body></html>"
                    else:
                        html = resp.text
            except Exception:
                html = ""

            parsed = _parse_directory_records(src, html, url) if html else []
            if not parsed and src.get("status") in {"js_shell", "unverified"}:
                pw_html = await _fetch_playwright_html(url)
                if pw_html:
                    parsed = _parse_directory_records(src, pw_html, url)

            all_records.extend(parsed)

    deduped: dict[str, dict[str, Any]] = {}
    for rec in all_records:
        deduped[rec["source_key"]] = rec
    return list(deduped.values())


async def _fetch_profile(
    client: httpx.AsyncClient,
    sem: asyncio.Semaphore,
    record: dict[str, Any],
    delay_seconds: float,
) -> dict[str, Any]:
    normalized = _normalize_record(record)
    url = normalized.get("profile_url")
    if not url:
        return normalized

    async with sem:
        if delay_seconds > 0:
            await asyncio.sleep(delay_seconds)
        try:
            resp = await client.get(url)
            if resp.status_code >= 400 and not (resp.status_code == 404 and len(resp.text) > 20000):
                return normalized
        except Exception:
            return normalized

    extracted = enrich_profile_html(resp.text)
    if not normalized.get("email") and extracted.get("email"):
        normalized["email"] = extracted["email"]
    if not normalized.get("designation") and extracted.get("designation"):
        normalized["designation"] = extracted["designation"]
    if not normalized.get("research_areas"):
        areas = extracted.get("research_areas") or _extract_inline_research_areas(resp.text)
        if areas:
            normalized["research_areas"] = areas

    return _normalize_record(normalized)


async def enrich_records_async(
    records: list[dict[str, Any]],
    *,
    max_concurrency: int = 6,
    max_profiles: int = 600,
    delay_seconds: float = 0.25,
) -> list[dict[str, Any]]:
    headers = {
        "User-Agent": os.getenv(
            "SCRAPE_USER_AGENT",
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        )
    }
    verify_ssl = os.getenv("SCRAPE_ALLOW_INSECURE_SSL") != "1"
    sem = asyncio.Semaphore(max_concurrency)

    normalized_all = [_normalize_record(r) for r in records]
    targets = [r for r in normalized_all if r.get("profile_url")][:max_profiles]
    target_keys = {r["source_key"] for r in targets}

    async with httpx.AsyncClient(
        headers=headers, timeout=20, follow_redirects=True, verify=verify_ssl
    ) as client:
        tasks = [_fetch_profile(client, sem, rec, delay_seconds) for rec in targets]
        enriched_list = await asyncio.gather(*tasks)
        enriched_map = {r["source_key"]: r for r in enriched_list}

    return [
        enriched_map.get(rec["source_key"], rec) if rec["source_key"] in target_keys else rec
        for rec in normalized_all
    ]


def run_pipeline(
    sources_path: Path = SOURCES_PATH,
    output_path: Path = DEFAULT_FIXTURE,
    max_profiles: int = 600,
) -> list[dict[str, Any]]:
    sources = json.loads(sources_path.read_text(encoding="utf-8"))
    stage1 = asyncio.run(scrape_directories_async(sources))
    stage2 = asyncio.run(enrich_records_async(stage1, max_profiles=max_profiles))
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(
        "\n".join(json.dumps(r, ensure_ascii=False) for r in stage2) + ("\n" if stage2 else ""),
        encoding="utf-8",
    )
    return stage2


if __name__ == "__main__":
    limit = int(os.getenv("SCRAPE_MAX_PROFILES", "600"))
    result = run_pipeline(max_profiles=limit)
    with_email = sum(1 for r in result if r.get("email"))
    with_desig = sum(1 for r in result if r.get("designation"))
    with_areas = sum(1 for r in result if r.get("research_areas"))
    inst_count = len({r.get("institution_short") for r in result})
    print(
        f"Rows={len(result)} | Institutions={inst_count} | "
        f"email={with_email} | designation={with_desig} | research_areas={with_areas}"
    )

# --- FIX_SCRAPER_QUALITY_GUARDS ---
import re as _re
from bs4 import BeautifulSoup as _BeautifulSoup

try:
    from .quality_guards import is_valid_faculty_name, normalize_professor_record, sanitize_research_areas
except ImportError:
    from quality_guards import is_valid_faculty_name, normalize_professor_record, sanitize_research_areas


_BAD_NAME_RE = _re.compile(
    r"\b(rules|guidelines|dean|deans|office|offices|department|center|centre|lab|laboratory|"
    r"committee|council|board|senate|library|placement|alumni|admission|admissions|academic|"
    r"faculty|staff|contact|about|home|news|events|notices|tender|career|jobs|research|"
    r"view\s*profile|read\s*more|download|policy|manual|form|portal|directory|overview|"
    r"scholarship|hostel|mess|campus|gallery|nirf|rti|grievance|helpdesk|copyright)\b",
    _re.I,
)
_ROLE_ONLY_RE = _re.compile(
    r"^(?:chair|institute|associate|assistant|visiting|emeritus|adjunct)?\s*"
    r"(?:professor(?:\s+of\s+practice)?|faculty|head(?:\s+of\s+department)?|hod|dean|director)$",
    _re.I,
)
_HTML_NOISE_RE = _re.compile(r"</?[a-zA-Z0-9]+\s*>?|<|>|&[a-zA-Z]+;")

def _clean_scraper_text(value: str) -> str:
    if not value:
        return ""
    text = _BeautifulSoup(value, "lxml").get_text(" ", strip=True) if "<" in value else value
    text = _HTML_NOISE_RE.sub(" ", text)
    return " ".join(text.split()).strip(" .:-;,")

def _is_valid_faculty_name_guarded(name: str, text: str = "") -> bool:
    cleaned = _clean_scraper_text(name)
    if not cleaned or len(cleaned) < 4 or len(cleaned) > 80:
        return False
    if "&" in cleaned or any(ch.isdigit() for ch in cleaned):
        return False
    if not _re.match(r"^[A-Za-z.\s'-]+$", cleaned):
        return False
    if _ROLE_ONLY_RE.match(cleaned) or _BAD_NAME_RE.search(cleaned):
        return False
    if len(cleaned.split()) < 2:
        return False
    name_re = globals().get("NAME_RE")
    if name_re is not None:
        return bool(name_re.match(cleaned) or ("professor" in text.lower() and len(cleaned.split()) >= 2))
    return True

def _sanitize_research_areas_guarded(areas, max_items: int = 12) -> list[str]:
    if not areas:
        return []
    out, seen = [], set()
    for item in areas:
        cleaned = _clean_scraper_text(str(item))
        low = cleaned.lower()
        if (
            len(cleaned) < 3
            or len(cleaned) > 85
            or low in {"td", "tr", "th", "p", "div", "span", "strong", "and", "etc"}
            or low.startswith(("http://", "https://", "www."))
        ):
            continue
        if low not in seen:
            seen.add(low)
            out.append(cleaned)
            if len(out) >= max_items:
                break
    return out
