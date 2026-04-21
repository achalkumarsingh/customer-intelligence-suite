"""
Tests for Coaching models.
"""

import pytest
from app.models.coaching import CoachingNote, AgentPerformanceSummary, CoachingCategory


class TestCoachingNoteModel:
    @pytest.mark.asyncio
    async def test_create_coaching_note(self, db_session, agent_user, sample_ticket):
        note = CoachingNote(
            agent_id=agent_user.id,
            ticket_id=sample_ticket.id,
            category=CoachingCategory.EMPATHY,
            title="Improve Empathy in Responses",
            coaching_text="Consider using more empathetic language when customers express frustration.",
            strengths=["Quick response time", "Accurate information"],
            improvements=["Could show more understanding", "Add follow-up offers"],
            suggested_actions=["Review empathy training module", "Shadow senior agent"],
            priority_score=0.7,
        )
        db_session.add(note)
        await db_session.flush()

        assert note.id is not None
        assert note.category == CoachingCategory.EMPATHY
        assert note.priority_score == 0.7
        assert len(note.strengths) == 2

    @pytest.mark.asyncio
    async def test_coaching_categories(self):
        assert CoachingCategory.EMPATHY.value == "empathy"
        assert CoachingCategory.DEESCALATION.value == "deescalation"
        assert CoachingCategory.COMPLIANCE.value == "compliance"


class TestAgentPerformanceSummary:
    @pytest.mark.asyncio
    async def test_create_summary(self, db_session, agent_user):
        summary = AgentPerformanceSummary(
            agent_id=agent_user.id,
            period="2024-W01",
            avg_ticket_score=78.5,
            avg_call_score=82.0,
            avg_empathy_score=85.0,
            avg_compliance_score=90.0,
            total_tickets=45,
            total_calls=12,
            total_escalations=3,
            first_contact_resolution_rate=0.72,
            avg_handle_time_seconds=480,
            score_trend="improving",
            compliance_flags_count=1,
            top_strengths=["Empathy", "Resolution speed"],
            top_weaknesses=["Compliance disclosures"],
        )
        db_session.add(summary)
        await db_session.flush()

        assert summary.id is not None
        assert summary.period == "2024-W01"
        assert summary.score_trend == "improving"
        assert summary.total_tickets == 45
