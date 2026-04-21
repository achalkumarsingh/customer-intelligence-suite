# Environment configuration — `customer-intelligence-suite`


## How configuration is loaded

- **Backend:** `backend/app/core/config.py` → `pydantic-settings` reads **`backend/.env`**. Unknown keys use **`extra = "ignore"`** (they are not bound to `settings` unless another module reads `os.environ`).
- **Frontend:** optional **`frontend/.env.local`**. `NEXT_PUBLIC_*` is inlined at build time.

## Already present in a typical `backend/.env` (keep)

| Variable | Purpose |
|----------|---------|
| `APP_NAME` | Application name |
| `APP_ENV` | `development` / `production` |
| `DEBUG` | Verbose errors (disable in prod) |
| `SECRET_KEY` | App secret |
| `API_V1_PREFIX` | Usually `/api/v1` |
| `ALLOWED_ORIGINS` | CORS CSV |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Postgres |
| `DATABASE_URL` | Async (`postgresql+asyncpg://…`) |
| `DATABASE_URL_SYNC` | Sync / Alembic (`postgresql+psycopg2://…`) |
| `REDIS_URL` | Cache / sessions |
| `REDIS_HOST`, `REDIS_PORT`, `REDIS_DB` | Extra — not on `Settings`; optional for tooling |
| `CELERY_BROKER_URL`, `CELERY_RESULT_BACKEND` | Celery |
| `JWT_SECRET_KEY`, `JWT_ALGORITHM`, `JWT_ACCESS_TOKEN_EXPIRE_MINUTES`, `JWT_REFRESH_TOKEN_EXPIRE_DAYS` | Auth |
| `OPENAI_API_KEY`, `OPENAI_MODEL`, `OPENAI_EMBEDDING_MODEL` | OpenAI |
| `WHISPER_MODEL_SIZE` | Label in config; transcription uses Groq/OpenAI in code |
| `SENTRY_DSN` | Optional |
| `PII_DETECTION_ENABLED`, `PII_ENTITIES` | PII scanner |
| `MAX_UPLOAD_SIZE_MB`, `UPLOAD_DIR` | Uploads |
| `MAIL_*` | **Not** on `Settings` in `config.py` — ignored unless mail code reads env directly |

## Add if missing (defined on `Settings`)

| Variable | Purpose |
|----------|---------|
| `ANTHROPIC_API_KEY` | Anthropic |
| `ANTHROPIC_MODEL` | e.g. `claude-haiku-4-5-20251001` |
| `OLLAMA_BASE_URL` | Default `http://localhost:11434` |
| `OLLAMA_MODEL` | e.g. `mistral` |
| `GROQ_API_KEY` | Groq |
| `GROQ_MODEL` | e.g. `mixtral-8x7b-32768` |
| `TWILIO_ACCOUNT_SID` | Voice (mock `ACmock…` for dev) |
| `TWILIO_AUTH_TOKEN` | Twilio |
| `TWILIO_PHONE_NUMBER` | Caller ID |
| `TWILIO_TWIML_APP_SID` | TwiML app |
| `TWILIO_API_KEY` | API key SID |
| `TWILIO_API_SECRET` | API key secret |
| `BASE_URL` | Public origin for Twilio webhooks (**no** `/api/v1` suffix) |

## Merged `backend/.env` template (replace placeholders)

```env
# =============================================================================
# Backend — align with app/core/config.py (Settings)
# =============================================================================

APP_NAME=support-intelligence-platform
APP_ENV=development
DEBUG=true
SECRET_KEY=replace-with-long-random-string
API_V1_PREFIX=/api/v1
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:5173

DB_HOST=localhost
DB_PORT=5432
DB_USER=support_admin
DB_PASSWORD=replace-me
DB_NAME=support_intelligence
DATABASE_URL=postgresql+asyncpg://support_admin:replace-me@localhost:5432/support_intelligence
DATABASE_URL_SYNC=postgresql+psycopg2://support_admin:replace-me@localhost:5432/support_intelligence

REDIS_URL=redis://localhost:6379/0
CELERY_BROKER_URL=redis://localhost:6379/1
CELERY_RESULT_BACKEND=redis://localhost:6379/2

JWT_SECRET_KEY=replace-with-long-random-string
JWT_ALGORITHM=HS256
JWT_ACCESS_TOKEN_EXPIRE_MINUTES=30
JWT_REFRESH_TOKEN_EXPIRE_DAYS=7

OPENAI_API_KEY=
OPENAI_MODEL=gpt-4o-mini
OPENAI_EMBEDDING_MODEL=text-embedding-3-small

ANTHROPIC_API_KEY=
ANTHROPIC_MODEL=claude-haiku-4-5-20251001

OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=mistral

WHISPER_MODEL_SIZE=base
GROQ_API_KEY=
GROQ_MODEL=mixtral-8x7b-32768

SENTRY_DSN=

PII_DETECTION_ENABLED=true
PII_ENTITIES=PHONE_NUMBER,EMAIL_ADDRESS,CREDIT_CARD,US_SSN,IBAN_CODE

MAX_UPLOAD_SIZE_MB=50
UPLOAD_DIR=./uploads

TWILIO_ACCOUNT_SID=ACmockaccountsid00000000000000000
TWILIO_AUTH_TOKEN=mockauthtoken0000000000000000000
TWILIO_PHONE_NUMBER=+15005550006
TWILIO_TWIML_APP_SID=APmocktwimlappid000000000000000
TWILIO_API_KEY=SKmockapikey000000000000000000000
TWILIO_API_SECRET=mockapisecret000000000000000000
BASE_URL=http://localhost:8000

# Optional: email (if something reads these directly)
# MAIL_USERNAME=
# MAIL_PASSWORD=
# MAIL_FROM=
# MAIL_FROM_NAME=
# MAIL_SERVER=smtp.gmail.com
# MAIL_PORT=587
# MAIL_TLS=true
# MAIL_SSL=false
```

## Frontend — `frontend/.env.local`

```env
NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1
```
