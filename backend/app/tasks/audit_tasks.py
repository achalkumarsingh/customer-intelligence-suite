"""
Celery tasks for background audit processing.
These run asynchronously when triggered by the API.
"""

import asyncio
from uuid import UUID

from app.tasks.celery_app import celery_app
from app.core.database import async_session_factory
from app.core.logging import get_logger

logger = get_logger(__name__)


def run_async(coro):
    """Helper to run async code in sync Celery task."""
    loop = asyncio.new_event_loop()
    try:
        return loop.run_until_complete(coro)
    finally:
        loop.close()


@celery_app.task(name="audit.ticket", bind=True, max_retries=3)
def audit_ticket_task(self, ticket_id: str):
    """Background task: audit a single ticket."""
    async def _run():
        async with async_session_factory() as db:
            from app.services.audit.ticket_auditor import TicketAuditor
            auditor = TicketAuditor(db)
            score = await auditor.audit_ticket(UUID(ticket_id))
            await db.commit()
            return score.overall_score

    try:
        return run_async(_run())
    except Exception as exc:
        logger.error("audit_ticket_failed", ticket_id=ticket_id, error=str(exc))
        raise self.retry(exc=exc, countdown=30)


@celery_app.task(name="audit.ticket.bulk", bind=True)
def bulk_audit_tickets_task(self, ticket_ids: list):
    """Background task: audit multiple tickets."""
    async def _run():
        async with async_session_factory() as db:
            from app.services.audit.ticket_auditor import TicketAuditor
            auditor = TicketAuditor(db)
            results = await auditor.bulk_audit([UUID(tid) for tid in ticket_ids])
            await db.commit()
            return [{"ticket_id": str(r.ticket_id), "score": r.overall_score} for r in results]

    return run_async(_run())


@celery_app.task(name="audit.call", bind=True, max_retries=3)
def audit_call_task(self, call_id: str):
    """Background task: audit a call."""
    async def _run():
        async with async_session_factory() as db:
            from app.services.voice.call_auditor import CallAuditor
            auditor = CallAuditor(db)
            score = await auditor.audit_call(UUID(call_id))
            await db.commit()
            return score.overall_score

    try:
        return run_async(_run())
    except Exception as exc:
        logger.error("audit_call_failed", call_id=call_id, error=str(exc))
        raise self.retry(exc=exc, countdown=30)


@celery_app.task(name="calls.auto_process", bind=True, max_retries=3)
def auto_process_call(self, call_id: str):
    """
    transcribe → audit → sentiment → summary.
    One step failing does not block later steps (except transcribe retry).
    """

    async def _process():
        from uuid import UUID

        from app.core.database import async_session_factory
        from app.models.call import Call
        from app.services.voice.call_auditor import CallAuditor
        from app.services.voice.transcription import TranscriptionService

        async with async_session_factory() as db:
            call_uuid = UUID(call_id)
            call = await db.get(Call, call_uuid)
            if not call or not call.audio_file_path:
                logger.error(
                    "auto_process_skipped",
                    call_id=call_id,
                    reason="no call or no audio",
                )
                return

            if not call.transcript_raw:
                try:
                    await TranscriptionService(db).transcribe_call(
                        call_uuid, call.audio_file_path
                    )
                    await db.commit()
                    logger.info("auto_transcribed", call_id=call_id)
                except Exception as e:
                    await db.rollback()
                    logger.error(
                        "auto_transcribe_failed", call_id=call_id, error=str(e)
                    )
                    raise

            try:
                await CallAuditor(db).audit_call(call_uuid)
                await db.commit()
                logger.info("auto_audited", call_id=call_id)
            except Exception as e:
                await db.rollback()
                logger.warning("auto_audit_failed", call_id=call_id, error=str(e))

            try:
                await CallAuditor(db).analyze_call_sentiment(call_uuid)
                await db.commit()
                logger.info("auto_sentiment", call_id=call_id)
            except Exception as e:
                await db.rollback()
                logger.warning("auto_sentiment_failed", call_id=call_id, error=str(e))

            try:
                await CallAuditor(db).generate_call_summary(call_uuid)
                await db.commit()
                logger.info("auto_summary", call_id=call_id)
            except Exception as e:
                await db.rollback()
                logger.warning("auto_summary_failed", call_id=call_id, error=str(e))

            logger.info("auto_process_complete", call_id=call_id)

    try:
        run_async(_process())
    except Exception as e:
        raise self.retry(exc=e, countdown=30)


@celery_app.task(name="coaching.generate", bind=True)
def generate_coaching_task(self, agent_id: str, ticket_id: str = None, call_id: str = None):
    """Background task: generate coaching for an agent."""
    async def _run():
        async with async_session_factory() as db:
            from app.services.coaching.coaching_engine import CoachingEngine
            engine = CoachingEngine(db)
            note = await engine.generate_coaching(
                UUID(agent_id),
                UUID(ticket_id) if ticket_id else None,
                UUID(call_id) if call_id else None,
            )
            await db.commit()
            return str(note.id)

    return run_async(_run())
