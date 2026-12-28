"""Internal authentication for the AI service.

Express sends a shared secret in the `X-Internal-Key` header on every `/ai/*`
request. The header value must match the configured `AI_INTERNAL_KEY`.

If `AI_INTERNAL_KEY` is not configured, the service rejects every protected
request with 503. It never falls back to open access.
"""

from __future__ import annotations

import secrets

from fastapi import Header

from config import get_settings
from services.errors import AIServiceError

INTERNAL_KEY_HEADER = "X-Internal-Key"


class InternalAuthError(AIServiceError):
    status_code = 401
    code = "unauthorized"


class InternalKeyNotConfiguredError(AIServiceError):
    status_code = 503
    code = "ai_not_configured"


def require_internal_key(
    x_internal_key: str | None = Header(default=None, alias=INTERNAL_KEY_HEADER),
) -> None:
    """FastAPI dependency that protects all `/ai/*` routes."""
    configured_key = get_settings().ai_internal_key
    if not configured_key:
        raise InternalKeyNotConfiguredError(
            "AI_INTERNAL_KEY is not configured. The AI service cannot accept "
            "requests without it."
        )
    if not x_internal_key or not secrets.compare_digest(
        x_internal_key.encode("utf-8"), configured_key.encode("utf-8")
    ):
        raise InternalAuthError("Missing or invalid internal API key.")
