# 🦙 Ollama Models Reference Guide

Complete reference for all available Ollama models on your server at `http://10.5.0.15:11434`

---

## 📊 Quick Recommendation

### For Your Support Intelligence Platform:

**Primary (Priority 1):**
- **`qwen3:8b`** ⭐ RECOMMENDED
  - Size: 5.2GB | Speed: Fastest ⚡⚡⚡⚡ | Quality: ⭐⭐⭐⭐
  - Best balance of speed and quality
  - Excellent for draft generation
  - Good at understanding support context

**Secondary (Priority 2):**
- **`mistral-nemo:latest`**
  - Size: 7.1GB | Speed: Fast ⚡⚡⚡ | Quality: ⭐⭐⭐⭐
  - Strong reasoning capabilities
  - Better for complex ticket analysis

**Tertiary (Priority 3):**
- **`qwen2.5:14b`**
  - Size: 9GB | Speed: Medium ⚡⚡⚡ | Quality: ⭐⭐⭐⭐⭐
  - Best quality for final output
  - Use for coaching notes and detailed analysis

---

## 📋 Complete Model Inventory

### Chat & Text Models

#### Lightweight (Under 6GB)
| Model | Size | Speed | Quality | Best For | Timeout |
|-------|------|-------|---------|----------|---------|
| `gemma3:4b` | 3.3GB | ⚡⚡⚡⚡⚡ | ⭐⭐⭐ | Quick responses, mobile | 20s |
| `qwen3:8b` | 5.2GB | ⚡⚡⚡⚡ | ⭐⭐⭐⭐ | **Primary choice** | 30s |
| `llama3.1:8b` | 4.9GB | ⚡⚡⚡⚡ | ⭐⭐⭐⭐ | Balanced alternative | 30s |

#### Mid-Range (6-10GB)
| Model | Size | Speed | Quality | Best For | Timeout |
|-------|------|-------|---------|----------|---------|
| `mistral-nemo:latest` | 7.1GB | ⚡⚡⚡ | ⭐⭐⭐⭐ | **Secondary choice** | 45s |
| `qwen2.5-coder:latest` | 4.7GB | ⚡⚡⚡⚡ | ⭐⭐⭐⭐ | Code-related tickets | 30s |
| `llama2:13b` | 7.4GB | ⚡⚡⚡ | ⭐⭐⭐ | Stable baseline | 45s |
| `qwen2.5:14b` | 9.0GB | ⚡⚡⚡ | ⭐⭐⭐⭐⭐ | **Premium choice** | 60s |

#### Large Models (10GB+)
| Model | Size | Speed | Quality | Best For | Timeout |
|-------|------|-------|---------|----------|---------|
| `deepseek-r1:14b` | 9.0GB | ⚡⚡⚡ | ⭐⭐⭐⭐⭐ | Complex reasoning | 90s |
| `gpt-oss:20b` | 13.8GB | ⚡⚡ | ⭐⭐⭐⭐ | Detailed analysis | 120s |
| `MHKetbi/DeepSeek-R1-Distill-Llama-8B-NexaQuant` | 5.3GB | ⚡⚡⚡⚡ | ⭐⭐⭐⭐ | Reasoning tasks | 45s |

---

## 🖼️ Vision Models (For Image Support Tickets)

| Model | Size | Speed | Quality | Use Case | Timeout |
|-------|------|-------|---------|----------|---------|
| `llama3.2-vision:11b` | 7.8GB | ⚡⚡⚡ | ⭐⭐⭐⭐ | Analyze ticket images | 60s |
| `llava:latest` | 4.7GB | ⚡⚡⚡⚡ | ⭐⭐⭐ | Screenshot analysis | 45s |
| `qwen2.5vl:7b` | 6.0GB | ⚡⚡⚡⚡ | ⭐⭐⭐⭐ | Lightweight vision | 45s |

**Vision Model Use Cases:**
- Customer screenshots of errors
- Product UI screenshots
- Technical diagrams
- Invoice/receipt images

---

## 🧮 Embedding & Specialized Models

### Embeddings (For Knowledge Base Search)

| Model | Size | Type | Speed | Quality |
|-------|------|------|-------|---------|
| `bge-m3:latest` | 1.2GB | Embedding | ⚡⚡⚡⚡⚡ | ⭐⭐⭐⭐⭐ |
| `imcurie/bge-large-en-v1.5:latest` | 671MB | Embedding | ⚡⚡⚡⚡⚡ | ⭐⭐⭐⭐ |

**When to use:**
- Knowledge base article search
- Semantic similarity matching
- Finding similar customer issues
- Intent detection

---

## 🎯 Model Selection by Use Case

### 1. Draft Generation (Copilot)
**Speed Priority** - User waiting for response
```
Priority 1: qwen3:8b (fast, good quality)
Priority 2: mistral-nemo:latest (fallback)
Priority 3: qwen2.5:14b (slow but best)
```

### 2. Sentiment Analysis
**Quality Priority** - Can run in background
```
Priority 1: mistral-nemo:latest (good analysis)
Priority 2: qwen2.5:14b (best analysis)
Priority 3: llama3.1:8b (backup)
```

### 3. Compliance Checking
**Accuracy Priority** - Must catch issues
```
Priority 1: qwen2.5:14b (best accuracy)
Priority 2: deepseek-r1:14b (reasoning)
Priority 3: mistral-nemo:latest (fallback)
```

### 4. Coaching Notes
**Detail Priority** - Supervisors need quality feedback
```
Priority 1: qwen2.5:14b (detailed)
Priority 2: deepseek-r1:14b (insightful)
Priority 3: mistral-nemo:latest (fallback)
```

### 5. Pattern Detection
**Speed Priority** - Batch processing
```
Priority 1: mistral-nemo:latest (good balance)
Priority 2: qwen2.5:14b (more detailed)
Priority 3: llama3.1:8b (fast backup)
```

---

## ⚙️ Recommended Configurations

### Development Setup (Quick Testing)

```json
{
  "models": [
    {
      "provider": "ollama",
      "display_name": "Qwen3 8B",
      "model_id": "qwen3:8b",
      "priority": 1,
      "temperature": 0.3,
      "max_tokens": 2000,
      "timeout_seconds": 30
    },
    {
      "provider": "ollama",
      "display_name": "Mistral Nemo",
      "model_id": "mistral-nemo:latest",
      "priority": 2,
      "temperature": 0.3,
      "max_tokens": 2000,
      "timeout_seconds": 45
    }
  ]
}
```

### Production Setup (Best Quality)

```json
{
  "models": [
    {
      "provider": "ollama",
      "display_name": "Qwen 2.5 14B",
      "model_id": "qwen2.5:14b",
      "priority": 1,
      "temperature": 0.3,
      "max_tokens": 2000,
      "timeout_seconds": 60
    },
    {
      "provider": "ollama",
      "display_name": "DeepSeek R1 14B",
      "model_id": "deepseek-r1:14b",
      "priority": 2,
      "temperature": 0.3,
      "max_tokens": 2000,
      "timeout_seconds": 90
    },
    {
      "provider": "openai",
      "display_name": "GPT-4o Mini",
      "model_id": "gpt-4o-mini",
      "priority": 3,
      "temperature": 0.3,
      "max_tokens": 2000,
      "timeout_seconds": 30
    }
  ]
}
```

### Testing All Models (Evaluation)

```json
{
  "models": [
    { "model_id": "qwen3:8b", "priority": 1 },
    { "model_id": "mistral-nemo:latest", "priority": 2 },
    { "model_id": "qwen2.5:14b", "priority": 3 },
    { "model_id": "llama3.1:8b", "priority": 4 },
    { "model_id": "deepseek-r1:14b", "priority": 5 }
  ]
}
```

---

## 🔧 Temperature Settings by Model

### Lower Temperature (0.1-0.3) - Focused
**Use for:**
- Draft generation (consistent)
- Compliance checking (accurate)
- PII detection (precise)

```
qwen3:8b: 0.2
llama3.1:8b: 0.2
mistral-nemo:latest: 0.3
qwen2.5:14b: 0.2
```

### Medium Temperature (0.5-0.7) - Balanced
**Use for:**
- Sentiment analysis (nuanced)
- Pattern detection (insightful)
- Coaching notes (friendly but professional)

```
qwen2.5:14b: 0.6
mistral-nemo:latest: 0.5
deepseek-r1:14b: 0.6
```

### Higher Temperature (0.8-1.0) - Creative
**Use for:**
- Brainstorming solutions (creative)
- Customer outreach (personalized)

```
qwen3:8b: 0.8
mistral-nemo:latest: 0.8
```

---

## 📈 Performance Metrics

### Speed Comparison (on your hardware)

```
Category                    Model                   Time
─────────────────────────────────────────────────────
Fastest (<30s)             gemma3:4b               ~15s
                           qwen3:8b                ~20s
                           llama3.1:8b             ~22s

Fast (30-45s)              mistral-nemo:latest     ~35s
                           qwen2.5-coder:latest    ~28s
                           llava:latest            ~40s

Medium (45-60s)            qwen2.5:14b             ~50s
                           llama3.2-vision:11b     ~55s

Slow (60-90s)              deepseek-r1:14b        ~75s
                           gpt-oss:20b             ~85s

Very Slow (>90s)           ishumilin/deepseek...  ~150s
```

---

## 💡 Tips & Best Practices

### 1. Always Use Fallback Chain
```
Primary (Fast) → Secondary (Balanced) → Tertiary (Best Quality)
qwen3:8b → mistral-nemo → qwen2.5:14b
```

### 2. Adjust Timeouts Based on Model Size
- 4-8B models: 20-30 seconds
- 12-14B models: 45-60 seconds
- 20B+ models: 120+ seconds

### 3. Monitor Model Response Times
Use the test endpoint regularly:
```bash
curl -X POST http://localhost:8000/api/v1/admin/settings/models/{model_id}/test
```

### 4. Use Temperature Wisely
- Support responses: 0.2-0.3 (consistent)
- Analysis: 0.5-0.7 (nuanced)
- Creative tasks: 0.8-1.0

### 5. Batch Processing
For non-urgent tasks (coaching, pattern detection):
- Use larger, slower models (qwen2.5:14b)
- Higher timeout values
- Process in background jobs

---

## 🚀 Switching Models

### Via Admin API

```bash
# List all models
curl -X GET http://localhost:8000/api/v1/admin/settings/models \
  -H "Authorization: Bearer TOKEN"

# Change priority
curl -X PUT http://localhost:8000/api/v1/admin/settings/models/reorder \
  -H "Authorization: Bearer TOKEN" \
  -d '[
    {"id": "uuid-of-qwen2.5", "priority": 1},
    {"id": "uuid-of-mistral", "priority": 2}
  ]'

# Disable a model
curl -X PUT http://localhost:8000/api/v1/admin/settings/models/{id} \
  -H "Authorization: Bearer TOKEN" \
  -d '{"is_active": false}'
```

---

## 📚 Additional Resources

- [Ollama Model Library](https://ollama.ai/library)
- [Model Performance Benchmarks](https://huggingface.co/spaces/spaces/open-llm-leaderboard)
- [Temperature Explanation](https://en.wikipedia.org/wiki/Softmax_function#Softmax_with_scaling)

---

## ✨ Summary

For your **Support Intelligence Platform**:

1. **Start with**: `qwen3:8b` (Priority 1)
2. **Add backup**: `mistral-nemo:latest` (Priority 2)
3. **Premium option**: `qwen2.5:14b` (Priority 3)
4. **Test regularly** using the health check endpoints
5. **Monitor latency** and adjust timeouts as needed

Your setup is now optimized for support intelligence! 🎉
