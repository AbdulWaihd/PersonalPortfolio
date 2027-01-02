import { useCustomization } from '../lib/CustomizationContext';
import { ArrowUpRight, RefreshCw, RotateCcw, Sparkles, WifiOff } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { getProjects } from '../lib/api';
import { CATEGORY_LABELS } from '../lib/fallbackData';
import type { DataSource, ProjectSummaryDto, TechnologyDto } from '../lib/types';

interface WorkSectionProps {
  allProjects: ProjectSummaryDto[];
  technologies: TechnologyDto[];
  bootstrapSource: DataSource;
  isBootstrapping: boolean;
  onRetryBootstrap: () => void;
  onOpenProject: (slug: string) => void;
}

type ScopeFilter = 'all' | 'featured' | 'archive';

export function WorkSection({
  allProjects,
  technologies,
  bootstrapSource,
  isBootstrapping,
  onRetryBootstrap,
  onOpenProject,
}: WorkSectionProps) {
  const { copy, settings } = useCustomization();
  const [scope, setScope] = useState<ScopeFilter>('all');
  const [category, setCategory] = useState<string>('all');
  const [techSlug, setTechSlug] = useState<string>('all');
  const [filteredProjects, setFilteredProjects] = useState<ProjectSummaryDto[]>(allProjects);
  const [isFiltering, setIsFiltering] = useState(false);
  const [filterSource, setFilterSource] = useState<DataSource>(bootstrapSource);
  const [filterError, setFilterError] = useState<string | null>(null);

  const availableCategories = useMemo(() => {
    const present = new Set(allProjects.map((p) => p.category));
    return ['all', 'ai', 'fullstack', ...(['systems', 'other'].filter((c) => present.has(c as never)))];
  }, [allProjects]);

  const filterableTechnologies = useMemo(
    () => technologies.filter((t) => t.projectCount > 0),
    [technologies],
  );

  const hasActiveFilters = scope !== 'all' || category !== 'all' || techSlug !== 'all';

  const applyLocalFilter = (sourceList: ProjectSummaryDto[]): ProjectSummaryDto[] =>
    sourceList.filter((project) => {
      if (scope === 'featured' && !project.isFeatured) return false;
      if (scope === 'archive' && project.isFeatured) return false;
      if (category !== 'all' && project.category !== category) return false;
      if (techSlug !== 'all' && !project.technologies.some((t) => t.slug === techSlug)) return false;
      return true;
    });

  useEffect(() => {
    if (!hasActiveFilters) {
      setFilteredProjects(allProjects);
      setFilterSource(bootstrapSource);
      setFilterError(null);
      setIsFiltering(false);
      return;
    }

    const controller = new AbortController();
    setFilterError(null);

    if (bootstrapSource === 'fallback' || settings.projects) {
      setFilteredProjects(applyLocalFilter(allProjects));
      setFilterSource(bootstrapSource);
      setIsFiltering(false);
      return;
    }

    setIsFiltering(true);
    const featuredParam = scope === 'all' ? undefined : scope === 'featured';

    void getProjects(
      {
        category: category === 'all' ? undefined : category,
        tech: techSlug === 'all' ? undefined : techSlug,
        featured: featuredParam,
      },
      controller.signal,
    )
      .then((rows) => {
        if (controller.signal.aborted) return;
        setFilteredProjects(rows);
        setFilterSource('live');
        setIsFiltering(false);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setFilteredProjects(applyLocalFilter(allProjects));
        setFilterSource('fallback');
        setFilterError('API unreachable while filtering — showing cached fallback matches.');
        setIsFiltering(false);
      });

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allProjects, bootstrapSource, category, scope, techSlug, settings.projects]);

  const resetFilters = () => {
    setScope('all');
    setCategory('all');
    setTechSlug('all');
  };

  return (
    <section
      tabIndex={-1}
      id="work"
      className="min-h-[100svh] scroll-mt-20 py-20 lg:flex lg:items-center lg:py-28"
    >
      <div className="w-full lg:w-[49.5%]">
        <div className="eyebrow-pill">
          <span className="h-2 w-2 rounded-full bg-[var(--mint)]" aria-hidden="true" />
          <span>{copy('workCapsule')}</span>
        </div>

        <h2 className="mt-5 text-[clamp(2.35rem,4vw,3.85rem)] font-bold leading-[1.03] text-[var(--ink)]">
          {settings.copy?.workTitle ?? <>What I’ve <em className="font-semibold text-[var(--purple)] italic">built.</em></>}
        </h2>

        <p className="mt-4 max-w-[52ch] text-[15.5px] leading-[1.68] text-[var(--muted)]">
          {settings.copy?.workBody ?? <>Flagship case studies and archive builds. Every entry tracks honest engineering notes —
          unpublished repositories and pending details stay explicitly labeled.</>}
        </p>

        {/* Source notice when using fallback */}
        {(bootstrapSource === 'fallback' || filterError) && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/85 px-3.5 py-2.5 text-xs text-amber-900">
            <span className="inline-flex items-center gap-2">
              <WifiOff className="h-3.5 w-3.5 shrink-0" />
              {filterError ??
                'Showing static fallback catalog while the ASP.NET Core API wakes up or is offline.'}
            </span>
            <button
              type="button"
              onClick={onRetryBootstrap}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-amber-300 bg-white px-2.5 py-1 font-mono text-[11px] font-medium text-amber-900 hover:bg-amber-100"
            >
              <RefreshCw className="h-3 w-3" />
              Retry API
            </button>
          </div>
        )}

        {/* Filters */}
        <div className="mt-6 space-y-3">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by category">
            {availableCategories.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCategory(cat)}
                  className={`cursor-pointer rounded-full border px-3.5 py-1.5 font-mono text-xs ${
                    active
                      ? 'border-[#111113] bg-[#111113] text-white'
                      : 'border-[var(--edge)] bg-white/80 text-[#4b4b52] hover:border-[var(--purple)] hover:text-[var(--purple)]'
                  }`}
                >
                  {CATEGORY_LABELS[cat] ?? cat}
                </button>
              );
            })}

            <span className="mx-1 h-4 w-px bg-[var(--edge)]" aria-hidden="true" />

            {(['all', 'featured', 'archive'] as const).map((item) => {
              const active = scope === item;
              return (
                <button
                  key={item}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setScope(item)}
                  className={`cursor-pointer rounded-full border px-3 py-1.5 font-mono text-xs capitalize ${
                    active
                      ? 'border-[var(--purple)] bg-[#f0f0ff] text-[var(--purple)]'
                      : 'border-[var(--edge)] bg-white/70 text-[#5d5c63] hover:border-[var(--purple)]'
                  }`}
                >
                  {item}
                </button>
              );
            })}
          </div>

          {filterableTechnologies.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by technology">
              <button
                type="button"
                aria-pressed={techSlug === 'all'}
                onClick={() => setTechSlug('all')}
                className={`cursor-pointer rounded-md border px-2.5 py-1 font-mono text-[11px] ${
                  techSlug === 'all'
                    ? 'border-[var(--mint)] bg-[#e9f7f6] text-[var(--mint-ink)]'
                    : 'border-[var(--edge)] bg-white/60 text-[#5d5c63] hover:border-[var(--mint)]'
                }`}
              >
                All tech
              </button>
              {filterableTechnologies.map((tech) => {
                const active = techSlug === tech.slug;
                return (
                  <button
                    key={tech.slug}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTechSlug(active ? 'all' : tech.slug)}
                    className={`cursor-pointer rounded-md border px-2.5 py-1 font-mono text-[11px] ${
                      active
                        ? 'border-[var(--mint)] bg-[#e9f7f6] text-[var(--mint-ink)]'
                        : 'border-[var(--edge)] bg-white/60 text-[#5d5c63] hover:border-[var(--mint)]'
                    }`}
                  >
                    {tech.name}
                    <span className="ml-1">{tech.projectCount}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Result header */}
        <div className="mt-5 flex items-center justify-between font-mono text-[11.5px] text-[var(--muted)]">
          <span>
            {isFiltering || isBootstrapping
              ? 'Syncing projects...'
              : `${filteredProjects.length} project${filteredProjects.length === 1 ? '' : 's'} · ${
                  filterSource === 'live' ? 'PostgreSQL live' : 'Static fallback'
                }`}
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex cursor-pointer items-center gap-1 text-[var(--purple)] hover:underline"
            >
              <RotateCcw className="h-3 w-3" />
              Reset filters
            </button>
          )}
        </div>

        {/* List */}
        <div className="mt-4 space-y-3.5">
          {isFiltering ? (
            [0, 1, 2].map((skeleton) => (
              <div
                key={skeleton}
                className="studio-card h-32 animate-pulse bg-white/60 p-5"
                aria-hidden="true"
              />
            ))
          ) : filteredProjects.length === 0 ? (
            <div className="studio-card p-8 text-center">
              <p className="font-mono text-xs uppercase tracking-wider text-[var(--purple)]">
                No matching projects
              </p>
              <p className="mt-2 text-sm text-[var(--muted)]">
                No published projects match this combination of category, scope, and technology.
              </p>
              <button type="button" onClick={resetFilters} className="btn-pill btn-solid mt-4">
                <RotateCcw className="h-3.5 w-3.5" />
                Reset filters
              </button>
            </div>
          ) : (
            filteredProjects.map((project, index) => (
              <article
                key={project.id}
                className="studio-card group relative overflow-hidden p-5 transition-all hover:border-[rgba(85,67,232,0.42)] hover:shadow-md sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                    <span className="text-[var(--muted)]">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className="rounded-full border border-[var(--edge)] bg-[#f7f7fa] px-2.5 py-0.5 uppercase text-[#46464b]">
                      {CATEGORY_LABELS[project.category] ?? project.category}
                    </span>
                    {project.isFeatured ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#f0f0ff] px-2.5 py-0.5 text-[var(--purple)]">
                        <Sparkles className="h-3 w-3" />
                        {settings.projects?.[project.slug]?.capsule ?? 'Featured'}
                      </span>
                    ) : (
                      <span className="rounded-full bg-[#f2f2f4] px-2.5 py-0.5 text-[#5d5c63]">
                        Archive
                      </span>
                    )}
                  </div>

                  {!project.githubUrl && !project.liveUrl && (
                    <span className="font-mono text-[10.5px] text-[var(--muted)]">Private / WIP</span>
                  )}
                </div>

                <h3 className="mt-3 text-xl font-semibold leading-snug text-[var(--ink)] transition-colors group-hover:text-[var(--purple)]">
                  {project.title}
                </h3>

                <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">{project.summary}</p>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-1.5">
                    {project.technologies.map((tech) => (
                      <span
                        key={tech.slug}
                        className="rounded-md border border-[var(--edge)] bg-white px-2 py-0.5 font-mono text-[11px] text-[#46464b]"
                      >
                        {tech.name}
                      </span>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenProject(project.slug)}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 font-mono text-xs font-medium text-[var(--purple)] hover:underline"
                  >
                    Read case study
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
