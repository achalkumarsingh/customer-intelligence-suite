#!/usr/bin/env python3
"""
Seed Ollama models into AI Model Config database.
This script fetches available models from your Ollama server and adds them to the database.

Usage:
    python scripts/seed_ollama_models.py --ollama-url http://10.5.0.15:11434
"""

import asyncio
import sys
import argparse
import httpx
from typing import List, Dict, Any

# Add backend to path
sys.path.insert(0, '/d/Hackathon/support-intelligence-platform/backend')

from app.core.config import settings
from app.core.database import async_session_factory
from app.models.ai_model_config import AIModelConfig, AIProvider


async def fetch_ollama_models(ollama_url: str) -> List[Dict[str, Any]]:
    """Fetch available models from Ollama server."""
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            response = await client.get(f"{ollama_url.rstrip('/')}/api/tags")
            response.raise_for_status()
            data = response.json()
            return data.get("models", [])
    except Exception as e:
        print(f"❌ Error fetching from Ollama: {e}")
        raise


def get_model_category(model_name: str) -> str:
    """Determine model category based on name."""
    name_lower = model_name.lower()

    if "vision" in name_lower or "llava" in name_lower or "qwen" in name_lower and "vl" in name_lower:
        return "Vision"
    elif "embedding" in name_lower or "bge" in name_lower or "embed" in name_lower:
        return "Embedding"
    elif "coder" in name_lower or "code" in name_lower:
        return "Coding"
    elif "r1" in name_lower or "deepseek" in name_lower:
        return "Reasoning"
    else:
        return "Chat"


async def seed_models(ollama_url: str) -> None:
    """Fetch Ollama models and add them to database."""
    print(f"🔗 Connecting to Ollama at: {ollama_url}")

    # Fetch available models
    models = await fetch_ollama_models(ollama_url)
    print(f"✅ Found {len(models)} models on Ollama server\n")

    if not models:
        print("No models found!")
        return

    # Get database session
    async with async_session_factory() as session:
        # Check existing models
        from sqlalchemy import select
        stmt = select(AIModelConfig).where(AIModelConfig.provider == AIProvider.OLLAMA)
        result = await session.execute(stmt)
        existing = {m.model_id for m in result.scalars().all()}

        added_count = 0
        skipped_count = 0
        priority = 1

        for model_info in models:
            model_id = model_info.get("name", "")
            if not model_id:
                continue

            # Skip embeddings for now (different use case)
            if "bge" in model_id.lower() or "embedding" in model_id.lower():
                skipped_count += 1
                continue

            if model_id in existing:
                print(f"⏭️  Skipping {model_id} (already exists)")
                skipped_count += 1
                continue

            category = get_model_category(model_id)
            size_gb = model_info.get("size", 0) / (1024**3)
            display_name = f"{model_id.replace('/', ' - ')} ({category}, {size_gb:.1f}GB)"

            # Create model config
            model_config = AIModelConfig(
                provider=AIProvider.OLLAMA,
                display_name=display_name,
                model_id=model_id,
                api_key=f"{ollama_url.rstrip('/')}/v1",  # Ollama endpoint as api_key
                is_active=True,
                priority=priority,
                temperature=0.3,
                max_tokens=2000,
                timeout_seconds=60,
            )

            session.add(model_config)
            print(f"✨ Added: {model_id:<40} | Priority: {priority:2d} | {display_name}")

            added_count += 1
            priority += 1

        # Commit changes
        await session.commit()
        print(f"\n📊 Summary:")
        print(f"   ✅ Added: {added_count}")
        print(f"   ⏭️  Skipped: {skipped_count}")
        print(f"   Total models in DB: {priority - 1}")
        print(f"\n🎯 Models are now available for use! Update priorities via /api/v1/admin/settings/models")


async def main():
    parser = argparse.ArgumentParser(description="Seed Ollama models into database")
    parser.add_argument(
        "--ollama-url",
        default="http://10.5.0.15:11434",
        help="Ollama server URL (default: http://10.5.0.15:11434)"
    )
    parser.add_argument(
        "--include-embeddings",
        action="store_true",
        help="Include embedding models"
    )

    args = parser.parse_args()

    try:
        await seed_models(args.ollama_url)
        print("\n✅ Seed complete!")
    except KeyboardInterrupt:
        print("\n⚠️  Interrupted by user")
        sys.exit(1)
    except Exception as e:
        print(f"\n❌ Error: {e}")
        sys.exit(1)


if __name__ == "__main__":
    asyncio.run(main())
