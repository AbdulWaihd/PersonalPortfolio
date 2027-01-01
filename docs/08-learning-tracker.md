# 08 — Learning Tracker

Legend: `[ ]` Not Started | `[~]` Introduced | `[B]` Implemented | `[P]` Practised/Explained | `[D]` Deferred for Deeper Study  
Special Focus Modules: **C (Architecture)**, **D (SOLID)**, **F (System Design)**, **G (Microservices)**, **L (DevOps & Automation)**

## Module A — Product Thinking
- `[P]` Problem identification, Target audience, User personas
- `[P]` Product objectives, Functional & Non-functional requirements
- `[P]` Requirement prioritisation (P0/P1/P2), MVP definition, Scope management (YAGNI)
- `[~]` User stories, Acceptance criteria, Technical feasibility, Product trade-offs

## Module B — UI/UX & Design Thinking
- `[ ]` Design thinking, User research, Information architecture, User journeys
- `[B]` Visual hierarchy, Wireframing, Prototyping, Design systems *(Direction D v3 light studio design tokens, CSS vars, Space Grotesk / Inter / IBM Plex Mono)*
- `[B]` Colour theory, Typography, Spacing/Grid systems, Responsive & Mobile-first design *(12-col split desktop vs inline mobile 3D stage)*
- `[B]` Accessibility, Interaction/Motion design, Micro-interactions, Loading/Empty/Error states *(skeletons, empty reset, offline fallback, `Motion: On/Off`, keyboard `⌘K` & `1–5`)*

## Module C — Software Architecture *(SPECIAL FOCUS)*
- `[~]` Architecture fundamentals, HLD, LLD
- `[~]` Layered, Clean, MVC, Client-Server, Monolith, Modular Monolith, Microservices
- `[~]` Service boundaries, Separation of concerns, Coupling & cohesion
- `[B]` Abstraction, Encapsulation, Dependency management, DIP, IoC, DI *(`INotificationSender` port + `LogNotificationSender` adapter registered in DI; `Contact` uses `ISettingsQueries` boundary)*
- `[~]` Domain modelling, Architectural Decision Records (ADRs)

## Module D — SOLID Principles & Clean Code *(SPECIAL FOCUS)*
- `[B]` SRP, OCP, LSP, ISP, DIP (violations, refactors, over-engineering limits) *(`ContactService` vs `INotificationSender`, `IPortfolioCommands` split from `IPortfolioQueries`)*
- `[ ]` DRY, KISS, YAGNI (`YAGNI` introduced in Phase 1), Composition over inheritance
- `[ ]` Clean code, Naming conventions, Refactoring, Maintainability

## Module E — Design Patterns
- `[B]` Factory, Strategy, Repository, Observer, Adapter, Singleton, Dependency Injection *(Adapter + Strategy via `LogNotificationSender : INotificationSender`; DI lifetimes: `Singleton` stateless log adapter vs `Scoped` services/`DbContext`)*

## Module F — System Design *(SPECIAL FOCUS)*
- `[~]` Requirements & capacity estimation (100 / 10k / 1M visitors/day)
- `[~]` Request-response lifecycle, HTTP/HTTPS, DNS, Client-server, REST, Statelessness
- `[~]` DB selection, Indexing, Caching, CDN, Reverse proxy, Load balancing
- `[~]` Vertical vs. horizontal scaling, Availability, Reliability, Fault tolerance, Latency, Throughput
- `[B]` Rate limiting, Logging, Monitoring, Observability, Security fundamentals, API versioning *(IP sliding-window `UseRateLimiter`, `429 ProblemDetails` + `Retry-After`, PII-free structured logs, server-side `contact_form_enabled` guard; `ForwardedHeaders` noted for proxy prod)*
- `[~]` Async processing, Message queues, Event-driven architecture & Automation hooks

## Module G — Microservices *(SPECIAL FOCUS)*
- `[ ]` Concept, Monolith vs. Modular Monolith vs. Microservices, Service boundaries, DB per service
- `[ ]` Sync vs. async communication, API gateway, Service discovery
- `[ ]` Distributed transactions, Eventual consistency, Retries, Timeouts, Circuit breakers
- `[ ]` Distributed logging, Failure isolation, 2-service practical lab (`Portfolio API` + `Contact Service`)

## Module H — Frontend Engineering
- `[B]` JS execution, TS type system (inference, interfaces/types, generics, unions, narrowing) *(strict TS DTOs, discriminated route union, typed `ApiError`)*
- `[B]` Components, JSX, Props, State, Rendering, Virtual DOM, Reconciliation, Lifecycle *(single persistent `WahidStage` kept mounted across route transitions)*
- `[B]` Hooks (`useState`, `useEffect`, `useRef`, `useMemo`, `useCallback`, custom hooks) *(`usePortfolioBootstrap`, `AbortController` cleanup, `ResizeObserver`)*
- `[B]` Forms/controlled components, Async JS/Promises, API integration, Error boundaries *(`ContactSection` handling `201`/`400`/`403`/`429`/`503`, `SceneErrorBoundary`)*
- `[B]` Composition, State management, Code splitting, Lazy loading, Performance *(manual Vite `three` chunk, `dist/index.html` `0.74 kB`, separate cacheable `intro.mp3`)*

## Module I — 3D Web Development
- `[B]` Browser graphics, WebGL, Three.js, React Three Fiber, Drei *(raw Three.js `0.180` WebGL2 + custom normal-lookup matcap shader integrated cleanly via React wrapper)*
- `[B]` Scene, Camera, Renderer, Mesh, Geometry, Material, Textures, Lighting, Shadows *(per-instance `SceneAssetRegistry` disposal for React StrictMode safety)*
- `[B]` Coordinates, Vectors, Rotation, Animation loops, Frame rate, Delta time *(clamped `dt`, 4-chapter pose interpolation, lip-sync audio clock)*
- `[B]` Raycasting, Mouse/scroll interaction, GLTF/GLB, Optimisation, GPU/Mobile perf *(pointer raycast on 5 targets, drag-orbit, DPR cap, narrow-viewport scroll pause)*
- `[B]` Reduced motion & non-WebGL fallbacks *(`prefers-reduced-motion`, software z-buffer rasterizer fallback, `webglcontextlost` recovery, `SceneErrorBoundary`)*

## Module J — C# & .NET Backend
- `[ ]` .NET, Compilation, CLR, Value vs. reference types, OOP, Interfaces, Access modifiers
- `[ ]` Generics, Collections, LINQ, Delegates, `async`/`await`, Tasks, Exceptions
- `[B]` ASP.NET Core startup, Request pipeline, Middleware, Controllers/Routing, Model binding *(Minimal API route groups, ordered exception/status-code/CORS middleware)*
- `[B]` DTOs, Validation, DI & lifetimes, Config, Env vars, EF Core & migrations *(Immutable record DTOs, Scoped `DbContext` + query services, `.env` loader, snake_case EF Core mappings)*
- `[B]` REST APIs, Status codes, Global exception handling, Logging, CORS, OpenAPI *(`ProblemDetails` + `traceId`, JSON console logging, health checks, OpenAPI 3.1.1 Dev-only)*

## Module K — SQL & Database Engineering
- `[B]` Relational model, Tables/types, PK/FK/Candidate/Composite keys, Constraints *(6/6 constraint tests passed live on `portfolio-db`)*
- `[B]` 1:1, 1:N, M:N, ER diagrams, Normalisation (1NF, 2NF, 3NF)
- `[B]` Raw SQL (`SELECT`, `INSERT`, `UPDATE`, `DELETE`, `WHERE`, `GROUP BY`, `HAVING`, `ORDER BY`, `JOIN`, Subqueries, Aggregates) *(`sql/01_schema.sql`, `02_seed.sql`, `03_queries.sql` verified)*
- `[B]` Indexes, Execution plans, Transactions, ACID, Migrations, ORM vs. raw SQL, Connection pooling *(`EXPLAIN ANALYZE` verified `idx_project_technologies_tech_id`; EF Core read SQL inspected for zero N+1)*

## Module L — Professional Workflow, Automation & DevOps *(SPECIAL FOCUS)*
- `[ ]` Git fundamentals, Repo structure, Branching, Commits, PRs, Reviews, Merge conflicts
- `[ ]` Debugging, Browser DevTools, Network inspection
- `[B]` Unit, API integration and component testing with xUnit, PostgreSQL Testcontainers, WebApplicationFactory, Vitest and React Testing Library. [Runbook and examples](../PROJECT_PROGRESS.md#running-the-tests)
- `[B]` Docker images, Containers, Dockerfiles, Docker Compose *(Compose + DB volume + healthcheck running live; API Dockerfile on Day 10)*
- `[B]` GitHub Actions CI, test artifacts and Compose readiness. Deployment remains pending.
- `[ ]` Deployment, Environment/secret management, Production config, Documentation
