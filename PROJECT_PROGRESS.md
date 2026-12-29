# PROJECT_PROGRESS.md

- **Current Day:** Day 3 (20-day roadmap at 1–2 focused hrs/day; Days 1–5 = Milestone 1)
- **Current Phase:** Phase 6 — Day 3 Relational DB & Raw SQL (Concepts Introduced)
- **Repository Status:** Git initialized on `main`; `.gitignore`, `.env.example`, local `.env` (gitignored), `docker-compose.yml` created; **`portfolio-db` (PostgreSQL 16.16 Alpine Linux) running & `(healthy)`**

## Completed Tasks
- Phase 0 — Discovery completed.
- Phase 1 — Requirement Analysis locked (`docs/01-requirements.md`).
- Phase 2 — Architecture & System Design locked (`docs/02-system-design.md`, `docs/03-architecture.md`, `docs/04-database-design.md`, `docs/05-api-contract.md`).
- Phase 3 — UI/UX Design locked to **Direction D v3 + Real Three.js 3D source (`Wahid-Interactive-Source.zip`)** (`docs/06-ui-ux-design.md`; inspected in scratch: `scene.js`, `base.html`, `intro.mp3`, `demo.mjs`).
- Phase 4 — 20-day engineering sprint plan locked (`docs/07-development-plan.md`).

## Pending Tasks
- Phase 5 — Inspect & install missing dev tools (with user approval), `git init`, `.gitignore`, scaffold `frontend/` & `backend/`
- Phase 6 — Milestone 1–3 incremental implementation (Raw SQL → .NET API → R3F 3D → Admin → Microservices Lab)
- Phase 7 — Unit/integration testing, performance, 3D & security hardening
- Phase 8 — GitHub Actions CI/CD & \$0 free-tier production deployment
- Phase 9 — Final engineering review & mock technical interview

## Concepts Learned
- `[~]` Module A — Product Thinking (personas, FR/NFR, P0/P1/P2, YAGNI)
- `[~]` Module C — Modular Monolith vs. Microservices *(check-in questions still unverified)*
- `[~]` Module K — Relational Normalization & Junction Tables *(check-in question still unverified)*
- `[~]` Module F — Same-Origin Proxy/Cookies, Transactional Outbox, 100/10k/1M Scaling *(to drill during Phase 6)*

## Concepts Requiring Revision (Unverified)
- Why `Admin` isn't a separate domain module
- What happens when `Notification Service` crashes mid-contact-submission
- Composite PK `(project_id, technology_id)` indexing behavior
- At-least-once delivery & idempotency in Outbox pattern

## Architectural Decisions
- `ADR-001` Modular Monolith (prod) + `Notification.Service` Microservices Lab
- `ADR-002` Same-origin `/api/*` Cloudflare Pages proxy + single-owner Cookie Auth
- `ADR-003` Single persistent R3F WebGL `<Canvas>` across chapters
- `ADR-004` Hybrid static fallback + live PostgreSQL API (cold-start mitigation)
- `ADR-005` `/api/v1/` path versioning + RFC 7807 `ProblemDetails`

## Exact Next Development Task
- Set git identity (if needed), copy `.env.example` -> `.env`, write first `docker-compose.yml` (PostgreSQL 16 + named volume + health check), start DB container, verify with `psql`.
