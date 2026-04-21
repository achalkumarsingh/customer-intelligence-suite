"""
Voice Intelligence — speech-to-text using Groq Whisper (free) or OpenAI Whisper.
Groq provides a free Whisper API at console.groq.com — set GROQ_API_KEY in .env.
Falls back to OpenAI Whisper API if no Groq key is configured.
"""

import os
from typing import Optional, Dict, Any, List
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.call import Call, CallStatus
from app.core.config import settings
from app.core.logging import get_logger

logger = get_logger(__name__)


class TranscriptionService:
    """Handles call transcription using Groq Whisper (free) or OpenAI Whisper."""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def transcribe_call(self, call_id: UUID, audio_path: str) -> Dict[str, Any]:
        """Transcribe an audio file and update the call record."""
        call = await self.db.get(Call, call_id)
        if not call:
            raise ValueError(f"Call {call_id} not found")

        # Update status
        call.status = CallStatus.TRANSCRIBING
        await self.db.flush()

        try:
            transcript_data = await self._run_whisper(audio_path)

            call.transcript_raw = transcript_data["text"]
            call.transcript_segments = transcript_data.get("segments", [])
            call.duration_seconds = int(transcript_data.get("duration", 0))
            call.status = CallStatus.TRANSCRIBED

            await self.db.flush()

            logger.info(
                "call_transcribed",
                call_id=str(call_id),
                provider=transcript_data.get("provider", "unknown"),
                duration=call.duration_seconds,
                segments=len(call.transcript_segments or []),
            )

            return {
                "call_id": str(call_id),
                "transcript": call.transcript_raw,
                "segments": call.transcript_segments,
                "duration_seconds": call.duration_seconds,
            }

        except Exception as e:
            call.status = CallStatus.FAILED
            await self.db.flush()
            logger.error("transcription_failed", call_id=str(call_id), error=str(e))
            raise

    async def _run_whisper(self, audio_path: str) -> Dict[str, Any]:
        """
        Run Whisper transcription.
        Uses Groq (free) if GROQ_API_KEY is set, otherwise falls back to OpenAI.
        """
        if settings.GROQ_API_KEY:
            return await self._run_groq_whisper(audio_path)
        else:
            return await self._run_openai_whisper(audio_path)

    async def _run_groq_whisper(self, audio_path: str) -> Dict[str, Any]:
        """Transcribe using Groq's free Whisper API (whisper-large-v3-turbo)."""
        from openai import AsyncOpenAI

        # Groq is OpenAI-API-compatible — just swap the base_url
        client = AsyncOpenAI(
            api_key=settings.GROQ_API_KEY,
            base_url="https://api.groq.com/openai/v1",
        )

        logger.info("transcribing_with_groq", audio_path=audio_path)

        with open(audio_path, "rb") as audio_file:
            response = await client.audio.transcriptions.create(
                model="whisper-large-v3-turbo",
                file=audio_file,
                response_format="verbose_json",
                timestamp_granularities=["segment"],
            )

        result = {
            "text": response.text,
            "duration": getattr(response, "duration", 0),
            "segments": [],
            "provider": "groq",
        }

        if hasattr(response, "segments") and response.segments:
            for seg in response.segments:
                result["segments"].append({
                    "start": seg.start,
                    "end": seg.end,
                    "text": seg.text,
                    "speaker": "unknown",
                })

        return result

    async def _run_openai_whisper(self, audio_path: str) -> Dict[str, Any]:
        """Transcribe using OpenAI Whisper API (fallback)."""
        from openai import AsyncOpenAI

        client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)

        logger.info("transcribing_with_openai", audio_path=audio_path)

        with open(audio_path, "rb") as audio_file:
            response = await client.audio.transcriptions.create(
                model="whisper-1",
                file=audio_file,
                response_format="verbose_json",
                timestamp_granularities=["segment"],
            )

        result = {
            "text": response.text,
            "duration": getattr(response, "duration", 0),
            "segments": [],
            "provider": "openai",
        }

        if hasattr(response, "segments") and response.segments:
            for seg in response.segments:
                result["segments"].append({
                    "start": seg.start,
                    "end": seg.end,
                    "text": seg.text,
                    "speaker": "unknown",
                })

        return result

    async def apply_speaker_labels(
        self, call_id: UUID, segments: List[Dict]
    ) -> List[Dict]:
        """Apply heuristic speaker labels to transcript segments.
        In production, use a dedicated diarization model.
        Here we alternate based on pauses and patterns."""
        labeled = []
        current_speaker = "agent"  # Assume agent speaks first

        for i, seg in enumerate(segments):
            text = seg.get("text", "").strip().lower()

            if i > 0:
                gap = seg["start"] - segments[i - 1]["end"]
                if gap > 1.5:  # >1.5s gap suggests speaker change
                    current_speaker = "customer" if current_speaker == "agent" else "agent"

            if i == 0 and any(w in text for w in ["thank you for calling", "how can i help", "welcome"]):
                current_speaker = "agent"

            labeled.append({**seg, "speaker": current_speaker})

        call = await self.db.get(Call, call_id)
        if call:
            call.transcript_segments = labeled
            await self.db.flush()

        return labeled
