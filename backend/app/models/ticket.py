"""
Ticket model — represents a customer support interaction (email/chat/ticket).
This is the primary entity audited by the system.
"""

from sqlalchemy import (
    Column, String, Text, Enum, ForeignKey, Integer, Float, Boolean, JSON,
    DateTime,
)
from sqlalchemy.dialects.postgresql import UUID, ARRAY
from sqlalchemy.orm import relationship
import enum

# Ticket source constants (not an Enum to avoid extra PG type)
TICKET_SOURCE_MANUAL = "manual"
TICKET_SOURCE_WEBHOOK = "webhook"
TICKET_SOURCE_WIDGET = "widget"
TICKET_SOURCE_WEBSOCKET = "websocket"

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKeyMixin


class TicketChannel(str, enum.Enum):
    EMAIL = "email"
    CHAT = "chat"
    PHONE = "phone"
    SOCIAL = "social"
    WEB_FORM = "web_form"


class TicketStatus(str, enum.Enum):
    OPEN = "open"
    IN_PROGRESS = "in_progress"
    WAITING_CUSTOMER = "waiting_customer"
    ESCALATED = "escalated"
    RESOLVED = "resolved"
    CLOSED = "closed"


class TicketPriority(str, enum.Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


class CustomerIntent(str, enum.Enum):
    INFORMATION_REQUEST = "information_request"
    COMPLAINT = "complaint"
    REFUND = "refund"
    CANCELLATION = "cancellation"
    TECHNICAL_ISSUE = "technical_issue"
    BILLING = "billing"
    FEEDBACK = "feedback"
    OTHER = "other"


class Ticket(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "tickets"

    # Core fields
    ticket_number = Column(String(50), unique=True, nullable=False, index=True)
    subject = Column(String(500), nullable=False)
    description = Column(Text, nullable=False)
    channel = Column(Enum(TicketChannel), nullable=False)
    status = Column(Enum(TicketStatus), default=TicketStatus.OPEN, nullable=False)
    priority = Column(Enum(TicketPriority), default=TicketPriority.MEDIUM, nullable=False)

    # Customer info
    customer_id = Column(UUID(as_uuid=True), ForeignKey("customers.id"), nullable=False)
    customer_email = Column(String(255), nullable=True)

    # Assignment
    agent_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)

    # AI-detected fields (populated by audit engine)
    detected_intent = Column(Enum(CustomerIntent), nullable=True)
    escalation_risk = Column(Float, nullable=True)  # 0.0 - 1.0
    is_repeat_issue = Column(Boolean, default=False)
    is_high_value_customer = Column(Boolean, default=False)
    sla_breach_risk = Column(Float, nullable=True)  # 0.0 - 1.0
    tags = Column(JSON, default=list)

    # SLA tracking
    sla_deadline = Column(DateTime(timezone=True), nullable=True)
    first_response_at = Column(DateTime(timezone=True), nullable=True)
    resolved_at = Column(DateTime(timezone=True), nullable=True)

    # Integration tracking
    source = Column(String(20), default=TICKET_SOURCE_MANUAL, nullable=False)
    integration_id = Column(UUID(as_uuid=True), ForeignKey("company_integrations.id"), nullable=True)

    # Relationships
    customer = relationship("Customer", back_populates="tickets")
    assigned_agent = relationship("User", back_populates="assigned_tickets")
    integration = relationship("CompanyIntegration", back_populates="tickets", foreign_keys=[integration_id])
    messages = relationship("TicketMessage", back_populates="ticket", order_by="TicketMessage.created_at")
    audit_score = relationship("TicketAuditScore", back_populates="ticket", uselist=False)
    sentiment_analysis = relationship("SentimentAnalysis", back_populates="ticket", uselist=False)
    compliance_flags = relationship("ComplianceFlag", back_populates="ticket")


class TicketMessage(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """Individual messages within a ticket conversation."""
    __tablename__ = "ticket_messages"

    ticket_id = Column(UUID(as_uuid=True), ForeignKey("tickets.id"), nullable=False)
    sender_type = Column(String(20), nullable=False)  # "customer" or "agent"
    sender_id = Column(UUID(as_uuid=True), nullable=True)  # User ID if agent
    sender_name = Column(String(255), nullable=True)  # Display name for history
    content = Column(Text, nullable=False)
    content_masked = Column(Text, nullable=True)  # PII-masked version
    is_internal_note = Column(Boolean, default=False)

    # Relationships
    ticket = relationship("Ticket", back_populates="messages")
