"""Tests for smart matching: normalization, scoring, service and endpoint."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app import app
from matching.explanations import MAX_REASON_LENGTH, build_reason
from matching.normalize import (
    infer_field_tracks,
    infer_tracks,
    normalize_tracks,
    text_terms,
)
from matching.schemas import (
    MAX_PROFESSORS,
    MatchProfile,
    MatchRequest,
    ProfessorInput,
)
from matching.scoring import (
    CATEGORY_WEIGHTS,
    GOAL_SIGNAL_WEIGHTS,
    MatchEvidence,
    score_professor,
)
from matching.service import match_professors

INTERNAL_KEY = "test-internal-key"
MATCH_URL = "/ai/match"


def _client() -> TestClient:
    return TestClient(app, headers={"X-Internal-Key": INTERNAL_KEY})


def _professor(**overrides) -> dict:
    data = {
        "id": "sha256:ab12",
        "full_name": "Dr. Example Name",
        "designation": "Associate Professor",
        "institution": "NIT Trichy",
        "institution_short": "NITT",
        "department_raw": "NITT CSE",
        "tracks": ["AI_ML", "CSE"],
        "research_areas": ["Computer vision"],
        "lab_name": None,
        "email": "example@example.edu",
        "profile_url": "https://example.edu/faculty/example",
        "scholar_or_dblp_url": None,
        "accepting_students": None,
    }
    data.update(overrides)
    return data


def _profile(**overrides) -> dict:
    data = {
        "academic_year": "2nd year",
        "course_or_department": "B.Tech CSE",
        "technical_skills": ["Python", "C++"],
        "previous_projects": ["Image classifier using CNNs"],
        "research_interests": ["Computer vision"],
        "previous_research_experience": None,
        "target_goal": "research_internship",
        "target_goal_details": None,
        "available_time": "8 hours a week",
    }
    data.update(overrides)
    return data


def _score(profile_overrides=None, professor_overrides=None):
    profile = MatchProfile(**(profile_overrides or {}))
    professor = ProfessorInput(**_professor(**(professor_overrides or {})))
    return score_professor(profile, professor)


# --- Normalization -------------------------------------------------------


def test_normalize_folds_case_punctuation_and_spacing():
    assert text_terms("  Computer-Vision!!  ") == text_terms("computer vision")


def test_abbreviations_map_to_exact_concepts():
    assert text_terms("CV") == text_terms("computer vision")
    assert text_terms("NLP") == text_terms("Natural Language Processing")
    assert text_terms("ML") == text_terms("machine learning")
    assert text_terms("AI") == text_terms("artificial intelligence")


def test_close_fields_are_not_treated_as_synonyms():
    assert text_terms("machine learning") != text_terms("deep learning")
    assert not (text_terms("machine learning") & text_terms("deep learning"))


def test_track_inference_and_normalization():
    assert "CSE" in infer_tracks("B.Tech CSE")
    assert "AI_ML" in infer_tracks("B.Tech Artificial Intelligence")
    assert "ECE" in infer_tracks("Electronics and Communication")
    assert normalize_tracks(["AI/ML", "cse"]) == {"AI_ML", "CSE"}
    assert "AI_ML" in infer_field_tracks("PyTorch and TensorFlow")
    assert "ECE" in infer_field_tracks("VLSI and Verilog")


# --- Scoring -------------------------------------------------------------


def test_category_weights_sum_to_100():
    assert sum(CATEGORY_WEIGHTS.values()) == 100
    for signals in GOAL_SIGNAL_WEIGHTS.values():
        assert sum(points for _, points in signals) <= CATEGORY_WEIGHTS[
            "target_goal"
        ]


def test_research_interest_match_gives_full_research_points():
    score, evidence = _score(
        {"research_interests": ["Computer vision"], "course_or_department": None},
        {
            "research_areas": ["Computer vision"],
            "tracks": [],
            "department_raw": None,
        },
    )
    assert score == 55
    assert evidence.interest_matches == ("Computer vision",)


def test_research_interest_abbreviation_match():
    score, _ = _score(
        {"research_interests": ["CV"], "course_or_department": None},
        {
            "research_areas": ["Computer Vision"],
            "tracks": [],
            "department_raw": None,
        },
    )
    assert score == 55


def test_partial_research_interest_match_is_proportional():
    score, _ = _score(
        {
            "research_interests": ["Computer vision", "Robotics"],
            "course_or_department": None,
        },
        {
            "research_areas": ["Computer vision"],
            "tracks": [],
            "department_raw": None,
        },
    )
    assert score == round(55 / 2)


def test_no_false_match_between_related_but_different_fields():
    score, evidence = _score(
        {"research_interests": ["Machine learning"], "course_or_department": None},
        {
            "research_areas": ["Deep learning"],
            "tracks": [],
            "department_raw": None,
        },
    )
    assert score == 0
    assert evidence.interest_matches == ()


def test_sparse_professor_gets_low_score_and_honest_reason():
    score, evidence = _score(
        {"research_interests": ["Computer vision"], "course_or_department": None},
        {
            "research_areas": [],
            "tracks": [],
            "department_raw": None,
            "email": None,
            "profile_url": None,
            "lab_name": None,
        },
    )
    assert score == 0
    assert evidence.has_research_areas is False
    reason = build_reason(evidence)
    assert "No research areas listed." in reason
    assert "Computer vision" not in reason


def test_profile_completeness_does_not_change_score():
    bare, _ = _score(
        {"research_interests": ["Computer vision"], "course_or_department": None},
        {
            "research_areas": ["Computer vision"],
            "tracks": [],
            "department_raw": None,
            "email": None,
            "profile_url": None,
            "designation": None,
            "institution": None,
            "institution_short": None,
        },
    )
    complete, _ = _score(
        {"research_interests": ["Computer vision"], "course_or_department": None},
        {
            "research_areas": ["Computer vision"],
            "tracks": [],
            "department_raw": None,
            "email": "a@example.edu",
            "profile_url": "https://example.edu/a",
            "designation": "Professor",
        },
    )
    assert bare == complete == 55


def test_accepting_students_null_or_false_is_never_assumed():
    profile = {"target_goal": "research_internship", "research_interests": []}
    base = {
        "research_areas": [],
        "tracks": [],
        "department_raw": None,
    }
    null_score, null_evidence = _score(
        profile, {**base, "accepting_students": None}
    )
    false_score, false_evidence = _score(
        profile, {**base, "accepting_students": False}
    )
    true_score, true_evidence = _score(
        profile, {**base, "accepting_students": True}
    )
    assert null_score == false_score == 0
    assert true_score == 4
    assert "accepting" not in build_reason(null_evidence).lower()
    assert "accepting" not in build_reason(false_evidence).lower()
    assert "accepting" in build_reason(true_evidence).lower()


def test_target_goal_signals():
    base = {
        "research_areas": ["Computer vision"],
        "tracks": [],
        "department_raw": None,
        "lab_name": None,
    }
    profile = {
        "research_interests": ["Computer vision"],
        "target_goal": "research_internship",
    }
    internship, _ = _score(profile, base)
    graduate, _ = _score({**profile, "target_goal": "graduate_study"}, base)
    publish, _ = _score({**profile, "target_goal": "publish_paper"}, base)
    collaboration, _ = _score(
        {**profile, "target_goal": "professor_collaboration"}, base
    )
    other, _ = _score({**profile, "target_goal": "other"}, base)
    assert internship == 55 + 6
    assert graduate == 55 + 10
    assert publish == 55 + 10
    assert collaboration == 55 + 10
    assert other == 55
    assert _score({}, {"target_goal": None})[0] == 0

    lab_graduate, _ = _score(
        {**profile, "target_goal": "graduate_study"},
        {**base, "lab_name": "Vision Lab"},
    )
    assert lab_graduate == 55 + 10

    accepting, _ = _score(
        {**profile, "target_goal": "research_internship"},
        {**base, "accepting_students": True},
    )
    assert accepting == 55 + 6 + 4


def test_technical_skill_relevance():
    relevant, evidence = _score(
        {"technical_skills": ["Python"], "research_interests": []},
        {
            "research_areas": [],
            "tracks": ["AI_ML"],
            "department_raw": None,
        },
    )
    irrelevant, _ = _score(
        {"technical_skills": ["Python"], "research_interests": []},
        {"research_areas": [], "tracks": ["ECE"], "department_raw": None},
    )
    assert relevant == 4
    assert evidence.skill_matches == ("Python",)
    assert irrelevant == 0


def test_python_skill_against_unrelated_cse_professor_scores_low():
    score, _ = _score(
        {
            "technical_skills": ["Python"],
            "research_interests": [],
            "course_or_department": None,
        },
        {
            "research_areas": ["Databases"],
            "tracks": ["CSE"],
            "department_raw": None,
        },
    )
    assert score == 4


def test_course_track_compatibility():
    score, evidence = _score(
        {"course_or_department": "B.Tech CSE", "research_interests": []},
        {"research_areas": [], "tracks": ["CSE"], "department_raw": None},
    )
    assert score == 15
    assert evidence.course_match == "Fits your CSE track."

    mismatch, _ = _score(
        {"course_or_department": "B.Tech CSE", "research_interests": []},
        {"research_areas": [], "tracks": ["ECE"], "department_raw": None},
    )
    assert mismatch == 0


def test_previous_project_relevance():
    relevant, evidence = _score(
        {
            "previous_projects": ["Built a machine learning model"],
            "research_interests": [],
            "course_or_department": None,
        },
        {
            "research_areas": ["Machine learning"],
            "tracks": [],
            "department_raw": None,
        },
    )
    irrelevant, _ = _score(
        {
            "previous_projects": ["Built a website with HTML"],
            "research_interests": [],
            "course_or_department": None,
        },
        {
            "research_areas": ["Computer vision"],
            "tracks": [],
            "department_raw": None,
        },
    )
    assert relevant == 5
    assert evidence.project_matches == ("Built a machine learning model",)
    assert irrelevant == 0


def test_total_score_never_exceeds_100():
    profile = MatchProfile(
        **_profile(
            target_goal="publish_paper",
            research_interests=["Computer vision"],
        )
    )
    professor = ProfessorInput(
        **_professor(
            research_areas=["Computer vision"],
            tracks=["AI_ML", "CSE"],
            lab_name="Vision Lab",
            accepting_students=True,
        )
    )
    score, _ = score_professor(profile, professor)
    assert 0 <= score <= 100


def test_reason_is_short_and_never_includes_urls():
    score, evidence = _score(_profile())
    reason = build_reason(evidence)
    assert 1 <= len(reason) <= MAX_REASON_LENGTH
    assert "http" not in reason
    assert "example.edu" not in reason
    assert score > 0


def test_reason_with_no_evidence_is_non_empty():
    reason = build_reason(
        MatchEvidence(
            interest_matches=(),
            skill_matches=(),
            course_match=None,
            goal_matches=(),
            project_matches=(),
            has_research_areas=True,
        )
    )
    assert reason == "No matching research information found."


def test_ambiguous_abbreviations_do_not_expand_out_of_context():
    assert "information retrieval" not in text_terms("IR sensor")
    assert "computer vision" not in text_terms(
        "CV Raman College of Engineering"
    )
    assert text_terms("CV") == text_terms("Computer vision")
    assert text_terms("ML and DL") == frozenset(
        {"machine learning", "deep learning"}
    )
    score, _ = _score(
        {"research_interests": ["IR sensor"], "course_or_department": None},
        {
            "research_areas": ["Information retrieval"],
            "tracks": [],
            "department_raw": None,
        },
    )
    assert score == 0


def test_image_classification_is_not_image_processing():
    score, evidence = _score(
        {
            "research_interests": ["Image classification"],
            "course_or_department": None,
        },
        {
            "research_areas": ["Image processing"],
            "tracks": [],
            "department_raw": None,
        },
    )
    assert score == 0
    assert evidence.interest_matches == ()


def test_computer_networks_is_not_neural_networks():
    score, _ = _score(
        {
            "research_interests": ["Computer networks"],
            "course_or_department": None,
        },
        {
            "research_areas": ["Neural networks"],
            "tracks": [],
            "department_raw": None,
        },
    )
    assert score == 0


def test_unicode_accents_and_non_latin_text_are_safe():
    assert text_terms("Caf\u00e9") == text_terms("cafe")
    assert text_terms("R\u00e9seau neuronal") == text_terms("reseau neuronal")
    assert text_terms("\u673a\u5668\u5b66\u4e60") == frozenset({"\u673a\u5668\u5b66\u4e60"})
    score, _ = _score(
        {"research_interests": ["Caf\u00e9 robotics"], "course_or_department": None},
        {
            "research_areas": ["Cafe robotics"],
            "tracks": [],
            "department_raw": None,
        },
    )
    assert score == 22


def test_series_is_not_singularized_and_communication_skills_is_not_ece():
    assert "serie" not in text_terms("series")
    assert "series" in text_terms("series")
    assert infer_field_tracks("communication skills") == set()


def test_word_level_research_match_gives_fewer_points():
    score, evidence = _score(
        {"research_interests": ["Robotics"], "course_or_department": None},
        {
            "research_areas": ["Medical Robotics"],
            "tracks": [],
            "department_raw": None,
        },
    )
    assert score == 22
    assert evidence.interest_matches == ("Robotics",)


def test_unrelated_interests_goals_and_lab_name_give_no_goal_points():
    score, evidence = _score(
        {
            "research_interests": ["Computer vision"],
            "target_goal": "publish_paper",
            "course_or_department": None,
        },
        {
            "research_areas": ["Medieval History"],
            "tracks": [],
            "department_raw": None,
            "lab_name": "Vision Lab",
            "accepting_students": True,
        },
    )
    assert score == 0
    assert evidence.goal_matches == ()

    lab_score, lab_evidence = _score(
        {
            "research_interests": ["Computer vision"],
            "target_goal": "graduate_study",
            "course_or_department": None,
        },
        {
            "research_areas": ["Medieval History"],
            "tracks": [],
            "department_raw": None,
            "lab_name": "Vision Lab",
            "accepting_students": True,
        },
    )
    assert lab_score == 0
    assert lab_evidence.goal_matches == ()


def test_professor_null_full_name_is_allowed():
    professor = ProfessorInput(id="p1", full_name=None)
    assert professor.full_name is None
    score, _ = score_professor(
        MatchProfile(
            research_interests=["Computer vision"], course_or_department=None
        ),
        professor,
    )
    assert score == 0
    response = _client().post(
        MATCH_URL,
        json={
            "profile": _profile(),
            "professors": [_professor(id="p1", full_name=None)],
        },
    )
    assert response.status_code == 200


def test_urls_in_profile_interests_are_removed_from_reason():
    score, evidence = _score(
        {
            "research_interests": ["Computer vision https://evil.test/x"],
            "course_or_department": None,
        },
        {
            "research_areas": ["Computer vision"],
            "tracks": [],
            "department_raw": None,
        },
    )
    assert score == 55
    reason = build_reason(evidence)
    assert "http" not in reason
    assert "evil.test" not in reason
    assert "Computer vision" in reason


def test_validation_error_body_matches_error_contract():
    response = _client().post(MATCH_URL, json={"professors": []})
    assert response.status_code == 422
    body = response.json()
    assert body["code"] == "validation_error"
    assert isinstance(body["detail"], list) and body["detail"]


# --- Service -------------------------------------------------------------


def test_service_returns_every_professor_sorted_with_stable_ties():
    request = MatchRequest(
        profile=MatchProfile(
            research_interests=["Computer vision"], course_or_department=None
        ),
        professors=[
            ProfessorInput(**_professor(id="b", research_areas=["Computer vision"], tracks=[], department_raw=None)),
            ProfessorInput(**_professor(id="a", research_areas=[], tracks=[], department_raw=None)),
            ProfessorInput(**_professor(id="c", research_areas=["Computer vision"], tracks=[], department_raw=None)),
        ],
    )
    results = match_professors(request)
    assert [r.professor_id for r in results] == ["b", "c", "a"]
    assert all(isinstance(r.score, int) for r in results)
    assert all(0 <= r.score <= 100 for r in results)
    # Same input always gives the same output.
    again = match_professors(request)
    assert [r.model_dump() for r in results] == [
        r.model_dump() for r in again
    ]


def test_service_handles_empty_professors():
    request = MatchRequest(profile=MatchProfile(), professors=[])
    assert match_professors(request) == []


# --- Endpoint ------------------------------------------------------------


def test_match_endpoint_full_contract_shape():
    response = _client().post(
        MATCH_URL,
        json={"profile": _profile(), "professors": [_professor()]},
    )
    assert response.status_code == 200
    body = response.json()
    assert isinstance(body, list) and len(body) == 1
    item = body[0]
    assert set(item) == {"professor_id", "score", "match_strength", "reason"}
    assert item["professor_id"] == "sha256:ab12"
    assert isinstance(item["score"], int)
    assert 0 <= item["score"] <= 100
    assert isinstance(item["reason"], str) and item["reason"]


def test_match_endpoint_works_with_sparse_151_professors():
    professors = [
        _professor(
            id=f"sha256:{index:02d}",
            research_areas=["Computer vision"] if index < 6 else [],
            tracks=["CSE"] if index % 3 else [],
            department_raw=None if index % 2 else "NITT CSE",
            lab_name=None,
            accepting_students=None,
            email=None if index % 4 else "a@example.edu",
            profile_url=None,
            designation=None,
        )
        for index in range(151)
    ]
    response = _client().post(
        MATCH_URL,
        json={"profile": _profile(), "professors": professors},
    )
    assert response.status_code == 200
    body = response.json()
    assert len(body) == 151
    assert all(isinstance(item["score"], int) for item in body)
    assert all(0 <= item["score"] <= 100 for item in body)
    assert all(item["reason"] for item in body)
    scores = [item["score"] for item in body]
    assert scores == sorted(scores, reverse=True)
    # Every professor with research areas ranks above every professor without.
    with_areas = {item["professor_id"] for item in body[:6]}
    assert with_areas == {f"sha256:{index:02d}" for index in range(6)}


def test_match_endpoint_empty_professors_returns_empty_list():
    response = _client().post(
        MATCH_URL, json={"profile": _profile(), "professors": []}
    )
    assert response.status_code == 200
    assert response.json() == []


def test_match_endpoint_accepts_empty_and_null_profile_fields():
    response = _client().post(
        MATCH_URL,
        json={
            "profile": {
                "academic_year": None,
                "technical_skills": None,
                "previous_projects": None,
                "research_interests": [],
            },
            "professors": [
                _professor(
                    research_areas=None,
                    tracks=None,
                    lab_name=None,
                    email=None,
                    accepting_students=None,
                )
            ],
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert len(body) == 1
    assert body[0]["score"] == 0
    assert "No research areas listed." in body[0]["reason"]


def test_match_endpoint_ignores_extra_professor_fields():
    extra = _professor(
        status="verified",
        embedding_text="some text",
        source_url="https://example.edu/source",
        raw_snippet="ignored",
    )
    response = _client().post(
        MATCH_URL, json={"profile": _profile(), "professors": [extra]}
    )
    assert response.status_code == 200


def test_match_endpoint_rejects_duplicate_professor_ids():
    response = _client().post(
        MATCH_URL,
        json={
            "profile": _profile(),
            "professors": [_professor(), _professor()],
        },
    )
    assert response.status_code == 422


def test_match_endpoint_accepts_500_professors():
    professors = [
        _professor(id=f"p:{i}", research_areas=[], tracks=[], department_raw=None)
        for i in range(MAX_PROFESSORS)
    ]
    response = _client().post(
        MATCH_URL, json={"profile": _profile(), "professors": professors}
    )
    assert response.status_code == 200
    assert len(response.json()) == MAX_PROFESSORS


def test_match_endpoint_rejects_more_than_500_professors():
    professors = [
        _professor(id=f"p:{i}", research_areas=[], tracks=[], department_raw=None)
        for i in range(MAX_PROFESSORS + 1)
    ]
    response = _client().post(
        MATCH_URL, json={"profile": _profile(), "professors": professors}
    )
    assert response.status_code == 422


@pytest.mark.parametrize(
    "payload",
    [
        {"professors": []},
        {"profile": {}, "professors": "not-a-list"},
        {"profile": {}, "professors": [{"full_name": "No id"}]},
        {"profile": {}, "professors": [{"id": "   "}]},
        {"profile": "not-an-object", "professors": []},
        {"profile": {}, "professors": [{"id": "p", "research_areas": "text"}]},
        {"profile": {}, "professors": [{"id": "p", "accepting_students": "maybe"}]},
        {"profile": {"target_goal": "win_nobel"}, "professors": []},
        {"profile": {"research_interests": ["x"] * 31}, "professors": []},
    ],
)
def test_match_endpoint_rejects_invalid_input(payload):
    response = _client().post(MATCH_URL, json=payload)
    assert response.status_code == 422


def test_match_endpoint_does_not_use_ollama(monkeypatch):
    monkeypatch.delenv("OLLAMA_BASE_URL", raising=False)
    response = _client().post(
        MATCH_URL,
        json={"profile": _profile(), "professors": [_professor()]},
    )
    assert response.status_code == 200


def test_match_endpoint_returns_match_strength_bands():
    def _match(profile, professor):
        response = _client().post(
            MATCH_URL, json={"profile": profile, "professors": [professor]}
        )
        assert response.status_code == 200
        return response.json()[0]

    base = _professor(id="p", research_areas=["Computer vision"], tracks=[], department_raw=None)
    high = _match(
        {
            "research_interests": ["Computer vision"],
            "course_or_department": "B.Tech CSE",
            "target_goal": "research_internship",
        },
        {**base, "department_raw": "NITT CSE"},
    )
    moderate = _match({"research_interests": ["Computer vision"]}, base)
    low = _match(
        {"research_interests": ["Robotics"]},
        {**base, "research_areas": ["Robotics"]},
    )
    assert high["score"] >= 70 and high["match_strength"] == "high"
    assert 40 <= moderate["score"] < 70 and moderate["match_strength"] == "moderate"
    assert low["score"] <= 55 and low["match_strength"] in {"low", "moderate"}
    no_match = _match(
        {"research_interests": ["Marine biology"]}, base
    )
    assert no_match["match_strength"] == "low"
    assert all(item["reason"] for item in [high, moderate, low, no_match])


def test_match_uses_research_domains_and_projects_for_skills():
    response = _client().post(
        MATCH_URL,
        json={
            "profile": {
                "technical_skills": ["PyTorch"],
                "research_interests": [],
            },
            "professors": [
                _professor(
                    research_areas=[],
                    research_domains=["PyTorch"],
                    tracks=[],
                    department_raw=None,
                )
            ],
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body[0]["score"] > 0
    assert "PyTorch" in body[0]["reason"]
