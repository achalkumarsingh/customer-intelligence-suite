"""
Webhook Handler Service.
Processes inbound webhook payloads:
  1. Validate API key → identify company integration
  2. Find or create Customer
  3. Create Ticket (source = webhook/widget)
  4. Auto-assign via least-load or round-robin strategy
  5. Return confirmation
"""

import secrets
import hashlib
from typing import Optional, Tuple
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.models.company_integration import CompanyIntegration, AssignmentStrategy
from app.models.customer import Customer
from app.models.ticket import Ticket, TicketMessage, TicketChannel, TicketPriority
from app.models.user import User, UserRole
from app.schemas.integration import WebhookIngestRequest, CallbackRequest
from app.utils.ticket_utils import generate_ticket_number
from app.utils.pii_masker import mask_pii
from app.core.logging import get_logger

logger = get_logger(__name__)

# ─── API Key Utilities ────────────────────────────────────────────────────

def generate_api_key() -> Tuple[str, str, str]:
    """
    Returns (raw_key, key_hash, key_prefix).
    raw_key is shown once at creation. key_hash is stored. key_prefix for display.
    """
    raw = "sk_live_" + secrets.token_urlsafe(32)
    key_hash = hashlib.sha256(raw.encode()).hexdigest()
    key_prefix = raw[:16] + "****"
    return raw, key_hash, key_prefix


def hash_api_key(raw_key: str) -> str:
    return hashlib.sha256(raw_key.encode()).hexdigest()


# ─── Main Handler ─────────────────────────────────────────────────────────

class WebhookHandler:

    def __init__(self, db: AsyncSession):
        self.db = db

    async def validate_api_key(self, raw_key: str) -> Optional[CompanyIntegration]:
        """Look up integration by hashed API key."""
        key_hash = hash_api_key(raw_key)
        result = await self.db.execute(
            select(CompanyIntegration).where(
                CompanyIntegration.api_key_hash == key_hash,
                CompanyIntegration.is_active == True,
            )
        )
        return result.scalar_one_or_none()

    async def handle_ingest(
        self,
        integration: CompanyIntegration,
        payload: WebhookIngestRequest,
        source: str = "webhook",
    ) -> Ticket:
        """
        Full pipeline: find/create customer → create ticket → auto-assign.
        """
        # 1. Find or create customer
        customer = await self._get_or_create_customer(
            email=payload.customer_email,
            name=payload.customer_name,
            phone=payload.customer_phone,
        )

        # 2. Map priority
        priority_map = {
            "low": TicketPriority.LOW,
            "medium": TicketPriority.MEDIUM,
            "high": TicketPriority.HIGH,
            "critical": TicketPriority.CRITICAL,
        }
        priority = priority_map.get(payload.priority or "medium", TicketPriority.MEDIUM)

        # 3. Create ticket
        ticket = Ticket(
            ticket_number=generate_ticket_number(),
            subject=payload.subject,
            description=payload.message,
            channel=TicketChannel.WEB_FORM,
            priority=priority,
            customer_id=customer.id,
            customer_email=customer.email,
            tags=payload.tags or [],
            source=source,
            integration_id=integration.id,
        )
        self.db.add(ticket)
        await self.db.flush()

        # 4. Add initial customer message
        msg = TicketMessage(
            ticket_id=ticket.id,
            sender_type="customer",
            content=payload.message,
            content_masked=mask_pii(payload.message),
        )
        self.db.add(msg)
        await self.db.flush()

        # 5. Auto-assign
        agent = await self._assign_agent(integration)
        if agent:
            ticket.agent_id = agent.id
            await self.db.flush()

        # 6. Increment counter
        integration.total_tickets_received = (integration.total_tickets_received or 0) + 1
        await self.db.flush()

        # 7. Increment customer ticket count
        customer.total_tickets = (customer.total_tickets or 0) + 1
        await self.db.flush()

        logger.info(
            "webhook_ticket_created",
            ticket_number=ticket.ticket_number,
            integration=integration.slug,
            source=source,
            assigned_agent=str(agent.id) if agent else None,
        )
        return ticket

    async def handle_callback(
        self,
        integration: CompanyIntegration,
        payload: CallbackRequest,
    ) -> Ticket:
        """Create a callback request ticket."""
        customer = await self._get_or_create_customer(
            email=payload.customer_email or f"callback_{payload.customer_phone}@widget.local",
            name=payload.customer_name,
            phone=payload.customer_phone,
        )

        time_label = {
            "morning": "9am–12pm",
            "afternoon": "12pm–4pm",
            "evening": "4pm–7pm",
        }.get(payload.preferred_time or "", "any time")

        subject = f"[Callback Request] {payload.customer_name} — {time_label}"
        description = (
            f"Phone: {payload.customer_phone}\n"
            f"Preferred time: {time_label}\n"
            f"Reason: {payload.reason or 'Not specified'}"
        )

        ingest_req = WebhookIngestRequest(
            customer_name=payload.customer_name,
            customer_email=customer.email,
            customer_phone=payload.customer_phone,
            subject=subject,
            message=description,
            priority="medium",
            tags=["callback-request"],
        )
        return await self.handle_ingest(integration, ingest_req, source="widget")

    # ─── Private Helpers ──────────────────────────────────────────────────

    async def _get_or_create_customer(
        self, email: str, name: str, phone: Optional[str]
    ) -> Customer:
        result = await self.db.execute(
            select(Customer).where(Customer.email == email)
        )
        customer = result.scalar_one_or_none()
        if not customer:
            customer = Customer(
                email=email,
                full_name=name,
                phone=phone,
            )
            self.db.add(customer)
            await self.db.flush()
        elif phone and not customer.phone:
            customer.phone = phone
            await self.db.flush()
        return customer

    async def _assign_agent(self, integration: CompanyIntegration) -> Optional[User]:
        """Pick an agent based on the integration's assignment strategy."""
        strategy = integration.assignment_strategy or AssignmentStrategy.LEAST_LOAD.value

        if strategy == AssignmentStrategy.ROUND_ROBIN.value:
            return await self._round_robin_agent()
        else:
            # Default: least load
            return await self._least_load_agent()

    async def _least_load_agent(self) -> Optional[User]:
        """Agent with fewest open tickets."""
        from app.models.ticket import Ticket as T, TicketStatus
        result = await self.db.execute(
            select(User, func.count(T.id).label("open_count"))
            .where(User.is_active == True, User.role == UserRole.AGENT)
            .outerjoin(
                T,
                (T.agent_id == User.id) & (T.status.notin_([TicketStatus.RESOLVED, TicketStatus.CLOSED]))
            )
            .group_by(User.id)
            .order_by(func.count(T.id).asc())
            .limit(1)
        )
        row = result.first()
        return row[0] if row else None

    async def _round_robin_agent(self) -> Optional[User]:
        """Pick next agent in alphabetical rotation (simple round-robin approximation)."""
        from app.models.ticket import Ticket as T
        # Agent who received the ticket least recently
        result = await self.db.execute(
            select(User)
            .where(User.is_active == True, User.role == UserRole.AGENT)
            .outerjoin(T, T.agent_id == User.id)
            .group_by(User.id)
            .order_by(func.max(T.created_at).asc().nullsfirst())
            .limit(1)
        )
        row = result.scalars().first()
        return row
