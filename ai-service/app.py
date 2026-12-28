import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from chatbot.router import router as chatbot_router
from config import get_settings
from matching.router import router as matching_router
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
app.include_router(matching_router)


@app.exception_handler(RequestValidationError)
async def validation_error_handler(
    _request: Request, exc: RequestValidationError
) -> JSONResponse:
    return JSONResponse(
        status_code=422,
        content={
            "code": "validation_error",
            "detail": jsonable_encoder(exc.errors()),
        },
    )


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
