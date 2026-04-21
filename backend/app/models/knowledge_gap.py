"""
Knowledge Gap model — detects missing or outdated KB articles.
"""

import enum
from sqlalchemy import Column, String, Integer, Text, Enum
from sqlalchemy.dialects.postgresql import JSON

from app.core.database import Base
from app.models.base import UUIDPrimaryKeyMixin, TimestampMixin


class GapType(str, enum.Enum):
    MISSING_ARTICLE = "missing_article"
    OUTDATED_ARTICLE = "outdated_article"
    INCOMPLETE_ARTICLE = "incomplete_article"


class GapStatus(str, enum.Enum):
    OPEN = "open"
    IN_PROGRESS = "in_progress"
    RESOLVED = "resolved"


class GapPriority(str, enum.Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


class KnowledgeGap(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """Detected knowledge base gaps from ticket analysis."""
    __tablename__ = "knowledge_gaps"

    topic = Column(String(500), nullable=False)
    gap_type = Column(Enum(GapType, name="gaptype", values_callable=lambda obj: [e.value for e in obj]), nullable=False)
    evidence_ticket_ids = Column(JSON, nullable=False, default=list)
    frequency = Column(Integer, nullable=False, default=1)
    suggested_article_title = Column(String(500), nullable=True)
    suggested_article_content = Column(Text, nullable=True)
    priority = Column(Enum(GapPriority, name="gappriority", values_callable=lambda obj: [e.value for e in obj]), nullable=False, default=GapPriority.MEDIUM)
    status = Column(Enum(GapStatus, name="gapstatus", values_callable=lambda obj: [e.value for e in obj]), nullable=False, default=GapStatus.OPEN)
