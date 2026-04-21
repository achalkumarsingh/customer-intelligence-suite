"""
Tests for User and Team models.
"""

import pytest
from app.models.user import User, Team, UserRole, AgentTier
from app.core.security import hash_password


class TestUserModel:
    @pytest.mark.asyncio
    async def test_create_user(self, db_session):
        user = User(
            email="newuser@test.com",
            hashed_password=hash_password("test123"),
            full_name="New User",
            role=UserRole.AGENT,
            agent_tier=AgentTier.L1,
        )
        db_session.add(user)
        await db_session.flush()

        assert user.id is not None
        assert user.email == "newuser@test.com"
        assert user.role == UserRole.AGENT
        assert user.agent_tier == AgentTier.L1
        assert user.is_active is True

    @pytest.mark.asyncio
    async def test_user_roles(self):
        assert UserRole.ADMIN.value == "admin"
        assert UserRole.SUPERVISOR.value == "supervisor"
        assert UserRole.AGENT.value == "agent"
        assert UserRole.VIEWER.value == "viewer"

    @pytest.mark.asyncio
    async def test_agent_tiers(self):
        assert AgentTier.L1.value == "l1_support"
        assert AgentTier.L2.value == "l2_support"
        assert AgentTier.COMPLAINTS.value == "complaints"
        assert AgentTier.TECHNICAL.value == "technical"
        assert AgentTier.RETENTION.value == "retention"


class TestTeamModel:
    @pytest.mark.asyncio
    async def test_create_team(self, db_session):
        team = Team(name="Support Alpha", description="Alpha team")
        db_session.add(team)
        await db_session.flush()

        assert team.id is not None
        assert team.name == "Support Alpha"

    @pytest.mark.asyncio
    async def test_team_with_members(self, db_session, team, agent_user):
        assert agent_user.team_id == team.id
