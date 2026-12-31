from __future__ import annotations

import re
from typing import Any

INSTITUTION_TYPES = {"IIT", "IIIT", "IISc", "NIT", "IGDTUW", "DTU", "STATE_TECH", "GLOBAL"}

SOURCE_TYPES = {"faculty_directory", "program_portal", "openings_board", "lab_page"}
DEFAULT_SOURCE_TYPE = "faculty_directory"

SCRAPER_MODES = {"http", "playwright", "manual_seed"}
DEFAULT_SCRAPER_MODE = "http"
RUNNABLE_STATUSES = {"verified", "js_shell", "unverified"}
QUARANTINED_STATUSES = {"soft_404", "blocked_403", "needs_url_check"}

TRACK_ALIASES: dict[str, str] = {
    "AI/ML": "AI_ML",
    "AI-ML": "AI_ML",
    "AI_ML": "AI_ML",
    "AIML": "AI_ML",
    "AI": "AI_ML",
    "ML": "AI_ML",
    "ECE": "ECE_EE",
    "EE": "ECE_EE",
    "EEE": "ECE_EE",
    "ECE/EE": "ECE_EE",
    "ECE-EE": "ECE_EE",
    "ECE_EE": "ECE_EE",
    "ELECTRICAL": "ECE_EE",
    "ELECTRONICS": "ECE_EE",
    "CSE": "CSE",
    "CS": "CSE",
    "COMPUTER_SCIENCE": "CSE",
}

TRACK_KEYWORDS: dict[str, list[str]] = {
    "AI_ML": [
        "artificial intelligence",
        "machine learning",
        "deep learning",
        "computer vision",
        "natural language",
        "nlp",
        "reinforcement learning",
        "data science",
        "llm",
        "generative",
        "agentic",
        "neural",
        "foundation models",
        "multimodal",
        "diffusion",
        "alignment",
        "interpretability",
        "embodied ai",
    ],
    "ECE_EE": [
        "vlsi",
        "embedded",
        "signal processing",
        "communications",
        "wireless",
        "antenna",
        "photonics",
        "semiconductor",
        "cmos",
        "rf",
        "control systems",
        "electrical",
        "electronics",
        "microwave",
        "optical",
        "radar",
        "iot",
        "accelerators",
        "eda",
        "silicon photonics",
        "mmwave",
        "neuromorphic",
        "power grids",
    ],
    "CSE": [
        "algorithms",
        "distributed systems",
        "operating systems",
        "compilers",
        "databases",
        "cryptography",
        "security",
        "networks",
        "graphics",
        "computer architecture",
        "software engineering",
        "theory",
        "programming languages",
        "program analysis",
        "program synthesis",
        "quantum computing",
        "verification",
        "formal methods",
        "storage",
        "hci",
        "visualization",
    ],
}

DEFAULT_USER_AGENT = "EurekaAcademicBot/1.0 (+mailto:contact@eureka-project.edu)"
REQUEST_TIMEOUT_SECONDS = 20
REQUEST_DELAY_SECONDS = 1.0


def normalize_track(track: str | None) -> str | None:
    if not track:
        return None
    cleaned = re.sub(r"[\s/]+", "_", track.strip()).upper()
    if cleaned in TRACK_ALIASES:
        return TRACK_ALIASES[cleaned]
    raw = track.strip()
    return TRACK_ALIASES.get(raw.upper(), TRACK_ALIASES.get(raw, raw))


def resolve_source_type(source: dict[str, Any]) -> str:
    raw = (source.get("source_type") or "").strip().lower()
    if raw in SOURCE_TYPES:
        return raw
    return DEFAULT_SOURCE_TYPE


def resolve_scraper_mode(source: dict[str, Any]) -> str:
    mode = (source.get("scraper_mode") or "").strip().lower()
    if mode in SCRAPER_MODES:
        return mode
    status = (source.get("status") or "").strip().lower()
    if status == "js_shell":
        return "playwright"
    return DEFAULT_SCRAPER_MODE


def should_skip_source(
    source: dict[str, Any],
    *,
    allow_js_shell: bool = False,
    allow_unverified: bool = False,
) -> bool:
    status = (source.get("status") or "").strip().lower()
    if status in QUARANTINED_STATUSES:
        return True
    if status == "unverified" and not allow_unverified:
        return True
    mode = resolve_scraper_mode(source)
    if mode == "playwright" and not allow_js_shell:
        return True
    return False


def normalize_sources_tracks(sources: list[dict[str, Any]]) -> list[dict[str, Any]]:
    normalized: list[dict[str, Any]] = []
    for src in sources:
        item = dict(src)
        hint = normalize_track(item.get("track_hint"))
        if hint:
            item["track_hint"] = hint
        item["source_type"] = resolve_source_type(item)
        tag = (item.get("program_tag") or "").strip().upper()
        if tag:
            item["program_tag"] = tag
        item["scraper_mode"] = resolve_scraper_mode(item)
        normalized.append(item)
    return normalized