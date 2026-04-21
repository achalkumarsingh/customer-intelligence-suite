"""
Compliance flag schemas.
"""

from typing import Optional, List
from uuid import UUID
from datetime import datetime
from pydantic import BaseModel

from app.models.compliance import ComplianceFlagType, ComplianceSeverity


class ComplianceFlagResponse(BaseModel):
    id: UUID
    ticket_id: Optional[UUID]
    call_id: Optional[UUID]
    agent_id: Optional[UUID]
    flag_type: ComplianceFlagType
    severity: ComplianceSeverity
    description: str
    evidence: Optional[str]
    evidence_location: Optional[str]
    is_resolved: bool
    resolved_by: Optional[UUID]
    resolution_notes: Optional[str]
    created_at: datetime

    model_config = {"from_attributes": True}


class ComplianceFlagCreate(BaseModel):
    ticket_id: Optional[UUID] = None
    call_id: Optional[UUID] = None
    agent_id: Optional[UUID] = None
    flag_type: ComplianceFlagType
    severity: ComplianceSeverity
    description: str
    evidence: Optional[str] = None
    evidence_location: Optional[str] = None


class ComplianceFlagResolve(BaseModel):
    resolution_notes: str


class ComplianceReportResponse(BaseModel):
    total_flags: int
    by_severity: dict
    by_type: dict
    unresolved_count: int
    flags: List[ComplianceFlagResponse]
