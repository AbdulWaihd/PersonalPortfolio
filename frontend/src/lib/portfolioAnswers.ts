import { FALLBACK_PROJECT_DETAILS } from './fallbackData';
import type { ProfileDto, ProjectSummaryDto, TechnologyDto } from './types';

export interface Knowledge {
  profile: ProfileDto;
  allProjects: ProjectSummaryDto[];
  technologies: TechnologyDto[];
  settings: { openToWork: boolean; contactFormEnabled: boolean };
}

export const greeting = 'Hi, I’m Sheikh Abdul Wahid. How can I assist you?';
const unknown = 'I don’t have that detail in my portfolio. Try asking about a project, my education or my skills.';
const published = (value: string) => !/todo|placeholder/i.test(value);
const normalize = (s: string) => s.toLowerCase().replace(/hyper local/g, 'hyperlocal')
  .replace(/[^a-z0-9+#]+/g, ' ').trim();

export function answer(question: string, data: Knowledge, previous?: string) {
  const q = normalize(question);
  const { profile, settings, technologies } = data;
  const projects = data.allProjects.filter(p => published(p.title + p.summary));
  const respond = (text: string, slug?: string) => ({ text: text || unknown, slug });
  const list = (values: string[]) => values.filter(published).join(', ');
  if (/\b(where are you from|based|location|live in)\b/.test(q))
    return respond('My portfolio lists Kashmir, India.');
  if (/\b(this site|this portfolio|website|web site|this page|this robot)\b/.test(q))
    return respond('I built this portfolio with React, TypeScript and Vite. Three.js draws the interactive character. A Cloudflare Pages Function forwards API requests to my ASP.NET Core backend on Render, which reads PostgreSQL data from Neon.');
  if (/\b(education|study|studied|college|university|degree|cgpa|graduate|school)\b/.test(q))
    return respond(profile.education.map(e => [e.degree, e.institution, e.score].filter(Boolean).join(', ')).filter(published).join('. '));
  if (/\b(experience|internship|intern|worked|employer|career)\b/.test(q))
    return respond(profile.experience.map(e => [e.role, e.company, e.summary].filter(published).join('. ')).join(' '));
  if (/\b(certificates?|certifications?)\b/.test(q))
    return respond(list(profile.certifications.map(c => c.title + ' from ' + c.issuer)));
  if (/\b(contact|reach|hire|available|open to work)\b/.test(q))
    return respond([settings.openToWork && 'I’m open to work.', settings.contactFormEnabled && 'Send me a message through the Contact section.'].filter(Boolean).join(' '));
  if (q.includes('how many projects'))
    return respond('I have ' + projects.length + ' projects listed in this portfolio.');
  const words = new Set(q.split(' '));
  const named = projects.find(p => normalize(p.title).split(' ').some(w =>
    w.length >= 3 && !['the','with','and','application','applications','stack','service','response','generation'].includes(w) && words.has(w)));
  const recommend = /\b(best|favorite|favourite|recommend|proud|top|strongest)\b/.test(q);
  const tech = [...technologies].sort((a,b) => b.name.length - a.name.length).find(t => (' '+q+' ').includes(' '+normalize(t.name)+' '));
  const matches = projects.filter(p => {
    if (tech) return p.technologies.some(t => t.slug === tech.slug);
    if (words.has('ai') || words.has('ml')) return p.category === 'ai';
    if (q.includes('full stack')) return p.category === 'fullstack';
    return true;
  });
  const follow = /\b(it|that one|that project|more|its|used|stack|details|problem|architecture|tradeoffs)\b/.test(q);
  const project = named ?? (recommend ? matches.find(p => p.isFeatured) ?? matches[0]
    : follow ? projects.find(p => p.slug === previous) : undefined);
  if (project) {
    const details = FALLBACK_PROJECT_DETAILS.find(p => p.slug === project.slug);
    if (/\b(problem|solve|challenge|why)\b/.test(q)) {
      const problem = details?.problemStatement;
      return respond(problem && published(problem) ? problem : unknown, project.slug);
    }
    if (/\b(tradeoffs|trade offs|limitations)\b/.test(q)) {
      const tradeoffs = details?.tradeoffs;
      return respond(tradeoffs && published(tradeoffs) ? tradeoffs : unknown, project.slug);
    }
    if (/\b(architecture|how|built|build)\b/.test(q) && details && published(details.architectureNotes))
      return respond(details.architectureNotes, project.slug);
    const stack = list(project.technologies.map(t => t.name));
    const detail = stack && /\b(how|built|build|technologies|stack|use|used|tools|more|languages)\b/.test(q);
    return respond((recommend ? 'I’d start with ' : '') + project.title + '. ' +
      (detail ? 'The stack includes ' + stack + '.' : project.summary), project.slug);
  }
  // Match descriptions even when the visitor doesn't know the project name.
  const keywords = [...words].filter(w => w.length > 3 &&
    !['what','which','your','about','does','that','this','have','with','from','tell','more'].includes(w));
  const ranked = projects.map(p => {
    const terms = new Set(normalize(p.summary).split(' '));
    return { p, score: keywords.filter(w => terms.has(w)).length };
  }).sort((a,b) => b.score - a.score);
  const best = ranked[0];
  if (best && best.score >= 2 && best.score > (ranked[1]?.score ?? 0))
    return respond(best.p.title + '. ' + best.p.summary, best.p.slug);
  if (tech || /\b(projects?|portfolio|work|built)\b/.test(q))
    return respond(list(matches.map(p => p.title)));
  if (/\b(skills?|languages?|stack|technologies|tools|know|frameworks?)\b/.test(q))
    return respond(list(technologies.map(t => t.name)));
  if (/\b(who are you|about you|yourself|name|introduce|what do you do|about wahid)\b/.test(q))
    return respond('I’m Sheikh Abdul Wahid. I build backend systems, applied AI pipelines and interactive 3D web experiences.');
  return respond(unknown);
}
