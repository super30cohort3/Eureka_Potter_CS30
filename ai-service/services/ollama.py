"""Single wrapper around the local Ollama chat API.

All Ollama calls go through this module. It applies a timeout, makes one
attempt per request, logs safe diagnostics, and converts HTTP and network
errors into service errors with clear HTTP status codes.

Logs never include user messages or request bodies.
"""

from __future__ import annotations

import logging
import time
from dataclasses import dataclass
from functools import lru_cache

import httpx

from config import Settings, get_settings
from services.errors import (
    OllamaNotConfiguredError,
    OllamaQuotaError,
    OllamaTimeoutError,
    OllamaUnavailableError,
    OllamaUpstreamError,
)

logger = logging.getLogger("eureka.ai.ollama")

TEMPORARILY_UNAVAILABLE_MESSAGE = (
    "The AI service is temporarily unavailable. Please try again in a moment."
)


@dataclass(frozen=True)
class OllamaReply:
    text: str
    model: str


class OllamaClient:
    """Thin wrapper that sends one chat request to Ollama."""

    def __init__(
        self,
        settings: Settings,
        *,
        transport: httpx.BaseTransport | None = None,
    ) -> None:
        self._settings = settings
        self._transport = transport

    @property
    def model(self) -> str:
        return self._settings.ollama_model

    def _endpoint(self) -> str:
        base_url = self._settings.ollama_base_url.strip().rstrip("/")
        model = self._settings.ollama_model.strip()
        if not base_url or not model:
            raise OllamaNotConfiguredError(
                "OLLAMA_BASE_URL and OLLAMA_MODEL must be configured. Add them "
                "to the root .env or ai-service/.env file."
            )
        return f"{base_url}/api/chat"

    def generate(
        self,
        *,
        messages: list[dict[str, str]],
        temperature: float = 0.4,
        max_output_tokens: int = 1024,
    ) -> OllamaReply:
        """Generate one reply. Makes exactly one Ollama call."""
        endpoint = self._endpoint()
        payload = {
            "model": self._settings.ollama_model.strip(),
            "messages": messages,
            "stream": False,
            "options": {
                "temperature": temperature,
                "num_predict": max_output_tokens,
            },
        }
        started = time.perf_counter()
        try:
            with httpx.Client(
                timeout=self._settings.ollama_timeout_seconds,
                transport=self._transport,
            ) as client:
                response = client.post(endpoint, json=payload)
        except httpx.TimeoutException as exc:
            self._log_failure(exc, started)
            raise OllamaTimeoutError(
                "The AI provider did not respond in time. Try again later."
            ) from exc
        except httpx.ConnectError as exc:
            self._log_failure(exc, started)
            raise OllamaUnavailableError(TEMPORARILY_UNAVAILABLE_MESSAGE) from exc
        except httpx.HTTPError as exc:
            self._log_failure(exc, started)
            raise OllamaUpstreamError(
                "The AI provider failed to answer. Try again later."
            ) from exc
        except Exception as exc:  # Unexpected client failure
            self._log_failure(exc, started)
            raise OllamaUpstreamError(
                "The AI provider failed to answer. Try again later."
            ) from exc

        if response.status_code >= 400:
            self._log_http_failure(response.status_code, started)
            raise _map_http_error(response.status_code)

        try:
            data = response.json()
        except ValueError as exc:
            logger.warning(
                "ollama.response.invalid_json model=%s elapsed_ms=%d",
                self.model,
                _elapsed_ms(started),
            )
            raise OllamaUpstreamError(
                "The AI provider returned an invalid answer."
            ) from exc

        message = data.get("message") if isinstance(data, dict) else None
        content = message.get("content") if isinstance(message, dict) else None
        text = content.strip() if isinstance(content, str) else ""
        if not text:
            logger.warning(
                "ollama.request.empty_response model=%s elapsed_ms=%d",
                self.model,
                _elapsed_ms(started),
            )
            raise OllamaUpstreamError("The AI provider returned an empty answer.")

        logger.debug(
            "ollama.request.ok model=%s elapsed_ms=%d reply_chars=%d",
            self.model,
            _elapsed_ms(started),
            len(text),
        )
        return OllamaReply(text=text, model=self.model)

    def _log_failure(self, exc: BaseException, started: float) -> None:
        """Log a safe diagnostic record. No user text or request body."""
        logger.warning(
            "ollama.request.failed model=%s elapsed_ms=%d error_type=%s "
            "message=%r",
            self.model,
            _elapsed_ms(started),
            type(exc).__name__,
            str(exc)[:300],
        )

    def _log_http_failure(self, status_code: int, started: float) -> None:
        logger.warning(
            "ollama.request.failed model=%s elapsed_ms=%d http_status=%s",
            self.model,
            _elapsed_ms(started),
            status_code,
        )


def _elapsed_ms(started: float) -> int:
    return int((time.perf_counter() - started) * 1000)


def _map_http_error(status_code: int) -> Exception:
    if status_code == 429:
        return OllamaQuotaError(
            "The AI provider rate limit or quota was reached. Try again later."
        )
    if status_code == 503:
        return OllamaUnavailableError(TEMPORARILY_UNAVAILABLE_MESSAGE)
    if status_code == 404:
        return OllamaUpstreamError(
            "The configured Ollama model is not available."
        )
    return OllamaUpstreamError("The AI provider failed to answer. Try again later.")


@lru_cache(maxsize=1)
def get_ollama_client() -> OllamaClient:
    """Return the shared Ollama client. Used as a FastAPI dependency."""
    return OllamaClient(get_settings())
