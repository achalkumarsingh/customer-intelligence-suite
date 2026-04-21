"""
Audit models — quality scores for tickets and calls.
Every score is explainable with specific evidence references.
"""

from sqlalchemy import Column, String, Text, Float, Integer, ForeignKey, JSON, Enum
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
import enum

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKeyMixin


class TicketAuditScore(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """Quality score for a ticket interaction, broken down by criteria."""
    __tablename__ = "ticket_audit_scores"

    ticket_id = Column(UUID(as_uuid=True), ForeignKey("tickets.id"), unique=True, nullable=False)
    agent_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)

    # Overall score (0-100)
    overall_score = Column(Float, nullable=False)

    # Individual criteria scores (0-100 each)
    greeting_score = Column(Float, nullable=False, default=0)
    compliance_score = Column(Float, nullable=False, default=0)
    accuracy_score = Column(Float, nullable=False, default=0)
    response_time_score = Column(Float, nullable=False, default=0)
    empathy_score = Column(Float, nullable=False, default=0)
    clarity_score = Column(Float, nullable=False, default=0)
    resolution_score = Column(Float, nullable=False, default=0)
    closure_score = Column(Float, nullable=False, default=0)

    # Explainability — why each score was given
    score_explanations = Column(JSON, nullable=False, default=dict)
    # Example: {"greeting_score": {"score": 80, "reason": "Professional greeting but missed customer name", "evidence": "Hi, how can I help?"}}

    # Benchmark context
    team_avg_score = Column(Float, nullable=True)
    percentile_rank = Column(Integer, nullable=True)  # 0-100

    # Relationships
    ticket = relationship("Ticket", back_populates="audit_score")
    agent = relationship("User", back_populates="audit_scores")


class CallAuditScore(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """Quality score for a phone call, with transcript references."""
    __tablename__ = "call_audit_scores"

    call_id = Column(UUID(as_uuid=True), ForeignKey("calls.id"), unique=True, nullable=False)
    agent_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)

    overall_score = Column(Float, nullable=False)

    # Call-specific criteria (0-100 each)
    greeting_verification_score = Column(Float, nullable=False, default=0)
    knowledge_accuracy_score = Column(Float, nullable=False, default=0)
    diagnosis_effectiveness_score = Column(Float, nullable=False, default=0)
    listen_talk_ratio = Column(Float, nullable=True)  # % of time agent spent listening
    empathy_score = Column(Float, nullable=False, default=0)
    deescalation_score = Column(Float, nullable=False, default=0)
    resolution_clarity_score = Column(Float, nullable=False, default=0)
    closure_score = Column(Float, nullable=False, default=0)

    # Explainability with transcript references
    score_explanations = Column(JSON, nullable=False, default=dict)
    # Example: {"empathy_score": {"score": 90, "reason": "...", "transcript_ref": "00:02:15 - 00:02:45"}}

    team_avg_score = Column(Float, nullable=True)
    percentile_rank = Column(Integer, nullable=True)

    # Relationships
    call = relationship("Call", back_populates="audit_score")
    agent = relationship("User", back_populates="call_scores")
