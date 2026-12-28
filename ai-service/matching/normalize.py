"""Text normalization and conservative term matching for smart matching.

This module never invents a relationship between two fields. It only:
- folds case, punctuation and spacing,
- expands well-known abbreviations (for example "CV" to "computer vision"),
- compares shared canonical terms or meaningful shared words.
"""

from __future__ import annotations

import re
import unicodedata

_TOKEN_SPLIT = re.compile(r"[^\w+#]+|_", re.UNICODE)

# Canonical concept -> accepted spellings or abbreviations.
# Only exact equivalents belong here. Do not add neighbouring fields.
_CONCEPT_GROUPS: dict[str, tuple[str, ...]] = {
    "machine learning": ("machine learning", "ml"),
    "artificial intelligence": ("artificial intelligence", "ai"),
    "deep learning": ("deep learning",),
    "reinforcement learning": ("reinforcement learning",),
    "computer vision": ("computer vision",),
    "natural language processing": (
        "natural language processing",
        "nlp",
    ),
    "human computer interaction": (
        "human computer interaction",
        "hci",
    ),
    "information retrieval": ("information retrieval",),
    "internet of things": ("internet of things", "iot"),
    "computer science": (
        "computer science",
        "computer science and engineering",
        "cse",
    ),
    "electronics and communication": (
        "electronics and communication",
        "electronics and telecommunication",
        "ece",
    ),
    "data science": ("data science", "data sciences"),
    "cyber security": ("cyber security", "cybersecurity", "information security"),
    "software engineering": ("software engineering",),
    "signal processing": ("signal processing",),
    "embedded systems": ("embedded systems",),
    "wireless communication": ("wireless communication",),
}

# Short forms that expand only when the whole text is made of abbreviations
# and connectors. So "CV" and "ML and DL" expand, but "IR sensor" and
# "CV Raman College of Engineering" do not.
_SHORT_ALIASES: dict[str, str] = {
    "ml": "machine learning",
    "ai": "artificial intelligence",
    "dl": "deep learning",
    "rl": "reinforcement learning",
    "cv": "computer vision",
    "nlp": "natural language processing",
    "hci": "human computer interaction",
    "ir": "information retrieval",
    "iot": "internet of things",
    "cse": "computer science",
    "ece": "electronics and communication",
}

_ALLOWED_CONTEXT_TOKENS = frozenset(_SHORT_ALIASES) | frozenset(
    {"and", "or", "of"}
)

_STOPWORDS = frozenset(
    {
        "a",
        "an",
        "analysis",
        "and",
        "application",
        "applications",
        "approach",
        "approaches",
        "are",
        "area",
        "areas",
        "as",
        "at",
        "based",
        "be",
        "by",
        "computer",
        "data",
        "engineering",
        "field",
        "fields",
        "for",
        "from",
        "image",
        "in",
        "information",
        "interest",
        "interests",
        "into",
        "is",
        "it",
        "learning",
        "method",
        "methods",
        "model",
        "models",
        "network",
        "networks",
        "of",
        "on",
        "or",
        "process",
        "processing",
        "research",
        "science",
        "security",
        "system",
        "systems",
        "technique",
        "techniques",
        "technology",
        "that",
        "the",
        "their",
        "theory",
        "these",
        "this",
        "those",
        "to",
        "topic",
        "topics",
        "toward",
        "towards",
        "using",
        "via",
        "vision",
        "with",
        "your",
    }
)

_TRACK_KEYWORDS: dict[str, tuple[str, ...]] = {
    "CSE": (
        "cse",
        "computer science",
        "computer engineering",
        "software engineering",
        "information technology",
    ),
    "AI_ML": (
        "ai_ml",
        "ai ml",
        "aiml",
        "ai",
        "ml",
        "artificial intelligence",
        "machine learning",
        "deep learning",
        "data science",
    ),
    "ECE": (
        "ece",
        "electronics",
        "electrical",
        "electrical engineering",
        "communication engineering",
        "signal processing",
        "vlsi",
        "embedded systems",
    ),
}

# Soft hints from skills and projects to broad tracks. These are design rules,
# not claims about a professor's interests.
_FIELD_TRACK_HINTS: dict[str, tuple[str, ...]] = {
    "AI_ML": (
        "python",
        "pytorch",
        "tensorflow",
        "keras",
        "scikit learn",
        "sklearn",
        "opencv",
        "numpy",
        "pandas",
        "machine learning",
        "deep learning",
        "computer vision",
        "nlp",
        "artificial intelligence",
        "data science",
        "cnn",
        "cnns",
    ),
    "CSE": (
        "python",
        "c++",
        "cpp",
        "java",
        "javascript",
        "typescript",
        "sql",
        "react",
        "node",
        "html",
        "css",
        "git",
        "linux",
        "data structures",
        "algorithms",
        "software",
        "web",
    ),
    "ECE": (
        "matlab",
        "verilog",
        "vhdl",
        "embedded",
        "electronics",
        "signals",
        "signal processing",
        "communication engineering",
        "wireless communication",
        "arduino",
        "pcb",
        "microcontroller",
        "vlsi",
    ),
}


_UNCHANGED_SINGULAR_FORMS = frozenset(
    {
        "analysis", "basis", "bus", "campus", "crisis", "diabetes",
        "economics", "electronics", "ethics", "linguistics", "mathematics",
        "news", "physics", "politics", "robotics", "series", "species",
        "statistics", "status", "thesis", "virus",
    }
)


def normalize_text(text: str | None) -> str:
    """Fold accents, case, compatibility forms, punctuation and spacing."""
    if not text:
        return ""
    value = unicodedata.normalize("NFKD", text)
    value = "".join(ch for ch in value if not unicodedata.combining(ch))
    value = value.casefold()
    value = _TOKEN_SPLIT.sub(" ", value)
    return " ".join(value.split())


def _singular(word: str) -> str:
    if word in _UNCHANGED_SINGULAR_FORMS:
        return word
    if len(word) > 4 and word.endswith("ies"):
        return word[:-3] + "y"
    if len(word) > 4 and word.endswith("sses"):
        return word[:-2]
    if (
        len(word) > 3
        and word.endswith("s")
        and not word.endswith(("ss", "us", "is", "ics"))
    ):
        return word[:-1]
    return word


def _build_alias_table() -> list[tuple[tuple[str, ...], str]]:
    table: list[tuple[tuple[str, ...], str]] = []
    for canonical, aliases in _CONCEPT_GROUPS.items():
        for alias in aliases:
            tokens = tuple(normalize_text(alias).split())
            if tokens:
                table.append((tokens, canonical))
    table.sort(key=lambda pair: len(pair[0]), reverse=True)
    return table


_ALIAS_TABLE = _build_alias_table()


def _expand_safe_abbreviations(tokens: list[str]) -> list[str]:
    if not tokens:
        return tokens
    if any(token not in _ALLOWED_CONTEXT_TOKENS for token in tokens):
        return tokens
    if not any(token in _SHORT_ALIASES for token in tokens):
        return tokens
    expanded: list[str] = []
    for token in tokens:
        alias = _SHORT_ALIASES.get(token)
        if alias:
            expanded.extend(alias.split())
        else:
            expanded.append(token)
    return expanded


def _extract_concepts(tokens: list[str]) -> tuple[set[str], set[int]]:
    concepts: set[str] = set()
    consumed: set[int] = set()
    index = 0
    while index < len(tokens):
        for alias_tokens, canonical in _ALIAS_TABLE:
            width = len(alias_tokens)
            if tuple(tokens[index : index + width]) == alias_tokens:
                concepts.add(canonical)
                consumed.update(range(index, index + width))
                index += width
                break
        else:
            index += 1
    return concepts, consumed


def text_term_sets(text: str | None) -> tuple[frozenset[str], frozenset[str]]:
    """Return (concepts, leftover meaningful words) for a text."""
    normalized = normalize_text(text)
    if not normalized:
        return frozenset(), frozenset()
    tokens = _expand_safe_abbreviations(normalized.split())
    concepts, consumed = _extract_concepts(tokens)
    words: set[str] = set()
    for index, token in enumerate(tokens):
        if index in consumed:
            continue
        if len(token) < 2 or token in _STOPWORDS or token.isdigit():
            continue
        singular = _singular(token)
        if singular in _STOPWORDS:
            continue
        words.add(singular)
    return frozenset(concepts), frozenset(words)


def text_terms(text: str | None) -> frozenset[str]:
    """Return canonical concepts plus leftover meaningful words."""
    concepts, words = text_term_sets(text)
    return concepts | words


def _has_phrase(normalized: str, phrase: str) -> bool:
    return f" {phrase} " in f" {normalized} "


def infer_tracks(text: str | None) -> set[str]:
    """Map a course, department or track string to standard track codes."""
    normalized = normalize_text(text)
    if not normalized:
        return set()
    tracks: set[str] = set()
    for track, keywords in _TRACK_KEYWORDS.items():
        if any(_has_phrase(normalized, keyword) for keyword in keywords):
            tracks.add(track)
    return tracks


def normalize_tracks(values: list[str]) -> set[str]:
    """Return the standard track codes found in a list of track strings."""
    tracks: set[str] = set()
    for value in values:
        tracks.update(infer_tracks(value))
    return tracks


def infer_field_tracks(text: str | None) -> set[str]:
    """Return soft track hints for a skill or a project description."""
    normalized = normalize_text(text)
    if not normalized:
        return set()
    tracks: set[str] = set()
    for track, keywords in _FIELD_TRACK_HINTS.items():
        if any(_has_phrase(normalized, keyword) for keyword in keywords):
            tracks.add(track)
    return tracks


def terms_overlap(left: frozenset[str], right: frozenset[str]) -> bool:
    return bool(left and right and (left & right))
