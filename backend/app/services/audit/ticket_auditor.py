"""
Ticket Quality Audit Engine.
Scores ticket interactions against configurable criteria using LLM analysis.
"""

from typing import Optional, Dict, Any
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload

from app.models.ticket import Ticket, TicketMessage
from app.models.audit import TicketAuditScore
from app.models.user import User
from app.services.ai.llm_client import chat_completion_json
from app.services.ai.prompts import TICKET_AUDIT_SYSTEM, TICKET_AUDIT_USER
from app.core.logging import get_logger

logger = get_logger(__name__)


class TicketAuditor:
    """Evaluates ticket quality and produces explainable scores."""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def audit_ticket(self, ticket_id: UUID) -> TicketAuditScore:
        """Run full quality audit on a ticket. Returns persisted score."""
        # Fetch ticket with messages and agent info
        ticket = await self._get_ticket_with_messages(ticket_id)
        if not ticket:
            raise ValueError(f"Ticket {ticket_id} not found")

        agent = await self.db.get(User, ticket.agent_id) if ticket.agent_id else None
        agent_tier = agent.agent_tier.value if agent and agent.agent_tier else "l1_support"

        # Build conversation text for LLM
        conversation = self._format_conversation(ticket.messages)

        # Call LLM for scoring
        scores = await self._evaluate_quality(ticket, conversation, agent_tier)

        # Compute team benchmark
        team_avg = await self._get_team_average(agent) if agent else None

        # Persist the audit score
        audit_score = TicketAuditScore(
            ticket_id=ticket_id,
            agent_id=ticket.agent_id,
            overall_score=scores["overall_score"],
            greeting_score=scores["greeting_score"]["score"],
            compliance_score=scores["compliance_score"]["score"],
            accuracy_score=scores["accuracy_score"]["score"],
            response_time_score=scores["response_time_score"]["score"],
            empathy_score=scores["empathy_score"]["score"],
            clarity_score=scores["clarity_score"]["score"],
            resolution_score=scores["resolution_score"]["score"],
            closure_score=scores["closure_score"]["score"],
            score_explanations=scores,
            team_avg_score=team_avg,
        )

        # Check for existing score and replace if needed
        existing = await self.db.execute(
            select(TicketAuditScore).where(TicketAuditScore.ticket_id == ticket_id)
        )
        old = existing.scalar_one_or_none()
        if old:
            await self.db.delete(old)
            await self.db.flush()  # ensure DELETE is sent before INSERT

        self.db.add(audit_score)
        await self.db.flush()

        logger.info("ticket_audited", ticket_id=str(ticket_id), score=scores["overall_score"])
        return audit_score

    async def _get_ticket_with_messages(self, ticket_id: UUID) -> Optional[Ticket]:
        result = await self.db.execute(
            select(Ticket)
            .where(Ticket.id == ticket_id)
            .options(selectinload(Ticket.messages))
        )
        return result.scalar_one_or_none()

    def _format_conversation(self, messages) -> str:
        """Format messages into a readable conversation string."""
        lines = []
        for i, msg in enumerate(messages):
            sender = "Customer" if msg.sender_type == "customer" else "Agent"
            prefix = "[Internal Note] " if msg.is_internal_note else ""
            lines.append(f"[Message {i+1}] {sender}: {prefix}{msg.content}")
        return "\n\n".join(lines)

    async def _evaluate_quality(
        self, ticket: Ticket, conversation: str, agent_tier: str
    ) -> Dict[str, Any]:
        """Send conversation to LLM for quality scoring."""
        system_prompt = TICKET_AUDIT_SYSTEM.format(agent_tier=agent_tier)
        user_prompt = TICKET_AUDIT_USER.format(
            ticket_number=ticket.ticket_number,
            subject=ticket.subject,
            channel=ticket.channel.value if ticket.channel else "unknown",
            priority=ticket.priority.value if ticket.priority else "medium",
            conversation=conversation,
        )

        return await chat_completion_json(
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            temperature=0.1,
            max_tokens=4096,
        )

    async def _get_team_average(self, agent: User) -> Optional[float]:
        """Compute average score for the agent's team for benchmarking."""
        if not agent.team_id:
            return None

        result = await self.db.execute(
            select(func.avg(TicketAuditScore.overall_score))
            .join(User, TicketAuditScore.agent_id == User.id)
            .where(User.team_id == agent.team_id)
        )
        return result.scalar()

    async def bulk_audit(self, ticket_ids: list[UUID]) -> list[TicketAuditScore]:
        """Audit multiple tickets. Returns list of scores."""
        results = []
        for tid in ticket_ids:
            try:
                score = await self.audit_ticket(tid)
                results.append(score)
            except Exception as e:
                logger.error("bulk_audit_failed", ticket_id=str(tid), error=str(e))
        return results
