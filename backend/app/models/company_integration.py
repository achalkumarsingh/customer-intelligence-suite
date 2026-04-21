"""
CompanyIntegration model — represents a company/client that integrates
with the platform via webhook, embeddable widget, or WebSocket.
Each integration has its own API key and configuration.
"""

import enum
from sqlalchemy import Column, String, Boolean, Integer, JSON, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKeyMixin


class AssignmentStrategy(str, enum.Enum):
    ROUND_ROBIN = "round_robin"
    LEAST_LOAD = "least_load"
    SKILL_MATCH = "skill_match"


class CompanyIntegration(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "company_integrations"

    # Identity
    company_name = Column(String(255), nullable=False)
    slug = Column(String(100), unique=True, nullable=False, index=True)  # url-safe identifier

    # API Key (stored as hash, prefix shown in UI)
    api_key_hash = Column(String(255), nullable=False)       # bcrypt hash
    api_key_prefix = Column(String(20), nullable=False)      # e.g. "sk_live_ab12" (display only)

    # Status
    is_active = Column(Boolean, default=True, nullable=False)

    # Assignment config
    assignment_strategy = Column(
        String(20),
        default=AssignmentStrategy.LEAST_LOAD.value,
        nullable=False,
    )

    # Widget appearance
    widget_theme_color = Column(String(20), default="#6366f1")
    widget_position = Column(String(20), default="bottom-right")   # bottom-right | bottom-left
    widget_greeting = Column(String(500), default="Hi! How can we help you today?")
    widget_title = Column(String(100), default="Support")

    # Contact options
    contact_phone = Column(String(50), nullable=True)        # shown as "Call Us" in widget
    callback_enabled = Column(Boolean, default=True)         # show "Request Callback" tab

    # Security
    allowed_origins = Column(JSON, default=list)             # CORS whitelist for widget

    # Stats
    total_tickets_received = Column(Integer, default=0)

    # Relationships
    tickets = relationship("Ticket", back_populates="integration", foreign_keys="Ticket.integration_id")
