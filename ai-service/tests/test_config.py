"""Tests for configuration loading."""

from __future__ import annotations

import pytest

import config as config_module
from config import DEFAULT_GEMINI_MODEL, get_settings

_ENV_NAMES = (
    "GEMINI_MODEL",
    "GEMINI_API_KEY",
    "GEMINI_TIMEOUT_SECONDS",
    "CHAT_MAX_HISTORY_MESSAGES",
    "AI_INTERNAL_KEY",
)


@pytest.fixture
def env_dirs(monkeypatch, tmp_path):
    """Point the config loader at empty temp folders and clear related env vars."""
    root = tmp_path / "root"
    service = tmp_path / "service"
    root.mkdir()
    service.mkdir()
    monkeypatch.setattr(config_module, "REPO_ROOT", root)
    monkeypatch.setattr(config_module, "AI_SERVICE_DIR", service)
    for name in _ENV_NAMES:
        monkeypatch.delenv(name, raising=False)
    return root, service


def test_defaults(env_dirs):
    settings = get_settings()
    assert DEFAULT_GEMINI_MODEL == "gemini-3.5-flash-lite"
    assert settings.gemini_model == DEFAULT_GEMINI_MODEL
    assert settings.gemini_api_key == ""
    assert settings.gemini_timeout_seconds == 30.0
    assert settings.chat_max_history_messages == 10
    assert settings.ai_internal_key == ""


def test_env_overrides(env_dirs, monkeypatch):
    monkeypatch.setenv("GEMINI_MODEL", "custom-model")
    monkeypatch.setenv("GEMINI_TIMEOUT_SECONDS", "12")
    monkeypatch.setenv("CHAT_MAX_HISTORY_MESSAGES", "4")
    monkeypatch.setenv("AI_INTERNAL_KEY", "shared-secret")
    settings = get_settings()
    assert settings.gemini_model == "custom-model"
    assert settings.gemini_timeout_seconds == 12.0
    assert settings.chat_max_history_messages == 4
    assert settings.ai_internal_key == "shared-secret"


def test_invalid_numbers_fall_back(env_dirs, monkeypatch):
    monkeypatch.setenv("GEMINI_TIMEOUT_SECONDS", "abc")
    monkeypatch.setenv("CHAT_MAX_HISTORY_MESSAGES", "0")
    settings = get_settings()
    assert settings.gemini_timeout_seconds == 30.0
    assert settings.chat_max_history_messages == 10


def test_dotenv_files_fill_missing_values_without_overwriting(env_dirs):
    root, service = env_dirs
    (root / ".env").write_text(
        "GEMINI_API_KEY=root-key\nGEMINI_MODEL=root-model\n", encoding="utf-8"
    )
    (service / ".env").write_text(
        "GEMINI_MODEL=service-model\nGEMINI_TIMEOUT_SECONDS=20\n",
        encoding="utf-8",
    )
    settings = get_settings()
    assert settings.gemini_api_key == "root-key"
    # The root .env loads first, so the service file only fills missing values.
    assert settings.gemini_model == "root-model"
    assert settings.gemini_timeout_seconds == 20.0


def test_process_env_beats_dotenv_files(env_dirs, monkeypatch):
    root, service = env_dirs
    (root / ".env").write_text("GEMINI_MODEL=root-model\n", encoding="utf-8")
    (service / ".env").write_text(
        "GEMINI_MODEL=service-model\nGEMINI_TIMEOUT_SECONDS=20\n",
        encoding="utf-8",
    )
    monkeypatch.setenv("GEMINI_MODEL", "process-model")
    monkeypatch.setenv("GEMINI_TIMEOUT_SECONDS", "15")
    settings = get_settings()
    assert settings.gemini_model == "process-model"
    assert settings.gemini_timeout_seconds == 15.0
