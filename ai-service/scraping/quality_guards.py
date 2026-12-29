from __future__ import annotations

import hashlib
import html as _html
import json
import re
from typing import Iterable

from bs4 import BeautifulSoup

ALLOWED_TRACKS = {"AI_ML", "CSE", "ECE_EE"}

BAD_NAME_RE = re.compile(
    r"\b(rules|guidelines|dean|deans|office|offices|department|center|centre|lab|laboratory|"
    r"committee|council|board|senate|library|placement|alumni|admission|admissions|academic|"
    r"faculty|staff|contact|about|home|news|events|notices|tender|career|jobs|"
    r"view\s*profile|read\s*more|download|policy|manual|form|portal|directory|overview|"
    r"scholarship|hostel|mess|campus|gallery|nirf|rti|grievance|helpdesk|copyright|"
    r"vigilance|officer|ombudsman|cell|systems|security|group|cluster|initiative|project)\b",
    re.I,
)
ROLE_ONLY_RE = re.compile(
    r"^(?:chief|chair|institute|associate|assistant|visiting|emeritus|adjunct)?\s*"
    r"(?:professor(?:\s+of\s+practice)?|faculty|head(?:\s+of\s+department)?|hod|dean|director|officer)$",
    re.I,
)
HTML_TAG_RE = re.compile(r"</?[a-zA-Z0-9]+(?:\s[^>]*)?>?|<|>")
AREA_CUE_RE = re.compile(
    r"(?:research\s*(?:areas?|interests?|topics?)|areas?\s*of\s*(?:interest|specialization|research)|"
    r"specialization|domains?)\s*[:\-–—]\s*([^\n]+)",
    re.I,
)


def clean_text(value: str | None) -> str:
    if not value:
        return ""
    raw = str(value)
    if "<" in raw:
        raw = BeautifulSoup(raw, "lxml").get_text(" ", strip=True)
    unescaped = _html.unescape(raw)
    stripped = HTML_TAG_RE.sub(" ", unescaped)
    return " ".join(stripped.split()).strip(" .:-;,")


def normalize_faculty_name(name: str | None) -> str:
    cleaned = clean_text(name)
    if not cleaned:
        return ""
    if cleaned.isupper():
        cleaned = cleaned.title()
        cleaned = re.sub(r"\bDr\.\s+", "Dr. ", cleaned)
        cleaned = re.sub(r"\bProf\.\s+", "Prof. ", cleaned)
    return cleaned


def is_valid_faculty_name(name: str | None, context_text: str = "") -> bool:
    cleaned = normalize_faculty_name(name)
    if not cleaned or len(cleaned) < 4 or len(cleaned) > 80:
        return False
    if "&" in cleaned or any(ch.isdigit() for ch in cleaned):
        return False
    if ROLE_ONLY_RE.match(cleaned) or BAD_NAME_RE.search(cleaned):
        return False
    words = cleaned.split()
    if len(words) < 2:
        return False
    if cleaned.lower().replace(" ", "") == "viewprofile":
        return False
    if context_text and "404" in context_text.lower() and "professor" not in context_text.lower():
        return False
    return True


def sanitize_research_areas(areas: Iterable[str] | None, max_items: int = 12) -> list[str]:
    if not areas:
        return []
    out: list[str] = []
    seen: set[str] = set()
    for item in areas:
        cleaned = clean_text(str(item))
        low = cleaned.lower()
        if (
            len(cleaned) < 3
            or len(cleaned) > 85
            or low in {"td", "tr", "th", "p", "div", "span", "strong", "and", "etc", "n/a", "na"}
            or low.startswith(("http://", "https://", "www.", "mailto:"))
        ):
            continue
        if low not in seen:
            seen.add(low)
            out.append(cleaned)
            if len(out) >= max_items:
                break
    return out


def extract_research_areas_from_text(text: str | None, max_items: int = 12) -> list[str]:
    plain = clean_text(text)
    if not plain:
        return []
    match = AREA_CUE_RE.search(plain)
    if not match:
        return []
    tail = re.split(
        r"\b(?:email|e-mail|phone|tel|office|room|publications?|courses?|education|bio|homepage)\b\s*[:\-]?",
        match.group(1),
        maxsplit=1,
        flags=re.I,
    )[0]
    return sanitize_research_areas(re.split(r"[,;|•/\n]+", tail), max_items=max_items)


def normalize_tracks(tracks: Iterable[str] | None) -> list[str]:
    if not tracks:
        return []
    out: list[str] = []
    for t in tracks:
        key = str(t).strip().upper().replace("-", "_").replace("/", "_").replace(" ", "_")
        if key in {"AI", "ML", "AIML", "AI_ML"}:
            norm = "AI_ML"
        elif key in {"CSE", "CS", "COMPUTER_SCIENCE"}:
            norm = "CSE"
        elif key in {"ECE", "EE", "ELECTRICAL", "ECE_EE"}:
            norm = "ECE_EE"
        else:
            continue
        if norm not in out:
            out.append(norm)
    return out


def normalize_professor_record(rec: dict) -> dict | None:
    out = dict(rec)
    name = normalize_faculty_name(out.get("full_name"))
    snippet = clean_text(out.get("raw_snippet") or out.get("bio") or "")
    if not is_valid_faculty_name(name, snippet):
        return None

    areas = sanitize_research_areas(out.get("research_areas"))
    if not areas:
        areas = extract_research_areas_from_text(snippet)

    tracks = normalize_tracks(out.get("tracks"))
    designation = clean_text(out.get("designation"))
    institution_short = clean_text(out.get("institution_short"))
    department_raw = clean_text(out.get("department_raw")) or institution_short

    out["full_name"] = name
    out["designation"] = designation
    out["research_areas"] = areas
    out["tracks"] = tracks
    out["status"] = "active"
    out["embedding_text"] = (
        f"{name} | {designation} | {institution_short} | {department_raw} | "
        f"tracks={','.join(tracks)} | areas={', '.join(areas)}"
    ).strip(" |")

    basis = json.dumps(
        {
            "source_key": out.get("source_key"),
            "full_name": name,
            "designation": designation,
            "email": out.get("email"),
            "profile_url": out.get("profile_url"),
            "tracks": tracks,
            "research_areas": areas,
            "status": "active",
            "raw_snippet": snippet,
        },
        sort_keys=True,
        ensure_ascii=False,
    )
    out["raw_hash"] = "sha256:" + hashlib.sha256(basis.encode("utf-8")).hexdigest()
    return out