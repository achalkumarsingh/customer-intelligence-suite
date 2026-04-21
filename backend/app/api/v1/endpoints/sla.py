"""
SLA Breach Prediction endpoints.
Feature 3: Monitor and predict SLA breaches.
"""

from typing import List, Dict, Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from sqlalchemy import select, func

from app.models.user import User
from app.models.alerts import SLAAlert, SLARiskLevel
from app.middleware.auth import get_current_user, require_supervisor
from app.services.alerts.sla_monitor import SLAMonitor
from app.utils.audit_logger import log_action

router = APIRouter(prefix="/sla", tags=["SLA Monitoring"])


@router.get("/stats")
async def get_sla_stats(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
) -> Dict[str, Any]:
    """Aggregate SLA alert counts for dashboard widgets."""
    breached = await db.scalar(
        select(func.count())
        .select_from(SLAAlert)
        .where(SLAAlert.risk_level == SLARiskLevel.BREACHED)
    )
    at_risk = await db.scalar(
        select(func.count())
        .select_from(SLAAlert)
        .where(
            SLAAlert.risk_level.in_([SLARiskLevel.WARNING, SLARiskLevel.CRITICAL])
        )
    )
    total_ack = await db.scalar(
        select(func.count())
        .select_from(SLAAlert)
        .where(SLAAlert.acknowledged.is_(True))
    )
    return {
        "breached": int(breached or 0),
        "at_risk": int(at_risk or 0),
        "total_acknowledged": int(total_ack or 0),
    }


@router.post("/check-all")
async def check_all_sla_breaches(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
) -> Dict[str, Any]:
    """Scan all tickets and check for SLA breaches."""
    monitor = SLAMonitor(db)
    result = await monitor.check_all_tickets()
    await log_action(db, "sla.checked_all", "system", "", user_id=current_user.id)
    return result


@router.get("/at-risk")
async def get_at_risk_tickets(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
) -> List[Dict[str, Any]]:
    """Get all tickets at risk of SLA breach."""
    monitor = SLAMonitor(db)
    return await monitor.get_at_risk_tickets()


@router.post("/alert/{alert_id}/acknowledge")
async def acknowledge_sla_alert(
    alert_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
) -> Dict[str, str]:
    """Acknowledge an SLA alert."""
    monitor = SLAMonitor(db)
    success = await monitor.acknowledge_alert(alert_id)
    if not success:
        raise HTTPException(status_code=404, detail="Alert not found")
    await log_action(db, "sla.alert_acknowledged", "alert", str(alert_id), user_id=current_user.id)
    return {"status": "acknowledged"}
