"""
Alert management endpoints.
Features 2 & 4: Churn Risk Alerts and Pattern Detection Alerts.
"""

from typing import List, Dict, Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select, func, desc
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.models.user import User
from app.models.customer import Customer
from app.models.alerts import ChurnAlert, CustomerInsight, SLAAlert, AlertStatus
from app.middleware.auth import get_current_user, require_supervisor, require_agent
from app.services.alerts.churn_detector import ChurnDetector
from app.services.alerts.pattern_detector import PatternDetector
from app.utils.audit_logger import log_action

router = APIRouter(prefix="/alerts", tags=["Alerts"])


# ---- Summary (all authenticated roles) ----


@router.get("/summary")
async def get_alerts_summary(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Dict[str, int]:
    """
    Unresolved-style counts for sidebar/header badges.
    Churn: ACTIVE only. Patterns: CustomerInsight rows. SLA: not acknowledged.
    """
    churn_count = await db.scalar(
        select(func.count())
        .select_from(ChurnAlert)
        .where(ChurnAlert.status == AlertStatus.ACTIVE)
    )
    pattern_count = await db.scalar(select(func.count()).select_from(CustomerInsight))
    try:
        sla_count = await db.scalar(
            select(func.count()).select_from(SLAAlert).where(SLAAlert.acknowledged.is_(False))
        )
    except Exception:
        await db.rollback()
        sla_count = 0
    c = int(churn_count or 0)
    p = int(pattern_count or 0)
    s = int(sla_count or 0)
    return {"churn": c, "pattern": p, "sla": s, "total": c + p + s}


# ---- Global pattern insights (before /patterns/{customer_id}) ----


@router.get("/patterns")
async def get_all_pattern_insights(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Dict[str, Any]:
    """List CustomerInsight rows (pattern analytics per customer), newest first."""
    total = await db.scalar(select(func.count()).select_from(CustomerInsight))
    result = await db.execute(
        select(CustomerInsight)
        .options(selectinload(CustomerInsight.customer))
        .order_by(desc(CustomerInsight.updated_at))
        .offset(skip)
        .limit(limit)
    )
    rows = result.scalars().all()
    items = []
    for insight in rows:
        cust = insight.customer
        items.append(
            {
                "id": str(insight.id),
                "customer_id": str(insight.customer_id),
                "customer_name": cust.full_name if cust else None,
                "total_interactions": insight.total_interactions,
                "sentiment_trend": insight.sentiment_trend,
                "risk_level": insight.risk_level.value,
                "recurring_themes": insight.recurring_themes or [],
                "unresolved_issues": insight.unresolved_issues or [],
                "recommended_actions": insight.recommended_actions or [],
                "summary": insight.ai_summary,
                "updated_at": insight.updated_at.isoformat(),
            }
        )
    return {"items": items, "total": int(total or 0), "skip": skip, "limit": limit}


# ---- Churn Risk Alerts (Feature 2) ----


@router.post("/churn/analyze/{customer_id}")
async def analyze_churn_risk(
    customer_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
) -> Dict[str, Any]:
    """Analyze churn risk for a customer."""
    detector = ChurnDetector(db)
    try:
        result = await detector.analyze_customer_churn_risk(customer_id)
        await log_action(db, "churn.analyzed", "customer", str(customer_id), user_id=current_user.id)
        return result
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.get("/churn/high-risk")
async def get_high_risk_customers(
    threshold: float = 0.7,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
) -> List[Dict[str, Any]]:
    """Get customers with high churn risk."""
    detector = ChurnDetector(db)
    return await detector.get_high_risk_customers(threshold)


@router.post("/churn/alert/{alert_id}/acknowledge")
async def acknowledge_churn_alert(
    alert_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
) -> Dict[str, str]:
    """Acknowledge a churn alert."""
    detector = ChurnDetector(db)
    success = await detector.acknowledge_churn_alert(alert_id)
    if not success:
        raise HTTPException(status_code=404, detail="Alert not found")
    await log_action(db, "churn.alert_acknowledged", "alert", str(alert_id), user_id=current_user.id)
    return {"status": "acknowledged"}


@router.post("/churn/alert/{alert_id}/resolve")
async def resolve_churn_alert(
    alert_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
) -> Dict[str, str]:
    """Mark churn alert as resolved after retention actions."""
    detector = ChurnDetector(db)
    success = await detector.resolve_churn_alert(alert_id, current_user.id)
    if not success:
        raise HTTPException(status_code=404, detail="Alert not found")
    await log_action(db, "churn.alert_resolved", "alert", str(alert_id), user_id=current_user.id)
    await db.commit()
    return {"status": "resolved"}


# ---- Pattern Detection (Feature 4) ----


@router.post("/patterns/analyze/{customer_id}")
async def analyze_customer_patterns(
    customer_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_agent),
) -> Dict[str, Any]:
    """Analyze patterns in customer interactions."""
    detector = PatternDetector(db)
    try:
        result = await detector.analyze_customer_patterns(customer_id)
        await log_action(db, "patterns.analyzed", "customer", str(customer_id), user_id=current_user.id)
        return result
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.get("/patterns/{customer_id}")
async def get_customer_insight(
    customer_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Dict[str, Any]:
    """Get latest insight for a customer."""
    detector = PatternDetector(db)
    insight = await detector.get_customer_insight(customer_id)
    if not insight:
        raise HTTPException(status_code=404, detail="No insight found for this customer")
    return insight


@router.get("/patterns/{customer_id}/similar")
async def find_similar_customers(
    customer_id: UUID,
    limit: int = 5,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_agent),
) -> List[Dict[str, Any]]:
    """Find customers with similar interaction patterns."""
    detector = PatternDetector(db)
    return await detector.find_similar_customers(customer_id, limit)
