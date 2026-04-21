"""
Tests for security utilities — password hashing and JWT tokens.
"""

import pytest
from datetime import timedelta

from app.core.security import (
    hash_password, verify_password,
    create_access_token, create_refresh_token, decode_token,
)


class TestPasswordHashing:
    def test_hash_and_verify(self):
        password = "secure_password_123"
        hashed = hash_password(password)

        assert hashed != password  # Not stored in plain text
        assert verify_password(password, hashed) is True

    def test_wrong_password(self):
        hashed = hash_password("correct_password")
        assert verify_password("wrong_password", hashed) is False

    def test_different_hashes_same_password(self):
        """Bcrypt should produce different hashes each time (salt)."""
        h1 = hash_password("same_password")
        h2 = hash_password("same_password")
        assert h1 != h2  # Different salts
        # But both should verify
        assert verify_password("same_password", h1) is True
        assert verify_password("same_password", h2) is True


class TestJWTTokens:
    def test_create_and_decode_access_token(self):
        data = {"sub": "user-123", "role": "agent"}
        token = create_access_token(data)
        decoded = decode_token(token)

        assert decoded is not None
        assert decoded["sub"] == "user-123"
        assert decoded["role"] == "agent"
        assert decoded["type"] == "access"

    def test_create_and_decode_refresh_token(self):
        data = {"sub": "user-456"}
        token = create_refresh_token(data)
        decoded = decode_token(token)

        assert decoded is not None
        assert decoded["sub"] == "user-456"
        assert decoded["type"] == "refresh"

    def test_expired_token(self):
        data = {"sub": "user-789"}
        token = create_access_token(data, expires_delta=timedelta(seconds=-1))
        decoded = decode_token(token)
        assert decoded is None  # Expired token returns None

    def test_invalid_token(self):
        decoded = decode_token("not.a.valid.token")
        assert decoded is None

    def test_tampered_token(self):
        data = {"sub": "user-123"}
        token = create_access_token(data)
        # Tamper with the token
        tampered = token[:-5] + "XXXXX"
        decoded = decode_token(tampered)
        assert decoded is None

    def test_custom_expiry(self):
        data = {"sub": "user-123"}
        token = create_access_token(data, expires_delta=timedelta(hours=2))
        decoded = decode_token(token)
        assert decoded is not None
        assert decoded["sub"] == "user-123"
