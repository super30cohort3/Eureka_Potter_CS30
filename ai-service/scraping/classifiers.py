from __future__ import annotations

import re
from typing import Iterable

TRACK_KEYWORDS: dict[str, tuple[str, ...]] = {
    "AI_ML": (
        "artificial intelligence",
        "machine learning",
        "deep learning",
        "neural network",
        "natural language",
        "nlp",
        "computer vision",
        "reinforcement learning",
        "generative ai",
        "llm",
        "data science",
        "pattern recognition",
        "bayesian",
        "multimodal",
        "ai/ml",
        "ml",
        "ai",
    ),
    "ECE_EE": (
        "electrical",
        "electronics",
        "vlsi",
        "embedded",
        "signal processing",
        "communications",
        "wireless",
        "rf",
        "microwave",
        "photonics",
        "antenna",
        "control systems",
        "power systems",
        "power electronics",
        "instrumentation",
        "microelectronics",
        "ece",
        "eee",
    ),
    "CSE": (
        "computer science",
        "computing",
        "algorithms",
        "distributed systems",
        "operating systems",
        "compilers",
        "databases",
        "cybersecurity",
        "security",
        "cryptography",
        "software engineering",
        "computer networks",
        "cloud",
        "hpc",
        "cse",
    ),
}

_TRACK_ALIASES: dict[str, str] = {
    "AI": "AI_ML",
    "ML": "AI_ML",
    "AIML": "AI_ML",
    "AI_ML": "AI_ML",
    "AI/ML": "AI_ML",
    "ECE": "ECE_EE",
    "EE": "ECE_EE",
    "EEE": "ECE_EE",
    "ECE_EE": "ECE_EE",
    "ECE/EE": "ECE_EE",
    "CSE": "CSE",
    "CS": "CSE",
    "COMPUTER_SCIENCE": "CSE",
}

_WORD_PATTERNS: dict[str, list[re.Pattern[str]]] = {
    track: [re.compile(rf"(?<!\w){re.escape(kw)}(?!\w)", re.I) for kw in kws]
    for track, kws in TRACK_KEYWORDS.items()
}

TRACK_ORDER = ("AI_ML", "CSE", "ECE_EE")


def _normalize_hint(value: str | None) -> str | None:
    if not value:
        return None
    cleaned = re.sub(r"[\s-]+", "_", value.strip()).upper()
    if cleaned in TRACK_KEYWORDS:
        return cleaned
    return _TRACK_ALIASES.get(cleaned) or _TRACK_ALIASES.get(value.strip().upper())


def infer_tracks(
    department_raw: str | None = None,
    research_areas: Iterable[str] = (),
    *,
    designation: str | None = None,
    snippet: str | None = None,
    track_hint: str | None = None,
    default_track: str | None = "CSE",
) -> list[str]:
    corpus = " ".join(
        part
        for part in (
            department_raw or "",
            designation or "",
            " ".join(a for a in research_areas if a),
            snippet or "",
        )
        if part
    )

    scores: dict[str, int] = {
        track: sum(1 for pat in patterns if pat.search(corpus))
        for track, patterns in _WORD_PATTERNS.items()
    }

    selected = {track for track, score in scores.items() if score > 0}

    norm_hint = _normalize_hint(track_hint)
    if not selected and norm_hint in scores:
        selected.add(norm_hint)

    ordered = [t for t in TRACK_ORDER if t in selected]
    if ordered:
        return ordered

    norm_default = _normalize_hint(default_track)
    return [norm_default] if norm_default in scores else []