"""Tests for configuration loading."""

from __future__ import annotations

import pytest

import config as config_module
from config import (
    DEFAULT_OLLAMA_BASE_URL,
    DEFAULT_OLLAMA_MODEL,
    DEFAULT_OLLAMA_TIMEOUT_SECONDS,
    get_settings,
)

_ENV_NAMES = (
    "OLLAMA_BASE_URL",
    "OLLAMA_MODEL",
    "OLLAMA_TIMEOUT_SECONDS",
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
    assert DEFAULT_OLLAMA_BASE_URL == "http://127.0.0.1:11434"
    assert DEFAULT_OLLAMA_MODEL == "llama3.1:8b"
    assert DEFAULT_OLLAMA_TIMEOUT_SECONDS == 120.0
    assert settings.ollama_base_url == DEFAULT_OLLAMA_BASE_URL
    assert settings.ollama_model == DEFAULT_OLLAMA_MODEL
    assert settings.ollama_timeout_seconds == 120.0
    assert settings.chat_max_history_messages == 10
    assert settings.ai_internal_key == ""


def test_env_overrides(env_dirs, monkeypatch):
    monkeypatch.setenv("OLLAMA_BASE_URL", "http://localhost:11435")
    monkeypatch.setenv("OLLAMA_MODEL", "custom-ollama-model")
    monkeypatch.setenv("OLLAMA_TIMEOUT_SECONDS", "60")
    monkeypatch.setenv("CHAT_MAX_HISTORY_MESSAGES", "4")
    monkeypatch.setenv("AI_INTERNAL_KEY", "shared-secret")
    settings = get_settings()
    assert settings.ollama_base_url == "http://localhost:11435"
    assert settings.ollama_model == "custom-ollama-model"
    assert settings.ollama_timeout_seconds == 60.0
    assert settings.chat_max_history_messages == 4
    assert settings.ai_internal_key == "shared-secret"


def test_invalid_numbers_fall_back(env_dirs, monkeypatch):
    monkeypatch.setenv("CHAT_MAX_HISTORY_MESSAGES", "0")
    settings = get_settings()
    assert settings.chat_max_history_messages == 10

    monkeypatch.setenv("OLLAMA_TIMEOUT_SECONDS", "abc")
    assert get_settings().ollama_timeout_seconds == 120.0

    monkeypatch.setenv("OLLAMA_TIMEOUT_SECONDS", "-5")
    assert get_settings().ollama_timeout_seconds == 120.0


def test_dotenv_files_fill_missing_values_without_overwriting(env_dirs):
    root, service = env_dirs
    (root / ".env").write_text(
        "OLLAMA_MODEL=root-ollama\n", encoding="utf-8"
    )
    (service / ".env").write_text(
        "OLLAMA_MODEL=service-ollama\nOLLAMA_TIMEOUT_SECONDS=45\n",
        encoding="utf-8",
    )
    settings = get_settings()
    # The root .env loads first, so the service file only fills missing values.
    assert settings.ollama_model == "root-ollama"
    assert settings.ollama_timeout_seconds == 45.0


def test_process_env_beats_dotenv_files(env_dirs, monkeypatch):
    root, service = env_dirs
    (root / ".env").write_text("OLLAMA_MODEL=root-ollama\n", encoding="utf-8")
    (service / ".env").write_text(
        "OLLAMA_MODEL=service-ollama\nOLLAMA_TIMEOUT_SECONDS=45\n",
        encoding="utf-8",
    )
    monkeypatch.setenv("OLLAMA_MODEL", "process-ollama")
    monkeypatch.setenv("OLLAMA_TIMEOUT_SECONDS", "90")
    settings = get_settings()
    assert settings.ollama_model == "process-ollama"
    assert settings.ollama_timeout_seconds == 90.0
