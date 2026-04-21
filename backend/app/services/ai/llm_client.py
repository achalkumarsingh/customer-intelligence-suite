"""
Centralized LLM client — all AI calls go through here.
Routes requests through ModelOrchestrator for multi-model failover support.
"""

import json
import re
from typing import Optional, Dict, Any, List
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import async_session_factory
from app.core.logging import get_logger
from app.services.ai.model_orchestrator import ModelOrchestrator, AllModelsFailedError

logger = get_logger(__name__)


async def chat_completion(
    messages: List[Dict[str, str]],
    model: Optional[str] = None,
    temperature: float = 0.3,
    max_tokens: int = 2000,
    response_format: Optional[Dict] = None,
    db: Optional[AsyncSession] = None,
) -> str:
    """
    Send a chat completion request through the multi-model orchestrator.
    Returns the assistant's response text.

    Args:
        messages: List of message dicts with "role" and "content"
        model: Optional specific model (ignored if using orchestrator)
        temperature: Model temperature (0.0 to 2.0)
        max_tokens: Maximum tokens in response
        response_format: Optional response format spec (e.g., {"type": "json_object"})
        db: Optional AsyncSession (creates temporary one if not provided)

    Returns:
        Response text from the AI model
    """
    # Create temporary session if not provided
    own_session = False
    if db is None:
        db = async_session_factory()
        own_session = True

    try:
        # Prepare messages for orchestrator
        # If JSON mode requested, add instruction to system prompt
        prepared_messages = []
        for msg in messages:
            prepared_messages.append(msg)

        if response_format and response_format.get("type") == "json_object":
            # Add JSON instruction to the last system message or create new one
            found_system = False
            for msg in prepared_messages:
                if msg["role"] == "system":
                    msg["content"] += (
                        "\n\nIMPORTANT: Respond with valid JSON only. "
                        "Do not include any text, explanation, or markdown outside the JSON object."
                    )
                    found_system = True
                    break
            if not found_system:
                prepared_messages.insert(0, {
                    "role": "system",
                    "content": (
                        "IMPORTANT: Respond with valid JSON only. "
                        "Do not include any text, explanation, or markdown outside the JSON object."
                    ),
                })

        orchestrator = ModelOrchestrator(db)
        result = await orchestrator.chat(prepared_messages, temperature, max_tokens)
        logger.info("llm_call_success", tokens_approx=len(result.split()))
        return result

    except AllModelsFailedError as e:
        logger.error("llm_all_models_failed", error=str(e))
        raise
    except Exception as e:
        logger.error("llm_call_error", error=str(e))
        raise
    finally:
        if own_session:
            await db.close()


def _extract_json(text: str) -> str:
    """Strip markdown code fences and extract the JSON object from Claude's response."""
    text = text.strip()
    # Remove ```json ... ``` or ``` ... ``` wrappers
    match = re.search(r"```(?:json)?\s*([\s\S]*?)\s*```", text)
    if match:
        return match.group(1).strip()
    # If it already starts with { or [, return as-is
    if text.startswith("{") or text.startswith("["):
        return text
    # Last resort: find the first { ... } block in the text
    match = re.search(r"\{[\s\S]*\}", text)
    if match:
        return match.group(0)
    return text


def _repair_json(text: str) -> str:
    """Attempt to repair common JSON issues from LLM responses."""
    # Fix literal (unescaped) newlines and carriage returns inside JSON string values.
    # We walk char by char tracking whether we're inside a string, and replace
    # raw \n / \r with their escape sequences.
    result = []
    in_string = False
    escape_next = False
    for ch in text:
        if escape_next:
            result.append(ch)
            escape_next = False
            continue
        if ch == "\\":
            escape_next = True
            result.append(ch)
            continue
        if ch == '"':
            in_string = not in_string
            result.append(ch)
            continue
        if in_string and ch == "\n":
            result.append("\\n")
            continue
        if in_string and ch == "\r":
            result.append("\\r")
            continue
        if in_string and ch == "\t":
            result.append("\\t")
            continue
        result.append(ch)
    return "".join(result)


async def chat_completion_json(
    messages: List[Dict[str, str]],
    model: Optional[str] = None,
    temperature: float = 0.1,
    max_tokens: int = 2000,
) -> Dict[str, Any]:
    """Chat completion that returns parsed JSON."""
    raw = await chat_completion(
        messages=messages,
        model=model,
        temperature=temperature,
        max_tokens=max_tokens,
        response_format={"type": "json_object"},
    )

    # Debug: check if response is empty
    if not raw or len(raw.strip()) == 0:
        logger.error("llm_empty_response", messages_count=len(messages))
        print(f"❌ LLM returned EMPTY response!")
        print(f"   Messages sent: {len(messages)}")
        print(f"   This usually means the model timed out or encountered an error.")
        raise ValueError("LLM returned empty response. Check Ollama endpoint and model timeout settings.")

    extracted = _extract_json(raw)
    logger.debug("llm_raw_response", raw_length=len(raw), extracted_length=len(extracted), extracted_preview=extracted[:300])

    if not extracted or len(extracted.strip()) == 0:
        logger.error("llm_empty_json_extracted", raw=raw)
        print(f"❌ Failed to extract JSON from response!")
        print(f"   Raw response: {raw[:500]}")
        raise ValueError("Could not extract JSON from LLM response")

    try:
        return json.loads(extracted)
    except json.JSONDecodeError as e:
        logger.warning(
            "json_decode_error_attempting_repair",
            error=str(e),
            char_pos=e.pos,
            context=extracted[max(0, e.pos - 50) : e.pos + 50],
        )
        repaired = _repair_json(extracted)
        try:
            return json.loads(repaired)
        except json.JSONDecodeError as e2:
            logger.error(
                "json_decode_error_unrecoverable",
                error=str(e2),
                char_pos=e2.pos,
                context=repaired[max(0, e2.pos - 50) : e2.pos + 50],
                full_raw=repaired,
            )
            raise


async def get_embedding(text: str) -> List[float]:
    """Get text embedding — Anthropic does not provide embeddings; returns empty list."""
    logger.warning("get_embedding called but Anthropic API does not support embeddings")
    return []
