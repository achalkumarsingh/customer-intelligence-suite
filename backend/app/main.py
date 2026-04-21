"""
FastAPI application entry point.
Configures middleware, routers, and lifecycle events.
"""

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.staticfiles import StaticFiles

from app.core.config import settings
from app.core.database import init_db, close_db
from app.core.logging import setup_logging
from app.api.v1.router import api_router

WIDGET_DIR = Path(__file__).parent.parent / "widget"


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup and shutdown lifecycle."""
    setup_logging()

    # Create tables in dev mode
    if settings.DEBUG:
        await init_db()

    # Optional: Sentry initialization
    if settings.SENTRY_DSN:
        import sentry_sdk
        sentry_sdk.init(dsn=settings.SENTRY_DSN, traces_sample_rate=0.1)

    yield

    await close_db()


def create_app() -> FastAPI:
    app = FastAPI(
        title="Support Intelligence Platform",
        description="AI-Powered Customer Support Intelligence & Agent Copilot",
        version="1.0.0",
        docs_url="/docs",
        redoc_url="/redoc",
        lifespan=lifespan,
    )

    # CORS
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # API routers
    app.include_router(api_router, prefix=settings.API_V1_PREFIX)

    # Serve embeddable widget JS (Phase 2)
    # Accessible at: GET /widget/v1.js
    if WIDGET_DIR.exists():
        app.mount("/widget", StaticFiles(directory=str(WIDGET_DIR)), name="widget")

    # Health check
    @app.get("/health")
    async def health():
        return {"status": "healthy", "app": settings.APP_NAME, "env": settings.APP_ENV}

    return app


app = create_app()
