"""
WebSocket Connection Manager (Phase 3).
Manages active WS connections per ticket.
Supports: customer widget ↔ agent dashboard real-time chat.
"""

from typing import Dict, List
from fastapi import WebSocket
from app.core.logging import get_logger

logger = get_logger(__name__)


class ConnectionManager:
    """Manages active WebSocket connections keyed by ticket_id."""

    def __init__(self):
        # ticket_id (str) → list of active WebSocket connections
        self._connections: Dict[str, List[WebSocket]] = {}

    async def connect(self, ticket_id: str, websocket: WebSocket):
        await websocket.accept()
        if ticket_id not in self._connections:
            self._connections[ticket_id] = []
        self._connections[ticket_id].append(websocket)
        logger.info("ws_connected", ticket_id=ticket_id, total=len(self._connections[ticket_id]))

    def disconnect(self, ticket_id: str, websocket: WebSocket):
        if ticket_id in self._connections:
            self._connections[ticket_id] = [
                ws for ws in self._connections[ticket_id] if ws != websocket
            ]
            if not self._connections[ticket_id]:
                del self._connections[ticket_id]
        logger.info("ws_disconnected", ticket_id=ticket_id)

    async def broadcast(self, ticket_id: str, message: dict, exclude: WebSocket = None):
        """Send message to all connections for this ticket except sender."""
        connections = self._connections.get(ticket_id, [])
        dead = []
        for ws in connections:
            if ws == exclude:
                continue
            try:
                await ws.send_json(message)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(ticket_id, ws)

    async def send_to_all(self, ticket_id: str, message: dict):
        """Send message to ALL connections for this ticket (including sender)."""
        await self.broadcast(ticket_id, message, exclude=None)

    def active_count(self, ticket_id: str) -> int:
        return len(self._connections.get(ticket_id, []))

    def is_agent_connected(self, ticket_id: str) -> bool:
        """Check if any agent is watching this ticket."""
        return self.active_count(ticket_id) > 0


# Singleton instance shared across the app
manager = ConnectionManager()
