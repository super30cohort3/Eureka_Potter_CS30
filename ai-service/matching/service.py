"""Smart matching service: score, explain and rank every professor sent."""

from __future__ import annotations

from matching.explanations import build_reason
from matching.schemas import MatchRequest, MatchResult
from matching.scoring import classify_match_strength, score_professor


def match_professors(request: MatchRequest) -> list[MatchResult]:
    """Return one scored result for every professor in the request.

    Results are sorted by descending score. Ties are broken by professor id so
    the order is always deterministic.
    """
    results: list[MatchResult] = []
    for professor in request.professors:
        score, evidence = score_professor(request.profile, professor)
        results.append(
            MatchResult(
                professor_id=professor.id,
                score=score,
                match_strength=classify_match_strength(score),
                reason=build_reason(evidence),
            )
        )
    results.sort(key=lambda item: (-item.score, item.professor_id))
    return results
