"""
Knowledge Base Gap Detection Service.
Identifies missing, outdated, or incomplete KB articles based on ticket analysis.
Feature 7: AI-driven KB improvement recommendations.
"""

from datetime import datetime, timezone, timedelta
from typing import Dict, Any, List
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.models.ticket import Ticket
from app.models.audit import TicketAuditScore
from app.models.knowledge_gap import KnowledgeGap, GapType, GapStatus, GapPriority
from app.services.ai.llm_client import chat_completion_json
from app.services.ai.prompts import KNOWLEDGE_GAP_SYSTEM
from app.core.logging import get_logger

logger = get_logger(__name__)


class GapDetector:
    """Detects knowledge base gaps from ticket analysis."""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def analyze_kb_gaps(self, days: int = 30, accuracy_threshold: float = 60.0) -> Dict[str, Any]:
        """
        Analyze tickets from last N days with accuracy below threshold
        to identify KB gaps.
        """
        period_start = datetime.now(timezone.utc) - timedelta(days=days)

        # Get low-accuracy tickets
        result = await self.db.execute(
            select(Ticket)
            .join(TicketAuditScore, Ticket.id == TicketAuditScore.ticket_id)
            .where(
                Ticket.created_at >= period_start,
                TicketAuditScore.accuracy_score < accuracy_threshold,
            )
            .order_by(TicketAuditScore.accuracy_score.asc())
            .limit(20)
        )
        low_accuracy_tickets = result.scalars().all()

        if not low_accuracy_tickets:
            logger.info("no_low_accuracy_tickets_found", days=days, threshold=accuracy_threshold)
            return {
                "tickets_analyzed": 0,
                "gaps_found": 0,
                "gaps": [],
            }

        # Extract topics and generate gaps
        gaps = await self._identify_gaps(low_accuracy_tickets)

        logger.info(
            "kb_analysis_complete",
            tickets_analyzed=len(low_accuracy_tickets),
            gaps_found=len(gaps),
        )

        return {
            "tickets_analyzed": len(low_accuracy_tickets),
            "gaps_found": len(gaps),
            "gaps": gaps,
            "period_days": days,
            "accuracy_threshold": accuracy_threshold,
        }

    async def get_open_gaps(self, limit: int = 20) -> List[Dict[str, Any]]:
        """Get all KB gaps (all statuses) sorted by priority and frequency."""
        result = await self.db.execute(
            select(KnowledgeGap)
            .order_by(
                KnowledgeGap.priority.desc(),
                KnowledgeGap.frequency.desc(),
            )
            .limit(limit)
        )
        gaps = result.scalars().all()

        return [
            {
                "gap_id": str(g.id),
                "topic": g.topic,
                "gap_type": g.gap_type.value,
                "frequency": g.frequency,
                "priority": g.priority.value,
                "status": g.status.value,
                "suggested_article_title": g.suggested_article_title,
                "suggested_article_content": g.suggested_article_content,
                "evidence_ticket_ids": g.evidence_ticket_ids or [],
                "created_at": g.created_at.isoformat(),
            }
            for g in gaps
        ]

    async def get_gap_details(self, gap_id: UUID) -> Dict[str, Any]:
        """Get detailed information about a KB gap."""
        gap = await self.db.get(KnowledgeGap, gap_id)
        if not gap:
            return None

        return {
            "gap_id": str(gap.id),
            "topic": gap.topic,
            "gap_type": gap.gap_type.value,
            "description": f"This {gap.gap_type.value.replace('_', ' ')} appears in {gap.frequency} tickets",
            "frequency": gap.frequency,
            "priority": gap.priority.value,
            "status": gap.status.value,
            "suggested_title": gap.suggested_article_title,
            "suggested_content": gap.suggested_article_content,
            "evidence_ticket_ids": gap.evidence_ticket_ids,
            "created_at": gap.created_at.isoformat(),
            "updated_at": gap.updated_at.isoformat(),
        }

    async def mark_gap_in_progress(self, gap_id: UUID) -> bool:
        """Mark a gap as being worked on."""
        gap = await self.db.get(KnowledgeGap, gap_id)
        if not gap:
            return False

        gap.status = GapStatus.IN_PROGRESS
        await self.db.flush()
        logger.info("gap_marked_in_progress", gap_id=str(gap_id), topic=gap.topic)
        return True

    async def mark_gap_resolved(self, gap_id: UUID, article_link: str = None) -> bool:
        """Mark a gap as resolved (KB article created/updated)."""
        gap = await self.db.get(KnowledgeGap, gap_id)
        if not gap:
            return False

        gap.status = GapStatus.RESOLVED
        await self.db.flush()
        logger.info("gap_resolved", gap_id=str(gap_id), topic=gap.topic)
        return True

    async def _identify_gaps(self, tickets: List[Ticket]) -> List[Dict[str, Any]]:
        """Use AI to identify KB gaps from tickets."""
        # Prepare ticket summaries
        ticket_summaries = []
        for ticket in tickets[:10]:  # Limit to 10 for performance
            ticket_summaries.append({
                "number": ticket.ticket_number,
                "subject": ticket.subject,
                "description": ticket.description[:300],
            })

        user_prompt = f"""
Analyze these support tickets to identify knowledge base gaps:

{chr(10).join([f"Ticket {t['number']}: {t['subject']}" + (f" - {t['description']}" if t['description'] else "") for t in ticket_summaries])}

For each identified gap, return:
- topic: specific topic/concept that needs KB coverage
- gap_type: missing_article | outdated_article | incomplete_article
- priority: low | medium | high | critical
- suggested_article_title: proposed KB article title
- suggested_article_content: 2-3 paragraph draft content
- reasoning: why this gap was identified

Return a list of 2-5 most impactful gaps.
"""

        result = await chat_completion_json(
            messages=[
                {"role": "system", "content": KNOWLEDGE_GAP_SYSTEM},
                {"role": "user", "content": user_prompt},
            ],
            temperature=0.2,
            max_tokens=3000,
        )

        gaps_data = result.get("gaps", [])
        gaps = []

        for gap_info in gaps_data:
            # Check if gap already exists
            existing = await self.db.execute(
                select(KnowledgeGap).where(KnowledgeGap.topic == gap_info.get("topic"))
            )
            if existing.scalar_one_or_none():
                # Update frequency
                gap_obj = existing.scalar_one_or_none()
                gap_obj.frequency += 1
                gap_obj.evidence_ticket_ids = [t.id for t in tickets[:5]]
                await self.db.flush()
            else:
                # Create new gap
                priority_map = {
                    "low": GapPriority.LOW,
                    "medium": GapPriority.MEDIUM,
                    "high": GapPriority.HIGH,
                    "critical": GapPriority.CRITICAL,
                }
                gap_type_map = {
                    "missing_article": GapType.MISSING_ARTICLE,
                    "outdated_article": GapType.OUTDATED_ARTICLE,
                    "incomplete_article": GapType.INCOMPLETE_ARTICLE,
                }

                gap_obj = KnowledgeGap(
                    topic=gap_info.get("topic", "Unknown"),
                    gap_type=gap_type_map.get(gap_info.get("gap_type"), GapType.MISSING_ARTICLE),
                    evidence_ticket_ids=[str(t.id) for t in tickets[:5]],
                    frequency=1,
                    suggested_article_title=gap_info.get("suggested_article_title"),
                    suggested_article_content=gap_info.get("suggested_article_content"),
                    priority=priority_map.get(gap_info.get("priority"), GapPriority.MEDIUM),
                    status=GapStatus.OPEN,
                )
                self.db.add(gap_obj)
                await self.db.flush()

            gaps.append({
                "topic": gap_info.get("topic"),
                "gap_type": gap_info.get("gap_type"),
                "priority": gap_info.get("priority"),
                "suggested_title": gap_info.get("suggested_article_title"),
            })

        return gaps
