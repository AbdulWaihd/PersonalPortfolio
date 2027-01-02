-- ============================================================
-- Feature 01 — Portfolio PostgreSQL Schema (3NF, Idempotent)
-- Engine: PostgreSQL 16+
-- Notes:
--   * All timestamps use TIMESTAMPTZ (stored in UTC).
--   * Business invariants are enforced via DB constraints so no
--     buggy script or concurrent request can corrupt state.
--   * start_date on experience/education is nullable so unsupplied
--     real dates are never fabricated.
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Projects (featured flagship + secondary archive)
CREATE TABLE IF NOT EXISTS projects (
    id                 UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    slug               TEXT         NOT NULL UNIQUE,
    title              TEXT         NOT NULL,
    category           TEXT         NOT NULL CHECK (category IN ('ai', 'fullstack', 'systems', 'other')),
    summary            TEXT         NOT NULL,
    problem_statement  TEXT         NOT NULL,
    architecture_notes TEXT         NOT NULL,
    tradeoffs          TEXT         NOT NULL,
    github_url         TEXT         NULL,
    live_url           TEXT         NULL,
    is_featured        BOOLEAN      NOT NULL DEFAULT FALSE,
    is_published       BOOLEAN      NOT NULL DEFAULT TRUE,
    display_order      INT          NOT NULL DEFAULT 0 CHECK (display_order >= 0),
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- 2. Technologies (single source of truth — 3NF)
CREATE TABLE IF NOT EXISTS technologies (
    id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name     TEXT NOT NULL UNIQUE,
    slug     TEXT NOT NULL UNIQUE,
    category TEXT NOT NULL CHECK (category IN ('frontend', 'backend', 'database', 'ai', 'devops', 'mobile', 'language')),
    icon_key TEXT NULL
);

-- 3. Many-to-many junction table: projects <-> technologies
CREATE TABLE IF NOT EXISTS project_technologies (
    project_id    UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    technology_id UUID NOT NULL REFERENCES technologies(id) ON DELETE RESTRICT,
    PRIMARY KEY (project_id, technology_id)
);

-- 4. Contact inquiries (public write flow)
CREATE TABLE IF NOT EXISTS contact_inquiries (
    id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    sender_name  TEXT        NOT NULL CHECK (char_length(trim(sender_name)) BETWEEN 2 AND 120),
    sender_email TEXT        NOT NULL CHECK (char_length(trim(sender_email)) BETWEEN 5 AND 254),
    message      TEXT        NOT NULL CHECK (char_length(trim(message)) BETWEEN 10 AND 4000),
    status       TEXT        NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'read', 'replied', 'archived')),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Site settings (strictly single row enforced by CHECK id = 1)
CREATE TABLE IF NOT EXISTS site_settings (
    id                   INT         PRIMARY KEY CHECK (id = 1),
    contact_form_enabled BOOLEAN     NOT NULL DEFAULT TRUE,
    maintenance_mode     BOOLEAN     NOT NULL DEFAULT FALSE,
    open_to_work         BOOLEAN     NOT NULL DEFAULT TRUE,
    announcement_text    TEXT        NULL,
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Resume download event tracking
CREATE TABLE IF NOT EXISTS resume_downloads (
    id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    resume_version TEXT        NOT NULL DEFAULT 'v1',
    source         TEXT        NULL,
    downloaded_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Professional experience
CREATE TABLE IF NOT EXISTS experience (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company       TEXT NOT NULL UNIQUE,
    role          TEXT NOT NULL,
    summary       TEXT NOT NULL,
    start_date    DATE NULL,
    end_date      DATE NULL,
    display_order INT  NOT NULL DEFAULT 0 CHECK (display_order >= 0),
    CONSTRAINT chk_experience_dates CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)
);

-- 8. Education
CREATE TABLE IF NOT EXISTS education (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution TEXT NOT NULL UNIQUE,
    degree      TEXT NOT NULL,
    score       TEXT NULL,
    start_date  DATE NULL,
    end_date    DATE NULL,
    CONSTRAINT chk_education_dates CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)
);

-- 9. Certifications
CREATE TABLE IF NOT EXISTS certifications (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title          TEXT NOT NULL,
    issuer         TEXT NOT NULL,
    credential_url TEXT NULL,
    issued_at      DATE NULL,
    UNIQUE (title, issuer)
);

-- 10. Single-owner admin account (populated securely via Auth feature; never seed plaintext/default passwords)
CREATE TABLE IF NOT EXISTS admin_users (
    id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    email         TEXT        NOT NULL UNIQUE,
    password_hash TEXT        NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_login_at TIMESTAMPTZ NULL
);

-- 11. Transactional Outbox (contact notifications)
CREATE TABLE IF NOT EXISTS outbox_events (
    id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    event_type    TEXT        NOT NULL,
    payload       JSONB       NOT NULL,
    status        TEXT        NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'processed', 'failed')),
    attempts      INT         NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    next_retry_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    processed_at  TIMESTAMPTZ NULL
);

-- ============================================================
-- Indexes (aligned with real query patterns in docs/05)
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_projects_public_order
    ON projects (is_published, is_featured DESC, display_order ASC);

-- Critical reverse-lookup index for filtering projects BY technology_id
CREATE INDEX IF NOT EXISTS idx_project_technologies_tech_id
    ON project_technologies (technology_id);

CREATE INDEX IF NOT EXISTS idx_contact_inquiries_status_created
    ON contact_inquiries (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_resume_downloads_time
    ON resume_downloads (downloaded_at DESC);

-- Status lookups, including terminal failures for manual recovery
CREATE INDEX IF NOT EXISTS idx_outbox_events_pending
    ON outbox_events (status, next_retry_at)
    WHERE status IN ('pending', 'failed');

-- The worker also checks for expired processing leases, in due-time order.
CREATE INDEX IF NOT EXISTS idx_outbox_events_due
    ON outbox_events (next_retry_at, id)
    WHERE status IN ('pending', 'processing');
-- Existing databases can apply this file without changing site content.
CREATE TABLE IF NOT EXISTS site_customization (
    id       INT   PRIMARY KEY CHECK (id = 1),
    revision INT   NOT NULL DEFAULT 0 CHECK (revision >= 0),
    document JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(document) = 'object')
);

INSERT INTO site_customization (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
