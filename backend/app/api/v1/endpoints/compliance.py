"""
Compliance monitoring endpoints.
"""

from typing import List, Optional, Dict, Any
from uuid import UUID
from datetime import datetime, timezone, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.core.database import get_db
from app.models.user import User
from app.models.compliance import ComplianceFlag, ComplianceSeverity, ComplianceFlagType
from app.schemas.compliance import (
    ComplianceFlagResponse,
    ComplianceFlagResolve,
    ComplianceReportResponse,
    ComplianceFlagCreate,
)
from app.middleware.auth import get_current_user, require_supervisor
from app.utils.audit_logger import log_action

router = APIRouter(prefix="/compliance", tags=["Compliance"])


@router.get("/flags", response_model=List[ComplianceFlagResponse])
async def list_flags(
    severity: Optional[ComplianceSeverity] = None,
    flag_type: Optional[ComplianceFlagType] = None,
    agent_id: Optional[UUID] = None,
    unresolved_only: bool = Query(False),
    limit: int = Query(50, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
):
    """List compliance flags with filters."""
    stmt = select(ComplianceFlag)
    if severity:
        stmt = stmt.where(ComplianceFlag.severity == severity)
    if flag_type:
        stmt = stmt.where(ComplianceFlag.flag_type == flag_type)
    if agent_id:
        stmt = stmt.where(ComplianceFlag.agent_id == agent_id)
    if unresolved_only:
        stmt = stmt.where(ComplianceFlag.is_resolved == False)
    stmt = stmt.order_by(ComplianceFlag.created_at.desc()).limit(limit)

    result = await db.execute(stmt)
    return result.scalars().all()


@router.get("/flags/{flag_id}", response_model=ComplianceFlagResponse)
async def get_flag(
    flag_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get a single compliance flag by ID."""
    flag = await db.get(ComplianceFlag, flag_id)
    if not flag:
        raise HTTPException(status_code=404, detail="Flag not found")
    return flag


@router.post("/flags", response_model=ComplianceFlagResponse)
async def create_flag(
    payload: ComplianceFlagCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
):
    """Manually create a compliance flag."""
    flag = ComplianceFlag(
        ticket_id=payload.ticket_id,
        call_id=payload.call_id,
        agent_id=payload.agent_id,
        flag_type=payload.flag_type,
        severity=payload.severity,
        description=payload.description,
        evidence=payload.evidence,
        evidence_location=payload.evidence_location,
    )
    db.add(flag)
    await db.flush()
    await log_action(db, "compliance.flag_created", "compliance_flag", str(flag.id), user_id=current_user.id)
    return flag


@router.patch("/flags/{flag_id}/resolve", response_model=ComplianceFlagResponse)
async def resolve_flag(
    flag_id: UUID,
    payload: ComplianceFlagResolve,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
):
    """Resolve a compliance flag."""
    flag = await db.get(ComplianceFlag, flag_id)
    if not flag:
        raise HTTPException(status_code=404, detail="Flag not found")

    flag.is_resolved = True
    flag.resolved_by = current_user.id
    flag.resolution_notes = payload.resolution_notes
    await db.flush()

    await log_action(db, "compliance.resolved", "compliance_flag", str(flag_id), user_id=current_user.id)
    return flag


@router.patch("/flags/{flag_id}/reopen", response_model=ComplianceFlagResponse)
async def reopen_flag(
    flag_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
):
    """Reopen a previously resolved compliance flag."""
    flag = await db.get(ComplianceFlag, flag_id)
    if not flag:
        raise HTTPException(status_code=404, detail="Flag not found")
    if not flag.is_resolved:
        raise HTTPException(status_code=400, detail="Flag is not resolved")

    flag.is_resolved = False
    flag.resolved_by = None
    flag.resolution_notes = None
    await db.flush()

    await log_action(db, "compliance.reopened", "compliance_flag", str(flag_id), user_id=current_user.id)
    return flag


@router.get("/stats", response_model=Dict[str, Any])
async def get_stats(
    days: int = Query(30, ge=1, le=365),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
):
    """Get compliance stats for trend charts."""
    since = datetime.now(timezone.utc) - timedelta(days=days)

    total = await db.execute(select(func.count(ComplianceFlag.id)))
    unresolved = await db.execute(
        select(func.count(ComplianceFlag.id)).where(ComplianceFlag.is_resolved == False)
    )
    critical = await db.execute(
        select(func.count(ComplianceFlag.id)).where(
            ComplianceFlag.severity == ComplianceSeverity.CRITICAL,
            ComplianceFlag.is_resolved == False,
        )
    )
    recent = await db.execute(
        select(func.count(ComplianceFlag.id)).where(ComplianceFlag.created_at >= since)
    )

    # By severity (unresolved)
    severity_counts = await db.execute(
        select(ComplianceFlag.severity, func.count(ComplianceFlag.id))
        .where(ComplianceFlag.is_resolved == False)
        .group_by(ComplianceFlag.severity)
    )

    # By type (unresolved)
    type_counts = await db.execute(
        select(ComplianceFlag.flag_type, func.count(ComplianceFlag.id))
        .where(ComplianceFlag.is_resolved == False)
        .group_by(ComplianceFlag.flag_type)
    )

    # Extract scalars once — result cursors are consumed after first call
    total_count = total.scalar() or 0
    unresolved_count = unresolved.scalar() or 0
    critical_count = critical.scalar() or 0
    recent_count = recent.scalar() or 0

    resolved_count = total_count - unresolved_count
    resolution_rate = round((resolved_count / total_count * 100) if total_count > 0 else 0, 1)

    return {
        "total_flags": total_count,
        "unresolved_count": unresolved_count,
        "critical_unresolved": critical_count,
        "recent_flags": recent_count,
        "resolution_rate": resolution_rate,
        "period_days": days,
        "by_severity": {row[0].value: row[1] for row in severity_counts.all()},
        "by_type": {row[0].value: row[1] for row in type_counts.all()},
    }


@router.get("/score-averages", response_model=Dict[str, Any])
async def get_score_averages(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
):
    """Average audit score per criterion (tickets + calls where applicable)."""
    from app.models.audit import CallAuditScore, TicketAuditScore

    result = await db.execute(
        select(
            func.avg(TicketAuditScore.accuracy_score),
            func.avg(TicketAuditScore.empathy_score),
            func.avg(TicketAuditScore.compliance_score),
            func.avg(TicketAuditScore.response_time_score),
            func.avg(TicketAuditScore.resolution_score),
            func.avg(TicketAuditScore.clarity_score),
            func.avg(TicketAuditScore.greeting_score),
            func.avg(TicketAuditScore.closure_score),
        )
    )
    row = result.one()

    call_avgs = (
        await db.execute(
            select(
                func.avg(CallAuditScore.greeting_verification_score),
                func.avg(CallAuditScore.empathy_score),
                func.avg(CallAuditScore.knowledge_accuracy_score),
                func.avg(CallAuditScore.resolution_clarity_score),
                func.avg(CallAuditScore.closure_score),
                func.avg(CallAuditScore.deescalation_score),
            )
        )
    ).first()

    def _round(v) -> float:
        return round(float(v), 1) if v is not None else 0.0

    out = {
        "accuracy": _round(row[0]),
        "empathy": _round(row[1]),
        "policy": _round(row[2]),
        "responsiveness": _round(row[3]),
        "resolution": _round(row[4]),
        "clarity": _round(row[5]),
        "greeting": _round(row[6]),
        "closure": _round(row[7]),
    }
    if call_avgs:
        out.update(
            {
                "greeting_verification_avg": _round(call_avgs[0]),
                "empathy_call_avg": _round(call_avgs[1]),
                "knowledge_accuracy_avg": _round(call_avgs[2]),
                "resolution_clarity_avg": _round(call_avgs[3]),
                "closure_call_avg": _round(call_avgs[4]),
                "deescalation_avg": _round(call_avgs[5]),
            }
        )
    return out


@router.get("/report", response_model=ComplianceReportResponse)
async def get_report(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
):
    """Get compliance report with aggregated stats."""
    total = await db.execute(select(func.count(ComplianceFlag.id)))

    severity_counts = await db.execute(
        select(ComplianceFlag.severity, func.count(ComplianceFlag.id))
        .group_by(ComplianceFlag.severity)
    )

    type_counts = await db.execute(
        select(ComplianceFlag.flag_type, func.count(ComplianceFlag.id))
        .group_by(ComplianceFlag.flag_type)
    )

    unresolved = await db.execute(
        select(func.count(ComplianceFlag.id)).where(ComplianceFlag.is_resolved == False)
    )

    recent = await db.execute(
        select(ComplianceFlag).order_by(ComplianceFlag.created_at.desc()).limit(20)
    )

    return ComplianceReportResponse(
        total_flags=total.scalar() or 0,
        by_severity={row[0].value: row[1] for row in severity_counts.all()},
        by_type={row[0].value: row[1] for row in type_counts.all()},
        unresolved_count=unresolved.scalar() or 0,
        flags=recent.scalars().all(),
    )
