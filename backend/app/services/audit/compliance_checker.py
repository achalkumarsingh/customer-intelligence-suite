"""
Compliance & Risk Monitoring.
Flags policy violations, PII exposure, and regulatory risks.
"""

from typing import List, Dict, Any
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.models.ticket import Ticket, TicketMessage
from app.models.compliance import ComplianceFlag, ComplianceFlagType, ComplianceSeverity
from app.services.ai.llm_client import chat_completion_json
from app.services.ai.prompts import COMPLIANCE_CHECK_SYSTEM
from app.core.logging import get_logger

logger = get_logger(__name__)

# Severity mapping from string to enum
SEVERITY_MAP = {
    "low": ComplianceSeverity.LOW,
    "medium": ComplianceSeverity.MEDIUM,
    "high": ComplianceSeverity.HIGH,
    "critical": ComplianceSeverity.CRITICAL,
}

FLAG_TYPE_MAP = {
    "missing_disclosure": ComplianceFlagType.MISSING_DISCLOSURE,
    "policy_violation": ComplianceFlagType.POLICY_VIOLATION,
    "incorrect_commitment": ComplianceFlagType.INCORRECT_COMMITMENT,
    "escalation_worthy": ComplianceFlagType.ESCALATION_WORTHY,
    "legal_risk": ComplianceFlagType.LEGAL_RISK,
    "pii_exposure": ComplianceFlagType.PII_EXPOSURE,
    "script_deviation": ComplianceFlagType.SCRIPT_DEVIATION,
    "sla_breach": ComplianceFlagType.SLA_BREACH,
}


class ComplianceChecker:
    """Checks ticket/call interactions for compliance violations."""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def check_ticket_compliance(self, ticket_id: UUID) -> List[ComplianceFlag]:
        """Run compliance check on a ticket and persist any flags."""
        ticket = await self.db.get(Ticket, ticket_id)
        if not ticket:
            raise ValueError(f"Ticket {ticket_id} not found")

        msg_result = await self.db.execute(
            select(TicketMessage)
            .where(TicketMessage.ticket_id == ticket_id)
            .order_by(TicketMessage.created_at)
        )
        messages = msg_result.scalars().all()

        # Format conversation for LLM
        conversation = "\n".join(
            f"[Message {i+1}] {'Customer' if m.sender_type == 'customer' else 'Agent'}: {m.content}"
            for i, m in enumerate(messages)
        )

        # LLM compliance analysis
        result = await chat_completion_json(
            messages=[
                {"role": "system", "content": COMPLIANCE_CHECK_SYSTEM},
                {"role": "user", "content": f"Ticket #{ticket.ticket_number}\nSubject: {ticket.subject}\n\n{conversation}"},
            ],
            temperature=0.1,
        )

        violations = result.get("violations", [])
        flags = []

        for v in violations:
            flag_type = FLAG_TYPE_MAP.get(v.get("type"))
            severity = SEVERITY_MAP.get(v.get("severity"), ComplianceSeverity.MEDIUM)

            if not flag_type:
                continue

            flag = ComplianceFlag(
                ticket_id=ticket_id,
                agent_id=ticket.agent_id,
                flag_type=flag_type,
                severity=severity,
                description=v.get("description", ""),
                evidence=v.get("evidence", ""),
                evidence_location=v.get("evidence_location", ""),
            )
            self.db.add(flag)
            flags.append(flag)

        await self.db.flush()
        logger.info(
            "compliance_checked",
            ticket_id=str(ticket_id),
            violations_found=len(flags),
        )
        return flags

    async def check_call_compliance(self, call_id: UUID, transcript: str) -> List[ComplianceFlag]:
        """Run compliance check on a call transcript."""
        result = await chat_completion_json(
            messages=[
                {"role": "system", "content": COMPLIANCE_CHECK_SYSTEM},
                {"role": "user", "content": f"Call transcript:\n{transcript}"},
            ],
            temperature=0.1,
        )

        violations = result.get("violations", [])
        flags = []

        for v in violations:
            flag_type = FLAG_TYPE_MAP.get(v.get("type"))
            severity = SEVERITY_MAP.get(v.get("severity"), ComplianceSeverity.MEDIUM)
            if not flag_type:
                continue

            flag = ComplianceFlag(
                call_id=call_id,
                flag_type=flag_type,
                severity=severity,
                description=v.get("description", ""),
                evidence=v.get("evidence", ""),
                evidence_location=v.get("evidence_location", ""),
            )
            self.db.add(flag)
            flags.append(flag)

        await self.db.flush()
        return flags
