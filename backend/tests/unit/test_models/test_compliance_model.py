"""
Tests for Compliance models.
"""

import pytest
from app.models.compliance import ComplianceFlag, ComplianceFlagType, ComplianceSeverity


class TestComplianceFlagModel:
    @pytest.mark.asyncio
    async def test_create_flag(self, db_session, sample_ticket, agent_user):
        flag = ComplianceFlag(
            ticket_id=sample_ticket.id,
            agent_id=agent_user.id,
            flag_type=ComplianceFlagType.POLICY_VIOLATION,
            severity=ComplianceSeverity.HIGH,
            description="Test violation",
            evidence="The offending text",
            evidence_location="message_2",
        )
        db_session.add(flag)
        await db_session.flush()

        assert flag.id is not None
        assert flag.flag_type == ComplianceFlagType.POLICY_VIOLATION
        assert flag.severity == ComplianceSeverity.HIGH
        assert flag.is_resolved is False

    @pytest.mark.asyncio
    async def test_resolve_flag(self, db_session, sample_ticket, agent_user, supervisor_user):
        flag = ComplianceFlag(
            ticket_id=sample_ticket.id,
            agent_id=agent_user.id,
            flag_type=ComplianceFlagType.PII_EXPOSURE,
            severity=ComplianceSeverity.CRITICAL,
            description="PII leaked in response",
        )
        db_session.add(flag)
        await db_session.flush()

        flag.is_resolved = True
        flag.resolved_by = supervisor_user.id
        flag.resolution_notes = "Agent retrained on PII handling."
        await db_session.flush()

        assert flag.is_resolved is True
        assert flag.resolved_by == supervisor_user.id

    @pytest.mark.asyncio
    async def test_flag_types(self):
        assert ComplianceFlagType.MISSING_DISCLOSURE.value == "missing_disclosure"
        assert ComplianceFlagType.PII_EXPOSURE.value == "pii_exposure"
        assert ComplianceFlagType.SLA_BREACH.value == "sla_breach"

    @pytest.mark.asyncio
    async def test_severity_levels(self):
        assert ComplianceSeverity.LOW.value == "low"
        assert ComplianceSeverity.CRITICAL.value == "critical"
