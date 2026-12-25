"""AI research roadmap generation logic."""

from __future__ import annotations

import json
import logging
import re

from google.genai import types
from pydantic import ValidationError

from roadmap.mapper import StudentProfile, missing_information, normalize_request
from roadmap.prompts import ROADMAP_SYSTEM_INSTRUCTION, build_user_prompt
from roadmap.schemas import (
    GEMINI_ROADMAP_SCHEMA,
    LearningResource,
    RoadmapDraft,
    RoadmapRequest,
    RoadmapResponse,
)
from services.errors import GeminiUpstreamError
from services.gemini import GeminiClient

logger = logging.getLogger("eureka.ai.roadmap")

ROADMAP_MAX_OUTPUT_TOKENS = 4096
ROADMAP_TEMPERATURE = 0.3

ADVISORY_NOTE = (
    "This roadmap is general guidance from an AI model. It is unverified "
    "information: Eureka has not checked the recommendations, resources or "
    "references. Check details yourself before you rely on them."
)
LIMITED_INFORMATION_NOTE = (
    " Some profile fields were not provided (see information_gaps), so these "
    "recommendations are based on limited information."
)

INVALID_RESPONSE_MESSAGE = (
    "The AI provider returned an invalid roadmap response. Try again later."
)

_URL_PATTERN = re.compile(r"(?:https?://|www\.)\S+", re.IGNORECASE)


def _extract_json(text: str) -> str:
    """Remove optional markdown fences around a JSON reply."""
    cleaned = text.strip()
    if cleaned.startswith("```"):
        lines = cleaned.splitlines()
        if lines and lines[0].strip().startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        cleaned = "\n".join(lines).strip()
    return cleaned


def parse_roadmap_draft(text: str, *, model: str) -> RoadmapDraft:
    """Parse and validate the AI JSON reply.

    Malformed, truncated or schema-invalid replies become a 502 service error.
    Logs never include the reply text.
    """
    cleaned = _extract_json(text)
    try:
        payload = json.loads(cleaned)
    except json.JSONDecodeError as exc:
        logger.warning(
            "roadmap.parse_failed model=%s reply_chars=%d error_type=%s",
            model,
            len(text),
            type(exc).__name__,
        )
        raise GeminiUpstreamError(INVALID_RESPONSE_MESSAGE) from exc

    if not isinstance(payload, dict):
        logger.warning(
            "roadmap.parse_failed model=%s reply_chars=%d error_type=not_object",
            model,
            len(text),
        )
        raise GeminiUpstreamError(INVALID_RESPONSE_MESSAGE)

    try:
        return RoadmapDraft.model_validate(payload)
    except ValidationError as exc:
        logger.warning(
            "roadmap.validation_failed model=%s error_count=%d",
            model,
            exc.error_count(),
        )
        raise GeminiUpstreamError(INVALID_RESPONSE_MESSAGE) from exc


def _remove_links(text: str) -> str:
    """Remove URLs from text. Resources are unverified, so links are not shown."""
    cleaned = _URL_PATTERN.sub("[link removed]", text).strip()
    return cleaned or "[link removed]"


def _sanitize_resource(resource) -> LearningResource:
    return LearningResource(
        title=_remove_links(resource.title),
        reference_type=resource.reference_type,
        description=_remove_links(resource.description),
        why_useful=_remove_links(resource.why_useful),
        how_to_find=_remove_links(resource.how_to_find),
        verification="unverified",
    )


def _advisory_note(gaps: list[str]) -> str:
    note = ADVISORY_NOTE
    if gaps:
        note += LIMITED_INFORMATION_NOTE
    return note


def generate_roadmap(
    request: RoadmapRequest, gemini: GeminiClient
) -> RoadmapResponse:
    """Create one roadmap. Makes exactly one Gemini call."""
    profile = normalize_request(request)
    gaps = missing_information(profile)
    prompt = build_user_prompt(profile, gaps)
    reply = gemini.generate(
        system_instruction=ROADMAP_SYSTEM_INSTRUCTION,
        contents=[
            types.Content(role="user", parts=[types.Part(text=prompt)])
        ],
        temperature=ROADMAP_TEMPERATURE,
        max_output_tokens=ROADMAP_MAX_OUTPUT_TOKENS,
        response_mime_type="application/json",
        response_schema=GEMINI_ROADMAP_SCHEMA,
    )
    draft = parse_roadmap_draft(reply.text, model=reply.model)

    goal_recommendations = draft.goal_recommendations
    if profile.target_goal is not None:
        goal_recommendations = goal_recommendations.model_copy(
            update={"target_goal": profile.target_goal}
        )

    return RoadmapResponse(
        profile_summary=draft.profile_summary,
        information_gaps=gaps,
        current_assessment=draft.current_assessment,
        skill_gaps=draft.skill_gaps,
        suggested_domains=draft.suggested_domains,
        recommended_topics=draft.recommended_topics,
        learning_resources=[
            _sanitize_resource(resource)
            for resource in draft.learning_resources
        ],
        practical_projects=draft.practical_projects,
        roadmap=draft.roadmap,
        goal_recommendations=goal_recommendations,
        advisory_note=_advisory_note(gaps),
        model=reply.model,
    )
