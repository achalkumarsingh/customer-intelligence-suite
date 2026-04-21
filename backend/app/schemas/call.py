"""
Call schemas for API input/output.
"""

from typing import Optional, List, Dict, Any
from uuid import UUID
from datetime import datetime
from pydantic import BaseModel, UUID4, field_validator

from app.models.call import CallType, CallStatus


class CallCreate(BaseModel):
    call_type: CallType
    customer_id: UUID
    agent_id: Optional[UUID] = None
    duration_seconds: Optional[int] = None
    call_started_at: Optional[datetime] = None
    call_ended_at: Optional[datetime] = None


class CallResponse(BaseModel):
    id: UUID
    call_reference: str
    call_type: CallType
    status: CallStatus
    customer_id: UUID
    agent_id: UUID
    duration_seconds: Optional[int]
    call_started_at: Optional[datetime]
    call_ended_at: Optional[datetime]
    transcript_raw: Optional[str]
    transcript_segments: Optional[List[Dict[str, Any]]]
    escalation_risk: Optional[float]
    churn_risk: Optional[float]
    is_repeat_caller: bool
    summary: Optional[str]
    created_at: datetime

    model_config = {"from_attributes": True}


class CallListResponse(BaseModel):
    items: List[CallResponse]
    total: int
    page: int
    page_size: int


class TranscriptionResponse(BaseModel):
    call_id: UUID
    transcript: str
    segments: List[Dict[str, Any]]
    duration_seconds: int


class CallAuditSummary(BaseModel):
    overall_score: float = 0
    greeting_verification_score: float = 0
    knowledge_accuracy_score: float = 0
    diagnosis_effectiveness_score: float = 0
    listen_talk_ratio: Optional[float] = None
    empathy_score: float = 0
    deescalation_score: float = 0
    resolution_clarity_score: float = 0
    closure_score: float = 0
    score_explanations: Optional[dict] = None
    team_avg_score: Optional[float] = None
    percentile_rank: Optional[int] = None

    model_config = {"from_attributes": True}


class CallSentimentSummary(BaseModel):
    overall_sentiment: str = "neutral"
    overall_score: float = 0.0
    escalation_likelihood: float = 0.0
    agent_empathy_score: Optional[float] = None
    sentiment_timeline: Optional[List[Any]] = None
    frustration_peaks: Optional[List[Any]] = None
    deescalation_moments: Optional[List[Any]] = None

    model_config = {"from_attributes": True}

    @field_validator("overall_sentiment", mode="before")
    @classmethod
    def _sentiment_str(cls, v):
        if v is None:
            return "neutral"
        return v.value if hasattr(v, "value") else str(v)


class CallEnrichedResponse(BaseModel):
    id: UUID4
    call_reference: str
    call_type: str
    status: str
    customer_id: UUID4
    agent_id: Optional[UUID4] = None
    customer_name: Optional[str] = None
    customer_phone: Optional[str] = None
    agent_name: Optional[str] = None
    duration_seconds: Optional[int] = None
    call_started_at: Optional[datetime] = None
    call_ended_at: Optional[datetime] = None
    audio_file_path: Optional[str] = None
    transcript_raw: Optional[str] = None
    transcript_segments: Optional[List[Any]] = None
    summary: Optional[str] = None
    escalation_risk: Optional[float] = None
    churn_risk: Optional[float] = None
    is_repeat_caller: bool = False
    key_moments: Optional[List[Any]] = None
    twilio_call_sid: Optional[str] = None
    created_at: datetime
    audit_score: Optional[CallAuditSummary] = None
    sentiment_analysis: Optional[CallSentimentSummary] = None

    model_config = {"from_attributes": True}

    @field_validator("call_type", "status", mode="before")
    @classmethod
    def _enum_str(cls, v):
        if v is None:
            return v
        return v.value if hasattr(v, "value") else str(v)


class CallEnrichedListResponse(BaseModel):
    items: List[CallEnrichedResponse]
    total: int
    page: int
    page_size: int


class TwilioTokenResponse(BaseModel):
    token: str
    identity: str
    ttl: int


class CallCreateFromDial(BaseModel):
    customer_id: str
    customer_phone: str
    call_type: str = "support"
