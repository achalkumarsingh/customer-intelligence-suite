"""
Tests for Ticket and TicketMessage models.
"""

import pytest
from sqlalchemy import select

from app.models.ticket import (
    Ticket, TicketMessage, TicketChannel, TicketStatus,
    TicketPriority, CustomerIntent,
)


class TestTicketModel:
    @pytest.mark.asyncio
    async def test_create_ticket(self, db_session, customer, agent_user):
        ticket = Ticket(
            ticket_number="TKT-TEST-9999",
            subject="Test ticket",
            description="Test description",
            channel=TicketChannel.EMAIL,
            status=TicketStatus.OPEN,
            priority=TicketPriority.LOW,
            customer_id=customer.id,
            agent_id=agent_user.id,
        )
        db_session.add(ticket)
        await db_session.flush()

        assert ticket.id is not None
        assert ticket.ticket_number == "TKT-TEST-9999"
        assert ticket.status == TicketStatus.OPEN
        assert ticket.escalation_risk is None
        assert ticket.tags == []

    @pytest.mark.asyncio
    async def test_ticket_channels(self):
        assert TicketChannel.EMAIL.value == "email"
        assert TicketChannel.CHAT.value == "chat"
        assert TicketChannel.PHONE.value == "phone"

    @pytest.mark.asyncio
    async def test_ticket_with_ai_fields(self, db_session, sample_ticket):
        sample_ticket.detected_intent = CustomerIntent.TECHNICAL_ISSUE
        sample_ticket.escalation_risk = 0.8
        sample_ticket.is_repeat_issue = True
        sample_ticket.sla_breach_risk = 0.3
        sample_ticket.tags = ["password", "authentication"]
        await db_session.flush()

        assert sample_ticket.detected_intent == CustomerIntent.TECHNICAL_ISSUE
        assert sample_ticket.escalation_risk == 0.8
        assert sample_ticket.is_repeat_issue is True


class TestTicketMessageModel:
    @pytest.mark.asyncio
    async def test_create_message(self, db_session, sample_ticket):
        msg = TicketMessage(
            ticket_id=sample_ticket.id,
            sender_type="customer",
            content="This is a test message",
            content_masked="This is a test message",
        )
        db_session.add(msg)
        await db_session.flush()

        assert msg.id is not None
        assert msg.sender_type == "customer"
        assert msg.is_internal_note is False

    @pytest.mark.asyncio
    async def test_internal_note(self, db_session, sample_ticket):
        note = TicketMessage(
            ticket_id=sample_ticket.id,
            sender_type="agent",
            content="Internal: Customer seems frustrated",
            is_internal_note=True,
        )
        db_session.add(note)
        await db_session.flush()

        assert note.is_internal_note is True
