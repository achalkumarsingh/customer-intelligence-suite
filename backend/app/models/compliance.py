"""
Compliance flags and risk monitoring records.
Tracks policy violations, PII exposure, and regulatory risks.
"""

from sqlalchemy import Column, String, Text, Float, ForeignKey, JSON, Enum, Boolean
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
import enum

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKeyMixin


class ComplianceSeverity(str, enum.Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


class ComplianceFlagType(str, enum.Enum):
    MISSING_DISCLOSURE = "missing_disclosure"
    POLICY_VIOLATION = "policy_violation"
    INCORRECT_COMMITMENT = "incorrect_commitment"
    ESCALATION_WORTHY = "escalation_worthy"
    LEGAL_RISK = "legal_risk"
    PII_EXPOSURE = "pii_exposure"
    SCRIPT_DEVIATION = "script_deviation"
    SLA_BREACH = "sla_breach"


class ComplianceFlag(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """A compliance or risk flag raised by the audit engine."""
    __tablename__ = "compliance_flags"

    # Can reference a ticket or call
    ticket_id = Column(UUID(as_uuid=True), ForeignKey("tickets.id"), nullable=True)
    call_id = Column(UUID(as_uuid=True), ForeignKey("calls.id"), nullable=True)
    agent_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)

    flag_type = Column(Enum(ComplianceFlagType), nullable=False)
    severity = Column(Enum(ComplianceSeverity), nullable=False)
    description = Column(Text, nullable=False)
    evidence = Column(Text, nullable=True)  # The specific content that triggered the flag
    evidence_location = Column(String(255), nullable=True)  # Message index or timestamp

    # Resolution
    is_resolved = Column(Boolean, default=False)
    resolved_by = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    resolution_notes = Column(Text, nullable=True)

    # Relationships
    ticket = relationship("Ticket", back_populates="compliance_flags")
