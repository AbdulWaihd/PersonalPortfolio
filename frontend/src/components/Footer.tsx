import { useCustomization } from '../lib/CustomizationContext';
import type { ChapterId } from './TopBar';

interface FooterProps {
  onNavigateChapter: (id: ChapterId) => void;
  onOpenResume: () => void;
}

export function Footer({ onNavigateChapter, onOpenResume }: FooterProps) {
  const { copy } = useCustomization();
  return (
    <footer className="no-print border-t border-[var(--edge)] bg-white/60 py-10 backdrop-blur-sm">
      <div className="mx-auto flex w-[min(90%,1240px)] flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-[var(--ink)]">{copy('name')}</p>
          <p className="mt-0.5 font-mono text-[11px] text-[var(--muted)]">
            {copy('footerStack')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 font-mono text-xs text-[#4b4b52]">
          <button
            type="button"
            onClick={() => onNavigateChapter('intro')}
            className="cursor-pointer hover:text-[var(--purple)]"
          >
            {copy('introLabel')}
          </button>
          <button
            type="button"
            onClick={() => onNavigateChapter('work')}
            className="cursor-pointer hover:text-[var(--purple)]"
          >
            {copy('workLabel')}
          </button>
          <button
            type="button"
            onClick={() => onNavigateChapter('systems')}
            className="cursor-pointer hover:text-[var(--purple)]"
          >
            {copy('systemsLabel')}
          </button>
          <button
            type="button"
            onClick={() => onNavigateChapter('contact')}
            className="cursor-pointer hover:text-[var(--purple)]"
          >
            {copy('contactLabel')}
          </button>
          <button
            type="button"
            onClick={onOpenResume}
            className="cursor-pointer text-[var(--purple)] hover:underline"
          >
            Resume
          </button>
        </div>
      </div>
      <div className="mx-auto mt-6 w-[min(90%,1240px)] border-t border-[var(--edge)] pt-4 font-mono text-[10.5px] text-[var(--muted)]">
        {copy('footerNote')}
      </div>
    </footer>
  );
}
