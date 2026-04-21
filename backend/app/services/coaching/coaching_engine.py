"""
Agent Coaching & Feedback Engine.
Generates personalized coaching insights from audit data.
"""

from typing import Optional, List, Dict, Any
from uuid import UUID
from datetime import datetime, timezone, timedelta

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_

from app.models.user import User
from app.models.audit import TicketAuditScore, CallAuditScore
from app.models.coaching import CoachingNote, AgentPerformanceSummary, CoachingCategory
from app.models.compliance import ComplianceFlag
from app.models.ticket import Ticket
from app.services.ai.llm_client import chat_completion_json
from app.services.ai.prompts import COACHING_SYSTEM
from app.core.logging import get_logger

logger = get_logger(__name__)

CATEGORY_MAP = {v.value: v for v in CoachingCategory}


class CoachingEngine:
    """Generates coaching insights and tracks agent performance trends."""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def generate_coaching(
        self,
        agent_id: UUID,
        ticket_id: Optional[UUID] = None,
        call_id: Optional[UUID] = None,
    ) -> CoachingNote:
        """Generate coaching note based on a specific audit score."""
        # Get the audit score to coach on
        context = await self._build_coaching_context(agent_id, ticket_id, call_id)

        result = await chat_completion_json(
            messages=[
                {"role": "system", "content": COACHING_SYSTEM},
                {"role": "user", "content": context},
            ],
            temperature=0.4,
            max_tokens=1500,
        )

        category = CATEGORY_MAP.get(result.get("category", "communication"), CoachingCategory.COMMUNICATION)

        note = CoachingNote(
            agent_id=agent_id,
            ticket_id=ticket_id,
            call_id=call_id,
            category=category,
            title=result.get("title", "Performance Feedback"),
            coaching_text=result.get("coaching_text", ""),
            strengths=result.get("strengths", []),
            improvements=result.get("improvements", []),
            suggested_actions=result.get("suggested_actions", []),
            priority_score=result.get("priority_score", 0.5),
        )

        self.db.add(note)
        await self.db.flush()

        logger.info("coaching_generated", agent_id=str(agent_id), category=category.value)
        return note

    async def compute_performance_summary(
        self, agent_id: UUID, period: str
    ) -> AgentPerformanceSummary:
        """Compute rolling performance summary for an agent."""
        agent = await self.db.get(User, agent_id)
        if not agent:
            raise ValueError(f"Agent {agent_id} not found")

        # Aggregate ticket scores
        ticket_stats = await self.db.execute(
            select(
                func.avg(TicketAuditScore.overall_score),
                func.avg(TicketAuditScore.empathy_score),
                func.avg(TicketAuditScore.compliance_score),
                func.count(TicketAuditScore.id),
            ).where(TicketAuditScore.agent_id == agent_id)
        )
        t_row = ticket_stats.one()

        # Aggregate call scores
        call_stats = await self.db.execute(
            select(
                func.avg(CallAuditScore.overall_score),
                func.count(CallAuditScore.id),
            ).where(CallAuditScore.agent_id == agent_id)
        )
        c_row = call_stats.one()

        # Escalation count
        esc_count = await self.db.execute(
            select(func.count(Ticket.id))
            .where(Ticket.agent_id == agent_id, Ticket.status == "escalated")
        )

        # Compliance flags
        flag_count = await self.db.execute(
            select(func.count(ComplianceFlag.id))
            .where(ComplianceFlag.agent_id == agent_id)
        )

        # Determine trend (compare with previous period if available)
        trend = await self._compute_trend(agent_id)

        summary = AgentPerformanceSummary(
            agent_id=agent_id,
            period=period,
            avg_ticket_score=t_row[0],
            avg_call_score=c_row[0],
            avg_empathy_score=t_row[1],
            avg_compliance_score=t_row[2],
            total_tickets=t_row[3] or 0,
            total_calls=c_row[1] or 0,
            total_escalations=esc_count.scalar() or 0,
            compliance_flags_count=flag_count.scalar() or 0,
            score_trend=trend,
        )

        self.db.add(summary)
        await self.db.flush()

        logger.info("performance_summary", agent_id=str(agent_id), period=period)
        return summary

    async def get_agent_coaching_history(
        self, agent_id: UUID, limit: int = 20
    ) -> List[CoachingNote]:
        """Get recent coaching notes for an agent."""
        result = await self.db.execute(
            select(CoachingNote)
            .where(CoachingNote.agent_id == agent_id)
            .order_by(CoachingNote.created_at.desc())
            .limit(limit)
        )
        return list(result.scalars().all())

    async def _build_coaching_context(
        self,
        agent_id: UUID,
        ticket_id: Optional[UUID],
        call_id: Optional[UUID],
    ) -> str:
        """Build context string for coaching LLM prompt."""
        parts = []

        if ticket_id:
            score = await self.db.execute(
                select(TicketAuditScore).where(TicketAuditScore.ticket_id == ticket_id)
            )
            audit = score.scalar_one_or_none()
            if audit:
                parts.append(f"Ticket Audit Score: {audit.overall_score}/100")
                parts.append(f"Score Breakdown: {audit.score_explanations}")

        if call_id:
            score = await self.db.execute(
                select(CallAuditScore).where(CallAuditScore.call_id == call_id)
            )
            audit = score.scalar_one_or_none()
            if audit:
                parts.append(f"Call Audit Score: {audit.overall_score}/100")
                parts.append(f"Score Breakdown: {audit.score_explanations}")

        # Add historical context
        history = await self.db.execute(
            select(func.avg(TicketAuditScore.overall_score))
            .where(TicketAuditScore.agent_id == agent_id)
        )
        avg = history.scalar()
        if avg:
            parts.append(f"Agent's Historical Average: {avg:.1f}/100")

        return "\n".join(parts) or "No audit data available for this interaction."

    async def _compute_trend(self, agent_id: UUID) -> str:
        """Simple trend detection based on recent vs older scores."""
        now = datetime.now(timezone.utc)
        midpoint = now - timedelta(days=15)

        recent = await self.db.execute(
            select(func.avg(TicketAuditScore.overall_score))
            .where(
                TicketAuditScore.agent_id == agent_id,
                TicketAuditScore.created_at >= midpoint,
            )
        )
        older = await self.db.execute(
            select(func.avg(TicketAuditScore.overall_score))
            .where(
                TicketAuditScore.agent_id == agent_id,
                TicketAuditScore.created_at < midpoint,
            )
        )

        recent_avg = recent.scalar()
        older_avg = older.scalar()

        if recent_avg is None or older_avg is None:
            return "stable"
        if recent_avg > older_avg + 5:
            return "improving"
        if recent_avg < older_avg - 5:
            return "declining"
        return "stable"
