import type {
  ProfileDto,
  ProjectDetailDto,
  ProjectSummaryDto,
  PublicSettingsDto,
  TechnologyDto,
} from './types';

/**
 * Honest static fallback mirrored directly from sql/02_seed.sql (ADR-004).
 * Zero fabricated URLs, metrics, dates, or testimonials.
 * Rendered immediately while the backend wakes from cold start or is unreachable.
 */
export const FALLBACK_SETTINGS: PublicSettingsDto = {
  contactFormEnabled: true,
  maintenanceMode: false,
  openToWork: true,
  announcementText: null,
};

export const FALLBACK_TECHNOLOGIES: TechnologyDto[] = [
  { id: 'fb-tech-javascript', name: 'JavaScript', slug: 'javascript', category: 'language', iconKey: 'javascript', projectCount: 1 },
  { id: 'fb-tech-typescript', name: 'TypeScript', slug: 'typescript', category: 'language', iconKey: 'typescript', projectCount: 1 },
  { id: 'fb-tech-python', name: 'Python', slug: 'python', category: 'language', iconKey: 'python', projectCount: 3 },
  { id: 'fb-tech-csharp', name: 'C#', slug: 'csharp', category: 'language', iconKey: 'csharp', projectCount: 0 },
  { id: 'fb-tech-sql', name: 'SQL', slug: 'sql', category: 'database', iconKey: 'sql', projectCount: 0 },
  { id: 'fb-tech-react', name: 'React', slug: 'react', category: 'frontend', iconKey: 'react', projectCount: 2 },
  { id: 'fb-tech-react-native', name: 'React Native', slug: 'react-native', category: 'mobile', iconKey: 'react', projectCount: 1 },
  { id: 'fb-tech-expo', name: 'Expo', slug: 'expo', category: 'mobile', iconKey: 'expo', projectCount: 1 },
  { id: 'fb-tech-threejs', name: 'Three.js', slug: 'threejs', category: 'frontend', iconKey: 'threejs', projectCount: 0 },
  { id: 'fb-tech-nodejs', name: 'Node.js', slug: 'nodejs', category: 'backend', iconKey: 'nodejs', projectCount: 1 },
  { id: 'fb-tech-expressjs', name: 'Express.js', slug: 'expressjs', category: 'backend', iconKey: 'express', projectCount: 1 },
  { id: 'fb-tech-fastapi', name: 'FastAPI', slug: 'fastapi', category: 'backend', iconKey: 'fastapi', projectCount: 1 },
  { id: 'fb-tech-aspnet-core', name: 'ASP.NET Core', slug: 'aspnet-core', category: 'backend', iconKey: 'dotnet', projectCount: 0 },
  { id: 'fb-tech-postgresql', name: 'PostgreSQL', slug: 'postgresql', category: 'database', iconKey: 'postgresql', projectCount: 0 },
  { id: 'fb-tech-mongodb', name: 'MongoDB', slug: 'mongodb', category: 'database', iconKey: 'mongodb', projectCount: 1 },
  { id: 'fb-tech-firebase', name: 'Firebase', slug: 'firebase', category: 'database', iconKey: 'firebase', projectCount: 0 },
  { id: 'fb-tech-docker', name: 'Docker', slug: 'docker', category: 'devops', iconKey: 'docker', projectCount: 0 },
  { id: 'fb-tech-git', name: 'Git', slug: 'git', category: 'devops', iconKey: 'git', projectCount: 0 },
  { id: 'fb-tech-machine-learning', name: 'Machine Learning', slug: 'machine-learning', category: 'ai', iconKey: 'ml', projectCount: 2 },
  { id: 'fb-tech-nlp', name: 'NLP', slug: 'nlp', category: 'ai', iconKey: 'nlp', projectCount: 1 },
  { id: 'fb-tech-llms-rag', name: 'LLMs & RAG', slug: 'llms-rag', category: 'ai', iconKey: 'llm', projectCount: 2 },
];

const FALLBACK_TIMESTAMP = '2026-12-30T00:00:00Z';

export const FALLBACK_PROJECT_DETAILS: ProjectDetailDto[] = [
  {
    id: 'fb-proj-multi-llm',
    slug: 'multi-llm-rag-nli-verification',
    title: 'Multi-LLM Response Generation with RAG-NLI Verification',
    category: 'ai',
    summary:
      'Generates candidate answers across multiple language models and verifies factual claims against retrieved evidence using NLI.',
    problemStatement:
      'Single-LLM responses frequently produce unsupported or hallucinated claims without exposing verification signals.',
    architectureNotes:
      'TODO: Confirm exact pipeline components (models, retriever, NLI scorer, and evaluation dataset) before publishing.',
    tradeoffs: 'TODO: Document latency vs. verification accuracy trade-offs observed during testing.',
    githubUrl: null,
    liveUrl: null,
    isFeatured: true,
    displayOrder: 1,
    createdAt: FALLBACK_TIMESTAMP,
    updatedAt: FALLBACK_TIMESTAMP,
    technologies: [
      { name: 'Python', slug: 'python', category: 'language', iconKey: 'python' },
      { name: 'FastAPI', slug: 'fastapi', category: 'backend', iconKey: 'fastapi' },
      { name: 'Machine Learning', slug: 'machine-learning', category: 'ai', iconKey: 'ml' },
      { name: 'NLP', slug: 'nlp', category: 'ai', iconKey: 'nlp' },
      { name: 'LLMs & RAG', slug: 'llms-rag', category: 'ai', iconKey: 'llm' },
    ],
  },
  {
    id: 'fb-proj-hyperlocal',
    slug: 'hyperlocal-service-booking',
    title: 'Hyperlocal Service Booking Application',
    category: 'fullstack',
    summary:
      'Mobile application for discovering and booking local services with authentication and API integration.',
    problemStatement:
      'Local service discovery and appointment booking require clean mobile workflows, dependable API calls, and state handling.',
    architectureNotes:
      'Built with React Native, Expo, and TypeScript integrating backend APIs for authentication and booking flows.',
    tradeoffs: 'TODO: Document state management, offline/error handling, and backend architecture details.',
    githubUrl: null,
    liveUrl: null,
    isFeatured: true,
    displayOrder: 2,
    createdAt: FALLBACK_TIMESTAMP,
    updatedAt: FALLBACK_TIMESTAMP,
    technologies: [
      { name: 'React Native', slug: 'react-native', category: 'mobile', iconKey: 'react' },
      { name: 'Expo', slug: 'expo', category: 'mobile', iconKey: 'expo' },
      { name: 'TypeScript', slug: 'typescript', category: 'language', iconKey: 'typescript' },
    ],
  },
  {
    id: 'fb-proj-companion',
    slug: 'ai-virtual-companion',
    title: 'AI Virtual Companion',
    category: 'ai',
    summary:
      'Interactive conversational AI experience centered on responsive client state and API-backed contextual dialogue.',
    problemStatement:
      'Conversational interfaces feel sluggish or brittle when async states, errors, and context handling are poorly structured.',
    architectureNotes: 'TODO: Add final architecture diagram and exact model/API integration details.',
    tradeoffs: 'TODO: Document response latency vs. context window trade-offs.',
    githubUrl: null,
    liveUrl: null,
    isFeatured: true,
    displayOrder: 3,
    createdAt: FALLBACK_TIMESTAMP,
    updatedAt: FALLBACK_TIMESTAMP,
    technologies: [
      { name: 'Python', slug: 'python', category: 'language', iconKey: 'python' },
      { name: 'LLMs & RAG', slug: 'llms-rag', category: 'ai', iconKey: 'llm' },
      { name: 'React', slug: 'react', category: 'frontend', iconKey: 'react' },
    ],
  },
  {
    id: 'fb-proj-dr-crop',
    slug: 'dr-crop',
    title: 'Dr. Crop',
    category: 'ai',
    summary: 'Applied ML project focused on crop-related assistance and classification workflows.',
    problemStatement: 'TODO: Add exact problem scope and dataset notes from the project repository.',
    architectureNotes: 'TODO: Confirm final frontend/backend/ML stack before publishing publicly.',
    tradeoffs: 'TODO: Document model accuracy limitations and field constraints.',
    githubUrl: null,
    liveUrl: null,
    isFeatured: false,
    displayOrder: 4,
    createdAt: FALLBACK_TIMESTAMP,
    updatedAt: FALLBACK_TIMESTAMP,
    technologies: [
      { name: 'Python', slug: 'python', category: 'language', iconKey: 'python' },
      { name: 'Machine Learning', slug: 'machine-learning', category: 'ai', iconKey: 'ml' },
    ],
  },
  {
    id: 'fb-proj-mern',
    slug: 'mern-stack-applications',
    title: 'MERN Stack Applications',
    category: 'fullstack',
    summary:
      'Collection of full-stack CRUD and API-integrated web applications built with MongoDB, Express, React, and Node.js.',
    problemStatement:
      'Practicing end-to-end web delivery across client UI, REST APIs, and document persistence.',
    architectureNotes: 'React frontend communicating with Node.js/Express REST endpoints backed by MongoDB.',
    tradeoffs:
      'Document storage enables rapid iteration, whereas relational modeling enforces stronger cross-entity integrity.',
    githubUrl: null,
    liveUrl: null,
    isFeatured: false,
    displayOrder: 5,
    createdAt: FALLBACK_TIMESTAMP,
    updatedAt: FALLBACK_TIMESTAMP,
    technologies: [
      { name: 'MongoDB', slug: 'mongodb', category: 'database', iconKey: 'mongodb' },
      { name: 'Express.js', slug: 'expressjs', category: 'backend', iconKey: 'express' },
      { name: 'React', slug: 'react', category: 'frontend', iconKey: 'react' },
      { name: 'Node.js', slug: 'nodejs', category: 'backend', iconKey: 'nodejs' },
      { name: 'JavaScript', slug: 'javascript', category: 'language', iconKey: 'javascript' },
    ],
  },
];

export const FALLBACK_PROJECTS: ProjectSummaryDto[] = FALLBACK_PROJECT_DETAILS.map((p) => ({
  id: p.id,
  slug: p.slug,
  title: p.title,
  category: p.category,
  summary: p.summary,
  githubUrl: p.githubUrl,
  liveUrl: p.liveUrl,
  isFeatured: p.isFeatured,
  displayOrder: p.displayOrder,
  updatedAt: p.updatedAt,
  technologies: p.technologies,
}));

export const FALLBACK_PROFILE: ProfileDto = {
  experience: [
    {
      id: 'fb-exp-1',
      company: 'Software Development Internship (TODO: Add Company Name)',
      role: 'Software Development Intern',
      summary:
        'React Native and TypeScript production app development, API integration, debugging, feature implementation, and Git-based collaborative workflows.',
      startDate: null,
      endDate: null,
      displayOrder: 1,
    },
  ],
  education: [
    {
      id: 'fb-edu-1',
      institution: 'Islamic University of Science and Technology, Jammu and Kashmir, India',
      degree: 'B.Tech in Computer Science and Engineering',
      score: '8.2/10 CGPA',
      startDate: null,
      endDate: null,
    },
  ],
  certifications: [],
};

export function isTodoText(text: string): boolean {
  return text.trimStart().toUpperCase().startsWith('TODO:');
}

export function stripTodoPrefix(text: string): string {
  return text.replace(/^\s*TODO:\s*/i, '');
}

export function formatDateRange(startDate: string | null, endDate: string | null): string {
  if (!startDate && !endDate) return 'Dates pending owner confirmation';
  const format = (value: string) => {
    const parsed = new Date(`${value}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime())) return value;
    return parsed.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
  };
  if (startDate && endDate) return `${format(startDate)} — ${format(endDate)}`;
  if (startDate) return `${format(startDate)} — Present`;
  return `Ended ${format(endDate!)}`;
}

export const CATEGORY_LABELS: Record<string, string> = {
  all: 'All',
  ai: 'AI / ML',
  fullstack: 'Full-Stack',
  systems: 'Systems',
  other: 'Other',
};

export const TECH_CATEGORY_LABELS: Record<string, string> = {
  language: 'Languages',
  frontend: 'Frontend & 3D',
  mobile: 'Mobile',
  backend: 'Backend & APIs',
  database: 'Data & Storage',
  ai: 'AI & ML',
  devops: 'DevOps & Tooling',
};
