# System Architecture — Customer Intelligence Suite

## 1. Project Overview

### Purpose

**Customer Intelligence Suite** (internally titled **Support Intelligence Platform** in the FastAPI app metadata) is an **AI-assisted customer support operations platform**. It centralizes tickets, voice calls, agent coaching, compliance checks, SLA risk, churn alerts, knowledge gaps, and an **agent copilot** behind a single API and Next.js dashboard.

### Problem it solves

- Fragmented tools for tickets vs. calls vs. quality/compliance vs. retention.
- Need for **consistent AI-assisted responses**, **audit/compliance visibility**, and **operational analytics** (dashboards, reports, leaderboards).
- Need to **ingest support requests** from external sites via **webhooks** and an **embeddable widget**, with optional **real-time chat** over WebSockets.

### High-level summary

| Layer | Role |
|--------|------|
| **Next.js frontend** | Dashboard UI: login, tickets, calls, analytics, alerts, compliance, knowledge, integrations, settings, copilot panels. |
| **FastAPI backend** | REST API `/api/v1`, JWT auth, domain services (AI orchestration, Twilio voice, audits, alerts, SLA, reports). |
| **PostgreSQL** | Primary transactional store (users, tickets, calls, alerts, integrations, AI config, etc.). |
| **Redis** | Celery broker/result backend; intended for caching/queues (see config). |
| **Celery** | Background tasks (e.g. audit-related work). |

Architecture style: **modular monolith** — one deployable API process with clear service modules, **not** separate microservices.

---

## 2. Tech Stack

### Languages & runtimes

- **Python 3** (backend)
- **TypeScript / React 19** (frontend)
- **SQL** (PostgreSQL via SQLAlchemy + Alembic)

### Backend — frameworks & libraries

- **FastAPI**, **Uvicorn**, **Pydantic v2**, **python-multipart**
- **SQLAlchemy 2** (async), **Alembic**, **asyncpg**, **psycopg2-binary**
- **Redis**, **Celery**
- **Auth**: `python-jose` (JWT), **Passlib** / **bcrypt**
- **AI**: **OpenAI**, **Anthropic**, **tiktoken**; local **Ollama**; **Groq** (configured in orchestrator)
- **HTTP**: **httpx**, **aiohttp**, **Twilio** (voice)
- **Docs/files**: **python-docx**, **openpyxl**, **aiofiles**
- **Observability**: **structlog**, **Sentry** (optional via `SENTRY_DSN`)
- **Testing**: **pytest**, **pytest-asyncio**, **httpx**, **factory-boy**, **faker**, **aiosqlite**

### Frontend — frameworks & libraries

- **Next.js ~16**, **React 19**
- **Tailwind CSS 4**, **Radix UI** primitives
- **TanStack Query**, **TanStack Table**
- **Axios** (API client), **Zustand** (auth state), **React Hook Form** + **Zod**
- **Recharts**, **D3**, **Framer Motion**, **Lucide**
- **Socket.IO client** (real-time)
- **Twilio Voice SDK** (`@twilio/voice-sdk`) for in-browser calling

### Tools & services

- **Docker Compose** (`backend/docker-compose.yml`): **PostgreSQL 16**, **Redis 7** (no app container defined there).
- **Alembic** for DB migrations under `backend/migrations/`.
- Optional: **Sentry**, **Twilio** Voice, cloud/local LLM providers.

---

## 3. Folder & File Structure

Repository root layout (conceptual tree; excludes `node_modules`, `.git`, caches):

```
customer-intelligence-suite/
├── backend/
│   ├── app/
│   │   ├── main.py                 # FastAPI app, CORS, /health, mounts /widget
│   │   ├── core/                   # config, database, security, logging
│   │   ├── api/v1/
│   │   │   ├── router.py           # Aggregates all v1 routers
│   │   │   └── endpoints/          # auth, users, tickets, calls, …
│   │   ├── middleware/             # JWT deps, rate limiting
│   │   ├── models/                 # SQLAlchemy ORM models
│   │   ├── schemas/                # Pydantic request/response models
│   │   ├── services/               # Business logic (AI, voice, alerts, …)
│   │   ├── tasks/                  # Celery app + tasks
│   │   └── utils/                  # audit logger, PII masker, ticket helpers
│   ├── widget/
│   │   └── support-widget.js       # Embeddable widget (served under /widget)
│   ├── migrations/                 # Alembic revisions
│   ├── tests/                      # Unit tests (API, models, services)
│   ├── scripts/                    # seeding, DB helpers
│   ├── docker-compose.yml          # postgres + redis
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── app/                    # Next.js App Router pages & layouts
│   │   ├── components/             # UI by feature (dashboard, calls, layout, …)
│   │   ├── lib/                    # api.ts, theme, utils
│   │   ├── store/                  # Zustand stores
│   │   └── types/                  # Shared TS types
│   ├── package.json
│   └── next.config.ts
├── PROJECT_DOCUMENTATION.md        # Internal feature/workflow notes
├── OLLAMA_SETUP_GUIDE.md
└── README.md                       # GitLab placeholder (minimal product description)
```

### Key directories

| Path | Role |
|------|------|
| `backend/app/api/v1/endpoints/` | HTTP route handlers per domain |
| `backend/app/services/` | Domain services: `ai/`, `voice/`, `alerts/`, `audit/`, `routing/`, `knowledge/`, `integration/` |
| `backend/app/models/` | ORM entities and enums |
| `frontend/src/app/(dashboard)/` | Authenticated dashboard routes (tickets, calls, analytics, …) |
| `frontend/src/lib/api.ts` | Typed API surface matching backend routes |

---

## 4. System Architecture

### High-level architecture

- **Pattern**: **Monolithic API** (FastAPI) + **SPA/SSR frontend** (Next.js) + **PostgreSQL** + **Redis/Celery**.
- **Client–server**: Browser → `NEXT_PUBLIC_API_URL` (default `http://localhost:8000/api/v1`) → FastAPI → DB / Redis / external APIs.

### Component breakdown

1. **Presentation**: Next.js pages, layout (sidebar, header, copilot panel), feature components.
2. **API gateway (in-process)**: FastAPI routers, dependency-injected DB sessions, JWT security.
3. **Domain services**: Ticket routing, copilot drafting, sentiment/compliance audits, SLA monitor, churn/pattern detectors, dashboard aggregation, search, reports, knowledge-gap analysis.
4. **AI layer**: `ModelOrchestrator` loads **active `AIModelConfig` rows** from DB (priority order), caches briefly, delegates to provider classes (Anthropic, OpenAI, Groq, Ollama) with **failover**.
5. **Voice**: Twilio-related services for tokens/dial/transcription pipelines (see `services/voice/`).
6. **Integration**: `WebhookHandler`, `CompanyIntegration`, API keys; static widget served from `/widget`.
7. **Real-time**: WebSocket hub (`connection_manager`) for ticket-scoped chat.
8. **Async processing**: Celery (`app.tasks`) for long-running work.

### How components interact

```mermaid
flowchart LR
  subgraph clients
    Web[Next.js Browser]
    Widget[Embeddable Widget]
  end
  subgraph api[FastAPI]
    R[REST /api/v1]
    WS[WebSocket /ws]
    WH[Webhooks /webhooks]
  end
  subgraph data
    PG[(PostgreSQL)]
    Redis[(Redis)]
  end
  subgraph external[External]
    LLM[LLM Providers]
    Twilio[Twilio Voice]
  end
  Web --> R
  Widget --> WH
  Web --> WS
  R --> PG
  R --> Redis
  WS --> PG
  WH --> PG
  R --> LLM
  R --> Twilio
  Celery[Celery Workers] --> Redis
  Celery --> PG
```

---

## 5. Features & Functionalities (by module)

### Authentication & users

- **Register**, **login**, **refresh** tokens; **JWT** access + refresh (`/auth/*`).
- **Current user** profile (`/auth/me`-style flows via frontend `authApi.me()`).
- **Roles**: `admin`, `supervisor`, `agent`, `viewer` with route-level restrictions.

### Tickets

- CRUD-style **list/get/create/patch**, **messages** thread, **audit** / **sentiment** / **compliance** / **intent** / **full analysis**, **routing suggestions**, **auto-assign**.

### Calls

- Call records, **audio upload**, **transcribe**, **audit**, **sentiment**, **summary**.
- **Twilio token**, **dial**, **link Twilio Call SID** to internal call.

### Dashboard & analytics

- **Overview**, **leaderboard**, **escalation trends**, **compliance heatmap**, **sentiment distribution**, **team comparison**, **team coaching plan**.

### SLA & alerts

- **At-risk SLA**, **check-all**, **acknowledge** SLA alerts, **stats**.
- **Alerts summary**, **churn** (high-risk list, analyze, acknowledge, resolve), **patterns** (list, similar, analyze).

### Reports

- **Quality reports** (daily/weekly/monthly generation), **get by id**, **latest**.

### Knowledge

- **Gap analysis**, open gaps, **status transitions**, **publish article from gap**, **articles** list/search.

### Compliance

- **Flags** list/detail, **resolve** / **reopen**, **stats**, **score averages**, **report**.

### Copilot

- **Draft reply**, **suggest KB**, **suggest actions**, **chat** (with optional ticket context).

### Customers

- CRUD-style access, **interaction timeline**, **pattern analysis**.

### Search

- Unified **search** query parameter `q`.

### Admin

- **AI model configs** (CRUD, test, reorder) and **platform settings**.
- **Integrations** (company integrations CRUD, **regenerate API key**).

### Webhooks & widget

- **Ingest**, **callback**, **widget-ingest**, **widget-config** (API key auth via `X-API-Key`).
- Static **widget JS** at `/widget` when the `widget` directory exists.

### WebSocket chat

- **Ticket-scoped chat** with customer/agent roles; JWT for agent via query param (see `backend/app/api/v1/endpoints/ws.py` docstring).

---

## 6. API Design

### Base URL

- Default from frontend: `NEXT_PUBLIC_API_URL` or `http://localhost:8000/api/v1`.

### Authentication

| Audience | Mechanism |
|----------|-----------|
| Dashboard / agents | **`Authorization: Bearer <access_token>`** (JWT from `/auth/login` or `/auth/register` + login). |
| Integrations / widget | **`X-API-Key`** mapped to `CompanyIntegration` (hashed key in DB). |
| WebSocket (agents) | **`token` query parameter** (JWT). Customers may join with ticket context per implementation in `ws.py`. |

### Representative endpoints (from `frontend/src/lib/api.ts` and routers)

**Auth**

- `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `GET /auth/me` (used by UI).

**Tickets**

- `GET/POST /tickets/`, `GET/PATCH /tickets/{id}`, `GET/POST /tickets/{id}/messages`, plus analysis actions under `/tickets/{id}/…`.

**Calls**

- `GET/POST /calls/`, `GET /calls/{id}`, `POST /calls/{id}/upload-audio`, `POST …/transcribe`, `…/audit`, `…/analyze-sentiment`, `…/summary`, `POST /calls/token`, `POST /calls/dial`, `PATCH /calls/{id}/link-sid`, `GET /calls/{id}/audio` (public URL pattern from client).

**Dashboard**

- `/dashboard/overview`, `/dashboard/leaderboard`, `/dashboard/escalation-trends`, `/dashboard/compliance-heatmap`, `/dashboard/sentiment-distribution`, `/dashboard/team/comparison`, `/dashboard/team/coaching-plan`.

**SLA**

- `/sla/at-risk`, `/sla/check-all`, `/sla/alert/{id}/acknowledge`, `/sla/stats`.

**Alerts**

- `/alerts/summary`, `/alerts/churn/…`, `/alerts/patterns…`.

**Reports**

- `/reports/quality/{daily|weekly|monthly}`, `/reports/{id}`, `/reports/latest`.

**Knowledge**

- `/knowledge/gaps/…`, `/knowledge/articles…`.

**Compliance**

- `/compliance/flags…`, `/compliance/stats`, `/compliance/score-averages`, `/compliance/report`.

**Copilot**

- `/copilot/draft-reply`, `/copilot/suggest-kb`, `/copilot/suggest-actions`, `/copilot/chat`.

**Customers**

- `/customers/`, `/customers/{id}`, `/customers/{id}/interaction-timeline`, `/customers/{id}/pattern-analysis`.

**Search**

- `GET /search/?q=…`

**Coaching**

- `/coaching/notes/{agentId}`, `/coaching/generate-plan/{agentId}`.

**Admin**

- `/admin/integrations/…`, `/admin/settings/models…`, `/admin/settings/platform`.

**Webhooks (public)**

- `/webhooks/ingest`, `/webhooks/callback`, `/webhooks/widget-ingest`, `/webhooks/widget-config/{slug}`.

**WebSocket**

- `/ws/chat/{ticket_id}?token=…`

### Request/response patterns

- **JSON** bodies validated by **Pydantic** schemas in `app/schemas/`.
- **Multipart** for audio uploads.
- OpenAPI docs available at **`/docs`** and **`/redoc`** on the API host.

---

## 7. Database Design

### Overview

- **PostgreSQL**, async access via SQLAlchemy; sync URL available for tooling/migrations.
- **Alembic** migrations version the schema (`6185a1695254_initial.py` + follow-ups for features, AI config, Twilio SID, SLA acknowledgment, etc.).

### Core entities (tables / models)

| Area | Tables / models |
|------|------------------|
| Identity | `users`, `teams` |
| Customers | `customers` |
| Operations | `tickets`, `ticket_messages`, `calls` |
| Quality | `ticket_audit_scores`, `call_audit_scores`, `sentiment_analysis`, `call_sentiment_analysis` |
| Compliance | `compliance_flags` |
| Coaching | `coaching_notes`, `agent_performance_summaries` |
| Knowledge | `knowledge_base_articles`, `knowledge_gaps` |
| Alerts & SLA | `churn_alerts`, `sla_alerts`, `customer_insights` |
| Reporting | `quality_reports` |
| Platform | `audit_logs`, `company_integrations`, `ai_model_configs` |

### Relationships (conceptual)

- **User** ↔ **Team** (membership); **User** assigns **Tickets** and **Calls**; scores and coaching notes tie to agents.
- **Customer** ← **Tickets**, **Calls**.
- **Ticket** ← **TicketMessage**; optional link to **CompanyIntegration** for inbound widget/webhook flows.
- **Alerts** and **insights** reference customers/tickets as implemented in respective models.

---

## 8. Data Flow

### Typical agent workflow

1. User logs in → receives **JWT** → frontend stores token (Zustand persist) → Axios attaches `Authorization`.
2. Agent opens ticket → `GET /tickets/{id}` loads messages and metadata from **PostgreSQL**.
3. Agent runs copilot → API invokes **ModelOrchestrator** → provider call → response returned; optional KB linkage from knowledge services.
4. Compliance/sentiment jobs may write scores/flags back to DB; dashboard endpoints aggregate.

### Webhook / widget workflow

1. External site posts to `/webhooks/*` with **API key** → validated against **`company_integrations`**.
2. Handler creates **ticket** (and may auto-assign per strategy: round-robin, least load, skill match — model fields).
3. Customer may continue on **WebSocket** chat for that ticket.

### Background processing

- **Celery** picks tasks from **Redis** broker; suitable for heavy audit/report paths (see `app/tasks`).

---

## 9. Authentication & Authorization

### Methods

- **JWT** (`HS256`) — `sub` = user UUID, optional `role` in access token payload.
- **Passwords**: **bcrypt** hashing (`passlib`).
- **Integration API keys**: stored as **hash + prefix** on `CompanyIntegration`; raw key presented once (regenerate flow).

### Access control

- **HTTPBearer** dependency **`get_current_user`** loads user from DB and checks `is_active`.
- **`require_roles([...])`** factories enforce **ADMIN / SUPERVISOR / AGENT / VIEWER** combinations per endpoint.
- Webhook routes intentionally **omit JWT** and use **API key** instead.

---

## 10. External Integrations

| Integration | Usage |
|-------------|--------|
| **OpenAI** | Chat/embeddings (config + orchestrator). |
| **Anthropic** | LLM provider in orchestrator. |
| **Groq** | LLM provider. |
| **Ollama** | Local LLM (`OLLAMA_BASE_URL`). |
| **Twilio** | Voice (account SID, tokens, dial, TwiML app); frontend uses **Twilio Voice SDK**. |
| **Sentry** | Optional error monitoring. |

PII handling: configurable **PII masking** utilities (`app/utils/pii_masker.py`) aligned with `PII_ENTITIES` settings.

---

## 11. Deployment & DevOps

### Build / run (typical)

- **Backend**: Python venv, `pip install -r requirements.txt`, `uvicorn app.main:app`, Alembic migrations against PostgreSQL.
- **Frontend**: `npm install`, `npm run build`, `npm start` (or `npm run dev`).
- **Infrastructure**: `docker-compose.yml` starts **only** Postgres + Redis — **application containers are not defined** in that file.

### CI/CD

- **No `.gitlab-ci.yml`** (or equivalent) was found in the repository snapshot; GitLab’s template **README** mentions CI as a future step.

### Hosting

- Not prescribed in repo; defaults assume **localhost** (`BASE_URL`, DB, Redis, Ollama).

---

## 12. Scalability & Performance Considerations

- **Async SQLAlchemy** + connection **pool** (`pool_size`, `max_overflow`, `pool_pre_ping`, `pool_recycle`).
- **Model orchestrator caching** (short TTL) reduces DB reads for AI config.
- **Celery** offloads long tasks; Redis as broker/backend.
- **Rate limiting** exists but is **in-memory** (`RateLimiter`) — not suitable for multi-instance without Redis-backed limits (noted in code comments).
- Horizontal scaling of the API would require **shared session/state** for rate limits and WebSocket stickiness or a shared pub/sub layer (not shown).

---

## 13. Known Limitations / TODOs (from code & config)

- **Default secrets** in `Settings` (`SECRET_KEY`, `JWT_SECRET_KEY`, DB password) — must be overridden in production via environment.
- **CORS** set to **`allow_origins=["*"]`** with **`allow_credentials=False`** in `main.py` — permissive; tighten for production.
- **`TrustedHostMiddleware`** is imported in `main.py` but **not wired** in `create_app()` — verify production host headers separately.
- **`DEBUG`** mode triggers **`init_db()`** at startup — inappropriate for production if it auto-creates schema; prefer Alembic-only migrations.
- **`README.md`** is still the **generic GitLab template** — little product onboarding documentation at repo root.
- Optional **local ML** dependencies in `requirements.txt` are **commented out** (transformers/torch, etc.).

---

## 14. Suggestions for Improvement

1. **Secrets & config**: Enforce `.env` validation in production; fail startup if default keys detected.
2. **CORS & security**: Restrict origins; consider enabling credential flow properly if cookies are ever used.
3. **Rate limiting**: Move to **Redis** (or API gateway) for distributed deployments.
4. **DevOps**: Add **Dockerfile** for API + frontend and a compose stack that runs the full stack; add **GitLab CI** for test/lint/build.
5. **Documentation**: Replace template README with setup (env vars, migrations, seed scripts, Twilio/Ollama notes).
6. **WebSockets**: Document scaling approach (sticky sessions vs. Redis adapter for Socket.IO-style patterns if adopted widely).
7. **Observability**: Expand structured logging + tracing; ensure Sentry release/environment tags.
