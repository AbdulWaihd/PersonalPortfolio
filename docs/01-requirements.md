# 01 — Requirements Specification

**Status:** Approved (Phase 1 Locked)  
**Owner:** Sheikh Abdul Wahid  
**Last Updated:** 2026-12-29

## Product Vision
A minimal, light-aesthetic, interactive 3D personal portfolio for **Sheikh Abdul Wahid** that signals high frontend craft immediately, guides visitors into deep-dive engineering case studies, and runs on a real, secure full-stack backend built with production engineering discipline.

## Special Mentorship Focus
Per owner priority, deep extra emphasis will be placed on:
1. **System Design Concepts** (scaling, bottlenecks, caching, queues, reliability, observability, security)
2. **Architectural Principles** (HLD/LLD, Clean/Layered/Modular Monolith vs. Microservices, SOLID, coupling/cohesion, ADRs)
3. **Automation** (event-driven extension design, webhook hooks, CI/CD automation, automated testing/builds/checks)
4. **DevOps** (Docker, Docker Compose, GitHub Actions, environment/secret management, health checks, free-tier deployment)

## Target Audience & Personas
- **Maya — Engineering Hiring Manager (Primary):** Product companies, MNCs, international remote teams. Looks for clean UI, smooth performance, architectural depth, real trade-offs, and working software within 2 minutes.
- **Arjun — Technical Recruiter (Secondary):** 20-second scan for role fit, CS degree (IUST, 8.2 CGPA), React Native/TS internship, core stack, resume download, contact.
- **Sheikh — Site Owner / Admin (Internal):** Authenticated private management of projects, skills, site settings, contact inquiries, and basic system status.

## Constraints & Roadmap
- **Daily Capacity:** 1–2 focused hours/day
- **Timeline:** 20-day learning & build roadmap (~25–35 focused hours)
  - **Days 1–5 (Foundation):** Requirements, Architecture, UI/UX mockups, environment setup, DB schema + raw SQL, first React + 3D hero scene, first C# API vertical slice.
  - **Days 6–10 (Core Portfolio v1):** Public portfolio sections, project explorer + case studies, contact form (DB + validation + rate limiting), resume download + tracking, Docker Compose local stack.
  - **Days 11–15 (Admin, Automation Hooks & Microservices Lab):** Server-authenticated Owner Admin/Settings panel, system health view, webhook/event extension design (lightweight automation hook exercise), practical 2-service microservices exercise (`Portfolio API` + `Contact Service`), unit + integration tests.
  - **Days 16–20 (DevOps, Hardening, Deploy & Review):** CI/CD pipelines (GitHub Actions), performance/3D/a11y optimization, \$0 free-tier deployment, final engineering review & mock technical interview.
- **Budget:** \$0 free-tier infrastructure (no paid domain/hosting).
- **Technical Baseline:** React exposure only; zero prior exposure to C#/.NET, PostgreSQL/raw SQL, Three.js/WebGL, Docker.
- **Content Integrity:** No fabricated stats, achievements, or testimonials. Unsupplied real data (links, resume PDF, internship details, metrics) uses explicit `TODO` markers.

## Functional Requirements

| ID | Requirement | Priority | Target |
| :--- | :--- | :---: | :--- |
| FR-01 | Interactive 3D Hero (light, subtle, high-craft) with reduced-motion and non-WebGL fallback | P0 | Core v1 |
| FR-02 | Core Portfolio Sections (Nav, Hero, About, Experience, Featured Projects, Archive, Tech Expertise without % bars, Education, Contact, Resume Download, Footer/Socials) | P0 | Core v1 |
| FR-03 | Project Explorer backed by API + DB (filter by domain/tech + deep-dive case study view) | P0 | Core v1 |
| FR-04 | Contact Form persisted in PostgreSQL (client + server validation, rate limiting, loading/success/error states) | P0 | Core v1 |
| FR-05 | Resume Download with atomic download count tracking in PostgreSQL | P1 | Core v1 |
| FR-06 | System Health / Architecture View (live API/DB health + interactive system overview) | P1 | Milestone 3 |
| FR-07 | Owner-Only Admin & Settings Panel (server-authenticated CRUD for projects/skills, site settings/feature flags, inquiry management, basic metrics) | P1 | Milestone 3 |
| FR-08 | Microservices Learning Lab (2 independent services: `Portfolio API` + `Contact Service` via Docker Compose with timeout/retry/failure handling) | P1 (Mandatory) | Milestone 3 |
| FR-09 | Certifications & rich media/diagrams inside case studies | P2 | Polish |

### Project Hierarchy
- **Featured Flagship Case Studies:**
  1. Multi-LLM Response Generation with RAG-NLI Verification
  2. Hyperlocal Service Booking Application
  3. AI Virtual Companion
- **Secondary Archive:** Dr. Crop, MERN Stack Applications

## Non-Functional Requirements
- **Performance:** Fast first paint, lazy-loaded 3D bundle, mobile GPU awareness, no jank over readable text.
- **Accessibility & UX:** Mobile-first responsive, keyboard navigable, strong light-mode contrast, `prefers-reduced-motion`, full usability without WebGL.
- **Security:** Input validation, parameterized SQL, rate limiting, hashed admin credentials & server-enforced auth (never UI-only hiding), zero secrets in Git, strict CORS, HTTPS in production.
- **Reliability & Maintainability:** Structured logging, global exception handling, separation of concerns, unit + integration tests, reproducible Docker setup.
- **Observability:** Health endpoints (`/health/live`, `/health/ready`), structured request/error logs, simple DB counters.
- **Cost:** Strictly \$0 free-tier infrastructure.

## Out-of-Scope (YAGNI Boundary)
- Full workflow automation engine / drip email campaigns / embedded AI chatbot (we design clean event/webhook *extension points* and CI/CD automation, not a custom Zapier).
- Multi-user accounts / public registration / complex RBAC.
- Rich-text CMS page builder.
- Heavy analytics/streaming stacks (Kafka, ClickHouse, Kubernetes in production).
- Paid domains, managed DBs, or paid hosting tiers.

## Core User Stories & Acceptance Criteria
- **US-01 (Hiring Manager — Project Explorer):** Filter projects by domain/tech without full reload; clean empty state + reset; clicking opens problem, architecture, trade-offs, tech stack, and links (or honest `Private/WIP`).
- **US-02 (Visitor — Contact):** Client + server validation; valid submit returns `201` and persists in PostgreSQL; rate limit breach returns `429` with clear UX.
- **US-03 (Owner — Admin/Settings):** Unauthenticated calls to admin APIs return `401 Unauthorized`; changes to visibility/settings persist in PostgreSQL and reflect immediately on the public site.
- **US-04 (DevOps/Ops — Health & Automation):** Push/PR triggers automated CI checks (lint/build/test); health endpoints accurately report API and DB connectivity.
