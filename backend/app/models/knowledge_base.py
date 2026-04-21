"""
Knowledge Base model — stores KB articles for agent copilot lookup.
"""

from sqlalchemy import Column, String, Text, Boolean, JSON, Float
from sqlalchemy.dialects.postgresql import UUID, ARRAY

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKeyMixin


class KnowledgeBaseArticle(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "knowledge_base_articles"

    title = Column(String(500), nullable=False)
    content = Column(Text, nullable=False)
    category = Column(String(100), nullable=True)
    tags = Column(JSON, default=list)
    is_active = Column(Boolean, default=True)

    # For semantic search — embedding stored as JSON array of floats
    embedding = Column(JSON, nullable=True)

    # Usage tracking
    times_referenced = Column(Float, default=0)
