"""
Customer model — the end-user who creates support tickets.
"""

from sqlalchemy import Column, String, Boolean, Float, Integer, Text, JSON
from sqlalchemy.orm import relationship

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKeyMixin


class Customer(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "customers"

    email = Column(String(255), unique=True, nullable=False, index=True)
    full_name = Column(String(255), nullable=False)
    phone = Column(String(50), nullable=True)
    company = Column(String(255), nullable=True)

    # Value indicators
    account_tier = Column(String(50), default="standard")  # standard, premium, enterprise
    lifetime_value = Column(Float, default=0.0)
    is_high_value = Column(Boolean, default=False)

    # Interaction history
    total_tickets = Column(Integer, default=0)
    avg_satisfaction_score = Column(Float, nullable=True)
    notes = Column(Text, nullable=True)
    metadata_json = Column(JSON, default=dict)

    # Relationships
    tickets = relationship("Ticket", back_populates="customer")
