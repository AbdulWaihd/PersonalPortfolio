# 05 — API Contract (`/api/v1`)

**Status:** Locked (Phase 2)  
**Conventions:** JSON camelCase, UTC ISO-8601 timestamps, `ProblemDetails` (`application/problem+json`) on errors, OpenAPI/Swagger in dev.

## 1. Public Endpoints
| Method | Route | Purpose | Success | Notes |
| :--- | :--- | :--- | :---: | :--- |
| `GET` | `/health/live` | Process liveness | `200` | No DB dependency |
| `GET` | `/health/ready` | Readiness (checks DB) | `200` / `503` | Used by monitoring & Health view |
| `GET` | `/api/v1/settings/public` | Public feature flags (`contactFormEnabled`, `maintenanceMode`, `openToWork`, `announcementText`) | `200` | Short CDN cache (`max-age=60`) |
| `GET` | `/api/v1/projects` | List published projects (`?category=&tech=&featured=`) | `200` | Returns array + technology tags |
| `GET` | `/api/v1/projects/{slug}` | Single published project case study | `200` / `404` | Full problem/architecture/tradeoffs |
| `GET` | `/api/v1/technologies` | Available tech tags for filters & expertise | `200` | Grouped or flat list |
| `GET` | `/api/v1/profile` | Experience, education & certifications snapshot | `200` | Single aggregated read |
| `POST` | `/api/v1/contact` | Submit contact inquiry | `201` / `400` / `403` / `429` | Checks `contactFormEnabled` server-side (`403` if off); rate limit 5/10 min/IP |
| `POST` | `/api/v1/resume/download` | Record resume download event | `201` / `429` | Atomic insert/count; async non-blocking |

## 2. Authentication Endpoints
| Method | Route | Purpose | Success | Notes |
| :--- | :--- | :--- | :---: | :--- |
| `GET` | `/api/v1/auth/csrf` | Return `{ "token": "…" }` and set the antiforgery cookie if needed | `200` | Available before and after sign-in |
| `POST` | `/api/v1/auth/login` | Accept `{ email, password }` and issue the owner session cookie | `200` / `400` / `401` / `429` | Requires CSRF token. Limit 5 attempts/min/IP with `Retry-After` |
| `POST` | `/api/v1/auth/logout` | Clear auth cookie | `204` / `400` / `401` | Requires owner session and CSRF token |
| `GET` | `/api/v1/auth/me` | Return current owner session info | `200` / `401` | Used by `/admin` guard |

Sign-in and `/me` return `{ "email": "…" }`. The owner cookie is host-only with `HttpOnly`, `Secure`, `SameSite=Lax` and an eight-hour ticket lifetime. Fetch `/auth/csrf` on the same origin and send its token as `X-CSRF-TOKEN` on login, logout and settings writes. Fetch a new token after signing in. Missing or invalid tokens return `400 ProblemDetails`. Auth and owner responses use `Cache-Control: no-store`. [ASP.NET Core antiforgery](https://learn.microsoft.com/en-us/aspnet/core/security/anti-request-forgery?view=aspnetcore-10.0)

## 3. Protected Owner Endpoints

All return `401 Unauthorized` when unauthenticated. Owner mutations also require the CSRF token header.

| Method | Route | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/v1/admin/overview` | Real DB counts (projects, inquiries by status, resume downloads) + health snapshot |
| `GET` | `/api/v1/admin/projects` | List all projects (including unpublished drafts) |
| `POST` | `/api/v1/admin/projects` | Create project + tech associations |
| `PUT` | `/api/v1/admin/projects/{id}` | Update project & reorder |
| `DELETE` | `/api/v1/admin/projects/{id}` | Delete project |
| `GET` | `/api/v1/admin/inquiries` | List inquiries (`?status=`) |
| `PATCH` | `/api/v1/admin/inquiries/{id}` | Update status (`new` → `read` → `replied` → `archived`) |
| `GET` | `/api/v1/admin/settings` | Read the current settings from PostgreSQL |
| `PATCH` | `/api/v1/admin/settings` | Update `contactFormEnabled`, `maintenanceMode`, `openToWork`, `announcementText` |
| `POST` / `DELETE` | `/api/v1/admin/technologies` | Manage technology taxonomy |

The settings `GET` and `PATCH` return the same fields as the public settings response. A `PATCH` can include any subset of the settings. `announcementText` accepts plain text up to 500 characters after trimming. Send `null` or blank text to clear the announcement. The contact endpoint reads the current setting directly from PostgreSQL. The public settings endpoint retains its 60-second cache lifetime.

## 4. Standard Error Shape (`ProblemDetails`)
```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.1",
  "title": "Validation failed",
  "status": 400,
  "detail": "One or more fields are invalid.",
  "traceId": "00-abc123...",
  "errors": {
    "email": ["A valid email address is required."]
  }
}
```

## 5. Microservices Lab Contract (Milestone 3 — Internal Docker Network)
`Portfolio.Api` (or outbox worker) → `POST http://notification-service:8080/internal/v1/notifications`
```json
{
  "eventId": "uuid-for-idempotency",
  "eventType": "ContactInquiryCreated",
  "occurredAt": "2026-12-29T00:00:00Z",
  "summary": "New inquiry received (redacted preview)"
}
```
- Header: `X-Internal-Api-Key` (shared secret via env var) + `X-Correlation-Id` (distributed log tracing).
- Policy: `3s` timeout, exponential backoff retry (max 3 attempts), idempotent dedupe by `eventId`.
