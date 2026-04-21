"""
Dashboard schemas — aggregated metrics for management.
"""

from typing import Optional, List, Dict, Any
from datetime import datetime
from pydantic import BaseModel


class DateRangeFilter(BaseModel):
    start_date: Optional[datetime] = None
    end_date: Optional[datetime] = None
    team_id: Optional[str] = None
    agent_id: Optional[str] = None


class QualityTrendPoint(BaseModel):
    date: str
    avg_score: float
    ticket_count: int


class DashboardOverview(BaseModel):
    total_tickets: int
    total_calls: int
    avg_ticket_score: float
    avg_call_score: float
    escalation_rate: float
    compliance_flag_count: int
    avg_first_response_minutes: float
    avg_resolution_hours: float
    fcr_rate: float  # First Contact Resolution
    quality_trend: List[QualityTrendPoint]


class AgentLeaderboard(BaseModel):
    agent_id: str
    agent_name: str
    avg_score: float
    ticket_count: int
    escalation_count: int
    fcr_rate: float
    rank: int


class ComplaintTheme(BaseModel):
    theme: str
    count: int
    avg_sentiment: float
    trend: str  # "rising", "stable", "declining"


class EscalationTrend(BaseModel):
    date: str
    escalation_count: int
    total_tickets: int
    rate: float


class ComplianceHeatmap(BaseModel):
    """Compliance risk by category and severity."""
    category: str
    low_count: int
    medium_count: int
    high_count: int
    critical_count: int


class DashboardResponse(BaseModel):
    overview: DashboardOverview
    top_agents: List[AgentLeaderboard]
    bottom_agents: List[AgentLeaderboard]
    complaint_themes: List[ComplaintTheme]
    escalation_trends: List[EscalationTrend]
    compliance_heatmap: List[ComplianceHeatmap]
