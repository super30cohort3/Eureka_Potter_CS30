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
    merge_professor_records,
)
from enrich import (
    enrich_profile_html,
    extract_designation,
    extract_email,
    extract_program_tags,
    extract_research_areas,
)

try:
    from .classifiers import map_research_domains
    from .config import resolve_scraper_mode, resolve_source_type, should_skip_source
    from .quality_guards import (
        clean_text,
        extract_research_areas_from_text,
        is_valid_faculty_name as _guarded_valid_name,
        normalize_professor_record,
        sanitize_programs,
        sanitize_projects,
        sanitize_research_areas,
    )
except ImportError:
    from classifiers import map_research_domains
    from config import resolve_scraper_mode, resolve_source_type, should_skip_source
    from quality_guards import (
        clean_text,
        extract_research_areas_from_text,
        is_valid_faculty_name as _guarded_valid_name,
        normalize_professor_record,
        sanitize_programs,
        sanitize_projects,
        sanitize_research_areas,
    )

REPO_ROOT = Path(__file__).resolve().parents[2]
SCRAPE_DIR = Path(__file__).resolve().parent
SOURCES_PATH = SCRAPE_DIR / "sources.json"
DEFAULT_FIXTURE = SCRAPE_DIR / "fixtures" / "professors_live_run.jsonl"

SECONDARY_SOURCE_TYPES = {"program_portal", "openings_board", "lab_page"}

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
    from_guard = extract_research_areas_from_text(text, max_items=max_items)
    if from_guard:
        return from_guard
    match = INLINE_AREAS_RE.search(clean_text(text))
    if not match:
        return []
    tail = re.split(
        r"\b(?:email|phone|office|publications?|courses?)\b\s*[:\-]?",
        match.group(1),
        maxsplit=1,
        flags=re.I,
    )[0]
    return sanitize_research_areas(re.split(r"[,;|•/]+", tail), max_items=max_items)


def _is_valid_faculty_name(name: str, text: str) -> bool:
    cleaned = clean_text(name)
    if not _guarded_valid_name(cleaned, text):
        return False
    if ROLE_ONLY_RE.match(cleaned):
        return False
    if cleaned.lower().startswith(("professor of practice", "department of", "view profile", "read more")):
        return False
    return bool(NAME_RE.match(cleaned) or ("professor" in text.lower() and len(cleaned.split()) >= 2))


def _name_dedupe_key(rec: dict[str, Any]) -> tuple[str, str]:
    short = (rec.get("institution_short") or "").strip().upper()
    name = re.sub(
        r"^(?:prof\.?|dr\.?|mr\.?|ms\.?|mrs\.?)\s+",
        "",
        (rec.get("full_name") or "").strip().lower(),
    )
    name = re.sub(r"[^a-z0-9]+", " ", name).strip()
    return (short, name)


def _parse_directory_records(source: dict[str, Any], html: str, base_url: str) -> list[dict[str, Any]]:
    soup = BeautifulSoup(html, "lxml")
    for tag in soup(["script", "style", "noscript"]):
        tag.decompose()

    short = source["institution_short"]
    institution = source["institution"]
    country = clean_text(source.get("country")) or "India"
    institution_type = clean_text(source.get("institution_type")) or (
        "global" if country != "India" else "public"
    )
    track_hint = source.get("track_hint", "CSE")
    source_type = resolve_source_type(source)
    program_tag = clean_text(source.get("program_tag")).upper()
    department_raw = f"{short} {track_hint}"

    candidates = soup.select("article, .faculty-card, .views-row, .card, .profile, tr, li")
    records: list[dict[str, Any]] = []
    seen_keys: set[str] = set()

    for node in candidates:
        text = clean_text(node.get_text(" ", strip=True))
        if len(text) < 12 or len(text) > 1500:
            continue

        headings = node.find_all(["h2", "h3", "h4", "strong", "a"])
        name = ""
        for h in headings:
            candidate = clean_text(h.get_text(" ", strip=True))
            if _is_valid_faculty_name(candidate, text):
                name = candidate
                break
        if not name:
            continue

        link = node.find("a", href=True)
        profile_url = urljoin(base_url, link["href"]) if link else None
        email = extract_email(node, text)
        designation = clean_text(extract_designation(text))
        research_areas = sanitize_research_areas(
            extract_research_areas(node) or _extract_inline_research_areas(text)
        )

        detected_programs = sanitize_programs(
            ([program_tag] if program_tag else []) + extract_program_tags(f"{base_url} {text}")
        )
        is_secondary = source_type in SECONDARY_SOURCE_TYPES
        opening_summary = (
            f"Listed on {program_tag or source_type} portal."
            if is_secondary and (program_tag or source_type == "openings_board")
            else None
        )
        accepting_students = True if is_secondary else None

        rec = _normalize_record({
            "full_name": name,
            "designation": designation,
            "institution": institution,
            "institution_short": short,
            "institution_type": institution_type,
            "state_or_city": country,
            "country": country,
            "department_raw": department_raw,
            "track_hint": track_hint,
            "research_areas": research_areas,
            "research_domains": [],
            "programs": detected_programs,
            "lab_name": None,
            "projects": [],
            "opening_summary": opening_summary,
            "email": email,
            "profile_url": profile_url,
            "scholar_or_dblp_url": None,
            "accepting_students": accepting_students,
            "source": program_tag.lower() if program_tag and is_secondary else "web_scrape",
            "source_type": source_type,
            "source_url": base_url,
            "status": "active",
            "raw_snippet": text[:600],
        })
        if rec is None:
            continue
        if rec["source_key"] not in seen_keys:
            seen_keys.add(rec["source_key"])
            records.append(rec)

    return records


def _normalize_record(rec: dict[str, Any]) -> dict[str, Any] | None:
    out = dict(rec)
    short = out.get("institution_short") or "UNK"
    dept = out.get("department_raw") or short
    full_name = clean_text(out.get("full_name") or "")
    profile_url = out.get("profile_url")
    country = clean_text(out.get("country")) or "India"
    institution_type = clean_text(out.get("institution_type")) or (
        "global" if country != "India" else "public"
    )
    lab_name = clean_text(out.get("lab_name")) or None
    projects = sanitize_projects(out.get("projects"))
    programs = sanitize_programs(out.get("programs"))
    opening_summary = clean_text(out.get("opening_summary")) or None
    accepting_students = out.get("accepting_students")
    if accepting_students not in (True, False, None):
        accepting_students = None

    out["full_name"] = full_name
    out["country"] = country
    out["institution_type"] = institution_type
    out["lab_name"] = lab_name
    out["projects"] = projects
    out["programs"] = programs
    out["opening_summary"] = opening_summary
    out["accepting_students"] = accepting_students
    out["research_areas"] = sanitize_research_areas(out.get("research_areas") or [])
    out["source_type"] = (out.get("source_type") or "faculty_directory").strip().lower()
    out["status"] = "active"
    out["source_key"] = out.get("source_key") or make_source_key(short, dept, full_name, profile_url)
    out["tracks"] = infer_tracks(
        dept,
        out["research_areas"],
        designation=out.get("designation"),
        snippet=out.get("raw_snippet"),
        lab_name=lab_name,
        programs=programs,
        track_hint=out.get("track_hint"),
    )
    out["research_domains"] = map_research_domains(
        out["research_areas"],
        department_raw=dept,
        designation=out.get("designation"),
        snippet=out.get("raw_snippet"),
        lab_name=lab_name,
        programs=programs,
    )
    out["embedding_text"] = build_embedding_text(
        institution_short=short,
        department_raw=dept,
        tracks=out["tracks"],
        lab_name=lab_name,
        research_areas=out["research_areas"],
        designation=out.get("designation"),
        full_name=full_name,
        country=country,
        research_domains=out["research_domains"],
        opening_summary=opening_summary,
        programs=programs,
    )
    hash_basis = json.dumps(
        {
            "source_key": out["source_key"],
            "full_name": full_name,
            "designation": out.get("designation"),
            "email": out.get("email"),
            "profile_url": profile_url,
            "country": country,
            "institution_type": institution_type,
            "source_type": out["source_type"],
            "lab_name": lab_name,
            "projects": projects,
            "programs": programs,
            "opening_summary": opening_summary,
            "accepting_students": accepting_students,
            "tracks": out["tracks"],
            "research_areas": out["research_areas"],
            "research_domains": out["research_domains"],
            "status": "active",
            "raw_snippet": out.get("raw_snippet") or "",
        },
        sort_keys=True,
        ensure_ascii=False,
    )
    out["raw_hash"] = make_raw_hash(hash_basis)

    guarded = normalize_professor_record(out)
    if guarded is None:
        return None
    out.update(guarded)
    out["status"] = "active"
    out["country"] = country
    out["institution_type"] = institution_type
    out["source_type"] = out.get("source_type") or "faculty_directory"
    out["lab_name"] = lab_name
    out["projects"] = projects
    out["programs"] = programs
    out["opening_summary"] = opening_summary
    out["accepting_students"] = accepting_students
    out["research_domains"] = map_research_domains(
        out.get("research_areas") or [],
        department_raw=dept,
        designation=out.get("designation"),
        snippet=out.get("raw_snippet"),
        lab_name=lab_name,
        programs=programs,
    )
    return out


def _order_sources_canonical_first(sources: list[dict[str, Any]]) -> list[dict[str, Any]]:
    primary = [s for s in sources if resolve_source_type(s) not in SECONDARY_SOURCE_TYPES]
    secondary = [s for s in sources if resolve_source_type(s) in SECONDARY_SOURCE_TYPES]
    return primary + secondary


async def scrape_directories_async(sources: list[dict[str, Any]]) -> list[dict[str, Any]]:
    headers = {
        "User-Agent": os.getenv(
            "SCRAPE_USER_AGENT",
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        )
    }
    verify_ssl = os.getenv("SCRAPE_ALLOW_INSECURE_SSL") != "1"
    allow_js_shell = os.getenv("SCRAPE_ENABLE_PLAYWRIGHT", "0") == "1"
    include_quarantined = os.getenv("SCRAPE_INCLUDE_QUARANTINED", "0") == "1"
    ordered_sources = _order_sources_canonical_first(sources)

    canonical_by_name: dict[tuple[str, str], dict[str, Any]] = {}
    secondary_records: list[dict[str, Any]] = []

    async with httpx.AsyncClient(
        headers=headers, timeout=25, follow_redirects=True, verify=verify_ssl
    ) as client:
        for src in ordered_sources:
            if not include_quarantined and should_skip_source(
                src, allow_js_shell=True, allow_unverified=True
            ):
                continue

            url = src["source_url"]
            mode = resolve_scraper_mode(src)
            status = (src.get("status") or "").strip().lower()
            source_type = resolve_source_type(src)
            html = ""

            if mode != "playwright" or not allow_js_shell:
                try:
                    resp = await client.get(url)
                    if resp.status_code < 400:
                        content_type = resp.headers.get("content-type", "").lower()
                        if "pdf" in content_type or url.lower().endswith(".pdf"):
                            pdf_text = _extract_pdf_text(resp.content)
                            html = f"<html><body><pre>{pdf_text}</pre></body></html>"
                        else:
                            html = resp.text
                except Exception:
                    html = ""

            parsed = _parse_directory_records(src, html, url) if html else []
            if not parsed and (mode == "playwright" or status in {"js_shell", "unverified"}):
                pw_html = await _fetch_playwright_html(url)
                if pw_html:
                    parsed = _parse_directory_records(src, pw_html, url)

            if source_type in SECONDARY_SOURCE_TYPES:
                secondary_records.extend(parsed)
            else:
                for rec in parsed:
                    key = _name_dedupe_key(rec)
                    existing = canonical_by_name.get(key)
                    if existing is None:
                        canonical_by_name[key] = rec
                    else:
                        canonical_by_name[key] = _normalize_record(
                            merge_professor_records(existing, rec)
                        ) or existing

    for sec in secondary_records:
        key = _name_dedupe_key(sec)
        existing = canonical_by_name.get(key)
        if existing is not None:
            merged = merge_professor_records(existing, sec)
            canonical_by_name[key] = _normalize_record(merged) or merged

    return list(canonical_by_name.values())


async def _fetch_profile(
    client: httpx.AsyncClient,
    sem: asyncio.Semaphore,
    record: dict[str, Any],
    delay_seconds: float,
) -> dict[str, Any]:
    normalized = _normalize_record(record) or record
    url = normalized.get("profile_url")
    if not url:
        return normalized

    resp: httpx.Response | None = None
    async with sem:
        if delay_seconds > 0:
            await asyncio.sleep(delay_seconds)
        try:
            resp = await client.get(url)
            if resp.status_code >= 400:
                return normalized
        except Exception:
            return normalized

    if resp is None:
        return normalized

    extracted = enrich_profile_html(resp.text, base_url=url)
    patch: dict[str, Any] = {
        "source_type": "faculty_directory",
        "email": extracted.get("email"),
        "designation": clean_text(str(extracted["designation"])) if extracted.get("designation") else None,
        "research_areas": sanitize_research_areas(
            extracted.get("research_areas") or _extract_inline_research_areas(resp.text)
        ),
        "lab_name": extracted.get("lab_name"),
        "projects": extracted.get("projects") or [],
        "programs": extracted.get("program_tags") or [],
        "opening_summary": extracted.get("opening_summary"),
        "accepting_students": extracted.get("accepting_students"),
    }
    merged = merge_professor_records(normalized, patch)
    return _normalize_record(merged) or merged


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

    normalized_all = [r for r in (_normalize_record(r) for r in records) if r is not None]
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
    with_domains = sum(1 for r in result if r.get("research_domains"))
    with_programs = sum(1 for r in result if r.get("programs"))
    with_labs = sum(1 for r in result if r.get("lab_name"))
    with_projects = sum(1 for r in result if r.get("projects"))
    inst_count = len({r.get("institution_short") for r in result})
    print(
        f"Rows={len(result)} | Institutions={inst_count} | "
        f"email={with_email} | designation={with_desig} | research_areas={with_areas} | "
        f"domains={with_domains} | programs={with_programs} | labs={with_labs} | projects={with_projects}"
    )