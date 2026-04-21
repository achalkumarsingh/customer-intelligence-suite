"""
Admin Settings endpoints — manage AI models and platform settings.
"""

from typing import List
from uuid import UUID
from fastapi import APIRouter, Body, Depends, HTTPException, status
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.user import User, UserRole
from app.models.ai_model_config import AIModelConfig, AIProvider
from app.schemas.ai_model_config import (
    AIModelConfigCreate,
    AIModelConfigUpdate,
    AIModelConfigResponse,
    ModelTestResponse,
    PlatformSettings,
    GlobalSettingsResponse,
)
from app.middleware.auth import get_current_user, require_admin, require_supervisor
from app.services.ai.model_orchestrator import ModelOrchestrator, get_orchestrator
from app.utils.audit_logger import log_action

router = APIRouter(prefix="/admin/settings", tags=["Admin Settings"])


# ============================================================================
# AI MODEL CONFIGURATION ENDPOINTS
# ============================================================================


@router.get("/models", response_model=List[AIModelConfigResponse])
async def list_models(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
) -> List[AIModelConfigResponse]:
    """List all AI model configurations."""
    stmt = select(AIModelConfig).order_by(AIModelConfig.priority.asc())
    result = await db.execute(stmt)
    models = result.scalars().all()
    return models


@router.get("/models/{model_id}", response_model=AIModelConfigResponse)
async def get_model(
    model_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
):
    """Get a specific AI model configuration."""
    stmt = select(AIModelConfig).where(AIModelConfig.id == model_id)
    result = await db.execute(stmt)
    model = result.scalar_one_or_none()

    if not model:
        raise HTTPException(status_code=404, detail="Model not found")

    return model


@router.post("/models", response_model=AIModelConfigResponse, status_code=201)
async def create_model(
    payload: AIModelConfigCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    """Create a new AI model configuration."""
    model = AIModelConfig(
        provider=payload.provider,
        display_name=payload.display_name,
        model_id=payload.model_id,
        api_key=payload.api_key,
        is_active=payload.is_active,
        priority=payload.priority,
        temperature=payload.temperature,
        max_tokens=payload.max_tokens,
        timeout_seconds=payload.timeout_seconds,
    )
    db.add(model)
    await db.flush()

    await log_action(
        db,
        "ai_model.created",
        "ai_model",
        str(model.id),
        user_id=current_user.id,
    )

    # Invalidate cache
    ModelOrchestrator.invalidate_cache()

    await db.commit()
    return model


@router.put("/models/reorder", status_code=200)
async def reorder_models(
    payload: List[dict] = Body(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    """
    Reorder model priorities.
    Payload: [{"id": "uuid", "priority": 1}, ...]
    IMPORTANT: This must be registered BEFORE PUT /models/{model_id} to avoid
    FastAPI routing "reorder" as a UUID path param.
    """
    for item in payload:
        model_id = item.get("id")
        priority = item.get("priority")

        if not model_id or priority is None:
            raise HTTPException(
                status_code=400,
                detail="Each item must have 'id' and 'priority'",
            )

        stmt = select(AIModelConfig).where(AIModelConfig.id == model_id)
        result = await db.execute(stmt)
        model = result.scalar_one_or_none()

        if not model:
            raise HTTPException(status_code=404, detail=f"Model {model_id} not found")

        model.priority = priority

    await log_action(
        db, "ai_models.reordered", "ai_model", "batch", user_id=current_user.id,
    )
    ModelOrchestrator.invalidate_cache()
    await db.commit()
    return {"status": "success"}


@router.put("/models/{model_id}", response_model=AIModelConfigResponse)
async def update_model(
    model_id: UUID,
    payload: AIModelConfigUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    """Update an AI model configuration."""
    stmt = select(AIModelConfig).where(AIModelConfig.id == model_id)
    result = await db.execute(stmt)
    model = result.scalar_one_or_none()

    if not model:
        raise HTTPException(status_code=404, detail="Model not found")

    # Update fields if provided
    if payload.display_name is not None:
        model.display_name = payload.display_name
    if payload.api_key is not None:
        model.api_key = payload.api_key
    if payload.is_active is not None:
        model.is_active = payload.is_active
    if payload.priority is not None:
        model.priority = payload.priority
    if payload.temperature is not None:
        model.temperature = payload.temperature
    if payload.max_tokens is not None:
        model.max_tokens = payload.max_tokens
    if payload.timeout_seconds is not None:
        model.timeout_seconds = payload.timeout_seconds

    await log_action(
        db,
        "ai_model.updated",
        "ai_model",
        str(model_id),
        user_id=current_user.id,
    )

    # Invalidate cache
    ModelOrchestrator.invalidate_cache()

    await db.commit()
    return model


@router.delete("/models/{model_id}", status_code=204)
async def delete_model(
    model_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    """Delete an AI model configuration."""
    stmt = select(AIModelConfig).where(AIModelConfig.id == model_id)
    result = await db.execute(stmt)
    model = result.scalar_one_or_none()

    if not model:
        raise HTTPException(status_code=404, detail="Model not found")

    # Check if this is the last active model
    stmt = select(func.count(AIModelConfig.id)).where(AIModelConfig.is_active == True)
    count_result = await db.execute(stmt)
    active_count = count_result.scalar()

    if active_count <= 1:
        raise HTTPException(
            status_code=400,
            detail="Cannot delete the last active model",
        )

    await db.delete(model)

    await log_action(
        db,
        "ai_model.deleted",
        "ai_model",
        str(model_id),
        user_id=current_user.id,
    )

    # Invalidate cache
    ModelOrchestrator.invalidate_cache()

    await db.commit()


@router.post("/models/{model_id}/test", response_model=ModelTestResponse)
async def test_model(
    model_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
):
    """Test connectivity for a specific model."""
    stmt = select(AIModelConfig).where(AIModelConfig.id == model_id)
    result = await db.execute(stmt)
    model = result.scalar_one_or_none()

    if not model:
        raise HTTPException(status_code=404, detail="Model not found")

    orchestrator = get_orchestrator(db)
    test_result = await orchestrator.test_model(model_id)

    # Add model_name if not present
    if "model_name" not in test_result:
        test_result["model_name"] = model.display_name

    return test_result


# ============================================================================
# PLATFORM SETTINGS ENDPOINTS
# ============================================================================

# Simple in-memory storage for platform settings (in production, use Redis or DB)
_platform_settings = PlatformSettings()


@router.get("/platform", response_model=GlobalSettingsResponse)
async def get_platform_settings(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
):
    """Get global platform settings."""
    from datetime import datetime

    return GlobalSettingsResponse(
        pii_detection_enabled=_platform_settings.pii_detection_enabled,
        sla_warning_hours=_platform_settings.sla_warning_hours,
        sla_critical_hours=_platform_settings.sla_critical_hours,
        updated_at=datetime.now(),
    )


@router.put("/platform", response_model=GlobalSettingsResponse)
async def update_platform_settings(
    payload: PlatformSettings,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    """Update global platform settings."""
    global _platform_settings
    from datetime import datetime

    _platform_settings = payload

    await log_action(
        db,
        "platform_settings.updated",
        "settings",
        "platform",
        user_id=current_user.id,
    )

    return GlobalSettingsResponse(
        pii_detection_enabled=_platform_settings.pii_detection_enabled,
        sla_warning_hours=_platform_settings.sla_warning_hours,
        sla_critical_hours=_platform_settings.sla_critical_hours,
        updated_at=datetime.now(),
    )
