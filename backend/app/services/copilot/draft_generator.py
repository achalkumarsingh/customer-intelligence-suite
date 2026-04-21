"""
Agent Copilot — AI-powered draft generation and smart suggestions.
Helps agents respond faster with consistent quality.
"""

from typing import Optional, List, Dict, Any
from uuid import UUID
import json

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.models.ticket import Ticket, TicketMessage
from app.models.customer import Customer
from app.models.knowledge_base import KnowledgeBaseArticle
from app.services.ai.llm_client import chat_completion_json, get_embedding
from app.services.ai.prompts import COPILOT_DRAFT_SYSTEM
from app.core.logging import get_logger

logger = get_logger(__name__)


class DraftGenerator:
    """Generates professional response drafts for agents."""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def generate_draft(
        self,
        ticket_id: UUID,
        agent_instructions: Optional[str] = None,
        tone: str = "professional",
        include_kb: bool = True,
    ) -> Dict[str, Any]:
        """Generate an AI-powered draft response for a ticket."""
        # Load ticket and messages
        ticket = await self.db.get(Ticket, ticket_id)
        if not ticket:
            raise ValueError(f"Ticket {ticket_id} not found")

        msg_result = await self.db.execute(
            select(TicketMessage)
            .where(TicketMessage.ticket_id == ticket_id)
            .order_by(TicketMessage.created_at)
        )
        messages = msg_result.scalars().all()

        # Load customer context
        customer = await self.db.get(Customer, ticket.customer_id) if ticket.customer_id else None

        # Find relevant KB articles
        kb_articles = []
        if include_kb:
            kb_articles = await self._find_relevant_articles(ticket.subject, ticket.description)

        # Build context for LLM
        conversation = self._build_context(ticket, messages, customer, kb_articles, agent_instructions)

        # Generate draft
        system_prompt = COPILOT_DRAFT_SYSTEM.format(tone=tone)
        result = await chat_completion_json(
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": conversation},
            ],
            temperature=0.4,  # Slightly creative for drafting
            max_tokens=1500,
        )

        # Track KB article usage
        for article in kb_articles:
            article.times_referenced = (article.times_referenced or 0) + 1
        if kb_articles:
            await self.db.flush()

        # Attach full KB article data to response
        result["suggested_kb_articles"] = [
            {"id": str(a.id), "title": a.title, "category": a.category}
            for a in kb_articles
        ]
        result["tone_used"] = tone

        logger.info("draft_generated", ticket_id=str(ticket_id), tone=tone)
        return result

    async def _find_relevant_articles(
        self, subject: str, description: str, limit: int = 3
    ) -> List[KnowledgeBaseArticle]:
        """Find KB articles relevant to the ticket using keyword matching.
        Falls back to simple text matching if embeddings aren't available."""
        # Simple keyword-based search (works without embeddings)
        search_text = f"{subject} {description}".lower()
        keywords = [w for w in search_text.split() if len(w) > 3][:5]

        result = await self.db.execute(
            select(KnowledgeBaseArticle)
            .where(KnowledgeBaseArticle.is_active == True)
            .limit(limit * 3)  # Fetch more, then filter
        )
        articles = result.scalars().all()

        # Score by keyword overlap
        scored = []
        for article in articles:
            article_text = f"{article.title} {article.content} {' '.join(article.tags or [])}".lower()
            matches = sum(1 for kw in keywords if kw in article_text)
            if matches > 0:
                scored.append((matches, article))

        scored.sort(key=lambda x: x[0], reverse=True)
        return [a for _, a in scored[:limit]]

    def _build_context(
        self,
        ticket: Ticket,
        messages: list,
        customer: Optional[Customer],
        kb_articles: List[KnowledgeBaseArticle],
        agent_instructions: Optional[str],
    ) -> str:
        """Build comprehensive context string for the LLM."""
        parts = [f"Ticket #{ticket.ticket_number}: {ticket.subject}"]
        parts.append(f"Priority: {ticket.priority.value if ticket.priority else 'medium'}")
        parts.append(f"Channel: {ticket.channel.value if ticket.channel else 'email'}")

        if customer:
            parts.append(f"\nCustomer: {customer.full_name}")
            parts.append(f"Account Tier: {customer.account_tier}")
            if customer.is_high_value:
                parts.append("⚠ HIGH VALUE CUSTOMER")

        parts.append("\n--- Conversation History ---")
        for msg in messages:
            sender = "Customer" if msg.sender_type == "customer" else "Agent"
            parts.append(f"{sender}: {msg.content}")

        if kb_articles:
            parts.append("\n--- Relevant Knowledge Base Articles ---")
            for a in kb_articles:
                parts.append(f"[{a.title}]: {a.content[:300]}...")

        if agent_instructions:
            parts.append(f"\n--- Agent Instructions ---\n{agent_instructions}")

        if ticket.sla_deadline:
            parts.append(f"\n⚠ SLA Deadline: {ticket.sla_deadline.isoformat()}")

        return "\n".join(parts)

    async def get_suggestions(self, ticket_id: UUID) -> List[Dict[str, Any]]:
        """Get real-time suggestions for an agent working on a ticket."""
        ticket = await self.db.get(Ticket, ticket_id)
        if not ticket:
            return []

        suggestions = []

        # Check SLA
        if ticket.sla_breach_risk and ticket.sla_breach_risk > 0.7:
            suggestions.append({
                "suggestion_type": "sla_warning",
                "text": "SLA deadline is approaching. Prioritize this ticket.",
                "confidence": 0.9,
            })

        # Check escalation risk
        if ticket.escalation_risk and ticket.escalation_risk > 0.6:
            suggestions.append({
                "suggestion_type": "escalation",
                "text": "High escalation risk detected. Consider involving a supervisor.",
                "confidence": ticket.escalation_risk,
            })

        # Check if repeat issue
        if ticket.is_repeat_issue:
            suggestions.append({
                "suggestion_type": "repeat_issue",
                "text": "Customer has raised this issue before. Review prior tickets.",
                "confidence": 0.85,
            })

        # High value customer
        if ticket.is_high_value_customer:
            suggestions.append({
                "suggestion_type": "high_value",
                "text": "High-value customer. Ensure premium handling.",
                "confidence": 0.95,
            })

        return suggestions
