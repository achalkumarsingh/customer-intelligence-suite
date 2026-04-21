"""
Audit log — immutable record of all system actions for compliance.
"""

from sqlalchemy import Column, String, Text, JSON
from sqlalchemy.dialects.postgresql import UUID

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKeyMixin


class AuditLog(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "audit_logs"

    user_id = Column(UUID(as_uuid=True), nullable=True)  # None for system actions
    action = Column(String(100), nullable=False, index=True)  # e.g., "ticket.scored", "call.transcribed"
    resource_type = Column(String(50), nullable=False)  # "ticket", "call", "user", etc.
    resource_id = Column(String(100), nullable=True)
    details = Column(JSON, default=dict)
    ip_address = Column(String(45), nullable=True)
    user_agent = Column(String(500), nullable=True)
