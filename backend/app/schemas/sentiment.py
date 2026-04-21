"""
Sentiment analysis schemas.
"""

from typing import Optional, List, Dict, Any
from uuid import UUID
from datetime import datetime
from pydantic import BaseModel

from app.models.sentiment import SentimentLabel


class SentimentAnalysisResponse(BaseModel):
    id: UUID
    ticket_id: UUID
    overall_sentiment: SentimentLabel
    overall_score: float
    sentiment_trajectory: List[Dict[str, Any]]
    frustration_detected: float
    frustration_triggers: List[str]
    escalation_likelihood: float
    agent_empathy_score: Optional[float]
    empathy_evidence: List[str]
    created_at: datetime

    model_config = {"from_attributes": True}


class CallSentimentResponse(BaseModel):
    id: UUID
    call_id: UUID
    overall_sentiment: SentimentLabel
    overall_score: float
    sentiment_timeline: List[Dict[str, Any]]
    frustration_peaks: List[Dict[str, Any]]
    deescalation_moments: List[Dict[str, Any]]
    escalation_likelihood: float
    agent_empathy_score: Optional[float]
    created_at: datetime

    model_config = {"from_attributes": True}
