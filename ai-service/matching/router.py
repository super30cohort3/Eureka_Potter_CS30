"""HTTP routes for smart matching."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from matching.schemas import MatchRequest, MatchResult
from matching.service import match_professors
from services.auth import require_internal_key

router = APIRouter(
    prefix="/ai",
    tags=["matching"],
    dependencies=[Depends(require_internal_key)],
)


@router.post("/match", response_model=list[MatchResult])
def match(request: MatchRequest) -> list[MatchResult]:
    return match_professors(request)
