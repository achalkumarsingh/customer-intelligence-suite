"""
Quality Report model — automated trend reports.
"""

import enum
from sqlalchemy import Column, String, Text, Float, ForeignKey, Enum, DateTime
from sqlalchemy.dialects.postgresql import UUID, JSON
from sqlalchemy.orm import relationship

from app.core.database import Base
from app.models.base import UUIDPrimaryKeyMixin, TimestampMixin


class ReportType(str, enum.Enum):
    DAILY = "daily"
    WEEKLY = "weekly"
    MONTHLY = "monthly"


class QualityReport(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """Automated quality trend reports with AI insights."""
    __tablename__ = "quality_reports"

    report_type = Column(Enum(ReportType, name="reporttype", values_callable=lambda obj: [e.value for e in obj]), nullable=False)
    period_start = Column(DateTime(timezone=True), nullable=False)
    period_end = Column(DateTime(timezone=True), nullable=False)
    metrics_snapshot = Column(JSON, nullable=False, default=dict)
    ai_insights = Column(Text, nullable=True)
    anomalies = Column(JSON, nullable=False, default=list)
    recommendations = Column(JSON, nullable=False, default=list)
    generated_by = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)

    generator = relationship("User", foreign_keys=[generated_by])
