"""
Sentiment & Emotion Analysis.
Analyzes customer sentiment, frustration, and agent empathy per interaction.
"""

from typing import Optional, Dict, Any
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.models.ticket import Ticket, TicketMessage
from app.models.sentiment import SentimentAnalysis, SentimentLabel
from app.services.ai.llm_client import chat_completion_json
from app.services.ai.prompts import SENTIMENT_ANALYSIS_SYSTEM
from app.core.logging import get_logger

logger = get_logger(__name__)

SENTIMENT_MAP = {
    "very_negative": SentimentLabel.VERY_NEGATIVE,
    "negative": SentimentLabel.NEGATIVE,
    "neutral": SentimentLabel.NEUTRAL,
    "positive": SentimentLabel.POSITIVE,
    "very_positive": SentimentLabel.VERY_POSITIVE,
}


class SentimentAnalyzer:
    """Analyzes sentiment trajectory, frustration, and empathy in interactions."""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def analyze_ticket(self, ticket_id: UUID) -> SentimentAnalysis:
        """Run sentiment analysis on a ticket's conversation."""
        ticket = await self.db.get(Ticket, ticket_id)
        if not ticket:
            raise ValueError(f"Ticket {ticket_id} not found")

        msg_result = await self.db.execute(
            select(TicketMessage)
            .where(TicketMessage.ticket_id == ticket_id)
            .order_by(TicketMessage.created_at)
        )
        messages = msg_result.scalars().all()

        if not messages:
            raise ValueError(f"No messages found for ticket {ticket_id}")

        # Format conversation
        conversation = "\n".join(
            f"[{i+1}] {'Customer' if m.sender_type == 'customer' else 'Agent'}: {m.content}"
            for i, m in enumerate(messages)
        )

        # LLM analysis
        result = await chat_completion_json(
            messages=[
                {"role": "system", "content": SENTIMENT_ANALYSIS_SYSTEM},
                {"role": "user", "content": conversation},
            ],
            temperature=0.1,
            max_tokens=4096,
        )

        # Map overall sentiment
        overall_label = SENTIMENT_MAP.get(
            result.get("overall_sentiment", "neutral"),
            SentimentLabel.NEUTRAL,
        )

        # Remove old analysis if exists
        existing = await self.db.execute(
            select(SentimentAnalysis).where(SentimentAnalysis.ticket_id == ticket_id)
        )
        old = existing.scalar_one_or_none()
        if old:
            await self.db.delete(old)
            await self.db.flush()  # ensure DELETE is sent before INSERT

        analysis = SentimentAnalysis(
            ticket_id=ticket_id,
            overall_sentiment=overall_label,
            overall_score=result.get("overall_score", 0.0),
            sentiment_trajectory=result.get("message_sentiments", []),
            frustration_detected=self._calc_frustration(result),
            frustration_triggers=result.get("frustration_triggers", []),
            escalation_likelihood=result.get("escalation_likelihood", 0.0),
            agent_empathy_score=result.get("agent_empathy_score"),
            empathy_evidence=result.get("empathy_evidence", []),
        )

        self.db.add(analysis)
        await self.db.flush()

        logger.info(
            "sentiment_analyzed",
            ticket_id=str(ticket_id),
            sentiment=overall_label.value,
            escalation_likelihood=result.get("escalation_likelihood", 0.0),
        )
        return analysis

    def _calc_frustration(self, result: Dict[str, Any]) -> float:
        """Calculate overall frustration level from per-message sentiments."""
        msg_sentiments = result.get("message_sentiments", [])
        customer_msgs = [m for m in msg_sentiments if m.get("sender") == "customer"]
        if not customer_msgs:
            return 0.0
        # Average frustration across customer messages
        return sum(m.get("frustration", 0.0) for m in customer_msgs) / len(customer_msgs)
