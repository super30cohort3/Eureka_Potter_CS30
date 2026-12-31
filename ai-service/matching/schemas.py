"""Request and response schemas for smart matching."""

from __future__ import annotations

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

GoalType = Literal[
    "publish_paper",
    "research_internship",
    "professor_collaboration",
    "graduate_study",
    "other",
]

MAX_PROFESSORS = 500
MAX_SKILL_ITEMS = 50
MAX_SKILL_LENGTH = 100
MAX_PROJECT_ITEMS = 30
MAX_PROJECT_LENGTH = 1000
MAX_INTEREST_ITEMS = 30
MAX_INTEREST_LENGTH = 200
MAX_RESEARCH_AREA_ITEMS = 50
MAX_RESEARCH_AREA_LENGTH = 300
MAX_CONTEXT_ITEMS = 50
MAX_CONTEXT_ITEM_LENGTH = 1000


def _clean_optional_text(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    return cleaned or None


def _clean_list(
    values: list[str], *, max_item_length: int, label: str
) -> list[str]:
    seen: set[str] = set()
    result: list[str] = []
    for item in values:
        cleaned = item.strip()
        if not cleaned:
            continue
        if len(cleaned) > max_item_length:
            raise ValueError(
                f"Each item in {label} must be at most {max_item_length} characters."
            )
        key = cleaned.casefold()
        if key in seen:
            continue
        seen.add(key)
        result.append(cleaned)
    return result


class MatchProfile(BaseModel):
    """The nine finalized user profile fields. All fields are optional.

    An empty profile is accepted. Matching then scores only on what is
    available and gives honest low scores.
    """

    academic_year: str | None = Field(default=None, max_length=100)
    course_or_department: str | None = Field(default=None, max_length=200)
    technical_skills: list[str] = Field(
        default_factory=list, max_length=MAX_SKILL_ITEMS
    )
    previous_projects: list[str] = Field(
        default_factory=list, max_length=MAX_PROJECT_ITEMS
    )
    research_interests: list[str] = Field(
        default_factory=list, max_length=MAX_INTEREST_ITEMS
    )
    previous_research_experience: str | None = Field(default=None, max_length=3000)
    target_goal: GoalType | None = None
    target_goal_details: str | None = Field(default=None, max_length=1000)
    available_time: str | None = Field(default=None, max_length=300)

    @field_validator("technical_skills", "previous_projects", "research_interests", mode="before")
    @classmethod
    def _null_list_to_empty(cls, value):
        return [] if value is None else value

    @field_validator(
        "academic_year",
        "course_or_department",
        "previous_research_experience",
        "target_goal_details",
        "available_time",
    )
    @classmethod
    def _strip_text(cls, value: str | None) -> str | None:
        return _clean_optional_text(value)

    @field_validator("technical_skills")
    @classmethod
    def _clean_skills(cls, value: list[str]) -> list[str]:
        return _clean_list(
            value, max_item_length=MAX_SKILL_LENGTH, label="technical_skills"
        )

    @field_validator("previous_projects")
    @classmethod
    def _clean_projects(cls, value: list[str]) -> list[str]:
        return _clean_list(
            value, max_item_length=MAX_PROJECT_LENGTH, label="previous_projects"
        )

    @field_validator("research_interests")
    @classmethod
    def _clean_interests(cls, value: list[str]) -> list[str]:
        return _clean_list(
            value, max_item_length=MAX_INTEREST_LENGTH, label="research_interests"
        )


class ProfessorInput(BaseModel):
    """Professor data sent by Express. Unknown extra fields are ignored."""

    model_config = ConfigDict(extra="ignore")

    id: str = Field(..., max_length=200)
    full_name: str | None = Field(default=None, max_length=300)
    designation: str | None = Field(default=None, max_length=300)
    institution: str | None = Field(default=None, max_length=300)
    institution_short: str | None = Field(default=None, max_length=100)
    department_raw: str | None = Field(default=None, max_length=300)
    tracks: list[str] = Field(default_factory=list, max_length=20)
    research_areas: list[str] = Field(
        default_factory=list, max_length=MAX_RESEARCH_AREA_ITEMS
    )
    research_domains: list[str] = Field(
        default_factory=list, max_length=MAX_CONTEXT_ITEMS
    )
    projects: list[str] = Field(default_factory=list, max_length=MAX_CONTEXT_ITEMS)
    lab_name: str | None = Field(default=None, max_length=300)
    email: str | None = Field(default=None, max_length=320)
    profile_url: str | None = Field(default=None, max_length=2000)
    scholar_or_dblp_url: str | None = Field(default=None, max_length=2000)
    accepting_students: bool | None = None

    @field_validator("tracks", "research_areas", mode="before")
    @classmethod
    def _null_list_to_empty(cls, value):
        return [] if value is None else value

    @field_validator("research_domains", "projects", mode="before")
    @classmethod
    def _flatten_context_list(cls, value):
        """Accept plain strings and JSONB project objects; drop anything else."""
        if not isinstance(value, list):
            return []
        items: list[str] = []
        for item in value:
            if isinstance(item, str):
                items.append(item)
            elif isinstance(item, dict):
                text = item.get("title") or item.get("name") or item.get("description")
                if isinstance(text, str):
                    items.append(text)
        return items

    @field_validator(
        "full_name",
        "designation",
        "institution",
        "institution_short",
        "department_raw",
        "lab_name",
        "email",
        "profile_url",
        "scholar_or_dblp_url",
    )
    @classmethod
    def _strip_text(cls, value: str | None) -> str | None:
        return _clean_optional_text(value)

    @field_validator("id")
    @classmethod
    def _strip_id(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Professor id must not be blank.")
        return cleaned

    @field_validator("tracks")
    @classmethod
    def _clean_tracks(cls, value: list[str]) -> list[str]:
        return _clean_list(value, max_item_length=100, label="tracks")

    @field_validator("research_areas")
    @classmethod
    def _clean_research_areas(cls, value: list[str]) -> list[str]:
        return _clean_list(
            value,
            max_item_length=MAX_RESEARCH_AREA_LENGTH,
            label="research_areas",
        )

    @field_validator("research_domains", "projects")
    @classmethod
    def _clean_context_items(cls, value: list[str]) -> list[str]:
        return _clean_list(
            value,
            max_item_length=MAX_CONTEXT_ITEM_LENGTH,
            label="context items",
        )


class MatchRequest(BaseModel):
    profile: MatchProfile
    professors: Annotated[list[ProfessorInput], Field(max_length=MAX_PROFESSORS)]

    @model_validator(mode="after")
    def _reject_duplicate_professor_ids(self) -> "MatchRequest":
        seen: set[str] = set()
        for professor in self.professors:
            if professor.id in seen:
                raise ValueError(
                    f"Duplicate professor id in request: {professor.id}"
                )
            seen.add(professor.id)
        return self


class MatchResult(BaseModel):
    professor_id: str
    score: int = Field(..., ge=0, le=100)
    match_strength: Literal["high", "moderate", "low"]
    reason: str = Field(..., min_length=1, max_length=400)


MatchResponse = list[MatchResult]
