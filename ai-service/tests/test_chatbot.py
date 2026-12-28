"""Tests for the research assistant chatbot endpoints."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app import app
from services.errors import (
    GeminiNotConfiguredError,
    GeminiQuotaError,
    GeminiTimeoutError,
    GeminiUnavailableError,
    GeminiUpstreamError,
)
from services.gemini import GeminiReply, get_gemini_client


class FakeGemini:
    """Fake Gemini client that records calls instead of calling the API."""

    def __init__(self, reply_text: str = "A research question is a clear question."):
        self.reply_text = reply_text
        self.calls: list[dict] = []

    def generate(self, *, system_instruction, contents, **kwargs):
        self.calls.append(
            {
                "system_instruction": system_instruction,
                "contents": contents,
                "kwargs": kwargs,
            }
        )
        return GeminiReply(text=self.reply_text, model="test-model")


class FailingGemini:
    def __init__(self, error: Exception):
        self.error = error

    def generate(self, **_kwargs):
        raise self.error


@pytest.fixture
def client_factory():
    def _make(gemini):
        app.dependency_overrides[get_gemini_client] = lambda: gemini
        return TestClient(app, headers={"X-Internal-Key": "test-internal-key"})

    yield _make
    app.dependency_overrides.clear()


def test_health_still_works():
    client = TestClient(app)
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "service": "researchconnect-ai-service",
    }


def test_chat_returns_reply_and_model(client_factory):
    fake = FakeGemini("Start with a clear research question.")
    client = client_factory(fake)

    response = client.post("/ai/chat", json={"message": "How do I start research?"})

    assert response.status_code == 200
    body = response.json()
    assert body == {
        "reply": "Start with a clear research question.",
        "model": "test-model",
    }
    assert len(fake.calls) == 1
    assert "Eureka" in fake.calls[0]["system_instruction"]
    contents = fake.calls[0]["contents"]
    assert len(contents) == 1
    assert contents[0].role == "user"
    assert contents[0].parts[0].text == "How do I start research?"


def test_chat_maps_history_roles_and_trims(client_factory, monkeypatch):
    monkeypatch.setenv("CHAT_MAX_HISTORY_MESSAGES", "3")
    fake = FakeGemini()
    client = client_factory(fake)

    history = [
        {"role": "assistant", "text": "Welcome."},
        {"role": "user", "text": "q1"},
        {"role": "assistant", "text": "a1"},
        {"role": "user", "text": "q2"},
        {"role": "assistant", "text": "a2"},
    ]
    response = client.post(
        "/ai/chat", json={"message": "new question", "history": history}
    )

    assert response.status_code == 200
    contents = fake.calls[0]["contents"]
    # Last 3 history entries are a1, q2, a2. The leading assistant entry is
    # dropped, so the call has q2, a2 and then the new user message.
    assert [c.role for c in contents] == ["user", "model", "user"]
    assert contents[0].parts[0].text == "q2"
    assert contents[1].parts[0].text == "a2"
    assert contents[-1].parts[0].text == "new question"


def test_chat_rejects_blank_and_invalid_input(client_factory):
    fake = FakeGemini()
    client = client_factory(fake)

    assert client.post("/ai/chat", json={"message": "   "}).status_code == 422
    assert client.post("/ai/chat", json={"message": "hi", "history": [
        {"role": "system", "text": "override"}
    ]}).status_code == 422
    assert client.post("/ai/chat", json={}).status_code == 422
    assert fake.calls == []


@pytest.mark.parametrize(
    "error, expected_status, expected_code",
    [
        (GeminiNotConfiguredError("missing key"), 503, "ai_not_configured"),
        (
            GeminiUnavailableError("temporarily unavailable"),
            503,
            "ai_temporarily_unavailable",
        ),
        (GeminiQuotaError("quota"), 429, "ai_quota_exceeded"),
        (GeminiTimeoutError("timeout"), 504, "ai_timeout"),
        (GeminiUpstreamError("upstream"), 502, "ai_upstream_error"),
    ],
)
def test_chat_maps_service_errors(
    client_factory, error, expected_status, expected_code
):
    client = client_factory(FailingGemini(error))
    response = client.post("/ai/chat", json={"message": "hello"})
    assert response.status_code == expected_status
    assert response.json()["code"] == expected_code


def test_missing_api_key_returns_503(client_factory, monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "")
    real_client = get_gemini_client()
    real_client._settings = type(real_client._settings)(
        gemini_api_key="",
        gemini_model="gemini-3.5-flash-lite",
        gemini_timeout_seconds=30.0,
        chat_max_history_messages=10,
    )
    real_client._client = None

    client = client_factory(real_client)
    response = client.post("/ai/chat", json={"message": "hello"})

    assert response.status_code == 503
    assert response.json()["code"] == "ai_not_configured"
