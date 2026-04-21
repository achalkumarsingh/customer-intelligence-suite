"""
Tests for User management API endpoints.
"""

import pytest
from tests.conftest import make_auth_header


class TestUserEndpoints:
    @pytest.mark.asyncio
    async def test_list_users_as_supervisor(self, client, supervisor_user, agent_user):
        headers = make_auth_header(supervisor_user)
        response = await client.get("/api/v1/users/", headers=headers)
        assert response.status_code == 200
        assert isinstance(response.json(), list)

    @pytest.mark.asyncio
    async def test_list_users_as_agent_forbidden(self, client, agent_user):
        headers = make_auth_header(agent_user)
        response = await client.get("/api/v1/users/", headers=headers)
        assert response.status_code == 403

    @pytest.mark.asyncio
    async def test_get_user_by_id(self, client, agent_user):
        headers = make_auth_header(agent_user)
        response = await client.get(f"/api/v1/users/{agent_user.id}", headers=headers)
        assert response.status_code == 200
        assert response.json()["email"] == agent_user.email

    @pytest.mark.asyncio
    async def test_get_nonexistent_user(self, client, agent_user):
        headers = make_auth_header(agent_user)
        response = await client.get(
            "/api/v1/users/00000000-0000-0000-0000-000000000000",
            headers=headers,
        )
        assert response.status_code == 404

    @pytest.mark.asyncio
    async def test_update_user_as_admin(self, client, admin_user, agent_user):
        headers = make_auth_header(admin_user)
        response = await client.patch(
            f"/api/v1/users/{agent_user.id}",
            json={"full_name": "Updated Agent Name"},
            headers=headers,
        )
        assert response.status_code == 200
        assert response.json()["full_name"] == "Updated Agent Name"

    @pytest.mark.asyncio
    async def test_update_user_as_agent_forbidden(self, client, agent_user):
        headers = make_auth_header(agent_user)
        response = await client.patch(
            f"/api/v1/users/{agent_user.id}",
            json={"full_name": "Hacked"},
            headers=headers,
        )
        assert response.status_code == 403

    @pytest.mark.asyncio
    async def test_filter_users_by_role(self, client, supervisor_user, agent_user):
        headers = make_auth_header(supervisor_user)
        response = await client.get("/api/v1/users/?role=agent", headers=headers)
        assert response.status_code == 200
        users = response.json()
        assert all(u["role"] == "agent" for u in users)


class TestTeamEndpoints:
    @pytest.mark.asyncio
    async def test_create_team_as_admin(self, client, admin_user):
        headers = make_auth_header(admin_user)
        response = await client.post("/api/v1/users/teams", json={
            "name": "New Team",
            "description": "A new support team",
        }, headers=headers)
        assert response.status_code == 201
        assert response.json()["name"] == "New Team"

    @pytest.mark.asyncio
    async def test_create_team_as_agent_forbidden(self, client, agent_user):
        headers = make_auth_header(agent_user)
        response = await client.post("/api/v1/users/teams", json={
            "name": "Unauthorized Team",
        }, headers=headers)
        assert response.status_code == 403

    @pytest.mark.asyncio
    async def test_list_teams(self, client, agent_user, team):
        headers = make_auth_header(agent_user)
        response = await client.get("/api/v1/users/teams/list", headers=headers)
        assert response.status_code == 200
        assert len(response.json()) >= 1
