"""
OpenAI provider implementation.
"""

import time
from typing import Dict, Any, List
from openai import AsyncOpenAI, RateLimitError as OpenAIRateLimitError, APIError as OpenAIAPIError
from app.services.ai.providers.base import BaseProvider
from app.core.config import settings


class OpenAIProvider(BaseProvider):
    """Wrapper for OpenAI GPT API."""

    def __init__(self, model_config):
        super().__init__(model_config)
        # Use provided API key or fall back to env var
        api_key = model_config.api_key or settings.OPENAI_API_KEY
        self.client = AsyncOpenAI(api_key=api_key)

    async def chat(self, messages: List[Dict[str, str]], temperature: float, max_tokens: int) -> str:
        """Call OpenAI API and return text response."""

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
            raise RateLimitError(f"OpenAI rate limit: {str(e)}")
        except OpenAIAPIError as e:
            raise APIError(f"OpenAI API error: {str(e)}")
        except Exception as e:
            if "timeout" in str(e).lower():
                raise TimeoutError(f"OpenAI timeout: {str(e)}")
            raise APIError(f"OpenAI error: {str(e)}")

    async def test_connection(self) -> Dict[str, Any]:
        """Test OpenAI API connectivity."""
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
