"""
Call management — live calling (Twilio) + manual upload + AI pipeline.
"""

from typing import Optional
from uuid import UUID
import os

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    UploadFile,
    File,
    Query,
    Request,
    Response,
)
from fastapi.responses import FileResponse, PlainTextResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.config import settings
from app.models.call import Call, CallStatus, CallType
from app.models.user import User, UserRole
from app.models.customer import Customer
from app.schemas.call import (
    CallCreate,
    CallEnrichedResponse,
    CallEnrichedListResponse,
    TwilioTokenResponse,
    CallCreateFromDial,
    CallAuditSummary,
    CallSentimentSummary,
)
from app.middleware.auth import get_current_user, require_agent
from app.utils.ticket_utils import generate_call_reference
from app.utils.audit_logger import log_action
from app.services.voice.twilio_service import (
    generate_access_token,
    generate_twiml,
    validate_signature,
    download_recording,
)

import aiofiles

router = APIRouter(prefix="/calls", tags=["Calls"])


def _agent_only_denied(user: User, call: Call) -> bool:
    return user.role == UserRole.AGENT and str(call.agent_id) != str(user.id)


def _call_to_enriched(
    call: Call,
    *,
    customer: Optional[Customer],
    agent: Optional[User],
    audit_score_obj=None,
    sentiment_obj=None,
) -> CallEnrichedResponse:
    return CallEnrichedResponse(
        id=call.id,
        call_reference=call.call_reference,
        call_type=call.call_type.value,
        status=call.status.value,
        customer_id=call.customer_id,
        agent_id=call.agent_id,
        customer_name=customer.full_name if customer else None,
        customer_phone=customer.phone if customer else None,
        agent_name=agent.full_name if agent else None,
        duration_seconds=call.duration_seconds,
        call_started_at=call.call_started_at,
        call_ended_at=call.call_ended_at,
        audio_file_path=call.audio_file_path,
        transcript_raw=call.transcript_raw,
        transcript_segments=call.transcript_segments,
        summary=call.summary,
        escalation_risk=call.escalation_risk,
        churn_risk=call.churn_risk,
        is_repeat_caller=bool(call.is_repeat_caller),
        key_moments=call.key_moments,
        twilio_call_sid=call.twilio_call_sid,
        created_at=call.created_at,
        audit_score=CallAuditSummary.model_validate(audit_score_obj)
        if audit_score_obj
        else None,
        sentiment_analysis=CallSentimentSummary.model_validate(sentiment_obj)
        if sentiment_obj
        else None,
    )


async def _enrich(call: Call, db: AsyncSession) -> CallEnrichedResponse:
    customer = await db.get(Customer, call.customer_id) if call.customer_id else None
    agent = await db.get(User, call.agent_id) if call.agent_id else None
    return _call_to_enriched(call, customer=customer, agent=agent)


@router.post("/token", response_model=TwilioTokenResponse)
async def get_twilio_token(current_user: User = Depends(require_agent)):
    identity = f"agent_{current_user.id}"
    return TwilioTokenResponse(**generate_access_token(identity))


@router.post("/twiml", response_class=PlainTextResponse)
async def twiml_handler(request: Request):
    form = dict(await request.form())
    sig = request.headers.get("X-Twilio-Signature", "")
    url = str(request.url)
    if not validate_signature(url, form, sig):
        raise HTTPException(status_code=403, detail="Invalid Twilio signature")
    to = form.get("To", "")
    caller = (form.get("Caller") or "").replace("client:", "")
    return PlainTextResponse(generate_twiml(to, caller), media_type="application/xml")


@router.post("/webhook/status")
async def status_webhook(request: Request, db: AsyncSession = Depends(get_db)):
    form = dict(await request.form())
    sig = request.headers.get("X-Twilio-Signature", "")
    if not validate_signature(str(request.url), form, sig):
        raise HTTPException(status_code=403, detail="Invalid Twilio signature")

    call_sid = form.get("CallSid")
    status_val = form.get("CallStatus", "")
    duration = form.get("CallDuration")

    if call_sid:
        r = await db.execute(select(Call).where(Call.twilio_call_sid == call_sid))
        call = r.scalar_one_or_none()
        if call and status_val == "completed":
            call.status = CallStatus.PENDING_TRANSCRIPTION
            if duration:
                try:
                    call.duration_seconds = int(duration)
                except ValueError:
                    pass
            await db.commit()

    return Response(status_code=204)


@router.post("/webhook/recording")
async def recording_webhook(request: Request, db: AsyncSession = Depends(get_db)):
    form = dict(await request.form())
    sig = request.headers.get("X-Twilio-Signature", "")
    if not validate_signature(str(request.url), form, sig):
        raise HTTPException(status_code=403, detail="Invalid Twilio signature")

    call_sid = form.get("CallSid")
    rec_url = (form.get("RecordingUrl") or "").strip()
    rec_status = form.get("RecordingStatus", "")

    if rec_status != "completed" or not call_sid or not rec_url:
        return Response(status_code=204)

    r = await db.execute(select(Call).where(Call.twilio_call_sid == call_sid))
    call = r.scalar_one_or_none()
    if not call:
        return Response(status_code=204)

    upload_dir = os.path.join(settings.UPLOAD_DIR, "calls")
    file_path = os.path.join(upload_dir, f"{call.id}.wav")
    if rec_url.endswith(".json"):
        rec_url = rec_url[:-5]
    dl_url = (
        rec_url if rec_url.endswith((".wav", ".mp3")) else f"{rec_url}.wav"
    )

    if await download_recording(dl_url, file_path):
        call.audio_file_path = file_path
        await db.commit()
        from app.tasks.audit_tasks import auto_process_call

        auto_process_call.delay(str(call.id))

    return Response(status_code=204)


@router.post("/dial", response_model=CallEnrichedResponse, status_code=201)
async def initiate_live_call(
    payload: CallCreateFromDial,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_agent),
):
    try:
        cid = UUID(payload.customer_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid customer_id")

    try:
        ctype = CallType(payload.call_type)
    except ValueError:
        ctype = CallType.SUPPORT

    call = Call(
        call_reference=generate_call_reference(),
        call_type=ctype,
        customer_id=cid,
        agent_id=current_user.id,
        status=CallStatus.PENDING_TRANSCRIPTION,
    )
    db.add(call)
    await db.flush()
    await log_action(
        db,
        "call.dial_initiated",
        "call",
        str(call.id),
        user_id=current_user.id,
    )
    await db.commit()
    await db.refresh(call)
    return await _enrich(call, db)


@router.patch("/{call_id}/link-sid")
async def link_sid(
    call_id: UUID,
    call_sid: str = Query(..., description="Twilio Call SID"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_agent),
):
    call = await db.get(Call, call_id)
    if not call:
        raise HTTPException(status_code=404, detail="Call not found")
    if _agent_only_denied(current_user, call):
        raise HTTPException(status_code=403, detail="Access denied")
    call.twilio_call_sid = call_sid
    await db.commit()
    return {"status": "linked"}


@router.post("/", response_model=CallEnrichedResponse, status_code=201)
async def create_call(
    payload: CallCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_agent),
):
    aid = payload.agent_id or current_user.id
    call = Call(
        call_reference=generate_call_reference(),
        call_type=payload.call_type,
        customer_id=payload.customer_id,
        agent_id=aid,
        duration_seconds=payload.duration_seconds,
        call_started_at=payload.call_started_at,
        call_ended_at=payload.call_ended_at,
    )
    db.add(call)
    await db.flush()
    await log_action(
        db,
        "call.created",
        "call",
        str(call.id),
        user_id=current_user.id,
    )
    await db.commit()
    await db.refresh(call)
    return await _enrich(call, db)


@router.post("/{call_id}/upload-audio")
async def upload_audio(
    call_id: UUID,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_agent),
):
    call = await db.get(Call, call_id)
    if not call:
        raise HTTPException(status_code=404, detail="Call not found")
    if _agent_only_denied(current_user, call):
        raise HTTPException(status_code=403, detail="Access denied")

    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    allowed = {".mp3", ".wav", ".m4a", ".ogg", ".webm", ".flac"}
    ext = os.path.splitext(file.filename or "audio.wav")[1].lower()
    if ext not in allowed:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported format. Allowed: {', '.join(allowed)}",
        )

    upload_dir = os.path.join(settings.UPLOAD_DIR, "calls")
    os.makedirs(upload_dir, exist_ok=True)
    file_path = os.path.join(upload_dir, f"{call_id}{ext}")

    async with aiofiles.open(file_path, "wb") as f:
        content = await file.read()
        if len(content) > max_bytes:
            raise HTTPException(
                status_code=413,
                detail=f"Max {settings.MAX_UPLOAD_SIZE_MB}MB",
            )
        await f.write(content)

    call.audio_file_path = file_path
    await db.commit()

    from app.tasks.audit_tasks import auto_process_call

    auto_process_call.delay(str(call_id))

    await log_action(
        db,
        "call.audio_uploaded",
        "call",
        str(call_id),
        user_id=current_user.id,
    )

    return {
        "message": "Audio uploaded. Processing started automatically.",
        "call_id": str(call_id),
        "auto_processing": True,
    }


@router.get("/{call_id}/audio")
async def stream_audio(
    call_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    call = await db.get(Call, call_id)
    if not call:
        raise HTTPException(status_code=404, detail="Call not found")
    if _agent_only_denied(current_user, call):
        raise HTTPException(status_code=403, detail="Access denied")
    if not call.audio_file_path or not os.path.exists(call.audio_file_path):
        raise HTTPException(status_code=404, detail="Audio not found")

    ext = os.path.splitext(call.audio_file_path)[1].lower()
    mt = {
        ".mp3": "audio/mpeg",
        ".wav": "audio/wav",
        ".m4a": "audio/mp4",
        ".ogg": "audio/ogg",
        ".webm": "audio/webm",
        ".flac": "audio/flac",
    }
    return FileResponse(
        call.audio_file_path,
        media_type=mt.get(ext, "audio/mpeg"),
        headers={"Accept-Ranges": "bytes"},
    )


@router.post("/{call_id}/transcribe")
async def transcribe(
    call_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_agent),
):
    call = await db.get(Call, call_id)
    if not call:
        raise HTTPException(status_code=404, detail="Call not found")
    if _agent_only_denied(current_user, call):
        raise HTTPException(status_code=403, detail="Access denied")
    if not call.audio_file_path:
        raise HTTPException(status_code=400, detail="No audio uploaded")
    from app.services.voice.transcription import TranscriptionService

    result = await TranscriptionService(db).transcribe_call(call_id, call.audio_file_path)
    await db.commit()
    return result


@router.post("/{call_id}/audit")
async def audit(
    call_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_agent),
):
    call = await db.get(Call, call_id)
    if not call:
        raise HTTPException(status_code=404, detail="Call not found")
    if _agent_only_denied(current_user, call):
        raise HTTPException(status_code=403, detail="Access denied")
    from app.services.voice.call_auditor import CallAuditor

    score = await CallAuditor(db).audit_call(call_id)
    await db.commit()
    return score


@router.post("/{call_id}/analyze-sentiment")
async def sentiment(
    call_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_agent),
):
    call = await db.get(Call, call_id)
    if not call:
        raise HTTPException(status_code=404, detail="Call not found")
    if _agent_only_denied(current_user, call):
        raise HTTPException(status_code=403, detail="Access denied")
    from app.services.voice.call_auditor import CallAuditor

    a = await CallAuditor(db).analyze_call_sentiment(call_id)
    await db.commit()
    return {
        "overall_sentiment": a.overall_sentiment.value,
        "overall_score": a.overall_score,
        "escalation_likelihood": a.escalation_likelihood,
        "agent_empathy_score": a.agent_empathy_score,
        "sentiment_timeline": a.sentiment_timeline,
    }


@router.post("/{call_id}/summary")
async def summary(
    call_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    call = await db.get(Call, call_id)
    if not call:
        raise HTTPException(status_code=404, detail="Call not found")
    if _agent_only_denied(current_user, call):
        raise HTTPException(status_code=403, detail="Access denied")
    from app.services.voice.call_auditor import CallAuditor

    s = await CallAuditor(db).generate_call_summary(call_id)
    await db.commit()
    return {"call_id": str(call_id), "summary": s}


@router.get("/", response_model=CallEnrichedListResponse)
async def list_calls(
    agent_id: Optional[UUID] = None,
    status: Optional[CallStatus] = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    filters = []
    if current_user.role == UserRole.AGENT:
        filters.append(Call.agent_id == current_user.id)
    elif agent_id:
        filters.append(Call.agent_id == agent_id)
    if status:
        filters.append(Call.status == status)

    count_q = select(func.count()).select_from(Call)
    stmt = select(Call).options(
        selectinload(Call.customer),
        selectinload(Call.audit_score),
        selectinload(Call.sentiment_analysis),
    )
    for f in filters:
        count_q = count_q.where(f)
        stmt = stmt.where(f)

    total = (await db.execute(count_q)).scalar() or 0

    stmt = stmt.order_by(Call.created_at.desc()).offset((page - 1) * page_size).limit(
        page_size
    )
    rows = (await db.execute(stmt)).scalars().all()

    agent_ids = list({c.agent_id for c in rows if c.agent_id})
    agents: dict = {}
    if agent_ids:
        ar = await db.execute(select(User).where(User.id.in_(agent_ids)))
        agents = {u.id: u for u in ar.scalars().all()}

    enriched: list[CallEnrichedResponse] = []
    for call in rows:
        ag = agents.get(call.agent_id)
        enriched.append(
            _call_to_enriched(
                call,
                customer=call.customer,
                agent=ag,
                audit_score_obj=call.audit_score,
                sentiment_obj=call.sentiment_analysis,
            )
        )

    return CallEnrichedListResponse(
        items=enriched, total=total, page=page, page_size=page_size
    )


@router.get("/{call_id}", response_model=CallEnrichedResponse)
async def get_call(
    call_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    r = await db.execute(
        select(Call)
        .options(
            selectinload(Call.customer),
            selectinload(Call.audit_score),
            selectinload(Call.sentiment_analysis),
        )
        .where(Call.id == call_id)
    )
    call = r.scalar_one_or_none()
    if not call:
        raise HTTPException(status_code=404, detail="Call not found")
    if _agent_only_denied(current_user, call):
        raise HTTPException(status_code=403, detail="Access denied")

    agent = await db.get(User, call.agent_id) if call.agent_id else None
    return _call_to_enriched(
        call,
        customer=call.customer,
        agent=agent,
        audit_score_obj=call.audit_score,
        sentiment_obj=call.sentiment_analysis,
    )
