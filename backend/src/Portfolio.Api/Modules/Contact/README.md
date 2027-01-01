# Contact Module (Reserved Boundary — Feature 03)

This folder establishes the modular monolith boundary defined in `docs/03-architecture.md` (`ADR-001`).

Feature 03 will implement inside this module:
- `Domain/` — `ContactInquiry` entity (`contact_inquiries`)
- `Infrastructure/` — EF Core mapping
- `Application/` — Validation, `contact_form_enabled` server guard, `INotificationSender` port + log stub adapter
- `Endpoints/` — `POST /api/v1/contact` with rate limiting (`429`)

No endpoints or entities are implemented here in Feature 02.
