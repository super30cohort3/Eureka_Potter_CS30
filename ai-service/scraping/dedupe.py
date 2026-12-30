from __future__ import annotations

import hashlib
import re
from typing import Iterable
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
    if research_areas:
        parts.append(", ".join(a.strip() for a in research_areas if a and a.strip()))
    if opening_summary and opening_summary.strip():
        parts.append(f"opening={opening_summary.strip()}")
    return " | ".join(p for p in parts if p)