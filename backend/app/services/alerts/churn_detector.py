"""
Customer Churn Risk Detection Service.
Analyzes customer interactions to predict churn likelihood and generate retention playbooks.
Feature 2: AI-driven churn risk analysis.
"""

from typing import Optional, Dict, Any
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc
from sqlalchemy.orm import selectinload

from app.models.customer import Customer
from app.models.ticket import Ticket, TicketStatus
from app.models.sentiment import SentimentAnalysis
from app.models.alerts import ChurnAlert, RiskLevel, AlertStatus
from app.services.ai.llm_client import chat_completion_json
from app.services.ai.prompts import CHURN_ANALYSIS_SYSTEM
from app.core.logging import get_logger

logger = get_logger(__name__)


class ChurnDetector:
    """Detects customer churn risk and generates retention strategies."""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def analyze_customer_churn_risk(self, customer_id: UUID) -> Dict[str, Any]:
        """
        Comprehensive churn analysis for a customer.
        Returns risk score, risk factors, and retention playbook.
        """
        customer = await self.db.get(Customer, customer_id)
        if not customer:
            raise ValueError(f"Customer {customer_id} not found")

        # Gather customer interaction data
        ticket_history = await self._get_customer_tickets(customer_id)
        sentiment_history = await self._get_sentiment_timeline(customer_id)
        unresolved_count = await self._count_unresolved(customer_id)

        # Build context for LLM
        context = self._build_churn_context(
            customer=customer,
            tickets=ticket_history,
            sentiments=sentiment_history,
            unresolved_count=unresolved_count,
        )

        # Get AI analysis
        analysis = await self._analyze_with_ai(context)

        # Map risk score to risk level
        score = analysis.get("churn_risk_score", 0.0)
        if score >= 0.8:
            risk_level = RiskLevel.CRITICAL
        elif score >= 0.6:
            risk_level = RiskLevel.HIGH
        elif score >= 0.4:
            risk_level = RiskLevel.MEDIUM
        else:
            risk_level = RiskLevel.LOW

        # Persist alert
        await self._upsert_churn_alert(
            customer_id=customer_id,
            risk_score=score,
            risk_level=risk_level,
            risk_factors=analysis.get("risk_factors", []),
            retention_playbook=analysis.get("retention_playbook"),
        )

        logger.info(
            "churn_analysis_complete",
            customer_id=str(customer_id),
            risk_level=risk_level.value,
            score=score,
        )

        return {
            "customer_id": str(customer_id),
            "churn_risk_score": round(score, 2),
            "risk_level": risk_level.value,
            "risk_factors": analysis.get("risk_factors", []),
            "retention_playbook": analysis.get("retention_playbook"),
            "recommended_actions": analysis.get("recommended_actions", []),
        }

    async def get_high_risk_customers(self, threshold: float = 0.7) -> list[Dict[str, Any]]:
        """Get all customers above churn risk threshold."""
        result = await self.db.execute(
            select(ChurnAlert)
            .where(ChurnAlert.risk_score >= threshold)
            .where(ChurnAlert.status == AlertStatus.ACTIVE)
            .order_by(desc(ChurnAlert.risk_score))
        )
        alerts = result.scalars().all()

        data = []
        for alert in alerts:
            customer = await self.db.get(Customer, alert.customer_id)
            if customer:
                data.append({
                    "alert_id": str(alert.id),
                    "customer_id": str(customer.id),
                    "customer_name": customer.full_name,
                    "customer_email": customer.email,
                    "churn_risk_score": round(alert.risk_score, 2),
                    "risk_level": alert.risk_level.value,
                    "status": alert.status.value,
                    "risk_factors": alert.risk_factors,
                    "retention_playbook": alert.retention_playbook,
                    "created_at": alert.created_at.isoformat(),
                })

        return data

    async def acknowledge_churn_alert(self, alert_id: UUID) -> bool:
        """Mark churn alert as acknowledged."""
        alert = await self.db.get(ChurnAlert, alert_id)
        if not alert:
            return False

        alert.status = AlertStatus.ACKNOWLEDGED
        await self.db.flush()
        logger.info("churn_alert_acknowledged", alert_id=str(alert_id))
        return True

    async def resolve_churn_alert(self, alert_id: UUID, resolved_by_user_id: UUID) -> bool:
        """Mark churn alert as resolved after retention actions taken."""
        alert = await self.db.get(ChurnAlert, alert_id)
        if not alert:
            return False

        alert.status = AlertStatus.RESOLVED
        alert.resolved_by = resolved_by_user_id
        await self.db.flush()
        logger.info("churn_alert_resolved", alert_id=str(alert_id))
        return True

    async def _get_customer_tickets(self, customer_id: UUID) -> list[Ticket]:
        """Get last 10 tickets from customer."""
        result = await self.db.execute(
            select(Ticket)
            .where(Ticket.customer_id == customer_id)
            .order_by(desc(Ticket.created_at))
            .limit(10)
        )
        return result.scalars().all()

    async def _get_sentiment_timeline(self, customer_id: UUID) -> list[Dict[str, Any]]:
        """Get sentiment progression over time."""
        result = await self.db.execute(
            select(SentimentAnalysis)
            .join(Ticket, SentimentAnalysis.ticket_id == Ticket.id)
            .where(Ticket.customer_id == customer_id)
            .order_by(desc(SentimentAnalysis.created_at))
            .limit(10)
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

    async def _count_unresolved(self, customer_id: UUID) -> int:
        """Count unresolved tickets."""
        from sqlalchemy import func
        result = await self.db.execute(
            select(func.count())
            .select_from(Ticket)
            .where(
                Ticket.customer_id == customer_id,
                Ticket.status.in_([TicketStatus.OPEN, TicketStatus.IN_PROGRESS]),
            )
        )
        return result.scalar() or 0

    def _build_churn_context(
        self,
        customer: Customer,
        tickets: list[Ticket],
        sentiments: list[Dict],
        unresolved_count: int,
    ) -> str:
        """Build context string for LLM analysis."""
        context = f"""
Customer Profile:
- Name: {customer.full_name}
- Email: {customer.email}
- Account Tier: {customer.account_tier}
- Lifetime Value: ${customer.lifetime_value:.2f}
- Total Interactions: {customer.total_tickets}
- High Value: {customer.is_high_value}

Recent Tickets:
"""
        for i, ticket in enumerate(tickets[-5:], 1):
            status = "✓ Resolved" if ticket.status == TicketStatus.RESOLVED else f"✗ {ticket.status.value}"
            context += f"\n{i}. [{status}] {ticket.subject}"

        context += f"\n\nSentiment Trend:"
        for i, sent in enumerate(sentiments[-5:], 1):
            context += f"\n{i}. {sent['sentiment']} (frustration: {sent['frustration']}/10)"

        context += f"\n\nOpen Issues: {unresolved_count} unresolved tickets"

        return context

    async def _analyze_with_ai(self, context: str) -> Dict[str, Any]:
        """Get churn analysis from Claude."""
        user_prompt = f"""
{context}

Based on this customer profile, analyze churn risk and provide:
- churn_risk_score: 0.0 to 1.0 (1.0 = highest risk)
- risk_factors: list of specific factors increasing churn (max 5)
- retention_playbook: specific, actionable retention strategy
- recommended_actions: list of immediate actions (max 3)

Consider: sentiment trends, unresolved issues, ticket frequency, satisfaction, account tier.
"""

        result = await chat_completion_json(
            messages=[
                {"role": "system", "content": CHURN_ANALYSIS_SYSTEM},
                {"role": "user", "content": user_prompt},
            ],
            temperature=0.2,
            max_tokens=2000,
        )
        return result

    async def _upsert_churn_alert(
        self,
        customer_id: UUID,
        risk_score: float,
        risk_level: RiskLevel,
        risk_factors: list[str],
        retention_playbook: str,
    ) -> None:
        """Create or update churn alert."""
        existing = await self.db.execute(
            select(ChurnAlert).where(ChurnAlert.customer_id == customer_id)
        )
        alert = existing.scalar_one_or_none()

        if alert:
            alert.risk_score = risk_score
            alert.risk_level = risk_level
            alert.risk_factors = risk_factors
            alert.retention_playbook = retention_playbook
            alert.status = AlertStatus.ACTIVE
        else:
            alert = ChurnAlert(
                customer_id=customer_id,
                risk_score=risk_score,
                risk_level=risk_level,
                risk_factors=risk_factors,
                retention_playbook=retention_playbook,
                status=AlertStatus.ACTIVE,
            )
            self.db.add(alert)

        await self.db.flush()
