"""
Alert schemas — Churn Risk, SLA Breach, Customer Insight.
"""

from typing import Optional, List, Dict, Any
from uuid import UUID
from datetime import datetime
from pydantic import BaseModel


class ChurnAlertResponse(BaseModel):
    id: UUID
    customer_id: UUID
    risk_score: float
    risk_level: str
    risk_factors: List[str]
    retention_playbook: Optional[str]
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}


class SLAAlertResponse(BaseModel):
    id: UUID
    ticket_id: UUID
    predicted_breach_time: Optional[datetime]
    current_wait_hours: float
    risk_level: str
    auto_escalated: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class CustomerInsightResponse(BaseModel):
    id: UUID
    customer_id: UUID
    total_interactions: int
    recurring_themes: List[str]
    unresolved_issues: List[str]
    sentiment_trend: Optional[str]
    recommended_actions: List[str]
    risk_level: str
    ai_summary: Optional[str]
    created_at: datetime

    model_config = {"from_attributes": True}


class InteractionTimelineItem(BaseModel):
    date: str
    channel: str
    type: str  # "ticket" or "call"
    reference: str
    subject: Optional[str]
    status: str
    sentiment: Optional[str]
    escalation_risk: Optional[float]
