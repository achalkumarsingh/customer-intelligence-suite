# 🦙 Ollama Setup Guide - Support Intelligence Platform

This guide helps you configure and use Ollama models with your Support Intelligence Platform instead of relying on OpenAI/Anthropic APIs.

## ✅ Prerequisites

- **Ollama Server Running**: `http://10.5.0.15:11434`
- **PostgreSQL**: Running at localhost:5432
- **Python 3.9+**: Backend requirements installed
- **Node.js**: Frontend setup (optional)

### Check Ollama Connection

```bash
# Test connection to your Ollama server
curl http://10.5.0.15:11434/api/tags | jq '.models[].name'
```

You should see models like:
- `qwen3:8b`
- `mistral-nemo:latest`
- `llama3.1:8b`
- `qwen2.5:14b`
- `llama3.2-vision:11b`
- And many more...

---

## 🚀 Quick Start (3 Steps)

### Step 1: Run Database Migrations

Ensure the `ai_model_configs` table exists:

```bash
cd backend
alembic upgrade head
```

### Step 2: Seed Ollama Models into Database

This script fetches all available models from your Ollama server and adds them to the database:

```bash
cd backend
python scripts/seed_ollama_models.py --ollama-url http://10.5.0.15:11434
```

**Output example:**
```
🔗 Connecting to Ollama at: http://10.5.0.15:11434
✅ Found 20 models on Ollama server

✨ Added: qwen3:8b                               | Priority: 1  | qwen3 8b (Chat, 5.2GB)
✨ Added: mistral-nemo:latest                    | Priority: 2  | mistral-nemo latest (Chat, 7.1GB)
✨ Added: llama3.1:8b                            | Priority: 3  | llama3.1 8b (Chat, 4.9GB)
✨ Added: qwen2.5:14b                            | Priority: 4  | qwen2.5 14b (Chat, 9.0GB)

📊 Summary:
   ✅ Added: 16
   ⏭️  Skipped: 4
   Total models in DB: 16
```

### Step 3: Start the Application

```bash
cd backend
python -m uvicorn app.main:app --reload
```

The API will be available at `http://localhost:8000`

---

## 📊 Understanding the Model System

### How It Works

1. **Database Storage**: All AI models are stored in the `ai_model_configs` table
2. **ModelOrchestrator**: Loads models from DB, tries them by priority, with automatic failover
3. **Cache System**: Models are cached for 60 seconds to reduce DB queries
4. **Provider System**: Routes to the correct API (OpenAI, Anthropic, Groq, or Ollama)

### Model Priority System

Models are tried in **priority order**:
- Priority 1: Primary model (tried first)
- Priority 2: Secondary model (fallback if primary fails)
- Priority 3: Tertiary model (last resort)

**Example**: If `qwen3:8b` times out, system automatically tries `mistral-nemo:latest`

---

## 🔧 Managing Models via API

### List All Models

```bash
curl -X GET http://localhost:8000/api/v1/admin/settings/models \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

**Response:**
```json
[
  {
    "id": "uuid-here",
    "provider": "ollama",
    "display_name": "qwen3 8b (Chat, 5.2GB)",
    "model_id": "qwen3:8b",
    "api_key": "http://10.5.0.15:11434/v1",
    "is_active": true,
    "priority": 1,
    "temperature": 0.3,
    "max_tokens": 2000,
    "timeout_seconds": 60
  }
]
```

### Test a Model's Connection

```bash
curl -X POST http://localhost:8000/api/v1/admin/settings/models/{model_id}/test \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

**Response:**
```json
{
  "status": "success",
  "latency_ms": 1245,
  "model_name": "qwen3 8b (Chat, 5.2GB)"
}
```

### Update Model Priority

Reorder which model is tried first:

```bash
curl -X PUT http://localhost:8000/api/v1/admin/settings/models/reorder \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '[
    {"id": "uuid-of-mistral", "priority": 1},
    {"id": "uuid-of-qwen", "priority": 2},
    {"id": "uuid-of-llama", "priority": 3}
  ]'
```

### Disable a Model

```bash
curl -X PUT http://localhost:8000/api/v1/admin/settings/models/{model_id} \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"is_active": false}'
```

---

## 🎯 Available Ollama Models

### Best for Chat/Copilot

| Model | Size | Speed | Quality | Recommended |
|-------|------|-------|---------|-------------|
| `qwen3:8b` | 5.2GB | ⚡⚡⚡⚡ | ⭐⭐⭐⭐ | ✅ Best balance |
| `mistral-nemo:latest` | 7.1GB | ⚡⚡⚡ | ⭐⭐⭐⭐ | ✅ Good quality |
| `llama3.1:8b` | 4.9GB | ⚡⚡⚡⚡ | ⭐⭐⭐⭐ | ✅ Reliable |
| `qwen2.5:14b` | 9.0GB | ⚡⚡⚡ | ⭐⭐⭐⭐⭐ | ✅ Best quality |
| `deepseek-r1:14b` | 9.0GB | ⚡⚡ | ⭐⭐⭐⭐⭐ | ✅ Reasoning tasks |

### Specialized Models

**Coding:**
- `qwen2.5-coder:14b` - Excellent for code generation

**Vision (for image analysis):**
- `llama3.2-vision:11b` - Analyze support ticket images
- `qwen2.5vl:7b` - Lightweight vision model

**Embeddings:**
- `bge-m3:latest` - For semantic search (advanced use)

---

## 🔍 How Copilot Uses Ollama

The draft generation feature now uses Ollama models:

```python
# app/services/copilot/draft_generator.py
from app.services.ai.llm_client import chat_completion

response = await chat_completion(
    messages=[
        {"role": "system", "content": "You are a support agent..."},
        {"role": "user", "content": "Generate a response for this ticket..."},
    ],
    temperature=0.7,  # More creative
    max_tokens=1000,
)
```

The system will:
1. Load models from DB (cached)
2. Try `qwen3:8b` first
3. If timeout, try `mistral-nemo`
4. If that fails, try next in priority
5. Falls back to OpenAI if all Ollama models fail

---

## ⚙️ Configuration Details

### Timeout Settings

For larger models, increase timeout:

```bash
curl -X PUT http://localhost:8000/api/v1/admin/settings/models/{model_id} \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"timeout_seconds": 120}'
```

Recommended timeouts:
- Small models (4-8B): 30-60 seconds
- Large models (13-20B): 60-120 seconds
- Reasoning models: 120+ seconds

### Temperature Settings

Control response creativity:
- `0.1` - Deterministic (good for structured tasks)
- `0.3` - Focused (default, good for support)
- `0.7` - Balanced
- `1.0+` - Creative (good for brainstorming)

---

## 🧪 Testing the Setup

### Test Individual Model

```bash
# Requires admin token
curl -X POST http://localhost:8000/api/v1/admin/settings/models/{model_id}/test \
  -H "Authorization: Bearer YOUR_ADMIN_TOKEN"
```

### Test via Copilot API

```bash
curl -X POST http://localhost:8000/api/v1/copilot/generate-draft \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "ticket_id": "ticket-uuid",
    "tone": "professional"
  }'
```

---

## 📝 Example: Setting Up for Testing

Perfect model configuration for testing:

```bash
# Install script requirements
pip install httpx

# Seed models
python scripts/seed_ollama_models.py

# Start backend
python -m uvicorn app.main:app --reload

# In another terminal, test the API
curl http://localhost:8000/health

# Check available models (no auth needed for health)
curl http://localhost:8000/api/v1/admin/settings/models 2>/dev/null | head -50
```

---

## 🐛 Troubleshooting

### Connection Failed to Ollama

```
❌ Error: Ollama connection failed. Make sure Ollama is running...
```

**Solution:**
```bash
# Check if Ollama is accessible
curl http://10.5.0.15:11434/api/tags

# If it fails, Ollama might be down
# Restart Ollama or check firewall rules
```

### Model Timeout

```
❌ TimeoutError: Ollama timeout after 30 seconds
```

**Solution:**
1. Model is too large or slow
2. Increase timeout in model settings
3. Try a smaller model

### All Models Failed

```
❌ AllModelsFailedError: All configured AI models failed
```

**Solution:**
1. Check if any models are active: `GET /api/v1/admin/settings/models`
2. Test each model: `POST /api/v1/admin/settings/models/{id}/test`
3. Check Ollama server status
4. Verify Ollama endpoint in `api_key` field

---

## 🚀 Production Deployment

### For Production:

1. **Use Larger Models**: Deploy `qwen2.5:14b` or `mistral-nemo` for better quality
2. **Set Up Load Balancing**: Multiple Ollama instances with LB
3. **Increase Timeouts**: Production models need more time
4. **Monitor Models**: Add Prometheus metrics
5. **Fallback Strategy**: Keep an API key for OpenAI as ultimate fallback

### Production Configuration Example:

```
Priority 1: qwen2.5:14b (Ollama) - timeout 120s, temp 0.3
Priority 2: mistral-nemo (Ollama) - timeout 120s, temp 0.3
Priority 3: gpt-4o-mini (OpenAI) - timeout 60s, temp 0.3
```

---

## 📚 Additional Resources

- [Ollama Official Docs](https://ollama.ai)
- [Available Models](https://ollama.ai/library)
- [FastAPI Documentation](https://fastapi.tiangolo.com)
- [Project README](./PROJECT_DOCUMENTATION.md)

---

## ✨ Summary

You now have:
- ✅ Ollama models in your database
- ✅ Automatic failover between models
- ✅ API endpoints to manage models
- ✅ Model health checking
- ✅ Priority-based routing

**Your support intelligence platform is now powered by Ollama! 🎉**
