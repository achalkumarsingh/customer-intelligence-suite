"""
User and Role models for RBAC authentication.
Roles: admin, supervisor, agent, viewer
"""

from sqlalchemy import (
    Column, String, Boolean, Enum, ForeignKey, Table, Text,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
import enum

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKeyMixin


class UserRole(str, enum.Enum):
    ADMIN = "admin"
    SUPERVISOR = "supervisor"
    AGENT = "agent"
    VIEWER = "viewer"


class AgentTier(str, enum.Enum):
    L1 = "l1_support"
    L2 = "l2_support"
    COMPLAINTS = "complaints"
    TECHNICAL = "technical"
    RETENTION = "retention"


class User(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "users"

    email = Column(String(255), unique=True, nullable=False, index=True)
    hashed_password = Column(String(255), nullable=False)
    full_name = Column(String(255), nullable=False)
    role = Column(Enum(UserRole), nullable=False, default=UserRole.AGENT)
    agent_tier = Column(Enum(AgentTier), nullable=True)  # Only for agents
    team_id = Column(UUID(as_uuid=True), ForeignKey("teams.id"), nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    avatar_url = Column(String(512), nullable=True)

    # Relationships
    team = relationship("Team", back_populates="members", foreign_keys=[team_id])
    assigned_tickets = relationship("Ticket", back_populates="assigned_agent", foreign_keys="Ticket.agent_id")
    audit_scores = relationship("TicketAuditScore", back_populates="agent")
    call_scores = relationship("CallAuditScore", back_populates="agent")
    coaching_notes = relationship("CoachingNote", back_populates="agent")


class Team(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "teams"

    name = Column(String(255), unique=True, nullable=False)
    description = Column(Text, nullable=True)
    supervisor_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)

    # Relationships
    members = relationship("User", back_populates="team", foreign_keys=[User.team_id])
