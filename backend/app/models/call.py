"""
Call model — represents a phone support call with transcription.
"""

from sqlalchemy import Column, String, Text, Float, Integer, ForeignKey, JSON, Enum, Boolean, DateTime
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
import enum

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKeyMixin


class CallType(str, enum.Enum):
    SUPPORT = "support"
    TECHNICAL = "technical"
    COMPLAINTS = "complaints"
    RETENTION = "retention"
    BILLING = "billing"


class CallStatus(str, enum.Enum):
    PENDING_TRANSCRIPTION = "pending_transcription"
    TRANSCRIBING = "transcribing"
    TRANSCRIBED = "transcribed"
    ANALYZING = "analyzing"
    ANALYZED = "analyzed"
    FAILED = "failed"


class Call(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "calls"

    # Core fields
    call_reference = Column(String(50), unique=True, nullable=False, index=True)
    call_type = Column(Enum(CallType), nullable=False)
    status = Column(Enum(CallStatus), default=CallStatus.PENDING_TRANSCRIPTION, nullable=False)

    # Participants
    customer_id = Column(UUID(as_uuid=True), ForeignKey("customers.id"), nullable=False)
    agent_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)

    # Audio
    audio_file_path = Column(String(1024), nullable=True)
    twilio_call_sid = Column(String(64), nullable=True, index=True)
    duration_seconds = Column(Integer, nullable=True)
    call_started_at = Column(DateTime(timezone=True), nullable=True)
    call_ended_at = Column(DateTime(timezone=True), nullable=True)

    # Transcription
    transcript_raw = Column(Text, nullable=True)  # Full transcript
    transcript_segments = Column(JSON, nullable=True)  # Speaker-separated segments
    # Example: [{"speaker": "agent", "start": 0.0, "end": 5.2, "text": "Hello..."}]

    # AI-detected fields
    escalation_risk = Column(Float, nullable=True)
    churn_risk = Column(Float, nullable=True)
    is_repeat_caller = Column(Boolean, default=False)
    unresolved_issues = Column(JSON, default=list)
    key_moments = Column(JSON, default=list)  # Timestamps of critical moments
    summary = Column(Text, nullable=True)

    # Relationships
    customer = relationship("Customer")
    audit_score = relationship("CallAuditScore", back_populates="call", uselist=False)
    sentiment_analysis = relationship("CallSentimentAnalysis", back_populates="call", uselist=False)
