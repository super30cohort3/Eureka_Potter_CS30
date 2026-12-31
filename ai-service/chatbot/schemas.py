"""Request and response schemas for the research assistant chatbot."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field, field_validator

MAX_PROFESSOR_CONTEXTS = 8
MAX_CONTEXT_LIST_ITEMS = 10
MAX_CONTEXT_ITEM_LENGTH = 300
MAX_OPENING_SUMMARY_LENGTH = 1000


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    text: str = Field(..., min_length=1, max_length=4000)

    @field_validator("text")
    @classmethod
    def text_must_have_content(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Message text must not be blank.")
        return cleaned


def _clean_list(values: list[str]) -> list[str]:
    cleaned: list[str] = []
    for item in values:
        text = item.strip()[:MAX_CONTEXT_ITEM_LENGTH]
        if text:
            cleaned.append(text)
    return cleaned


class ProfessorContext(BaseModel):
    """Bounded professor record retrieved by Express from the professor database.

    Unknown fields (for example email) are ignored, so the model never sees them.
    """

    name: str = Field(..., min_length=1, max_length=300)
    institution: str | None = Field(default=None, max_length=300)
    department: str | None = Field(default=None, max_length=300)
    country: str | None = Field(default=None, max_length=100)
    research_areas: list[str] = Field(
        default_factory=list, max_length=MAX_CONTEXT_LIST_ITEMS
    )
    research_domains: list[str] = Field(
        default_factory=list, max_length=MAX_CONTEXT_LIST_ITEMS
    )
    tracks: list[str] = Field(default_factory=list, max_length=MAX_CONTEXT_LIST_ITEMS)
    lab_name: str | None = Field(default=None, max_length=300)
    projects: list[str] = Field(
        default_factory=list, max_length=MAX_CONTEXT_LIST_ITEMS
    )
    opening_summary: str | None = Field(
        default=None, max_length=MAX_OPENING_SUMMARY_LENGTH
    )
    profile_url: str | None = Field(default=None, max_length=500)
    accepting_students: bool | None = None

    @field_validator(
        "research_areas", "research_domains", "tracks", "projects", mode="before"
    )
    @classmethod
    def _null_list_to_empty(cls, value):
        return [] if value is None else value

    @field_validator("research_areas", "research_domains", "tracks", "projects")
    @classmethod
    def _clean_items(cls, value: list[str]) -> list[str]:
        return _clean_list(value)

    @field_validator("name")
    @classmethod
    def _clean_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Professor name must not be blank.")
        return cleaned

    @field_validator(
        "institution",
        "department",
        "country",
        "lab_name",
        "opening_summary",
        "profile_url",
    )
    @classmethod
    def _strip_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=4000)
    history: list[ChatMessage] = Field(default_factory=list, max_length=50)
    professors: list[ProfessorContext] = Field(
        default_factory=list, max_length=MAX_PROFESSOR_CONTEXTS
    )

    @field_validator("message")
    @classmethod
    def message_must_have_content(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Message must not be blank.")
        return cleaned


class ChatResponse(BaseModel):
    reply: str
    model: str
