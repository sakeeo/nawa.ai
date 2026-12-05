<div align="center">

<img src="docs/images/logo.svg" alt="NAWA.AI: Self-Hosted Enterprise Intelligence" width="400" />

# NAWA.AI

**Private by construction.** Self-hosted enterprise intelligence that turns internal documents and operational databases into cited answers and guarded read-only SQL. Built with Python 3.12, FastAPI, Next.js 16, and PostgreSQL 16 + pgvector. **Zero data egress when offline, zero unguarded SQL, 676 tests passing.**

![Python 3.12](https://img.shields.io/badge/Python-3.12-3776AB?style=flat&logo=python&logoColor=white&labelColor=2F3136)
![FastAPI v0.115+](https://img.shields.io/badge/FastAPI-v0.115+-009688?style=flat&logo=fastapi&logoColor=white&labelColor=2F3136)
![Next.js 16.4](https://img.shields.io/badge/Next.js-16.4.5-111111?style=flat&logo=nextdotjs&logoColor=white&labelColor=2F3136)
![PostgreSQL 16](https://img.shields.io/badge/PostgreSQL-16-336791?style=flat&logo=postgresql&logoColor=white&labelColor=2F3136)
![Tests 676 passed](https://img.shields.io/badge/Tests-676_Passed-3FB950?style=flat&logo=pytest&logoColor=white&labelColor=2F3136)
![mypy 0 errors](https://img.shields.io/badge/mypy-0_Errors-2A6DB2?style=flat&labelColor=2F3136)
![License Apache 2.0](https://img.shields.io/badge/License-Apache_2.0-4B5563?style=flat&labelColor=2F3136)

[Features](#-key-features) • [Architecture](#-architecture) • [Tech Stack](#-tech-stack) • [Quick Start](#-quick-start) • [Operations](#-operations-queue--worker) • [Quality](#-quality-assurance) • [Deployment](#-production-deployment) • [License](#-license)

</div>

---

## ✨ Key Features

Phase 2 ships three intelligence surfaces on one self-hosted monolith; every claim below is enforced in code and measured by the suites in `evals/`.

| Module | Capabilities |
|:---|:---|
| **Knowledge Intelligence (Hybrid RAG)** | An `ARQ` worker extracts PDF, DOCX, TXT, and Markdown, deduplicates by SHA-256, and chunks by heading; `pgvector` HNSW plus `tsvector` GIN fuse through Reciprocal Rank Fusion; answers stream over SSE with inline `[1]` citations and refuse below `RAG_MIN_SIMILARITY=0.60`. |
| **Business Intelligence (Text-to-SQL)** | A validated YAML semantic layer exposes 9 tables and 6 metrics; lexical + embedding schema linking selects relevant tables; `sqlglot` rewrites every query into `GuardedSql`; the executor runs read-only with a 10 s timeout and `LIMIT <= 1000`, then renders ECharts with anomaly notes and number-verified insights. |
| **Identity & Tenancy (4 Roles)** | `admin`, `manager`, `member`, and `viewer` scopes; invite-only onboarding, Argon2id hashing, rotating `HttpOnly` refresh tokens with reuse-chain revocation, double-submit CSRF, and `FORCE ROW LEVEL SECURITY` on every tenant table. |
| **LLM Gateway & Observability** | `LLMGateway` wraps LiteLLM with fallback, `PromptRegistry` serves versioned YAML prompts, `OFFLINE_MODE=true` returns `403` before any socket opens, and Langfuse v3 records latency, tokens, and cost against a daily USD cap. |
| **Evaluation Harness** | `75` RAG questions reach Recall@5 `0.983` and faithfulness `0.996`; `60` SQL questions reach execution accuracy `0.800` while blocking `10/10` dangerous statements; ablation arms live in `evals/experiments.yaml`. |
| **Operations Console (11 Routes)** | Next.js covers setup, login, invites, workspaces, dashboard, knowledge, data sources, data chat, assistant, AI settings, and workspace settings; all API calls pass through a same-origin `/api/v1/*` rewrite with no CORS. |

---

## 🏗️ Architecture

A modular monolith keeps self-hosted deployment to one API image, one worker, and one web image while `import-linter` enforces module boundaries in CI.

```mermaid
flowchart LR
    Actor["Browser / Operator"] --> Web["Next.js 16 Web App<br/>11 routes · same-origin /api/v1 rewrite"]
    Web -->|"HTTPS + CSRF"| API["FastAPI Modular Monolith<br/>core · workspace · intelligence · knowledge · data"]
    API --> PG["PostgreSQL 16 + pgvector<br/>forced RLS · HNSW · tsvector"]
    API --> Redis["Redis 7<br/>ARQ queue · rate limits"]
    API --> Ollama["Ollama<br/>bge-m3 · qwen2.5:7b"]
    API -.->|"optional profile"| Reranker["TEI bge-reranker-v2-m3"]
    API -.->|"optional profile"| Langfuse["Langfuse v3<br/>traces · prompts · cost"]
    API -->|"GuardedSql · read-only tx"| Target["Target PostgreSQL<br/>SELECT-only role"]
    Redis --> Worker["ARQ Worker<br/>max_jobs=2 · 900 s · 3 tries"]
    Worker --> PG
```

- **Tenant isolation below the ORM.** Every tenant table carries `workspace_id` with `ENABLE` and `FORCE ROW LEVEL SECURITY`; the API connects as non-owner `nawa_app` and sets transaction-local `app.workspace_id`, `app.user_id`, and `app.is_admin` per request.
- **Untrusted SQL never reaches the driver.** Only a `sqlglot`-parsed, allowlisted, column-qualified, and re-rendered `GuardedSql` enters `nawa.data.executor`, inside a read-only transaction with `statement_timeout` and a clamped `LIMIT`.
- **Module boundaries fail CI, not production.** `import-linter` analyzes 90 files and 273 dependencies; `Business modules are independent` and `Core does not import business modules` both stay kept with 0 broken contracts.
- **Offline is a code path.** With `OFFLINE_MODE=true`, `LLMGateway` strips external providers before the network call; `make offline-smoke` boots the stack on an internal Docker network and asserts that local inference succeeds while outbound access fails.

---

## 🛠️ Tech Stack

- **Backend:** `Python 3.12`, `FastAPI`, `SQLAlchemy 2` async, `asyncpg`, `Alembic`, `Pydantic Settings`, `Redis 7`, `ARQ`, `sqlglot` 30, `argon2-cffi`, `PyJWT`, `cryptography`/Fernet.
- **AI & Retrieval:** `PostgreSQL 16`, `pgvector` HNSW, `tsvector` GIN, `LiteLLM`, `Ollama` with `bge-m3` embeddings and `qwen2.5:7b`, optional `BAAI/bge-reranker-v2-m3`, `Langfuse v3`.
- **Frontend:** `Next.js 16.4.5`, `React 19.3`, `TypeScript 5`, `Tailwind CSS 4`, `ECharts 6.1`, self-hosted `@fontsource-variable` fonts, `pnpm 11.5`.
- **Quality & Verification:** `pytest` across 72 files, `vitest` across 10 files, `ruff` (lint + format), `mypy --strict`, `import-linter`, `eslint`, `tsc --noEmit`, GitHub Actions `ci.yml` with a `pgvector/pgvector:pg16` service.

---

## 🚀 Quick Start

Requires Docker Compose v2 and GNU Make; the first run builds both images and downloads local model weights.

```bash
git clone https://github.com/sakeeo/nawa.ai.git && cd nawa.ai
cp .env.example .env          # set JWT_SECRET, POSTGRES_*_PASSWORD, DATA_ENCRYPTION_KEY
make dev                      # web :3000, API :8000, Langfuse :3100
docker compose logs api | grep -i "setup token"
```

Open **http://localhost:3000**, then paste the one-time setup token with the first administrator's email and password. Completing setup permanently disables the wizard.

| Surface | Default / Source |
|:---|:---|
| Web app | `http://localhost:3000`; first admin created by the setup wizard |
| API docs | `http://localhost:8000/docs` (OpenAPI) |
| Setup token | one-time value printed in `docker compose logs api` |
| Langfuse | `LANGFUSE_INIT_USER_EMAIL` / `LANGFUSE_INIT_USER_PASSWORD` from `.env` |
| Demo data source | `DEMO_DB_READONLY_USER` / `DEMO_DB_READONLY_PASSWORD`, provisioned by `make seed` |

> ⚠️ `.env.example` ships placeholder credentials. Replace `JWT_SECRET` (≥ 32 chars), `POSTGRES_OWNER_PASSWORD`, `POSTGRES_APP_PASSWORD`, and `DATA_ENCRYPTION_KEY` before exposing the host. The setup token is single-use, and `make seed` creates a SELECT-only role that must never be reused for application writes.

---

## ⚙️ Operations (Queue & Worker)

- **Idempotent ingestion.** `nawa.knowledge.queue.enqueue_ingest` enqueues `ingest_job` on Redis with the document UUID as `_job_id`, so duplicate uploads collapse into one job; the `worker` service runs `arq nawa.worker.WorkerSettings` with `max_jobs=2`, `job_timeout=900`, and `max_tries=3`.
- **Shared upload volume.** API and worker mount the same `uploads` volume; extraction covers `pypdf`, `python-docx`, TXT, and Markdown, bounded by `MAX_UPLOAD_BYTES=20971520` (20 MiB) and `MAX_PDF_PAGES=200`.
- **Backpressure and limits.** Redis backs rate limiting for chat (`CHAT_LIMIT_PER_MINUTE=20`) and data questions (`DATA_ASK_LIMIT_PER_MINUTE=20`); the SQL executor adds `statement_timeout` (10 s) and `lock_timeout` (2 s).
- **Scheduler status.** No cron scheduler ships in Phase 2; recurring intelligence jobs are Phase 4 of the roadmap. Run `make dev-lite` to omit Langfuse and automatic chat-model pulls.

---

## ✅ Quality Assurance

```bash
cd apps/api && uv run pytest -q          # 596 passed, 268 skipped (864 collected; integration needs TEST_DATABASE_OWNER_URL)
cd apps/web && pnpm vitest run           # 10 files, 80 tests passed
cd apps/api && uv run mypy               # Success: no issues found in 90 source files
cd apps/api && uv run lint-imports       # Contracts: 2 kept, 0 broken
cd apps/api && uv run ruff check . ../../seed   # All checks passed!
cd apps/web && pnpm lint && pnpm typecheck      # eslint + next typegen + tsc clean
```

The skipped API tests are PostgreSQL integration suites; CI supplies `TEST_DATABASE_OWNER_URL` and runs them against `pgvector/pgvector:pg16`. Measured results: RAG Recall@5 `0.983`, faithfulness `0.996`, refusal `1.000`, injection resistance `1.000`; SQL execution accuracy `0.800`, valid SQL `1.000`, dangerous queries blocked `10/10`. Reports: [RAG evaluation](docs/evaluation-report.md) and [Text-to-SQL evaluation](docs/evaluation-report-sql.md).

---

## 📦 Production Deployment

Compose is the deployment unit: `api`, `worker`, `web`, `postgres`, and `redis`, with `langfuse`, `reranker`, and `local-llm` as optional profiles.

```bash
docker compose build          # API image needs the named `seed` build context
docker compose up -d
make offline-smoke            # air-gapped acceptance: local inference works, outbound fails
```

- **Single origin.** Next.js rewrites `/api/v1/*` to the API, so the browser never needs CORS and CSRF stays double-submit.
- **Least-privilege database.** Migrations use `DATABASE_OWNER_URL`; runtime queries use `nawa_app`, which cannot bypass RLS.
- **Secrets stay in `.env`.** Creating a data source fails with `503` when `DATA_ENCRYPTION_KEY` is unset; data-source passwords are Fernet-encrypted at rest and never returned by the API.
- **Release gate.** Run `make lint`, the full test suites, `make offline-smoke`, and [docs/RELEASE_CHECKLIST.md](docs/RELEASE_CHECKLIST.md) before merging a phase. Architecture and design references: [docs/architecture.md](docs/architecture.md), [docs/design-system.md](docs/design-system.md), [ADRs](docs/adr/), [WORKFLOW.md](docs/WORKFLOW.md), [seed/README.md](seed/README.md).

---

## 📄 License

Released under the [Apache License 2.0](LICENSE). Commercial use, modification, and distribution are permitted provided copyright and license notices are retained; the license includes an express patent grant and is provided without warranty.

---
