"""
Alert models — Churn Risk, SLA Breach, Customer Insight.
"""

import enum
from sqlalchemy import Column, String, Float, Integer, Boolean, Text, ForeignKey, Enum, DateTime
from sqlalchemy.dialects.postgresql import UUID, JSON
from sqlalchemy.orm import relationship

from app.core.database import Base
from app.models.base import UUIDPrimaryKeyMixin, TimestampMixin


class RiskLevel(str, enum.Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


class AlertStatus(str, enum.Enum):
    ACTIVE = "active"
    ACKNOWLEDGED = "acknowledged"
    RESOLVED = "resolved"


class SLARiskLevel(str, enum.Enum):
    WARNING = "warning"
    CRITICAL = "critical"
    BREACHED = "breached"


class ChurnAlert(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """Proactive churn risk alerts for customers."""
    __tablename__ = "churn_alerts"

    customer_id = Column(UUID(as_uuid=True), ForeignKey("customers.id"), nullable=False)
    risk_score = Column(Float, nullable=False, default=0.0)
    risk_level = Column(Enum(RiskLevel, name="risklevel", values_callable=lambda obj: [e.value for e in obj]), nullable=False, default=RiskLevel.LOW)
    risk_factors = Column(JSON, nullable=False, default=list)
    retention_playbook = Column(Text, nullable=True)
    status = Column(Enum(AlertStatus, name="alertstatus", values_callable=lambda obj: [e.value for e in obj]), nullable=False, default=AlertStatus.ACTIVE)
    resolved_by = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)

    customer = relationship("Customer", foreign_keys=[customer_id])


class SLAAlert(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """SLA breach prediction alerts."""
    __tablename__ = "sla_alerts"

    ticket_id = Column(UUID(as_uuid=True), ForeignKey("tickets.id"), nullable=False)
    predicted_breach_time = Column(DateTime(timezone=True), nullable=True)
    current_wait_hours = Column(Float, nullable=False, default=0.0)
    risk_level = Column(Enum(SLARiskLevel, name="slarisklevel", values_callable=lambda obj: [e.value for e in obj]), nullable=False)
    acknowledged = Column(Boolean, nullable=False, default=False)
    auto_escalated = Column(Boolean, nullable=False, default=False)
    notified_agent_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    notified_supervisor_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)

    ticket = relationship("Ticket", foreign_keys=[ticket_id])


class CustomerInsight(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """Cross-interaction pattern analysis for a customer."""
    __tablename__ = "customer_insights"

    customer_id = Column(UUID(as_uuid=True), ForeignKey("customers.id"), nullable=False, unique=True)
    total_interactions = Column(Integer, nullable=False, default=0)
    recurring_themes = Column(JSON, nullable=False, default=list)
    unresolved_issues = Column(JSON, nullable=False, default=list)
    sentiment_trend = Column(String(20), nullable=True)  # improving / stable / declining
    recommended_actions = Column(JSON, nullable=False, default=list)
    risk_level = Column(Enum(RiskLevel, name="risklevel", create_type=False, values_callable=lambda obj: [e.value for e in obj]), nullable=False, default=RiskLevel.LOW)
    ai_summary = Column(Text, nullable=True)

    customer = relationship("Customer", foreign_keys=[customer_id])
