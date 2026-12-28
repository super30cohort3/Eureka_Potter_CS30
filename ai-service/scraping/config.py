from __future__ import annotations

import re
from typing import Any

INSTITUTION_TYPES = {"IIT", "IIIT", "IISc", "NIT", "IGDTUW", "DTU"}

TRACK_ALIASES: dict[str, str] = {
    "AI/ML": "AI_ML",
    "AI-ML": "AI_ML",
    "AI_ML": "AI_ML",
    "AIML": "AI_ML",
    "AI": "AI_ML",
    "ML": "AI_ML",
    "ECE": "ECE_EE",
    "EE": "ECE_EE",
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
        "quantum computing",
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


def normalize_sources_tracks(sources: list[dict[str, Any]]) -> list[dict[str, Any]]:
    normalized: list[dict[str, Any]] = []
    for src in sources:
        item = dict(src)
        hint = normalize_track(item.get("track_hint"))
        if hint:
            item["track_hint"] = hint
        normalized.append(item)
    return normalized