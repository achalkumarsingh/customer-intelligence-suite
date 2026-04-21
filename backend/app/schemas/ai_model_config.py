"""
Pydantic schemas for AI model configuration management.
"""

from uuid import UUID
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field, ConfigDict
from app.models.ai_model_config import AIProvider


class AIModelConfigCreate(BaseModel):
    """Schema for creating a new AI model configuration."""
    model_config = ConfigDict(use_enum_values=True)

    provider: AIProvider = Field(..., description="AI provider (anthropic, openai, groq)")
    display_name: str = Field(..., description="User-friendly name (e.g., 'Claude Haiku')")
    model_id: str = Field(..., description="Model identifier (e.g., 'claude-haiku-4-5-20251001')")
    api_key: Optional[str] = Field(None, description="API key (if None, uses env var)")
    is_active: bool = Field(True, description="Whether this model is available")
    priority: int = Field(1, ge=1, le=10, description="Priority order for failover (1=primary)")
    temperature: float = Field(0.3, ge=0.0, le=2.0)
    max_tokens: int = Field(2000, ge=100, le=32000)
    timeout_seconds: int = Field(30, ge=5, le=300)


class AIModelConfigUpdate(BaseModel):
    """Schema for updating an AI model configuration."""
    display_name: Optional[str] = None
    api_key: Optional[str] = None
    is_active: Optional[bool] = None
    priority: Optional[int] = Field(None, ge=1, le=10)
    temperature: Optional[float] = Field(None, ge=0.0, le=2.0)
    max_tokens: Optional[int] = Field(None, ge=100, le=32000)
    timeout_seconds: Optional[int] = Field(None, ge=5, le=300)


class AIModelConfigResponse(BaseModel):
    """Schema for returning AI model configuration."""
    model_config = ConfigDict(from_attributes=True, use_enum_values=True)

    id: UUID
    provider: AIProvider
    display_name: str
    model_id: str
    api_key: Optional[str] = None  # In response, show masked value
    is_active: bool
    priority: int
    temperature: float
    max_tokens: int
    timeout_seconds: int
    created_at: datetime
    updated_at: datetime


class ModelTestResponse(BaseModel):
    """Schema for model connectivity test result."""
    status: str = Field(..., description="success | failed")
    model_name: str = Field(..., description="Display name of tested model")
    latency_ms: int = Field(..., description="Response time in milliseconds")
    error: Optional[str] = Field(None, description="Error message if failed")


class PlatformSettings(BaseModel):
    """Schema for global platform settings."""
    pii_detection_enabled: bool = Field(True, description="Enable/disable PII masking")
    sla_warning_hours: int = Field(24, ge=1, le=168, description="Hours before SLA warning")
    sla_critical_hours: int = Field(4, ge=1, le=24, description="Hours before SLA critical")


class GlobalSettingsResponse(BaseModel):
    """Schema for returning global settings."""
    pii_detection_enabled: bool
    sla_warning_hours: int
    sla_critical_hours: int
    updated_at: datetime
