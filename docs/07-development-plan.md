# 07 — 20-Day Engineering Sprint Plan

**Cadence:** 1–2 focused hours/day (~30–35 focused hours total)  
**Checkpoints:** Day 5 (Foundation Vertical Slice), Day 10 (Core Portfolio v1), Day 15 (Admin + Microservices Lab + Tests), Day 20 (DevOps + Deploy + Mock Interview)  
**Priorities:** `P0` = Required ship | `P1` = Important engineering/learning | `P2` = Optional polish

## Milestone 1 — Foundation & First Vertical Slice (Days 1–5)
| Day | Priority | Objective & Concepts | Tasks | Verification |
| :--- | :---: | :--- | :--- | :--- |
| **Day 1** | P0 | Discovery, Requirements, Architecture, UI Lock (Modules A, B, C, F) | Lock `docs/01–07`, inspect macOS dev tools, confirm install list | Docs complete; tool gaps known |
| **Day 2** | P0 | Env Setup + Git Workflow (Module L) | Install missing runtimes (with approval), `git init`, `.gitignore`, branching strategy, scaffold `frontend/` & `backend/` | Clean initial commit + dev servers boot |
| **Day 3** | P0 | Relational DB & Raw SQL (Module K) | Start PostgreSQL in Docker, write `/sql/01_schema.sql` & `/sql/02_seed.sql`, practice `JOIN`s & `GROUP BY` | Tables + constraints verified in `psql` |
| **Day 4** | P0 | C# & .NET Fundamentals (Module J) | Value/ref types, classes, interfaces, async/await, ASP.NET pipeline, build `GET /api/v1/projects` returning real DB rows | `curl` / OpenAPI returns `200` JSON |
| **Day 5** | P0 | First 3D WebGL Scene (Module I) | R3F `<Canvas>`, coordinates, `PerspectiveCamera`, lights, shadows, basic background dot floor + hero primitive group | Live WebGL scene in Chrome at 60 FPS |

## Milestone 2 — Core Portfolio v1 (Days 6–10)
| Day | Priority | Objective & Concepts | Tasks | Verification |
| :--- | :---: | :--- | :--- | :--- |
| **Day 6** | P0 | React + TS Architecture (Module H) | TS generics/unions, API client, Direction D v3 shell (`TopBar`, progress bar, `⌘K`, aligned 12-col chapters, marquee) | Responsive layout + zero TS errors |
| **Day 7** | P0 | Scroll-Driven 3D Choreography (Module I) | Persistent `<Canvas>` scroll sync, background polyhedra, articulated stylized dev figure + headphones + chapter sub-objects | Smooth 4-chapter scroll + reduced-motion |
| **Day 8** | P0 | Project Explorer & Case Studies (Modules H, J, K) | Filter by domain/tech (EF Core + inspect generated SQL!), `/projects/:slug` deep-dive view, empty/loading/error states | Live filtering + index check (`EXPLAIN`) |
| **Day 9** | P0 | Contact Flow, Validation & Rate Limiting (Modules F, J) | `POST /api/v1/contact`, server validation, `ProblemDetails`, `contactFormEnabled` guard, rate limiter (`429`), resume download tracker | `201`, `400`, `403`, `429` verified |
| **Day 10** | P1 | Local Containerization (Module L) | Write multi-stage `Dockerfile` for API + `docker-compose.yml` (API + PostgreSQL + health checks + env vars) | `docker compose up` boots full backend |

## Milestone 3 — Security, Admin, Automation & Microservices Lab (Days 11–15)
| Day | Priority | Objective & Concepts | Tasks | Verification |
| :--- | :---: | :--- | :--- | :--- |
| **Day 11** | P1 | SOLID Principles & Auth Security (Modules C, D, J) | Review SRP/OCP/LSP/ISP/DIP + design patterns; `admin_users` salted hash + Cookie Auth + CSRF + login rate limit | Unauth `/api/v1/admin/*` returns `401` |
| **Day 12** | P1 | Owner Admin & Settings Panel (Modules H, J) | Build `/admin` (Overview, Project CRUD, Inquiry inbox, Site Settings toggles reflected live on public site) | Toggling `contact_form_enabled` blocks POST |
| **Day 13** | P1 | **Microservices Lab Pt 1** (Module G) | Create independent `Notification.Service` container, define `/internal/v1/notifications`, add to `docker-compose.yml` | 2 separate services talk over Compose net |
| **Day 14** | P1 | **Microservices Lab Pt 2 — Outbox & Resilience** (Modules E, F, G) | Add `outbox_events`, background worker, timeout, exponential retry, correlation ID, idempotency; kill Notification Service to test failure isolation! | Inquiry saved even while Notification is down |
| **Day 15** | P1 | Automated Testing (Module L) | Unit tests (validation/handlers/domain rules) + API integration tests + basic React component test | Tests pass locally via `dotnet test` & Vitest |

## Milestone 4 — DevOps, Hardening, Deploy & Interview (Days 16–20)
| Day | Priority | Objective & Concepts | Tasks | Verification |
| :--- | :---: | :--- | :--- | :--- |
| **Day 16** | P1 | CI/CD Automation (Module L) | GitHub Actions workflow: lint, typecheck, build, unit tests, Docker image build check on every PR/push | Green GitHub Actions pipeline |
| **Day 17** | P1 | Performance, 3D & Accessibility Audit (Modules B, H, I) | Code splitting, lazy-load 3D, mobile DPR tuning, keyboard nav, contrast, WebGL error boundary, fallback UI | Lighthouse + DevTools profiling report |
| **Day 18** | P0 | \$0 Free-Tier Production Deployment (Modules F, L) | Provision Neon DB, Render Docker API, Cloudflare Pages + `/api/*` proxy function; configure prod secrets | Live public HTTPS URL tested end-to-end |
| **Day 19** | P2 | Real Content, Polish & Security Review (Modules B, F) | Swap `TODO` placeholders with real resume PDF/links/internship details; CORS, headers, rate-limit & secret scan | Zero secrets in Git; clean prod smoke test |
| **Day 20** | P0 | Final Engineering Review & Mock Interview | Architecture defense, 100/10k/1M system design drill, SQL/C#/React/3D rapid fire, update docs & future roadmap | Full scorecard + weak-area revision plan |

> **Daily Protocol:** Every day begins with 5 short revision questions on the previous day's concepts and ends with code review, interview questions, 1 small independent challenge, and updating `PROJECT_PROGRESS.md` + `docs/08-learning-tracker.md`.
