"""
Cross-Interaction Pattern Detection Service.
Detects recurring themes, unresolved issues, and sentiment trends across customer interactions.
Feature 4: AI-driven pattern analysis for customer insights.
"""

from typing import Dict, Any, List
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc, func
from sqlalchemy.orm import selectinload

from app.models.customer import Customer
from app.models.ticket import Ticket, TicketMessage, TicketStatus
from app.models.sentiment import SentimentAnalysis
from app.models.alerts import CustomerInsight, RiskLevel
from app.services.ai.llm_client import chat_completion_json
from app.services.ai.prompts import PATTERN_DETECTION_SYSTEM
from app.core.logging import get_logger

logger = get_logger(__name__)


class PatternDetector:
    """Detects patterns across customer interactions."""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def analyze_customer_patterns(self, customer_id: UUID) -> Dict[str, Any]:
        """
        Analyze all customer interactions to find patterns.
        Returns themes, issues, and recommended actions.
        """
        customer = await self.db.get(Customer, customer_id)
        if not customer:
            raise ValueError(f"Customer {customer_id} not found")

        # Fetch all interactions
        tickets = await self._get_all_tickets(customer_id)
        sentiments = await self._get_sentiment_history(customer_id)
        messages = await self._aggregate_messages(customer_id)

        # Analyze with AI
        analysis = await self._detect_patterns(
            customer_name=customer.full_name,
            tickets=tickets,
            sentiments=sentiments,
            message_sample=messages,
        )

        # Determine risk level from trends
        sentiment_trend = analysis.get("sentiment_trend", "stable")
        if sentiment_trend == "declining":
            risk_level = RiskLevel.HIGH
        elif sentiment_trend == "stable" and len(tickets) > 10:
            risk_level = RiskLevel.MEDIUM
        else:
            risk_level = RiskLevel.LOW

        # Persist insight
        await self._upsert_customer_insight(
            customer_id=customer_id,
            total_interactions=len(tickets),
            recurring_themes=analysis.get("recurring_themes", []),
            unresolved_issues=analysis.get("unresolved_issues", []),
            sentiment_trend=sentiment_trend,
            recommended_actions=analysis.get("recommended_actions", []),
            risk_level=risk_level,
            ai_summary=analysis.get("summary"),
        )

        logger.info(
            "pattern_analysis_complete",
            customer_id=str(customer_id),
            themes_found=len(analysis.get("recurring_themes", [])),
        )

        return {
            "customer_id": str(customer_id),
            "total_interactions": len(tickets),
            "recurring_themes": analysis.get("recurring_themes", []),
            "unresolved_issues": analysis.get("unresolved_issues", []),
            "sentiment_trend": sentiment_trend,
            "recommended_actions": analysis.get("recommended_actions", []),
            "risk_level": risk_level.value,
            "summary": analysis.get("summary"),
        }

    async def get_customer_insight(self, customer_id: UUID) -> Dict[str, Any]:
        """Get latest insight record for a customer."""
        result = await self.db.execute(
            select(CustomerInsight).where(CustomerInsight.customer_id == customer_id)
        )
        insight = result.scalar_one_or_none()

        if not insight:
            return None

        return {
            "customer_id": str(insight.customer_id),
            "total_interactions": insight.total_interactions,
            "recurring_themes": insight.recurring_themes,
            "unresolved_issues": insight.unresolved_issues,
            "sentiment_trend": insight.sentiment_trend,
            "recommended_actions": insight.recommended_actions,
            "risk_level": insight.risk_level.value,
            "summary": insight.ai_summary,
            "updated_at": insight.updated_at.isoformat(),
        }

    async def find_similar_customers(self, customer_id: UUID, limit: int = 5) -> List[Dict[str, Any]]:
        """Find customers with similar interaction patterns."""
        source_insight = await self.db.execute(
            select(CustomerInsight).where(CustomerInsight.customer_id == customer_id)
        )
        source = source_insight.scalar_one_or_none()
        if not source:
            return []

        # Simple heuristic: find customers with same recurring themes or risk level
        result = await self.db.execute(
            select(CustomerInsight)
            .where(
                CustomerInsight.customer_id != customer_id,
                CustomerInsight.risk_level == source.risk_level,
            )
            .limit(limit)
        )
        insights = result.scalars().all()

        data = []
        for insight in insights:
            customer = await self.db.get(Customer, insight.customer_id)
            if customer:
                data.append({
                    "customer_id": str(customer.id),
                    "customer_name": customer.full_name,
                    "interaction_count": insight.total_interactions,
                    "themes": insight.recurring_themes,
                    "risk_level": insight.risk_level.value,
                })
        return data

    async def _get_all_tickets(self, customer_id: UUID) -> List[Ticket]:
        """Get all tickets from customer."""
        result = await self.db.execute(
            select(Ticket)
            .where(Ticket.customer_id == customer_id)
            .order_by(desc(Ticket.created_at))
        )
        return result.scalars().all()

    async def _get_sentiment_history(self, customer_id: UUID) -> List[Dict[str, Any]]:
        """Get sentiment progression."""
        result = await self.db.execute(
            select(SentimentAnalysis)
            .join(Ticket, SentimentAnalysis.ticket_id == Ticket.id)
            .where(Ticket.customer_id == customer_id)
            .order_by(desc(SentimentAnalysis.created_at))
        )
        sentiments = result.scalars().all()

        return [
            {
                "sentiment": s.overall_sentiment.value,
                "frustration": s.frustration_detected,
                "date": s.created_at.isoformat(),
            }
            for s in sentiments
        ]

    async def _aggregate_messages(self, customer_id: UUID, limit: int = 20) -> str:
        """Get sample of customer messages for analysis."""
        result = await self.db.execute(
            select(TicketMessage)
            .join(Ticket, TicketMessage.ticket_id == Ticket.id)
            .where(
                Ticket.customer_id == customer_id,
                TicketMessage.sender_type == "customer",
            )
            .order_by(desc(TicketMessage.created_at))
            .limit(limit)
        )
        messages = result.scalars().all()

        return "\n\n".join([f"- {m.content[:200]}" for m in messages])

    async def _detect_patterns(
        self,
        customer_name: str,
        tickets: List[Ticket],
        sentiments: List[Dict],
        message_sample: str,
    ) -> Dict[str, Any]:
        """Use AI to detect patterns."""
        subjects = [t.subject for t in tickets[-10:]]
        statuses = [t.status.value for t in tickets[-10:]]

        user_prompt = f"""
Customer: {customer_name}
Total Interactions: {len(tickets)}
Recent Subjects: {', '.join(subjects)}
Recent Statuses: {', '.join(statuses)}

Sentiment Timeline: {sentiments[-5:] if sentiments else 'N/A'}

Sample Customer Messages:
{message_sample}

Analyze and return:
- recurring_themes: list of 3-5 common topics/issues
- unresolved_issues: list of issues still pending
- sentiment_trend: improving | stable | declining
- recommended_actions: 2-3 specific next steps
- summary: brief analysis (1-2 sentences)
"""

        result = await chat_completion_json(
            messages=[
                {"role": "system", "content": PATTERN_DETECTION_SYSTEM},
                {"role": "user", "content": user_prompt},
            ],
            temperature=0.2,
            max_tokens=1500,
        )
        return result

    async def _upsert_customer_insight(
        self,
        customer_id: UUID,
        total_interactions: int,
        recurring_themes: List[str],
        unresolved_issues: List[str],
        sentiment_trend: str,
        recommended_actions: List[str],
        risk_level: RiskLevel,
        ai_summary: str,
    ) -> None:
        """Create or update customer insight."""
        existing = await self.db.execute(
            select(CustomerInsight).where(CustomerInsight.customer_id == customer_id)
        )
        insight = existing.scalar_one_or_none()

        if insight:
            insight.total_interactions = total_interactions
            insight.recurring_themes = recurring_themes
            insight.unresolved_issues = unresolved_issues
            insight.sentiment_trend = sentiment_trend
            insight.recommended_actions = recommended_actions
            insight.risk_level = risk_level
            insight.ai_summary = ai_summary
        else:
            insight = CustomerInsight(
                customer_id=customer_id,
                total_interactions=total_interactions,
                recurring_themes=recurring_themes,
                unresolved_issues=unresolved_issues,
                sentiment_trend=sentiment_trend,
                recommended_actions=recommended_actions,
                risk_level=risk_level,
                ai_summary=ai_summary,
            )
            self.db.add(insight)

        await self.db.flush()
