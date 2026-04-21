"""
Tests for Sentiment models.
"""

import pytest
from app.models.sentiment import SentimentAnalysis, CallSentimentAnalysis, SentimentLabel


class TestSentimentModel:
    @pytest.mark.asyncio
    async def test_create_sentiment_analysis(self, db_session, sample_ticket):
        analysis = SentimentAnalysis(
            ticket_id=sample_ticket.id,
            overall_sentiment=SentimentLabel.NEGATIVE,
            overall_score=-0.6,
            sentiment_trajectory=[
                {"message_index": 0, "sentiment": "negative", "score": -0.7},
                {"message_index": 1, "sentiment": "neutral", "score": 0.1},
                {"message_index": 2, "sentiment": "positive", "score": 0.5},
            ],
            frustration_detected=0.7,
            frustration_triggers=["I've tried 3 times already"],
            escalation_likelihood=0.6,
            agent_empathy_score=0.8,
            empathy_evidence=["I understand your frustration"],
        )
        db_session.add(analysis)
        await db_session.flush()

        assert analysis.id is not None
        assert analysis.overall_sentiment == SentimentLabel.NEGATIVE
        assert analysis.frustration_detected == 0.7
        assert len(analysis.sentiment_trajectory) == 3

    @pytest.mark.asyncio
    async def test_sentiment_labels(self):
        assert SentimentLabel.VERY_NEGATIVE.value == "very_negative"
        assert SentimentLabel.NEUTRAL.value == "neutral"
        assert SentimentLabel.VERY_POSITIVE.value == "very_positive"


class TestCallSentimentModel:
    @pytest.mark.asyncio
    async def test_create_call_sentiment(self, db_session, sample_call):
        analysis = CallSentimentAnalysis(
            call_id=sample_call.id,
            overall_sentiment=SentimentLabel.NEUTRAL,
            overall_score=0.1,
            sentiment_timeline=[
                {"time_seconds": 10, "sentiment": "neutral", "score": 0.0},
                {"time_seconds": 60, "sentiment": "negative", "score": -0.5},
                {"time_seconds": 120, "sentiment": "positive", "score": 0.6},
            ],
            frustration_peaks=[{"time_seconds": 60, "text": "This is really annoying"}],
            deescalation_moments=[{"time_seconds": 90, "text": "I understand"}],
            escalation_likelihood=0.3,
            agent_empathy_score=0.85,
        )
        db_session.add(analysis)
        await db_session.flush()

        assert analysis.overall_sentiment == SentimentLabel.NEUTRAL
        assert len(analysis.sentiment_timeline) == 3
