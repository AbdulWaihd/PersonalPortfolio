# Contact Module (Feature 03)

Implements the public contact inquiry write boundary defined in `docs/03-architecture.md` (`ADR-001`) and `docs/05-api-contract.md`:

- `Domain/ContactInquiry.cs` — Entity mapped to `contact_inquiries` with bounds matching DB `CHECK` constraints
- `Infrastructure/ContactInquiryConfiguration.cs` — EF Core mapping and composite index alignment
- `Infrastructure/LogNotificationSender.cs` — Stateless PII-free structured log stub adapter (`Singleton`)
- `Application/` — `ContactService` (server-side `contact_form_enabled` guard via `ISettingsQueries`, validation, persistence, post-commit alert dispatch) and `INotificationSender` port
- `Endpoints/ContactEndpoints.cs` — `POST /api/v1/contact` (`201` / `400` / `403` / `429` / `503`, sliding-window rate limit 5 req / 10 min / IP)

Feature 07 (Microservices Lab) will swap `LogNotificationSender` for an outbox/HTTP adapter targeting `Notification.Service` without changing `ContactService`.
