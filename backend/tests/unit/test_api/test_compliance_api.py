"""
Tests for Compliance API endpoints.
"""

import pytest
from app.models.compliance import ComplianceFlag, ComplianceFlagType, ComplianceSeverity
from tests.conftest import make_auth_header


class TestComplianceEndpoints:
    @pytest.mark.asyncio
    async def test_list_flags_empty(self, client, supervisor_user):
        headers = make_auth_header(supervisor_user)
        response = await client.get("/api/v1/compliance/flags", headers=headers)
        assert response.status_code == 200
        assert isinstance(response.json(), list)

    @pytest.mark.asyncio
    async def test_list_flags_with_data(self, client, supervisor_user, db_session, sample_ticket, agent_user):
        # Create a compliance flag
        flag = ComplianceFlag(
            ticket_id=sample_ticket.id,
            agent_id=agent_user.id,
            flag_type=ComplianceFlagType.POLICY_VIOLATION,
            severity=ComplianceSeverity.HIGH,
            description="Agent offered unauthorized discount",
            evidence="I can give you 50% off",
        )
        db_session.add(flag)
        await db_session.flush()

        headers = make_auth_header(supervisor_user)
        response = await client.get("/api/v1/compliance/flags", headers=headers)
        assert response.status_code == 200
        flags = response.json()
        assert len(flags) >= 1

    @pytest.mark.asyncio
    async def test_resolve_flag(self, client, supervisor_user, db_session, sample_ticket, agent_user):
        flag = ComplianceFlag(
            ticket_id=sample_ticket.id,
            agent_id=agent_user.id,
            flag_type=ComplianceFlagType.MISSING_DISCLOSURE,
            severity=ComplianceSeverity.MEDIUM,
            description="Missing privacy notice",
        )
        db_session.add(flag)
        await db_session.flush()

        headers = make_auth_header(supervisor_user)
        response = await client.patch(
            f"/api/v1/compliance/flags/{flag.id}/resolve",
            json={"resolution_notes": "Discussed with agent, training scheduled."},
            headers=headers,
        )
        assert response.status_code == 200
        assert response.json()["is_resolved"] is True

    @pytest.mark.asyncio
    async def test_compliance_report(self, client, supervisor_user):
        headers = make_auth_header(supervisor_user)
        response = await client.get("/api/v1/compliance/report", headers=headers)
        assert response.status_code == 200
        data = response.json()
        assert "total_flags" in data
        assert "by_severity" in data
        assert "unresolved_count" in data

    @pytest.mark.asyncio
    async def test_agent_cannot_access_compliance(self, client, agent_user):
        headers = make_auth_header(agent_user)
        response = await client.get("/api/v1/compliance/flags", headers=headers)
        assert response.status_code == 403
