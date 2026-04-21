"""
Tests for configuration module.
"""

import pytest
from app.core.config import Settings


class TestConfig:
    def test_default_settings(self):
        s = Settings(
            DATABASE_URL="postgresql+asyncpg://test:test@localhost/test",
            DATABASE_URL_SYNC="postgresql+psycopg2://test:test@localhost/test",
        )
        assert s.APP_NAME == "support-intelligence-platform"
        assert s.DEBUG is True
        assert s.JWT_ALGORITHM == "HS256"

    def test_allowed_origins_list(self):
        s = Settings(
            ALLOWED_ORIGINS="http://localhost:3000,http://localhost:5173",
            DATABASE_URL="postgresql+asyncpg://test:test@localhost/test",
            DATABASE_URL_SYNC="postgresql+psycopg2://test:test@localhost/test",
        )
        origins = s.allowed_origins_list
        assert len(origins) == 2
        assert "http://localhost:3000" in origins
        assert "http://localhost:5173" in origins

    def test_pii_entities_list(self):
        s = Settings(
            PII_ENTITIES="EMAIL_ADDRESS,PHONE_NUMBER,CREDIT_CARD",
            DATABASE_URL="postgresql+asyncpg://test:test@localhost/test",
            DATABASE_URL_SYNC="postgresql+psycopg2://test:test@localhost/test",
        )
        entities = s.pii_entities_list
        assert "EMAIL_ADDRESS" in entities
        assert "PHONE_NUMBER" in entities

    def test_is_production(self):
        s = Settings(
            APP_ENV="production",
            DATABASE_URL="postgresql+asyncpg://test:test@localhost/test",
            DATABASE_URL_SYNC="postgresql+psycopg2://test:test@localhost/test",
        )
        assert s.is_production is True

    def test_is_not_production(self):
        s = Settings(
            APP_ENV="development",
            DATABASE_URL="postgresql+asyncpg://test:test@localhost/test",
            DATABASE_URL_SYNC="postgresql+psycopg2://test:test@localhost/test",
        )
        assert s.is_production is False
