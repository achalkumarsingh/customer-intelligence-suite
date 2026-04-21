"""
Base class for all AI model providers.
"""

from abc import ABC, abstractmethod
from typing import Dict, Any, List


class BaseProvider(ABC):
    """Abstract base class for AI model providers."""

    def __init__(self, model_config):
        """
        Initialize provider with model configuration.

        Args:
            model_config: AIModelConfig instance from database
        """
        self.model_config = model_config

    @abstractmethod
    async def chat(self, messages: List[Dict[str, str]], temperature: float, max_tokens: int) -> str:
        """
        Send messages to the model and get response.

        Args:
            messages: List of message dicts with "role" and "content"
            temperature: Model temperature (0.0 to 2.0)
            max_tokens: Maximum tokens in response

        Returns:
            Response text from the model

        Raises:
            APIError: Generic API error
            RateLimitError: Rate limit exceeded
            TimeoutError: Request timeout
        """
        pass

    @abstractmethod
    async def test_connection(self) -> Dict[str, Any]:
        """
        Test connectivity to the model API.

        Returns:
            Dict with keys:
            - status: "success" or "failed"
            - latency_ms: Response time in milliseconds
            - error: Error message if failed (optional)
        """
        pass

    async def close(self):
        """Clean up resources. Override if needed."""
        pass
