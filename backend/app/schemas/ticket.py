"""
Ticket schemas for API input/output.
"""

from typing import Optional, List
from uuid import UUID
from datetime import datetime
from pydantic import BaseModel

from app.models.ticket import TicketChannel, TicketStatus, TicketPriority, CustomerIntent


class TicketMessageCreate(BaseModel):
    sender_type: str  # "customer" or "agent"
    content: str
    is_internal_note: bool = False


class TicketMessageResponse(BaseModel):
    id: UUID
    sender_type: str
    sender_name: Optional[str] = None
    content: str
    content_masked: Optional[str] = None
    is_internal_note: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class TicketCreate(BaseModel):
    subject: str
    description: str
    channel: TicketChannel
    priority: TicketPriority = TicketPriority.MEDIUM
    customer_id: UUID
    agent_id: Optional[UUID] = None
    customer_email: Optional[str] = None
    messages: Optional[List[TicketMessageCreate]] = None


class TicketUpdate(BaseModel):
    subject: Optional[str] = None
    status: Optional[TicketStatus] = None
    priority: Optional[TicketPriority] = None
    agent_id: Optional[UUID] = None


class TicketResponse(BaseModel):
    id: UUID
    ticket_number: str
    subject: str
    description: str
    channel: TicketChannel
    status: TicketStatus
    priority: TicketPriority
    customer_id: UUID
    customer_name: Optional[str] = None
    customer_email: Optional[str] = None
    agent_id: Optional[UUID] = None
    agent_name: Optional[str] = None
    detected_intent: Optional[CustomerIntent] = None
    escalation_risk: Optional[float] = None
    is_repeat_issue: bool = False
    is_high_value_customer: bool = False
    sla_breach_risk: Optional[float] = None
    tags: List[str] = []
    sla_deadline: Optional[datetime] = None
    sla_breach_at: Optional[datetime] = None
    first_response_at: Optional[datetime] = None
    resolved_at: Optional[datetime] = None
    agent_id: Optional[UUID]
    detected_intent: Optional[CustomerIntent]
    escalation_risk: Optional[float]
    is_repeat_issue: bool
    is_high_value_customer: bool
    sla_breach_risk: Optional[float]
    tags: List[str]
    sla_deadline: Optional[datetime]
    first_response_at: Optional[datetime]
    resolved_at: Optional[datetime]
    source: Optional[str] = "manual"
    integration_id: Optional[UUID] = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class TicketListResponse(BaseModel):
    items: List[TicketResponse]
    total: int
    page: int
    page_size: int


class TicketBulkUpload(BaseModel):
    """For bulk-importing tickets from CSV/JSON."""
    tickets: List[TicketCreate]
