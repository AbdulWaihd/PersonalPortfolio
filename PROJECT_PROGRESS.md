# PROJECT_PROGRESS.md

- **Last Updated:** 2026-12-30
- **Current Phase:** Feature-Based Implementation (Accelerated Strategy — 1 Feature / Chat)
- **Current Branch:** `main` (root commit `f21fec5`; Feature 01 files currently uncommitted)
- **Git Identity:** Local-only `Sheikh Abdul Wahid <sheikhwahid2002@gmail.com>` (company `codestrix.in` untouched; no remote configured/pushed yet)

## Completed Features
- **Feature 00 — Project Foundation & Local PostgreSQL Docker** *(Committed: `f21fec5`)*
  - Locked docs (`docs/01–12`), `.gitignore`, `.env.example`, local gitignored `.env` (random generated secrets), `docker-compose.yml` running `portfolio-db` (`postgres:16-alpine`, named volume `pg_data`, `pg_isready` healthcheck).
- **Feature 01 — PostgreSQL 3NF Schema, Honest Seed Data & Verified SQL Query Layer** *(Implemented & Verified — Ready to Commit)*
  - Created `sql/01_schema.sql` (11 tables, constraints, `TIMESTAMPTZ`, `ON DELETE CASCADE`/`RESTRICT`, partial outbox index, reverse-lookup index `idx_project_technologies_tech_id`).
  - Created `sql/02_seed.sql` (idempotent `ON CONFLICT DO NOTHING`; 21 technologies, 5 projects [3 featured + 2 archive], 18 links, 1 settings row `id=1`, 1 internship, 1 education; zero fabricated URLs/stats/dates).
  - Created `sql/03_queries.sql` (`LEFT JOIN` + `ARRAY_AGG`, reverse tech filter, `GROUP BY` + `HAVING`, settings snapshot, `EXPLAIN ANALYZE`).
  - Verified live on `portfolio-db`: idempotency pass (0 duplicates on run 2), `EXPLAIN ANALYZE` hit `idx_project_technologies_tech_id` (`0.037 ms`), and **6/6 constraint tests passed** (rolled back cleanly).

## Important File References
- `docs/01-requirements.md` — Product vision, personas, FR-01..09, NFRs, YAGNI scope
- `docs/02-system-design.md` — 100/10k/1M scaling, request lifecycle, security & Outbox extension
- `docs/03-architecture.md` — Modular monolith HLD/LLD, folder structure, `ADR-001`..`ADR-005`
- `docs/04-database-design.md` — ER diagram, constraints, indexes, nullable date honesty note
- `docs/05-api-contract.md` — `/api/v1` public/auth/admin/internal microservice contract + `ProblemDetails`
- `docs/06-ui-ux-design.md` — Locked **Direction D v3 + Real Three.js 3D source (`Wahid-Interactive-Source.zip`)**
- `docker-compose.yml` — `portfolio-db` service (PostgreSQL 16 Alpine, `pg_data` volume)
- `sql/01_schema.sql`, `sql/02_seed.sql`, `sql/03_queries.sql` — Verified DB layer

## Architecture Decisions (Locked)
- `ADR-001`: ASP.NET Core 10 (LTS) Modular Monolith (`Portfolio`, `Contact`, `Settings`, thin `Auth`) in prod + separate `Notification.Service` Docker container for Microservices Lab.
- `ADR-002`: Same-origin `/api/*` Cloudflare Pages proxy + single-owner Cookie Auth (`HttpOnly; Secure; SameSite=Lax`) + CSRF + rate limits.
- `ADR-003`: Single persistent Three.js WebGL stage (from `Wahid-Interactive-Source.zip` — separate cacheable `public/audio/intro.mp3`, React lifecycle wrapper).
- `ADR-004`: Hybrid static fallback + live PostgreSQL API (cold-start mitigation on \$0 Render/Neon).
- `ADR-005`: `/api/v1/` path versioning + RFC 7807 `ProblemDetails`.

## Environment & Testing Status
- Installed on macOS `arm64`: `git 2.54.0`, `node v22.23.2`, `npm 10.9.8`, `.NET SDK 10.0.400` (LTS) & `8.0.424`, `psql 16.16`, `Docker Desktop` (running).
- `portfolio-db`: Up and `(healthy)` on `localhost:5432` (`PostgreSQL 16.16 on aarch64-unknown-linux-musl`).
- Feature 01 tests: Schema Run 1 & Run 2 OK; Seed idempotency OK; Reference queries OK; `EXPLAIN ANALYZE` OK; 6/6 constraint tests OK.

## Known Issues / Pending Owner Content TODOs
- Unverified tech-tag assignments on `multi-llm-rag-nli-verification` (`FastAPI`), `ai-virtual-companion`, and `dr-crop` — confirm or edit via Admin later.
- Missing real data left `NULL`/`TODO`: company name & dates for internship, degree dates, GitHub/live demo URLs, resume PDF, certifications, public links.
- No remote GitHub repository created/linked yet (must push to personal account `sheikhwahid2002@gmail.com`).
- `Wahid-Interactive-Source.zip` is extracted in conversation scratch (`.../scratch/wahid_src`) and **not yet copied into `frontend/`**.
- Unverified learning check-ins from earlier chats: why `Admin` isn't a separate module, Outbox at-least-once/idempotency, Docker parity vs. native macOS.

## Pending Features (Ordered)
- **Feature 02 (NEXT):** ASP.NET Core 10 Modular Monolith Skeleton + PostgreSQL Read API (`GET /health/live`, `/health/ready`, `/api/v1/projects`, `/api/v1/projects/{slug}`, `/api/v1/technologies`, `/api/v1/profile`, `/api/v1/settings/public`, OpenAPI, `ProblemDetails`, structured logging)
- **Feature 03:** Contact Form Write API (`POST /api/v1/contact` w/ `contact_form_enabled` server guard, validation, rate limiting `429`) + Resume Download tracking API
- **Feature 04:** React 19 + TypeScript + Vite + Tailwind Frontend + Integrated `Wahid-Interactive-Source` Three.js 3D Stage (live API wiring + fallback + case studies + contact form)
- **Feature 05:** API Dockerfile + Full Local `docker-compose.yml` (DB + API)
- **Feature 06:** Owner Auth (Cookie + hashed `admin_users` + CSRF + login rate limit) + `/admin` & Settings Panel
- **Feature 07:** Microservices Lab (`Notification.Service` + `outbox_events` worker + timeout/retry/failure isolation)
- **Feature 08:** Automated Testing (xUnit unit + integration tests, frontend tests)
- **Feature 09:** GitHub Actions CI + Performance/3D/a11y & Security Hardening
- **Feature 10:** \$0 Free-Tier Production Deployment (Neon + Render + Cloudflare Pages `/api/*` proxy) + Final Mock Interview
