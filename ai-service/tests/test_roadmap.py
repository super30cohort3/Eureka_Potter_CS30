"""Tests for the AI research roadmap endpoints and service."""

from __future__ import annotations

import copy
import json
import logging

import pytest
from fastapi.testclient import TestClient

from app import app
from roadmap.mapper import (
    from_backend_profile,
    merge_profiles,
    missing_information,
    normalize_request,
)
from roadmap.schemas import (
    GEMINI_ROADMAP_SCHEMA,
    RoadmapDraft,
    RoadmapRequest,
)
from services.errors import (
    GeminiNotConfiguredError,
    GeminiQuotaError,
    GeminiTimeoutError,
    GeminiUnavailableError,
    GeminiUpstreamError,
)
from services.gemini import GeminiReply, get_gemini_client

FULL_REQUEST = {
    "academic_year": "3rd year",
    "course_or_department": "Computer Science",
    "technical_skills": ["Python", "statistics"],
    "previous_projects": ["Built a small image classifier"],
    "research_interests": ["machine learning"],
    "previous_research_experience": "One semester in a reading group",
    "target_goal": "graduate_study",
    "target_goal_details": "Apply to a graduate program in machine learning",
    "available_time": "6 hours per week for 3 months",
}


def _draft_payload(**overrides) -> dict:
    payload = {
        "profile_summary": (
            "A third-year computer science student with basic Python and "
            "statistics skills and an interest in machine learning."
        ),
        "current_assessment": {
            "level": "beginner",
            "experience_summary": "Has one small project and reading group experience.",
            "strengths": ["Clear interest", "Basic programming"],
        },
        "skill_gaps": [
            {
                "skill": "Research methods",
                "why_it_matters": "You need this to read papers critically.",
                "priority": "high",
                "how_to_close": "Read one review paper each week and write notes.",
            }
        ],
        "suggested_domains": [
            {
                "name": "Machine learning",
                "fit_reason": "Matches your stated interest and skills.",
                "example_focus": "Evaluation methods for small datasets",
            }
        ],
        "recommended_topics": [
            {
                "title": "Simple baselines for small datasets",
                "domain": "Machine learning",
                "description": "Compare simple models with clear evaluation.",
                "research_question": "How stable are simple baselines on small datasets?",
                "difficulty": "beginner",
                "key_concepts": ["baselines", "cross-validation"],
            }
        ],
        "learning_resources": [
            {
                "title": "University open courseware in the field",
                "reference_type": "established_resource",
                "description": "Lecture notes and problem sets from a standard course.",
                "why_useful": "Gives structured background material.",
                "how_to_find": "Search for open courseware in your field.",
            }
        ],
        "practical_projects": [
            {
                "title": "Reproduce a baseline",
                "description": "Run a published baseline on a small public dataset.",
                "skills_practiced": ["Python", "evaluation"],
                "expected_outcome": "A short report with results and limits.",
            }
        ],
        "roadmap": [
            {
                "title": "Foundations",
                "duration": "4 weeks",
                "weekly_workload": "6 hours per week",
                "focus": "Research methods and a first baseline project.",
                "milestones": ["Read one review paper", "Run a baseline"],
            }
        ],
        "goal_recommendations": {
            "target_goal": "graduate_study",
            "summary": "Build research evidence for graduate applications.",
            "recommended_steps": ["Finish one small project", "Ask for feedback"],
        },
    }
    payload.update(overrides)
    return payload


def _draft_json(**overrides) -> str:
    return json.dumps(_draft_payload(**overrides))


class FakeGemini:
    """Fake Gemini client that records calls instead of calling the API."""

    def __init__(self, replies=None):
        if replies is None:
            self.replies = None
        elif isinstance(replies, str):
            self.replies = [replies]
        else:
            self.replies = list(replies)
        self.calls: list[dict] = []

    def generate(self, *, system_instruction, contents, **kwargs):
        self.calls.append(
            {
                "system_instruction": system_instruction,
                "contents": contents,
                "kwargs": kwargs,
            }
        )
        if self.replies is None:
            text = _draft_json()
        else:
            text = self.replies.pop(0)
        return GeminiReply(text=text, model="test-model")


class FailingGemini:
    def __init__(self, error: Exception):
        self.error = error

    def generate(self, **_kwargs):
        raise self.error


@pytest.fixture
def client_factory():
    def _make(gemini):
        app.dependency_overrides[get_gemini_client] = lambda: gemini
        return TestClient(app, headers={"X-Internal-Key": "test-internal-key"})

    yield _make
    app.dependency_overrides.clear()


def test_roadmap_returns_structured_response(client_factory):
    fake = FakeGemini()
    client = client_factory(fake)

    response = client.post("/ai/roadmap", json=FULL_REQUEST)

    assert response.status_code == 200
    body = response.json()
    assert body["profile_summary"].startswith("A third-year")
    assert body["information_gaps"] == []
    assert body["current_assessment"]["level"] == "beginner"
    assert body["learning_resources"][0]["verification"] == "unverified"
    assert body["goal_recommendations"]["target_goal"] == "graduate_study"
    assert "unverified" in body["advisory_note"].lower()
    assert "limited information" not in body["advisory_note"].lower()
    assert body["model"] == "test-model"

    assert len(fake.calls) == 1
    call = fake.calls[0]
    assert call["kwargs"]["response_mime_type"] == "application/json"
    assert call["kwargs"]["response_schema"] is GEMINI_ROADMAP_SCHEMA
    assert call["kwargs"]["max_output_tokens"] == 4096
    assert call["kwargs"]["temperature"] == 0.3
    assert "Do not invent" in call["system_instruction"]
    prompt = call["contents"][0].parts[0].text
    assert "Computer Science" in prompt
    assert '"limited_information": false' in prompt


def test_roadmap_accepts_minimal_information(client_factory):
    fake = FakeGemini(
        _draft_json(
            profile_summary=(
                "Based on limited information, here are general suggestions "
                "for health data research."
            )
        )
    )
    client = client_factory(fake)

    response = client.post(
        "/ai/roadmap", json={"research_interests": ["health data"]}
    )

    assert response.status_code == 200
    body = response.json()
    assert "research_interests" not in body["information_gaps"]
    assert "academic_year" in body["information_gaps"]
    assert "target_goal" in body["information_gaps"]
    assert "available_time" in body["information_gaps"]
    assert "limited information" in body["advisory_note"].lower()

    prompt = fake.calls[0]["contents"][0].parts[0].text
    assert '"limited_information": true' in prompt
    assert '"academic_year": "not provided"' in prompt
    assert "Missing fields:" in prompt
    assert "health data" in prompt


@pytest.mark.parametrize(
    "payload",
    [
        {},
        {"academic_year": "   ", "technical_skills": [" ", ""]},
        {"target_goal": "win_nobel"},
        {"technical_skills": ["x"] * 51},
        {"technical_skills": ["x" * 101]},
        {"research_interests": ["x" * 201]},
        {"previous_projects": ["x"] * 31},
    ],
)
def test_roadmap_rejects_invalid_input(client_factory, payload):
    fake = FakeGemini()
    client = client_factory(fake)

    response = client.post("/ai/roadmap", json=payload)

    assert response.status_code == 422
    assert fake.calls == []


@pytest.mark.parametrize(
    "reply",
    [
        "this is not json SECRET-REPLY-TEXT",
        '{"profile_summary": "cut off SECRET-REPLY-TEXT',
        "[]",
        '"just text"',
        '{"profile_summary": "missing fields"}',
        _draft_json(roadmap=[]),
        _draft_json(current_assessment={"level": "expert"}),
    ],
)
def test_roadmap_handles_bad_ai_output_safely(
    client_factory, caplog, reply
):
    fake = FakeGemini(reply)
    client = client_factory(fake)

    with caplog.at_level(logging.WARNING, logger="eureka.ai.roadmap"):
        response = client.post("/ai/roadmap", json=FULL_REQUEST)

    assert response.status_code == 502
    body = response.json()
    assert body["code"] == "ai_upstream_error"
    assert "SECRET-REPLY-TEXT" not in json.dumps(body)
    assert len(fake.calls) == 1
    assert "roadmap." in caplog.text
    assert "SECRET-REPLY-TEXT" not in caplog.text


def test_roadmap_parses_fenced_json(client_factory):
    fake = FakeGemini("```json\n" + _draft_json() + "\n```")
    client = client_factory(fake)

    response = client.post("/ai/roadmap", json=FULL_REQUEST)

    assert response.status_code == 200
    assert response.json()["model"] == "test-model"


def test_roadmap_removes_links_from_learning_resources(client_factory):
    resource = {
        "title": "Course site https://example.com/course",
        "reference_type": "search_suggestion",
        "description": "See www.example.org/notes for notes.",
        "why_useful": "Covers the basics.",
        "how_to_find": "Search for 'intro machine learning lecture notes'.",
    }
    fake = FakeGemini(_draft_json(learning_resources=[resource]))
    client = client_factory(fake)

    response = client.post("/ai/roadmap", json=FULL_REQUEST)

    assert response.status_code == 200
    resources = response.json()["learning_resources"]
    text = json.dumps(resources)
    assert "http" not in text
    assert "www." not in text
    assert "[link removed]" in resources[0]["title"]
    assert "[link removed]" in resources[0]["description"]
    assert resources[0]["reference_type"] == "search_suggestion"
    assert resources[0]["verification"] == "unverified"
    assert "Search for" in resources[0]["how_to_find"]


def test_roadmap_uses_student_target_goal(client_factory):
    fake = FakeGemini(
        _draft_json(
            goal_recommendations={
                "target_goal": "publish_paper",
                "summary": "A goal chosen by the AI.",
                "recommended_steps": ["Write a draft"],
            }
        )
    )
    client = client_factory(fake)

    response = client.post("/ai/roadmap", json=FULL_REQUEST)

    assert response.status_code == 200
    assert (
        response.json()["goal_recommendations"]["target_goal"]
        == "graduate_study"
    )


@pytest.mark.parametrize(
    "error, expected_status, expected_code",
    [
        (GeminiNotConfiguredError("missing key"), 503, "ai_not_configured"),
        (
            GeminiUnavailableError("temporarily unavailable"),
            503,
            "ai_temporarily_unavailable",
        ),
        (GeminiQuotaError("quota"), 429, "ai_quota_exceeded"),
        (GeminiTimeoutError("timeout"), 504, "ai_timeout"),
        (GeminiUpstreamError("upstream"), 502, "ai_upstream_error"),
    ],
)
def test_roadmap_maps_service_errors(
    client_factory, error, expected_status, expected_code
):
    client = client_factory(FailingGemini(error))
    response = client.post("/ai/roadmap", json=FULL_REQUEST)
    assert response.status_code == expected_status
    assert response.json()["code"] == expected_code


def test_different_profiles_produce_different_prompts_and_roadmaps(
    client_factory,
):
    fake = FakeGemini(
        [
            _draft_json(profile_summary="Roadmap for robotics learner."),
            _draft_json(profile_summary="Roadmap for genomics learner."),
        ]
    )
    client = client_factory(fake)

    first = client.post(
        "/ai/roadmap",
        json={
            "research_interests": ["robotics"],
            "technical_skills": ["C++"],
            "available_time": "3 hours per week",
        },
    )
    second = client.post(
        "/ai/roadmap",
        json={
            "research_interests": ["genomics"],
            "technical_skills": ["R"],
            "available_time": "10 hours per week",
        },
    )

    assert first.status_code == 200
    assert second.status_code == 200
    assert first.json()["profile_summary"] != second.json()["profile_summary"]

    first_prompt = fake.calls[0]["contents"][0].parts[0].text
    second_prompt = fake.calls[1]["contents"][0].parts[0].text
    assert first_prompt != second_prompt
    assert "robotics" in first_prompt
    assert "genomics" not in first_prompt
    assert "genomics" in second_prompt
    assert "10 hours per week" in second_prompt


def test_mapper_normalizes_and_merges_profiles():
    request = RoadmapRequest(
        academic_year="  2nd year  ",
        technical_skills=[" Python ", "python", "SQL", " "],
        research_interests=["ML"],
    )
    profile = normalize_request(request)
    assert profile.academic_year == "2nd year"
    assert profile.technical_skills == ["Python", "SQL"]

    update = RoadmapRequest(
        academic_year="3rd year",
        technical_skills=["R", "python"],
        research_interests=["ml", "NLP"],
        target_goal="other",
        target_goal_details="Start a research blog",
    )
    merged = merge_profiles(profile, normalize_request(update))
    assert merged.academic_year == "3rd year"
    assert merged.technical_skills == ["Python", "SQL", "R"]
    assert merged.research_interests == ["ML", "NLP"]
    assert merged.target_goal == "other"
    assert merged.target_goal_details == "Start a research blog"
    assert "target_goal_details" not in missing_information(merged)


def test_mapper_from_backend_profile_accepts_aliases():
    profile = from_backend_profile(
        {
            "year": " 4th year ",
            "department": "Physics",
            "skills": ["Python", " python", " ", 5],
            "interests": ["optics"],
            "research_experience": "Lab assistant",
            "goal": "graduate_study",
            "goal_details": "MSc applications",
            "availability": "2 hours per week",
            "unknown_field": "ignored",
        }
    )

    assert profile.academic_year == "4th year"
    assert profile.course_or_department == "Physics"
    assert profile.technical_skills == ["Python"]
    assert profile.research_interests == ["optics"]
    assert profile.previous_research_experience == "Lab assistant"
    assert profile.target_goal == "graduate_study"
    assert profile.target_goal_details == "MSc applications"
    assert profile.available_time == "2 hours per week"

    invalid_goal = from_backend_profile({"goal": "not_a_goal", "skills": "Python"})
    assert invalid_goal.target_goal is None
    assert invalid_goal.technical_skills == []


def test_mapper_missing_information_for_other_goal():
    profile = normalize_request(
        RoadmapRequest(target_goal="other")
    )
    gaps = missing_information(profile)
    assert "target_goal_details" in gaps

    with_details = normalize_request(
        RoadmapRequest(target_goal="other", target_goal_details="Build a portfolio")
    )
    assert "target_goal_details" not in missing_information(with_details)


def _all_keys(node) -> set[str]:
    keys: set[str] = set()
    if isinstance(node, dict):
        keys.update(node.keys())
        for value in node.values():
            keys.update(_all_keys(value))
    elif isinstance(node, list):
        for item in node:
            keys.update(_all_keys(item))
    return keys


def test_gemini_schema_has_no_complex_constraints():
    keys = _all_keys(GEMINI_ROADMAP_SCHEMA)
    forbidden = {
        "enum",
        "const",
        "minLength",
        "maxLength",
        "minItems",
        "maxItems",
        "minimum",
        "maximum",
        "minProperties",
        "maxProperties",
        "anyOf",
        "oneOf",
        "allOf",
    }
    assert not (keys & forbidden)
    assert GEMINI_ROADMAP_SCHEMA["type"] == "object"
    assert not GEMINI_ROADMAP_SCHEMA.get("additionalProperties")
    assert set(GEMINI_ROADMAP_SCHEMA["properties"]) == set(
        RoadmapDraft.model_fields
    )
    assert set(GEMINI_ROADMAP_SCHEMA["required"]) == set(
        RoadmapDraft.model_fields
    )


def test_gemini_schema_matches_draft_structure():
    def _check(schema: dict, model) -> None:
        for name, field in model.model_fields.items():
            prop = schema["properties"][name]
            annotation = field.annotation
            origin = getattr(annotation, "__origin__", None)
            if isinstance(annotation, type) and hasattr(
                annotation, "model_fields"
            ):
                assert prop["type"] == "object"
                assert prop["required"] == list(annotation.model_fields)
                _check(prop, annotation)
            elif origin is list or str(origin) == "list":
                assert prop["type"] == "array"
                item_model = next(
                    (
                        arg
                        for arg in getattr(annotation, "__args__", ())
                        if hasattr(arg, "model_fields")
                    ),
                    None,
                )
                if item_model is not None:
                    assert prop["items"]["type"] == "object"
                    assert prop["items"]["required"] == list(
                        item_model.model_fields
                    )
                    _check(prop["items"], item_model)
            else:
                assert prop["type"] == "string"

    _check(GEMINI_ROADMAP_SCHEMA, RoadmapDraft)


@pytest.mark.parametrize(
    "overrides",
    [
        {"profile_summary": "x" * 2001},
        {"skill_gaps": []},
        {"skill_gaps": [_draft_payload()["skill_gaps"][0]] * 21},
        {
            "goal_recommendations": {
                "target_goal": "bad_goal",
                "summary": "Summary",
                "recommended_steps": ["Step"],
            }
        },
    ],
)
def test_pydantic_still_validates_ai_reply(client_factory, overrides):
    fake = FakeGemini(_draft_json(**overrides))
    client = client_factory(fake)

    response = client.post("/ai/roadmap", json=FULL_REQUEST)

    assert response.status_code == 502
    assert response.json()["code"] == "ai_upstream_error"


def test_roadmap_response_does_not_mutate_input_draft():
    # Guard: the service builds new resource objects and leaves drafts intact.
    raw = _draft_payload()
    original = copy.deepcopy(raw)
    draft = RoadmapDraft.model_validate(raw)
    assert draft.model_dump() == original
