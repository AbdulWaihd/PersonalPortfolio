-- ============================================================
-- Feature 01 — Honest Seed Data (Idempotent — Safe to Re-Run)
-- Policy: ZERO fabricated metrics, URLs, testimonials, or dates.
-- Unsupplied fields remain NULL or explicit TODO markers for Admin editing.
-- ============================================================

BEGIN;

-- Single settings row (id = 1 enforced by CHECK constraint)
INSERT INTO site_settings (id, contact_form_enabled, maintenance_mode, open_to_work, announcement_text)
VALUES (1, TRUE, FALSE, TRUE, NULL)
ON CONFLICT (id) DO NOTHING;

-- Technologies from Sheikh Abdul Wahid's verified technical exposure
INSERT INTO technologies (name, slug, category, icon_key) VALUES
    ('JavaScript',    'javascript',    'language', 'javascript'),
    ('TypeScript',    'typescript',    'language', 'typescript'),
    ('Python',        'python',        'language', 'python'),
    ('C#',            'csharp',        'language', 'csharp'),
    ('SQL',           'sql',           'database', 'sql'),
    ('React',         'react',         'frontend', 'react'),
    ('React Native',  'react-native',  'mobile',   'react'),
    ('Expo',          'expo',          'mobile',   'expo'),
    ('Three.js',      'threejs',       'frontend', 'threejs'),
    ('Node.js',       'nodejs',        'backend',  'nodejs'),
    ('Express.js',    'expressjs',     'backend',  'express'),
    ('FastAPI',       'fastapi',       'backend',  'fastapi'),
    ('ASP.NET Core',  'aspnet-core',   'backend',  'dotnet'),
    ('PostgreSQL',    'postgresql',    'database', 'postgresql'),
    ('MongoDB',       'mongodb',       'database', 'mongodb'),
    ('Firebase',      'firebase',      'database', 'firebase'),
    ('Docker',        'docker',        'devops',   'docker'),
    ('Git',           'git',           'devops',   'git'),
    ('Machine Learning', 'machine-learning', 'ai', 'ml'),
    ('NLP',           'nlp',           'ai',       'nlp'),
    ('LLMs & RAG',    'llms-rag',      'ai',       'llm')
ON CONFLICT (slug) DO NOTHING;

-- Projects (3 featured flagship + 2 secondary archive)
INSERT INTO projects (
    slug, title, category, summary, problem_statement, architecture_notes, tradeoffs,
    github_url, live_url, is_featured, is_published, display_order
) VALUES
(
    'multi-llm-rag-nli-verification',
    'Multi-LLM Response Generation with RAG-NLI Verification',
    'ai',
    'Generates candidate answers across multiple language models and verifies factual claims against retrieved evidence using NLI.',
    'Single-LLM responses frequently produce unsupported or hallucinated claims without exposing verification signals.',
    'TODO: Confirm exact pipeline components (models, retriever, NLI scorer, and evaluation dataset) before publishing.',
    'TODO: Document latency vs. verification accuracy trade-offs observed during testing.',
    NULL, NULL, TRUE, TRUE, 1
),
(
    'hyperlocal-service-booking',
    'Hyperlocal Service Booking Application',
    'fullstack',
    'Mobile application for discovering and booking local services with authentication and API integration.',
    'Local service discovery and appointment booking require clean mobile workflows, dependable API calls, and state handling.',
    'Built with React Native, Expo, and TypeScript integrating backend APIs for authentication and booking flows.',
    'TODO: Document state management, offline/error handling, and backend architecture details.',
    NULL, NULL, TRUE, TRUE, 2
),
(
    'ai-virtual-companion',
    'AI Virtual Companion',
    'ai',
    'Interactive conversational AI experience centered on responsive client state and API-backed contextual dialogue.',
    'Conversational interfaces feel sluggish or brittle when async states, errors, and context handling are poorly structured.',
    'TODO: Add final architecture diagram and exact model/API integration details.',
    'TODO: Document response latency vs. context window trade-offs.',
    NULL, NULL, TRUE, TRUE, 3
),
(
    'dr-crop',
    'Dr. Crop',
    'ai',
    'Applied ML project focused on crop-related assistance and classification workflows.',
    'TODO: Add exact problem scope and dataset notes from the project repository.',
    'TODO: Confirm final frontend/backend/ML stack before publishing publicly.',
    'TODO: Document model accuracy limitations and field constraints.',
    NULL, NULL, FALSE, TRUE, 4
),
(
    'mern-stack-applications',
    'MERN Stack Applications',
    'fullstack',
    'Collection of full-stack CRUD and API-integrated web applications built with MongoDB, Express, React, and Node.js.',
    'Practicing end-to-end web delivery across client UI, REST APIs, and document persistence.',
    'React frontend communicating with Node.js/Express REST endpoints backed by MongoDB.',
    'Document storage enables rapid iteration, whereas relational modeling enforces stronger cross-entity integrity.',
    NULL, NULL, FALSE, TRUE, 5
)
ON CONFLICT (slug) DO NOTHING;

-- Project <-> Technology relationships (looked up cleanly by slug — zero hardcoded UUIDs)
INSERT INTO project_technologies (project_id, technology_id)
SELECT p.id, t.id
FROM (VALUES
    ('multi-llm-rag-nli-verification', 'python'),
    ('multi-llm-rag-nli-verification', 'fastapi'),
    ('multi-llm-rag-nli-verification', 'machine-learning'),
    ('multi-llm-rag-nli-verification', 'nlp'),
    ('multi-llm-rag-nli-verification', 'llms-rag'),

    ('hyperlocal-service-booking', 'react-native'),
    ('hyperlocal-service-booking', 'expo'),
    ('hyperlocal-service-booking', 'typescript'),

    ('ai-virtual-companion', 'python'),
    ('ai-virtual-companion', 'llms-rag'),
    ('ai-virtual-companion', 'react'),

    ('dr-crop', 'python'),
    ('dr-crop', 'machine-learning'),

    ('mern-stack-applications', 'mongodb'),
    ('mern-stack-applications', 'expressjs'),
    ('mern-stack-applications', 'react'),
    ('mern-stack-applications', 'nodejs'),
    ('mern-stack-applications', 'javascript')
) AS link(project_slug, tech_slug)
JOIN projects p ON p.slug = link.project_slug
JOIN technologies t ON t.slug = link.tech_slug
ON CONFLICT (project_id, technology_id) DO NOTHING;

-- Experience (company/dates intentionally left honest pending owner update via Admin)
INSERT INTO experience (company, role, summary, start_date, end_date, display_order)
VALUES (
    'Software Development Internship (TODO: Add Company Name)',
    'Software Development Intern',
    'React Native and TypeScript production app development, API integration, debugging, feature implementation, and Git-based collaborative workflows.',
    NULL,
    NULL,
    1
)
ON CONFLICT (company) DO NOTHING;

-- Education (verified CGPA from owner profile; dates left NULL until confirmed)
INSERT INTO education (institution, degree, score, start_date, end_date)
VALUES (
    'Islamic University of Science and Technology, Jammu and Kashmir, India',
    'B.Tech in Computer Science and Engineering',
    '8.2/10 CGPA',
    NULL,
    NULL
)
ON CONFLICT (institution) DO NOTHING;

COMMIT;
