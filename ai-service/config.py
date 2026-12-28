"""Configuration for the AI service.

All secrets come from environment variables. The root `.env` is loaded from a
path relative to this file, so it works from any working directory. An optional
`ai-service/.env` can fill values that the root `.env` does not set. Variables
that already exist in the process environment always take precedence over both
files.
"""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

AI_SERVICE_DIR = Path(__file__).resolve().parent
REPO_ROOT = AI_SERVICE_DIR.parent

DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"
DEFAULT_TIMEOUT_SECONDS = 30.0
DEFAULT_MAX_HISTORY_MESSAGES = 10


def load_environment() -> None:
    """Load the root `.env`, then `ai-service/.env`, without overriding env vars."""
    load_dotenv(REPO_ROOT / ".env", override=False)
    load_dotenv(AI_SERVICE_DIR / ".env", override=False)


def _read_float(name: str, default: float) -> float:
    raw = os.getenv(name, "").strip()
    if not raw:
        return default
    try:
        value = float(raw)
    except ValueError:
        return default
    return value if value > 0 else default


def _read_positive_int(name: str, default: int) -> int:
    raw = os.getenv(name, "").strip()
    if not raw:
        return default
    try:
        value = int(raw)
    except ValueError:
        return default
    return value if value > 0 else default


@dataclass(frozen=True)
class Settings:
    gemini_api_key: str
    gemini_model: str
    gemini_timeout_seconds: float
    chat_max_history_messages: int
    ai_internal_key: str = ""


def get_settings() -> Settings:
    load_environment()
    model = os.getenv("GEMINI_MODEL", "").strip() or DEFAULT_GEMINI_MODEL
    return Settings(
        gemini_api_key=os.getenv("GEMINI_API_KEY", "").strip(),
        gemini_model=model,
        gemini_timeout_seconds=_read_float(
            "GEMINI_TIMEOUT_SECONDS", DEFAULT_TIMEOUT_SECONDS
        ),
        chat_max_history_messages=_read_positive_int(
            "CHAT_MAX_HISTORY_MESSAGES", DEFAULT_MAX_HISTORY_MESSAGES
        ),
        ai_internal_key=os.getenv("AI_INTERNAL_KEY", "").strip(),
    )
