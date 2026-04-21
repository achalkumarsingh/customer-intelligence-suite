"""
Pydantic schemas for Company Integration (webhook / widget / WebSocket).
"""

from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel, Field, field_validator
import re


# ─── Webhook Ingest (public, no auth) ──────────────────────────────────────

class WebhookIngestRequest(BaseModel):
    """Payload sent by external system to create a ticket."""
    customer_name: str = Field(..., min_length=1, max_length=255)
    customer_email: str = Field(..., min_length=5, max_length=255)
    customer_phone: Optional[str] = Field(None, max_length=50)
    subject: str = Field(..., min_length=1, max_length=500)
    message: str = Field(..., min_length=1)
    priority: Optional[str] = Field("medium")   # low | medium | high | critical
    tags: Optional[List[str]] = Field(default_factory=list)
    metadata: Optional[dict] = Field(default_factory=dict)

    @field_validator("priority")
    @classmethod
    def validate_priority(cls, v):
        allowed = {"low", "medium", "high", "critical"}
        if v not in allowed:
            return "medium"
        return v


class CallbackRequest(BaseModel):
    """User requesting a callback via widget."""
    customer_name: str = Field(..., min_length=1, max_length=255)
    customer_phone: str = Field(..., min_length=5, max_length=50)
    customer_email: Optional[str] = None
    preferred_time: Optional[str] = None   # "morning" | "afternoon" | "evening"
    reason: Optional[str] = None


class WebhookIngestResponse(BaseModel):
    """Confirmation returned after ticket creation."""
    ticket_number: str
    ticket_id: str
    message: str = "Your request has been received. We'll get back to you shortly."
    estimated_response_time: Optional[str] = None


# ─── Widget Config (public, by company slug) ──────────────────────────────

class WidgetConfigResponse(BaseModel):
    """Public widget configuration for a company."""
    company_name: str
    greeting: str
    title: str
    theme_color: str
    position: str
    contact_phone: Optional[str]
    callback_enabled: bool


# ─── Admin: Integration CRUD ──────────────────────────────────────────────

class IntegrationCreate(BaseModel):
    company_name: str = Field(..., min_length=1, max_length=255)
    slug: str = Field(..., min_length=2, max_length=100, pattern=r"^[a-z0-9\-]+$")
    assignment_strategy: Optional[str] = "least_load"
    widget_theme_color: Optional[str] = "#6366f1"
    widget_position: Optional[str] = "bottom-right"
    widget_greeting: Optional[str] = "Hi! How can we help you today?"
    widget_title: Optional[str] = "Support"
    contact_phone: Optional[str] = None
    callback_enabled: Optional[bool] = True
    allowed_origins: Optional[List[str]] = []


class IntegrationUpdate(BaseModel):
    company_name: Optional[str] = None
    assignment_strategy: Optional[str] = None
    widget_theme_color: Optional[str] = None
    widget_position: Optional[str] = None
    widget_greeting: Optional[str] = None
    widget_title: Optional[str] = None
    contact_phone: Optional[str] = None
    callback_enabled: Optional[bool] = None
    allowed_origins: Optional[List[str]] = None
    is_active: Optional[bool] = None


class IntegrationResponse(BaseModel):
    id: str
    company_name: str
    slug: str
    api_key_prefix: str          # e.g. "sk_live_ab12****" — never return full key
    is_active: bool
    assignment_strategy: str
    widget_theme_color: str
    widget_position: str
    widget_greeting: str
    widget_title: str
    contact_phone: Optional[str]
    callback_enabled: bool
    allowed_origins: List[str]
    total_tickets_received: int
    created_at: datetime

    model_config = {"from_attributes": True}


class IntegrationWithKeyResponse(IntegrationResponse):
    """Returned only once at creation — includes the raw API key."""
    api_key: str                 # shown only at creation time
