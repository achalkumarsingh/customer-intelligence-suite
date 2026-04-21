"""
Tests for Audit score models.
"""

import pytest
from app.models.audit import TicketAuditScore, CallAuditScore


class TestTicketAuditScoreModel:
    @pytest.mark.asyncio
    async def test_create_audit_score(self, db_session, sample_ticket, agent_user):
        score = TicketAuditScore(
            ticket_id=sample_ticket.id,
            agent_id=agent_user.id,
            overall_score=78.5,
            greeting_score=85,
            compliance_score=70,
            accuracy_score=80,
            response_time_score=65,
            empathy_score=90,
            clarity_score=75,
            resolution_score=82,
            closure_score=70,
            score_explanations={
                "greeting_score": {"score": 85, "reason": "Good greeting", "evidence": "Hello!"},
                "empathy_score": {"score": 90, "reason": "Showed understanding", "evidence": "I understand..."},
            },
            team_avg_score=72.3,
        )
        db_session.add(score)
        await db_session.flush()

        assert score.id is not None
        assert score.overall_score == 78.5
        assert score.empathy_score == 90
        assert score.score_explanations["empathy_score"]["score"] == 90

    @pytest.mark.asyncio
    async def test_score_range(self, db_session, sample_ticket, agent_user):
        """Verify scores can be 0 to 100."""
        score = TicketAuditScore(
            ticket_id=sample_ticket.id,
            agent_id=agent_user.id,
            overall_score=0,
            greeting_score=0,
            compliance_score=100,
            accuracy_score=50,
            response_time_score=25,
            empathy_score=75,
            clarity_score=100,
            resolution_score=0,
            closure_score=50,
            score_explanations={},
        )
        db_session.add(score)
        await db_session.flush()

        assert score.compliance_score == 100
        assert score.overall_score == 0


class TestCallAuditScoreModel:
    @pytest.mark.asyncio
    async def test_create_call_audit(self, db_session, sample_call, agent_user):
        score = CallAuditScore(
            call_id=sample_call.id,
            agent_id=agent_user.id,
            overall_score=82.0,
            greeting_verification_score=90,
            knowledge_accuracy_score=85,
            diagnosis_effectiveness_score=75,
            listen_talk_ratio=60,
            empathy_score=88,
            deescalation_score=70,
            resolution_clarity_score=80,
            closure_score=85,
            score_explanations={
                "listen_talk_ratio": {"score": 60, "reason": "Good balance", "transcript_ref": "00:02:15"},
            },
        )
        db_session.add(score)
        await db_session.flush()

        assert score.overall_score == 82.0
        assert score.listen_talk_ratio == 60
