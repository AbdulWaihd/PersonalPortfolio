import { useCustomization } from '../lib/CustomizationContext';
import { CHAPTERS, type ChapterId } from './TopBar';
import type { DataSource } from '../lib/types';

interface ChapterRailProps {
  activeChapter: ChapterId;
  scrollPercent: number;
  dataSource: DataSource;
  maintenanceMode: boolean;
  onNavigateChapter: (id: ChapterId) => void;
}

export function ChapterRail({
  activeChapter,
  scrollPercent,
  dataSource,
  maintenanceMode,
  onNavigateChapter,
}: ChapterRailProps) {
  const { copy, settings } = useCustomization();
  const activeIdx = Math.max(
    0,
    CHAPTERS.findIndex((c) => c.id === activeChapter),
  );
  const current = CHAPTERS[activeIdx];

  return (
    <>
      <aside
        aria-label="Chapter navigation"
        className="no-print fixed top-1/2 right-4 z-20 hidden -translate-y-1/2 flex-col gap-1 lg:flex xl:right-6"
      >
        {CHAPTERS.map((ch, idx) => {
          const isActive = ch.id === activeChapter;
          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => onNavigateChapter(ch.id)}
              aria-label={`Jump to ${copy(`${ch.id}Label`)}`}
              aria-current={isActive ? 'location' : undefined}
              className="group flex h-8 min-w-6 cursor-pointer items-center justify-end gap-2.5 font-mono text-[11px] uppercase tracking-wider text-[var(--purple)]"
            >
              <span
                className={`hidden transition-opacity xl:inline ${
                  isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'
                }`}
              >
                0{idx + 1} {ch.id}
              </span>
              <span
                className={`block rounded-full transition-all ${
                  isActive
                    ? 'h-3 w-3 bg-[var(--purple)]'
                    : 'mx-[2.5px] h-1.5 w-1.5 bg-[#c8c8d0] group-hover:bg-[var(--purple)]'
                }`}
              />
            </button>
          );
        })}
      </aside>

      <aside
        aria-label="Reading progress and data source"
        className="no-print fixed bottom-4 left-4 z-20 hidden items-center gap-2.5 rounded-full border border-[var(--edge)] bg-white/92 px-3.5 py-2 font-mono text-[11.5px] text-[#52525b] shadow-sm backdrop-blur-md lg:inline-flex"
      >
        <span
          className={`h-2 w-2 rounded-full ${
            maintenanceMode
              ? 'bg-amber-500'
              : dataSource === 'live'
                ? 'bg-[var(--mint)]'
                : 'bg-[#8b8a94]'
          }`}
          aria-hidden="true"
        />
        <span>
          0{activeIdx + 1} · {settings.copy?.[`${current.id}Label`] ?? current.railLabel}
        </span>
        <span className="border-l border-[var(--edge)] pl-2.5 font-medium text-[var(--ink)]">
          {scrollPercent}%
        </span>
        <span className="border-l border-[var(--edge)] pl-2.5 text-[11px]">
          {maintenanceMode ? 'Maintenance' : dataSource === 'live' ? 'Live API' : 'Fallback'}
        </span>
      </aside>
    </>
  );
}
