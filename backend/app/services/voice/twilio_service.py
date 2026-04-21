"""
Twilio Voice Service.
Mock mode active when TWILIO_ACCOUNT_SID starts with "ACmock".
Swap .env values for production — no code changes needed.
"""

import os

import httpx

from app.core.config import settings
from app.core.logging import get_logger

logger = get_logger(__name__)


def _is_mock() -> bool:
    return settings.TWILIO_ACCOUNT_SID.startswith("ACmock")


def generate_access_token(agent_identity: str) -> dict:
    if _is_mock():
        return {
            "token": f"mock_token_for_{agent_identity}_ttl_3600",
            "identity": agent_identity,
            "ttl": 3600,
        }
    try:
        from twilio.jwt.access_token import AccessToken
        from twilio.jwt.access_token.grants import VoiceGrant

        token = AccessToken(
            settings.TWILIO_ACCOUNT_SID,
            settings.TWILIO_API_KEY,
            settings.TWILIO_API_SECRET,
            identity=agent_identity,
            ttl=3600,
        )
        token.add_grant(
            VoiceGrant(
                outgoing_application_sid=settings.TWILIO_TWIML_APP_SID,
                incoming_allow=True,
            )
        )
        return {"token": token.to_jwt(), "identity": agent_identity, "ttl": 3600}
    except Exception as e:
        logger.error("twilio_token_failed", error=str(e))
        raise


def generate_twiml(to_number: str, agent_identity: str) -> str:
    status_cb = f"{settings.BASE_URL}/api/v1/calls/webhook/status"
    rec_cb = f"{settings.BASE_URL}/api/v1/calls/webhook/recording"
    if _is_mock():
        return (
            f'<?xml version="1.0" encoding="UTF-8"?>'
            f'<Response><Say>Mock call to {to_number}.</Say></Response>'
        )
    return f"""<?xml version="1.0" encoding="UTF-8"?>
<Response>
    <Dial callerId="{settings.TWILIO_PHONE_NUMBER}"
          record="record-from-answer-dual-channel"
          recordingStatusCallback="{rec_cb}"
          recordingStatusCallbackMethod="POST"
          recordingStatusCallbackEvent="completed">
        <Number statusCallback="{status_cb}"
                statusCallbackMethod="POST"
                statusCallbackEvent="initiated ringing answered completed"
        >{to_number}</Number>
    </Dial>
</Response>"""


def validate_signature(url: str, params: dict, signature: str) -> bool:
    if _is_mock():
        return True
    try:
        from twilio.request_validator import RequestValidator

        return RequestValidator(settings.TWILIO_AUTH_TOKEN).validate(
            url, params, signature
        )
    except Exception:
        return False


async def download_recording(recording_url: str, dest_path: str) -> bool:
    if _is_mock():
        wav = bytes(
            [
                0x52,
                0x49,
                0x46,
                0x46,
                0x24,
                0x00,
                0x00,
                0x00,
                0x57,
                0x41,
                0x56,
                0x45,
                0x66,
                0x6D,
                0x74,
                0x20,
                0x10,
                0x00,
                0x00,
                0x00,
                0x01,
                0x00,
                0x01,
                0x00,
                0x44,
                0xAC,
                0x00,
                0x00,
                0x88,
                0x58,
                0x01,
                0x00,
                0x02,
                0x00,
                0x10,
                0x00,
                0x64,
                0x61,
                0x74,
                0x61,
                0x00,
                0x00,
                0x00,
                0x00,
            ]
        )
        d = os.path.dirname(dest_path) or "."
        os.makedirs(d, exist_ok=True)
        with open(dest_path, "wb") as f:
            f.write(wav)
        return True
    try:
        async with httpx.AsyncClient() as client:
            r = await client.get(
                recording_url,
                auth=(settings.TWILIO_ACCOUNT_SID, settings.TWILIO_AUTH_TOKEN),
                follow_redirects=True,
            )
            r.raise_for_status()
            d = os.path.dirname(dest_path) or "."
            os.makedirs(d, exist_ok=True)
            with open(dest_path, "wb") as f:
                f.write(r.content)
        return True
    except Exception as e:
        logger.error("recording_download_failed", error=str(e))
        return False
