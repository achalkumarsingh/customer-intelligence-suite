"""
Shared test fixtures — database, client, auth tokens.
Uses SQLite for testing (no PostgreSQL needed).
"""

import asyncio
import uuid
from datetime import datetime, timezone
from typing import AsyncGenerator

import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from app.core.database import Base, get_db
from app.core.security import hash_password, create_access_token
from app.models.user import User, Team, UserRole, AgentTier
from app.models.customer import Customer
from app.models.ticket import Ticket, TicketMessage, TicketChannel, TicketStatus, TicketPriority
from app.models.call import Call, CallType, CallStatus
from app.models.knowledge_base import KnowledgeBaseArticle
from app.main import app

# Use SQLite for tests (async with aiosqlite)
TEST_DATABASE_URL = "sqlite+aiosqlite:///./test.db"

engine = create_async_engine(TEST_DATABASE_URL, echo=False)
TestSessionFactory = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


@pytest_asyncio.fixture(scope="function")
async def db_session() -> AsyncGenerator[AsyncSession, None]:
    """Create a fresh database session for each test."""
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with TestSessionFactory() as session:
        yield session

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)


@pytest_asyncio.fixture(scope="function")
async def client(db_session: AsyncSession) -> AsyncGenerator[AsyncClient, None]:
    """HTTP test client with database override."""
    async def override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = override_get_db

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test",
    ) as ac:
        yield ac

    app.dependency_overrides.clear()


# ---- Factory Fixtures ----

@pytest_asyncio.fixture
async def team(db_session: AsyncSession) -> Team:
    """Create a sample team."""
    team = Team(name="Test Team", description="For testing")
    db_session.add(team)
    await db_session.flush()
    return team


@pytest_asyncio.fixture
async def admin_user(db_session: AsyncSession) -> User:
    """Create an admin user."""
    user = User(
        email="admin@test.com",
        hashed_password=hash_password("password123"),
        full_name="Test Admin",
        role=UserRole.ADMIN,
    )
    db_session.add(user)
    await db_session.flush()
    return user


@pytest_asyncio.fixture
async def supervisor_user(db_session: AsyncSession, team: Team) -> User:
    """Create a supervisor user."""
    user = User(
        email="supervisor@test.com",
        hashed_password=hash_password("password123"),
        full_name="Test Supervisor",
        role=UserRole.SUPERVISOR,
        team_id=team.id,
    )
    db_session.add(user)
    await db_session.flush()
    return user


@pytest_asyncio.fixture
async def agent_user(db_session: AsyncSession, team: Team) -> User:
    """Create an agent user."""
    user = User(
        email="agent@test.com",
        hashed_password=hash_password("password123"),
        full_name="Test Agent",
        role=UserRole.AGENT,
        agent_tier=AgentTier.L1,
        team_id=team.id,
    )
    db_session.add(user)
    await db_session.flush()
    return user


@pytest_asyncio.fixture
async def viewer_user(db_session: AsyncSession) -> User:
    """Create a viewer user."""
    user = User(
        email="viewer@test.com",
        hashed_password=hash_password("password123"),
        full_name="Test Viewer",
        role=UserRole.VIEWER,
    )
    db_session.add(user)
    await db_session.flush()
    return user


@pytest_asyncio.fixture
async def customer(db_session: AsyncSession) -> Customer:
    """Create a sample customer."""
    customer = Customer(
        email="customer@test.com",
        full_name="Test Customer",
        phone="+1-555-0100",
        company="Test Corp",
        account_tier="premium",
        is_high_value=True,
        lifetime_value=10000,
    )
    db_session.add(customer)
    await db_session.flush()
    return customer


@pytest_asyncio.fixture
async def sample_ticket(db_session: AsyncSession, customer: Customer, agent_user: User) -> Ticket:
    """Create a sample ticket with messages."""
    ticket = Ticket(
        ticket_number="TKT-TEST-0001",
        subject="Test support ticket",
        description="I need help with my account",
        channel=TicketChannel.EMAIL,
        status=TicketStatus.IN_PROGRESS,
        priority=TicketPriority.MEDIUM,
        customer_id=customer.id,
        agent_id=agent_user.id,
    )
    db_session.add(ticket)
    await db_session.flush()

    # Add messages
    messages = [
        TicketMessage(
            ticket_id=ticket.id,
            sender_type="customer",
            content="Hello, I need help resetting my password. I've tried the forgot password link but it doesn't work. My email is test@example.com.",
        ),
        TicketMessage(
            ticket_id=ticket.id,
            sender_type="agent",
            content="Hi there! I understand the frustration. Let me help you with the password reset. I've sent a new reset link to your registered email. Please check your inbox and spam folder.",
        ),
        TicketMessage(
            ticket_id=ticket.id,
            sender_type="customer",
            content="Thank you, I received the link and was able to reset my password successfully!",
        ),
    ]
    db_session.add_all(messages)
    await db_session.flush()

    return ticket


@pytest_asyncio.fixture
async def sample_call(db_session: AsyncSession, customer: Customer, agent_user: User) -> Call:
    """Create a sample call record."""
    call = Call(
        call_reference="CALL-TEST-0001",
        call_type=CallType.SUPPORT,
        status=CallStatus.TRANSCRIBED,
        customer_id=customer.id,
        agent_id=agent_user.id,
        duration_seconds=300,
        transcript_raw="Agent: Thank you for calling support. How can I help you today?\nCustomer: I'm having trouble with my billing.\nAgent: I understand. Let me pull up your account.\nCustomer: Thank you.\nAgent: I can see the issue. Let me fix that for you right away.",
        transcript_segments=[
            {"speaker": "agent", "start": 0, "end": 5, "text": "Thank you for calling support. How can I help you today?"},
            {"speaker": "customer", "start": 6, "end": 10, "text": "I'm having trouble with my billing."},
            {"speaker": "agent", "start": 11, "end": 15, "text": "I understand. Let me pull up your account."},
            {"speaker": "customer", "start": 16, "end": 18, "text": "Thank you."},
            {"speaker": "agent", "start": 19, "end": 25, "text": "I can see the issue. Let me fix that for you right away."},
        ],
    )
    db_session.add(call)
    await db_session.flush()
    return call


@pytest_asyncio.fixture
async def kb_article(db_session: AsyncSession) -> KnowledgeBaseArticle:
    """Create a sample KB article."""
    article = KnowledgeBaseArticle(
        title="Password Reset Guide",
        content="Steps to reset password: 1) Go to login page 2) Click forgot password 3) Enter email 4) Check inbox 5) Click reset link",
        category="Authentication",
        tags=["password", "reset", "login"],
    )
    db_session.add(article)
    await db_session.flush()
    return article


# ---- Auth Token Helpers ----

def make_auth_header(user: User) -> dict:
    """Create auth header with JWT token for a user."""
    token = create_access_token({"sub": str(user.id), "role": user.role.value})
    return {"Authorization": f"Bearer {token}"}
