import { Modal } from './Modal';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, FileText, Search, Sparkles, Volume2, X } from 'lucide-react';
import type { ProjectSummaryDto } from '../lib/types';
import { CHAPTERS, type ChapterId } from './TopBar';

interface CommandPaletteProps {
  open: boolean;
  projects: ProjectSummaryDto[];
  motionEnabled: boolean;
  onClose: () => void;
  onNavigateChapter: (id: ChapterId) => void;
  onOpenProject: (slug: string) => void;
  onToggleMotion: () => void;
  onOpenResume: () => void;
  onPlayIntro: () => void;
}

interface PaletteItem {
  id: string;
  group: string;
  label: string;
  hint: string;
  action: () => void;
}

export function CommandPalette({
  open,
  projects,
  motionEnabled,
  onClose,
  onNavigateChapter,
  onOpenProject,
  onToggleMotion,
  onOpenResume,
  onPlayIntro,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setSelectedIndex(0);
    inputRef.current?.focus();
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const base: PaletteItem[] = [
      ...CHAPTERS.map((ch, idx) => ({
        id: `ch-${ch.id}`,
        group: 'Chapters',
        label: ch.label,
        hint: `0${idx + 1} · ${ch.railLabel}`,
        action: () => onNavigateChapter(ch.id),
      })),
      ...projects.map((p) => ({
        id: `proj-${p.slug}`,
        group: 'Case Studies',
        label: p.title,
        hint: p.category.toUpperCase(),
        action: () => onOpenProject(p.slug),
      })),
      {
        id: 'act-voice',
        group: 'Actions',
        label: 'Play 3D Voice Introduction',
        hint: 'Key 1',
        action: onPlayIntro,
      },
      {
        id: 'act-motion',
        group: 'Actions',
        label: motionEnabled ? 'Switch to Reduced Motion' : 'Enable Full Motion',
        hint: 'A11y',
        action: onToggleMotion,
      },
      {
        id: 'act-resume',
        group: 'Actions',
        label: 'Open Resume & Print PDF',
        hint: 'PDF',
        action: onOpenResume,
      },
    ];

    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        item.hint.toLowerCase().includes(q),
    );
  }, [motionEnabled, onNavigateChapter, onOpenProject, onOpenResume, onPlayIntro, onToggleMotion, projects, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  const activeId = items[selectedIndex]?.id;
  useEffect(() => {
    if (open && activeId) document.getElementById(activeId)?.scrollIntoView?.({ block: 'nearest' });
  }, [activeId, open]);

  if (!open) return null;

  const execute = (item: PaletteItem) => {
    onClose();
    item.action();
  };

  return (
    <Modal
      className="no-print fixed inset-0 flex items-start justify-center bg-[#121022]/45 px-4 pt-[12vh] backdrop-blur-sm"
      label="Quick jump command palette"
      onClose={onClose}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-[var(--edge)] bg-white shadow-2xl">
        <div className="flex items-center gap-3 border-b border-[var(--edge)] px-4 py-3">
          <Search className="h-4 w-4 text-[var(--muted)]" />
          <input
            ref={inputRef}
            role="combobox"
            aria-label="Search chapters, projects and actions"
            aria-controls="jump-options"
            aria-expanded="true"
            aria-autocomplete="list"
            aria-activedescendant={activeId}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to chapter, case study, or action..."
            className="w-full bg-transparent text-sm text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none"
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelectedIndex((i) => (items.length ? (i + 1) % items.length : 0));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelectedIndex((i) => (items.length ? (i - 1 + items.length) % items.length : 0));
              } else if (e.key === 'Enter' && items[selectedIndex]) {
                e.preventDefault();
                execute(items[selectedIndex]);
              }
            }}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="rounded-full p-1 text-[var(--muted)] hover:bg-[#f4f3ff] hover:text-[var(--purple)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <ul id="jump-options" role="listbox" aria-label="Jump destinations" className="max-h-80 overflow-y-auto p-2">
          {items.length === 0 ? (
            <li role="option" aria-selected="false" aria-disabled="true" className="px-3 py-6 text-center text-sm text-[var(--muted)]">
              No matching chapters or projects for &ldquo;{query}&rdquo;.
            </li>
          ) : (
            items.map((item, idx) => {
              const selected = idx === selectedIndex;
              return (
                <li key={item.id} role="presentation">
                  <button
                    id={item.id}
                    role="option"
                    aria-selected={selected}
                    tabIndex={-1}
                    type="button"
                    onMouseEnter={() => setSelectedIndex(idx)}
                    onClick={() => execute(item)}
                    className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm ${
                      selected ? 'bg-[#f0f0ff] text-[var(--purple)]' : 'text-[var(--ink)]'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      {item.id === 'act-voice' ? (
                        <Volume2 className="h-4 w-4 shrink-0" />
                      ) : item.id === 'act-resume' ? (
                        <FileText className="h-4 w-4 shrink-0" />
                      ) : item.id === 'act-motion' ? (
                        <Sparkles className="h-4 w-4 shrink-0" />
                      ) : (
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-60" />
                      )}
                      <span className="truncate font-medium">{item.label}</span>
                    </span>
                    <span className="shrink-0 font-mono text-[11px] text-[var(--muted)]">
                      {item.hint}
                    </span>
                  </button>
                </li>
              );
            })
          )}
        </ul>

        <div className="flex items-center justify-between border-t border-[var(--edge)] bg-[#f9f9fc] px-4 py-2 font-mono text-[11px] text-[var(--muted)]">
          <span>↑↓ Navigate · Enter Select</span>
          <span>Esc Close</span>
        </div>
      </div>
    </Modal>
  );
}
