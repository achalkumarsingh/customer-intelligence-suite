# Multi-Model AI Orchestration Implementation Guide

## Overview

This implementation adds automatic failover across multiple AI model providers (Anthropic Claude, OpenAI GPT, Groq Llama) with a web-based settings page for managing models and platform configuration.

## What Was Implemented

### Backend Changes

#### 1. **Database Models** (`backend/app/models/ai_model_config.py`)
- `AIModelConfig`: Stores model configurations (provider, API keys, parameters, priority)
- `AIProvider` enum: Anthropic, OpenAI, Groq

#### 2. **Pydantic Schemas** (`backend/app/schemas/ai_model_config.py`)
- `AIModelConfigCreate/Update/Response`: CRUD schemas
- `ModelTestResponse`: Test connectivity response
- `PlatformSettings/GlobalSettingsResponse`: Platform settings schemas

#### 3. **AI Service Providers** (`backend/app/services/ai/providers/`)
- **BaseProvider**: Abstract base class for all providers
- **AnthropicProvider**: Claude API wrapper
- **OpenAIProvider**: GPT API wrapper
- **GroqProvider**: Llama API wrapper (uses OpenAI SDK)

Each provider implements:
- `chat()`: Call the model with messages
- `test_connection()`: Test API connectivity

#### 4. **Model Orchestrator** (`backend/app/services/ai/model_orchestrator.py`)
- **ModelOrchestrator**: Core failover logic
  - Loads active models from DB, caches with 60-second TTL
  - Tries each model in priority order
  - Falls back to next model if one fails (rate limit, API error, timeout)
  - Logs all failures for debugging

**Key feature**: `chat_completion()` in `llm_client.py` now delegates to the orchestrator. All existing AI calls automatically get failover support.

#### 5. **Database Migration** (`backend/migrations/versions/8_add_ai_model_config.py`)
- Creates `ai_model_configs` table
- Seeds 3 default models:
  1. Anthropic Claude Haiku (primary, priority 1)
  2. OpenAI GPT-4o Mini (secondary, priority 2)
  3. Groq Llama 3.1 (tertiary, priority 3)

#### 6. **Settings API Endpoints** (`backend/app/api/v1/endpoints/admin/settings.py`)

**AI Model Management** (require SUPERVISOR for read, ADMIN for write):
- `GET /api/v1/admin/settings/models` - List all models
- `POST /api/v1/admin/settings/models` - Create new model
- `PUT /api/v1/admin/settings/models/{id}` - Update model
- `DELETE /api/v1/admin/settings/models/{id}` - Delete model
- `POST /api/v1/admin/settings/models/{id}/test` - Test connectivity
- `PUT /api/v1/admin/settings/models/reorder` - Reorder priorities

**Platform Settings**:
- `GET /api/v1/admin/settings/platform` - Get settings
- `PUT /api/v1/admin/settings/platform` - Update settings
  - `pii_detection_enabled`: Toggle PII masking
  - `sla_warning_hours`: Warning threshold (default: 24h)
  - `sla_critical_hours`: Critical threshold (default: 4h)

### Frontend Changes

#### 1. **Types** (`frontend/src/types/index.ts`)
- `AIProvider`, `AIModelConfig`, `AIModelConfigCreate`
- `ModelTestResponse`, `PlatformSettings`, `GlobalSettingsResponse`

#### 2. **API Methods** (`frontend/src/lib/api.ts`)
- `settingsApi`: All endpoints for model and platform settings management

#### 3. **Settings Page** (`frontend/src/app/(dashboard)/settings/page.tsx`)
- Main settings page layout
- Two sections: AI Models + Platform Settings
- Access control: Admin can edit, Supervisor can view read-only

#### 4. **Components**:

**ModelsList** (`components/ModelsList.tsx`)
- Displays models in priority order
- Up/Down buttons to reorder (updates priorities)
- Calls API to persist reorder

**ModelCard** (`components/ModelCard.tsx`)
- Shows model info, status, parameters
- Test button for connectivity check
- Enable/Disable toggle
- Delete button

**AddModelModal** (`components/AddModelModal.tsx`)
- Form to add new models
- Provider selection (Anthropic, OpenAI, Groq)
- Quick-pick examples for each provider
- Model parameters: temperature, max_tokens, timeout

**PlatformSettingsPanel** (`components/PlatformSettingsPanel.tsx`)
- PII detection toggle
- SLA warning/critical hour inputs
- Read-only for non-admins
- Save button for admins only

---

## How It Works

### Default Setup
Out of the box, after running migrations:
```
Priority 1: Anthropic Claude Haiku (main model)
Priority 2: OpenAI GPT-4o Mini (fallback)
Priority 3: Groq Llama 3.1 (final fallback)
```

### Failover Flow
When a copilot draft or coaching note is requested:

```
1. Request comes in → llm_client.chat_completion()
2. Delegates to ModelOrchestrator.chat()
3. Orchestrator loads models from DB (cached for 60s)
4. Tries Primary (Anthropic):
   ✓ Success → return response
   ✗ Rate limit → log & try next
   ✗ API error → log & try next
   ✗ Timeout → log & try next
5. Tries Secondary (OpenAI):
   ✓ Success → return response
   ✗ Fail → try next
6. Tries Tertiary (Groq):
   ✓ Success → return response
   ✗ Fail → raise AllModelsFailedError
7. If all fail → graceful error returned to user
```

### Settings Page Usage

**Admin Access**:
1. Navigate to `/settings` (admin only)
2. See list of configured models
3. Add new model: Click "+ Add Model" button
4. Reorder: Click up/down arrows next to models
5. Test: Click "Test" button on any model
6. Delete: Click "Delete" button (min 1 model required)
7. Enable/Disable: Click button to toggle model availability
8. Platform Settings: Update PII detection and SLA thresholds

**Supervisor Access**:
1. Navigate to `/settings` (read-only)
2. View all models and their configurations
3. Can test models but cannot edit/delete
4. Can view but not modify platform settings

---

## Setup & Testing

### 1. Run Migration
```bash
cd backend
alembic upgrade head
```

This creates the `ai_model_configs` table and seeds 3 default models.

### 2. Update .env (Optional)
```env
# These are already in your .env, just ensure they're set:
ANTHROPIC_API_KEY=sk-ant-...
OPENAI_API_KEY=sk-proj-...
GROQ_API_KEY=gsk_...
```

### 3. Start Backend
```bash
python -m uvicorn app.main:app --reload
```

Check: `GET http://localhost:8000/api/v1/admin/settings/models`
Should return 3 default models.

### 4. Start Frontend
```bash
cd frontend
npm run dev
```

Navigate to: `http://localhost:3000/settings`

### 5. Test Failover

**Via Settings Page**:
1. Disable Anthropic model
2. Request copilot draft → should use OpenAI
3. Disable OpenAI → should use Groq
4. Re-enable Anthropic → goes back to primary

**Via API**:
```bash
# Test Anthropic
curl -X POST http://localhost:8000/api/v1/admin/settings/models/{id}/test \
  -H "Authorization: Bearer YOUR_TOKEN"

# Should show success if API key is valid
```

**Via Copilot**:
1. Go to ticket detail
2. Click "Generate Draft"
3. Check backend logs to see which model was used
4. Disable that model and regenerate → should use different model

---

## Architecture Benefits

### ✅ Reliability
- Never down if one provider fails
- Automatic fallback to next model
- All failures logged for troubleshooting

### ✅ Cost Optimization
- Use free models first (Groq), premium models as fallback
- Can adjust priority based on cost/performance trade-offs

### ✅ Performance
- Models cached with TTL (60s) to avoid DB hits
- Each request tries models in order until success
- No user-facing delays for failover

### ✅ Flexibility
- Add/remove models via settings page (no code changes)
- Reorder priorities via drag-and-drop UI
- Enable/disable models without deletion

### ✅ Transparency
- All AI calls logged with model used
- Test button to verify model connectivity
- Settings page shows model status

---

## Future Enhancements

Possible improvements (not implemented):

1. **Cost Tracking**: Track API costs per model
2. **Usage Analytics**: Charts showing which models are used most
3. **Smart Routing**: Choose models based on task type (e.g., simple tasks → Groq, complex → Claude)
4. **Rate Limit Handling**: Queue requests when rate limited instead of failing
5. **Model Performance Metrics**: Track latency, success rate per model
6. **Duplicate Model Prevention**: Warn if adding duplicate provider/model_id
7. **Encryption**: Store API keys encrypted in DB
8. **Audit Trail**: Log all settings changes with admin user info

---

## Troubleshooting

### Models not loading in settings
1. Check database connection
2. Run migration: `alembic upgrade head`
3. Verify models exist: `SELECT * FROM ai_model_configs;`

### Copilot still using old model after settings change
1. Cache invalidates every 60 seconds automatically
2. For immediate effect, restart backend server
3. Check logs for cache TTL messages

### API key not working
1. Test via settings page Test button
2. Verify API key is correct in settings or .env
3. Check provider API status page (Anthropic, OpenAI, Groq)

### All models failed error
1. Check backend logs for specific errors
2. Test each model individually via settings page
3. Verify API keys for all providers
4. Ensure at least one provider API is accessible

---

## Code Locations Summary

| Task | Location |
|------|----------|
| DB Model | `backend/app/models/ai_model_config.py` |
| Schemas | `backend/app/schemas/ai_model_config.py` |
| Provider Base | `backend/app/services/ai/providers/base.py` |
| Anthropic Provider | `backend/app/services/ai/providers/anthropic_provider.py` |
| OpenAI Provider | `backend/app/services/ai/providers/openai_provider.py` |
| Groq Provider | `backend/app/services/ai/providers/groq_provider.py` |
| Orchestrator | `backend/app/services/ai/model_orchestrator.py` |
| LLM Client | `backend/app/services/ai/llm_client.py` (modified) |
| API Endpoints | `backend/app/api/v1/endpoints/admin/settings.py` |
| Router | `backend/app/api/v1/router.py` (modified) |
| Migration | `backend/migrations/versions/8_add_ai_model_config.py` |
| Frontend Types | `frontend/src/types/index.ts` (modified) |
| API Client | `frontend/src/lib/api.ts` (modified) |
| Settings Page | `frontend/src/app/(dashboard)/settings/page.tsx` |
| Components | `frontend/src/app/(dashboard)/settings/components/` |

---

## Summary

You now have a fully functional multi-model AI system with:
- ✅ Automatic failover across 3 providers
- ✅ Web-based settings management
- ✅ Real-time model testing
- ✅ Platform-wide settings configuration
- ✅ Admin/Supervisor access control
- ✅ Zero changes required to existing AI calling code

All AI features (copilot, coaching, sentiment, etc.) automatically benefit from failover support!
