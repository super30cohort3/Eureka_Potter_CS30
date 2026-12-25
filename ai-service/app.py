import logging

from fastapi import FastAPI

from chatbot.router import router as chatbot_router
from roadmap.router import router as roadmap_router

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("eureka.ai")

app = FastAPI(title="ResearchConnect AI Service")

app.include_router(chatbot_router)
app.include_router(roadmap_router)


@app.get("/health")
def health():
    return {"status": "ok", "service": "researchconnect-ai"}