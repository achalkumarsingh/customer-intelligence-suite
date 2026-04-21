"""
Audit score schemas.
"""

from typing import Optional, Dict, Any, List
from uuid import UUID
from datetime import datetime
from pydantic import BaseModel


class TicketAuditScoreResponse(BaseModel):
    id: UUID
    ticket_id: UUID
    agent_id: UUID
    overall_score: float
    greeting_score: float
    compliance_score: float
    accuracy_score: float
    response_time_score: float
    empathy_score: float
    clarity_score: float
    resolution_score: float
    closure_score: float
    score_explanations: Dict[str, Any]
    team_avg_score: Optional[float]
    percentile_rank: Optional[int]
    created_at: datetime

    model_config = {"from_attributes": True}


class CallAuditScoreResponse(BaseModel):
    id: UUID
    call_id: UUID
    agent_id: UUID
    overall_score: float
    greeting_verification_score: float
    knowledge_accuracy_score: float
    diagnosis_effectiveness_score: float
    listen_talk_ratio: Optional[float]
    empathy_score: float
    deescalation_score: float
    resolution_clarity_score: float
    closure_score: float
    score_explanations: Dict[str, Any]
    team_avg_score: Optional[float]
    percentile_rank: Optional[int]
    created_at: datetime

    model_config = {"from_attributes": True}


class AuditTriggerRequest(BaseModel):
    """Request to trigger audit on a specific ticket or call."""
    ticket_id: Optional[UUID] = None
    call_id: Optional[UUID] = None


class BulkAuditRequest(BaseModel):
    """Trigger audit on multiple tickets/calls."""
    ticket_ids: Optional[List[UUID]] = None
    call_ids: Optional[List[UUID]] = None
