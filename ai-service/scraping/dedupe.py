from __future__ import annotations

import hashlib
import re
from typing import Iterable
from urllib.parse import urlsplit, urlunsplit

from config import TRACK_KEYWORDS

TRACK_ORDER = ("AI_ML", "CSE", "ECE_EE")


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
        re.sub(r"\s+", " ", (department_raw or "").strip().lower()),
        canonicalize_url(profile_url)
        if profile_url
        else re.sub(r"\s+", " ", (full_name or "").strip().lower()),
    ])
    return f"sha256:{hashlib.sha256(base.encode('utf-8')).hexdigest()}"


def make_raw_hash(payload: str) -> str:
    return f"sha256:{hashlib.sha256(payload.strip().encode('utf-8')).hexdigest()}"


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
            " ".join(research_areas or ()),
            snippet or "",
        ] if p
    ).lower()

    matched = [
        track
        for track, keywords in TRACK_KEYWORDS.items()
        if any(re.search(rf"(?<!\w){re.escape(kw.lower())}(?!\w)", haystack) for kw in keywords)
    ]
    if not matched and track_hint in TRACK_KEYWORDS:
        matched = [track_hint]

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
) -> str:
    parts = [
        full_name or "",
        designation or "",
        institution_short,
        department_raw,
        ", ".join(tracks),
    ]
    if lab_name:
        parts.append(lab_name)
    if research_areas:
        parts.append(", ".join(research_areas))
    return " | ".join(p for p in parts if p)