"""
Tests for Call API endpoints.
"""

import pytest
from tests.conftest import make_auth_header


class TestCallCRUD:
    @pytest.mark.asyncio
    async def test_create_call(self, client, agent_user, customer):
        headers = make_auth_header(agent_user)
        response = await client.post("/api/v1/calls/", json={
            "call_type": "support",
            "customer_id": str(customer.id),
            "agent_id": str(agent_user.id),
            "duration_seconds": 180,
        }, headers=headers)
        assert response.status_code == 201
        data = response.json()
        assert data["call_type"] == "support"
        assert data["call_reference"].startswith("CALL-")

    @pytest.mark.asyncio
    async def test_list_calls(self, client, agent_user, sample_call):
        headers = make_auth_header(agent_user)
        response = await client.get("/api/v1/calls/", headers=headers)
        assert response.status_code == 200
        data = response.json()
        assert data["total"] >= 1

    @pytest.mark.asyncio
    async def test_get_call(self, client, agent_user, sample_call):
        headers = make_auth_header(agent_user)
        response = await client.get(f"/api/v1/calls/{sample_call.id}", headers=headers)
        assert response.status_code == 200
        assert response.json()["call_reference"] == sample_call.call_reference

    @pytest.mark.asyncio
    async def test_get_call_not_found(self, client, agent_user):
        headers = make_auth_header(agent_user)
        response = await client.get(
            "/api/v1/calls/00000000-0000-0000-0000-000000000000",
            headers=headers,
        )
        assert response.status_code == 404

    @pytest.mark.asyncio
    async def test_filter_calls_by_agent(self, client, agent_user, sample_call):
        headers = make_auth_header(agent_user)
        response = await client.get(
            f"/api/v1/calls/?agent_id={agent_user.id}",
            headers=headers,
        )
        assert response.status_code == 200

    @pytest.mark.asyncio
    async def test_no_auth_rejected(self, client):
        response = await client.get("/api/v1/calls/")
        assert response.status_code == 403
