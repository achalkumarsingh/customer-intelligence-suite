"""
Quality Report endpoints.
Feature 6: Automated quality trend reports and anomaly detection.
"""

from typing import List, Dict, Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.user import User
from app.middleware.auth import get_current_user, require_supervisor
from app.services.reports.report_generator import ReportGenerator
from app.utils.audit_logger import log_action

router = APIRouter(prefix="/reports", tags=["Quality Reports"])


@router.post("/quality/daily")
async def generate_daily_report(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
) -> Dict[str, Any]:
    """Generate daily quality report."""
    generator = ReportGenerator(db)
    report = await generator.generate_daily_report()
    await log_action(db, "report.daily_generated", "report", report["report_id"], user_id=current_user.id)
    return report


@router.post("/quality/weekly")
async def generate_weekly_report(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
) -> Dict[str, Any]:
    """Generate weekly quality report."""
    generator = ReportGenerator(db)
    report = await generator.generate_weekly_report()
    await log_action(db, "report.weekly_generated", "report", report["report_id"], user_id=current_user.id)
    return report


@router.post("/quality/monthly")
async def generate_monthly_report(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
) -> Dict[str, Any]:
    """Generate monthly quality report."""
    generator = ReportGenerator(db)
    report = await generator.generate_monthly_report()
    await log_action(db, "report.monthly_generated", "report", report["report_id"], user_id=current_user.id)
    return report


@router.get("/latest")
async def get_latest_reports(
    limit: int = 10,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
) -> List[Dict[str, Any]]:
    """Get latest generated reports."""
    generator = ReportGenerator(db)
    return await generator.get_latest_reports(limit)


@router.get("/{report_id}")
async def get_report(
    report_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_supervisor),
) -> Dict[str, Any]:
    """Get a specific report."""
    generator = ReportGenerator(db)
    report = await generator.get_report(report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    return report
