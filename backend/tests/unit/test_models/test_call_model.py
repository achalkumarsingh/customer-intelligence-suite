"""
Tests for Call model.
"""

import pytest
from app.models.call import Call, CallType, CallStatus


class TestCallModel:
    @pytest.mark.asyncio
    async def test_create_call(self, db_session, customer, agent_user):
        call = Call(
            call_reference="CALL-TEST-9999",
            call_type=CallType.SUPPORT,
            status=CallStatus.PENDING_TRANSCRIPTION,
            customer_id=customer.id,
            agent_id=agent_user.id,
            duration_seconds=120,
        )
        db_session.add(call)
        await db_session.flush()

        assert call.id is not None
        assert call.call_reference == "CALL-TEST-9999"
        assert call.status == CallStatus.PENDING_TRANSCRIPTION
        assert call.is_repeat_caller is False

    @pytest.mark.asyncio
    async def test_call_with_transcript(self, db_session, sample_call):
        assert sample_call.transcript_raw is not None
        assert len(sample_call.transcript_segments) == 5
        assert sample_call.status == CallStatus.TRANSCRIBED

    @pytest.mark.asyncio
    async def test_call_types(self):
        assert CallType.SUPPORT.value == "support"
        assert CallType.TECHNICAL.value == "technical"
        assert CallType.COMPLAINTS.value == "complaints"
        assert CallType.RETENTION.value == "retention"

    @pytest.mark.asyncio
    async def test_call_statuses(self):
        assert CallStatus.PENDING_TRANSCRIPTION.value == "pending_transcription"
        assert CallStatus.ANALYZED.value == "analyzed"
        assert CallStatus.FAILED.value == "failed"
