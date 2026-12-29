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
| `POST` | `/api/v1/auth/login` | Verify owner email + password, issue `HttpOnly; Secure; SameSite=Lax` cookie | `200` / `401` / `429` | Rate limit 5 attempts/min/IP |
| `POST` | `/api/v1/auth/logout` | Clear auth cookie | `204` | Requires CSRF token |
| `GET` | `/api/v1/auth/me` | Return current owner session info | `200` / `401` | Used by `/admin` guard |

## 3. Protected Owner Endpoints (`[Authorize]` + CSRF Token Required)
All return `401 Unauthorized` when unauthenticated (never rely on UI-only hiding).

| Method | Route | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/v1/admin/overview` | Real DB counts (projects, inquiries by status, resume downloads) + health snapshot |
| `GET` | `/api/v1/admin/projects` | List all projects (including unpublished drafts) |
| `POST` | `/api/v1/admin/projects` | Create project + tech associations |
| `PUT` | `/api/v1/admin/projects/{id}` | Update project & reorder |
| `DELETE` | `/api/v1/admin/projects/{id}` | Delete project |
| `GET` | `/api/v1/admin/inquiries` | List inquiries (`?status=`) |
| `PATCH` | `/api/v1/admin/inquiries/{id}` | Update status (`new` → `read` → `replied` → `archived`) |
| `PATCH` | `/api/v1/admin/settings` | Update `contactFormEnabled`, `maintenanceMode`, `openToWork`, `announcementText` |
| `POST` / `DELETE` | `/api/v1/admin/technologies` | Manage technology taxonomy |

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
