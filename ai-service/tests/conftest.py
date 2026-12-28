"""Shared test configuration."""

from __future__ import annotations

import pytest

TEST_INTERNAL_KEY = "test-internal-key"


@pytest.fixture(autouse=True)
def set_test_internal_key(monkeypatch):
    """Give every test a configured internal key."""
    monkeypatch.setenv("AI_INTERNAL_KEY", TEST_INTERNAL_KEY)
