"""Tests for the Gemini wrapper: error mapping and safe logging."""

from __future__ import annotations

import logging

import httpx
import httpx2
import pytest
from google.genai import errors, types

from config import Settings
from services.errors import (
    AIServiceError,
    GeminiNotConfiguredError,
    GeminiQuotaError,
    GeminiTimeoutError,
    GeminiUnavailableError,
    GeminiUpstreamError,
)
from services.gemini import GeminiClient

FAKE_KEY = "test-secret-api-key"
USER_TEXT = "my private research question"


def _settings() -> Settings:
    return Settings(
        gemini_api_key=FAKE_KEY,
        gemini_model="test-model",
        gemini_timeout_seconds=30.0,
        chat_max_history_messages=10,
    )


class RaisingModels:
    def __init__(self, exc: BaseException) -> None:
        self.exc = exc

    def generate_content(self, **_kwargs):
        raise self.exc


class FakeSdkClient:
    def __init__(self, exc: BaseException) -> None:
        self.models = RaisingModels(exc)


class FakeResponse:
    def __init__(self, text: str) -> None:
        self.text = text


class SequenceModels:
    """Return or raise each action in order and count the calls."""

    def __init__(self, actions: list[BaseException | str]) -> None:
        self.actions = list(actions)
        self.calls = 0

    def generate_content(self, **_kwargs):
        self.calls += 1
        action = self.actions.pop(0)
        if isinstance(action, BaseException):
            raise action
        return FakeResponse(action)


class SequenceSdkClient:
    def __init__(self, actions: list[BaseException | str]) -> None:
        self.models = SequenceModels(actions)


def _client_raising(exc: BaseException) -> GeminiClient:
    client = GeminiClient(_settings())
    client._client = FakeSdkClient(exc)
    return client


def _client_with_sequence(
    actions: list[BaseException | str],
) -> tuple[GeminiClient, SequenceSdkClient]:
    client = GeminiClient(_settings())
    sdk = SequenceSdkClient(actions)
    client._client = sdk
    return client, sdk


def _call(client: GeminiClient):
    contents = [types.Content(role="user", parts=[types.Part(text=USER_TEXT)])]
    return client.generate(system_instruction="Be helpful.", contents=contents)


def _api_error(code: int, status: str, message: str) -> errors.APIError:
    return errors.APIError(
        code,
        {"error": {"code": code, "message": message, "status": status}},
    )


@pytest.mark.parametrize(
    "exc",
    [
        httpx.ReadTimeout("read timed out"),
        httpx.ConnectTimeout("connect timed out"),
        httpx2.ReadTimeout("httpx2 read timed out"),
        httpx2.PoolTimeout("httpx2 pool timed out"),
        TimeoutError("plain timeout"),
    ],
)
def test_timeout_exceptions_map_to_ai_timeout(exc):
    client = _client_raising(exc)
    with pytest.raises(GeminiTimeoutError):
        _call(client)


def test_api_504_maps_to_ai_timeout():
    client = _client_raising(
        _api_error(504, "DEADLINE_EXCEEDED", "Deadline expired")
    )
    with pytest.raises(GeminiTimeoutError):
        _call(client)


@pytest.mark.parametrize("code, status", [(401, "UNAUTHENTICATED"), (403, "PERMISSION_DENIED")])
def test_auth_errors_map_to_not_configured(code, status):
    client = _client_raising(_api_error(code, status, "Access denied"))
    with pytest.raises(GeminiNotConfiguredError):
        _call(client)


def test_invalid_api_key_400_maps_to_not_configured():
    client = _client_raising(
        _api_error(
            400,
            "INVALID_ARGUMENT",
            "API key not valid. Please pass a valid API key. [reason: API_KEY_INVALID]",
        )
    )
    with pytest.raises(GeminiNotConfiguredError):
        _call(client)


def test_other_400_maps_to_upstream_error():
    client = _client_raising(
        _api_error(400, "INVALID_ARGUMENT", "Invalid JSON payload")
    )
    with pytest.raises(GeminiUpstreamError):
        _call(client)


def test_quota_and_model_missing_mapping():
    quota = _client_raising(_api_error(429, "RESOURCE_EXHAUSTED", "Quota reached"))
    with pytest.raises(GeminiQuotaError):
        _call(quota)

    missing = _client_raising(_api_error(404, "NOT_FOUND", "Model not found"))
    with pytest.raises(GeminiUpstreamError):
        _call(missing)


def test_failure_log_is_safe_and_diagnostic(caplog):
    exc = _api_error(504, "DEADLINE_EXCEEDED", "Deadline expired")
    client = _client_raising(exc)
    with caplog.at_level(logging.WARNING, logger="eureka.ai.gemini"):
        with pytest.raises(GeminiTimeoutError):
            _call(client)

    text = caplog.text
    assert "gemini.request.failed" in text
    assert "test-model" in text
    assert "APIError" in text
    assert "504" in text
    assert "DEADLINE_EXCEEDED" in text
    assert "elapsed_ms=" in text
    assert FAKE_KEY not in text
    assert USER_TEXT not in text
    assert "Be helpful." not in text


def test_timeout_log_includes_exception_type(caplog):
    client = _client_raising(httpx2.ReadTimeout("httpx2 read timed out"))
    with caplog.at_level(logging.WARNING, logger="eureka.ai.gemini"):
        with pytest.raises(GeminiTimeoutError):
            _call(client)

    assert "gemini.request.failed" in caplog.text
    assert "ReadTimeout" in caplog.text
    assert FAKE_KEY not in caplog.text
    assert USER_TEXT not in caplog.text


def test_log_redacts_key_if_it_appears_in_message(caplog):
    exc = httpx2.ConnectError(f"failed with key {FAKE_KEY}")
    client = _client_raising(exc)
    with caplog.at_level(logging.WARNING, logger="eureka.ai.gemini"):
        with pytest.raises(GeminiUpstreamError):
            _call(client)

    assert "[REDACTED]" in caplog.text
    assert FAKE_KEY not in caplog.text


def test_missing_key_raises_not_configured():
    client = GeminiClient(
        Settings(
            gemini_api_key="",
            gemini_model="test-model",
            gemini_timeout_seconds=30.0,
            chat_max_history_messages=10,
        )
    )
    with pytest.raises(GeminiNotConfiguredError):
        _call(client)


def test_startup_logs_safe_configuration(caplog):
    from fastapi.testclient import TestClient

    from app import app

    with caplog.at_level(logging.INFO, logger="eureka.ai"):
        with TestClient(app) as client:
            assert client.get("/health").status_code == 200

    startup_records = [
        r.getMessage() for r in caplog.records if "ai.startup" in r.getMessage()
    ]
    assert len(startup_records) == 1
    message = startup_records[0]
    assert "model=" in message
    assert "timeout_seconds=" in message
    assert "gemini_api_key_configured=" in message
    # The actual key value must never appear in the startup log.
    from config import get_settings

    key = get_settings().gemini_api_key
    if key:
        assert key not in caplog.text


def _unavailable_error() -> errors.APIError:
    return _api_error(
        503,
        "UNAVAILABLE",
        "This model is currently experiencing high demand. Please try again later.",
    )


def test_503_retries_once_then_succeeds(monkeypatch, caplog):
    delays: list[float] = []
    monkeypatch.setattr("services.gemini.time.sleep", delays.append)
    client, sdk = _client_with_sequence([_unavailable_error(), "Recovered answer"])

    with caplog.at_level(logging.WARNING, logger="eureka.ai.gemini"):
        reply = _call(client)

    assert reply.text == "Recovered answer"
    assert sdk.models.calls == 2
    assert delays == [0.5]
    text = caplog.text
    assert "gemini.request.retry" in text
    assert "attempt=1" in text
    assert "delay_ms=500" in text
    assert "503" in text
    assert "UNAVAILABLE" in text
    assert FAKE_KEY not in text
    assert USER_TEXT not in text


def test_503_twice_raises_temporarily_unavailable(monkeypatch, caplog):
    delays: list[float] = []
    monkeypatch.setattr("services.gemini.time.sleep", delays.append)
    client, sdk = _client_with_sequence(
        [_unavailable_error(), _unavailable_error()]
    )

    with caplog.at_level(logging.WARNING, logger="eureka.ai.gemini"):
        with pytest.raises(GeminiUnavailableError) as excinfo:
            _call(client)

    assert sdk.models.calls == 2
    assert delays == [0.5]
    assert excinfo.value.status_code == 503
    assert excinfo.value.code == "ai_temporarily_unavailable"
    assert "temporarily unavailable" in str(excinfo.value).lower()
    assert "gemini.request.retry" in caplog.text
    assert "gemini.request.failed" in caplog.text
    assert "503" in caplog.text
    assert "UNAVAILABLE" in caplog.text
    assert FAKE_KEY not in caplog.text
    assert USER_TEXT not in caplog.text


def test_503_then_429_maps_to_quota_after_one_retry(monkeypatch):
    delays: list[float] = []
    monkeypatch.setattr("services.gemini.time.sleep", delays.append)
    quota = _api_error(429, "RESOURCE_EXHAUSTED", "Quota reached")
    client, sdk = _client_with_sequence([_unavailable_error(), quota])

    with pytest.raises(GeminiQuotaError):
        _call(client)

    assert sdk.models.calls == 2
    assert delays == [0.5]


@pytest.mark.parametrize(
    "exc",
    [
        _api_error(429, "RESOURCE_EXHAUSTED", "Quota reached"),
        _api_error(401, "UNAUTHENTICATED", "Access denied"),
        _api_error(400, "INVALID_ARGUMENT", "Invalid payload"),
        _api_error(404, "NOT_FOUND", "Model not found"),
        _api_error(500, "INTERNAL", "Internal error"),
        _api_error(504, "DEADLINE_EXCEEDED", "Deadline expired"),
        httpx.ReadTimeout("read timed out"),
        httpx2.ReadTimeout("httpx2 read timed out"),
        TimeoutError("plain timeout"),
    ],
)
def test_non_503_errors_are_not_retried(monkeypatch, exc):
    delays: list[float] = []
    monkeypatch.setattr("services.gemini.time.sleep", delays.append)
    client, sdk = _client_with_sequence([exc, "should not be used"])

    with pytest.raises(AIServiceError):
        _call(client)

    assert sdk.models.calls == 1
    assert delays == []
