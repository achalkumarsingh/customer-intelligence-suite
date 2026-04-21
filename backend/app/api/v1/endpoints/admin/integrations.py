"""
Admin: Company Integration CRUD.
Manage integrations, generate API keys, view stats.

GET    /admin/integrations           — list all
POST   /admin/integrations           — create (returns API key once)
GET    /admin/integrations/{id}      — get one
PUT    /admin/integrations/{id}      — update
DELETE /admin/integrations/{id}      — deactivate
POST   /admin/integrations/{id}/regenerate-key — rotate API key
"""

from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.middleware.auth import require_admin
from app.models.user import User
from app.models.company_integration import CompanyIntegration
from app.schemas.integration import (
    IntegrationCreate,
    IntegrationUpdate,
    IntegrationResponse,
    IntegrationWithKeyResponse,
)
from app.services.integration.webhook_handler import generate_api_key
from app.utils.audit_logger import log_action
import re

router = APIRouter(prefix="/admin/integrations", tags=["Admin - Integrations"])


def _to_response(obj: CompanyIntegration) -> dict:
    return {
        "id": str(obj.id),
        "company_name": obj.company_name,
        "slug": obj.slug,
        "api_key_prefix": obj.api_key_prefix,
        "is_active": obj.is_active,
        "assignment_strategy": obj.assignment_strategy,
        "widget_theme_color": obj.widget_theme_color or "#6366f1",
        "widget_position": obj.widget_position or "bottom-right",
        "widget_greeting": obj.widget_greeting or "",
        "widget_title": obj.widget_title or "Support",
        "contact_phone": obj.contact_phone,
        "callback_enabled": obj.callback_enabled,
        "allowed_origins": obj.allowed_origins or [],
        "total_tickets_received": obj.total_tickets_received or 0,
        "created_at": obj.created_at,
    }


@router.get("/", response_model=list[IntegrationResponse])
async def list_integrations(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    result = await db.execute(
        select(CompanyIntegration).order_by(CompanyIntegration.created_at.desc())
    )
    integrations = result.scalars().all()
    return [_to_response(i) for i in integrations]


@router.post("/", response_model=IntegrationWithKeyResponse, status_code=201)
async def create_integration(
    payload: IntegrationCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    # Check slug uniqueness
    existing = await db.execute(
        select(CompanyIntegration).where(CompanyIntegration.slug == payload.slug)
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Slug already in use.")

    raw_key, key_hash, key_prefix = generate_api_key()

    integration = CompanyIntegration(
        company_name=payload.company_name,
        slug=payload.slug,
        api_key_hash=key_hash,
        api_key_prefix=key_prefix,
        assignment_strategy=payload.assignment_strategy or "least_load",
        widget_theme_color=payload.widget_theme_color or "#6366f1",
        widget_position=payload.widget_position or "bottom-right",
        widget_greeting=payload.widget_greeting or "Hi! How can we help you today?",
        widget_title=payload.widget_title or "Support",
        contact_phone=payload.contact_phone,
        callback_enabled=payload.callback_enabled if payload.callback_enabled is not None else True,
        allowed_origins=payload.allowed_origins or [],
    )
    db.add(integration)
    await db.flush()

    await log_action(
        db, "integration.created", "company_integration", str(integration.id),
        user_id=current_user.id,
    )

    response = _to_response(integration)
    response["api_key"] = raw_key   # shown only once
    return response


@router.get("/{integration_id}", response_model=IntegrationResponse)
async def get_integration(
    integration_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    obj = await db.get(CompanyIntegration, integration_id)
    if not obj:
        raise HTTPException(status_code=404, detail="Integration not found.")
    return _to_response(obj)


@router.put("/{integration_id}", response_model=IntegrationResponse)
async def update_integration(
    integration_id: UUID,
    payload: IntegrationUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    obj = await db.get(CompanyIntegration, integration_id)
    if not obj:
        raise HTTPException(status_code=404, detail="Integration not found.")

    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(obj, field, value)

    await db.flush()
    await log_action(
        db, "integration.updated", "company_integration", str(obj.id),
        user_id=current_user.id,
    )
    return _to_response(obj)


@router.delete("/{integration_id}", status_code=204)
async def deactivate_integration(
    integration_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    obj = await db.get(CompanyIntegration, integration_id)
    if not obj:
        raise HTTPException(status_code=404, detail="Integration not found.")

    obj.is_active = False
    await db.flush()
    await log_action(
        db, "integration.deactivated", "company_integration", str(obj.id),
        user_id=current_user.id,
    )


@router.post("/{integration_id}/regenerate-key", response_model=IntegrationWithKeyResponse)
async def regenerate_api_key(
    integration_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    """Rotate the API key. Old key is immediately invalidated."""
    obj = await db.get(CompanyIntegration, integration_id)
    if not obj:
        raise HTTPException(status_code=404, detail="Integration not found.")

    raw_key, key_hash, key_prefix = generate_api_key()
    obj.api_key_hash = key_hash
    obj.api_key_prefix = key_prefix
    await db.flush()

    await log_action(
        db, "integration.key_rotated", "company_integration", str(obj.id),
        user_id=current_user.id,
    )

    response = _to_response(obj)
    response["api_key"] = raw_key
    return response
