"""
Knowledge Gap schemas.
"""

from typing import Optional, List
from uuid import UUID
from datetime import datetime
from pydantic import BaseModel


class GapAnalysisRequest(BaseModel):
    days: int = 30  # analyze tickets from last N days
    accuracy_threshold: float = 60.0  # tickets with accuracy below this


class KnowledgeGapResponse(BaseModel):
    id: UUID
    topic: str
    gap_type: str
    evidence_ticket_ids: List[str]
    frequency: int
    suggested_article_title: Optional[str]
    suggested_article_content: Optional[str]
    priority: str
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}
