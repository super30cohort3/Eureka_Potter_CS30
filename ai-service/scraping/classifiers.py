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

_WORD_PATTERNS: dict[str, list[re.Pattern[str]]] = {
    track: [re.compile(rf"(?<!\w){re.escape(kw)}(?!\w)", re.I) for kw in kws]
    for track, kws in TRACK_KEYWORDS.items()
}


def infer_tracks(
    *,
    department_raw: str | None = None,
    designation: str | None = None,
    research_areas: Iterable[str] = (),
    snippet: str | None = None,
    track_hint: str | None = None,
) -> list[str]:
    corpus = " ".join(
        part
        for part in [
            department_raw or "",
            designation or "",
            " ".join(research_areas),
            snippet or "",
        ]
        if part
    )

    scores: dict[str, int] = {"AI_ML": 0, "ECE_EE": 0, "CSE": 0}
    for track, patterns in _WORD_PATTERNS.items():
        scores[track] = sum(1 for pat in patterns if pat.search(corpus))

    selected = [track for track, score in scores.items() if score > 0]

    if "AI_ML" in selected and "CSE" in selected and scores["AI_ML"] >= 2 and scores["CSE"] <= 1:
        selected = ["AI_ML", "CSE"]

    if not selected and track_hint in scores:
        selected = [track_hint]

    order = ["AI_ML", "CSE", "ECE_EE"]
    return [t for t in order if t in selected]