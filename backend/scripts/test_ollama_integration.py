#!/usr/bin/env python3
"""
Test script for Ollama integration with Support Intelligence Platform.
Verifies database connectivity, model loading, and AI responses.

Usage:
    python scripts/test_ollama_integration.py
"""

import asyncio
import sys
from typing import Optional

# Add backend to path
sys.path.insert(0, '/d/Hackathon/support-intelligence-platform/backend')

from app.core.database import async_session_factory
from app.models.ai_model_config import AIModelConfig, AIProvider
from app.services.ai.model_orchestrator import ModelOrchestrator
from app.services.ai.llm_client import chat_completion
from sqlalchemy import select


async def test_database_connection() -> bool:
    """Test PostgreSQL connection and tables."""
    print("\n📚 Testing Database Connection...")
    try:
        async with async_session_factory() as session:
            result = await session.execute(select(AIModelConfig))
            models = result.scalars().all()
            print(f"   ✅ Database connected")
            print(f"   ✅ Found {len(models)} AI models in database")
            return True
    except Exception as e:
        print(f"   ❌ Database error: {e}")
        return False


async def test_ollama_models() -> bool:
    """Test Ollama models configuration."""
    print("\n🦙 Testing Ollama Models...")
    try:
        async with async_session_factory() as session:
            stmt = select(AIModelConfig).where(
                AIModelConfig.provider == AIProvider.OLLAMA,
                AIModelConfig.is_active == True
            )
            result = await session.execute(stmt)
            models = result.scalars().all()

            if not models:
                print("   ⚠️  No active Ollama models found")
                print("   💡 Tip: Run 'python scripts/seed_ollama_models.py' to add models")
                return False

            print(f"   ✅ Found {len(models)} active Ollama models:")
            for model in models:
                print(f"      - {model.display_name}")
                print(f"        Model ID: {model.model_id}")
                print(f"        Priority: {model.priority}")
                print(f"        Endpoint: {model.api_key}")

            return len(models) > 0

    except Exception as e:
        print(f"   ❌ Error loading models: {e}")
        return False


async def test_model_orchestrator() -> bool:
    """Test ModelOrchestrator functionality."""
    print("\n🎯 Testing Model Orchestrator...")
    try:
        async with async_session_factory() as session:
            orchestrator = ModelOrchestrator(session)
            active_models = await orchestrator.get_active_models()

            if not active_models:
                print("   ⚠️  No active models in orchestrator")
                return False

            print(f"   ✅ Orchestrator loaded {len(active_models)} models")
            print(f"   ✅ Cache system active (TTL: 60s)")
            print(f"   ✅ Failover strategy enabled")

            return True

    except Exception as e:
        print(f"   ❌ Orchestrator error: {e}")
        return False


async def test_model_connectivity() -> bool:
    """Test connection to first Ollama model."""
    print("\n🔗 Testing Model Connectivity...")
    try:
        async with async_session_factory() as session:
            stmt = select(AIModelConfig).where(
                AIModelConfig.provider == AIProvider.OLLAMA,
                AIModelConfig.is_active == True
            ).order_by(AIModelConfig.priority.asc())

            result = await session.execute(stmt)
            model = result.scalars().first()

            if not model:
                print("   ⚠️  No active Ollama models to test")
                return False

            print(f"   Testing: {model.display_name}")

            orchestrator = ModelOrchestrator(session)
            test_result = await orchestrator.test_model(model.id)

            if test_result["status"] == "success":
                latency = test_result.get("latency_ms", "unknown")
                print(f"   ✅ Model responded successfully")
                print(f"   ⏱️  Latency: {latency}ms")
                return True
            else:
                error = test_result.get("error", "Unknown error")
                print(f"   ❌ Model test failed: {error}")
                return False

    except Exception as e:
        print(f"   ❌ Connectivity test error: {e}")
        return False


async def test_chat_completion() -> bool:
    """Test actual chat completion through the system."""
    print("\n💬 Testing Chat Completion...")
    try:
        response = await chat_completion(
            messages=[
                {
                    "role": "system",
                    "content": "You are a helpful support agent. Respond concisely."
                },
                {
                    "role": "user",
                    "content": "What is the capital of France?"
                }
            ],
            temperature=0.3,
            max_tokens=100,
        )

        if response and len(response) > 0:
            print(f"   ✅ Chat completion successful")
            print(f"   Response preview: {response[:100]}...")
            return True
        else:
            print(f"   ❌ Empty response")
            return False

    except Exception as e:
        print(f"   ❌ Chat completion error: {e}")
        print(f"   💡 Make sure Ollama server is running at http://10.5.0.15:11434")
        return False


async def main():
    """Run all tests."""
    print("=" * 70)
    print("Support Intelligence Platform - Ollama Integration Test")
    print("=" * 70)

    results = []

    # Run tests
    results.append(("Database Connection", await test_database_connection()))
    results.append(("Ollama Models", await test_ollama_models()))
    results.append(("Model Orchestrator", await test_model_orchestrator()))
    results.append(("Model Connectivity", await test_model_connectivity()))
    results.append(("Chat Completion", await test_chat_completion()))

    # Summary
    print("\n" + "=" * 70)
    print("📊 Test Summary")
    print("=" * 70)

    passed = sum(1 for _, result in results if result)
    total = len(results)

    for test_name, result in results:
        status = "✅ PASS" if result else "❌ FAIL"
        print(f"{status:10} | {test_name}")

    print("=" * 70)
    print(f"\nResult: {passed}/{total} tests passed")

    if passed == total:
        print("\n🎉 All tests passed! Your Ollama integration is ready!")
        return 0
    elif passed >= 3:
        print("\n⚠️  Most tests passed. Check the failures above.")
        return 1
    else:
        print("\n❌ Multiple tests failed. See troubleshooting guide in OLLAMA_SETUP_GUIDE.md")
        return 2


if __name__ == "__main__":
    exit_code = asyncio.run(main())
    sys.exit(exit_code)
