"""Deterministic, rule-based scoring for smart matching.

All weights and goal signals live at the top of this module so they can be
adjusted in one place. The total of the category weights is 100.

Score rules:
- Research interest similarity: up to 55 points. It needs listed professor
  research areas and listed student interests. Both sides must share a term.
- Technical skill relevance: up to 15 points. A skill counts when it shares a
  term with the professor's listed research areas, lab or department, or when
  it hints at a track the professor belongs to.
- Course/track compatibility: up to 15 points.
- Target goal compatibility: up to 10 points. It only uses listed research
  areas, a listed lab, or `accepting_students is True`. Null never counts.
- Previous project relevance: up to 5 points.

Profile completeness (email, designation, profile URL) gives no points.
"""

from __future__ import annotations

from dataclasses import dataclass

from matching.normalize import (
    infer_field_tracks,
    infer_tracks,
    normalize_tracks,
    terms_overlap,
    text_term_sets,
    text_terms,
)
from matching.schemas import MatchProfile, ProfessorInput

# Central weight table. Keep the category weights summing to 100.
CATEGORY_WEIGHTS: dict[str, int] = {
    "research_interests": 55,
    "technical_skills": 15,
    "course_track": 15,
    "target_goal": 10,
    "previous_projects": 5,
}

RESEARCH_INTEREST_WEIGHT = CATEGORY_WEIGHTS["research_interests"]
TECHNICAL_SKILL_WEIGHT = CATEGORY_WEIGHTS["technical_skills"]
COURSE_TRACK_WEIGHT = CATEGORY_WEIGHTS["course_track"]
TARGET_GOAL_WEIGHT = CATEGORY_WEIGHTS["target_goal"]
PREVIOUS_PROJECT_WEIGHT = CATEGORY_WEIGHTS["previous_projects"]

# Quality factors for non-exact matches.
WORD_MATCH_FACTOR = 0.4
TRACK_HINT_FACTOR = 0.25
PROJECT_TRACK_HINT_FACTOR = 0.5

# Relevance bands for the overall score (0-100).
MATCH_STRENGTH_HIGH_MIN = 70
MATCH_STRENGTH_MODERATE_MIN = 40


def classify_match_strength(score: int) -> str:
    """Map a score to high, moderate or low relevance."""
    if score >= MATCH_STRENGTH_HIGH_MIN:
        return "high"
    if score >= MATCH_STRENGTH_MODERATE_MIN:
        return "moderate"
    return "low"

# Signals that can award target-goal points. Each tuple is
# (signal name, points). Each goal sums to at most TARGET_GOAL_WEIGHT.
GOAL_SIGNAL_WEIGHTS: dict[str, tuple[tuple[str, int], ...]] = {
    "publish_paper": (("relevant_research", 10),),
    "research_internship": (
        ("relevant_research", 6),
        ("accepting_students", 4),
    ),
    "professor_collaboration": (("relevant_research", 10),),
    "graduate_study": (("relevant_research", 10),),
    "other": (),
}

GOAL_LABELS: dict[str, str] = {
    "publish_paper": "paper publishing",
    "research_internship": "research internship",
    "professor_collaboration": "collaboration",
    "graduate_study": "graduate study",
    "other": "general",
}


@dataclass(frozen=True)
class MatchEvidence:
    interest_matches: tuple[str, ...]
    skill_matches: tuple[str, ...]
    course_match: str | None
    goal_matches: tuple[str, ...]
    project_matches: tuple[str, ...]
    has_research_areas: bool


def _ratio_points(matched: float, total: int, weight: int) -> float:
    if total <= 0 or matched <= 0:
        return 0.0
    return weight * matched / total


def _tier_quality(
    left: tuple[frozenset[str], frozenset[str]],
    right: tuple[frozenset[str], frozenset[str]],
) -> float:
    """Concept match gives full quality; word-only match gives less."""
    left_concepts, left_words = left
    right_concepts, right_words = right
    if terms_overlap(left_concepts, right_concepts):
        return 1.0
    if terms_overlap(left_words, right_words):
        return WORD_MATCH_FACTOR
    if terms_overlap(left_concepts, right_words):
        return WORD_MATCH_FACTOR
    if terms_overlap(left_words, right_concepts):
        return WORD_MATCH_FACTOR
    return 0.0


def _professor_known_tiers(
    professor: ProfessorInput,
) -> tuple[frozenset[str], frozenset[str]]:
    concepts: set[str] = set()
    words: set[str] = set()
    texts = [
        *professor.research_areas,
        *professor.research_domains,
        *professor.projects,
        professor.department_raw,
        professor.lab_name,
        *professor.tracks,
    ]
    for text in texts:
        text_concepts, text_words = text_term_sets(text)
        concepts.update(text_concepts)
        words.update(text_words)
    return frozenset(concepts), frozenset(words)


def _professor_known_terms(professor: ProfessorInput) -> frozenset[str]:
    """Terms a student skill or project may share with the professor."""
    terms: set[str] = set()
    for area in (
        *professor.research_areas,
        *professor.research_domains,
        *professor.projects,
    ):
        terms.update(text_terms(area))
    terms.update(text_terms(professor.department_raw))
    terms.update(text_terms(professor.lab_name))
    for track in professor.tracks:
        terms.update(text_terms(track))
    return frozenset(terms)


def _project_matches(
    project: str,
    professor: ProfessorInput,
    professor_terms: frozenset[str],
    professor_tracks: set[str],
) -> bool:
    project_terms = text_terms(project)
    if terms_overlap(project_terms, professor_terms):
        return True
    return bool(infer_field_tracks(project) & professor_tracks)


def score_professor(
    profile: MatchProfile, professor: ProfessorInput
) -> tuple[int, MatchEvidence]:
    """Score one professor against one student profile."""
    has_research_areas = bool(professor.research_areas)
    area_terms = [text_terms(area) for area in professor.research_areas]
    area_tiers = [text_term_sets(area) for area in professor.research_areas]
    professor_tracks = normalize_tracks(professor.tracks)
    professor_tracks.update(infer_tracks(professor.department_raw))
    professor_terms = _professor_known_terms(professor)
    professor_tiers = _professor_known_tiers(professor)

    # Research interest similarity.
    matched_interests: list[str] = []
    research_quality = 0.0
    for interest in profile.research_interests:
        interest_tiers = text_term_sets(interest)
        quality = max(
            (_tier_quality(interest_tiers, area) for area in area_tiers),
            default=0.0,
        )
        if quality > 0:
            matched_interests.append(interest)
            research_quality += quality
    research_points = _ratio_points(
        research_quality,
        len(profile.research_interests),
        RESEARCH_INTEREST_WEIGHT,
    )

    # Technical skill relevance.
    matched_skills: list[str] = []
    skill_quality = 0.0
    for skill in profile.technical_skills:
        skill_tiers = text_term_sets(skill)
        direct_quality = _tier_quality(skill_tiers, professor_tiers)
        hint_quality = (
            TRACK_HINT_FACTOR
            if infer_field_tracks(skill) & professor_tracks
            else 0.0
        )
        quality = max(direct_quality, hint_quality)
        if quality > 0:
            matched_skills.append(skill)
            skill_quality += quality
    skill_points = _ratio_points(
        skill_quality,
        len(profile.technical_skills),
        TECHNICAL_SKILL_WEIGHT,
    )

    # Course/track compatibility.
    course_match: str | None = None
    course_points = 0.0
    course = profile.course_or_department
    if course:
        course_tracks = infer_tracks(course)
        shared_tracks = sorted(course_tracks & professor_tracks)
        if shared_tracks:
            course_points = float(COURSE_TRACK_WEIGHT)
            course_match = f"Fits your {', '.join(shared_tracks)} track."
        elif terms_overlap(
            text_terms(course),
            frozenset(professor_terms),
        ):
            course_points = float(COURSE_TRACK_WEIGHT)
            course_match = f"Related to your {course} background."

    # Target goal compatibility.
    student_terms: set[str] = set()
    for text in (
        *profile.research_interests,
        *profile.technical_skills,
        *profile.previous_projects,
    ):
        student_terms.update(text_terms(text))
    area_union: set[str] = set()
    for area in professor.research_areas:
        area_union.update(text_terms(area))
    relevant_research = has_research_areas and bool(student_terms & area_union)

    goal_matches: list[str] = []
    goal_points = 0.0
    goal = profile.target_goal
    if goal in GOAL_SIGNAL_WEIGHTS:
        for signal, points in GOAL_SIGNAL_WEIGHTS[goal]:
            if signal == "relevant_research" and relevant_research:
                goal_points += points
                goal_matches.append(
                    f"Has research areas relevant to your "
                    f"{GOAL_LABELS[goal]} goal."
                )
            elif signal == "accepting_students" and (
                professor.accepting_students is True
            ):
                goal_points += points
                goal_matches.append("Marked as accepting students.")
        goal_points = min(goal_points, float(TARGET_GOAL_WEIGHT))

    # Previous project relevance.
    matched_projects: list[str] = []
    project_quality = 0.0
    for project in profile.previous_projects:
        project_tiers = text_term_sets(project)
        direct_quality = _tier_quality(project_tiers, professor_tiers)
        hint_quality = (
            PROJECT_TRACK_HINT_FACTOR
            if infer_field_tracks(project) & professor_tracks
            else 0.0
        )
        quality = max(direct_quality, hint_quality)
        if quality > 0:
            matched_projects.append(project)
            project_quality += quality
    project_points = _ratio_points(
        project_quality,
        len(profile.previous_projects),
        PREVIOUS_PROJECT_WEIGHT,
    )

    total = (
        research_points
        + skill_points
        + course_points
        + goal_points
        + project_points
    )
    score = max(0, min(100, int(round(total))))
    evidence = MatchEvidence(
        interest_matches=tuple(matched_interests),
        skill_matches=tuple(matched_skills),
        course_match=course_match,
        goal_matches=tuple(goal_matches),
        project_matches=tuple(matched_projects),
        has_research_areas=has_research_areas,
    )
    return score, evidence
