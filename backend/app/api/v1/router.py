"""
Central API v1 router — aggregates all endpoint routers.
"""

from fastapi import APIRouter

from app.api.v1.endpoints import (
    auth, users, tickets, calls, copilot, coaching, dashboard, search, compliance, customers,
    sla, alerts, reports, knowledge, webhooks, ws
)
from app.api.v1.endpoints.admin import settings, integrations

api_router = APIRouter()

# Core routers
api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(customers.router)
api_router.include_router(tickets.router)
api_router.include_router(calls.router)
api_router.include_router(copilot.router)
api_router.include_router(coaching.router)
api_router.include_router(dashboard.router)
api_router.include_router(search.router)
api_router.include_router(compliance.router)

# Feature routers
api_router.include_router(sla.router)
api_router.include_router(alerts.router)
api_router.include_router(reports.router)
api_router.include_router(knowledge.router)

# Integration routers (Phase 1-3)
api_router.include_router(webhooks.router)   # Phase 1: Webhook ingest + widget config
api_router.include_router(ws.router)         # Phase 3: WebSocket chat

# Admin routers
api_router.include_router(settings.router)
api_router.include_router(integrations.router)  # Phase 1: Integration CRUD
