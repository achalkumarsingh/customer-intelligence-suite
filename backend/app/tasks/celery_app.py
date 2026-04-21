"""
Celery application for background task processing.
Used for async audit jobs, bulk analysis, and report generation.
"""

from celery import Celery
from app.core.config import settings

celery_app = Celery(
    "support_intelligence",
    broker=settings.CELERY_BROKER_URL,
    backend=settings.CELERY_RESULT_BACKEND,
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_track_started=True,
    task_time_limit=600,  # 10 min max per task
    worker_prefetch_multiplier=1,
    task_acks_late=True,
)

# Register task modules
import app.tasks.audit_tasks  # noqa: E402, F401
