# 03 — Architecture & Architectural Decision Records (ADRs)

**Status:** Locked (Phase 2 Complete)  
**Owner:** Sheikh Abdul Wahid  
**Last Updated:** 2026-12-29

## 1. High-Level Design (HLD)
```mermaid
flowchart TB
    Browser["Browser (React + TS + Vite + Tailwind + R3F)"]
    CF["Cloudflare Pages\n(Static + CDN + /api/* Proxy Function)"]

    subgraph Monolith["ASP.NET Core Modular Monolith (Render Free Docker)"]
        direction LR
        Auth["Auth\n(Thin Cross-Cutting)"]
        Portfolio["Portfolio Module\n(+ Resume Counter)"]
        Contact["Contact Module"]
        Settings["Settings Module"]
        Port["INotificationSender\n(Interface Port)"]
        Contact --> Port
    end

    DB[("PostgreSQL (Neon)")]

    subgraph Lab["Milestone 3 — Separate Microservices Lab (Docker Compose)"]
        NotifSvc["Notification Service\n(Independent Container:\nEmail / Telegram Stub)"]
    end

    Browser -- "HTTPS (Same-Origin)" --> CF
    CF -- "/api/*" --> Monolith
    Monolith --> DB
    Port -. "Prod v1: Log Stub\nLab Mode: HTTP + Outbox + Retry" .-> NotifSvc
```

## 2. Low-Level Design (LLD) — Backend Module Internals
Each module follows a lightweight **Layered / Vertical Slice** layout (avoiding empty boilerplate layers):
- `Endpoints/` (HTTP routing, status codes, DTO binding, `[Authorize]` checks)
- `Application/` (Use-case handlers, validation, interfaces like `INotificationSender`)
- `Domain/` (Entities, invariants, domain rules)
- `Infrastructure/` (EF Core DbContext config, SQL queries, external adapters)

## 3. Monolith vs. Modular Monolith vs. Microservices
| Criterion | Classic Monolith | **Modular Monolith (Chosen)** | Microservices (Lab Only) |
| :--- | :--- | :--- | :--- |
| Ops cost (\$0 budget) | Low | **Low (1 container)** | High (multiple containers/DBs) |
| Coupling risk | High ("big ball of mud") | **Low (enforced module boundaries)** | Low if bounded; high if "distributed monolith" |
| Transactions | Simple ACID | **Simple ACID (single DB)** | Hard (Saga / eventual consistency) |
| Debuggability | Easy | **Easy (single call stack)** | Harder (distributed logs/tracing) |
| Independent scaling | No | No (acceptable to ~10k/day) | Yes |

*Decision:* **Modular Monolith** for production portfolio; **`Notification Service`** extracted into a second Docker container as a mandatory **Microservices Learning Lab**.

## 4. SOLID & Design Patterns Mapping (Only Where Earned)
- **SRP:** `Contact` persists inquiries; `INotificationSender` delivers alerts; `Settings` manages flags.
- **OCP / DIP / Strategy:** `INotificationSender` lets us swap `LogNotificationSender` ↔ `HttpNotificationServiceClient` ↔ future `TelegramNotificationSender` without editing `Contact`.
- **ISP:** Keep interfaces small (e.g., `IReadOnlySettings` vs. `ISettingsWriter`).
- **LSP:** Any `INotificationSender` honors the same contract (async, cancellation token, typed result / never silently swallows DB errors).
- **Adapter:** Wraps external HTTP/email/Telegram clients behind our internal port.
- **Factory / DI Container:** ASP.NET Core DI registers scoped DB contexts, singleton config/HTTP clients (via `IHttpClientFactory`), and transient/scoped handlers.
- **Repository Pattern caveat:** Do **not** wrap EF Core blindly in generic `IRepository<T>` everywhere (EF Core *already* implements Unit of Work + Repository!). We'll demonstrate the pattern deliberately in one focused exercise and discuss when it adds unnecessary indirection.

## 5. Proposed Repository Structure
```text
PersonalPorrtfolio/
├── docs/                          # Project memory & architecture docs
├── PROJECT_PROGRESS.md
├── frontend/                      # React + TS + Vite + Tailwind + R3F + Motion
│   ├── src/
│   │   ├── components/            # UI & layout primitives
│   │   ├── scene/                 # Single persistent R3F 3D Canvas & layers
│   │   ├── features/              # projects/, contact/, systems/, admin/
│   │   ├── hooks/
│   │   └── lib/                   # API client, fallback data, types
│   └── functions/api/[[path]].ts  # Cloudflare Pages same-origin /api proxy
├── backend/
│   ├── src/
│   │   ├── Portfolio.Api/         # Modular monolith ASP.NET Core host
│   │   │   ├── Modules/           # Portfolio/, Contact/, Settings/, Auth/
│   │   │   └── Common/            # Middleware, ProblemDetails, Health, Outbox
│   │   └── Notification.Service/  # Milestone 3 independent microservice lab
│   └── tests/                     # Unit & Integration test projects
├── sql/                           # Hand-written schema & practice SQL queries
├── docker-compose.yml             # Local Postgres + API + Notification Lab
└── .github/workflows/             # CI automation (lint, build, test, Docker)
```

## 6. Architectural Decision Records (ADRs)

### ADR-001: Modular Monolith in Production + Separate Notification Microservice Lab
- **Context:** Solo developer, \$0 free tier, low traffic, strict learning goals covering both sound architecture and microservices.
- **Decision:** Ship 1 ASP.NET Core modular monolith (`Portfolio`, `Contact`, `Settings`, thin `Auth`); drop artificial `Admin` and premature `Analytics` modules. Extract `Notification.Service` in Docker Compose for Milestone 3 learning.
- **Consequences:** Low cost and ACID reliability in prod; real hands-on distributed failures (timeouts, retries, outbox, idempotency) in the lab.

### ADR-002: Same-Origin `/api/*` Proxy via Cloudflare Pages Function + Cookie Auth
- **Context:** Frontend (`*.pages.dev`) and backend (`*.onrender.com`) are different sites; `SameSite=Lax` cookies fail cross-site and `SameSite=None` is blocked by privacy browsers.
- **Decision:** Route browser `/api/*` calls through a thin Cloudflare Pages Function proxy to Render. Use single-owner `admin_users` table (PBKDF2/Argon2 hash) + ASP.NET Core Cookie Auth (`HttpOnly; Secure; SameSite=Lax`) + CSRF header + login rate limiting, rather than scaffolding 7 ASP.NET Identity tables.
- **Consequences:** Clean XSS-resistant session cookies, zero CORS headaches on prod, minimal DB complexity. Slight proxy latency hop (~10–20 ms) and Pages Function free-tier quota awareness (100k req/day).

### ADR-003: Single Persistent WebGL `<Canvas>` with Layered 3D Chapters
- **Context:** Multiple `<Canvas>` elements exhaust GPU memory and hit WebGL context caps on mobile Safari.
- **Decision:** Mount **one** persistent R3F `<Canvas>` covering the viewport behind an aligned 12-column HTML layer, interpolating camera/objects across scroll chapters (`Intro → Work → Systems → Contact`), with reduced-motion and non-WebGL fallbacks.
- **Consequences:** Smooth continuous 3D storytelling, safe mobile memory, clean HTML accessibility/SEO.

### ADR-004: Hybrid Static Fallback + Live PostgreSQL API
- **Context:** Free-tier Render/Neon sleep on inactivity (~30–60s cold start).
- **Decision:** Render portfolio shell & essential fallback copy immediately while fetching live data from PostgreSQL, with clear loading/error badges and non-blocking resume download + async tracking.
- **Consequences:** Visitors never stare at a blank screen during cold starts; zero stale/fabricated data risk when explicitly labeled.

### ADR-005: API Path Versioning (`/api/v1/...`) & RFC 7807 `ProblemDetails`
- **Context:** Clean external contract and future-proof evolution.
- **Decision:** Prefix all REST endpoints with `/api/v1/` and standardize error payloads using ASP.NET Core `ProblemDetails`.
- **Consequences:** Predictable frontend error handling and easy future `v2` evolution.
