"""
WebSocket endpoint — Phase 3: Real-time chat.

ws://host/api/v1/ws/chat/{ticket_id}?token={jwt_token}

Supports two participant types:
  - customer: identified by ticket_id + optional name (no auth required)
  - agent: authenticated via JWT token query param

Message protocol (JSON):
  Client → Server:
    { "type": "message", "content": "Hello", "sender": "customer|agent", "sender_name": "..." }
    { "type": "typing", "sender": "customer|agent" }
    { "type": "read" }

  Server → Client (broadcast):
    { "type": "message", "content": "...", "sender": "...", "sender_name": "...", "timestamp": "..." }
    { "type": "typing", "sender": "..." }
    { "type": "agent_joined", "agent_name": "..." }
    { "type": "agent_left" }
    { "type": "history", "messages": [...] }
"""

from datetime import datetime, timezone
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.core.database import async_session_factory
from app.models.ticket import Ticket, TicketMessage
from app.services.integration.connection_manager import manager
from app.utils.pii_masker import mask_pii
from app.core.logging import get_logger

logger = get_logger(__name__)

router = APIRouter(prefix="/ws", tags=["WebSocket"])


async def _get_ticket(ticket_id: str, db: AsyncSession) -> Optional[Ticket]:
    result = await db.execute(
        select(Ticket)
        .where(Ticket.id == UUID(ticket_id))
        .options(selectinload(Ticket.messages), selectinload(Ticket.customer))
    )
    return result.scalar_one_or_none()


async def _authenticate_agent(token: Optional[str]) -> Optional[dict]:
    """Validate JWT token, look up user from DB, return payload with full_name."""
    if not token:
        return None
    try:
        from app.core.security import decode_token
        from app.models.user import User
        from uuid import UUID as _UUID
        payload = decode_token(token)
        if not payload:
            return None
        user_id = payload.get("sub")
        if user_id:
            async with async_session_factory() as db:
                result = await db.execute(select(User).where(User.id == _UUID(user_id)))
                user = result.scalar_one_or_none()
                if user:
                    payload["full_name"] = user.full_name
        return payload
    except Exception:
        return None


@router.websocket("/chat/{ticket_id}")
async def websocket_chat(
    websocket: WebSocket,
    ticket_id: str,
    token: Optional[str] = Query(None),
    sender_name: Optional[str] = Query("Customer"),
):
    """
    Real-time bidirectional chat for a support ticket.

    - Customer connects without token (sender_name param used as display name)
    - Agent connects with JWT token in ?token= query param
    """
    # Authenticate
    agent_info = await _authenticate_agent(token)
    is_agent = agent_info is not None
    display_name = agent_info.get("full_name", "Agent") if is_agent else (sender_name or "Customer")
    sender_type = "agent" if is_agent else "customer"

    # Connect
    await manager.connect(ticket_id, websocket)

    # Load message history from DB
    async with async_session_factory() as db:
        ticket = await _get_ticket(ticket_id, db)
        if not ticket:
            await websocket.send_json({"type": "error", "message": "Ticket not found."})
            await websocket.close()
            manager.disconnect(ticket_id, websocket)
            return

        history = [
            {
                "type": "history_message",
                "content": msg.content,
                "sender": msg.sender_type,
                "sender_name": msg.sender_name or (
                    (ticket.customer.full_name if ticket.customer else "Customer")
                    if msg.sender_type == "customer"
                    else "Agent"
                ),
                "timestamp": msg.created_at.isoformat(),
            }
            for msg in ticket.messages
            if not msg.is_internal_note
        ]

    # Send history to connecting client
    await websocket.send_json({"type": "history", "messages": history})

    # Notify others that agent joined
    if is_agent:
        await manager.broadcast(ticket_id, {
            "type": "agent_joined",
            "agent_name": display_name,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }, exclude=websocket)

    # Message loop
    try:
        while True:
            data = await websocket.receive_json()
            msg_type = data.get("type", "message")

            if msg_type == "message":
                content = data.get("content", "").strip()
                if not content:
                    continue

                # Persist to DB
                async with async_session_factory() as db:
                    new_msg = TicketMessage(
                        ticket_id=UUID(ticket_id),
                        sender_type=sender_type,
                        sender_name=display_name,
                        content=content,
                        content_masked=mask_pii(content),
                    )
                    db.add(new_msg)
                    await db.commit()
                    # Must refresh after commit — SQLAlchemy expires all attributes
                    # on commit, and accessing them in async context without refresh
                    # raises MissingGreenlet error.
                    await db.refresh(new_msg)
                    msg_id = str(new_msg.id)
                    msg_time = new_msg.created_at.isoformat()

                # Broadcast to all participants
                await manager.send_to_all(ticket_id, {
                    "type": "message",
                    "id": msg_id,
                    "content": content,
                    "sender": sender_type,
                    "sender_name": display_name,
                    "timestamp": msg_time,
                })

            elif msg_type == "typing":
                await manager.broadcast(ticket_id, {
                    "type": "typing",
                    "sender": sender_type,
                    "sender_name": display_name,
                }, exclude=websocket)

            elif msg_type == "read":
                await manager.broadcast(ticket_id, {
                    "type": "read",
                    "sender": sender_type,
                }, exclude=websocket)

    except WebSocketDisconnect:
        manager.disconnect(ticket_id, websocket)
        if is_agent:
            await manager.broadcast(ticket_id, {
                "type": "agent_left",
                "timestamp": datetime.now(timezone.utc).isoformat(),
            })
        logger.info("ws_disconnected", ticket_id=ticket_id, sender=sender_type)
    except Exception as e:
        logger.error("ws_error", ticket_id=ticket_id, error=str(e))
        manager.disconnect(ticket_id, websocket)
