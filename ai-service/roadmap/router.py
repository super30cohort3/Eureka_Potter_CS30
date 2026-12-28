"""HTTP routes for the AI research roadmap."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from roadmap.schemas import RoadmapRequest, RoadmapResponse
from roadmap.service import generate_roadmap
from services.auth import require_internal_key
from services.gemini import GeminiClient, get_gemini_client

router = APIRouter(
    prefix="/ai",
    tags=["roadmap"],
    dependencies=[Depends(require_internal_key)],
)


@router.post("/roadmap", response_model=RoadmapResponse)
def roadmap(
    request: RoadmapRequest,
    gemini: GeminiClient = Depends(get_gemini_client),
) -> RoadmapResponse:
    return generate_roadmap(request, gemini)
