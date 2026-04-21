"""
Model Orchestrator — manages multiple AI models with automatic failover.
Loads models from DB, caches them with TTL, and tries them in priority order.
"""

import time
import logging
from typing import List, Dict, Any, Optional
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.ai_model_config import AIModelConfig, AIProvider
from app.services.ai.providers import (
    AnthropicProvider,
    OpenAIProvider,
    GroqProvider,
    OllamaProvider,
)

logger = logging.getLogger(__name__)

# In-memory cache with TTL
_models_cache: Optional[List[AIModelConfig]] = None
_cache_expires_at: float = 0
CACHE_TTL_SECONDS = 60


class AllModelsFailedError(Exception):
    """All configured models failed to respond."""
    pass


class ModelOrchestrator:
    """
    Orchestrates multiple AI model providers with automatic failover.
    """

    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_active_models(self) -> List[AIModelConfig]:
        """
        Load active models from DB, cache for TTL seconds.
        Returns models ordered by priority.
        """
        global _models_cache, _cache_expires_at

        # Return cached if still fresh
        if _models_cache is not None and time.time() < _cache_expires_at:
            return _models_cache

        # Load from DB
        stmt = select(AIModelConfig).where(
            AIModelConfig.is_active
        ).order_by(AIModelConfig.priority.asc())

        result = await self.db.execute(stmt)
        models = result.scalars().all()

        # Cache
        _models_cache = list(models)
        _cache_expires_at = time.time() + CACHE_TTL_SECONDS

        logger.info(f"Loaded {len(models)} active AI models from DB")
        return _models_cache

    def _get_provider(self, model_config: AIModelConfig):
        """Instantiate the appropriate provider for the model."""
        if model_config.provider == AIProvider.ANTHROPIC:
            return AnthropicProvider(model_config)
        elif model_config.provider == AIProvider.OPENAI:
            return OpenAIProvider(model_config)
        elif model_config.provider == AIProvider.GROQ:
            return GroqProvider(model_config)
        elif model_config.provider == AIProvider.OLLAMA:
            return OllamaProvider(model_config)
        else:
            raise ValueError(f"Unknown provider: {model_config.provider}")

    async def chat(
        self,
        messages: List[Dict[str, str]],
        temperature: float = 0.3,
        max_tokens: int = 2000,
    ) -> str:
        """
        Try to get a response from available models in priority order.
        Falls through to the next model if one fails.

        Args:
            messages: List of message dicts with "role" and "content"
            temperature: Model temperature
            max_tokens: Maximum tokens in response

        Returns:
            Response text from the first successful model

        Raises:
            AllModelsFailedError: All configured models failed
        """
        models = await self.get_active_models()

        if not models:
            logger.error("No active AI models configured!")
            raise AllModelsFailedError("No active AI models configured")

        last_error = None

        for model_config in models:
            try:
                logger.debug(f"Trying model: {model_config.display_name} ({model_config.provider})")

                provider = self._get_provider(model_config)
                response = await provider.chat(messages, temperature, max_tokens)

                # 🎯 PRINT STATEMENT: Show which model is currently being used
                print("\n" + "="*80)
                print(f"✅ MODEL IN USE: {model_config.display_name}")
                print(f"   Provider: {model_config.provider.upper()}")
                print(f"   Model ID: {model_config.model_id}")
                print(f"   Priority: {model_config.priority}")
                print(f"   Temperature: {model_config.temperature}")
                print(f"   Max Tokens: {model_config.max_tokens}")
                print("   Status: SUCCESS ✓")
                print("="*80 + "\n")

                logger.info(
                    f"Successfully used model: {model_config.display_name} "
                    f"({model_config.provider}) for chat completion"
                )
                return response

            except Exception as e:
                error_type = type(e).__name__
                print("\n❌ MODEL FAILED: " + model_config.display_name)
                print(f"   Error Type: {error_type}")
                print(f"   Error Message: {str(e)}")
                print("   Attempting next model...\n")

                logger.warning(
                    f"Model {model_config.display_name} failed: {error_type}: {str(e)}. "
                    f"Trying next model..."
                )
                last_error = e
                continue

        # All models exhausted
        print("\n" + "="*80)
        print("❌ ALL MODELS FAILED!")
        print(f"   Total models attempted: {len(models)}")
        print(f"   Last error: {str(last_error)}")
        print("="*80 + "\n")

        logger.error(f"All {len(models)} AI models failed. Last error: {last_error}")
        raise AllModelsFailedError(
            f"All configured AI models failed. Last error: {str(last_error)}"
        )

    async def test_model(self, model_id: str) -> Dict[str, Any]:
        """
        Test connectivity for a specific model.

        Args:
            model_id: UUID of the model to test

        Returns:
            Dict with status, latency_ms, and optional error
        """
        stmt = select(AIModelConfig).where(AIModelConfig.id == model_id)
        result = await self.db.execute(stmt)
        model_config = result.scalar_one_or_none()

        if not model_config:
            return {"status": "failed", "error": "Model not found"}

        try:
            print("\n🧪 TESTING MODEL: " + model_config.display_name)
            print(f"   Model ID: {model_config.model_id}")
            print(f"   Provider: {model_config.provider.upper()}")
            print(f"   Endpoint: {model_config.api_key or 'default'}\n")

            provider = self._get_provider(model_config)
            test_result = await provider.test_connection()
            test_result["model_name"] = model_config.display_name

            print(f"✅ TEST PASSED: {model_config.display_name}")
            print(f"   Latency: {test_result.get('latency_ms', 'N/A')}ms\n")

            return test_result

        except Exception as e:
            print("❌ TEST FAILED: " + model_config.display_name)
            print(f"   Error: {str(e)}\n")

            return {
                "status": "failed",
                "model_name": model_config.display_name,
                "error": str(e),
            }

    @staticmethod
    def invalidate_cache():
        """Clear model cache (called after settings update)."""
        global _models_cache, _cache_expires_at
        _models_cache = None
        _cache_expires_at = 0
        logger.info("Model cache invalidated")


# Singleton instance (loaded once at startup)
_orchestrator: Optional[ModelOrchestrator] = None


def get_orchestrator(db: AsyncSession) -> ModelOrchestrator:
    """Get or create the orchestrator instance."""
    global _orchestrator
    if _orchestrator is None:
        _orchestrator = ModelOrchestrator(db)
    return _orchestrator
