"""
Ticket CRUD and audit trigger endpoints.
"""

from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.core.database import get_db
from app.models.ticket import Ticket, TicketMessage, TicketStatus
from app.models.user import User
from app.schemas.ticket import (
    TicketCreate, TicketUpdate, TicketResponse, TicketListResponse,
    TicketMessageCreate, TicketMessageResponse,
)
from app.schemas.audit import TicketAuditScoreResponse
from app.schemas.sentiment import SentimentAnalysisResponse
from app.middleware.auth import get_current_user, require_agent
from app.utils.ticket_utils import generate_ticket_number
from app.utils.pii_masker import mask_pii
from app.utils.audit_logger import log_action

router = APIRouter(prefix="/tickets", tags=["Tickets"])


@router.post("/", response_model=TicketResponse, status_code=201)
async def create_ticket(
    payload: TicketCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_agent),
):
    """Create a new support ticket."""
    ticket = Ticket(
        ticket_number=generate_ticket_number(),
        subject=payload.subject,
        description=payload.description,
        channel=payload.channel,
        priority=payload.priority,
        customer_id=payload.customer_id,
        agent_id=payload.agent_id or current_user.id,
        customer_email=payload.customer_email,
    )
    db.add(ticket)
    await db.flush()

    # Add initial messages if provided
    if payload.messages:
        for msg in payload.messages:
            message = TicketMessage(
                ticket_id=ticket.id,
                sender_type=msg.sender_type,
                content=msg.content,
                content_masked=mask_pii(msg.content),
                is_internal_note=msg.is_internal_note,
            )
            db.add(message)
        await db.flush()

    await log_action(db, "ticket.created", "ticket", str(ticket.id), user_id=current_user.id)
    return ticket


@router.get("/", response_model=TicketListResponse)
async def list_tickets(
    status: Optional[TicketStatus] = None,
    agent_id: Optional[UUID] = None,
    priority: Optional[str] = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """List tickets with filters and pagination."""
    stmt = select(Ticket)
    filters = []

    if status:
        filters.append(Ticket.status == status)
    if agent_id:
        filters.append(Ticket.agent_id == agent_id)
    if priority:
        filters.append(Ticket.priority == priority)

    if filters:
        stmt = stmt.where(*filters)

    # Count total
    count_stmt = select(func.count()).select_from(stmt.subquery())
    total = (await db.execute(count_stmt)).scalar() or 0

    # Paginate
    offset = (page - 1) * page_size
    stmt = stmt.order_by(Ticket.created_at.desc()).offset(offset).limit(page_size)
    result = await db.execute(stmt)
    tickets = result.scalars().all()

    return TicketListResponse(items=tickets, total=total, page=page, page_size=page_size)


@router.get("/{ticket_id}", response_model=TicketResponse)
async def get_ticket(
    ticket_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get ticket by ID."""
    from sqlalchemy.orm import selectinload
    from sqlalchemy import select
    
    stmt = select(Ticket).where(Ticket.id == ticket_id).options(
        selectinload(Ticket.customer),
        selectinload(Ticket.assigned_agent)
    )
    result = await db.execute(stmt)
    ticket = result.scalar_one_or_none()
    
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
    
    # Create response dict with all fields
    ticket_dict = {
        "id": ticket.id,
        "ticket_number": ticket.ticket_number,
        "subject": ticket.subject,
        "description": ticket.description,
        "channel": ticket.channel,
        "status": ticket.status,
        "priority": ticket.priority,
        "customer_id": ticket.customer_id,
        "customer_name": ticket.customer.full_name if ticket.customer else None,
        "customer_email": ticket.customer_email or (ticket.customer.email if ticket.customer else None),
        "agent_id": ticket.agent_id,
        "agent_name": ticket.assigned_agent.full_name if ticket.assigned_agent else None,
        "detected_intent": ticket.detected_intent,
        "escalation_risk": ticket.escalation_risk,
        "is_repeat_issue": ticket.is_repeat_issue,
        "is_high_value_customer": ticket.is_high_value_customer,
        "sla_breach_risk": ticket.sla_breach_risk,
        "tags": ticket.tags or [],
        "sla_deadline": ticket.sla_deadline,
        "sla_breach_at": ticket.sla_deadline,
        "first_response_at": ticket.first_response_at,
        "resolved_at": ticket.resolved_at,
        "created_at": ticket.created_at,
        "updated_at": ticket.updated_at,
    }
    
    return TicketResponse(**ticket_dict)


@router.patch("/{ticket_id}", response_model=TicketResponse)
async def update_ticket(
    ticket_id: UUID,
    payload: TicketUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_agent),
):
    """Update ticket fields."""
    ticket = await db.get(Ticket, ticket_id)
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(ticket, field, value)
    await db.flush()

    await log_action(db, "ticket.updated", "ticket", str(ticket_id), user_id=current_user.id)
    return ticket


@router.post("/{ticket_id}/messages", response_model=TicketMessageResponse, status_code=201)
async def add_message(
    ticket_id: UUID,
    payload: TicketMessageCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_agent),
):
    """Add a message to a ticket."""
    ticket = await db.get(Ticket, ticket_id)
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")

    message = TicketMessage(
        ticket_id=ticket_id,
        sender_type=payload.sender_type,
        sender_id=current_user.id if payload.sender_type == "agent" else None,
        sender_name=current_user.full_name if payload.sender_type == "agent" else None,
        content=payload.content,
        content_masked=mask_pii(payload.content),
        is_internal_note=payload.is_internal_note,
    )
    db.add(message)
    await db.flush()
    return message


@router.get("/{ticket_id}/messages", response_model=List[TicketMessageResponse])
async def get_messages(
    ticket_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get all messages for a ticket."""
    from sqlalchemy.orm import selectinload as _sel
    ticket_result = await db.execute(
        select(Ticket).where(Ticket.id == ticket_id).options(_sel(Ticket.customer))
    )
    ticket = ticket_result.scalar_one_or_none()
    customer_name = (ticket.customer.full_name if ticket and ticket.customer else None) or "Customer"

    result = await db.execute(
        select(TicketMessage)
        .where(TicketMessage.ticket_id == ticket_id)
        .order_by(TicketMessage.created_at)
    )
    messages = result.scalars().all()

    # Backfill sender_name for old messages that don't have it stored
    for msg in messages:
        if not msg.sender_name:
            msg.sender_name = customer_name if msg.sender_type == "customer" else "Agent"

    return messages


# ---- Audit Triggers ----

@router.post("/{ticket_id}/audit", response_model=TicketAuditScoreResponse)
async def audit_ticket(
    ticket_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_agent),
):
    """Trigger quality audit on a ticket."""
    from app.services.audit.ticket_auditor import TicketAuditor
    auditor = TicketAuditor(db)
    score = await auditor.audit_ticket(ticket_id)
    await log_action(db, "ticket.audited", "ticket", str(ticket_id), user_id=current_user.id)
    return score


@router.post("/{ticket_id}/detect-intent")
async def detect_intent(
    ticket_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_agent),
):
    """Detect customer intent and risk signals."""
    from app.services.audit.intent_detector import IntentDetector
    detector = IntentDetector(db)
    result = await detector.detect_intent(ticket_id)
    return result


@router.post("/{ticket_id}/check-compliance")
async def check_compliance(
    ticket_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_agent),
):
    """Run compliance check on a ticket."""
    from app.services.audit.compliance_checker import ComplianceChecker
    checker = ComplianceChecker(db)
    flags = await checker.check_ticket_compliance(ticket_id)
    return {"flags_found": len(flags), "flags": [{"type": f.flag_type.value, "severity": f.severity.value, "description": f.description} for f in flags]}


@router.post("/{ticket_id}/analyze-sentiment", response_model=SentimentAnalysisResponse)
async def analyze_sentiment(
    ticket_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_agent),
):
    """Run sentiment analysis on a ticket."""
    from app.services.audit.sentiment_analyzer import SentimentAnalyzer
    analyzer = SentimentAnalyzer(db)
    analysis = await analyzer.analyze_ticket(ticket_id)
    return analysis


@router.post("/{ticket_id}/full-analysis")
async def full_analysis(
    ticket_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_agent),
):
    """Run all analyses on a ticket: audit + intent + compliance + sentiment."""
    from app.services.audit.ticket_auditor import TicketAuditor
    from app.services.audit.intent_detector import IntentDetector
    from app.services.audit.compliance_checker import ComplianceChecker
    from app.services.audit.sentiment_analyzer import SentimentAnalyzer

    auditor = TicketAuditor(db)
    detector = IntentDetector(db)
    checker = ComplianceChecker(db)
    analyzer = SentimentAnalyzer(db)

    audit_score = await auditor.audit_ticket(ticket_id)
    intent = await detector.detect_intent(ticket_id)
    flags = await checker.check_ticket_compliance(ticket_id)
    sentiment = await analyzer.analyze_ticket(ticket_id)

    await log_action(db, "ticket.full_analysis", "ticket", str(ticket_id), user_id=current_user.id)

    return {
        "audit_score": audit_score.overall_score,
        "intent": intent,
        "compliance_flags": len(flags),
        "sentiment": sentiment.overall_sentiment.value,
        "escalation_likelihood": sentiment.escalation_likelihood,
    }


# ---- Smart Routing (Feature 1) ----

@router.post("/{ticket_id}/suggest-routing")
async def suggest_routing(
    ticket_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_agent),
):
    """Get AI routing suggestion for optimal agent assignment."""
    from app.services.routing.ticket_router import TicketRouter
    router_service = TicketRouter(db)
    suggestion = await router_service.suggest_agent(ticket_id)
    if not suggestion:
        raise HTTPException(status_code=404, detail="Ticket not found or no routing available")
    await log_action(db, "ticket.routing_suggested", "ticket", str(ticket_id), user_id=current_user.id)
    return suggestion


@router.post("/{ticket_id}/auto-assign")
async def auto_assign_ticket(
    ticket_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    """Auto-assign ticket to best-suited agent based on AI analysis."""
    from app.services.routing.ticket_router import TicketRouter
    router_service = TicketRouter(db)
    result = await router_service.suggest_agent(ticket_id)
    if not result:
        raise HTTPException(status_code=422, detail="No available agents or ticket not found")
    agent_id = await router_service.auto_assign_ticket(ticket_id)
    await log_action(db, "ticket.auto_assigned", "ticket", str(ticket_id), user_id=current_user.id)
    return {
        "ticket_id": str(ticket_id),
        "assigned_agent_id": result.get("suggested_agent_id"),
        "agent_name": result.get("suggested_agent_name"),
        "reasoning": result.get("reasoning"),
        "confidence_score": result.get("confidence_score"),
    }
