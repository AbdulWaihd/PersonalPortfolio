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
- `[ ]` Visual hierarchy, Wireframing, Prototyping, Design systems
- `[ ]` Colour theory, Typography, Spacing/Grid systems, Responsive & Mobile-first design
- `[ ]` Accessibility, Interaction/Motion design, Micro-interactions, Loading/Empty/Error states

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
- `[ ]` JS execution, TS type system (inference, interfaces/types, generics, unions, narrowing)
- `[ ]` Components, JSX, Props, State, Rendering, Virtual DOM, Reconciliation, Lifecycle
- `[ ]` Hooks (`useState`, `useEffect`, `useRef`, `useMemo`, `useCallback`, custom hooks)
- `[ ]` Forms/controlled components, Async JS/Promises, API integration, Error boundaries
- `[ ]` Composition, State management, Code splitting, Lazy loading, Performance

## Module I — 3D Web Development
- `[ ]` Browser graphics, WebGL, Three.js, React Three Fiber, Drei
- `[ ]` Scene, Camera, Renderer, Mesh, Geometry, Material, Textures, Lighting, Shadows
- `[ ]` Coordinates, Vectors, Rotation, Animation loops, Frame rate, Delta time
- `[ ]` Raycasting, Mouse/scroll interaction, GLTF/GLB, Optimisation, GPU/Mobile perf
- `[ ]` Reduced motion & non-WebGL fallbacks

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
- `[ ]` Unit, Integration & API testing
- `[B]` Docker images, Containers, Dockerfiles, Docker Compose *(Compose + DB volume + healthcheck running live; API Dockerfile on Day 10)*
- `[ ]` CI/CD pipelines, GitHub Actions, Automation workflows
- `[ ]` Deployment, Environment/secret management, Production config, Documentation
