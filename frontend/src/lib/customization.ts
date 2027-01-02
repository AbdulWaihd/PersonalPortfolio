export const copyGroups = {
  Branding: {
    name: 'Sheikh Abdul Wahid',
    brand: 'sheikh',
    brandCapsule: 'v3 · Kinetic',
    browserTitle: 'Sheikh Abdul Wahid · Kinetic Portfolio',
    footerStack: 'React 19 · TypeScript · Three.js 0.180 · ASP.NET Core 10 · PostgreSQL 16',
    footerNote: 'Public repository & social links pending owner update · Zero fabricated stats, dates, or testimonials.',
  },
  Intro: {
    introLabel: 'Intro',
    introCapsule: 'B.Tech CSE · Full-Stack & AI · Kashmir',
    introTitle: 'Building systems that feel',
    introHighlight: 'alive.',
    introBody: 'I’m Sheikh Abdul Wahid — designing resilient backend architectures, applied AI pipelines, and calm interactive 3D web experiences.',
    workButton: 'Explore Selected Work',
    systemsButton: 'View Architecture',
  },
  Work: {
    workLabel: 'Work',
    workCapsule: '02 · Selected Work',
    workTitle: 'What I’ve built.',
    workBody: 'Flagship case studies and archive builds. Every entry tracks honest engineering notes — unpublished repositories and pending details stay explicitly labeled.',
    caseStudyCapsule: 'Featured Case Study',
    caseStudyBack: 'Back to Selected Work',
  },
  Systems: {
    systemsLabel: 'Systems',
    systemsCapsule: '03 · Systems & Profile',
    systemsTitle: 'How it works.',
    systemsBody: 'Architectural choices behind this portfolio — pairing fast static fallbacks with live ASP.NET Core health checks, PostgreSQL persistence, and honest credential tracking.',
  },
  Contact: {
    contactLabel: 'Contact',
    contactCapsule: '04 · Contact',
    contactTitle: 'Let’s build something together.',
    contactBody: 'Based in Jammu & Kashmir, India. Interested in full-stack, frontend, and applied AI engineering roles. Messages go directly to POST /api/v1/contact.',
  },
  Resume: {
    resumeCapsule: 'Draft Web Summary',
    resumeTitle: 'Sheikh Abdul Wahid',
  },
  Robot: {
    assistantButton: 'Ask Wahid',
    speakerCapsule: 'Meet Wahid',
  },
} as const;

export const copyDefaults = {
  ...copyGroups.Branding, ...copyGroups.Intro, ...copyGroups.Work, ...copyGroups.Systems,
  ...copyGroups.Contact, ...copyGroups.Resume, ...copyGroups.Robot,
};

export const copyLabels: Record<CopyField, string> = {
  name: 'Display name', brand: 'Wordmark', brandCapsule: 'Header capsule',
  browserTitle: 'Browser tab title', footerStack: 'Footer detail', footerNote: 'Footer note',
  introLabel: 'Navigation label', introCapsule: 'Intro capsule', introTitle: 'Headline',
  introHighlight: 'Headline highlight', introBody: 'Intro text', workButton: 'Work button label',
  systemsButton: 'Systems button label', workLabel: 'Navigation label', workCapsule: 'Work capsule',
  workTitle: 'Heading', workBody: 'Introduction', caseStudyCapsule: 'Default featured capsule',
  caseStudyBack: 'Back button label', systemsLabel: 'Navigation label', systemsCapsule: 'Systems capsule',
  systemsTitle: 'Heading', systemsBody: 'Introduction', contactLabel: 'Navigation label',
  contactCapsule: 'Contact capsule', contactTitle: 'Heading', contactBody: 'Introduction',
  resumeCapsule: 'Resume capsule', resumeTitle: 'Resume title', assistantButton: 'Chat button label',
  speakerCapsule: 'Speaker capsule label',
};

export type CopyField = keyof typeof copyDefaults;
export interface ProjectCustomization {
  title?: string;
  summary?: string;
  capsule?: string;
  problemStatement?: string;
  architectureNotes?: string;
  tradeoffs?: string;
  githubUrl?: string;
  liveUrl?: string;
  isFeatured?: boolean;
}

export const voiceDefaults = {
  assistantEnabled: true,
  enabled: true,
  greeting: 'Hi, I’m Sheikh Abdul Wahid. How can I assist you?',
  inworldVoiceId: 'posh-daisy-8110__wahid',
  rate: 1,
  auraFallback: true,
  auraSpeaker: 'orion',
  primary: 'inworld' as 'inworld' | 'aura',
};
export type VoiceCustomization = typeof voiceDefaults;
export interface Customization {
  copy?: Partial<Record<CopyField, string>>;
  projects?: Record<string, ProjectCustomization>;
  voice?: Partial<VoiceCustomization>;
  accent?: string;
}
export interface CustomizationSnapshot {
  revision: number;
  document: Customization;
}

export function projectContent<T extends { slug: string }>(project: T, settings: Customization): T {
  return { ...project, ...settings.projects?.[project.slug] };
}
