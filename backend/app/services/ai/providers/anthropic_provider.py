"""
Anthropic Claude provider implementation.
"""

import time
from typing import Dict, Any, List
import anthropic
from app.services.ai.providers.base import BaseProvider
from app.core.config import settings


class AnthropicProvider(BaseProvider):
    """Wrapper for Anthropic Claude API."""

    def __init__(self, model_config):
        super().__init__(model_config)
        # Use provided API key or fall back to env var
        api_key = model_config.api_key or settings.ANTHROPIC_API_KEY
        self.client = anthropic.AsyncAnthropic(api_key=api_key)

    async def chat(self, messages: List[Dict[str, str]], temperature: float, max_tokens: int) -> str:
        """Call Anthropic Claude API and return text response."""

        # Separate system and user messages (Anthropic requirement)
        system_prompt = None
        filtered_messages = []

        for msg in messages:
            if msg["role"] == "system":
                system_prompt = msg["content"]
            else:
                filtered_messages.append(msg)

        try:
            response = await self.client.messages.create(
                model=self.model_config.model_id,
                max_tokens=max_tokens,
                temperature=temperature,
                system=system_prompt,
                messages=filtered_messages,
                timeout=self.model_config.timeout_seconds,
            )
            return response.content[0].text

        except anthropic.RateLimitError as e:
            raise RateLimitError(f"Anthropic rate limit: {str(e)}")
        except anthropic.APIError as e:
            raise APIError(f"Anthropic API error: {str(e)}")
        except Exception as e:
            if "timeout" in str(e).lower():
                raise TimeoutError(f"Anthropic timeout: {str(e)}")
            raise APIError(f"Anthropic error: {str(e)}")

    async def test_connection(self) -> Dict[str, Any]:
        """Test Anthropic API connectivity."""
        try:
            start = time.time()
            response = await self.client.messages.create(
                model=self.model_config.model_id,
                max_tokens=100,
                messages=[{"role": "user", "content": "Say 'ok' in one word."}],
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
