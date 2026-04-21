"""
Search, Summaries & Support Intelligence.
Natural language queries + structured search across tickets, calls, and agents.
"""

from typing import Optional, List, Dict, Any
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_, and_, func, desc

from app.models.ticket import Ticket, TicketMessage
from app.models.call import Call
from app.models.audit import TicketAuditScore, CallAuditScore
from app.models.user import User
from app.models.sentiment import SentimentAnalysis, SentimentLabel
from app.services.ai.llm_client import chat_completion, chat_completion_json
from app.services.ai.prompts import NL_QUERY_SYSTEM, SUMMARY_SYSTEM
from app.core.logging import get_logger

logger = get_logger(__name__)


class SearchService:
    """Provides search and natural language query capabilities."""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def search_tickets(
        self,
        query: Optional[str] = None,
        status: Optional[str] = None,
        sentiment: Optional[str] = None,
        min_escalation_risk: Optional[float] = None,
        max_score: Optional[float] = None,
        agent_id: Optional[UUID] = None,
        limit: int = 20,
        offset: int = 0,
    ) -> Dict[str, Any]:
        """Structured search across tickets with filters."""
        stmt = select(Ticket)
        filters = []

        if query:
            filters.append(
                or_(
                    Ticket.subject.ilike(f"%{query}%"),
                    Ticket.description.ilike(f"%{query}%"),
                )
            )

        if status:
            filters.append(Ticket.status == status)

        if min_escalation_risk is not None:
            filters.append(Ticket.escalation_risk >= min_escalation_risk)

        if agent_id:
            filters.append(Ticket.agent_id == agent_id)

        if filters:
            stmt = stmt.where(and_(*filters))

        # Count total
        count_stmt = select(func.count()).select_from(stmt.subquery())
        total = (await self.db.execute(count_stmt)).scalar() or 0

        # Paginate and fetch
        stmt = stmt.order_by(desc(Ticket.created_at)).offset(offset).limit(limit)
        result = await self.db.execute(stmt)
        tickets = result.scalars().all()

        return {
            "items": tickets,
            "total": total,
            "page": offset // limit + 1,
            "page_size": limit,
        }

    async def search_calls(
        self,
        query: Optional[str] = None,
        min_escalation_risk: Optional[float] = None,
        agent_id: Optional[UUID] = None,
        limit: int = 20,
        offset: int = 0,
    ) -> Dict[str, Any]:
        """Structured search across calls."""
        stmt = select(Call)
        filters = []

        if query:
            filters.append(Call.transcript_raw.ilike(f"%{query}%"))

        if min_escalation_risk is not None:
            filters.append(Call.escalation_risk >= min_escalation_risk)

        if agent_id:
            filters.append(Call.agent_id == agent_id)

        if filters:
            stmt = stmt.where(and_(*filters))

        count_stmt = select(func.count()).select_from(stmt.subquery())
        total = (await self.db.execute(count_stmt)).scalar() or 0

        stmt = stmt.order_by(desc(Call.created_at)).offset(offset).limit(limit)
        result = await self.db.execute(stmt)
        calls = result.scalars().all()

        return {
            "items": calls,
            "total": total,
            "page": offset // limit + 1,
            "page_size": limit,
        }

    async def natural_language_query(self, question: str) -> Dict[str, Any]:
        """Process a natural language question and return data + AI answer."""
        # Step 1: Convert NL question to structured query using LLM
        structured = await chat_completion_json(
            messages=[
                {"role": "system", "content": NL_QUERY_SYSTEM},
                {"role": "user", "content": question},
            ],
            temperature=0.1,
        )

        # Step 2: Execute the structured query
        resource_type = structured.get("resource_type", "all")
        filters = structured.get("filters", {})
        data = []

        if resource_type in ("ticket", "all"):
            tickets = await self.search_tickets(
                query=filters.get("keyword"),
                min_escalation_risk=filters.get("escalation_risk_min"),
                limit=structured.get("limit", 10),
            )
            data.extend([
                {"type": "ticket", "id": str(t.id), "subject": t.subject,
                 "status": t.status.value, "escalation_risk": t.escalation_risk}
                for t in tickets["items"]
            ])

        if resource_type in ("call", "all"):
            calls = await self.search_calls(
                query=filters.get("keyword"),
                min_escalation_risk=filters.get("escalation_risk_min"),
                limit=structured.get("limit", 10),
            )
            data.extend([
                {"type": "call", "id": str(c.id), "reference": c.call_reference,
                 "status": c.status.value, "escalation_risk": c.escalation_risk}
                for c in calls["items"]
            ])

        # Step 3: Generate AI summary of results
        summary = await chat_completion(
            messages=[
                {"role": "system", "content": SUMMARY_SYSTEM},
                {"role": "user", "content": f"Question: {question}\n\nData:\n{str(data[:20])}"},
            ],
            temperature=0.3,
            max_tokens=300,
        )

        return {
            "question": question,
            "answer": summary,
            "supporting_data": data,
            "confidence": 0.8,
            "structured_query": structured,
        }

    async def generate_ticket_summary(self, ticket_id: UUID) -> str:
        """Generate AI summary of a ticket."""
        ticket = await self.db.get(Ticket, ticket_id)
        if not ticket:
            raise ValueError(f"Ticket {ticket_id} not found")

        msg_result = await self.db.execute(
            select(TicketMessage)
            .where(TicketMessage.ticket_id == ticket_id)
            .order_by(TicketMessage.created_at)
        )
        messages = msg_result.scalars().all()

        conversation = "\n".join(
            f"{'Customer' if m.sender_type == 'customer' else 'Agent'}: {m.content}"
            for m in messages
        )

        summary = await chat_completion(
            messages=[
                {"role": "system", "content": "Summarize this support ticket in 3-5 sentences. Include: the issue, how it was handled, and the outcome."},
                {"role": "user", "content": f"Subject: {ticket.subject}\n\n{conversation}"},
            ],
            temperature=0.3,
            max_tokens=200,
        )

        return summary
