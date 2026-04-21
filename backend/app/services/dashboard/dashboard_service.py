"""
Management Dashboard Service.
Aggregates metrics for leadership visibility.
"""

from typing import Optional, List, Dict, Any
from uuid import UUID
from datetime import datetime, timezone, timedelta

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_, case, desc, union_all

from app.models.ticket import Ticket, TicketStatus
from app.models.call import Call
from app.models.audit import TicketAuditScore, CallAuditScore
from app.models.user import User
from app.models.compliance import ComplianceFlag, ComplianceSeverity
from app.models.sentiment import SentimentAnalysis
from app.core.logging import get_logger

logger = get_logger(__name__)


class DashboardService:
    """Provides aggregated metrics and insights for management dashboards."""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_overview(
        self,
        start_date: Optional[datetime] = None,
        end_date: Optional[datetime] = None,
        team_id: Optional[UUID] = None,
    ) -> Dict[str, Any]:
        """Get high-level dashboard overview."""
        # Default to last 30 days
        if not end_date:
            end_date = datetime.now(timezone.utc)
        if not start_date:
            start_date = end_date - timedelta(days=30)

        filters = [Ticket.created_at.between(start_date, end_date)]
        if team_id:
            filters.append(User.team_id == team_id)

        # Total tickets
        ticket_count = await self.db.execute(
            select(func.count(Ticket.id)).where(*filters)
        )

        # Total calls
        call_count = await self.db.execute(
            select(func.count(Call.id)).where(
                Call.created_at.between(start_date, end_date)
            )
        )

        # Average ticket score
        avg_ticket = await self.db.execute(
            select(func.avg(TicketAuditScore.overall_score))
            .where(TicketAuditScore.created_at.between(start_date, end_date))
        )

        # Average call score
        avg_call = await self.db.execute(
            select(func.avg(CallAuditScore.overall_score))
            .where(CallAuditScore.created_at.between(start_date, end_date))
        )

        # Escalation rate
        escalated = await self.db.execute(
            select(func.count(Ticket.id)).where(
                Ticket.status == TicketStatus.ESCALATED,
                *filters,
            )
        )
        # Extract scalar values before result cursors close
        ticket_total = ticket_count.scalar() or 0
        call_total = call_count.scalar() or 0
        avg_ticket_val = avg_ticket.scalar() or 0
        avg_call_val = avg_call.scalar() or 0
        escalated_count = escalated.scalar() or 0
        esc_rate = escalated_count / (ticket_total or 1)

        # Compliance flags
        flag_count = await self.db.execute(
            select(func.count(ComplianceFlag.id))
            .where(ComplianceFlag.created_at.between(start_date, end_date))
        )

        return {
            "total_tickets": ticket_total,
            "total_calls": call_total,
            "avg_ticket_score": round(avg_ticket_val, 1),
            "avg_call_score": round(avg_call_val, 1),
            "escalation_rate": round(esc_rate, 3),
            "compliance_flag_count": flag_count.scalar() or 0,
            "avg_first_response_minutes": 0,  # Computed from SLA data
            "avg_resolution_hours": 0,
            "fcr_rate": 0,
            "period": {"start": start_date.isoformat(), "end": end_date.isoformat()},
        }

    async def get_agent_leaderboard(
        self, limit: int = 10, bottom: bool = False
    ) -> List[Dict[str, Any]]:
        """Agent leaderboard from combined ticket + call audit scores."""
        ticket_q = select(
            TicketAuditScore.agent_id.label("agent_id"),
            TicketAuditScore.overall_score.label("score"),
        ).where(TicketAuditScore.agent_id.isnot(None))
        call_q = select(
            CallAuditScore.agent_id.label("agent_id"),
            CallAuditScore.overall_score.label("score"),
        ).where(CallAuditScore.agent_id.isnot(None))
        combined = union_all(ticket_q, call_q).subquery()

        agg = (
            select(
                combined.c.agent_id,
                func.avg(combined.c.score).label("avg_score"),
                func.count(combined.c.score).label("ticket_count"),
            )
            .group_by(combined.c.agent_id)
        ).subquery()

        order_expr = (
            agg.c.avg_score.asc() if bottom else agg.c.avg_score.desc()
        )

        result = await self.db.execute(
            select(User.id, User.full_name, agg.c.avg_score, agg.c.ticket_count)
            .join(agg, User.id == agg.c.agent_id)
            .order_by(order_expr)
            .limit(limit)
        )

        agents = []
        for i, row in enumerate(result.all()):
            agents.append({
                "agent_id": str(row[0]),
                "agent_name": row[1],
                "avg_score": round(row[2] or 0, 1),
                "ticket_count": row[3],
                "rank": i + 1,
            })
        return agents

    async def get_escalation_trends(
        self, days: int = 30
    ) -> List[Dict[str, Any]]:
        """Get daily escalation trends."""
        start = datetime.now(timezone.utc) - timedelta(days=days)

        result = await self.db.execute(
            select(
                func.date(Ticket.created_at).label("date"),
                func.count(Ticket.id).label("total"),
                func.count(case(
                    (Ticket.status == TicketStatus.ESCALATED, 1),
                )).label("escalated"),
            )
            .where(Ticket.created_at >= start)
            .group_by(func.date(Ticket.created_at))
            .order_by(func.date(Ticket.created_at))
        )

        trends = []
        for row in result.all():
            total = row[1] or 1
            trends.append({
                "date": str(row[0]),
                "total_tickets": row[1],
                "escalation_count": row[2],
                "rate": round(row[2] / total, 3),
            })
        return trends

    async def get_compliance_heatmap(self) -> List[Dict[str, Any]]:
        """Get compliance flags grouped by type and severity."""
        result = await self.db.execute(
            select(
                ComplianceFlag.flag_type,
                ComplianceFlag.severity,
                func.count(ComplianceFlag.id),
            )
            .group_by(ComplianceFlag.flag_type, ComplianceFlag.severity)
        )

        # Pivot into heatmap format
        heatmap = {}
        for row in result.all():
            flag_type = row[0].value if row[0] else "unknown"
            severity = row[1].value if row[1] else "unknown"
            count = row[2]

            if flag_type not in heatmap:
                heatmap[flag_type] = {"category": flag_type, "low": 0, "medium": 0, "high": 0, "critical": 0}
            heatmap[flag_type][severity] = count

        return list(heatmap.values())

    async def get_sentiment_distribution(self) -> Dict[str, int]:
        """Get distribution of sentiment labels across tickets."""
        result = await self.db.execute(
            select(
                SentimentAnalysis.overall_sentiment,
                func.count(SentimentAnalysis.id),
            ).group_by(SentimentAnalysis.overall_sentiment)
        )
        return {row[0].value: row[1] for row in result.all()}
