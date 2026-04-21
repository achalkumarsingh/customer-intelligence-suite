"""
Agent Coaching & Performance endpoints.
"""

from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.user import User
from app.schemas.coaching import CoachingNoteResponse, AgentPerformanceResponse
from app.middleware.auth import get_current_user, require_supervisor

router = APIRouter(prefix="/coaching", tags=["Coaching"])


@router.post("/generate/{agent_id}", response_model=CoachingNoteResponse)
async def generate_coaching(
    agent_id: UUID,
    ticket_id: Optional[UUID] = None,
    call_id: Optional[UUID] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
):
    """Generate coaching note for an agent based on a specific interaction."""
    from app.services.coaching.coaching_engine import CoachingEngine
    engine = CoachingEngine(db)
    note = await engine.generate_coaching(agent_id, ticket_id, call_id)
    return note


@router.get("/history/{agent_id}", response_model=List[CoachingNoteResponse])
async def get_coaching_history(
    agent_id: UUID,
    limit: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get coaching history for an agent."""
    from app.services.coaching.coaching_engine import CoachingEngine
    engine = CoachingEngine(db)
    notes = await engine.get_agent_coaching_history(agent_id, limit)
    return notes


@router.post("/performance/{agent_id}", response_model=AgentPerformanceResponse)
async def compute_performance(
    agent_id: UUID,
    period: str = Query(..., description="Period like '2024-W01' or '2024-01'"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
):
    """Compute performance summary for an agent for a specific period."""
    from app.services.coaching.coaching_engine import CoachingEngine
    engine = CoachingEngine(db)
    summary = await engine.compute_performance_summary(agent_id, period)
    return summary
