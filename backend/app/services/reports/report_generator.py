"""
Automated Quality Report Generator.
Generates daily/weekly/monthly quality trend reports with anomaly detection.
Feature 6: AI-driven quality analysis and trend reporting.
"""

from datetime import datetime, timezone, timedelta
from typing import Dict, Any, List
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.models.audit import TicketAuditScore, CallAuditScore
from app.models.reports import QualityReport, ReportType
from app.models.user import User
from app.services.ai.llm_client import chat_completion_json
from app.services.ai.prompts import QUALITY_REPORT_SYSTEM
from app.core.logging import get_logger

logger = get_logger(__name__)


class ReportGenerator:
    """Generates automated quality and performance reports."""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def generate_daily_report(self) -> Dict[str, Any]:
        """Generate daily quality report."""
        end = datetime.now(timezone.utc)
        start = end - timedelta(days=1)
        return await self._generate_report(ReportType.DAILY, start, end)

    async def generate_weekly_report(self) -> Dict[str, Any]:
        """Generate weekly quality report."""
        end = datetime.now(timezone.utc)
        start = end - timedelta(days=7)
        return await self._generate_report(ReportType.WEEKLY, start, end)

    async def generate_monthly_report(self) -> Dict[str, Any]:
        """Generate monthly quality report."""
        end = datetime.now(timezone.utc)
        start = end - timedelta(days=30)
        return await self._generate_report(ReportType.MONTHLY, start, end)

    async def _generate_report(
        self,
        report_type: ReportType,
        period_start: datetime,
        period_end: datetime,
    ) -> Dict[str, Any]:
        """Generate report for a given period."""
        # Collect metrics
        metrics = await self._collect_metrics(period_start, period_end)

        # Compute anomalies
        anomalies = await self._detect_anomalies(metrics)

        # Get AI insights
        ai_insights = await self._get_ai_insights(metrics, anomalies)

        # Persist report
        report = QualityReport(
            report_type=report_type,
            period_start=period_start,
            period_end=period_end,
            metrics_snapshot=metrics,
            ai_insights=ai_insights.get("insights"),
            anomalies=anomalies,
            recommendations=ai_insights.get("recommendations", []),
        )
        self.db.add(report)
        await self.db.flush()

        logger.info(
            "report_generated",
            report_type=report_type.value,
            anomalies=len(anomalies),
        )

        return {
            "report_id": str(report.id),
            "report_type": report_type.value,
            "period": {
                "start": period_start.isoformat(),
                "end": period_end.isoformat(),
            },
            "metrics": metrics,
            "anomalies": anomalies,
            "insights": ai_insights.get("insights"),
            "recommendations": ai_insights.get("recommendations", []),
            "generated_at": report.created_at.isoformat(),
            "ai_available": ai_insights.get("_fallback") is None,
        }

    async def get_report(self, report_id: UUID) -> Dict[str, Any]:
        """Fetch a generated report."""
        report = await self.db.get(QualityReport, report_id)
        if not report:
            return None

        return {
            "report_id": str(report.id),
            "report_type": report.report_type.value,
            "period": {
                "start": report.period_start.isoformat(),
                "end": report.period_end.isoformat(),
            },
            "metrics": report.metrics_snapshot,
            "insights": report.ai_insights,
            "anomalies": report.anomalies,
            "recommendations": report.recommendations,
            "generated_at": report.created_at.isoformat(),
        }

    async def get_latest_reports(self, limit: int = 10) -> List[Dict[str, Any]]:
        """Get latest reports."""
        result = await self.db.execute(
            select(QualityReport)
            .order_by(QualityReport.created_at.desc())
            .limit(limit)
        )
        reports = result.scalars().all()

        return [
            {
                "report_id": str(r.id),
                "report_type": r.report_type.value,
                "period_start": r.period_start.isoformat(),
                "period_end": r.period_end.isoformat(),
                "anomaly_count": len(r.anomalies) if r.anomalies else 0,
                "generated_at": r.created_at.isoformat(),
            }
            for r in reports
        ]

    async def _collect_metrics(
        self,
        period_start: datetime,
        period_end: datetime,
    ) -> Dict[str, Any]:
        """Collect quality metrics for period."""
        # Ticket metrics
        ticket_result = await self.db.execute(
            select(
                func.count(TicketAuditScore.id),
                func.avg(TicketAuditScore.overall_score),
                func.min(TicketAuditScore.overall_score),
                func.max(TicketAuditScore.overall_score),
            ).where(
                TicketAuditScore.created_at.between(period_start, period_end)
            )
        )
        ticket_row = ticket_result.first()

        # Call metrics
        call_result = await self.db.execute(
            select(
                func.count(CallAuditScore.id),
                func.avg(CallAuditScore.overall_score),
                func.min(CallAuditScore.overall_score),
                func.max(CallAuditScore.overall_score),
            ).where(
                CallAuditScore.created_at.between(period_start, period_end)
            )
        )
        call_row = call_result.first()

        # Agent metrics
        agent_result = await self.db.execute(
            select(
                func.count(func.distinct(TicketAuditScore.agent_id)),
            ).where(
                TicketAuditScore.created_at.between(period_start, period_end)
            )
        )
        agent_count = agent_result.scalar() or 0

        return {
            "tickets": {
                "count": ticket_row[0] or 0,
                "avg_score": round(float(ticket_row[1] or 0), 1),
                "min_score": round(float(ticket_row[2] or 0), 1),
                "max_score": round(float(ticket_row[3] or 0), 1),
            },
            "calls": {
                "count": call_row[0] or 0,
                "avg_score": round(float(call_row[1] or 0), 1),
                "min_score": round(float(call_row[2] or 0), 1),
                "max_score": round(float(call_row[3] or 0), 1),
            },
            "agents_active": agent_count,
        }

    async def _detect_anomalies(self, metrics: Dict[str, Any]) -> List[Dict[str, str]]:
        """Simple anomaly detection based on thresholds."""
        anomalies = []

        # Ticket score anomaly
        if metrics["tickets"]["avg_score"] < 60:
            anomalies.append({
                "type": "low_ticket_score",
                "severity": "high",
                "description": f"Average ticket score is {metrics['tickets']['avg_score']}, below 60 threshold",
            })

        # Call score anomaly
        if metrics["calls"]["avg_score"] < 65 and metrics["calls"]["count"] > 0:
            anomalies.append({
                "type": "low_call_score",
                "severity": "medium",
                "description": f"Average call score is {metrics['calls']['avg_score']}, below 65 threshold",
            })

        # No activity anomaly
        if metrics["tickets"]["count"] == 0 and metrics["calls"]["count"] == 0:
            anomalies.append({
                "type": "no_activity",
                "severity": "info",
                "description": "No interactions recorded in period",
            })

        return anomalies

    async def _get_ai_insights(
        self,
        metrics: Dict[str, Any],
        anomalies: List[Dict],
    ) -> Dict[str, Any]:
        """Get AI-generated insights. Falls back to rule-based narrative on failure."""
        user_prompt = f"""
Quality metrics for this period:

Tickets: {metrics['tickets']['count']} audited, avg score {metrics['tickets']['avg_score']}/100
Calls: {metrics['calls']['count']} audited, avg score {metrics['calls']['avg_score']}/100
Active Agents: {metrics['agents_active']}

Anomalies Detected:
{chr(10).join([f"- {a['description']}" for a in anomalies]) if anomalies else 'None'}

Provide:
- insights: 2-3 key findings about performance trends
- recommendations: 2-3 actionable improvement suggestions
"""
        try:
            result = await chat_completion_json(
                messages=[
                    {"role": "system", "content": QUALITY_REPORT_SYSTEM},
                    {"role": "user", "content": user_prompt},
                ],
                temperature=0.2,
                max_tokens=1000,
            )
            return result
        except Exception as e:
            logger.warning(
                "ai_insights_failed_using_fallback",
                error=str(e),
            )
            return self._build_fallback_insights(metrics, anomalies)

    def _build_fallback_insights(
        self,
        metrics: Dict[str, Any],
        anomalies: List[Dict],
    ) -> Dict[str, Any]:
        """
        Rule-based fallback narrative when LLM is unavailable.
        Ensures the report always completes even if AI is down.
        """
        ticket_count = metrics["tickets"]["count"]
        call_count = metrics["calls"]["count"]
        ticket_score = metrics["tickets"]["avg_score"]
        call_score = metrics["calls"]["avg_score"]
        agents_active = metrics["agents_active"]

        if ticket_count == 0 and call_count == 0:
            insights = (
                "No support interactions were recorded in this period. "
                "This may indicate a data pipeline issue or a genuinely quiet period. "
                "Verify that ticket and call ingestion is functioning correctly."
            )
            recommendations = [
                "Check webhook integrations and ensure tickets are being ingested.",
                "Verify that agents are logging interactions in the platform.",
            ]
        else:
            parts: List[str] = []
            if ticket_count > 0:
                score_label = (
                    "strong"
                    if ticket_score >= 80
                    else "acceptable" if ticket_score >= 65 else "below target"
                )
                parts.append(
                    f"{ticket_count} ticket(s) were audited this period with an average "
                    f"quality score of {ticket_score}/100 — {score_label}."
                )
            if call_count > 0:
                score_label = (
                    "strong"
                    if call_score >= 80
                    else "acceptable" if call_score >= 65 else "below target"
                )
                parts.append(
                    f"{call_count} call(s) were reviewed with an average score of "
                    f"{call_score}/100 — {score_label}."
                )
            if agents_active > 0:
                parts.append(f"{agents_active} agent(s) were active during this period.")
            if anomalies:
                parts.append(
                    f"{len(anomalies)} anomaly/anomalies detected — review the flags below."
                )
            insights = " ".join(parts)

            recommendations: List[str] = []
            if ticket_count > 0 and ticket_score < 75:
                recommendations.append(
                    "Ticket quality is below the 75-point target. "
                    "Review low-scoring tickets and schedule coaching sessions."
                )
            if call_count > 0 and call_score < 75:
                recommendations.append(
                    "Call quality is below the 75-point target. "
                    "Focus on greeting, empathy, and resolution clarity in training."
                )
            if not recommendations:
                recommendations.append(
                    "Maintain current performance levels and continue regular audits."
                )
            if ticket_count == 0:
                recommendations.append(
                    "Increase ticket audit coverage to get a more complete quality picture."
                )

        return {
            "insights": insights,
            "recommendations": recommendations,
            "_fallback": True,
        }
