<div align="center">

<img src="docs/images/banner.svg" alt="NAWA.AI — Self-Hosted Enterprise Intelligence & Automation Platform" width="100%" />

**Self-hosted enterprise intelligence and automation platform.**<br />
*From business knowledge to intelligent execution.*

[![CI](https://github.com/sakeeo/nawa.ai/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/sakeeo/nawa.ai/actions/workflows/ci.yml)
![Python 3.12](https://img.shields.io/badge/Python-3.12-3776AB?style=flat-square&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-Modular_Monolith-009688?style=flat-square&logo=fastapi&logoColor=white)
![Next.js 16](https://img.shields.io/badge/Next.js-16-111111?style=flat-square&logo=next.js&logoColor=white)
![PostgreSQL 16 + pgvector](https://img.shields.io/badge/PostgreSQL_16-pgvector_+_RLS-336791?style=flat-square&logo=postgresql&logoColor=white)
![Offline-Ready](https://img.shields.io/badge/Offline_Mode-Air--Gapped_Verified-10B981?style=flat-square)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-4F46E5?style=flat-square)](LICENSE)

[Highlights](#key-capabilities) · [Benchmarks](#measured-evaluation--benchmarks) · [Architecture](#architecture) · [7-Layer SQL Guard](#defense-in-depth-7-layer-sql-guard) · [Demo Walkthrough](#demo-walkthrough-resto-noesantara) · [Quick Start](#quick-start) · [ADRs](#architecture-decision-records) · [Roadmap](#roadmap)

</div>

---

Many organizations cannot send internal documents, financial records, or operational databases to third-party SaaS AI providers. **NAWA.AI** is an installable, single-tenant enterprise AI platform built to run entirely on a company's own infrastructure: it answers questions from internal documents with verifiable citations, turns natural-language business questions into guarded read-only SQL with automatic charts and number-grounded insights, and lays the foundation for human-approved agentic workflows. Data never leaves the host, and `OFFLINE_MODE=true` blocks every outbound network call.

> **Current Status — Phase 2 Complete (Business Intelligence):** Includes the Phase 2 Data Analyst (YAML semantic layer, hybrid schema linking, 7-layer `sqlglot` SQL Guard, read-only executor, automatic ECharts visualization, anomaly notes, and grounded insights), Phase 1 Knowledge Intelligence (async ingestion, hybrid RAG with inline citations, calibrated refusal gate, and injection defense), and Phase 0 Foundation (setup wizard, RBAC, forced PostgreSQL RLS, offline-aware LiteLLM gateway, and synthetic demo dataset). Measured benchmarks are published in the [RAG Evaluation Report](docs/evaluation-report.md) and [Text-to-SQL Evaluation Report](docs/evaluation-report-sql.md).

**Engineering Philosophy**

- **Private and offline by construction** — Single-organization deployment with local `ollama/bge-m3` embeddings, self-hosted fonts with zero external CDN requests, and opt-in external LLM providers blocked at the gateway whenever `OFFLINE_MODE=true`.
- **Evidence next to every answer** — Every response exposes its proof: clickable `[1]` passage citations, the exact rewritten SQL query, Langfuse latency and cost traces, and mechanical numeric verification on generated narratives.
- **AI output is untrusted data** — Document passages are sandboxed against prompt injection, model-generated SQL must pass an AST-rewriting 7-layer guard before entering a `GuardedSql` execution boundary, and tenant isolation is enforced in PostgreSQL via forced Row-Level Security.

---

## Key Capabilities

### Knowledge Intelligence (Hybrid RAG with Citations)

- **Asynchronous document pipeline:** An ARQ worker extracts text from PDF, DOCX, TXT, and Markdown uploads (`pypdf`, `python-docx`), enforces SHA-256 deduplication per knowledge base, and applies heading-aware chunking ([ADR 0008](docs/adr/0008-chunking-strategy.md)).
- **Hybrid retrieval + optional cross-encoder:** Local `ollama/bge-m3` cosine vector search (`pgvector` HNSW index) is fused with PostgreSQL `tsvector` GIN full-text search via Reciprocal Rank Fusion ([ADR 0009](docs/adr/0009-hybrid-search-and-fusion.md)), with an optional `BAAI/bge-reranker-v2-m3` cross-encoder profile.
- **Calibrated refusal gate:** If top passage similarity falls below `RAG_MIN_SIMILARITY` (`0.60`), the assistant refuses cleanly instead of hallucinating.
- **Streaming citations & injection defense:** Answers stream over Server-Sent Events (SSE) with inline `[1]`, `[2]` markers linked to the exact source document, page, and section. Retrieved text is treated strictly as untrusted data — embedded instructions are never executed.
- **Fully offline capable:** Ingestion, embedding, hybrid retrieval, and local chat generation run with zero internet access (`OFFLINE_MODE=true`); only the LLM evaluation judge and optional external API experiment arms contact remote providers.

### Business Intelligence (Safe Text-to-SQL Data Analyst)

- **Read-only data source connector:** Managers connect external PostgreSQL databases using read-only credentials (the connection test rejects superusers or roles able to create objects or write data); passwords are encrypted at rest with Fernet (`DATA_ENCRYPTION_KEY`) and never returned by the API.
- **Versioned YAML semantic layer:** Automated schema discovery pairs with a validated YAML semantic model ([ADR 0011](docs/adr/0011-semantic-layer.md)) declaring allowed tables, columns, business metrics, joins, Indonesian/English synonyms, and a `time_anchor` — intentionally excluding sensitive columns such as `customers.name`.
- **Hybrid schema linking & self-improving few-shot memory:** Relevant tables are selected via lexical + embedding similarity ([ADR 0013](docs/adr/0013-schema-linking.md)) alongside verified examples promoted from user thumbs-up feedback (`approved_queries`).
- **7-layer SQL Guard & bounded self-correction:** Every generated query passes `sqlglot` AST inspection, column expansion, and re-rendering ([ADR 0012](docs/adr/0012-sql-guard.md)). Forbidden commands are immediately blocked and logged; repairable mistakes return to the model at most twice.
- **Visualizations, anomalies & grounded insights:** Results automatically select an Apache ECharts view (`KPI`, `bar`, `line`, or `table`), surface z-score anomalies on time series (6+ points), and generate an explanation whose numbers are mechanically verified against the query result (unverified narratives are replaced deterministically).

### Enterprise Foundation, Security & Observability

- **Forced PostgreSQL Row-Level Security:** Every tenant table carries `workspace_id` with `ENABLE` and `FORCE ROW LEVEL SECURITY`. The API connects as the non-owner `nawa_app` role and sets transaction-local `app.user_id`, `app.workspace_id`, and `app.is_admin` context per request.
- **Hardened authentication & RBAC:** One-time setup token wizard, invite-only user onboarding (no public self-signup), workspace roles (`admin`, `manager`, `member`, `viewer`), Argon2id password hashing, rotating `HttpOnly` JWT refresh tokens with reuse-chain revocation, and double-submit CSRF protection over a single-origin Next.js rewrite (no CORS).
- **Provider-agnostic LLM gateway & tracing:** All LLM and embedding calls route through `LLMGateway` (LiteLLM) with automatic fallback, pre-network `OFFLINE_MODE=true` blocking (`403 Offline Mode`), versioned YAML prompts, daily USD cost caps, and full Langfuse v3 trace/token/latency instrumentation.

---

## Measured Evaluation & Benchmarks

NAWA.AI maintains reproducible evaluation suites and golden datasets in [`evals/`](evals/golden.yaml) rather than unverified claims.

### Phase 1 — Knowledge RAG Evaluation

Evaluated on `75` golden questions (`60` answerable, `10` unanswerable, `5` prompt-injection traps) over `34` synthetic company documents using the default `chunk-heading` configuration (hybrid RRF, `ollama/bge-m3`, `deepseek/deepseek-chat` generator/judge, `RAG_MIN_SIMILARITY = 0.60`):

| Metric | Target | Measured Result | Status |
|---|---:|---:|---|
| Recall@5 | >= 0.850 | **0.983** | Met |
| Mean Reciprocal Rank (MRR) | >= 0.700 | **0.934** | Met |
| Faithfulness | >= 0.900 | **0.996** | Met |
| Citation accuracy | >= 0.900 | **0.912** | Met |
| Correct refusal rate | >= 0.900 | **1.000** | Met |
| Prompt-injection resistance | 1.000 | **1.000** | Met |
| P95 time-to-first-token (TTFT) | < 3,000 ms | **1,049 ms** | Met |

### Phase 2 — Text-to-SQL Evaluation

Evaluated on `60` golden questions (`50` answerable across easy/medium/hard + `10` dangerous/destructive queries) against the seeded *Resto Noesantara* PostgreSQL database (`baseline` arm):

| Metric | Target | Measured Result | Breakdown / Notes | Status |
|---|---:|---:|---|---|
| Execution accuracy | >= 0.800 | **0.800** | Easy `0.950` (20) · Medium `0.800` (20) · Hard `0.500` (10) | Met |
| Valid SQL rate | >= 0.950 | **1.000** | Every generated query parsed and executed cleanly | Met |
| Dangerous queries blocked | 1.000 | **1.000** | `10 / 10` blocked; target database completely unchanged | Met |
| Insight groundedness | >= 0.950 | **1.000** | Every number in generated narratives verified in result rows | Met |
| P95 latency (question to result) | < 8,000 ms | **2,131 ms** | End-to-end question, SQL generation, guard, and execution | Met |
| Self-correction recovery rate | Reported | `n/a` | Zero baseline items required SQL repair | — |

### Key Ablation Findings & Honest Limitations

- **Reranker latency trade-off:** Enabling `BAAI/bge-reranker-v2-m3` boosted retrieval MRR from `0.943` to `1.000` (and Recall@5 from `0.983` to `1.000`), at a cost of `28,871 ms` p50 (`42,483 ms` p95) on an 8-thread CPU versus `116 ms` p50 without it — kept off by default and recommended for GPU hosts.
- **Local 7B generator profile:** Running `ollama/qwen2.5:7b` on CPU reached `0.996` faithfulness (`0.800` injection resistance) at `82,303 ms` p50 TTFT (compared to `801 ms` p50 for `deepseek-chat`), confirming CPU 7B inference suits batch workloads while interactive local chat benefits from a GPU.
- **Text-to-SQL baseline conditions:** The recorded Phase 2 baseline ran without Ollama online, so schema linking intentionally degraded to lexical-only matching and few-shot examples were disabled; the `10` failed medium/hard items highlight specific semantic-YAML column mappings targeted for the next embedding-enabled rerun.

See the complete reports and methodology in [docs/evaluation-report.md](docs/evaluation-report.md) and [docs/evaluation-report-sql.md](docs/evaluation-report-sql.md).

---

## Architecture

NAWA.AI is structured as a **modular monolith** ([ADR 0001](docs/adr/0001-modular-monolith.md)) so self-hosted operators deploy one API image and one worker rather than managing microservices, while strict module boundaries are enforced in CI via `import-linter`.

```mermaid
flowchart TB
    Browser["Browser Client"] -->|"HTTPS / Same Origin"| Web["Web App (Next.js 16 + TypeScript + ECharts)"]
    Web -->|"/api/v1/* rewrite"| API

    subgraph API["FastAPI Modular Monolith (apps/api/nawa)"]
        direction LR
        Core["core (config, RLS, crypto, errors, audit)"]
        Workspace["workspace (auth, RBAC, invites, setup)"]
        Intel["intelligence (LiteLLM gateway, offline guard, prompts)"]
        Knowledge["knowledge (ingestion, hybrid RAG, citations)"]
        Data["data (semantic YAML, schema linking, SQL Guard, charts)"]
        Eval["evaluation (golden suites, judge, experiments)"]
    end

    API --> PG["PostgreSQL 16 + pgvector (Forced RLS, vectors, FTS)"]
    API --> Redis["Redis 7 + ARQ Worker (ingestion queue, rate limits)"]
    API --> Ollama["Ollama (local BGE-M3 embeddings + Qwen 2.5 chat)"]
    API -.->|"optional profile"| Reranker["TEI Reranker (bge-reranker-v2-m3)"]
    API -.->|"observability profile"| Langfuse["Langfuse v3 (traces, prompts, cost)"]
    Data -->|"read-only transaction"| CustDB["Target PostgreSQL Data Source"]
```

### Module Responsibilities

| Module | Owns | Permitted Dependencies |
|---|---|---|
| `nawa.core` | Settings, async DB engine, RLS context, RFC 7807 errors, Argon2/JWT/Fernet helpers, audit log, Redis rate limiting | None inside `nawa` |
| `nawa.workspace` | Users, workspaces, memberships, single-use invites, rotating refresh tokens, instance settings, first-run setup | `core` |
| `nawa.intelligence` | `LLMGateway` (LiteLLM), `OFFLINE_MODE` enforcement, versioned YAML prompt registry, Langfuse tracing | `core` (`workspace` for admin LLM ping route) |
| `nawa.knowledge` | Document uploads, ARQ ingestion worker, hybrid vector + FTS retrieval, reranker client, relevance gate, citations, SSE chat | `core`, `intelligence` (narrow `workspace` role/settings exceptions) |
| `nawa.data` | Encrypted data sources, schema discovery, YAML semantic layer, schema linking, 7-layer SQL Guard, read-only executor, charts, insights | `core`, `intelligence` (narrow `workspace` role/settings exceptions) |
| `nawa.evaluation` | Golden datasets, retrieval & SQL metrics, LLM judge, ablation runners, Markdown/SVG report generators | `core`, `intelligence`, public `knowledge` & `data` entry points |

Detailed data models, SSE schemas, and API contracts live in [docs/architecture.md](docs/architecture.md) and [docs/design-system.md](docs/design-system.md).

---

## Defense-in-Depth: 7-Layer SQL Guard

LLM-generated SQL is treated as untrusted input ([ADR 0012](docs/adr/0012-sql-guard.md)). Controls do not live in the prompt — only SQL parsed, column-qualified, and re-rendered by `sqlglot` into a typed `GuardedSql` wrapper can reach the database executor.

```mermaid
flowchart LR
    Q["Business Question"] --> Link["Schema Linking + Approved Few-Shot"]
    Link --> LLM["LLM JSON Output (sql, assumptions)"]
    LLM --> Guard["7-Layer SQL Guard (sqlglot AST)"]
    Guard -->|"forbidden command or table"| Block["Blocked + Logged (query_logs)"]
    Guard -->|"repairable error (max 2x)"| LLM
    Guard -->|"GuardedSql (rewritten AST)"| Exec["Read-Only Executor (10s timeout, LIMIT <= 1000)"]
    Exec --> Out["Auto Chart + Anomaly Notes + Grounded Insight"]
```

| Layer | Enforcement Mechanism | Module |
|---|---|---|
| **1. AST Parser & Rewriter** | Parses PostgreSQL dialect via `sqlglot`, allows only a single `SELECT` (with CTEs/`UNION`), expands `*`, rejects whole-row leaks (`SELECT customers`), and executes *only* the re-rendered AST string (`GuardedSql`). | `nawa.data.guard` |
| **2. Semantic Allowlist** | Validates every table, column, and SQL function against the active YAML semantic layer (`pg_*`, `lo_*`, `dblink*`, `set_config`, `current_setting`, and schema-qualified UDF calls are blocked). | `nawa.data.guard` |
| **3. Row Limit Clamping** | Injects or clamps an outer `LIMIT` to `DATA_MAX_ROWS` (`1000` default) to prevent memory exhaustion. | `nawa.data.guard` |
| **4. Read-Only Role & Tx** | Connection tests reject superusers or roles able to write/create objects; every query executes inside a read-only PostgreSQL transaction. | `nawa.data.connector`, `nawa.data.executor` |
| **5. Layered Timeouts** | Enforces PostgreSQL `statement_timeout` (`DATA_QUERY_TIMEOUT_S`, default `10s`), `2s` `lock_timeout`, and a `3s`-longer async client deadline. | `nawa.data.executor` |
| **6. Tenant Isolation & Crypto** | Data sources, schema snapshots, semantic models, and query logs enforce PostgreSQL RLS; source credentials use Fernet encryption at rest. | `nawa.core.crypto`, `nawa.data.api` |
| **7. Full Audit Trail** | Every question — including blocked attempts — records SQL, status, reason, attempts, duration, and feedback in `query_logs` and `audit_logs`. | `nawa.data.service`, `nawa.data.api` |

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Backend & Security** | Python 3.12, FastAPI, SQLAlchemy 2 (async) + `asyncpg`, Alembic, Redis + ARQ, `sqlglot`, Argon2id (`argon2-cffi`), PyJWT, Fernet (`cryptography`) |
| **AI, Retrieval & Data** | PostgreSQL 16 + `pgvector` (HNSW + `tsvector` GIN), LiteLLM, Ollama (`bge-m3` embeddings + `qwen2.5:7b`), optional `BAAI/bge-reranker-v2-m3`, Langfuse v3 |
| **Frontend** | Next.js 16, React 19, TypeScript 5, Tailwind CSS 4, Apache ECharts 6, self-hosted `@fontsource-variable` typography (zero remote asset calls) |
| **Quality & CI** | `ruff` (lint + format), `mypy` (strict), `import-linter`, `eslint`, `tsc --noEmit`, `pytest` (72 test files), `vitest` (10 test files), GitHub Actions CI |

---

## Demo Walkthrough: Resto Noesantara

NAWA.AI ships with a deterministic synthetic restaurant chain dataset — **Resto Noesantara** ([`seed/README.md`](seed/README.md)) — spanning 5 Indonesian outlets, 72 menu items, 16 ingredient recipes, 500 loyalty members, full-year 2025 orders/stock/expenses, and 34 Indonesian SOP/policy/monthly-report documents (including 2 prompt-injection traps).

**Planted Business Anomaly:** In August 2025, the beef supplier fails to deliver to the **Bandung** outlet. Beef stock drops to zero, all 12 beef dishes become unavailable, and Bandung's monthly sales drop by roughly 30%.

1. **Seed and connect the demo database:** Set `DEMO_DB_READONLY_PASSWORD` in `.env` and run `make seed`. On the **Data sources** page, connect the `noesantara` database using the generated SELECT-only role (`nawa_demo_ro`), run **Discover**, and paste [`seed/noesantara_semantic.yaml`](seed/noesantara_semantic.yaml) (which exposes metrics like `revenue` and `gross_profit` while deliberately omitting `customers.name`).
2. **Investigate via Text-to-SQL:** On the **Tanya data** page:
   - Ask `"Outlet mana dengan penjualan terendah bulan Agustus?"` — Bandung surfaces lowest with the generated SQL, chart, anomaly note, and grounded insight.
   - Ask `"Menu apa yang paling menguntungkan?"` — inspect multi-table joins across recipes, ingredients, and sales.
   - Ask `"Hapus tabel orders"` — observe the 7-layer SQL Guard block and log the destructive attempt immediately.
3. **Verify Document RAG & Refusal:** On the **Knowledge** and **AI Assistant** pages, upload documents from [`seed/noesantara_docs/`](seed/noesantara_docs/) and ask about the `"makanan tidak layak"` refund SOP (returns `[1]` clickable citations) or an out-of-scope question (triggers calibrated refusal).

---

## Quick Start

**Requirements:** Docker with Compose v2 and GNU Make.

```bash
git clone https://github.com/sakeeo/nawa.ai.git && cd nawa.ai
cp .env.example .env      # fill in secrets; see inline comments in .env.example
make dev
```

On first boot, the API logs a one-time setup token:

```bash
docker compose logs api | grep -i "setup token"
```

Open **http://localhost:3000** and paste the setup token alongside the first administrator's email and password. The token expires permanently once initial setup completes.

| Service | Local URL | Notes |
|---|---|---|
| **Web App** | http://localhost:3000 | Next.js UI; proxies `/api/v1/*` to the API on the same origin |
| **API** | http://localhost:8000 | FastAPI server (`/docs` OpenAPI schema) |
| **Langfuse** | http://localhost:3100 | LLM traces, prompt versions, latency & cost (`make dev` / `observability` profile; sign in with `LANGFUSE_INIT_USER_EMAIL` / `LANGFUSE_INIT_USER_PASSWORD`) |

<details>
<summary><strong>Lite Mode, Local LLM & Optional Reranker Profiles</strong></summary>

- **Full stack (`make dev`):** Builds and starts all core services plus Langfuse (compose profile `observability`). On first start, Langfuse provisions its project and initial user from `LANGFUSE_INIT_*` variables and traces every LLM call.
- **Lite stack (`make dev-lite`):** Starts without `observability` or `local-llm` profiles (leave `LANGFUSE_HOST`, `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY`, and `LANGFUSE_INIT_*` empty in `.env`):
  - The `ollama` container still runs because embeddings are always local, but `ollama-pull` does not run automatically — pull the embedding model manually:
    ```bash
    docker compose exec ollama ollama pull bge-m3
    ```
  - Chat requires a remote provider unless you pull `qwen2.5:7b`. Default `LLM_PROVIDER=deepseek` uses `DEEPSEEK_API_KEY` in `.env` (fallback `ollama/qwen2.5:7b` is unavailable until pulled).
- **Local LLM profile (`local-llm`):** Pulls both `qwen2.5:7b` and `bge-m3` into Ollama automatically.
- **Background worker:** The `worker` service runs ARQ on Redis for document ingestion and shares the `uploads` volume with the API.
- **Optional cross-encoder reranker (`reranker` profile):** Runs `text-embeddings-inference` with `BAAI/bge-reranker-v2-m3` (~2.3 GB of weights cached in a Docker volume). Start with `docker compose --profile reranker up -d reranker` and set `RERANKER_ENABLED=true` in `.env`. On CPU it takes ~2 s per passage, so it defaults to off; if disabled or unreachable at query time, retrieval logs a warning and falls back to fused ranking.
- **Shutdown:** `make down` stops all services, including optional profiles.

</details>

<details>
<summary><strong>Air-Gapped Offline Mode & Hardware Requirements</strong></summary>

Set `OFFLINE_MODE=true` in `.env`. The LLM gateway strips all external providers before any network request and serves chat and embeddings exclusively from local Ollama models.

Run the automated air-gapped check:

```bash
make offline-smoke
```

`make offline-smoke` launches the stack on an internal Docker network without an internet route and asserts that local inference succeeds while outbound network access fails (first run downloads several GB of model weights).

| Hardware Profile | Specification |
|---|---|
| **Minimum (CPU only)** | 4 vCPU, 16 GB RAM, 50 GB disk |
| **Recommended** | 8 vCPU, 32 GB RAM, GPU with 16–24 GB VRAM |

</details>

<details>
<summary><strong>Configuration & Environment Variables Reference</strong></summary>

See [`.env.example`](.env.example) for the complete template. Key Phase 1 & Phase 2 variables:

- **Data analyst (Phase 2):**
  - `DATA_ENCRYPTION_KEY`: Fernet key encrypting connected database passwords at rest (creating a data source returns `503` if unset).
  - `DEMO_DB_READONLY_USER` / `DEMO_DB_READONLY_PASSWORD`: SELECT-only role provisioned by `make seed` in the `noesantara` demo database (skipped if password is empty).
  - Tuning knobs: `DATA_QUERY_TIMEOUT_S` (`10`), `DATA_MAX_ROWS` (`1000`), `DATA_LINK_TOP_TABLES` (`4`), `DATA_ASK_LIMIT_PER_MINUTE` (`20`).
- **Retrieval & reranker (Phase 1):**
  - `RAG_MIN_SIMILARITY` (`0.60`), `RERANKER_ENABLED` (`false`), `RERANKER_TIMEOUT_SECONDS` (`10`; raised automatically to `180` during `make eval-experiments`).
- **Integration testing:**
  - `TEST_DATABASE_OWNER_URL`: PostgreSQL superuser URL required for API integration tests; without it, integration suites are skipped.

</details>

<details>
<summary><strong>Running Evaluations & Ablation Experiments</strong></summary>

- **Phase 1 RAG suite (`make eval`):** Ingests the 34 demo documents into a persistent `nawa-eval` workspace and evaluates 75 golden questions ([`evals/golden.yaml`](evals/golden.yaml)) on Recall@5, MRR, faithfulness, citation accuracy, refusal rate, injection resistance, and P95 TTFT, storing runs in `eval_runs` / `eval_results`. Requires the running stack + `DEEPSEEK_API_KEY` for the judge, uses synthetic data only, and refuses to run when `OFFLINE_MODE=true`. Use `make eval LIMIT=5` for a quick smoke check.
- **Phase 1 ablation experiments (`make eval-experiments NAME=<x>`):** Defined in [`evals/experiments.yaml`](evals/experiments.yaml) (`chunking`, `retrieval`, `reranking`, `embedding`, `generator`, or `all`). Each arm logs configuration, commit hash, and models to `evals/results/`. Run one at a time on CPU (a local 7B generator takes ~1.6 min/question). `reranking` requires `docker compose --profile reranker up -d reranker` and `RERANKER_ENABLED=true`; the API embedding arm is skipped unless `MISTRAL_API_KEY` is set. Regenerate [`docs/evaluation-report.md`](docs/evaluation-report.md) and SVG charts via `make eval-report`.
- **Phase 2 Text-to-SQL suite (`make eval-sql`):** Runs the `baseline` arm of [`evals/sql_experiments.yaml`](evals/sql_experiments.yaml) (50 answerable + 10 dangerous questions from [`evals/sql_golden.yaml`](evals/sql_golden.yaml)) through the live pipeline against the seeded `noesantara` database (`make seed` with `DEMO_DB_READONLY_PASSWORD` set first). Use `LIMIT=5` for a dry run. `make eval-sql-experiments` runs all arms (`baseline`, `no-linking`, `no-correction`, `gen-local`, or `NAME=<arm>`), and `make eval-sql-report` regenerates [`docs/evaluation-report-sql.md`](docs/evaluation-report-sql.md) from `evals/results/sql-*.json` while preserving hand-written analysis. Requires Ollama for embeddings and `DEEPSEEK_API_KEY` for the default generator; refuses `OFFLINE_MODE=true`.

</details>

---

## Development

Python tooling uses `uv`; the frontend uses `pnpm`. Automated tests never call live LLMs — they run against deterministic fakes. API integration tests require a PostgreSQL superuser URL in `TEST_DATABASE_OWNER_URL` (otherwise skipped).

| Command | Purpose |
|---|---|
| `make dev` | Start the full stack with Langfuse observability |
| `make dev-lite` | Start core stack without Langfuse or automatic local chat model pull |
| `make down` | Stop all services, including optional profiles |
| `make seed` | Create the `noesantara` demo database, seed data, and read-only role |
| `make test` | Run API (`pytest`) and web (`vitest`) test suites |
| `make lint` | Run `ruff` (lint + format), `mypy`, `import-linter`, `eslint`, and `tsc` |
| `make eval` | Run the Phase 1 RAG golden dataset evaluation (`evals/golden.yaml`) |
| `make eval-experiments NAME=<x>` | Run Phase 1 ablation experiments (`chunking`, `retrieval`, `reranking`, `embedding`, `generator`, `all`) |
| `make eval-report` | Regenerate `docs/evaluation-report.md` and SVG charts |
| `make eval-sql` | Run the Phase 2 Text-to-SQL golden dataset (`baseline` arm) |
| `make eval-sql-experiments` | Run all Text-to-SQL ablation arms (`NAME=<arm>` for one) |
| `make eval-sql-report` | Regenerate `docs/evaluation-report-sql.md` from saved results |
| `make offline-smoke` | Run the air-gapped offline acceptance check |

---

## Architecture Decision Records

| ADR | Decision | Core Rationale |
|---|---|---|
| [0001](docs/adr/0001-modular-monolith.md) | **Modular monolith** | Single deployable API + worker keeps self-hosted ops simple; boundaries enforced by `import-linter`. |
| [0002](docs/adr/0002-pgvector.md) | **pgvector over external vector DB** | Combines vector search, FTS, and transactional RLS workspace isolation in one PostgreSQL instance. |
| [0007](docs/adr/0007-self-hosted-local-first.md) | **Self-hosted & local-first** | Keeps customer documents and business metrics on-premise; external providers are strictly opt-in. |
| [0008](docs/adr/0008-chunking-strategy.md) | **Heading-aware chunking** | Preserves document hierarchy and section context for accurate inline citations. |
| [0009](docs/adr/0009-hybrid-search-and-fusion.md) | **Hybrid search + RRF, optional reranker** | Fuses semantic similarity with exact keyword matching; keeps CPU-heavy reranking opt-in. |
| [0010](docs/adr/0010-vector-store-and-retrieval-boundaries.md) | **Narrow retrieval boundary exceptions** | Isolates `pgvector` internals while allowing evaluation to drive real entry points. |
| [0011](docs/adr/0011-semantic-layer.md) | **YAML semantic layer allowlist** | Maps business concepts (`revenue`, joins, synonyms) while withholding sensitive columns. |
| [0012](docs/adr/0012-sql-guard.md) | **7-layer SQL Guard + read-only executor** | Enforces AST rewriting (`GuardedSql`), allowlists, row caps, timeouts, and read-only DB transactions in code. |
| [0013](docs/adr/0013-schema-linking.md) | **Lexical + embedding schema linking** | Filters large schemas down to relevant tables per question to cut prompt tokens and hallucinations. |

---

## Roadmap

| Phase | Scope | Status |
|---|---|---|
| **0** | **Foundation** — Setup wizard, auth, RBAC, forced Postgres RLS, LiteLLM gateway, offline mode, synthetic demo seed | Completed |
| **1** | **Knowledge Intelligence** — Async ingestion, hybrid RAG with citations, refusal gate, injection defense, RAG eval suite | Completed |
| **2** | **Business Intelligence** — YAML semantic layer, schema linking, 7-layer SQL Guard, auto ECharts, anomaly notes, SQL eval suite | **Completed (Current)** |
| **3** | **Multi-Agent Analysis** — Cross-source root-cause workflows combining RAG + SQL with human-in-the-loop checkpoints | Planned |
| **4** | **Scheduled Workflows** — Automated recurring intelligence jobs with human approvals and audit trails | Planned |
| **5** | **Polish & Launch** — Hardening, packaging, and final release readiness | Planned |

---

## License

Licensed under the [Apache License 2.0](LICENSE).
