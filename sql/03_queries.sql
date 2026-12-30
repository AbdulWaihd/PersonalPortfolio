-- ============================================================
-- Feature 01 — Verification, Reference Queries & EXPLAIN Plans
-- Demonstrates real relational SQL patterns before introducing EF Core.
-- ============================================================

-- 1. Public portfolio listing with aggregated technology tags (JSON array)
SELECT
    p.slug,
    p.title,
    p.category,
    p.is_featured,
    COALESCE(
        ARRAY_AGG(t.name ORDER BY t.name) FILTER (WHERE t.id IS NOT NULL),
        '{}'
    ) AS technologies
FROM projects p
LEFT JOIN project_technologies pt ON pt.project_id = p.id
LEFT JOIN technologies t ON t.id = pt.technology_id
WHERE p.is_published = TRUE
GROUP BY p.id
ORDER BY p.is_featured DESC, p.display_order ASC;

-- 2. Reverse-lookup filter: all published projects using 'react'
SELECT p.slug, p.title, p.category
FROM projects p
JOIN project_technologies pt ON pt.project_id = p.id
JOIN technologies t ON t.id = pt.technology_id
WHERE p.is_published = TRUE
  AND t.slug = 'react'
ORDER BY p.display_order ASC;

-- 3. Technology usage counts (HAVING filters aggregated groups, unlike WHERE)
SELECT t.name, COUNT(pt.project_id) AS project_count
FROM technologies t
JOIN project_technologies pt ON pt.technology_id = t.id
GROUP BY t.id, t.name
HAVING COUNT(pt.project_id) >= 2
ORDER BY project_count DESC, t.name ASC;

-- 4. Public site settings snapshot
SELECT id, contact_form_enabled, maintenance_mode, open_to_work
FROM site_settings
WHERE id = 1;

-- 5. Query plan check for reverse-lookup filter
EXPLAIN ANALYZE
SELECT p.slug, p.title
FROM projects p
JOIN project_technologies pt ON pt.project_id = p.id
JOIN technologies t ON t.id = pt.technology_id
WHERE t.slug = 'typescript';
