"""
Ollama provider implementation.
For local/free models running on Ollama.
"""

import time
from typing import Dict, Any, List, Optional

import httpx
from openai import AsyncOpenAI

from app.services.ai.providers.base import BaseProvider


def _normalize_openai_base_url(raw: Optional[str]) -> str:
    """
    Build OpenAI-SDK base URL for Ollama (must end with /v1, no double slashes).
    Ollama serves OpenAI-compat at http://host:11434/v1
    """
    ep = (raw or "http://localhost:11434").strip()
    if not ep.startswith("http"):
        ep = f"http://{ep}"
    ep = ep.rstrip("/")
    # Allow users who already stored .../v1
    if ep.endswith("/v1"):
        return ep
    return f"{ep}/v1"


def _ollama_root_from_openai_base(openai_base: str) -> str:
    """e.g. http://host:11434/v1 -> http://host:11434"""
    b = openai_base.rstrip("/")
    if b.endswith("/v1"):
        return b[:-3].rstrip("/")
    return b


class OllamaProvider(BaseProvider):
    """Wrapper for Ollama API (uses OpenAI SDK with Ollama endpoint)."""

    def __init__(self, model_config):
        super().__init__(model_config)
        # Endpoint stored in api_key (e.g. http://192.168.1.100:11434)
        endpoint = _normalize_openai_base_url(model_config.api_key)
        self._ollama_root = _ollama_root_from_openai_base(endpoint)

        self.client = AsyncOpenAI(
            api_key="ollama",
            base_url=endpoint,
        )

    def _messages_to_prompt(self, messages: List[Dict[str, str]]) -> str:
        parts: List[str] = []
        for m in messages:
            role = m.get("role", "user").upper()
            parts.append(f"{role}: {m.get('content', '')}")
        return "\n\n".join(parts)

    async def _chat_via_native_generate(
        self,
        messages: List[Dict[str, str]],
        temperature: float,
        max_tokens: int,
    ) -> str:
        """Fallback: Ollama native /api/generate when OpenAI-compat returns 405."""
        base = self._ollama_root.rstrip("/")
        url = f"{base}/api/generate"
        payload: Dict[str, Any] = {
            "model": self.model_config.model_id,
            "prompt": self._messages_to_prompt(messages),
            "stream": False,
            "options": {
                "temperature": temperature,
                "num_predict": max_tokens,
            },
        }
        timeout = float(self.model_config.timeout_seconds or 120)
        async with httpx.AsyncClient(timeout=timeout) as client:
            resp = await client.post(url, json=payload)
            resp.raise_for_status()
            data = resp.json()
        text = data.get("response")
        if not text:
            raise APIError(f"Ollama /api/generate returned no response: {data!r}")
        return text

    def _is_405_method_not_allowed(self, exc: Exception) -> bool:
        code = getattr(exc, "status_code", None)
        if code == 405:
            return True
        s = str(exc).lower()
        return "405" in s or "method not allowed" in s

    async def chat(self, messages: List[Dict[str, str]], temperature: float, max_tokens: int) -> str:
        """Call Ollama API and return text response."""

        try:
            response = await self.client.chat.completions.create(
                model=self.model_config.model_id,
                messages=messages,
                temperature=temperature,
                max_tokens=max_tokens,
                timeout=self.model_config.timeout_seconds,
            )
            return response.choices[0].message.content

        except Exception as e:
            if self._is_405_method_not_allowed(e):
                try:
                    return await self._chat_via_native_generate(
                        messages, temperature, max_tokens
                    )
                except Exception as inner:
                    raise APIError(
                        f"Ollama error: OpenAI-compat failed with 405 and native /api/generate failed: {inner}"
                    ) from inner

            if "timeout" in str(e).lower():
                raise TimeoutError(f"Ollama timeout: {str(e)}")
            if "connection" in str(e).lower() or "refused" in str(e).lower():
                raise APIError(
                    f"Ollama connection failed. Make sure Ollama is running at the configured endpoint: {str(e)}"
                )
            raise APIError(f"Ollama error: {str(e)}")

    async def test_connection(self) -> Dict[str, Any]:
        """Test Ollama API connectivity."""
        start = time.time()
        try:
            response = await self.client.chat.completions.create(
                model=self.model_config.model_id,
                messages=[{"role": "user", "content": "Say 'ok' in one word."}],
                max_tokens=100,
                timeout=5,
            )
            latency_ms = int((time.time() - start) * 1000)
            return {"status": "success", "latency_ms": latency_ms}

        except Exception as e:
            if self._is_405_method_not_allowed(e):
                try:
                    await self._chat_via_native_generate(
                        [{"role": "user", "content": "Say ok in one word."}],
                        0.3,
                        100,
                    )
                    latency_ms = int((time.time() - start) * 1000)
                    return {"status": "success", "latency_ms": latency_ms}
                except Exception as inner:
                    latency_ms = int((time.time() - start) * 1000)
                    return {
                        "status": "failed",
                        "latency_ms": latency_ms,
                        "error": f"Ollama not accessible (native fallback failed). {inner}",
                    }

            latency_ms = int((time.time() - start) * 1000)
            return {
                "status": "failed",
                "latency_ms": latency_ms,
                "error": f"Ollama not accessible. Ensure it's running at configured endpoint. {str(e)}",
            }


class APIError(Exception):
    """Generic API error."""

    pass
