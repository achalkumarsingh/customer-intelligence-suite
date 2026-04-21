"""
Database engine, session factory, and base model.
Uses async SQLAlchemy for all DB operations.
"""

from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase
from sqlalchemy import MetaData

from app.core.config import settings

# Naming convention for constraints (keeps migrations clean)
convention = {
    "ix": "ix_%(column_0_label)s",
    "uq": "uq_%(table_name)s_%(column_0_name)s",
    "ck": "ck_%(table_name)s_%(constraint_name)s",
    "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
    "pk": "pk_%(table_name)s",
}

# All custom PostgreSQL enum type names used in the schema
CUSTOM_ENUM_TYPES = [
    "ticketchannel", "ticketstatus", "ticketpriority", "customerintent",
    "calltype", "callstatus", "sentimentlabel", "userrole", "agenttier",
    "coachingcategory", "complianceflagtype", "complianceseverity",
    "risklevel", "alertstatus", "slarisklevel",
    "reporttype", "gaptype", "gapstatus", "gappriority", "aiprovider",
]


async def _register_enum_types(conn):
    """Register custom PostgreSQL enum types with asyncpg so it can encode/decode them as plain strings."""
    for type_name in CUSTOM_ENUM_TYPES:
        try:
            await conn.set_type_codec(
                type_name,
                encoder=str,
                decoder=str,
                schema="public",
                format="text",
            )
        except Exception:
            pass  # Type may not exist yet (first run before migration)


# Async engine with connection pooling
engine = create_async_engine(
    settings.DATABASE_URL,
    echo=settings.DEBUG,
    pool_size=20,
    max_overflow=10,
    pool_pre_ping=True,  # Verify connections before use
    pool_recycle=3600,    # Recycle connections after 1 hour
)

# Session factory — each request gets its own session
async_session_factory = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


class Base(DeclarativeBase):
    """Base class for all ORM models."""
    metadata = MetaData(naming_convention=convention)


async def get_db() -> AsyncSession:
    """FastAPI dependency — yields a DB session per request."""
    async with async_session_factory() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()


async def init_db():
    """Create all tables (used in dev/testing only)."""
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)


async def close_db():
    """Graceful shutdown of engine."""
    await engine.dispose()
