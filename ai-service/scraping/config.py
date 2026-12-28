from __future__ import annotations

from typing import Any

INSTITUTION_TYPES = {"IIT", "IIIT", "IISc", "NIT"}

TRACK_ALIASES: dict[str, str] = {
    "AI/ML": "AI_ML",
    "AI_ML": "AI_ML",
    "ECE": "ECE_EE",
    "ECE_EE": "ECE_EE",
    "CSE": "CSE",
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
    cleaned = track.strip()
    return TRACK_ALIASES.get(cleaned.upper(), TRACK_ALIASES.get(cleaned, cleaned))


def normalize_sources_tracks(sources: list[dict[str, Any]]) -> list[dict[str, Any]]:
    normalized: list[dict[str, Any]] = []
    for src in sources:
        item = dict(src)
        hint = normalize_track(item.get("track_hint"))
        if hint:
            item["track_hint"] = hint
        normalized.append(item)
    return normalized