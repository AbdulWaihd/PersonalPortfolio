import { Printer, X, FileCheck2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { trackResumeDownload } from '../lib/api';
import { formatDateRange, isTodoText, stripTodoPrefix } from '../lib/fallbackData';
import type { DataSource, ProfileDto, ProjectSummaryDto, TechnologyDto } from '../lib/types';

interface ResumeModalProps {
  open: boolean;
  source: string;
  profile: ProfileDto;
  projects: ProjectSummaryDto[];
  technologies: TechnologyDto[];
  dataSource: DataSource;
  onClose: () => void;
}

export function ResumeModal({
  open,
  source,
  profile,
  projects,
  technologies,
  dataSource,
  onClose,
}: ResumeModalProps) {
  const [downloadedOnce, setDownloadedOnce] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handlePrint = () => {
    // Non-blocking tracking call (ADR-004): fires asynchronously and never delays printing.
    trackResumeDownload(source, 'v1-web-print');
    setDownloadedOnce(true);
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#121022]/45 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="resume-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        id="resume-print-area"
        className="max-h-[88svh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[var(--edge)] bg-white p-6 shadow-2xl sm:p-8"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--edge)] pb-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--purple)]">
              Draft Web Summary · {dataSource === 'live' ? 'Synced with API' : 'Static Fallback'}
            </p>
            <h2 id="resume-modal-title" className="mt-1 text-2xl font-bold text-[var(--ink)] sm:text-3xl">
              Sheikh Abdul Wahid
            </h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              B.Tech CSE · Full-Stack &amp; Applied AI · Jammu &amp; Kashmir, India
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close resume dialog"
            className="no-print rounded-full border border-[var(--edge)] p-2 text-[var(--muted)] hover:border-[var(--purple)] hover:text-[var(--purple)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-900">
          Owner PDF upload and final company/date confirmations are pending. All details below come
          directly from verified portfolio records with zero fabricated dates, metrics, or URLs.
        </div>

        <div className="mt-6 space-y-6 text-sm">
          <section>
            <h3 className="font-mono text-xs font-medium uppercase tracking-wider text-[var(--muted)]">
              Education
            </h3>
            {profile.education.map((edu) => (
              <div key={edu.id} className="mt-2">
                <p className="font-semibold text-[var(--ink)]">{edu.degree}</p>
                <p className="text-[var(--muted)]">{edu.institution}</p>
                <p className="mt-0.5 font-mono text-xs text-[var(--muted)]">
                  {edu.score ? `${edu.score} · ` : ''}
                  {formatDateRange(edu.startDate, edu.endDate)}
                </p>
              </div>
            ))}
          </section>

          <section>
            <h3 className="font-mono text-xs font-medium uppercase tracking-wider text-[var(--muted)]">
              Experience
            </h3>
            {profile.experience.map((exp) => (
              <div key={exp.id} className="mt-2">
                <p className="font-semibold text-[var(--ink)]">{exp.role}</p>
                <p className="text-[var(--muted)]">
                  {isTodoText(exp.company) ? stripTodoPrefix(exp.company) : exp.company}
                </p>
                <p className="mt-1 text-[var(--muted)]">{exp.summary}</p>
                <p className="mt-0.5 font-mono text-xs text-[var(--muted)]">
                  {formatDateRange(exp.startDate, exp.endDate)}
                </p>
              </div>
            ))}
          </section>

          <section>
            <h3 className="font-mono text-xs font-medium uppercase tracking-wider text-[var(--muted)]">
              Selected Projects ({projects.length})
            </h3>
            <ul className="mt-2 space-y-2.5">
              {projects.map((p) => (
                <li key={p.id} className="border-t border-[var(--edge)] pt-2 first:border-t-0 first:pt-0">
                  <p className="font-semibold text-[var(--ink)]">{p.title}</p>
                  <p className="text-[var(--muted)]">{p.summary}</p>
                  <p className="mt-1 font-mono text-[11px] text-[var(--purple)]">
                    {p.technologies.map((t) => t.name).join(' · ')}
                  </p>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h3 className="font-mono text-xs font-medium uppercase tracking-wider text-[var(--muted)]">
              Technical Exposure
            </h3>
            <p className="mt-2 text-[var(--muted)]">
              {technologies.map((t) => t.name).join(', ')}
            </p>
          </section>
        </div>

        <div className="no-print mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--edge)] pt-4">
          <div className="flex items-center gap-2 font-mono text-xs text-[var(--mint)]">
            {downloadedOnce && (
              <>
                <FileCheck2 className="h-4 w-4" />
                <span>Print dialog triggered · analytics sent async</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="btn-pill">
              Close
            </button>
            <button type="button" onClick={handlePrint} className="btn-pill btn-solid">
              <Printer className="h-4 w-4" />
              Print or Save PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
