"""
Smart Ticket Routing Engine.
Routes tickets to optimal agents based on intent, complexity, and agent expertise.
Feature 1: AI-driven routing using Claude for intelligent assignment.
"""

from typing import Optional, Dict, Any
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload

from app.models.ticket import Ticket, TicketMessage, CustomerIntent
from app.models.user import User, AgentTier
from app.services.ai.llm_client import chat_completion_json
from app.services.ai.prompts import ROUTING_SYSTEM
from app.core.logging import get_logger

logger = get_logger(__name__)


class TicketRouter:
    """Intelligently routes tickets to best-suited agents."""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def suggest_agent(self, ticket_id: UUID) -> Optional[Dict[str, Any]]:
        """Analyze ticket and suggest best agent for assignment."""
        ticket = await self._get_ticket_with_messages(ticket_id)
        if not ticket:
            logger.warning("ticket_not_found_for_routing", ticket_id=str(ticket_id))
            return None

        # Extract intent and complexity
        intent = ticket.detected_intent or "other"
        conversation = self._format_conversation(ticket.messages)

        # Get routing suggestion from AI
        routing_data = await self._get_routing_suggestion(
            ticket=ticket,
            intent=intent,
            conversation=conversation,
        )

        # Map suggested tier to agents
        tier_map = {
            "l1_support": AgentTier.L1,
            "l2_support": AgentTier.L2,
            "technical": AgentTier.TECHNICAL,
            "complaints": AgentTier.COMPLAINTS,
            "retention": AgentTier.RETENTION,
        }
        suggested_tier = tier_map.get(routing_data.get("recommended_tier", "l1_support"))

        # Find best available agent for this tier (falls back to any active agent)
        best_agent = await self._find_best_agent(suggested_tier)
        if not best_agent:
            logger.warning("no_agents_available", tier=suggested_tier)
            return None

        return {
            "suggested_agent_id": str(best_agent.id),
            "suggested_agent_name": best_agent.full_name,
            "agent_tier": suggested_tier.value if suggested_tier else "l1_support",
            "recommended_tier": routing_data.get("recommended_tier"),
            "reasoning": routing_data.get("reasoning"),
            "confidence_score": routing_data.get("confidence_score", 0.8),
            "complexity_level": routing_data.get("complexity_level"),
            "estimated_resolution_time_minutes": routing_data.get("estimated_resolution_time_minutes", 15),
        }

    async def auto_assign_ticket(self, ticket_id: UUID) -> Optional[UUID]:
        """Auto-assign ticket to suggested agent and persist."""
        suggestion = await self.suggest_agent(ticket_id)
        if not suggestion:
            return None

        ticket = await self.db.get(Ticket, ticket_id)
        if not ticket:
            return None

        suggested_agent_id = UUID(suggestion["suggested_agent_id"])
        ticket.agent_id = suggested_agent_id
        await self.db.flush()

        logger.info(
            "ticket_auto_assigned",
            ticket_id=str(ticket_id),
            agent_id=str(suggested_agent_id),
            reasoning=suggestion.get("reasoning"),
        )
        return suggested_agent_id

    async def _get_ticket_with_messages(self, ticket_id: UUID) -> Optional[Ticket]:
        result = await self.db.execute(
            select(Ticket)
            .where(Ticket.id == ticket_id)
            .options(selectinload(Ticket.messages))
        )
        return result.scalar_one_or_none()

    def _format_conversation(self, messages) -> str:
        """Format messages for LLM analysis."""
        lines = []
        for i, msg in enumerate(messages):
            sender = "Customer" if msg.sender_type == "customer" else "Agent"
            lines.append(f"{sender}: {msg.content}")
        return "\n".join(lines)

    async def _get_routing_suggestion(
        self,
        ticket: Ticket,
        intent: str,
        conversation: str,
    ) -> Dict[str, Any]:
        """Get routing suggestion from Claude."""
        user_prompt = f"""
Analyze this support ticket and recommend the best agent tier.

Ticket #{ticket.ticket_number}
Subject: {ticket.subject}
Channel: {ticket.channel.value if ticket.channel else 'unknown'}
Priority: {ticket.priority.value if ticket.priority else 'medium'}
Detected Intent: {intent}

Customer-Agent Conversation:
{conversation}

Return JSON with:
- recommended_tier: l1_support | l2_support | technical | complaints | retention
- reasoning: brief explanation
- confidence_score: 0.0-1.0
- complexity_level: simple | moderate | complex | critical
- estimated_resolution_time_minutes: number
"""

        result = await chat_completion_json(
            messages=[
                {"role": "system", "content": ROUTING_SYSTEM},
                {"role": "user", "content": user_prompt},
            ],
            temperature=0.1,
            max_tokens=1000,
        )
        return result

    async def _find_best_agent(self, tier: Optional[AgentTier]) -> Optional[User]:
        """Find agent with lowest current ticket load for this tier.
        Falls back to any active agent if no tier-matched agent exists."""
        from app.models.ticket import Ticket as TicketModel
        from app.models.user import UserRole

        if tier is not None:
            result = await self.db.execute(
                select(User, func.count(TicketModel.id).label("open_count"))
                .where(
                    User.agent_tier == tier,
                    User.is_active == True,
                )
                .outerjoin(TicketModel, TicketModel.agent_id == User.id)
                .group_by(User.id)
                .order_by(func.count(TicketModel.id).asc())
                .limit(1)
            )
            row = result.first()
            if row:
                return row[0]

        # Fallback: any active agent with lowest ticket load
        fallback = await self.db.execute(
            select(User, func.count(TicketModel.id).label("open_count"))
            .where(
                User.is_active == True,
                User.role == UserRole.AGENT,
            )
            .outerjoin(TicketModel, TicketModel.agent_id == User.id)
            .group_by(User.id)
            .order_by(func.count(TicketModel.id).asc())
            .limit(1)
        )
        row = fallback.first()
        return row[0] if row else None

    async def bulk_suggest_routing(self, ticket_ids: list[UUID]) -> list[Dict[str, Any]]:
        """Suggest routing for multiple tickets."""
        suggestions = []
        for ticket_id in ticket_ids:
            try:
                suggestion = await self.suggest_agent(ticket_id)
                if suggestion:
                    suggestion["ticket_id"] = str(ticket_id)
                    suggestions.append(suggestion)
            except Exception as e:
                logger.error("routing_suggestion_failed", ticket_id=str(ticket_id), error=str(e))
        return suggestions
