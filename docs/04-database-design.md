# 04 — Database Design

**Status:** Feature 01 Implemented & Verified on PostgreSQL 16.16 (`portfolio-db`)  
**Engine:** PostgreSQL 16+ (local Docker + Neon free tier in prod)
**Implemented SQL:** `sql/01_schema.sql`, `sql/02_seed.sql`, `sql/03_queries.sql`  
**Honesty Adjustment:** `experience.start_date` and `education.start_date` are `DATE NULL` (plus `UNIQUE` on `experience.company`, `education.institution`, and `(title, issuer)` on `certifications`) so unsupplied dates are never fabricated and seeds remain strictly idempotent.

## 1. Entity-Relationship Diagram
```mermaid
erDiagram
    PROJECTS ||--o{ PROJECT_TECHNOLOGIES : has
    TECHNOLOGIES ||--o{ PROJECT_TECHNOLOGIES : used_in

    PROJECTS {
        uuid id PK
        text slug UK
        text title
        text category "CHECK enum"
        text summary
        text problem_statement
        text architecture_notes
        text tradeoffs
        text github_url "nullable"
        text live_url "nullable"
        boolean is_featured
        boolean is_published
        int display_order
        timestamptz created_at
        timestamptz updated_at
    }

    TECHNOLOGIES {
        uuid id PK
        text name UK
        text slug UK
        text category
        text icon_key "nullable"
    }

    PROJECT_TECHNOLOGIES {
        uuid project_id PK,FK
        uuid technology_id PK,FK
    }

    CONTACT_INQUIRIES {
        uuid id PK
        text sender_name
        text sender_email
        text message
        text status "CHECK ('new','read','replied','archived')"
        timestamptz created_at
    }

    SITE_SETTINGS {
        int id PK "CHECK (id = 1)"
        boolean contact_form_enabled
        boolean maintenance_mode
        boolean open_to_work
        text announcement_text "nullable"
        timestamptz updated_at
    }

    RESUME_DOWNLOADS {
        uuid id PK
        text resume_version
        text source "nullable"
        timestamptz downloaded_at
    }

    EXPERIENCE {
        uuid id PK
        text company
        text role
        text summary
        date start_date
        date end_date "nullable; CHECK >= start_date"
        int display_order
    }

    EDUCATION {
        uuid id PK
        text institution
        text degree
        text score "nullable"
        date start_date
        date end_date "nullable; CHECK >= start_date"
    }

    CERTIFICATIONS {
        uuid id PK
        text title
        text issuer
        text credential_url "nullable"
        date issued_at
    }

    ADMIN_USERS {
        uuid id PK
        text email UK
        text password_hash
        timestamptz created_at
        timestamptz last_login_at "nullable"
    }

    OUTBOX_EVENTS {
        uuid id PK "Milestone 3 Lab"
        text event_type
        jsonb payload
        text status "CHECK ('pending','processing','processed','failed')"
        int attempts
        timestamptz next_retry_at
        timestamptz created_at
        timestamptz processed_at "nullable"
    }
```

## 2. Key Constraints & Integrity Rules
- **3NF Normalized:** Technologies live once in `technologies` (no repeated comma strings or duplicated rows).
- **Composite PK `(project_id, technology_id)`** prevents duplicate links on `project_technologies`.
- **Single-row guarantee:** `site_settings` enforces `CHECK (id = 1)` so conflicting rows are impossible.
- **Status enums via `CHECK`:** Prevent invalid typos (`'banana'`, `'New'`) at the DB layer.
- **Date validation:** `CHECK (end_date IS NULL OR end_date >= start_date)` on `experience` and `education`.
- **Delete rules:**
  - `project_technologies.project_id` → `ON DELETE CASCADE` (deleting a project cleans its links).
  - `project_technologies.technology_id` → `ON DELETE RESTRICT` (prevents silently deleting a tech still linked to a project!).

## 3. Planned Indexes (Explain-Analyzed in Phase 6)
- `projects(slug)` — unique B-tree (fast case-study lookup).
- `projects(is_published, is_featured, display_order)` — composite index matching public list query.
- `project_technologies(technology_id)` — **critical!** The composite PK `(project_id, technology_id)` indexes lookups by `project_id`, *not* filtering by `technology_id` alone.
- `contact_inquiries(status, created_at DESC)` — fast Admin inbox sorting.
- `outbox_events(status, next_retry_at)` supports pending and failed event lookups.
- `outbox_events(next_retry_at, id)` covers pending work and expired processing leases in the order the Feature 07 worker claims them. Processed history and terminal failures stay outside this partial index.

## 4. Workflow Rule
We write **raw SQL schema + seed + practice queries** (`JOIN`, `GROUP BY`, `HAVING`, subqueries, transactions, `EXPLAIN ANALYZE`) inside `/sql/` **before** generating EF Core migrations, and then inspect the exact SQL EF Core generates.
