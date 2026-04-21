"""
Public Webhook Ingest Endpoint — Phase 1.
No JWT auth. Uses X-API-Key header tied to a CompanyIntegration.

POST /api/v1/webhooks/ingest          — create ticket from external system
POST /api/v1/webhooks/callback        — request a callback
GET  /api/v1/webhooks/widget-config/{slug} — widget fetches its config
"""

from fastapi import APIRouter, Depends, HTTPException, Header, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.schemas.integration import (
    WebhookIngestRequest,
    WebhookIngestResponse,
    CallbackRequest,
    WidgetConfigResponse,
)
from app.schemas.ticket import TicketResponse
from app.services.integration.webhook_handler import WebhookHandler
from app.models.company_integration import CompanyIntegration
from sqlalchemy import select
from app.core.logging import get_logger

logger = get_logger(__name__)

router = APIRouter(prefix="/webhooks", tags=["Webhooks"])


async def _get_integration_by_key(
    x_api_key: str = Header(..., description="Your integration API key"),
    db: AsyncSession = Depends(get_db),
) -> CompanyIntegration:
    """Dependency: resolve API key → CompanyIntegration."""
    handler = WebhookHandler(db)
    integration = await handler.validate_api_key(x_api_key)
    if not integration:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or inactive API key.",
        )
    return integration


@router.post("/ingest", response_model=WebhookIngestResponse, status_code=201)
async def ingest_webhook(
    payload: WebhookIngestRequest,
    integration: CompanyIntegration = Depends(_get_integration_by_key),
    db: AsyncSession = Depends(get_db),
):
    """
    Receive a support query from an external system.
    Creates a ticket and auto-assigns it to an available agent.
    """
    handler = WebhookHandler(db)
    ticket = await handler.handle_ingest(integration, payload, source="webhook")

    return WebhookIngestResponse(
        ticket_number=ticket.ticket_number,
        ticket_id=str(ticket.id),
        message="Your request has been received. We'll get back to you shortly.",
    )


@router.post("/callback", response_model=WebhookIngestResponse, status_code=201)
async def request_callback(
    payload: CallbackRequest,
    integration: CompanyIntegration = Depends(_get_integration_by_key),
    db: AsyncSession = Depends(get_db),
):
    """
    Customer requests a phone callback via the widget.
    Creates a callback ticket.
    """
    handler = WebhookHandler(db)
    ticket = await handler.handle_callback(integration, payload)

    return WebhookIngestResponse(
        ticket_number=ticket.ticket_number,
        ticket_id=str(ticket.id),
        message="Callback request received. An agent will call you at your preferred time.",
    )


@router.post("/widget-ingest", response_model=WebhookIngestResponse, status_code=201)
async def ingest_widget(
    payload: WebhookIngestRequest,
    integration: CompanyIntegration = Depends(_get_integration_by_key),
    db: AsyncSession = Depends(get_db),
):
    """
    Same as /ingest but marks the source as 'widget'.
    Called by the embeddable JS widget.
    """
    handler = WebhookHandler(db)
    ticket = await handler.handle_ingest(integration, payload, source="widget")

    return WebhookIngestResponse(
        ticket_number=ticket.ticket_number,
        ticket_id=str(ticket.id),
        message="Your message has been sent. We'll get back to you shortly.",
    )


@router.get("/widget-config/{slug}", response_model=WidgetConfigResponse)
async def get_widget_config(
    slug: str,
    db: AsyncSession = Depends(get_db),
):
    """
    Public endpoint — widget fetches its display configuration by company slug.
    No auth required (config is non-sensitive appearance data).
    """
    result = await db.execute(
        select(CompanyIntegration).where(
            CompanyIntegration.slug == slug,
            CompanyIntegration.is_active == True,
        )
    )
    integration = result.scalar_one_or_none()
    if not integration:
        raise HTTPException(status_code=404, detail="Integration not found.")

    return WidgetConfigResponse(
        company_name=integration.company_name,
        greeting=integration.widget_greeting or "Hi! How can we help?",
        title=integration.widget_title or "Support",
        theme_color=integration.widget_theme_color or "#6366f1",
        position=integration.widget_position or "bottom-right",
        contact_phone=integration.contact_phone,
        callback_enabled=integration.callback_enabled,
    )
