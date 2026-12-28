"""Single wrapper around the Gemini API.

All Gemini calls go through this module. It applies a timeout, makes one attempt
per request (no retries on quota errors), with one exception: a Gemini 503
(high demand / unavailable) gets one retry after a short backoff. It logs safe
diagnostics and converts SDK errors into service errors with clear HTTP status
codes.

Logs never include the API key, user messages or request bodies.
"""

from __future__ import annotations

import logging
import time
from dataclasses import dataclass
from functools import lru_cache
from typing import Any

import httpx
from google import genai
from google.genai import errors, types

from config import Settings, get_settings
from services.errors import (
    GeminiNotConfiguredError,
    GeminiQuotaError,
    GeminiTimeoutError,
    GeminiUnavailableError,
    GeminiUpstreamError,
)

logger = logging.getLogger("eureka.ai.gemini")

# A Gemini 503 gets one retry after this short backoff. 500 ms is the base
# delay; there is only one retry, so the wait is a single 500 ms sleep.
UNAVAILABLE_RETRY_DELAY_SECONDS = 0.5
MAX_UNAVAILABLE_ATTEMPTS = 2

TEMPORARILY_UNAVAILABLE_MESSAGE = (
    "The AI service is temporarily unavailable because of high demand. "
    "Please try again in a moment."
)

# The SDK can use either httpx or httpx2 as its HTTP client. Catch timeout
# errors from both so a client-side timeout maps to 504 ai_timeout.
_TIMEOUT_EXCEPTIONS: tuple[type[BaseException], ...] = (
    TimeoutError,
    httpx.TimeoutException,
)
try:
    import httpx2
except ImportError:  # pragma: no cover - httpx2 ships with current SDK
    pass
else:
    _TIMEOUT_EXCEPTIONS = _TIMEOUT_EXCEPTIONS + (httpx2.TimeoutException,)


@dataclass(frozen=True)
class GeminiReply:
    text: str
    model: str


class GeminiClient:
    """Thin wrapper that sends one content request to Gemini."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._client: genai.Client | None = None

    @property
    def model(self) -> str:
        return self._settings.gemini_model

    def _get_sdk_client(self) -> genai.Client:
        if not self._settings.gemini_api_key:
            raise GeminiNotConfiguredError(
                "GEMINI_API_KEY is not configured. Add it to the root .env or "
                "ai-service/.env file."
            )
        if self._client is None:
            timeout_ms = int(self._settings.gemini_timeout_seconds * 1000)
            self._client = genai.Client(
                api_key=self._settings.gemini_api_key,
                http_options=types.HttpOptions(timeout=timeout_ms),
            )
        return self._client

    def generate(
        self,
        *,
        system_instruction: str,
        contents: list[types.Content],
        temperature: float = 0.4,
        max_output_tokens: int = 1024,
        response_mime_type: str | None = None,
        response_schema: Any | None = None,
    ) -> GeminiReply:
        """Generate one reply.

        Makes one API attempt. A Gemini 503 gets one more attempt after a
        short backoff. Other errors are not retried. Optional
        `response_mime_type` and `response_schema` enable structured JSON
        replies.
        """
        client = self._get_sdk_client()
        config_kwargs: dict[str, Any] = {
            "system_instruction": system_instruction,
            "temperature": temperature,
            "max_output_tokens": max_output_tokens,
        }
        if response_mime_type is not None:
            config_kwargs["response_mime_type"] = response_mime_type
        if response_schema is not None:
            config_kwargs["response_schema"] = response_schema
        attempt = 0
        while True:
            attempt += 1
            started = time.perf_counter()
            try:
                response = client.models.generate_content(
                    model=self.model,
                    contents=contents,
                    config=types.GenerateContentConfig(**config_kwargs),
                )
                break
            except errors.APIError as exc:
                status = _status_code_of(exc)
                if (
                    status == 503
                    and attempt < MAX_UNAVAILABLE_ATTEMPTS
                ):
                    delay_ms = int(UNAVAILABLE_RETRY_DELAY_SECONDS * 1000)
                    logger.warning(
                        "gemini.request.retry model=%s attempt=%d delay_ms=%d "
                        "http_status=%s provider_status=%s",
                        self.model,
                        attempt,
                        delay_ms,
                        status,
                        getattr(exc, "status", None),
                    )
                    time.sleep(UNAVAILABLE_RETRY_DELAY_SECONDS)
                    continue
                self._log_failure(exc, started)
                raise _map_api_error(exc) from exc
            except _TIMEOUT_EXCEPTIONS as exc:
                self._log_failure(exc, started)
                raise GeminiTimeoutError(
                    "The AI provider did not respond in time. Try again later."
                ) from exc
            except Exception as exc:  # Network or SDK failure
                self._log_failure(exc, started)
                raise GeminiUpstreamError(
                    "The AI provider failed to answer. Try again later."
                ) from exc

        text = (getattr(response, "text", None) or "").strip()
        if not text:
            logger.warning(
                "gemini.request.empty_response model=%s elapsed_ms=%d",
                self.model,
                _elapsed_ms(started),
            )
            raise GeminiUpstreamError("The AI provider returned an empty answer.")
        logger.debug(
            "gemini.request.ok model=%s elapsed_ms=%d reply_chars=%d",
            self.model,
            _elapsed_ms(started),
            len(text),
        )
        return GeminiReply(text=text, model=self.model)

    def _log_failure(self, exc: BaseException, started: float) -> None:
        """Log a safe diagnostic record. No key, user text or request body."""
        http_status = None
        provider_status = None
        if isinstance(exc, errors.APIError):
            http_status = _status_code_of(exc)
            provider_status = getattr(exc, "status", None)
            message = getattr(exc, "message", None) or str(exc)
        else:
            message = str(exc)
        logger.warning(
            "gemini.request.failed model=%s elapsed_ms=%d error_type=%s "
            "http_status=%s provider_status=%s message=%r",
            self.model,
            _elapsed_ms(started),
            type(exc).__name__,
            http_status,
            provider_status,
            _safe_message(message, self._settings.gemini_api_key),
        )


def _elapsed_ms(started: float) -> int:
    return int((time.perf_counter() - started) * 1000)


def _safe_message(message: str, api_key: str) -> str:
    """Remove the API key if it appears, and limit the length."""
    text = str(message)
    if api_key:
        text = text.replace(api_key, "[REDACTED]")
    return text[:300]


def _status_code_of(exc: errors.APIError) -> int | None:
    code: Any = getattr(exc, "code", None)
    if isinstance(code, int):
        return code
    response = getattr(exc, "response", None)
    status = getattr(response, "status_code", None)
    return status if isinstance(status, int) else None


def _is_invalid_key_error(exc: errors.APIError, status: int | None) -> bool:
    if status in (401, 403):
        return True
    if status != 400:
        return False
    parts = [
        getattr(exc, "message", "") or "",
        getattr(exc, "status", "") or "",
        str(getattr(exc, "details", "") or ""),
    ]
    text = " ".join(str(part) for part in parts).lower()
    return "api_key_invalid" in text or "api key not valid" in text


def _map_api_error(exc: errors.APIError) -> Exception:
    status = _status_code_of(exc)
    if status == 503:
        return GeminiUnavailableError(TEMPORARILY_UNAVAILABLE_MESSAGE)
    if status == 429:
        return GeminiQuotaError(
            "The AI provider rate limit or quota was reached. Try again later."
        )
    if status in (408, 504):
        return GeminiTimeoutError(
            "The AI provider did not respond in time. Try again later."
        )
    if _is_invalid_key_error(exc, status):
        return GeminiNotConfiguredError(
            "The AI provider rejected the configured credentials."
        )
    if status == 404:
        return GeminiUpstreamError(
            "The configured Gemini model is not available to this API key."
        )
    return GeminiUpstreamError("The AI provider failed to answer. Try again later.")


@lru_cache(maxsize=1)
def get_gemini_client() -> GeminiClient:
    """Return the shared Gemini client. Used as a FastAPI dependency."""
    return GeminiClient(get_settings())
