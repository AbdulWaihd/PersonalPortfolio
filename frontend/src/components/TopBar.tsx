import { useCustomization } from '../lib/CustomizationContext';
import { Menu, X } from 'lucide-react';
import { useRef, useState } from 'react';

export type ChapterId = 'intro' | 'work' | 'systems' | 'contact';

export const CHAPTERS: readonly { id: ChapterId; label: string; railLabel: string }[] = [
  { id: 'intro', label: 'Intro', railLabel: 'Hero Orbit' },
  { id: 'work', label: 'Work', railLabel: 'Selected Work' },
  { id: 'systems', label: 'Systems', railLabel: 'Systems' },
  { id: 'contact', label: 'Contact', railLabel: 'Contact' },
];

interface TopBarProps {
  activeChapter: ChapterId;
  scrollPercent: number;
  motionEnabled: boolean;
  onToggleMotion: () => void;
  onOpenPalette: () => void;
  onOpenResume: () => void;
  onNavigateChapter: (id: ChapterId) => void;
  onGoHome: () => void;
}

export function TopBar({
  activeChapter,
  scrollPercent,
  motionEnabled,
  onToggleMotion,
  onOpenPalette,
  onOpenResume,
  onNavigateChapter,
  onGoHome,
}: TopBarProps) {
  const { copy } = useCustomization();
  const [mobileOpen, setMobileOpen] = useState(false);

  const menuToggle = useRef<HTMLButtonElement>(null);

  const handleNav = (id: ChapterId) => {
    setMobileOpen(false);
    onNavigateChapter(id);
  };

  return (
    <header
      onKeyDown={event => {
        if (mobileOpen && event.key === 'Escape') {
          setMobileOpen(false);
          menuToggle.current?.focus();
        }
      }}
      className="no-print fixed inset-x-0 top-0 z-30 border-b border-[rgba(21,21,39,0.08)] bg-white/85 backdrop-blur-md">
      {/* 2px gradient scroll progress hairline */}
      <div
        aria-hidden="true"
        className="h-[2px] w-full bg-transparent"
      >
        <div
          className="h-full origin-left bg-gradient-to-r from-[var(--purple)] via-[#7b6bf0] to-[var(--mint)] transition-transform duration-100"
          style={{ transform: `scaleX(${Math.max(0, Math.min(1, scrollPercent / 100))})` }}
        />
      </div>

      <div className="site-navigation mx-auto flex h-[72px] w-[min(90%,1240px)] items-center justify-between gap-3">
        <button
          type="button"
          onClick={onGoHome}
          className="inline-flex cursor-pointer items-center gap-2.5 text-[21px] font-bold tracking-[-0.045em] text-[var(--ink)] hover:text-[var(--purple)]"
        >
          <span>{copy('brand')}</span>
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--purple)]" aria-hidden="true" />
          <span className="hidden rounded-full border border-[rgba(87,75,230,0.28)] bg-[#f0f0ff] px-2.5 py-0.5 font-mono text-[11px] font-medium tracking-normal text-[var(--purple)] sm:inline-flex">
            {copy('brandCapsule')}
          </span>
        </button>

        <nav
          aria-label="Primary sections"
          className="hidden items-center gap-1 rounded-full border border-[var(--edge)] bg-white p-1 lg:flex"
        >
          {CHAPTERS.map((ch) => {
            const active = activeChapter === ch.id;
            return (
              <button
                key={ch.id}
                type="button"
                aria-current={active ? 'location' : undefined}
                onClick={() => handleNav(ch.id)}
                className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[13.5px] font-medium ${
                  active
                    ? 'bg-[#111113] text-white'
                    : 'text-[#46464b] hover:bg-[#f4f3ff] hover:text-[var(--purple)]'
                }`}
              >
                {copy(`${ch.id}Label`)}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenPalette}
            className="btn-pill hidden md:inline-flex"
            aria-label="Jump (⌘K) — open command palette"
          >
            <span>Jump</span>
            <kbd className="rounded bg-[#efeff1] px-1.5 py-0.5 font-mono text-[11px] text-[#52525b]">
              ⌘K
            </kbd>
          </button>

          <button
            type="button"
            onClick={onToggleMotion}
            aria-label={motionEnabled ? 'Motion: On' : 'Motion: Off'}
            aria-pressed={motionEnabled}
            className="btn-pill font-mono text-[12px]"
          >
            <span className="hidden sm:inline">Motion:</span>
            <span>{motionEnabled ? 'On' : 'Off'}</span>
          </button>

          <button type="button" onClick={onOpenResume} className="btn-pill btn-solid">
            Resume
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="btn-pill !px-2.5 lg:hidden"
            ref={menuToggle}
            aria-controls={mobileOpen ? 'mobile-navigation' : undefined}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div id="mobile-navigation" className="border-t border-[var(--edge)] bg-white/95 px-5 py-3 backdrop-blur-md lg:hidden">
          <div className="mx-auto flex max-w-xl flex-wrap items-center gap-2">
            {CHAPTERS.map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => handleNav(ch.id)}
                className={`btn-pill text-xs ${activeChapter === ch.id ? 'btn-solid' : ''}`}
              >
                {copy(`${ch.id}Label`)}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                menuToggle.current?.focus();
                setMobileOpen(false);
                onOpenPalette();
              }}
              className="btn-pill text-xs"
            >
              Jump (⌘K)
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
