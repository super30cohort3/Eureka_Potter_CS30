"""Tests for the Ollama wrapper: request shape, error mapping and safe logs."""

from __future__ import annotations

import json
import logging

import httpx
import pytest

from config import Settings
from services.errors import (
    OllamaNotConfiguredError,
    OllamaQuotaError,
    OllamaTimeoutError,
    OllamaUnavailableError,
    OllamaUpstreamError,
)
from services.ollama import OllamaClient

USER_TEXT = "my private research question"
MESSAGES = [
    {"role": "system", "content": "Be helpful."},
    {"role": "user", "content": USER_TEXT},
]


def _settings(**overrides) -> Settings:
    values = {
        "chat_max_history_messages": 10,
        "ollama_base_url": "http://ollama.test:11434",
        "ollama_model": "llama3.1:8b",
        "ollama_timeout_seconds": 120.0,
    }
    values.update(overrides)
    return Settings(**values)


def _client(handler) -> OllamaClient:
    transport = httpx.MockTransport(handler)
    return OllamaClient(_settings(), transport=transport)


def test_generate_sends_chat_request_and_returns_reply():
    captured: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        captured.append(request)
        return httpx.Response(
            200,
            json={
                "model": "llama3.1:8b",
                "message": {"role": "assistant", "content": "  Start clearly.  "},
                "done": True,
            },
        )

    reply = _client(handler).generate(messages=MESSAGES)

    assert reply.text == "Start clearly."
    assert reply.model == "llama3.1:8b"
    assert len(captured) == 1
    request = captured[0]
    assert str(request.url) == "http://ollama.test:11434/api/chat"
    body = json.loads(request.content)
    assert body["model"] == "llama3.1:8b"
    assert body["messages"] == MESSAGES
    assert body["stream"] is False
    assert body["options"] == {"temperature": 0.4, "num_predict": 1024}


def test_missing_config_raises_not_configured():
    client = OllamaClient(_settings(ollama_base_url=""))
    with pytest.raises(OllamaNotConfiguredError):
        client.generate(messages=MESSAGES)

    client = OllamaClient(_settings(ollama_model=""))
    with pytest.raises(OllamaNotConfiguredError):
        client.generate(messages=MESSAGES)


@pytest.mark.parametrize(
    "exc",
    [
        httpx.ReadTimeout("read timed out"),
        httpx.ConnectTimeout("connect timed out"),
    ],
)
def test_timeout_errors_map_to_ai_timeout(exc):
    def handler(_request: httpx.Request) -> httpx.Response:
        raise exc

    with pytest.raises(OllamaTimeoutError):
        _client(handler).generate(messages=MESSAGES)


def test_connect_error_maps_to_temporarily_unavailable():
    def handler(_request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("connection refused")

    with pytest.raises(OllamaUnavailableError):
        _client(handler).generate(messages=MESSAGES)


@pytest.mark.parametrize(
    "status_code, expected_error",
    [
        (429, OllamaQuotaError),
        (503, OllamaUnavailableError),
        (404, OllamaUpstreamError),
        (500, OllamaUpstreamError),
        (400, OllamaUpstreamError),
    ],
)
def test_http_errors_map_to_service_errors(status_code, expected_error):
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(status_code, json={"error": "failed"})

    with pytest.raises(expected_error):
        _client(handler).generate(messages=MESSAGES)


@pytest.mark.parametrize(
    "response",
    [
        httpx.Response(200, content=b"not json"),
        httpx.Response(200, json={"message": {"content": "   "}}),
        httpx.Response(200, json={"message": {}}),
        httpx.Response(200, json={}),
    ],
)
def test_invalid_or_empty_response_maps_to_upstream_error(response):
    def handler(_request: httpx.Request) -> httpx.Response:
        return response

    with pytest.raises(OllamaUpstreamError):
        _client(handler).generate(messages=MESSAGES)


def test_failure_log_is_safe_and_diagnostic(caplog):
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(500, json={"error": "model failed"})

    with caplog.at_level(logging.WARNING, logger="eureka.ai.ollama"):
        with pytest.raises(OllamaUpstreamError):
            _client(handler).generate(messages=MESSAGES)

    text = caplog.text
    assert "ollama.request.failed" in text
    assert "llama3.1:8b" in text
    assert "http_status=500" in text
    assert "elapsed_ms=" in text
    assert USER_TEXT not in text
    assert "Be helpful." not in text
