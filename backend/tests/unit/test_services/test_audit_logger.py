"""
Tests for audit logging utility.
"""

import pytest
from uuid import uuid4
from sqlalchemy import select

from app.utils.audit_logger import log_action
from app.models.audit_log import AuditLog


class TestAuditLogger:
    @pytest.mark.asyncio
    async def test_log_action(self, db_session):
        user_id = uuid4()
        entry = await log_action(
            db=db_session,
            action="ticket.created",
            resource_type="ticket",
            resource_id="ticket-123",
            user_id=user_id,
            details={"subject": "Test ticket"},
            ip_address="127.0.0.1",
        )

        assert entry.id is not None
        assert entry.action == "ticket.created"
        assert entry.resource_type == "ticket"
        assert entry.resource_id == "ticket-123"
        assert entry.user_id == user_id
        assert entry.details["subject"] == "Test ticket"

    @pytest.mark.asyncio
    async def test_log_system_action(self, db_session):
        """System actions have no user_id."""
        entry = await log_action(
            db=db_session,
            action="system.startup",
            resource_type="system",
            details={"version": "1.0.0"},
        )

        assert entry.user_id is None
        assert entry.action == "system.startup"

    @pytest.mark.asyncio
    async def test_log_persists(self, db_session):
        await log_action(db_session, "test.action", "test", "res-1")
        await log_action(db_session, "test.action", "test", "res-2")

        result = await db_session.execute(
            select(AuditLog).where(AuditLog.action == "test.action")
        )
        logs = result.scalars().all()
        assert len(logs) == 2
