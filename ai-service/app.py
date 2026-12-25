from fastapi import FastAPI

app = FastAPI(title="ResearchConnect AI Service")


@app.get("/health")
def health():
    return {"status": "ok", "service": "researchconnect-ai"}
