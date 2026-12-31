from __future__ import annotations

import hashlib
import re
from typing import Any, Iterable
from urllib.parse import urlsplit, urlunsplit

from config import TRACK_KEYWORDS, normalize_track

TRACK_ORDER = ("AI_ML", "CSE", "ECE_EE")
HONORIFIC_PREFIX_RE = re.compile(r"^(?:prof\.?|dr\.?|mr\.?|ms\.?|mrs\.?)\s+", re.I)


def canonicalize_url(url: str) -> str:
    cleaned = (url or "").strip()
    if not cleaned:
        return ""
    parts = urlsplit(cleaned)
    if parts.scheme.lower() not in {"http", "https"}:
        return cleaned.rstrip("/").lower()
    path = re.sub(r"/+", "/", parts.path or "").rstrip("/")
    return urlunsplit((parts.scheme.lower(), parts.netloc.lower(), path, "", ""))


def normalize_person_name_for_key(full_name: str | None) -> str:
    cleaned = HONORIFIC_PREFIX_RE.sub("", (full_name or "").strip().lower())
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9]+", " ", cleaned)).strip()


def make_source_key(
    institution_short: str,
    department_raw: str,
    full_name: str,
    profile_url: str | None = None,
) -> str:
    canon_url = canonicalize_url(profile_url) if profile_url else ""
    identity = (
        canon_url
        if canon_url.startswith(("http://", "https://"))
        else normalize_person_name_for_key(full_name)
    )
    base = "|".join([
        (institution_short or "").strip().lower(),
        re.sub(r"\s+", " ", (department_raw or "").strip().lower()),
        identity,
    ])
    return f"sha256:{hashlib.sha256(base.encode('utf-8')).hexdigest()}"


def make_raw_hash(payload: str) -> str:
    return f"sha256:{hashlib.sha256((payload or '').strip().encode('utf-8')).hexdigest()}"


def infer_tracks(
    department_raw: str,
    research_areas: Iterable[str] = (),
    *,
    designation: str | None = None,
    snippet: str | None = None,
    track_hint: str | None = None,
) -> list[str]:
    haystack = " ".join(
        p for p in [
            department_raw or "",
            designation or "",
            " ".join(a for a in (research_areas or ()) if a),
            snippet or "",
        ] if p
    ).lower()

    matched: list[str] = []
    for track, keywords in TRACK_KEYWORDS.items():
        norm_track = normalize_track(track) or track
        for kw in keywords:
            token = (kw or "").strip().lower()
            if not token:
                continue
            pattern = (
                rf"(?<!\w){re.escape(token)}(?!\w)"
                if re.match(r"^[\w\s-]+$", token)
                else re.escape(token)
            )
            if re.search(pattern, haystack):
                if norm_track not in matched:
                    matched.append(norm_track)
                break

    if not matched and track_hint:
        hinted = normalize_track(track_hint)
        if hinted in TRACK_ORDER or hinted in TRACK_KEYWORDS:
            matched = [hinted]

    ordered = [t for t in TRACK_ORDER if t in matched]
    extras = sorted(set(matched) - set(ordered))
    return ordered + extras if (ordered or extras) else ["CSE"]


def _merge_str_list(primary: Iterable[str] | None, secondary: Iterable[str] | None, max_items: int = 12) -> list[str]:
    out: list[str] = []
    seen: set[str] = set()
    for bucket in (primary or (), secondary or ()):
        for item in bucket:
            cleaned = re.sub(r"\s+", " ", (item or "").strip())
            if not cleaned:
                continue
            key = cleaned.lower()
            if key not in seen:
                seen.add(key)
                out.append(cleaned)
                if len(out) >= max_items:
                    return out
    return out


def _merge_projects(
    primary: list[dict[str, Any]] | None,
    secondary: list[dict[str, Any]] | None,
    max_items: int = 10,
) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    seen: set[str] = set()
    for bucket in (primary or (), secondary or ()):
        for proj in bucket:
            if not isinstance(proj, dict):
                continue
            title = re.sub(r"\s+", " ", str(proj.get("title") or "").strip())
            if not title:
                continue
            key = title.lower()
            if key in seen:
                continue
            seen.add(key)
            out.append({
                "title": title,
                "status": proj.get("status") or "unknown",
                "source_url": proj.get("source_url"),
            })
            if len(out) >= max_items:
                return out
    return out


def _merge_accepting_students(primary: Any, secondary: Any) -> bool | None:
    if primary is True or secondary is True:
        return True
    if primary is False:
        return False
    if secondary is False:
        return False
    return None


def merge_professor_records(primary: dict[str, Any], secondary: dict[str, Any]) -> dict[str, Any]:
    """Merge a secondary enrichment/program/lab hit onto a canonical professor record."""
    merged = dict(primary)
    secondary_source_type = (secondary.get("source_type") or "").strip().lower()
    is_secondary_enrichment = secondary_source_type in {
        "program_portal",
        "openings_board",
        "lab_page",
    }

    if not merged.get("email") and secondary.get("email"):
        merged["email"] = secondary["email"]
    if not merged.get("designation") and secondary.get("designation"):
        merged["designation"] = secondary["designation"]
    if not merged.get("profile_url") and secondary.get("profile_url"):
        merged["profile_url"] = secondary["profile_url"]
    if not merged.get("scholar_or_dblp_url") and secondary.get("scholar_or_dblp_url"):
        merged["scholar_or_dblp_url"] = secondary["scholar_or_dblp_url"]

    if not merged.get("lab_name") and secondary.get("lab_name"):
        merged["lab_name"] = secondary["lab_name"]

    merged["research_areas"] = _merge_str_list(
        primary.get("research_areas"),
        secondary.get("research_areas"),
        max_items=12,
    )
    merged["research_domains"] = _merge_str_list(
        primary.get("research_domains"),
        secondary.get("research_domains"),
        max_items=8,
    )
    merged["programs"] = _merge_str_list(
        primary.get("programs"),
        secondary.get("programs"),
        max_items=8,
    )
    merged["projects"] = _merge_projects(
        primary.get("projects"),
        secondary.get("projects"),
        max_items=10,
    )

    p_open = (primary.get("opening_summary") or "").strip()
    s_open = (secondary.get("opening_summary") or "").strip()
    if p_open and s_open and s_open.lower() not in p_open.lower():
        merged["opening_summary"] = f"{p_open} | {s_open}"[:320]
    else:
        merged["opening_summary"] = p_open or s_open or None

    merged["accepting_students"] = _merge_accepting_students(
        primary.get("accepting_students"),
        secondary.get("accepting_students"),
    )

    p_tracks = list(primary.get("tracks") or [])
    s_tracks = list(secondary.get("tracks") or [])
    merged_tracks = _merge_str_list(p_tracks, s_tracks, max_items=6)
    ordered = [t for t in TRACK_ORDER if t in merged_tracks]
    extras = sorted(set(merged_tracks) - set(ordered))
    merged["tracks"] = ordered + extras if (ordered or extras) else ["CSE"]

    if not is_secondary_enrichment:
        merged["source_key"] = primary.get("source_key") or secondary.get("source_key")

    return merged


def build_embedding_text(
    institution_short: str,
    department_raw: str,
    tracks: list[str],
    lab_name: str | None,
    research_areas: list[str],
    designation: str | None = None,
    full_name: str | None = None,
    *,
    country: str | None = None,
    research_domains: Iterable[str] = (),
    opening_summary: str | None = None,
    programs: Iterable[str] = (),
) -> str:
    parts = [
        (full_name or "").strip(),
        (designation or "").strip(),
        (institution_short or "").strip(),
        (department_raw or "").strip(),
        (country or "").strip(),
        ", ".join(t for t in tracks if t),
    ]
    if lab_name and lab_name.strip():
        parts.append(f"lab={lab_name.strip()}")
    domains = [d.strip() for d in research_domains if d and d.strip()]
    if domains:
        parts.append(f"domains={', '.join(domains)}")
    prog_list = [p.strip() for p in programs if p and p.strip()]
    if prog_list:
        parts.append(f"programs={', '.join(prog_list)}")
    if research_areas:
        parts.append(", ".join(a.strip() for a in research_areas if a and a.strip()))
    if opening_summary and opening_summary.strip():
        parts.append(f"opening={opening_summary.strip()}")
    return " | ".join(p for p in parts if p)