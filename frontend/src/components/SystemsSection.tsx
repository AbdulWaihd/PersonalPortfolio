import { useCustomization } from '../lib/CustomizationContext';
import { isWebLink } from '../lib/links';
import {
  Activity,
  Award,
  Briefcase,
  Database,
  GraduationCap,
  RefreshCw,
  Server,
  ShieldCheck,
  Cpu,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { probeHealth, type HealthProbeResult } from '../lib/api';
import {
  TECH_CATEGORY_LABELS,
  formatDateRange,
  isTodoText,
  stripTodoPrefix,
} from '../lib/fallbackData';
import type { DataSource, ProfileDto, TechnologyDto } from '../lib/types';

interface SystemsSectionProps {
  profile: ProfileDto;
  technologies: TechnologyDto[];
  profileSource: DataSource;
  technologiesSource: DataSource;
}

const ARCHITECTURE_PILLARS = [
  {
    title: 'Modular Monolith API',
    tag: 'ASP.NET Core 10 · ADR-001',
    icon: Server,
    detail:
      'Clean Portfolio, Contact, and Settings module boundaries inside one deployable container, with an INotificationSender port ready for the Feature 07 microservice lab.',
  },
  {
    title: '3NF PostgreSQL Storage',
    tag: 'EF Core + Raw SQL',
    icon: Database,
    detail:
      '11 normalized tables, strict CHECK constraints, explicit reverse-lookup indexing on project_technologies, and projection queries audited for zero N+1.',
  },
  {
    title: 'Single Persistent 3D Stage',
    tag: 'Three.js 0.180 · ADR-003',
    icon: Cpu,
    detail:
      'One mounted WebGL2 canvas driven across scroll chapters with procedural matcap shaders, separate cacheable audio, reduced-motion, and software rasterizer fallback.',
  },
  {
    title: 'Defense & Reliability',
    tag: 'ProblemDetails · Rate Limit',
    icon: ShieldCheck,
    detail:
      'Same-origin /api proxy design (ADR-002), RFC 7807 errors with traceId, sliding-window rate limits (429 + Retry-After), and server-side feature flag guards.',
  },
] as const;

export function SystemsSection({
  profile,
  technologies,
  profileSource,
  technologiesSource,
}: SystemsSectionProps) {
  const { copy, settings } = useCustomization();
  const [liveProbe, setLiveProbe] = useState<HealthProbeResult | null>(null);
  const [readyProbe, setReadyProbe] = useState<HealthProbeResult | null>(null);
  const [probing, setProbing] = useState(false);

  const runProbes = useCallback(async () => {
    setProbing(true);
    const [live, ready] = await Promise.all([
      probeHealth('/health/live'),
      probeHealth('/health/ready'),
    ]);
    setLiveProbe(live);
    setReadyProbe(ready);
    setProbing(false);
  }, []);

  useEffect(() => {
    void runProbes();
  }, [runProbes]);

  const groupedTech = useMemo(() => {
    const map = new Map<string, TechnologyDto[]>();
    for (const tech of technologies) {
      const list = map.get(tech.category) ?? [];
      list.push(tech);
      map.set(tech.category, list);
    }
    return Array.from(map.entries());
  }, [technologies]);

  return (
    <section
      tabIndex={-1}
      id="systems"
      className="min-h-[100svh] scroll-mt-20 py-20 lg:flex lg:items-center lg:py-28"
    >
      <div className="w-full lg:w-[49.5%]">
        <div className="eyebrow-pill">
          <span className="h-2 w-2 rounded-full bg-[var(--purple)]" aria-hidden="true" />
          <span>{copy('systemsCapsule')}</span>
        </div>

        <h2 className="mt-5 text-[clamp(2.35rem,4vw,3.85rem)] font-bold leading-[1.03] text-[var(--ink)]">
          {settings.copy?.systemsTitle ?? <>How it <em className="font-semibold text-[var(--purple)] italic">works.</em></>}
        </h2>

        <p className="mt-4 max-w-[52ch] text-[15.5px] leading-[1.68] text-[var(--muted)]">
          {settings.copy?.systemsBody ?? <>Architectural choices behind this portfolio — pairing fast static fallbacks with live
          ASP.NET Core health checks, PostgreSQL persistence, and honest credential tracking.</>}
        </p>

        {/* Architecture cards */}
        <div className="mt-6 grid gap-3.5 sm:grid-cols-2">
          {ARCHITECTURE_PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div key={pillar.title} className="studio-card p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#f0f0ff] text-[var(--purple)]">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="font-mono text-[10.5px] text-[var(--mint-ink)]">{pillar.tag}</span>
                </div>
                <h3 className="mt-3 text-[16px] font-semibold text-[var(--ink)]">{pillar.title}</h3>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-[var(--muted)]">
                  {pillar.detail}
                </p>
              </div>
            );
          })}
        </div>

        {/* Live Health Probe */}
        <div className="studio-card mt-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[var(--mint-ink)]" />
              <h3 className="text-sm font-semibold text-[var(--ink)]">Live Endpoint Health</h3>
            </div>
            <button
              type="button"
              onClick={() => void runProbes()}
              disabled={probing}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--edge)] bg-white px-3 py-1 font-mono text-[11px] text-[#46464b] hover:border-[var(--purple)] hover:text-[var(--purple)] disabled:opacity-50"
            >
              <RefreshCw className={`h-3 w-3 ${probing ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {[
              { label: 'GET /health/live', probe: liveProbe },
              { label: 'GET /health/ready', probe: readyProbe },
            ].map(({ label, probe }) => {
              const healthy = probe?.reachable && probe.ok;
              return (
                <div
                  key={label}
                  className="flex items-center justify-between rounded-xl border border-[var(--edge)] bg-[#fafafe] px-3.5 py-2.5 font-mono text-[11.5px]"
                >
                  <span className="truncate text-[#3f3e46]">{label}</span>
                  <span className="ml-2 flex shrink-0 items-center gap-1.5">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        !probe
                          ? 'bg-[#c8c8d0]'
                          : healthy
                            ? 'bg-[var(--mint)]'
                            : probe.reachable
                              ? 'bg-amber-500'
                              : 'bg-rose-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="text-[var(--ink)]">
                      {!probe
                        ? '...'
                        : !probe.reachable
                          ? 'Offline'
                          : `${probe.statusCode} · ${probe.latencyMs}ms`}
                    </span>
                  </span>
                </div>
              );
            })}
          </div>
          <p className="mt-2.5 font-mono text-[10.5px] text-[var(--muted)]">
            {readyProbe?.report?.checks?.postgresql
              ? `PostgreSQL readiness check: ${readyProbe.report.checks.postgresql.status} (${readyProbe.report.checks.postgresql.durationMs}ms)`
              : 'When the API is stopped locally or cold-starting, the portfolio serves static fallback data (ADR-004).'}
          </p>
        </div>

        {/* Profile: Experience, Education, Certifications */}
        <div className="mt-6 space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="font-mono text-xs font-medium uppercase tracking-wider text-[var(--muted)]">
              Profile Snapshot
            </h3>
            <span className="font-mono text-[10.5px] text-[var(--muted)]">
              {profileSource === 'live' ? 'Synced with API' : 'Fallback preview'}
            </span>
          </div>

          <div className="studio-card space-y-5 p-5 sm:p-6">
            <div>
              <p className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[var(--purple)]">
                <Briefcase className="h-3.5 w-3.5" /> Experience
              </p>
              {profile.experience.map((exp) => (
                <div key={exp.id} className="mt-2">
                  <p className="font-semibold text-[var(--ink)]">{exp.role}</p>
                  <p className="text-sm text-[#46464b]">
                    {isTodoText(exp.company) || exp.company.includes('TODO:')
                      ? stripTodoPrefix(exp.company)
                      : exp.company}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-[var(--muted)]">{exp.summary}</p>
                  <p className="mt-1 font-mono text-[11px] text-[var(--muted)]">
                    {formatDateRange(exp.startDate, exp.endDate)}
                  </p>
                </div>
              ))}
            </div>

            <div className="border-t border-[var(--edge)] pt-4">
              <p className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[var(--mint-ink)]">
                <GraduationCap className="h-3.5 w-3.5" /> Education
              </p>
              {profile.education.map((edu) => (
                <div key={edu.id} className="mt-2">
                  <p className="font-semibold text-[var(--ink)]">{edu.degree}</p>
                  <p className="text-sm text-[#46464b]">{edu.institution}</p>
                  <p className="mt-1 font-mono text-[11px] text-[var(--muted)]">
                    {edu.score ? `${edu.score} · ` : ''}
                    {formatDateRange(edu.startDate, edu.endDate)}
                  </p>
                </div>
              ))}
            </div>

            <div className="border-t border-[var(--edge)] pt-4">
              <p className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[var(--muted)]">
                <Award className="h-3.5 w-3.5" /> Certifications
              </p>
              {profile.certifications.length === 0 ? (
                <p className="mt-1.5 text-sm text-[var(--muted)]">
                  None listed yet — owner can add verified credentials later via the planned Admin
                  panel.
                </p>
              ) : (
                <ul className="mt-2 space-y-2 text-sm">
                  {profile.certifications.map((cert) => (
                    <li key={cert.id} className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-[var(--ink)]">
                        {cert.title} · {cert.issuer}
                      </span>
                      {isWebLink(cert.credentialUrl) && (
                        <a
                          href={cert.credentialUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="font-mono text-xs text-[var(--purple)] hover:underline"
                        >
                          Verify
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        {/* Grouped Technology Matrix (no fabricated percentage bars) */}
        <div className="mt-6 space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="font-mono text-xs font-medium uppercase tracking-wider text-[var(--muted)]">
              Technology Taxonomy ({technologies.length})
            </h3>
            <span className="font-mono text-[10.5px] text-[var(--muted)]">
              {technologiesSource === 'live' ? 'PostgreSQL live' : 'Fallback preview'}
            </span>
          </div>

          <div className="studio-card grid gap-4 p-5 sm:grid-cols-2">
            {groupedTech.map(([cat, items]) => (
              <div key={cat}>
                <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--muted)]">
                  {TECH_CATEGORY_LABELS[cat] ?? cat}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {items.map((tech) => (
                    <span
                      key={tech.slug}
                      className="rounded-md border border-[var(--edge)] bg-white px-2.5 py-1 font-mono text-[11px] text-[#3f3e46]"
                      title={
                        tech.projectCount > 0
                          ? `Linked to ${tech.projectCount} published project(s)`
                          : 'Core exposure (no published case study link yet)'
                      }
                    >
                      {tech.name}
                      {tech.projectCount > 0 && (
                        <span className="ml-1.5 text-[var(--mint-ink)]">{tech.projectCount}</span>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
