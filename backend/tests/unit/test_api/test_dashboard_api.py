"""
Tests for Dashboard API endpoints.
"""

import pytest
from tests.conftest import make_auth_header


class TestDashboardEndpoints:
    @pytest.mark.asyncio
    async def test_overview_as_supervisor(self, client, supervisor_user):
        headers = make_auth_header(supervisor_user)
        response = await client.get("/api/v1/dashboard/overview", headers=headers)
        assert response.status_code == 200
        data = response.json()
        assert "total_tickets" in data
        assert "total_calls" in data
        assert "avg_ticket_score" in data

    @pytest.mark.asyncio
    async def test_overview_as_agent_forbidden(self, client, agent_user):
        headers = make_auth_header(agent_user)
        response = await client.get("/api/v1/dashboard/overview", headers=headers)
        assert response.status_code == 403

    @pytest.mark.asyncio
    async def test_leaderboard(self, client, supervisor_user):
        headers = make_auth_header(supervisor_user)
        response = await client.get("/api/v1/dashboard/leaderboard", headers=headers)
        assert response.status_code == 200
        assert isinstance(response.json(), list)

    @pytest.mark.asyncio
    async def test_leaderboard_bottom(self, client, supervisor_user):
        headers = make_auth_header(supervisor_user)
        response = await client.get("/api/v1/dashboard/leaderboard?bottom=true", headers=headers)
        assert response.status_code == 200

    @pytest.mark.asyncio
    async def test_escalation_trends(self, client, supervisor_user):
        headers = make_auth_header(supervisor_user)
        response = await client.get("/api/v1/dashboard/escalation-trends", headers=headers)
        assert response.status_code == 200
        assert isinstance(response.json(), list)

    @pytest.mark.asyncio
    async def test_compliance_heatmap(self, client, supervisor_user):
        headers = make_auth_header(supervisor_user)
        response = await client.get("/api/v1/dashboard/compliance-heatmap", headers=headers)
        assert response.status_code == 200

    @pytest.mark.asyncio
    async def test_sentiment_distribution(self, client, supervisor_user):
        headers = make_auth_header(supervisor_user)
        response = await client.get("/api/v1/dashboard/sentiment-distribution", headers=headers)
        assert response.status_code == 200
