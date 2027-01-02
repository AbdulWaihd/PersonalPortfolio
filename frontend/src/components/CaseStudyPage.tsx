import { useCustomization } from '../lib/CustomizationContext';
import { projectContent } from '../lib/customization';
import { isWebLink } from '../lib/links';
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  ExternalLink,
  GitBranch,
  Layers,
  Lock,
  Scale,
  Target,
  WifiOff,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { ApiError, getProjectBySlug } from '../lib/api';
import {
  CATEGORY_LABELS,
  FALLBACK_PROJECT_DETAILS,
  isTodoText,
  stripTodoPrefix,
} from '../lib/fallbackData';
import type { DataSource, ProjectDetailDto, ProjectSummaryDto } from '../lib/types';

interface CaseStudyPageProps {
  slug: string;
  allProjects: ProjectSummaryDto[];
  onBack: () => void;
  onOpenProject: (slug: string) => void;
}

function NoteBlock({
  title,
  icon,
  content,
}: {
  title: string;
  icon: React.ReactNode;
  content: string;
}) {
  const pending = isTodoText(content);
  return (
    <section className="studio-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="inline-flex items-center gap-2 text-lg font-semibold text-[var(--ink)]">
          <span className="text-[var(--purple)]">{icon}</span>
          {title}
        </h2>
        {pending && (
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 font-mono text-[11px] text-amber-800">
            <Clock className="h-3 w-3" />
            Owner note pending
          </span>
        )}
      </div>
      <p className="mt-3 text-[15.5px] leading-[1.72] text-[#3d3c43]">
        {pending ? stripTodoPrefix(content) : content}
      </p>
    </section>
  );
}

export function CaseStudyPage({ slug, allProjects, onBack, onOpenProject }: CaseStudyPageProps) {
  const { settings, copy } = useCustomization();
  const [rawProject, setProject] = useState<ProjectDetailDto | null>(null);
  const [source, setSource] = useState<DataSource>('live');
  const [notFound, setNotFound] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.getElementById('case-study')?.focus({ preventScroll: true });
    const controller = new AbortController();
    setLoading(true);
    setNotFound(false);

    void getProjectBySlug(slug, controller.signal)
      .then((detail) => {
        if (controller.signal.aborted) return;
        setProject(detail);
        setSource('live');
        setLoading(false);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (error instanceof ApiError && error.status === 404) {
          setProject(null);
          setNotFound(true);
          setLoading(false);
          return;
        }
        const fallback = FALLBACK_PROJECT_DETAILS.find((p) => p.slug === slug) ?? null;
        if (fallback) {
          setProject(fallback);
          setSource('fallback');
          setLoading(false);
        } else {
          setProject(null);
          setNotFound(true);
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [slug]);

  const project = rawProject && projectContent(rawProject, settings);
  const capsule = settings.projects?.[slug]?.capsule;
  const currentIdx = allProjects.findIndex((p) => p.slug === slug);
  const prevProject = currentIdx > 0 ? allProjects[currentIdx - 1] : null;
  const nextProject =
    currentIdx >= 0 && currentIdx < allProjects.length - 1 ? allProjects[currentIdx + 1] : null;

  return (
    <main id="case-study" tabIndex={-1} className="mx-auto min-h-[100svh] w-[min(90%,900px)] pt-28 pb-24">
      <button type="button" onClick={onBack} className="btn-pill mb-8">
        <ArrowLeft className="h-4 w-4" />
        {copy('caseStudyBack')}
      </button>

      {loading ? (
        <div className="space-y-4">
          <div className="studio-card h-36 animate-pulse bg-white/60" />
          <div className="studio-card h-32 animate-pulse bg-white/60" />
          <div className="studio-card h-32 animate-pulse bg-white/60" />
        </div>
      ) : notFound || !project ? (
        <div className="studio-card p-10 text-center">
          <p className="font-mono text-xs uppercase tracking-wider text-[var(--purple)]">404</p>
          <h1 className="mt-2 text-3xl font-bold text-[var(--ink)]">Case study not found</h1>
          <p className="mt-3 text-sm text-[var(--muted)]">
            No published project exists for slug <code className="font-mono">{slug}</code>.
          </p>
          <button type="button" onClick={onBack} className="btn-pill btn-solid mt-6">
            Return to portfolio
          </button>
        </div>
      ) : (
        <article className="space-y-6">
          <header className="studio-card p-7 sm:p-9">
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
              <span className="rounded-full border border-[var(--edge)] bg-[#f7f7fa] px-3 py-1 uppercase text-[#46464b]">
                {CATEGORY_LABELS[project.category] ?? project.category}
              </span>
              {(capsule || project.isFeatured) && (
                <span className="rounded-full bg-[#f0f0ff] px-3 py-1 text-[var(--purple)]">
                  {capsule ?? copy('caseStudyCapsule')}
                </span>
              )}
              {source === 'fallback' && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-amber-900">
                  <WifiOff className="h-3.5 w-3.5" />
                  Static fallback
                </span>
              )}
            </div>

            <h1 className="mt-5 text-[clamp(2rem,4vw,3.15rem)] font-bold leading-[1.08] text-[var(--ink)]">
              {project.title}
            </h1>

            <p className="mt-4 max-w-[60ch] text-[16.5px] leading-[1.7] text-[var(--muted)]">
              {project.summary}
            </p>

            <div className="mt-6 flex flex-wrap gap-2">
              {project.technologies.map((tech) => (
                <span
                  key={tech.slug}
                  className="rounded-full border border-[var(--edge)] bg-white px-3 py-1 font-mono text-xs text-[#3f3e46]"
                >
                  {tech.name}
                </span>
              ))}
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-3 border-t border-[var(--edge)] pt-5">
              {isWebLink(project.githubUrl) ? (
                <a
                  href={project.githubUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-pill btn-solid"
                >
                  <GitBranch className="h-4 w-4" />
                  Source Repository
                </a>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--edge)] bg-[#f7f7fa] px-3.5 py-2 font-mono text-xs text-[#5d5c63]">
                  <Lock className="h-3.5 w-3.5" />
                  Repository link pending / private
                </span>
              )}

              {isWebLink(project.liveUrl) ? (
                <a href={project.liveUrl} target="_blank" rel="noreferrer" className="btn-pill">
                  <ExternalLink className="h-4 w-4" />
                  Live Demo
                </a>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--edge)] bg-[#f7f7fa] px-3.5 py-2 font-mono text-xs text-[#5d5c63]">
                  <Lock className="h-3.5 w-3.5" />
                  Live deployment WIP
                </span>
              )}
            </div>
          </header>

          <NoteBlock
            title="Problem Statement"
            icon={<Target className="h-4 w-4" />}
            content={project.problemStatement}
          />
          <NoteBlock
            title="Architecture & Implementation"
            icon={<Layers className="h-4 w-4" />}
            content={project.architectureNotes}
          />
          <NoteBlock
            title="Engineering Trade-offs"
            icon={<Scale className="h-4 w-4" />}
            content={project.tradeoffs}
          />

          {(prevProject || nextProject) && (
            <nav
              aria-label="Adjacent case studies"
              className="grid gap-3 pt-4 sm:grid-cols-2"
            >
              {prevProject ? (
                <button
                  type="button"
                  onClick={() => onOpenProject(prevProject.slug)}
                  className="studio-card cursor-pointer p-4 text-left hover:border-[rgba(85,67,232,0.45)]"
                >
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--muted)]">
                    <ArrowLeft className="h-3 w-3" /> Previous
                  </span>
                  <span className="mt-1 block font-semibold text-[var(--ink)]">
                    {prevProject.title}
                  </span>
                </button>
              ) : (
                <div />
              )}

              {nextProject && (
                <button
                  type="button"
                  onClick={() => onOpenProject(nextProject.slug)}
                  className="studio-card cursor-pointer p-4 text-right hover:border-[rgba(85,67,232,0.45)]"
                >
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--muted)]">
                    Next <ArrowRight className="h-3 w-3" />
                  </span>
                  <span className="mt-1 block font-semibold text-[var(--ink)]">
                    {nextProject.title}
                  </span>
                </button>
              )}
            </nav>
          )}
        </article>
      )}
    </main>
  );
}
