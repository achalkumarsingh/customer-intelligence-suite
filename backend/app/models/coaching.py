"""
Coaching & feedback models for agent performance improvement.
"""

from sqlalchemy import Column, String, Text, Float, ForeignKey, JSON, Enum, Integer
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
import enum

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKeyMixin


class CoachingCategory(str, enum.Enum):
    EMPATHY = "empathy"
    KNOWLEDGE = "knowledge"
    COMMUNICATION = "communication"
    COMPLIANCE = "compliance"
    EFFICIENCY = "efficiency"
    DEESCALATION = "deescalation"
    RESOLUTION = "resolution"


class CoachingNote(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """AI-generated coaching insight for an agent."""
    __tablename__ = "coaching_notes"

    agent_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)

    # Can reference a specific ticket or call
    ticket_id = Column(UUID(as_uuid=True), ForeignKey("tickets.id"), nullable=True)
    call_id = Column(UUID(as_uuid=True), ForeignKey("calls.id"), nullable=True)

    category = Column(Enum(CoachingCategory), nullable=False)
    title = Column(String(500), nullable=False)
    coaching_text = Column(Text, nullable=False)  # The actual feedback

    # What went well / what to improve
    strengths = Column(JSON, default=list)  # ["Good empathy in opening", ...]
    improvements = Column(JSON, default=list)  # ["Could have offered follow-up", ...]
    suggested_actions = Column(JSON, default=list)  # ["Review KB article #123", ...]

    # Impact priority (higher = more important to address)
    priority_score = Column(Float, default=0.5)

    # Relationships
    agent = relationship("User", back_populates="coaching_notes")


class AgentPerformanceSummary(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """Rolling performance summary per agent per period."""
    __tablename__ = "agent_performance_summaries"

    agent_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    period = Column(String(20), nullable=False)  # "2024-W01", "2024-01", etc.

    # Aggregated scores
    avg_ticket_score = Column(Float, nullable=True)
    avg_call_score = Column(Float, nullable=True)
    avg_empathy_score = Column(Float, nullable=True)
    avg_compliance_score = Column(Float, nullable=True)

    # Volume metrics
    total_tickets = Column(Integer, default=0)
    total_calls = Column(Integer, default=0)
    total_escalations = Column(Integer, default=0)
    first_contact_resolution_rate = Column(Float, nullable=True)
    avg_handle_time_seconds = Column(Integer, nullable=True)

    # Trends
    score_trend = Column(String(20), nullable=True)  # "improving", "stable", "declining"
    compliance_flags_count = Column(Integer, default=0)
    customer_satisfaction_avg = Column(Float, nullable=True)

    # Top strengths and weaknesses for the period
    top_strengths = Column(JSON, default=list)
    top_weaknesses = Column(JSON, default=list)
