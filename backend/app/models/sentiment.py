"""
Sentiment analysis results for tickets and calls.
Tracks overall sentiment, shifts, and escalation likelihood.
"""

from sqlalchemy import Column, String, Text, Float, ForeignKey, JSON, Enum
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
import enum

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKeyMixin


class SentimentLabel(str, enum.Enum):
    VERY_NEGATIVE = "very_negative"
    NEGATIVE = "negative"
    NEUTRAL = "neutral"
    POSITIVE = "positive"
    VERY_POSITIVE = "very_positive"


class SentimentAnalysis(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """Sentiment analysis for a ticket interaction."""
    __tablename__ = "sentiment_analyses"

    ticket_id = Column(UUID(as_uuid=True), ForeignKey("tickets.id"), unique=True, nullable=False)

    # Overall sentiment
    overall_sentiment = Column(Enum(SentimentLabel), nullable=False)
    overall_score = Column(Float, nullable=False)  # -1.0 to 1.0

    # Per-message sentiment trajectory
    sentiment_trajectory = Column(JSON, default=list)
    # Example: [{"message_index": 0, "sentiment": "negative", "score": -0.6}, ...]

    # Frustration detection
    frustration_detected = Column(Float, default=0.0)  # 0.0 - 1.0
    frustration_triggers = Column(JSON, default=list)  # Specific phrases/moments

    # Escalation likelihood based on sentiment
    escalation_likelihood = Column(Float, default=0.0)  # 0.0 - 1.0

    # Agent empathy assessment
    agent_empathy_score = Column(Float, nullable=True)  # 0.0 - 1.0
    empathy_evidence = Column(JSON, default=list)  # Specific empathetic responses

    # Relationships
    ticket = relationship("Ticket", back_populates="sentiment_analysis")


class CallSentimentAnalysis(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """Sentiment analysis for a phone call."""
    __tablename__ = "call_sentiment_analyses"

    call_id = Column(UUID(as_uuid=True), ForeignKey("calls.id"), unique=True, nullable=False)

    overall_sentiment = Column(Enum(SentimentLabel), nullable=False)
    overall_score = Column(Float, nullable=False)

    # Time-based sentiment shifts (keyed by timestamp)
    sentiment_timeline = Column(JSON, default=list)
    # Example: [{"time_seconds": 30, "sentiment": "neutral", "score": 0.1}, ...]

    frustration_peaks = Column(JSON, default=list)  # Timestamps of high frustration
    deescalation_moments = Column(JSON, default=list)  # Where agent calmed customer

    escalation_likelihood = Column(Float, default=0.0)
    agent_empathy_score = Column(Float, nullable=True)

    # Relationships
    call = relationship("Call", back_populates="sentiment_analysis")
