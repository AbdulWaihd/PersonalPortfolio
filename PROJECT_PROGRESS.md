# PROJECT_PROGRESS.md

- **Last Updated:** 2027-01-02
- **Current Phase:** Feature-Based Implementation (Accelerated Strategy — 1 Feature / Chat)
- **Current Branch:** `feature-06` (branched from `Development` at `9474298`, the merge of PR #5)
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

## Running the Local Stack

Copy `.env.example` to `.env` if you need a local configuration, and set the local PostgreSQL credentials. Keep the existing credentials if reusing an initialized `pg_data` volume. Run these commands from the repository root.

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

To use `dotnet run` on the default host port, run `docker compose stop api` and leave PostgreSQL running. The host API uses `DATABASE_URL` (or `ConnectionStrings__DefaultConnection`), so match the host DB port and credentials in your local configuration.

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
- `backend/Dockerfile`, `.dockerignore`, `docker-compose.yml` — .NET 10 API and PostgreSQL 16 Alpine with persistent `pg_data`, first-run SQL initialization, and health checks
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

## Known Issues / Pending Owner Content TODOs
- Unverified tech-tag assignments on `multi-llm-rag-nli-verification` (`FastAPI`), `ai-virtual-companion`, and `dr-crop` — confirm or edit via Admin later.
- Missing real data left `NULL`/`TODO`: company name & dates for internship, degree dates, GitHub/live demo URLs, resume PDF, certifications, public links.
- `Wahid-Interactive-Source` integrated cleanly into `frontend/src/scene/` and `frontend/public/audio/intro.mp3` (original zip remains safely outside repo in scratch/Downloads; never committed).
- Manual visual and interactive review of the Feature 04 Three.js scene is pending.
- Unverified learning check-ins from earlier chats: why `Admin` isn't a separate module, Outbox at-least-once/idempotency, DI lifetimes (`Scoped` vs `Singleton`), N+1 prevention via projection.

## Pending Features (Ordered)
- **Feature 07 (NEXT):** Microservices Lab (`Notification.Service` + `outbox_events` worker + timeout/retry/failure isolation)
- **Feature 08:** Automated Testing (xUnit unit + integration tests, frontend tests)
- **Feature 09:** GitHub Actions CI + Performance/3D/a11y & Security Hardening
- **Feature 10:** \$0 Free-Tier Production Deployment (Neon + Render + Cloudflare Pages `/api/*` proxy) + Final Mock Interview
