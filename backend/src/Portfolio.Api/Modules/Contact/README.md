# Contact module

The public endpoint remains `POST /api/v1/contact`. Its rate limit is five attempts per IP in ten minutes. The server checks `ISettingsQueries` before validating or storing an inquiry.

## From the contact form to a receipt

1. The endpoint reuses a nonempty UUID from `X-Correlation-Id` or generates one. The response header, outbox metadata and delivery logs carry this value.
2. `ContactService` creates an inquiry and a separate event ID. One [EF Core save](https://learn.microsoft.com/en-us/ef/core/saving/transactions#default-transaction-behavior) commits both inserts. This is the **transactional outbox**. A crash after the commit leaves durable work for the API to resume.
3. A `201` confirms persistence. The receiver can still be offline. The later transition to `processed` illustrates **eventual consistency**. A failure after the retry budget requires intervention.
4. `ContactOutboxWorker` lives for the host's lifetime. It creates [a DI scope per poll](https://learn.microsoft.com/en-us/dotnet/core/extensions/scoped-service) to resolve a fresh processor, EF context and sender. The worker drains available rows one at a time and waits two seconds when idle.
5. The HTTP adapter sends only `eventId`, `eventType`, `occurredAt` and a fixed summary to the [internal endpoint](../../../../../docs/05-api-contract.md). The name, email and message stay in `contact_inquiries`. Even the inquiry ID stays inside the API database.

## Delivery and recovery

The claim is one PostgreSQL statement. [FOR UPDATE SKIP LOCKED](https://www.postgresql.org/docs/16/sql-select.html#SQL-FOR-UPDATE-SHARE) lets competing workers take different rows. The statement reserves one attempt and releases its lock before HTTP. EF compares the original status, attempt count and lease timestamp on completion so a late worker cannot overwrite a newer claim.

| State | Worker behavior |
| --- | --- |
| `pending` | Claim once `next_retry_at` is due. A retry waits 5 seconds and then 10 seconds, plus polling time. |
| `processing` | `next_retry_at` is a 30-second lease. An expired claim consumes its attempt. A third expired claim goes to `failed`. |
| `processed` | Success sets `processed_at`. No automatic redelivery. |
| `failed` | A permanent failure or exhausted budget stops delivery. Investigate, then replay the original ID using the [runbook](../../../../../PROJECT_PROGRESS.md#notification-lab). |

Connection failures, three-second timeouts, HTTP 408, 429 and 5xx qualify for up to three total attempts. A bad credential or invalid payload needs correction. Shutdown stops new claims and allows up to eight seconds for the current attempt and its database update.

An accepted POST can lose its reply. Under **at-least-once delivery**, the next POST uses the same event ID. The service makes receipt creation **idempotent** with a primary key and [SQLite ON CONFLICT DO NOTHING](https://sqlite.org/lang_upsert.html). Both the first acceptance and a duplicate return `204`. A receipt is the whole lab side effect. Sending a real email would require a separate plan for provider-side idempotency.

## Boundaries and SOLID

The **modular monolith** keeps Contact, Portfolio, Settings and Auth in one process with a shared PostgreSQL transaction boundary. The lab **microservice** has its own process, storage and failure modes. It receives no portfolio database credentials.

- **Single responsibility** separates contact validation and persistence, scheduling, transport and receipt storage.
- **Dependency inversion and interface segregation** keep the processor dependent on a single-method `INotificationSender` port.
- **Open/closed and substitution** let DI select the HTTP or log adapter. Both report one attempt with the same result type. This is the Strategy pattern, with an Adapter around HTTP.
- The channel is saved with each event. A standalone log worker cannot consume outstanding HTTP work. EF's existing unit of work handles atomic persistence.
