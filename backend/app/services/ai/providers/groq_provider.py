"""
Groq provider implementation.
Uses OpenAI SDK with Groq endpoint.
"""

import time
from typing import Dict, Any, List
from openai import AsyncOpenAI, RateLimitError as OpenAIRateLimitError, APIError as OpenAIAPIError
from app.services.ai.providers.base import BaseProvider
from app.core.config import settings


class GroqProvider(BaseProvider):
    """Wrapper for Groq API (uses OpenAI SDK with Groq endpoint)."""

    def __init__(self, model_config):
        super().__init__(model_config)
        # Use provided API key or fall back to env var
        api_key = model_config.api_key or settings.GROQ_API_KEY
        self.client = AsyncOpenAI(
            api_key=api_key,
            base_url="https://api.groq.com/openai/v1",
        )

    async def chat(self, messages: List[Dict[str, str]], temperature: float, max_tokens: int) -> str:
        """Call Groq API and return text response."""

        try:
            response = await self.client.chat.completions.create(
                model=self.model_config.model_id,
                messages=messages,
                temperature=temperature,
                max_tokens=max_tokens,
                timeout=self.model_config.timeout_seconds,
            )
            return response.choices[0].message.content

        except OpenAIRateLimitError as e:
            raise RateLimitError(f"Groq rate limit: {str(e)}")
        except OpenAIAPIError as e:
            raise APIError(f"Groq API error: {str(e)}")
        except Exception as e:
            if "timeout" in str(e).lower():
                raise TimeoutError(f"Groq timeout: {str(e)}")
            raise APIError(f"Groq error: {str(e)}")

    async def test_connection(self) -> Dict[str, Any]:
        """Test Groq API connectivity."""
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
            return {
                "status": "failed",
                "latency_ms": int((time.time() - start) * 1000),
                "error": str(e),
            }


class APIError(Exception):
    """Generic API error."""
    pass


class RateLimitError(Exception):
    """Rate limit exceeded."""
    pass
