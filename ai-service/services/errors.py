"""Errors raised by AI service integrations.

Routers and the app map these errors to HTTP status codes.
"""

from __future__ import annotations


class AIServiceError(Exception):
    """Base class for AI provider errors."""

    status_code = 502
    code = "ai_upstream_error"


class OllamaNotConfiguredError(AIServiceError):
    status_code = 503
    code = "ai_not_configured"


class OllamaUnavailableError(AIServiceError):
    status_code = 503
    code = "ai_temporarily_unavailable"


class OllamaQuotaError(AIServiceError):
    status_code = 429
    code = "ai_quota_exceeded"


class OllamaTimeoutError(AIServiceError):
    status_code = 504
    code = "ai_timeout"


class OllamaUpstreamError(AIServiceError):
    status_code = 502
    code = "ai_upstream_error"
