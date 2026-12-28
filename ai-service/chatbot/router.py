"""HTTP routes for the research assistant chatbot."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from chatbot.schemas import ChatRequest, ChatResponse
from chatbot.service import answer_chat
from config import get_settings
from services.auth import require_internal_key
from services.gemini import GeminiClient, get_gemini_client

router = APIRouter(
    prefix="/ai",
    tags=["chatbot"],
    dependencies=[Depends(require_internal_key)],
)


@router.post("/chat", response_model=ChatResponse)
def chat(
    request: ChatRequest,
    gemini: GeminiClient = Depends(get_gemini_client),
) -> ChatResponse:
    settings = get_settings()
    return answer_chat(
        request,
        gemini,
        max_history_messages=settings.chat_max_history_messages,
    )
