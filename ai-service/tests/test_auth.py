"""Tests for internal-key authentication on `/ai/*` routes."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app import app
from services.auth import InternalAuthError, require_internal_key

INTERNAL_KEY = "test-internal-key"
MATCH_BODY = {"profile": {}, "professors": []}


@pytest.mark.parametrize(
    "path, body",
    [
        ("/ai/chat", {"message": "hello"}),
        ("/ai/roadmap", {"research_interests": ["machine learning"]}),
        ("/ai/match", MATCH_BODY),
    ],
)
def test_ai_routes_reject_missing_key(path, body):
    client = TestClient(app)
    response = client.post(path, json=body)
    assert response.status_code == 401
    assert response.json()["code"] == "unauthorized"


@pytest.mark.parametrize(
    "path, body",
    [
        ("/ai/chat", {"message": "hello"}),
        ("/ai/roadmap", {"research_interests": ["machine learning"]}),
        ("/ai/match", MATCH_BODY),
    ],
)
def test_ai_routes_reject_wrong_key(path, body):
    client = TestClient(app, headers={"X-Internal-Key": "wrong-key"})
    response = client.post(path, json=body)
    assert response.status_code == 401
    assert response.json()["code"] == "unauthorized"


@pytest.mark.parametrize(
    "path, body",
    [
        ("/ai/chat", {"message": "hello"}),
        ("/ai/roadmap", {"research_interests": ["machine learning"]}),
        ("/ai/match", MATCH_BODY),
    ],
)
def test_missing_configured_key_rejects_all_requests(monkeypatch, path, body):
    # Empty rather than deleted, so a real .env file cannot fill it back in.
    monkeypatch.setenv("AI_INTERNAL_KEY", "")
    client = TestClient(app, headers={"X-Internal-Key": INTERNAL_KEY})
    response = client.post(path, json=body)
    assert response.status_code == 503
    assert response.json()["code"] == "ai_not_configured"


def test_non_ascii_internal_key_compare_is_safe(monkeypatch):
    monkeypatch.setenv("AI_INTERNAL_KEY", "s\u00e9cret")
    require_internal_key(x_internal_key="s\u00e9cret")
    with pytest.raises(InternalAuthError):
        require_internal_key(x_internal_key="secret")
    with pytest.raises(InternalAuthError):
        require_internal_key(x_internal_key="cl\u00e9")


def test_ascii_configured_key_rejects_non_ascii_header():
    with pytest.raises(InternalAuthError):
        require_internal_key(x_internal_key="cl\u00e9")


def test_health_is_not_protected():
    client = TestClient(app)
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_match_accepts_valid_key_without_gemini(monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    client = TestClient(app, headers={"X-Internal-Key": INTERNAL_KEY})
    response = client.post("/ai/match", json=MATCH_BODY)
    assert response.status_code == 200
    assert response.json() == []
