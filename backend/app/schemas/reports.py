"""
Quality Report schemas.
"""

from typing import Optional, List, Dict, Any
from uuid import UUID
from datetime import datetime
from pydantic import BaseModel


class ReportGenerateRequest(BaseModel):
    report_type: str = "weekly"  # daily, weekly, monthly


class QualityReportResponse(BaseModel):
    id: UUID
    report_type: str
    period_start: datetime
    period_end: datetime
    metrics_snapshot: Dict[str, Any]
    ai_insights: Optional[str]
    anomalies: List[Dict[str, Any]]
    recommendations: List[str]
    generated_by: Optional[UUID]
    created_at: datetime

    model_config = {"from_attributes": True}
