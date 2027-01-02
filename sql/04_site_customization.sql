-- Existing databases can apply this file without changing site content.
CREATE TABLE IF NOT EXISTS site_customization (
    id       INT   PRIMARY KEY CHECK (id = 1),
    revision INT   NOT NULL DEFAULT 0 CHECK (revision >= 0),
    document JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(document) = 'object')
);

INSERT INTO site_customization (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
