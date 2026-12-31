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
        "foundation models",
        "diffusion",
        "alignment",
        "interpretability",
        "embodied ai",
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
        "power grids",
        "instrumentation",
        "microelectronics",
        "accelerators",
        "eda",
        "silicon photonics",
        "mmwave",
        "neuromorphic",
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
        "verification",
        "formal methods",
        "program analysis",
        "program synthesis",
        "storage",
        "hci",
        "visualization",
        "quantum computing",
        "quantum",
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

_PROGRAM_TRACK_HINTS: dict[str, str] = {
    "SPURS": "ECE_EE",
    "REU": "CSE",
    "IRCC": "CSE",
    "SURGE": "CSE",
    "SPARK": "CSE",
    "SFP": "CSE",
    "SURE": "CSE",
    "SRFP": "CSE",
    "SFRF": "CSE",
    "SURP": "CSE",
}

_WORD_PATTERNS: dict[str, list[re.Pattern[str]]] = {
    track: [re.compile(rf"(?<!\w){re.escape(kw)}(?!\w)", re.I) for kw in kws]
    for track, kws in TRACK_KEYWORDS.items()
}

TRACK_ORDER = ("AI_ML", "CSE", "ECE_EE")

RESEARCH_DOMAIN_ORDER: tuple[str, ...] = (
    "AI_FOUNDATION_MODELS",
    "VISION_GRAPHICS_XR",
    "ROBOTICS_EMBODIED_AI",
    "SYSTEMS_CLOUD_COMPILERS",
    "SECURITY_PRIVACY",
    "DATA_DB_IR",
    "THEORY_QUANTUM",
    "HCI_COMPUTATIONAL_SOCIAL",
    "HARDWARE_CHIPS_PHOTONICS",
    "BIO_SCIENCE_AI",
)

RESEARCH_DOMAIN_KEYWORDS: dict[str, tuple[str, ...]] = {
    "AI_FOUNDATION_MODELS": (
        "foundation models",
        "large language models",
        "llm",
        "generative ai",
        "diffusion",
        "multimodal",
        "reinforcement learning",
        "alignment",
        "interpretability",
        "agentic",
        "machine learning",
        "deep learning",
    ),
    "VISION_GRAPHICS_XR": (
        "computer vision",
        "3d reconstruction",
        "computer graphics",
        "rendering",
        "differentiable rendering",
        "augmented reality",
        "virtual reality",
        "xr",
        "image processing",
    ),
    "ROBOTICS_EMBODIED_AI": (
        "robotics",
        "embodied ai",
        "manipulation",
        "autonomous systems",
        "autonomous",
        "slam",
        "motion planning",
        "control systems",
    ),
    "SYSTEMS_CLOUD_COMPILERS": (
        "distributed systems",
        "operating systems",
        "compilers",
        "program analysis",
        "program synthesis",
        "storage",
        "cloud",
        "hpc",
        "virtualization",
        "computer networks",
        "networking",
    ),
    "SECURITY_PRIVACY": (
        "cybersecurity",
        "security",
        "cryptography",
        "formal verification",
        "formal methods",
        "privacy",
        "adversarial ml",
        "systems security",
    ),
    "DATA_DB_IR": (
        "databases",
        "query engines",
        "data management",
        "information retrieval",
        "natural language",
        "nlp",
        "graph mining",
        "recommender systems",
        "data science",
    ),
    "THEORY_QUANTUM": (
        "algorithms",
        "complexity theory",
        "theoretical computer science",
        "quantum computing",
        "quantum information",
        "optimization",
    ),
    "HCI_COMPUTATIONAL_SOCIAL": (
        "hci",
        "human-computer interaction",
        "visualization",
        "accessibility",
        "computational social science",
        "fairness",
        "algorithmic policy",
    ),
    "HARDWARE_CHIPS_PHOTONICS": (
        "vlsi",
        "eda",
        "hardware accelerators",
        "accelerators",
        "silicon photonics",
        "photonics",
        "rf",
        "mmwave",
        "microwave",
        "antenna",
        "semiconductor",
        "power electronics",
        "power grids",
        "neuromorphic",
        "embedded",
    ),
    "BIO_SCIENCE_AI": (
        "computational biology",
        "bioinformatics",
        "ai for science",
        "scientific computing",
        "climate modeling",
        "climate",
        "sustainability",
        "energy systems",
        "structural biology",
        "spurs",
    ),
}

_DOMAIN_PATTERNS: dict[str, list[re.Pattern[str]]] = {
    domain: [re.compile(rf"(?<!\w){re.escape(kw)}(?!\w)", re.I) for kw in kws]
    for domain, kws in RESEARCH_DOMAIN_KEYWORDS.items()
}


def _normalize_hint(value: str | None) -> str | None:
    if not value:
        return None
    cleaned = re.sub(r"[\s/-]+", "_", value.strip()).upper()
    if cleaned in TRACK_KEYWORDS:
        return cleaned
    return _TRACK_ALIASES.get(cleaned) or _TRACK_ALIASES.get(value.strip().upper())


def infer_tracks(
    department_raw: str | None = None,
    research_areas: Iterable[str] = (),
    *,
    designation: str | None = None,
    snippet: str | None = None,
    lab_name: str | None = None,
    programs: Iterable[str] = (),
    track_hint: str | None = None,
    default_track: str | None = "CSE",
) -> list[str]:
    corpus = " ".join(
        part
        for part in (
            department_raw or "",
            designation or "",
            lab_name or "",
            " ".join(p for p in programs if p),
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

    if not selected:
        for prog in programs:
            hinted = _PROGRAM_TRACK_HINTS.get(str(prog).strip().upper())
            if hinted in scores:
                selected.add(hinted)

    norm_hint = _normalize_hint(track_hint)
    if not selected and norm_hint in scores:
        selected.add(norm_hint)

    ordered = [t for t in TRACK_ORDER if t in selected]
    if ordered:
        return ordered

    norm_default = _normalize_hint(default_track)
    return [norm_default] if norm_default in scores else []


def map_research_domains(
    research_areas: Iterable[str] = (),
    *,
    department_raw: str | None = None,
    designation: str | None = None,
    snippet: str | None = None,
    lab_name: str | None = None,
    programs: Iterable[str] = (),
    max_domains: int = 4,
) -> list[str]:
    corpus = " ".join(
        part
        for part in (
            " ".join(a for a in research_areas if a),
            lab_name or "",
            " ".join(p for p in programs if p),
            snippet or "",
            designation or "",
            department_raw or "",
        )
        if part
    )
    if not corpus.strip():
        return []

    scores: dict[str, int] = {
        domain: sum(1 for pat in patterns if pat.search(corpus))
        for domain, patterns in _DOMAIN_PATTERNS.items()
    }

    matched = [domain for domain in RESEARCH_DOMAIN_ORDER if scores.get(domain, 0) > 0]
    matched.sort(key=lambda d: (-scores[d], RESEARCH_DOMAIN_ORDER.index(d)))
    return matched[:max_domains] if max_domains > 0 else matched