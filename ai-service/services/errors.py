"""Errors raised by AI service integrations.

Routers and the app map these errors to HTTP status codes. Other modules do not
need to know about the Gemini SDK.
"""

from __future__ import annotations


class AIServiceError(Exception):
    """Base class for AI provider errors."""

    status_code = 502
    code = "ai_upstream_error"


class GeminiNotConfiguredError(AIServiceError):
    status_code = 503
    code = "ai_not_configured"


class GeminiUnavailableError(AIServiceError):
    status_code = 503
    code = "ai_temporarily_unavailable"


class GeminiQuotaError(AIServiceError):
    status_code = 429
    code = "ai_quota_exceeded"


class GeminiTimeoutError(AIServiceError):
    status_code = 504
    code = "ai_timeout"


class GeminiUpstreamError(AIServiceError):
    status_code = 502
    code = "ai_upstream_error"
