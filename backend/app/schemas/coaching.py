"""
Coaching and performance schemas.
"""

from typing import Optional, List, Dict, Any
from uuid import UUID
from datetime import datetime
from pydantic import BaseModel

from app.models.coaching import CoachingCategory


class CoachingNoteResponse(BaseModel):
    id: UUID
    agent_id: UUID
    ticket_id: Optional[UUID]
    call_id: Optional[UUID]
    category: CoachingCategory
    title: str
    coaching_text: str
    strengths: List[str]
    improvements: List[str]
    suggested_actions: List[str]
    priority_score: float
    created_at: datetime

    model_config = {"from_attributes": True}


class AgentPerformanceResponse(BaseModel):
    id: UUID
    agent_id: UUID
    period: str
    avg_ticket_score: Optional[float]
    avg_call_score: Optional[float]
    avg_empathy_score: Optional[float]
    avg_compliance_score: Optional[float]
    total_tickets: int
    total_calls: int
    total_escalations: int
    first_contact_resolution_rate: Optional[float]
    avg_handle_time_seconds: Optional[int]
    score_trend: Optional[str]
    compliance_flags_count: int
    customer_satisfaction_avg: Optional[float]
    top_strengths: List[str]
    top_weaknesses: List[str]
    created_at: datetime

    model_config = {"from_attributes": True}
