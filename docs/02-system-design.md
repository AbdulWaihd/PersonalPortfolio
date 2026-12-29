# 02 — System Design

**Status:** Locked (Phase 2 Complete)  
**Owner:** Sheikh Abdul Wahid  
**Last Updated:** 2026-12-29

## 1. Special Focus Pillars
- Requirement analysis & back-of-the-envelope capacity estimation
- Request-response lifecycle (`DNS → TLS/HTTPS → CDN → Proxy → API → DB`)
- Bottlenecks, caching, indexing, rate limiting, reliability & observability
- Event-driven automation hooks (Transactional Outbox) & CI/CD

## 2. Capacity Estimation (Explicit Assumptions)
- **Avg. page payload:** ~1.8 MB initial (HTML/JS/CSS + compressed fonts) + ~2–5 MB lazy-loaded 3D assets (GLB/HDRI/textures) cached by CDN.
- **Avg. API read payload:** ~4 KB JSON (`GET /api/projects`, `GET /api/settings/public`).
- **Read-to-Write ratio:** ~99:1 (overwhelmingly read-heavy; writes are rare contact submissions, resume downloads, and owner admin updates).
- **Peak multiplier:** Assume peak RPS ≈ 5× average RPS.

| Metric | Scenario 1: 100 visits/day | Scenario 2: 10,000 visits/day | Scenario 3: 1,000,000 visits/day |
| :--- | :--- | :--- | :--- |
| **Avg. API Requests** (~3 calls/visit) | ~300/day (~0.003 RPS) | ~30,000/day (~0.35 RPS) | ~3M/day (~35 RPS) |
| **Peak API RPS** (5× avg) | ~0.02 RPS | ~2 RPS | ~175 RPS |
| **Contact Writes/day** (~1–2% conv.) | ~1–2/day | ~100–200/day | ~10,000–20,000/day |
| **Static + 3D Bandwidth** (assuming 5 MB cold, 80% cache hit at scale) | ~0.5 GB/day | ~10–25 GB/day | ~1–5 TB/day |
| **PostgreSQL Storage Growth / yr** | < 10 MB | ~100 MB | ~5–15 GB |

## 3. Scaling Blueprint (100 → 10,000 → 1,000,000 Visitors/Day)

### Scenario 1 — 100 Visitors/Day (Our Actual Launch Target)
- **Architecture:** Cloudflare Pages (static + CDN + `/api/*` proxy) → 1 Render free Docker container (ASP.NET Core modular monolith) → Neon free serverless PostgreSQL.
- **What becomes the bottleneck:** **NOT traffic or CPU**—it is **cold starts** (Render free spins down after ~15 min idle, ~30–60s wake; Neon suspends after ~5 min idle).
- **Mitigation:** Bundle static fallback project snapshot / hero shell so first paint is instant; lazy-load R3F scene; fetch live API updates with graceful fallback; keep resume download fast via static asset + async beacon/POST counter.
- **What stays unchanged:** Single modular monolith, single DB, no Redis, no Kafka, no Kubernetes.
- **Premature over-engineering to avoid:** Microservices in prod, distributed caches, load balancers, multi-region DB replicas.
- **Cost:** **\$0/month**.

### Scenario 2 — 10,000 Visitors/Day
- **What changes:** Always-on backend instance (kills cold starts), scheduled/DB-level backups, connection pooling (PgBouncer / Neon pooler), HTTP `Cache-Control` + `ETag` headers on public read endpoints (`GET /api/projects`, `GET /api/settings/public`), Cloudflare caching for read APIs with short TTL (60–300s).
- **New bottlenecks:** Unindexed queries (`project_technologies` filter by `technology_id`), cold cache spikes after deployments, contact spam/bots.
- **Infra required:** 1–2 small paid containers behind platform proxy, managed PostgreSQL with automated backups, Cloudflare WAF/Turnstile-style bot protection, centralized log aggregation + uptime alerts.
- **Unchanged:** Modular monolith code structure, PostgreSQL as source of truth, clean REST API.
- **Premature:** Splitting into 6 microservices, sharding PostgreSQL.
- **Cost control:** Edge-cache static 3D & public JSON (`95%+` absorbed by CDN before ever hitting the API).

### Scenario 3 — 1,000,000 Visitors/Day
- **What changes:** **Horizontal scaling** of stateless ASP.NET Core containers behind a **Load Balancer**, **Redis** distributed cache for hot public reads + distributed rate limiting (in-memory rate limiters break across multiple instances!), **PostgreSQL Read Replicas** (writes → primary, reads → replicas), **Message Queue** (RabbitMQ / SQS / Azure Service Bus) + dedicated worker pool consuming `outbox_events` for notifications/webhooks/analytics, **object storage + CDN** for 3D GLB/KTX2 assets and resumes, **OpenTelemetry** tracing + metrics + SLO dashboards + autoscaling.
- **New bottlenecks:** DB connection exhaustion (mitigate via PgBouncer), thundering herd on cache expiry (jittered TTLs / single-flight), write contention on `resume_downloads` counters (batch async increments), 3D egress costs (strict CDN caching + compression).
- **Unchanged:** Core domain boundaries (`Portfolio`, `Contact`, `Settings`, `Notifications`), relational invariants, API versioning, idempotent consumers.
- **Cost control:** Aggressive CDN edge caching (`stale-while-revalidate`), image/mesh compression (Draco + KTX2), autoscaling scale-in during off-peak hours, tiered object storage.

## 4. Request-Response Lifecycle (Production Target)
```mermaid
sequenceDiagram
    actor U as Visitor (London)
    participant DNS as DNS
    participant CF as Cloudflare Edge / CDN (+ /api Proxy)
    participant API as ASP.NET Core API (Render)
    participant DB as PostgreSQL (Neon)

    U->>DNS: Resolve sheikh-wahid.pages.dev
    DNS-->>U: Nearest Cloudflare Edge IP
    U->>CF: HTTPS GET / (TLS 1.3)
    CF-->>U: HTML + JS/CSS + cached fonts (edge hit)
    U->>CF: Async fetch 3D bundle & compressed assets
    U->>CF: GET /api/v1/projects (same-origin!)
    CF->>API: Proxy /api/v1/projects -> Render
    API->>API: Middleware (Logging, CORS, Rate Limit, Error Handling)
    API->>DB: Parameterized SQL (via EF Core + Pooler)
    DB-->>API: Rows
    API-->>CF: 200 OK JSON (+ ETag / Cache-Control)
    CF-->>U: Response (UI hydrates seamlessly)
```

## 5. Security & Reliability Controls
- **Same-origin proxy (`/api/*`):** Fixes cross-site cookie trap on `pages.dev` vs. `onrender.com` (`HttpOnly; Secure; SameSite=Lax`).
- **Input validation & SQLi defense:** Fluent/DataAnnotations validation + parameterized queries (EF Core / `NpgsqlParameter`).
- **Rate limiting:** Stricter on `POST /api/v1/auth/login` (5/min/IP) and `POST /api/v1/contact` (5/10 min/IP).
- **Auth:** Single-owner hashed credentials (PBKDF2/Argon2/BCrypt), server-enforced `[Authorize]` on every admin route, CSRF antiforgery token on cookie mutations.
- **Observability:** `/health/live` (process alive), `/health/ready` (DB ping OK), structured JSON logs with correlation/request IDs.
- **Secrets:** Environment variables locally (`.env` gitignored) and platform secret stores in prod / GitHub Actions Secrets.

## 6. Event-Driven Automation Extension Design
- Core v1 defines `INotificationSender` (structured log stub) + clean domain event boundary.
- Milestone 3 (Lab) introduces `outbox_events` inside the **same PostgreSQL transaction** as `contact_inquiries` (Transactional Outbox Pattern) + an independent `Notification Service` container processing events with **at-least-once delivery, timeout, exponential backoff retry, and idempotency key (`event_id`)**.
