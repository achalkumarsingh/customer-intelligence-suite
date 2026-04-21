"""
Tests for authentication API endpoints.
"""

import pytest
from tests.conftest import make_auth_header


class TestAuthRegister:
    @pytest.mark.asyncio
    async def test_register_success(self, client):
        response = await client.post("/api/v1/auth/register", json={
            "email": "newuser@test.com",
            "password": "secure123",
            "full_name": "New User",
            "role": "agent",
        })
        assert response.status_code == 201
        data = response.json()
        assert data["email"] == "newuser@test.com"
        assert data["full_name"] == "New User"
        assert data["role"] == "agent"

    @pytest.mark.asyncio
    async def test_register_duplicate_email(self, client, admin_user):
        response = await client.post("/api/v1/auth/register", json={
            "email": admin_user.email,
            "password": "secure123",
            "full_name": "Duplicate",
            "role": "agent",
        })
        assert response.status_code == 400
        assert "already registered" in response.json()["detail"]

    @pytest.mark.asyncio
    async def test_register_invalid_email(self, client):
        response = await client.post("/api/v1/auth/register", json={
            "email": "not-an-email",
            "password": "secure123",
            "full_name": "Bad Email",
            "role": "agent",
        })
        assert response.status_code == 422


class TestAuthLogin:
    @pytest.mark.asyncio
    async def test_login_success(self, client, admin_user):
        response = await client.post("/api/v1/auth/login", json={
            "email": admin_user.email,
            "password": "password123",
        })
        assert response.status_code == 200
        data = response.json()
        assert "access_token" in data
        assert "refresh_token" in data
        assert data["token_type"] == "bearer"

    @pytest.mark.asyncio
    async def test_login_wrong_password(self, client, admin_user):
        response = await client.post("/api/v1/auth/login", json={
            "email": admin_user.email,
            "password": "wrong_password",
        })
        assert response.status_code == 401

    @pytest.mark.asyncio
    async def test_login_nonexistent_user(self, client):
        response = await client.post("/api/v1/auth/login", json={
            "email": "nobody@test.com",
            "password": "password123",
        })
        assert response.status_code == 401


class TestAuthMe:
    @pytest.mark.asyncio
    async def test_get_me(self, client, admin_user):
        headers = make_auth_header(admin_user)
        response = await client.get("/api/v1/auth/me", headers=headers)
        assert response.status_code == 200
        assert response.json()["email"] == admin_user.email

    @pytest.mark.asyncio
    async def test_get_me_no_token(self, client):
        response = await client.get("/api/v1/auth/me")
        assert response.status_code == 403  # No auth header


class TestTokenRefresh:
    @pytest.mark.asyncio
    async def test_refresh_token(self, client, admin_user):
        # First login to get tokens
        login_resp = await client.post("/api/v1/auth/login", json={
            "email": admin_user.email,
            "password": "password123",
        })
        refresh_token = login_resp.json()["refresh_token"]

        # Use refresh token
        response = await client.post("/api/v1/auth/refresh", json={
            "refresh_token": refresh_token,
        })
        assert response.status_code == 200
        assert "access_token" in response.json()

    @pytest.mark.asyncio
    async def test_refresh_invalid_token(self, client):
        response = await client.post("/api/v1/auth/refresh", json={
            "refresh_token": "invalid.token.here",
        })
        assert response.status_code == 401
