"""
SLA Breach Prediction Service.
Monitors ticket SLA deadlines and predicts breaches based on current wait time.
Feature 3: Simple time-based logic, no AI required.
"""

from datetime import datetime, timezone, timedelta
from typing import List, Dict, Any
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, or_
from sqlalchemy.orm import selectinload

from app.models.ticket import Ticket, TicketStatus
from app.models.alerts import SLAAlert, SLARiskLevel
from app.models.user import User
from app.core.logging import get_logger

logger = get_logger(__name__)


class SLAMonitor:
    """Monitors and predicts SLA breaches for tickets."""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def check_all_tickets(self) -> Dict[str, Any]:
        """Scan all open/in-progress tickets and update SLA alerts."""
        now = datetime.now(timezone.utc)

        # Get all active tickets (not resolved/closed)
        result = await self.db.execute(
            select(Ticket)
            .where(
                Ticket.status.in_([
                    TicketStatus.OPEN,
                    TicketStatus.IN_PROGRESS,
                    TicketStatus.WAITING_CUSTOMER,
                    TicketStatus.ESCALATED,
                ])
            )
            .options(selectinload(Ticket.assigned_agent))
        )
        tickets = result.scalars().all()

        processed = 0
        breached = 0
        critical = 0

        for ticket in tickets:
            if not ticket.sla_deadline:
                continue

            time_remaining = (ticket.sla_deadline - now).total_seconds() / 3600  # hours

            if time_remaining < 0:
                risk_level = SLARiskLevel.BREACHED
                breached += 1
            elif time_remaining < 1:  # Less than 1 hour
                risk_level = SLARiskLevel.CRITICAL
                critical += 1
            elif time_remaining < 4:  # Less than 4 hours
                risk_level = SLARiskLevel.WARNING
            else:
                # No alert needed for this ticket
                processed += 1
                continue

            # Calculate wait time
            created_delta = (now - ticket.created_at).total_seconds() / 3600
            wait_hours = created_delta

            # Create or update alert
            await self._upsert_alert(
                ticket_id=ticket.id,
                risk_level=risk_level,
                wait_hours=wait_hours,
                breach_time=ticket.sla_deadline,
                agent=ticket.assigned_agent,
            )
            processed += 1

        logger.info(
            "sla_check_complete",
            total_checked=len(tickets),
            processed=processed,
            breached=breached,
            critical=critical,
        )

        return {
            "total_checked": len(tickets),
            "alerts_processed": processed,
            "breached_count": breached,
            "critical_count": critical,
        }

    async def get_at_risk_tickets(self) -> List[Dict[str, Any]]:
        """Get all tickets currently at risk of SLA breach."""
        result = await self.db.execute(
            select(SLAAlert)
            .where(SLAAlert.risk_level.in_([SLARiskLevel.CRITICAL, SLARiskLevel.BREACHED]))
            .order_by(SLAAlert.predicted_breach_time)
        )
        alerts = result.scalars().all()

        data = []
        for alert in alerts:
            ticket = await self.db.get(Ticket, alert.ticket_id)
            if ticket:
                data.append({
                    "alert_id": str(alert.id),
                    "ticket_id": str(ticket.id),
                    "ticket_number": ticket.ticket_number,
                    "subject": ticket.subject,
                    "priority": ticket.priority.value if ticket.priority else "medium",
                    "risk_level": alert.risk_level.value,
                    "current_wait_hours": round(alert.current_wait_hours, 1),
                    "predicted_breach_time": alert.predicted_breach_time.isoformat() if alert.predicted_breach_time else None,
                    "agent_id": str(ticket.agent_id) if ticket.agent_id else None,
                    "auto_escalated": alert.auto_escalated,
                    "created_at": alert.created_at.isoformat(),
                })

        return data

    async def _upsert_alert(
        self,
        ticket_id: UUID,
        risk_level: SLARiskLevel,
        wait_hours: float,
        breach_time: datetime,
        agent: User = None,
    ) -> None:
        """Create or update an SLA alert for a ticket."""
        existing = await self.db.execute(
            select(SLAAlert).where(SLAAlert.ticket_id == ticket_id)
        )
        alert = existing.scalar_one_or_none()

        if alert:
            alert.risk_level = risk_level
            alert.current_wait_hours = wait_hours
            alert.predicted_breach_time = breach_time
        else:
            alert = SLAAlert(
                ticket_id=ticket_id,
                risk_level=risk_level,
                current_wait_hours=wait_hours,
                predicted_breach_time=breach_time,
                auto_escalated=risk_level == SLARiskLevel.BREACHED,
                notified_agent_id=agent.id if agent else None,
            )
            self.db.add(alert)

        await self.db.flush()

    async def acknowledge_alert(self, alert_id: UUID) -> bool:
        """Mark an alert as acknowledged (notified but not resolved)."""
        alert = await self.db.get(SLAAlert, alert_id)
        if not alert:
            return False

        alert.acknowledged = True

        # Escalate if breached
        ticket = await self.db.get(Ticket, alert.ticket_id)
        if ticket and alert.risk_level == SLARiskLevel.BREACHED:
            ticket.status = TicketStatus.ESCALATED
            await self.db.flush()

        logger.info("sla_alert_acknowledged", alert_id=str(alert_id), ticket_id=str(alert.ticket_id))
        return True
