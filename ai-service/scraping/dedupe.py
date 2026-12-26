from __future__ import annotations

import hashlib
import re
from urllib.parse import urlsplit, urlunsplit
from config import TRACK_KEYWORDS


def canonicalize_url(url: str) -> str:
    parts = urlsplit(url.strip())
    return urlunsplit((parts.scheme.lower(), parts.netloc.lower(), parts.path.rstrip("/"), "", ""))


def make_source_key(
    institution_short: str,
    department_raw: str,
    full_name: str,
    profile_url: str | None = None,
) -> str:
    base = "|".join([
        institution_short.strip().lower(),
        re.sub(r"\s+", " ", department_raw.strip().lower()),
        canonicalize_url(profile_url) if profile_url else re.sub(r"\s+", " ", full_name.strip().lower()),
    ])
    return f"sha256:{hashlib.sha256(base.encode('utf-8')).hexdigest()}"


def make_raw_hash(payload: str) -> str:
    return f"sha256:{hashlib.sha256(payload.strip().encode('utf-8')).hexdigest()}"


def infer_tracks(department_raw: str, research_areas: list[str]) -> list[str]:
    haystack = f"{department_raw} {' '.join(research_areas)}".lower()
    matched = [
        track
        for track, keywords in TRACK_KEYWORDS.items()
        if any(kw in haystack for kw in keywords)
    ]
    return sorted(matched) if matched else ["CSE"]


def build_embedding_text(
    institution_short: str,
    department_raw: str,
    tracks: list[str],
    lab_name: str | None,
    research_areas: list[str],
) -> str:
    parts = [institution_short, department_raw, ", ".join(tracks)]
    if lab_name:
        parts.append(lab_name)
    if research_areas:
        parts.append(", ".join(research_areas))
    return " | ".join(p for p in parts if p)