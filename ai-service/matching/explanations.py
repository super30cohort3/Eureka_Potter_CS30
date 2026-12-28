"""Short, honest explanation text built only from scoring evidence.

Explanations never claim research relevance that was not found, and never say a
professor accepts students unless `accepting_students` is explicitly true.
"""

from __future__ import annotations

import re

from matching.scoring import MatchEvidence

MAX_REASON_LENGTH = 400
MAX_REASON_SENTENCES = 4

_URL_PATTERN = re.compile(
    r"(https?://\S+|www\.\S+|\b[\w-]+(?:\.[\w-]+)+(?:/\S*)?)",
    re.IGNORECASE,
)


def _clean_label(text: str) -> str:
    """Remove URLs and domain-like tokens from user text."""
    cleaned = _URL_PATTERN.sub(" ", text)
    return " ".join(cleaned.split()).strip(" ,;:-")


def _join(items: tuple[str, ...], limit: int = 2) -> str:
    labels = [_clean_label(item) for item in items]
    shown = [label for label in labels if label][:limit]
    return ", ".join(shown)


def _trim_to_length(text: str, limit: int) -> str:
    if len(text) <= limit:
        return text
    cut = text[:limit]
    last_period = cut.rfind(".")
    if last_period > 0:
        return cut[: last_period + 1]
    return cut.rstrip() + "."


def build_reason(evidence: MatchEvidence) -> str:
    """Build a short reason from evidence found by the scorer."""
    sentences: list[str] = []

    if not evidence.has_research_areas:
        sentences.append("No research areas listed.")
    interest_text = _join(evidence.interest_matches)
    if interest_text:
        sentences.append(f"Matches your interest in {interest_text}.")
    if evidence.course_match:
        sentences.append(evidence.course_match)
    skill_text = _join(evidence.skill_matches, 3)
    if skill_text:
        sentences.append(f"Relevant skills: {skill_text}.")
    for goal_sentence in evidence.goal_matches:
        sentences.append(goal_sentence)
    if evidence.project_matches:
        sentences.append("Related to your project experience.")

    if not sentences:
        sentences.append("No matching research information found.")

    text = " ".join(sentences[:MAX_REASON_SENTENCES])
    return _trim_to_length(text, MAX_REASON_LENGTH)
