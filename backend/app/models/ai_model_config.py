"""
AI Model Configuration — manages LLM provider settings.
Admins manage models via settings page. Loaded at runtime by ModelOrchestrator.
"""

import enum
from sqlalchemy import Column, String, Boolean, Integer, Float, Text, Enum as SQLEnum
from app.core.database import Base
from app.models.base import UUIDPrimaryKeyMixin, TimestampMixin


class AIProvider(str, enum.Enum):
    """Supported AI providers."""
    ANTHROPIC = "anthropic"
    OPENAI = "openai"
    GROQ = "groq"
    OLLAMA = "ollama"


class AIModelConfig(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """Stores configuration for each AI model available in the system."""
    __tablename__ = "ai_model_configs"

    # Provider type (anthropic, openai, groq)
    provider = Column(SQLEnum(AIProvider), nullable=False, index=True)

    # Human-friendly name shown in UI (e.g., "Claude Haiku", "GPT-4 Mini")
    display_name = Column(String(120), nullable=False)

    # Model identifier sent to API (e.g., "claude-haiku-4-5-20251001", "gpt-4o-mini")
    model_id = Column(String(120), nullable=False)

    # API key for this model (encrypted in DB, NULL means use env var)
    api_key = Column(Text, nullable=True)

    # Whether this model is available for use
    is_active = Column(Boolean, default=True, nullable=False, index=True)

    # Priority order for failover (1=primary, 2=secondary, 3=tertiary)
    priority = Column(Integer, nullable=False, default=1)

    # Model parameters
    temperature = Column(Float, nullable=False, default=0.3)
    max_tokens = Column(Integer, nullable=False, default=2000)
    timeout_seconds = Column(Integer, nullable=False, default=30)

    def __repr__(self):
        return f"<AIModelConfig {self.provider.value}/{self.display_name} (priority={self.priority})>"
