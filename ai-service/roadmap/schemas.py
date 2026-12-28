"""Request and response schemas for the AI research roadmap."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator

GoalType = Literal[
    "publish_paper",
    "research_internship",
    "professor_collaboration",
    "graduate_study",
    "other",
]
AssessmentLevel = Literal["beginner", "intermediate", "advanced", "unknown"]
TopicDifficulty = Literal["beginner", "intermediate", "advanced"]
Priority = Literal["high", "medium", "low"]
ResourceReferenceType = Literal["established_resource", "search_suggestion"]

MAX_SKILL_ITEMS = 50
MAX_SKILL_LENGTH = 100
MAX_PROJECT_ITEMS = 30
MAX_PROJECT_LENGTH = 1000
MAX_INTEREST_ITEMS = 30
MAX_INTEREST_LENGTH = 200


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


class RoadmapRequest(BaseModel):
    """Student information for a roadmap. All fields are optional.

    At least one field must contain useful information.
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

    @model_validator(mode="after")
    def _require_useful_information(self) -> "RoadmapRequest":
        has_information = bool(
            self.academic_year
            or self.course_or_department
            or self.technical_skills
            or self.previous_projects
            or self.research_interests
            or self.previous_research_experience
            or self.target_goal
            or self.target_goal_details
            or self.available_time
        )
        if not has_information:
            raise ValueError(
                "Provide at least one profile field with useful information: "
                "academic_year, course_or_department, technical_skills, "
                "previous_projects, research_interests, "
                "previous_research_experience, target_goal, "
                "target_goal_details or available_time."
            )
        return self


class CurrentAssessment(BaseModel):
    level: AssessmentLevel
    experience_summary: str = Field(..., min_length=1, max_length=1500)
    strengths: list[str] = Field(..., max_length=20)


class SkillGap(BaseModel):
    skill: str = Field(..., min_length=1, max_length=200)
    why_it_matters: str = Field(..., min_length=1, max_length=800)
    priority: Priority
    how_to_close: str = Field(..., min_length=1, max_length=800)


class SuggestedDomain(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    fit_reason: str = Field(..., min_length=1, max_length=800)
    example_focus: str = Field(..., min_length=1, max_length=500)


class RecommendedTopic(BaseModel):
    title: str = Field(..., min_length=1, max_length=250)
    domain: str = Field(..., min_length=1, max_length=200)
    description: str = Field(..., min_length=1, max_length=1200)
    research_question: str = Field(..., min_length=1, max_length=800)
    difficulty: TopicDifficulty
    key_concepts: list[str] = Field(..., min_length=1, max_length=15)


class LearningResourceDraft(BaseModel):
    """Resource entry from the AI. It has no URL field on purpose."""

    title: str = Field(..., min_length=1, max_length=250)
    reference_type: ResourceReferenceType
    description: str = Field(..., min_length=1, max_length=1200)
    why_useful: str = Field(..., min_length=1, max_length=800)
    how_to_find: str = Field(..., min_length=1, max_length=800)


class LearningResource(BaseModel):
    title: str = Field(..., min_length=1, max_length=250)
    reference_type: ResourceReferenceType
    description: str = Field(..., min_length=1, max_length=1200)
    why_useful: str = Field(..., min_length=1, max_length=800)
    how_to_find: str = Field(..., min_length=1, max_length=800)
    verification: Literal["unverified"] = "unverified"


class PracticalProject(BaseModel):
    title: str = Field(..., min_length=1, max_length=250)
    description: str = Field(..., min_length=1, max_length=1200)
    skills_practiced: list[str] = Field(..., min_length=1, max_length=15)
    expected_outcome: str = Field(..., min_length=1, max_length=800)


class RoadmapPhase(BaseModel):
    title: str = Field(..., min_length=1, max_length=250)
    duration: str = Field(..., min_length=1, max_length=200)
    weekly_workload: str = Field(..., min_length=1, max_length=200)
    focus: str = Field(..., min_length=1, max_length=800)
    milestones: list[str] = Field(..., min_length=1, max_length=15)


class GoalRecommendations(BaseModel):
    target_goal: GoalType
    summary: str = Field(..., min_length=1, max_length=1200)
    recommended_steps: list[str] = Field(..., min_length=1, max_length=15)


class RoadmapDraft(BaseModel):
    """Output shape the AI must return. The service adds notes and metadata."""

    profile_summary: str = Field(..., min_length=1, max_length=2000)
    current_assessment: CurrentAssessment
    skill_gaps: list[SkillGap] = Field(..., min_length=1, max_length=20)
    suggested_domains: list[SuggestedDomain] = Field(..., min_length=1, max_length=10)
    recommended_topics: list[RecommendedTopic] = Field(
        ..., min_length=1, max_length=15
    )
    learning_resources: list[LearningResourceDraft] = Field(
        ..., min_length=1, max_length=20
    )
    practical_projects: list[PracticalProject] = Field(
        ..., min_length=1, max_length=10
    )
    roadmap: list[RoadmapPhase] = Field(..., min_length=1, max_length=12)
    goal_recommendations: GoalRecommendations


# Gemini structured-output schema.
#
# Do not pass RoadmapDraft directly as response_schema. Pydantic emits many
# min/max length and min/max item constraints plus enum values. Gemini rejects
# that as "The specified schema produces a constraint that has too many states
# for serving". This schema keeps the same object structure with plain types
# only, and lists allowed values in descriptions. RoadmapDraft still validates
# the reply after it arrives.
GEMINI_ROADMAP_SCHEMA: dict = {
    "type": "object",
    "properties": {
        "profile_summary": {"type": "string"},
        "current_assessment": {
            "type": "object",
            "properties": {
                "level": {
                    "type": "string",
                    "description": (
                        "One of: beginner, intermediate, advanced, unknown"
                    ),
                },
                "experience_summary": {"type": "string"},
                "strengths": {
                    "type": "array",
                    "items": {"type": "string"},
                },
            },
            "required": ["level", "experience_summary", "strengths"],
        },
        "skill_gaps": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "skill": {"type": "string"},
                    "why_it_matters": {"type": "string"},
                    "priority": {
                        "type": "string",
                        "description": "One of: high, medium, low",
                    },
                    "how_to_close": {"type": "string"},
                },
                "required": [
                    "skill",
                    "why_it_matters",
                    "priority",
                    "how_to_close",
                ],
            },
        },
        "suggested_domains": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "name": {"type": "string"},
                    "fit_reason": {"type": "string"},
                    "example_focus": {"type": "string"},
                },
                "required": ["name", "fit_reason", "example_focus"],
            },
        },
        "recommended_topics": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "title": {"type": "string"},
                    "domain": {"type": "string"},
                    "description": {"type": "string"},
                    "research_question": {"type": "string"},
                    "difficulty": {
                        "type": "string",
                        "description": (
                            "One of: beginner, intermediate, advanced"
                        ),
                    },
                    "key_concepts": {
                        "type": "array",
                        "items": {"type": "string"},
                    },
                },
                "required": [
                    "title",
                    "domain",
                    "description",
                    "research_question",
                    "difficulty",
                    "key_concepts",
                ],
            },
        },
        "learning_resources": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "title": {"type": "string"},
                    "reference_type": {
                        "type": "string",
                        "description": (
                            "One of: established_resource, search_suggestion"
                        ),
                    },
                    "description": {"type": "string"},
                    "why_useful": {"type": "string"},
                    "how_to_find": {"type": "string"},
                },
                "required": [
                    "title",
                    "reference_type",
                    "description",
                    "why_useful",
                    "how_to_find",
                ],
            },
        },
        "practical_projects": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "title": {"type": "string"},
                    "description": {"type": "string"},
                    "skills_practiced": {
                        "type": "array",
                        "items": {"type": "string"},
                    },
                    "expected_outcome": {"type": "string"},
                },
                "required": [
                    "title",
                    "description",
                    "skills_practiced",
                    "expected_outcome",
                ],
            },
        },
        "roadmap": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "title": {"type": "string"},
                    "duration": {"type": "string"},
                    "weekly_workload": {"type": "string"},
                    "focus": {"type": "string"},
                    "milestones": {
                        "type": "array",
                        "items": {"type": "string"},
                    },
                },
                "required": [
                    "title",
                    "duration",
                    "weekly_workload",
                    "focus",
                    "milestones",
                ],
            },
        },
        "goal_recommendations": {
            "type": "object",
            "properties": {
                "target_goal": {
                    "type": "string",
                    "description": (
                        "One of: publish_paper, research_internship, "
                        "professor_collaboration, graduate_study, other"
                    ),
                },
                "summary": {"type": "string"},
                "recommended_steps": {
                    "type": "array",
                    "items": {"type": "string"},
                },
            },
            "required": ["target_goal", "summary", "recommended_steps"],
        },
    },
    "required": [
        "profile_summary",
        "current_assessment",
        "skill_gaps",
        "suggested_domains",
        "recommended_topics",
        "learning_resources",
        "practical_projects",
        "roadmap",
        "goal_recommendations",
    ],
}


class RoadmapResponse(BaseModel):
    profile_summary: str
    information_gaps: list[str]
    current_assessment: CurrentAssessment
    skill_gaps: list[SkillGap]
    suggested_domains: list[SuggestedDomain]
    recommended_topics: list[RecommendedTopic]
    learning_resources: list[LearningResource]
    practical_projects: list[PracticalProject]
    roadmap: list[RoadmapPhase]
    goal_recommendations: GoalRecommendations
    advisory_note: str
    model: str
