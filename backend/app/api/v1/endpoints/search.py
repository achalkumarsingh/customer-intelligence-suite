"""
Search & Intelligence endpoints — structured + natural language queries.
"""

from typing import Optional, Dict, Any
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.user import User
from app.schemas.search import SearchQuery, SearchResponse, NaturalLanguageQuery, IntelligenceResponse
from app.middleware.auth import get_current_user

router = APIRouter(prefix="/search", tags=["Search & Intelligence"])


@router.post("/tickets")
async def search_tickets(
    query: Optional[str] = None,
    status: Optional[str] = None,
    min_escalation_risk: Optional[float] = None,
    agent_id: Optional[UUID] = None,
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Search tickets with structured filters."""
    from app.services.search.search_service import SearchService
    service = SearchService(db)
    return await service.search_tickets(
        query=query,
        status=status,
        min_escalation_risk=min_escalation_risk,
        agent_id=agent_id,
        limit=limit,
        offset=offset,
    )


@router.post("/calls")
async def search_calls(
    query: Optional[str] = None,
    min_escalation_risk: Optional[float] = None,
    agent_id: Optional[UUID] = None,
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Search calls with structured filters."""
    from app.services.search.search_service import SearchService
    service = SearchService(db)
    return await service.search_calls(
        query=query,
        min_escalation_risk=min_escalation_risk,
        agent_id=agent_id,
        limit=limit,
        offset=offset,
    )


@router.post("/ask", response_model=IntelligenceResponse)
async def ask_question(
    payload: NaturalLanguageQuery,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Ask a natural language question about support data.

    Examples:
    - "Show me tickets with escalation risk last week"
    - "Which agents have low empathy scores?"
    - "What are the top 5 recurring complaints?"
    """
    from app.services.search.search_service import SearchService
    service = SearchService(db)
    result = await service.natural_language_query(payload.question)
    return IntelligenceResponse(**result)


@router.get("/ticket-summary/{ticket_id}")
async def get_ticket_summary(
    ticket_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get AI-generated summary of a ticket."""
    from app.services.search.search_service import SearchService
    service = SearchService(db)
    summary = await service.generate_ticket_summary(ticket_id)
    return {"ticket_id": str(ticket_id), "summary": summary}
