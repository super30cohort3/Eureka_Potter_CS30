"""Mapping layer between API input, future profile sources and the AI prompt.

All data shape changes stay in this module. The service and prompt code only
use the canonical `StudentProfile`.
"""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any

from pydantic import BaseModel, Field

from roadmap.schemas import GoalType, RoadmapRequest

GOAL_TYPES: tuple[str, ...] = (
    "publish_paper",
    "research_internship",
    "professor_collaboration",
    "graduate_study",
    "other",
)

# Field names accepted by `from_backend_profile`. Add aliases here when the
# main backend profile contract is confirmed.
_BACKEND_ALIASES: dict[str, tuple[str, ...]] = {
    "academic_year": ("academic_year", "year", "study_year"),
    "course_or_department": (
        "course_or_department",
        "department",
        "course",
        "field_of_study",
    ),
    "technical_skills": ("technical_skills", "skills"),
    "previous_projects": ("previous_projects", "projects"),
    "research_interests": ("research_interests", "interests"),
    "previous_research_experience": (
        "previous_research_experience",
        "research_experience",
        "experience",
    ),
    "target_goal": ("target_goal", "goal"),
    "target_goal_details": ("target_goal_details", "goal_details"),
    "available_time": ("available_time", "time_available", "availability"),
}


class StudentProfile(BaseModel):
    """Canonical student profile used by the roadmap feature."""

    academic_year: str | None = None
    course_or_department: str | None = None
    technical_skills: list[str] = Field(default_factory=list)
    previous_projects: list[str] = Field(default_factory=list)
    research_interests: list[str] = Field(default_factory=list)
    previous_research_experience: str | None = None
    target_goal: GoalType | None = None
    target_goal_details: str | None = None
    available_time: str | None = None


def normalize_request(request: RoadmapRequest) -> StudentProfile:
    """Convert a normalized API request into the canonical profile."""
    return StudentProfile(**request.model_dump())


def merge_profiles(base: StudentProfile, update: StudentProfile) -> StudentProfile:
    """Merge two profiles. Non-empty values in `update` take precedence.

    List fields are joined and de-duplicated without changing order or case.
    """

    def pick(primary: str | None, secondary: str | None) -> str | None:
        if secondary:
            return secondary
        return primary

    def merge_list(primary: list[str], secondary: list[str]) -> list[str]:
        result = list(primary)
        seen = {item.casefold() for item in result}
        for item in secondary:
            key = item.casefold()
            if key not in seen:
                seen.add(key)
                result.append(item)
        return result

    return StudentProfile(
        academic_year=pick(base.academic_year, update.academic_year),
        course_or_department=pick(
            base.course_or_department, update.course_or_department
        ),
        technical_skills=merge_list(
            base.technical_skills, update.technical_skills
        ),
        previous_projects=merge_list(
            base.previous_projects, update.previous_projects
        ),
        research_interests=merge_list(
            base.research_interests, update.research_interests
        ),
        previous_research_experience=pick(
            base.previous_research_experience,
            update.previous_research_experience,
        ),
        target_goal=pick(base.target_goal, update.target_goal),
        target_goal_details=pick(
            base.target_goal_details, update.target_goal_details
        ),
        available_time=pick(base.available_time, update.available_time),
    )


def _pick(mapping: Mapping[str, Any], aliases: tuple[str, ...]) -> Any:
    for key in aliases:
        if key in mapping and mapping[key] is not None:
            return mapping[key]
    return None


def _clean_text(value: Any) -> str | None:
    if not isinstance(value, str):
        return None
    cleaned = value.strip()
    return cleaned or None


def _clean_list(value: Any) -> list[str]:
    if not isinstance(value, (list, tuple)):
        return []
    seen: set[str] = set()
    result: list[str] = []
    for item in value:
        if not isinstance(item, str):
            continue
        cleaned = item.strip()
        if not cleaned:
            continue
        key = cleaned.casefold()
        if key in seen:
            continue
        seen.add(key)
        result.append(cleaned)
    return result


def from_backend_profile(data: Mapping[str, Any]) -> StudentProfile:
    """Adapter for a future backend profile payload.

    Accepts common field aliases, ignores unknown fields and drops invalid
    values. It does not fetch or store anything by itself.
    """
    raw_goal = _clean_text(_pick(data, _BACKEND_ALIASES["target_goal"]))
    target_goal: GoalType | None = (
        raw_goal if raw_goal in GOAL_TYPES else None  # type: ignore[assignment]
    )
    return StudentProfile(
        academic_year=_clean_text(
            _pick(data, _BACKEND_ALIASES["academic_year"])
        ),
        course_or_department=_clean_text(
            _pick(data, _BACKEND_ALIASES["course_or_department"])
        ),
        technical_skills=_clean_list(
            _pick(data, _BACKEND_ALIASES["technical_skills"])
        ),
        previous_projects=_clean_list(
            _pick(data, _BACKEND_ALIASES["previous_projects"])
        ),
        research_interests=_clean_list(
            _pick(data, _BACKEND_ALIASES["research_interests"])
        ),
        previous_research_experience=_clean_text(
            _pick(data, _BACKEND_ALIASES["previous_research_experience"])
        ),
        target_goal=target_goal,
        target_goal_details=_clean_text(
            _pick(data, _BACKEND_ALIASES["target_goal_details"])
        ),
        available_time=_clean_text(
            _pick(data, _BACKEND_ALIASES["available_time"])
        ),
    )


_MAIN_FIELDS: tuple[tuple[str, str], ...] = (
    ("academic_year", "academic_year"),
    ("course_or_department", "course_or_department"),
    ("technical_skills", "technical_skills"),
    ("previous_projects", "previous_projects"),
    ("research_interests", "research_interests"),
    ("previous_research_experience", "previous_research_experience"),
    ("target_goal", "target_goal"),
    ("available_time", "available_time"),
)


def missing_information(profile: StudentProfile) -> list[str]:
    """Return profile field names that were not provided."""
    gaps: list[str] = []
    for label, field_name in _MAIN_FIELDS:
        value = getattr(profile, field_name)
        if not value:
            gaps.append(label)
    if (
        profile.target_goal == "other"
        and not profile.target_goal_details
        and "target_goal_details" not in gaps
    ):
        gaps.append("target_goal_details")
    return gaps
