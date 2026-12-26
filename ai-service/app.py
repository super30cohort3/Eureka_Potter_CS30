import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from chatbot.router import router as chatbot_router
from config import get_settings
from roadmap.router import router as roadmap_router
from services.errors import AIServiceError

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("eureka.ai")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    logger.info(
        "ai.startup model=%s timeout_seconds=%s gemini_api_key_configured=%s",
        settings.gemini_model,
        settings.gemini_timeout_seconds,
        bool(settings.gemini_api_key),
    )
    yield


app = FastAPI(title="ResearchConnect AI Service", lifespan=lifespan)

app.include_router(chatbot_router)
app.include_router(roadmap_router)


@app.exception_handler(AIServiceError)
async def ai_service_error_handler(
    _request: Request, exc: AIServiceError
) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content={"code": exc.code, "detail": str(exc)},
    )


@app.get("/health")
def health():
    return {"status": "ok", "service": "researchconnect-ai-service"}
