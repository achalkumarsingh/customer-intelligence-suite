"""
Customer Intent & Issue Intelligence.
Detects intent, escalation risk, repeat issues, and SLA breach risk.
"""

from typing import Optional, Dict, Any
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.models.ticket import Ticket, TicketMessage, CustomerIntent
from app.models.customer import Customer
from app.services.ai.llm_client import chat_completion_json
from app.services.ai.prompts import INTENT_DETECTION_SYSTEM
from app.core.logging import get_logger

logger = get_logger(__name__)


class IntentDetector:
    """Classifies customer intent and detects risk signals."""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def detect_intent(self, ticket_id: UUID) -> Dict[str, Any]:
        """Analyze ticket and update with detected intent and risk signals."""
        ticket = await self.db.get(Ticket, ticket_id)
        if not ticket:
            raise ValueError(f"Ticket {ticket_id} not found")

        # Load messages
        msg_result = await self.db.execute(
            select(TicketMessage)
            .where(TicketMessage.ticket_id == ticket_id)
            .order_by(TicketMessage.created_at)
        )
        messages = msg_result.scalars().all()

        # Build conversation for LLM
        conversation = "\n".join(
            f"{'Customer' if m.sender_type == 'customer' else 'Agent'}: {m.content}"
            for m in messages
        )

        # Check if repeat customer
        is_repeat = await self._check_repeat_issue(ticket)

        # Check if high-value customer
        is_high_value = await self._check_high_value(ticket.customer_id)

        # LLM intent detection
        result = await chat_completion_json(
            messages=[
                {"role": "system", "content": INTENT_DETECTION_SYSTEM},
                {"role": "user", "content": f"Subject: {ticket.subject}\n\n{conversation}"},
            ],
            temperature=0.1,
        )

        # Map string intent to enum
        intent_map = {v.value: v for v in CustomerIntent}
        detected_intent = intent_map.get(result.get("primary_intent"), CustomerIntent.OTHER)

        # Update ticket with detected fields
        ticket.detected_intent = detected_intent
        ticket.escalation_risk = result.get("escalation_risk", 0.0)
        ticket.is_repeat_issue = result.get("is_repeat_issue", False) or is_repeat
        ticket.is_high_value_customer = is_high_value
        ticket.sla_breach_risk = result.get("sla_breach_risk", 0.0)
        ticket.tags = result.get("tags", [])

        await self.db.flush()
        logger.info("intent_detected", ticket_id=str(ticket_id), intent=detected_intent.value)

        return result

    async def _check_repeat_issue(self, ticket: Ticket) -> bool:
        """Check if customer has raised similar issues before."""
        result = await self.db.execute(
            select(func.count(Ticket.id))
            .where(
                Ticket.customer_id == ticket.customer_id,
                Ticket.id != ticket.id,
            )
        )
        prior_count = result.scalar() or 0
        return prior_count > 0

    async def _check_high_value(self, customer_id: UUID) -> bool:
        """Check if customer is flagged as high-value."""
        customer = await self.db.get(Customer, customer_id)
        if not customer:
            return False
        return customer.is_high_value or customer.account_tier in ("premium", "enterprise")
