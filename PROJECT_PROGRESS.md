# PROJECT_PROGRESS.md

- **Last Updated:** 2027-01-02
- **Current Phase:** Feature-Based Implementation (Accelerated Strategy — 1 Feature / Chat)
- **Current Branch:** `feature-10` from `Development` at `1097e77` (PR #12)
- **Git Identity:** Local-only `Sheikh Abdul Wahid <sheikhwahid2002@gmail.com>` (company `codestrix.in` untouched; `origin` remote configured)
- **Git Workflow Preference:** After each completed & verified feature, stage, commit (verifying no secrets/.env), and push the active feature branch to `origin` automatically.

## Completed Features
- **Feature 00 — Project Foundation & Local PostgreSQL Docker** *(Committed: `f21fec5` on `main`)*
  - Locked docs (`docs/01–12`), `.gitignore`, `.env.example`, local gitignored `.env` (random generated secrets), `docker-compose.yml` running `portfolio-db` (`postgres:16-alpine`, named volume `pg_data`, `pg_isready` healthcheck).
- **Feature 01 — PostgreSQL 3NF Schema, Honest Seed Data & Verified SQL Query Layer** *(Committed: `0c62433` on `Development` / `origin/Development`)*
  - Created `sql/01_schema.sql` (11 tables, constraints, `TIMESTAMPTZ`, `ON DELETE CASCADE`/`RESTRICT`, partial outbox index, reverse-lookup index `idx_project_technologies_tech_id`).
  - Created `sql/02_seed.sql` (idempotent `ON CONFLICT DO NOTHING`; 21 technologies, 5 projects [3 featured + 2 archive], 18 links, 1 settings row `id=1`, 1 internship, 1 education; zero fabricated URLs/stats/dates).
  - Created `sql/03_queries.sql` (`LEFT JOIN` + `ARRAY_AGG`, reverse tech filter, `GROUP BY` + `HAVING`, settings snapshot, `EXPLAIN ANALYZE`).
  - Verified live on `portfolio-db`: idempotency pass (0 duplicates on run 2), `EXPLAIN ANALYZE` hit `idx_project_technologies_tech_id` (`0.037 ms`), and **6/6 constraint tests passed** (rolled back cleanly).
- **Feature 02 — ASP.NET Core 10 Modular Monolith Skeleton & Read API** *(Committed: `eb65119` on `feature-02` / `origin/feature-02`)*
  - Added `global.json` (SDK `10.0.400`, `latestFeature`), `backend/Portfolio.sln`, and `backend/src/Portfolio.Api/` (`net10.0`, `Npgsql.EntityFrameworkCore.PostgreSQL 10.0.4`, `Microsoft.AspNetCore.OpenApi 10.0.11`).
  - Organized by ADR-001 modules: `Modules/Portfolio/`, `Modules/Settings/`, `Modules/Contact/` (reserved boundary README only), plus `Common/` (`DotEnvLoader`, `ConnectionStringResolver`, `GlobalExceptionHandler`, `DatabaseReadinessHealthCheck`, `HealthEndpoints`, `CorsExtensions`, `PortfolioDbContext`).
  - Mapped EF Core entities onto existing snake_case PostgreSQL tables (`projects`, `technologies`, `project_technologies`, `site_settings`, `experience`, `education`, `certifications`) with explicit `IEntityTypeConfiguration<T>` classes — no tables dropped/recreated.
  - Resolved real macOS port collision: moved `portfolio-db` host binding in `docker-compose.yml` to `127.0.0.1:${POSTGRES_PORT:-5434}:5432` (and `.env` / `.env.example` to `5434`) because native macOS Postgres occupies `127.0.0.1:5432` and `hyperlocal-db` occupies `127.0.0.1:5433`. Data volume `pg_data` preserved intact.
  - Verified `dotnet build backend/Portfolio.sln` (`0 Warning(s), 0 Error(s)`), all 7 endpoints live (`200`, filters, `Cache-Control: public, max-age=60`, `400`/`404` RFC 7807 `ProblemDetails` with `traceId`, `200` vs `503` readiness with DB down, CORS preflight, OpenAPI `3.1.1` in Dev / `404` in Prod), and **13 total SQL commands across 11 DB-hitting requests (zero N+1)**.
- **Feature 03 — Contact Write API & Resume Download Tracking** *(Merged via PR #3 into `Development` at `bff522f`)*
  - Implemented `Modules/Contact/` (`Domain/ContactInquiry.cs`, `Infrastructure/ContactInquiryConfiguration.cs`, `Infrastructure/LogNotificationSender.cs`, `Application/ContactDtos.cs`, `INotificationSender.cs`, `IContactService.cs`, `ContactService.cs`, `Endpoints/ContactEndpoints.cs`) and updated `Modules/Contact/README.md`.
  - Added server-side `contact_form_enabled` guard (calls `ISettingsQueries` module boundary; fails closed with `503` if singleton row missing, returns `403 ProblemDetails` when disabled), DB-aligned validation (`trim` bounds `2..120`, `5..254`, `10..4000`, strict email + control-char checks), and PII-free `LogNotificationSender` (`Singleton`) behind `INotificationSender` port (DIP/Strategy/OCP for Feature 07 swap). Post-commit notification errors are isolated so an already-persisted inquiry never returns `500`.
  - Added `ResumeDownload` entity, `ResumeDownloadConfiguration`, `IPortfolioCommands`/`PortfolioCommandService` (ISP separation from `IPortfolioQueries`), and `POST /api/v1/resume/download` inside `Modules/Portfolio/` (`ADR-001`), supporting empty `sendBeacon`/bodyless POSTs, optional JSON `{resumeVersion, source}`, safe regex/length validation, `400`/`415 ProblemDetails`.
  - Added `Common/Http/RateLimitingExtensions.cs` (IP-partitioned sliding-window policies: Contact `5 / 10 min`, Resume Download `20 / 1 min`), wired in `Program.cs` after `UseCors()` and before endpoints, returning `429 ProblemDetails` with `traceId`, CORS headers, and `Retry-After` fallback (`600s` / `60s` when `SlidingWindowRateLimiter` omits metadata).
  - Verified live against `127.0.0.1:5434`: `dotnet build` (`0 Warning(s), 0 Error(s)`), regression smoke (`200` on `/health/live`, `/health/ready`, `/api/v1/settings/public`, `/api/v1/projects`), OpenAPI `3.1.1` lists both POST routes (Dev only; Prod `404`), CORS preflight `204`, Contact `400`/`201`/`403`/`429` (`Retry-After: 600`), Resume `201` (empty, `{}`, valid)/`400`/`415`/`429` (`Retry-After: 60`), **zero raw PII in API logs**, and DB restored clean (`contact_inquiries = 0`, `resume_downloads = 0`, `contact_form_enabled = true`).
- **Feature 04 — React 19 + TS + Vite + Tailwind Frontend & Integrated Three.js 0.180 3D Stage** *(Merged via PR #4 into `Development` at `ddecabe`)*
  - Scaffolded `frontend/` (`React 19.2`, `TypeScript 5.9`, `Vite 7.3`, `Tailwind CSS v4`, `Three.js 0.180.0`, `lucide-react`, `@fontsource-variable/inter`, `@fontsource-variable/space-grotesk`, `@fontsource/ibm-plex-mono`) with Vite dev proxy (`/api` & `/health` → `http://localhost:5027`, configurable via `VITE_API_PROXY_TARGET`, port `5173` with `strictPort: false` fallback to `5174`) mirroring `ADR-002` same-origin routing.
  - Integrated the real `Wahid-Interactive-Source` Three.js `0.180` scene into `frontend/src/scene/` (`greetingClip.ts`, `materials.ts`, `models.ts`, `softwareRasterizer.ts`, `WahidSceneController.ts`, `SceneErrorBoundary.tsx`, `WahidStage.tsx`, `AmbientDust.tsx`) with separate cacheable `frontend/public/audio/intro.mp3` (`74,348 B`, no base64 HTML bloat), per-instance asset disposal (React StrictMode safe), `prefers-reduced-motion` + manual `Motion: On/Off`, WebGL2 context-loss + software rasterizer + static fallback UI, and `window.kineticVoice` (`intro()`, `stop()`, `play(clip)`) with safe URL validation.
  - Implemented typed API client (`src/lib/api.ts`, `src/lib/types.ts`) and honest static fallback dataset mirroring `sql/02_seed.sql` (`src/lib/fallbackData.ts`, `ADR-004`).
  - Built Direction D v3 UI: `TopBar` (2px scroll hairline, chapter nav, `Jump ⌘K`, `Motion`, `Resume`), `ChapterRail` + telemetry pill, `CommandPalette`, `ResumeModal` (print-ready honest draft + non-blocking `keepalive` JSON `POST /api/v1/resume/download`), `WorkSection` (category/scope/tech filters, live API re-query w/ `AbortController`, skeleton, empty state, retry), `CaseStudyPage` (`/projects/:slug`, `Owner note pending` badges, honest `Private/WIP` links, `404`, prev/next — single `<WahidStage>` kept mounted across navigation per `ADR-003`), `SystemsSection` (4 architecture cards, live `/health/live` & `/health/ready` probe, Experience/Education/Certifications profile snapshot, grouped tech taxonomy with zero % bars), `ContactSection` (`201` receipt, `400` inline field errors + `traceId`, `403` disabled guard, `429` `Retry-After` live countdown, `503`/offline draft preservation), and public settings banners (`maintenanceMode`, `announcementText`, `openToWork`, `contactFormEnabled`).
  - Build metrics: `dist/index.html` `0.74 kB`, `index-*.css` `44.70 kB` (`9.22 kB` gzip), `index-*.js` `336.96 kB` (`106.46 kB` gzip), `three-*.js` `488.00 kB` (`122.50 kB` gzip), `dist/audio/intro.mp3` `73 kB`, font `.woff2` files split independently.
- **Feature 05 — API Dockerfile & Local Docker Compose**
  - Added a multi-stage .NET 10 build. The SDK restores and publishes the API, and the ASP.NET Core runtime image runs it under the built-in non-root user on port `8080`. The root `.dockerignore` limits the build context to the API project and SDK policy.
  - Compose starts the API after PostgreSQL passes a TCP health check. The API uses `db:5432` and the shared `POSTGRES_*` settings to build its Npgsql connection string. Compose polls `/health/ready` for API health.
  - PostgreSQL applies the schema and seed on a fresh `pg_data` volume. An existing volume keeps its data.
- **Feature 06 — Owner Authentication & Site Settings**
  - The thin `Auth` module bootstraps a single owner into the existing `admin_users` table and verifies the salted PBKDF2 hash with ASP.NET Core's password hasher. Login issues an eight-hour, host-only session cookie and is limited to five attempts per minute per IP.
  - ASP.NET Core antiforgery protects login, logout and settings writes. Owner settings reads and writes require the owner session and use `Cache-Control: no-store`.
  - The `/admin` route edits the contact form flag, maintenance banner, availability and announcement. The `Settings` module writes changes to PostgreSQL, where the public settings and contact endpoints read them.
- **Feature 07 — Microservices Lab & Transactional Outbox**
  - Contact, Settings, Portfolio and Auth remain modules of one API under ADR-001. A successful contact submission commits the inquiry and a `ContactInquiryCreated` row in `outbox_events` in one EF Core save. The `201` receipt confirms that transaction. Notification delivery happens later.
  - `ContactOutboxWorker` creates a DI scope for each poll. The processor reserves an attempt with `FOR UPDATE SKIP LOCKED`, releases the database lock before HTTP and guards the completion update with EF concurrency tokens. A crashed worker leaves a recoverable 30-second lease.
  - DI selects an HTTP or standalone log adapter behind `INotificationSender`. Each worker claims only its own channel. The HTTP adapter uses a three-second timeout and disables redirects. The internal API key comes from the environment and the receiver checks it before binding JSON.
  - The separate ASP.NET Core 10 `Notification.Service` accepts `POST /internal/v1/notifications` on the private Compose network. It stores a unique event ID and timestamp in its own SQLite volume. First delivery and duplicates return `204`. This lab simulates an alert with a durable receipt and structured log. No email or Telegram message is sent.
  - The outbox contains IDs and the channel. The HTTP body contains the event ID, type, UTC time and a fixed summary. The correlation ID travels in a header. The [Contact module guide](backend/src/Portfolio.Api/Modules/Contact/README.md) explains the transaction, eventual consistency, at-least-once delivery, idempotency, DI lifetimes and SOLID tradeoffs.
- **Feature 08 — Automated regression testing**
  - Added two .NET 10 xUnit projects to `backend/Portfolio.sln` and four React test files under `frontend/tests/`. The [local runbook](#running-the-tests) covers independent suites, watch mode and coverage. The [verification record](#feature-08-verification) includes timings, isolation checks and remaining risks.
  - Kept the ADR-001 service boundaries, API routes, database schema, cookie policies, rate limits and Three.js implementation intact. The API loads the local `.env` only when launched as the entry application. Embedded hosts supply their own configuration. The receiver exposes its entry point to the test host. Announcement normalization and outbox completion are now small internal methods so tests can exercise the same code paths with explicit inputs and timestamps.

- **Feature 09 — CI, performance, accessibility and security**
  - [GitHub Actions](.github/workflows/ci.yml) tests both applications, publishes coverage summaries and verifies container readiness on pushes and pull requests. See the [DevOps runbook](docs/11-deployment.md).
  - Deferred the persistent Three.js stage until near the viewport, limited pixel density and suspended hidden and idle reduced-motion rendering. Added a keyboard skip link, focus management, native dialogs, palette selection semantics, mobile navigation fixes and stronger text contrast.
  - Added browser response policies, external link validation, production HSTS, a 64 KiB API request limit and production error redaction. Preserved the local HTTP workflow, owner authentication and CSRF.

## Running the tests

Run these commands from the repository root with the .NET SDK selected by `global.json` and Node 22 (verified with 22.23.2). Only the integration project, the full backend suite and backend coverage need Docker running. Testcontainers pulls PostgreSQL 16 Alpine and its cleanup helper on first use. No running application, Compose stack, local credentials or preexisting database is needed. Missing Docker causes a test failure.

| Task | Command |
| --- | --- |
| Release build with warnings treated as errors | `dotnet build backend/Portfolio.sln -c Release -warnaserror` |
| All backend tests | `dotnet test backend/Portfolio.sln -c Release` |
| Unit only | `dotnet test backend/tests/Portfolio.UnitTests -c Release` |
| Integration only | `dotnet test backend/tests/Portfolio.IntegrationTests -c Release` |
| Backend tests and merged coverage | `sh backend/coverage.sh` |
| Install frontend dependencies from the lockfile | `npm --prefix frontend ci` |
| Frontend tests once | `npm --prefix frontend test` |
| Frontend watch mode | `npm --prefix frontend run test:watch` |
| Frontend tests and coverage | `npm --prefix frontend run test:coverage` |
| Typecheck and build | `npm --prefix frontend run typecheck && npm --prefix frontend run build` |

For a focused rerun, append `--filter FullyQualifiedName~OutboxTests` to the integration command or run `npm --prefix frontend test -- ContactSection`. The coverage script restores the pinned ReportGenerator tool and merges only the current run's two Coverlet reports. Open `backend/coverage/index.html` and `frontend/coverage/index.html` locally. The merged `Cobertura.xml`, frontend `coverage-summary.json` and `lcov.info` are machine-readable. Build outputs, reports, test results, SQLite files and environment files stay out of Git.

Run `npm --prefix frontend run lint` for ESLint. Use the one-shot commands on a Docker-capable runner. Restore dependencies, build, run tests and publish reports as job artifacts. A nonzero exit should stop promotion. Watch mode is for local editing. The workflow runs checks only. Deployment belongs to Feature 10.

### How the tests work

**Testing pyramid.** Unit tests answer one question cheaply, such as which fields fail after trimming an inquiry. Integration tests exercise several real components together. For example, an API request that fails midway through persistence must leave both database tables empty. An end-to-end test would drive a real browser through the deployed frontend, proxy, API and database. Keep most variations in the fast tests, cover infrastructure risks with integrations and reserve browser runs for a few complete journeys. The jsdom checks here exercise React components and their API client. They do not run a browser or GPU.

**Arrange, Act, Assert.** In [the contact tests](backend/tests/Portfolio.UnitTests/ServiceTests.cs), arrange a request and settings, act by submitting it, then assert the result and stored values. An assertion states the expected observable outcome. An xUnit `[Fact]` represents one scenario. A `[Theory]` runs the same rule with several inputs. Boundary tests pair 1, 2, 120 and 121 characters for a name, then exercise email and message limits separately. A regression test preserves that rule when someone later edits the validator.

**Test doubles and dependency injection.** A stub supplies a known answer, such as disabled settings. EF InMemory is a fake used for unit-level service state. A spy records calls, such as the resume print action. A mock can also enforce an interaction, such as sending a fresh CSRF header on a PATCH. The tests replace the smallest useful boundary. The real sender still builds HTTP requests, and the real frontend client still parses errors and retry headers.

**SOLID in practice.** Separate validation, scheduling and transport responsibilities make failures easier to locate. The processor depends on the small `INotificationSender` interface, illustrating dependency inversion and interface segregation. The log and HTTP adapters honor one result and cancellation contract, illustrating substitution. DI can supply another adapter without editing the processor, illustrating open/closed design.

**Real storage and isolated hosts.** [PostgresFixture](backend/tests/Portfolio.IntegrationTests/PostgresFixture.cs) starts one disposable container, applies `sql/01_schema.sql` and `sql/02_seed.sql` to a template, and clones it under a generated database name for each database test. This lets PostgreSQL enforce transactions, JSONB, constraints and row locks. The collection fixture owns the container and all clones. [WebApplicationFactory](backend/tests/Portfolio.IntegrationTests/TestHosts.cs) runs the actual ASP.NET Core pipelines in memory with production settings, HTTPS request semantics and ephemeral Data Protection keys. The API checks the configured connection against the fixture before bootstrap can query it. Each receiver test uses its own temporary directory and clears its SQLite connection pool before deleting it.

**Deterministic worker tests.** Most [outbox tests](backend/tests/Portfolio.IntegrationTests/OutboxTests.cs) drive one scoped processor at a time. One test holds a row lock while a worker claims another. Others pause HTTP on a task signal, advance a lease in SQL, then release the old request to test stale completion. The retry rule accepts an explicit completion time for exact 5- and 10-second assertions. A stalled handler waits for the real three-second timeout. Hosted-worker cases synchronize with a failed poll or an in-flight delivery to verify recovery and graceful shutdown. Bounded waits fail a stuck test. They never decide success based on a guessed delay.

**At-least-once delivery.** [The lost acknowledgment test](backend/tests/Portfolio.IntegrationTests/ReceiverTests.cs) lets the real service commit its SQLite receipt and drops the HTTP reply. A new API host retries the same durable job. Both POST bodies must match, only one receipt may exist, and the outbox must finish on attempt two. The same tests check the exact redacted fields, correlation ID, missing or repeated keys, concurrent duplicates and operator replay after terminal failure.

**Component tests.** React Testing Library finds forms, labels, alerts, headings and buttons the way a visitor or owner encounters them. Vitest controls `fetch` and advances the retry countdown with fake timers. Only the two rendering components are replaced at the scene boundary. The tests exercise loading and empty views, cached fallback, stale requests, disabled submissions, draft preservation, announcements, printing, authentication, session expiry and partial settings updates.

## Running the Local Stack

Copy `.env.example` to `.env` if you need a local configuration. Set the PostgreSQL credentials and a unique `INTERNAL_API_KEY` in the ignored root `.env`. Generate a new key with `openssl rand -hex 32` if needed. Keep the existing database credentials when reusing an initialized `pg_data` volume. Run these commands from the repository root.

```sh
docker compose up --build --wait
curl -fsS http://127.0.0.1:5027/health/live
curl -fsS http://127.0.0.1:5027/health/ready
```

The API is available on `127.0.0.1:5027` and PostgreSQL on `127.0.0.1:5434` by default. `ASPNETCORE_ENVIRONMENT` controls the API environment and defaults to `Development` in Compose. `API_PORT` and `POSTGRES_PORT` change the host bindings. If you change `API_PORT`, set `VITE_API_PROXY_TARGET` in `frontend/.env` to the matching URL before running `npm run dev` in `frontend/`.

For a volume initialized before the schema and seed were installed, apply those files in order. PostgreSQL runs entrypoint initialization scripts when the data directory is empty. [PostgreSQL Docker image documentation](https://hub.docker.com/_/postgres#initialization-scripts)

```sh
docker compose exec -T db sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f /docker-entrypoint-initdb.d/01_schema.sql -f /docker-entrypoint-initdb.d/02_seed.sql'
```

For an existing Feature 01–06 database, add the polling index once to keep completed rows out of the worker's scan. Fresh volumes include it automatically.

```sh
docker compose exec -T db sh -c 'psql -X -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"' <<'SQL'
CREATE INDEX IF NOT EXISTS idx_outbox_events_due
    ON outbox_events (next_retry_at, id)
    WHERE status IN ('pending', 'processing');
SQL
```

To run the standalone API on the host, leave PostgreSQL running, run `docker compose stop api`, then `NOTIFICATION_SERVICE_URL='' dotnet run --project backend/src/Portfolio.Api`. Match `DATABASE_URL` or `ConnectionStrings__DefaultConnection` to the host database port and credentials. The empty URL selects the log adapter, even if an older `.env` includes the Compose-only hostname. Restart the Compose API to resume outstanding HTTP work.

### Notification lab

Compose defaults to `http://notification-service:8080`. The receiver has no published host port and no portfolio database credentials. Both services expose liveness and readiness. API readiness depends on PostgreSQL. Receiver readiness checks its receipt store. To inspect delivery, submit the contact form through the existing frontend and then run the following commands.

```sh
docker compose ps
docker compose exec -T api curl -fsS http://notification-service:8080/health/ready
docker compose logs --tail=50 api notification-service
docker compose exec -T db sh -c 'psql -X -U "$POSTGRES_USER" -d "$POSTGRES_DB"' <<'SQL'
SELECT id, payload->>'correlationId' AS correlation_id, payload->>'channel' AS channel,
       status, attempts, next_retry_at, processed_at
FROM outbox_events WHERE event_type = 'ContactInquiryCreated'
ORDER BY created_at DESC LIMIT 10;
SQL
```

For a local outage exercise, run `docker compose stop notification-service`, submit a test inquiry and run `docker compose start notification-service`. The contact endpoint should still return `201`. Use the response's `X-Correlation-Id` to follow the same event across both sets of logs. `next_retry_at` is the due time while pending and the lease deadline while processing. It has no scheduling effect for finished rows.

Connection failures, timeouts, HTTP 408, 429 and 5xx retry after 5 and 10 seconds, plus up to two seconds of idle polling. Three attempts exhaust the budget. Invalid payloads and permanent HTTP errors such as `401` stop immediately. The database retains status and attempts. Look up the failure category in the API log using the event ID.

**Recovery.** Fix the cause first. For a key mismatch, make sure both containers receive the same private key and run `docker compose up -d --wait api notification-service`. To replay one failed event, run the following in an interactive shell. Reusing the event ID protects against a lost acknowledgment.

```sh
docker compose exec db sh -c 'psql -X -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```

```sql
\prompt 'Failed event UUID to retry? ' event_id
UPDATE outbox_events
SET status = 'pending', attempts = 0, next_retry_at = now()
WHERE id = :'event_id'::uuid AND event_type = 'ContactInquiryCreated'
  AND status = 'failed' AND processed_at IS NULL
RETURNING id, status;
```

Check that exactly one row was returned, then recheck its status after the next poll. Preserve both `pg_data` and `notification_receipts` across restarts. Removing these volumes deletes portfolio data and deduplication history.

### Owner sign-in

Set `ADMIN_EMAIL` and `ADMIN_BOOTSTRAP_PASSWORD` in the gitignored root `.env` before starting Compose. Use a unique password of at least 15 characters. Startup creates the owner when `admin_users` is empty. Later starts keep the existing account, so editing the bootstrap variables does not change its email or password. Both variables can be removed from the API environment after the account has been created.

Run `npm run dev` from `frontend/`. Open `/admin` at the `http://localhost` URL Vite prints, such as `http://localhost:5173/admin`. Chrome supports the Secure session cookie on loopback HTTP. In Development, the antiforgery cookie derives its Secure attribute from the request scheme. Use same-origin HTTPS for production and ensure ASP.NET Core sees HTTPS if the deployment terminates TLS at a proxy. Recreating the local API container can require a new sign-in because it generates its own Data Protection keys. [Cookie authentication](https://learn.microsoft.com/en-us/aspnet/core/security/authentication/cookie?view=aspnetcore-10.0)

## Important File References
- `docs/01-requirements.md` — Product vision, personas, FR-01..09, NFRs, YAGNI scope
- `docs/02-system-design.md` — 100/10k/1M scaling, request lifecycle, security & Outbox extension
- `docs/03-architecture.md` — Modular monolith HLD/LLD, folder structure, `ADR-001`..`ADR-005`
- `docs/04-database-design.md` — ER diagram, constraints, indexes, nullable date honesty note
- `docs/05-api-contract.md` — `/api/v1` public/auth/admin/internal microservice contract + `ProblemDetails`
- `docs/06-ui-ux-design.md` — Locked **Direction D v3 + Real Three.js 3D source (`Wahid-Interactive-Source.zip`)**
- `backend/Dockerfile`, `backend/src/Notification.Service/Dockerfile`, `.dockerignore`, `docker-compose.yml` — .NET 10 API, notification lab, PostgreSQL 16 Alpine, persistent volumes and health checks
- `sql/01_schema.sql`, `sql/02_seed.sql`, `sql/03_queries.sql` — Verified DB layer
- `global.json`, `backend/Portfolio.sln`, `backend/src/Portfolio.Api/` — Verified ASP.NET Core 10 Modular Monolith API
- `frontend/` — React 19 + TS + Vite + Tailwind CSS v4 + integrated Three.js `0.180` stage (`src/scene/`, `src/lib/`, `src/hooks/`, `src/components/`, `public/audio/intro.mp3`)

## Architecture Decisions (Locked)
- `ADR-001`: ASP.NET Core 10 (LTS) Modular Monolith (`Portfolio`, `Contact`, `Settings`, thin `Auth`) in prod + separate `Notification.Service` Docker container for Microservices Lab.
- `ADR-002`: Same-origin `/api/*` Cloudflare Pages proxy + single-owner Cookie Auth (`HttpOnly; Secure; SameSite=Lax`) + CSRF + rate limits.
- `ADR-003`: Single persistent Three.js WebGL stage (from `Wahid-Interactive-Source.zip` — separate cacheable `public/audio/intro.mp3`, React lifecycle wrapper).
- `ADR-004`: Hybrid static fallback + live PostgreSQL API (cold-start mitigation on \$0 Render/Neon).
- `ADR-005`: `/api/v1/` path versioning + RFC 7807 `ProblemDetails`.

## Environment & Testing Status
- Installed on macOS `arm64`: `git 2.54.0`, `node v22.23.2`, `npm 10.9.8`, `.NET SDK 10.0.400` (LTS) & `8.0.424`, `psql 16.16`, `Docker Desktop` (running).
- Active local port conflicts to watch in future features: native macOS Postgres on `127.0.0.1:5432`; `hyperlocal-db` on `127.0.0.1:5433`; `hv1414-admin` may bind `127.0.0.1:5173` (Vite uses `strictPort: false` + `/api` proxy, so `5174` works seamlessly with zero CORS changes).
- Feature 01 tests: Schema Run 1 & Run 2 OK; Seed idempotency OK; Reference queries OK; `EXPLAIN ANALYZE` OK; 6/6 constraint tests OK.
- Feature 02 tests: `dotnet build` (`0` warnings, `0` errors); all 7 endpoints verified live; query filters verified; `400`/`404` `ProblemDetails` + `traceId` verified; `/health/live` `200` & `/health/ready` `503` verified with DB down; OpenAPI `3.1.1` Dev-only verified; CORS preflight verified; EF Core SQL logs verified zero N+1.
- Feature 03 tests: `dotnet build` (`0` warnings, `0` errors); `POST /api/v1/contact` verified (`400` bounds/email/display-name/malformed JSON, `201` trimmed DB persist, PII-free `LogNotificationSender` log, `403` when `contact_form_enabled=false`, `429` on #6 with `Retry-After: 600` + CORS); `POST /api/v1/resume/download` verified (`201` empty/`{}`/valid, `400`/`415`, `429` on #21 with `Retry-After: 60` + CORS); Prod `/openapi/v1.json` `404` & `/health/ready` `200`; DB cleaned & restored.
- Feature 04 checks: `npm run typecheck` (`0` errors), `npm run build` (`0` errors, `924ms`, split `three` chunk + `73 kB` cacheable `intro.mp3`), HTTP/SPA/audio checks via `curl` against Vite dev server (`/` `200`, `/audio/intro.mp3` `200` `74348B`, `/projects/multi-llm-rag-nli-verification` `200`), proxy returned `500` when API was offline, and the secret scan was clean. The live browser-to-DB smoke test was completed during Feature 05.
- Feature 05 checks passed on macOS arm64 with Docker Desktop. `dotnet build backend/Portfolio.sln` returned 0 warnings and 0 errors. `docker compose up --build --wait` brought both services to healthy with the existing `pg_data` volume. API ran as UID `1654`, and host `dotnet run` passed readiness with `DATABASE_URL`.
- On a separate fresh volume, all five public read routes returned live data, including five seeded projects and 21 technologies. Contact and resume tracking returned `201` and persisted their rows. OpenAPI returned `200` in Development and `404` in Production. With PostgreSQL stopped, liveness stayed at `200`, readiness returned `503`, and readiness recovered to `200` after restart. The test rows persisted across the restart.
- Chrome through Vite showed live data, rendered the contact receipt, and triggered resume tracking. PostgreSQL contained all four API and browser smoke-test rows. The isolated test stack and volume were removed after verification. A fresh Vite process also served `/api/v1/projects` and `/health/ready` through the default proxy to `localhost:5027`.
- Feature 06 checks passed with `dotnet build backend/Portfolio.sln`, `npm run build`, and `docker compose up --build --wait` against the existing volume. PostgreSQL contained one owner with a salted hash and recorded the last login. Restarting with a different bootstrap email preserved the original owner. The Production HTTPS check verified the cookie flags and a `429` with `Retry-After` on the sixth login attempt.
- Chrome through the default Vite proxy verified the signed-out guard, sign-in, session reload, rejection of missing and stale CSRF tokens, settings persistence, public announcements and maintenance banners, contact blocking, and sign-out. The settings values were restored after verification.

### Feature 07 verification

| Check | Observed result |
| --- | --- |
| Build and startup | `dotnet build backend/Portfolio.sln -c Release -warnaserror` passed with 0 errors and 0 warnings. Frontend `npm run typecheck` and `npm run build` passed. `docker compose up --build --wait` brought all three services to healthy on both isolated and existing volumes. |
| Transaction and delivery | A valid contact returned `201`. Direct PostgreSQL reads linked the inquiry to its event by ID and timestamp. The worker recorded `processed`, one attempt and a non-null `processed_at`. A forced outbox constraint failure left both row counts unchanged. |
| Internal contract | Missing, incorrect and repeated key headers returned `401`. Missing correlation ID, invalid JSON and an empty event ID returned `400`. Eight concurrent deliveries of one event and another after receiver recreation all returned `204`. A direct SQLite query found one receipt. Captured logs contained no test contact details, summary or secrets. |
| Failure isolation | With the receiver stopped, contact returned `201` and API readiness stayed healthy. Pending work survived API recreation and completed on attempt two. A paused receiver produced three roughly three-second timeouts, 5- and 10-second backoffs, then `failed`. Replay processed the same event ID. A worker using the wrong key stopped on `401` after one attempt. |
| Recovery and concurrency | Two API containers claimed different rows concurrently. All 40 further events completed on the first attempt. Expired leases recovered, stale completion was rejected and an expired third claim never issued a fourth POST. Graceful shutdown saved a timed-out retry. A pending replay survived a PostgreSQL restart. |
| Regression | Public reads and filters, contact validation and disabled form, resume tracking, auth cookies, CSRF, settings update and restore, sign-out, CORS and Development-only OpenAPI passed. Login and contact returned `429` on request six, resume on request 21, all with `Retry-After`. With PostgreSQL down, liveness was `200` and readiness was `503`, then readiness recovered. Standalone log mode left HTTP work pending. |
| Database and cleanup | `EXPLAIN ANALYZE` used `idx_outbox_events_due` with 10,000 processed rows inside a rolled-back transaction. Removed the isolated test stack and both test volumes. Applied the index to the existing local database and confirmed unchanged counts for inquiries, events, owners and downloads. |
| Secret scan | Gitleaks found no leaks in the staged diff or full staged files. A separate comparison found no local or test credentials in the staged content. |

### Feature 08 verification

Verified on 2027-01-02, macOS arm64. Each full run passed **133 of 133** cases with **0 failures and 0 skips**. Each timing below is the duration reported by the respective runner. The two backend commands took 18.656 s and 16.949 s wall time with a prior Release build. Timings vary with Docker startup and machine load.

| Suite | Passed / total per run | Run 1 | Run 2 | Coverage run |
| --- | ---: | ---: | ---: | ---: |
| xUnit unit | 61 / 61 | 519 ms | 591 ms | 478 ms |
| xUnit integration | 49 / 49 | 16 s | 14 s | 14 s |
| Vitest component | 23 / 23 | 1.87 s | 1.87 s | 2.97 s |

- Standalone reruns passed all 61 unit cases in 373 ms and all 49 integration cases in 14 s. The Release solution built with zero warnings and errors. Clean `npm ci`, TypeScript checking and production build passed. Explicit Vitest watch mode ran all eight contact cases, waited for changes and passed a manual rerun. The frontend build took 3.201 s including TypeScript, with the Three.js bundle still split.
- Compose built and started PostgreSQL, the API and Notification.Service in a separate project with fresh credentials, isolated volumes, a distinct database container name and no host port bindings. All three became healthy. Both readiness probes passed and the API returned five seeded projects. Build, checks and teardown together took 22.053 s.
- The second backend run inherited unusable external database and notification addresses, unrelated bootstrap values and a sentinel receipt path. Tests still passed and left that path absent. The second UI run also ignored an unrelated API base URL. Read-only before/after snapshots of all 11 development tables matched in both count and ordered row fingerprints, including the original owner and settings. The temporary Compose project, test containers, test databases and receipt directories were removed.
- Gitleaks and direct comparisons against ignored local credentials checked the staged content, test fixtures, logs and reports before publishing. No secrets were found. Captured application logs stay in memory and regression checks reject contact details, private summaries and internal keys.

#### Coverage and gaps

The table groups the merged Cobertura file by source path, counting each executable line once. Both suites can exercise the same line. Adding their percentages would double-count it. V8 includes the scene in the full frontend figure so the cost of the jsdom boundary stays visible.

| Backend area | Covered / executable lines | Line coverage |
| --- | ---: | ---: |
| API host and Common | 312 / 366 | 85.25% |
| Auth | 131 / 135 | 97.04% |
| Contact including outbox processor | 289 / 292 | 98.97% |
| Portfolio | 413 / 469 | 88.06% |
| Settings | 108 / 111 | 97.30% |
| Notification.Service | 113 / 116 | 97.41% |
| **Combined backend** | **1,366 / 1,489** | **91.7%** |

| Frontend area | Covered / executable lines | Line coverage |
| --- | ---: | ---: |
| ContactSection | 70 / 79 | 88.61% |
| WorkSection | 65 / 66 | 98.48% |
| CaseStudyPage | 33 / 37 | 89.19% |
| Admin including API calls | 91 / 98 | 92.86% |
| Public API client | 68 / 76 | 89.47% |
| Bootstrap hook | 32 / 37 | 86.49% |
| All frontend outside `src/scene` | 539 / 636 | 84.75% |
| Three.js scene and rendering boundary | 0 / 1,008 | 0% |
| **Full frontend** | **539 / 1,644** | **32.78%** |

Branch coverage was **82.1%** on the backend (340/414) and **42.85%** across the full frontend (447/1,043). Coverage shows which paths executed. A test can run every line and still miss a wrong result. For example, checking a duplicate response status alone would miss a second receipt. The independent SQL assertion catches that regression.

**Remaining gaps.** Browser routing through the real proxy, cross-browser cookie handling, WebGL rendering, audio and context loss still need browser verification. The in-memory hosts do not reproduce TLS termination, Kestrel transport limits, a machine crash or network partitions. The tests exercise lease recovery and lost replies explicitly. Local `.env` discovery, some CORS paths, password rehash upgrades and cancellation during a database claim remain uncovered. Logout verifies cookie deletion and subsequent denial for that client. The existing stateless session design has no server-side revocation list for a previously copied cookie.

### Feature 09 verification

- Release build passed with warnings treated as errors. Coverage runs passed 61 unit tests in 772 ms, 52 integrations in 18 s and 26 frontend tests in 3.08 s. Zero failed or skipped. Line coverage was 91.4% backend and 33.27% frontend including the scene. Clean npm install, ESLint, typecheck, Vite build, actionlint and isolated Compose startup passed. All three services were healthy and temporary volumes were removed.
- Chrome DevTools Protocol on local preview showed Three.js starting with the app before the change and after the shell on the revised page. At 390 CSS pixels and device scale 3, the drawing buffer dropped from 718 × 686 to 539 × 515. The header now fits at 320 and 390 pixels. Automated axe checks reported no violations on the tested mobile and desktop home views and desktop palette. Chrome also verified direct project navigation without loading the stage, dialog focus return and WebGL context loss and recovery.
- Local mobile Lighthouse 13.9.1 with headless Chrome and SwiftShader scored 86/96/96 before and 95/100/100 on the final run for performance, accessibility and best practices. Largest contentful paint improved from 3.5 to 2.3 s. Total blocking time changed from 250 to 170 ms, but an intermediate run measured 480 ms and scored 86 for performance. Layout shift rose from 0.039 to 0.078 and transfer from 345 to 351 KiB. These are lab samples. Check real devices, browser compatibility and layout stability again on the hosted site.

## Known Issues / Pending Owner Content TODOs
- Unverified tech-tag assignments on `multi-llm-rag-nli-verification` (`FastAPI`), `ai-virtual-companion`, and `dr-crop` — confirm or edit via Admin later.
- Missing real data left `NULL`/`TODO`: company name & dates for internship, degree dates, GitHub/live demo URLs, resume PDF, certifications, public links.
- `Wahid-Interactive-Source` integrated cleanly into `frontend/src/scene/` and `frontend/public/audio/intro.mp3` (original zip remains safely outside repo in scratch/Downloads; never committed).
- Manual visual and interactive review of the Feature 04 Three.js scene is pending.
- The lab stores receipts on one persistent local volume. Before adding a real provider or running receiver replicas on separate hosts, plan shared durable deduplication, provider idempotency and receipt retention beyond the replay window. Use TLS outside the private Compose lab.
- Learning check-ins still open include explaining the Admin boundary and N+1 prevention. Practice the [Feature 07 walkthrough](backend/src/Portfolio.Api/Modules/Contact/README.md) by tracing one lost HTTP response.

## Feature 10 in progress

Prepared the Render blueprint, Pages API and health functions, authenticated client IP forwarding and [deployment checklist](docs/11-deployment.md#feature-10-provisioning-checklist). Release build passed with zero warnings and errors. All 61 unit, 53 integration and 27 frontend tests passed locally. Wrangler compiled both proxy routes. Frontend lint, typecheck and production build passed. Linked the existing Neon project and applied the schema and seed to its empty default database. Both direct and pooled TLS connections verified 11 tables, 5 projects, 21 technologies and 1 settings row. Render and Cloudflare deployment, live checks and the mock interview remain pending.

## Pending Features (Ordered)
- **Feature 10 (IN PROGRESS)** — \$0 Free-Tier Production Deployment (Neon + Render + Cloudflare Pages `/api/*` proxy) + Final Mock Interview
