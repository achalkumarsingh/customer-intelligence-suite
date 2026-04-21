"""
Call Quality Audit Engine.
Evaluates phone support calls against quality criteria with transcript references.
"""

from typing import Optional, Dict, Any
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.models.call import Call, CallStatus
from app.models.audit import CallAuditScore
from app.models.user import User
from app.models.sentiment import CallSentimentAnalysis, SentimentLabel
from app.services.ai.llm_client import chat_completion_json
from app.services.ai.prompts import CALL_AUDIT_SYSTEM, SENTIMENT_ANALYSIS_SYSTEM
from app.core.logging import get_logger

logger = get_logger(__name__)

SENTIMENT_MAP = {
    "very_negative": SentimentLabel.VERY_NEGATIVE,
    "negative": SentimentLabel.NEGATIVE,
    "neutral": SentimentLabel.NEUTRAL,
    "positive": SentimentLabel.POSITIVE,
    "very_positive": SentimentLabel.VERY_POSITIVE,
}


class CallAuditor:
    """Evaluates call quality with explainable scoring tied to transcript segments."""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def audit_call(self, call_id: UUID) -> CallAuditScore:
        """Run full quality audit on a transcribed call."""
        call = await self.db.get(Call, call_id)
        if not call:
            raise ValueError(f"Call {call_id} not found")

        if not call.transcript_raw:
            raise ValueError(f"Call {call_id} has no transcript. Transcribe first.")

        agent = await self.db.get(User, call.agent_id) if call.agent_id else None
        agent_tier = agent.agent_tier.value if agent and agent.agent_tier else "support"

        # Format transcript with timestamps
        transcript = self._format_transcript(call)

        # LLM quality scoring
        system_prompt = CALL_AUDIT_SYSTEM.format(agent_tier=agent_tier)
        try:
            scores = await chat_completion_json(
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": f"Call Reference: {call.call_reference}\nDuration: {call.duration_seconds}s\n\n{transcript}"},
                ],
                temperature=0.1,
                max_tokens=2500,
            )
        except Exception as e:
            logger.warning("audit_ai_fallback", error=str(e))
            scores = {
                "overall_score": 0,
                "greeting_verification_score": 0,
                "knowledge_accuracy_score": 0,
                "diagnosis_effectiveness_score": 0,
                "listen_talk_ratio": 50,
                "empathy_score": 0,
                "deescalation_score": 0,
                "resolution_clarity_score": 0,
                "closure_score": 0,
                "_fallback": True,
                "score_explanations": {"note": "AI unavailable — pending review"},
            }

        # Compute team average
        team_avg = await self._get_team_average(agent) if agent else None

        # Remove old score if exists
        existing = await self.db.execute(
            select(CallAuditScore).where(CallAuditScore.call_id == call_id)
        )
        old = existing.scalar_one_or_none()
        if old:
            await self.db.delete(old)
            await self.db.flush()  # ensure DELETE is sent before INSERT

        # Helper to extract score value (handle both int and dict formats)
        def get_score(key: str, default: int = 0) -> int:
            val = scores.get(key, default)
            if isinstance(val, dict):
                return val.get("score", default)
            return int(val) if val is not None else default

        audit_score = CallAuditScore(
            call_id=call_id,
            agent_id=call.agent_id,
            overall_score=get_score("overall_score", 0),
            greeting_verification_score=get_score("greeting_verification_score", 0),
            knowledge_accuracy_score=get_score("knowledge_accuracy_score", 0),
            diagnosis_effectiveness_score=get_score("diagnosis_effectiveness_score", 0),
            listen_talk_ratio=get_score("listen_talk_ratio", 50),
            empathy_score=get_score("empathy_score", 0),
            deescalation_score=get_score("deescalation_score", 0),
            resolution_clarity_score=get_score("resolution_clarity_score", 0),
            closure_score=get_score("closure_score", 0),
            score_explanations=scores,
            team_avg_score=team_avg,
        )

        self.db.add(audit_score)

        # Pipeline continues with sentiment + summary; mark analyzing
        call.status = CallStatus.ANALYZING
        await self.db.flush()

        logger.info("call_audited", call_id=str(call_id), score=scores.get("overall_score"))
        return audit_score

    async def analyze_call_sentiment(self, call_id: UUID) -> CallSentimentAnalysis:
        """Analyze sentiment throughout a call."""
        call = await self.db.get(Call, call_id)
        if not call or not call.transcript_raw:
            raise ValueError(f"Call {call_id} not found or not transcribed")

        transcript = self._format_transcript(call)

        try:
            result = await chat_completion_json(
                messages=[
                    {"role": "system", "content": SENTIMENT_ANALYSIS_SYSTEM},
                    {"role": "user", "content": transcript},
                ],
                temperature=0.1,
            )
        except Exception as e:
            logger.warning("sentiment_ai_fallback", error=str(e))
            result = {
                "overall_sentiment": "neutral",
                "overall_score": 0.0,
                "escalation_likelihood": 0.0,
                "agent_empathy_score": None,
                "message_sentiments": [],
                "frustration_triggers": [],
                "empathy_evidence": [],
                "_fallback": True,
            }

        overall_label = SENTIMENT_MAP.get(
            result.get("overall_sentiment", "neutral"), SentimentLabel.NEUTRAL
        )

        # Remove old analysis
        existing = await self.db.execute(
            select(CallSentimentAnalysis).where(CallSentimentAnalysis.call_id == call_id)
        )
        old = existing.scalar_one_or_none()
        if old:
            await self.db.delete(old)
            await self.db.flush()  # ensure DELETE is sent before INSERT

        analysis = CallSentimentAnalysis(
            call_id=call_id,
            overall_sentiment=overall_label,
            overall_score=result.get("overall_score", 0.0),
            sentiment_timeline=result.get("message_sentiments", []),
            frustration_peaks=result.get("frustration_triggers", []),
            deescalation_moments=result.get("empathy_evidence", []),
            escalation_likelihood=result.get("escalation_likelihood", 0.0),
            agent_empathy_score=result.get("agent_empathy_score"),
        )

        self.db.add(analysis)

        # Update call with risk signals
        call.escalation_risk = result.get("escalation_likelihood", 0.0)
        await self.db.flush()

        return analysis

    def _format_transcript(self, call: Call) -> str:
        """Format transcript segments into readable text."""
        if call.transcript_segments:
            lines = []
            for seg in call.transcript_segments:
                speaker = seg.get("speaker", "unknown").capitalize()
                start = seg.get("start", 0)
                minutes = int(start // 60)
                seconds = int(start % 60)
                lines.append(f"[{minutes:02d}:{seconds:02d}] {speaker}: {seg.get('text', '')}")
            return "\n".join(lines)
        return call.transcript_raw or ""

    async def _get_team_average(self, agent: User) -> Optional[float]:
        if not agent or not agent.team_id:
            return None
        result = await self.db.execute(
            select(func.avg(CallAuditScore.overall_score))
            .join(User, CallAuditScore.agent_id == User.id)
            .where(User.team_id == agent.team_id)
        )
        return result.scalar()

    async def generate_call_summary(self, call_id: UUID) -> str:
        """Generate AI summary of a call."""
        call = await self.db.get(Call, call_id)
        if not call or not call.transcript_raw:
            raise ValueError(f"Call {call_id} not found or not transcribed")

        from app.services.ai.llm_client import chat_completion

        try:
            summary = await chat_completion(
                messages=[
                    {"role": "system", "content": "Summarize this support call in 3-5 sentences. Focus on: the issue, how it was handled, and the resolution."},
                    {"role": "user", "content": call.transcript_raw[:4000]},
                ],
                temperature=0.3,
                max_tokens=300,
            )
        except Exception as e:
            logger.warning("summary_ai_fallback", error=str(e))
            mins = (call.duration_seconds or 0) // 60
            summary = (
                f"Summary unavailable (AI offline). "
                f"Duration: {mins}min. Manual review recommended."
            )

        call.summary = summary
        call.status = CallStatus.ANALYZED
        await self.db.flush()
        return summary
