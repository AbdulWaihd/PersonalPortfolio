import { useEffect, useState, type FormEvent } from 'react';
import { ApiError } from '../../lib/api';
import type { PublicSettingsDto } from '../../lib/types';
import { getOwnerSettings, updateOwnerSettings } from './api';

const toggles = [
  { key: 'contactFormEnabled', label: 'Contact form', description: 'Accept new contact inquiries.' },
  { key: 'maintenanceMode', label: 'Maintenance banner', description: 'Show a maintenance notice on the portfolio.' },
  { key: 'openToWork', label: 'Open to work', description: 'Show availability on the portfolio.' },
] as const;

export function SettingsPanel({ onSessionEnded }: { onSessionEnded: () => void }) {
  const [saved, setSaved] = useState<PublicSettingsDto>();
  const [draft, setDraft] = useState<PublicSettingsDto>();
  const [retry, setRetry] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const patch: Partial<PublicSettingsDto> = {};

  if (saved && draft) {
    for (const { key } of toggles) {
      if (draft[key] !== saved[key]) patch[key] = draft[key];
    }
    if (draft.announcementText !== saved.announcementText) patch.announcementText = draft.announcementText;
  }
  const hasChanges = Object.keys(patch).length > 0;

  useEffect(() => {
    const controller = new AbortController();
    void getOwnerSettings(controller.signal).then((settings) => {
      if (controller.signal.aborted) return;
      setSaved(settings);
      setDraft(settings);
    }).catch((error: unknown) => {
      if (controller.signal.aborted) return;
      if (error instanceof ApiError && error.status === 401) onSessionEnded();
      else setError('Site settings could not be loaded. Please try again.');
    });
    return () => controller.abort();
  }, [onSessionEnded, retry]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !hasChanges) return;

    setError('');
    setStatus('');
    setSaving(true);
    try {
      const settings = await updateOwnerSettings(patch);
      setSaved(settings);
      setDraft(settings);
      setStatus('Settings saved.');
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) onSessionEnded();
      else if (error instanceof ApiError && error.status === 400) {
        setError(error.problem.errors?.announcementText?.[0] ?? error.message);
      } else {
        setError('Settings could not be saved. Please try again.');
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="mt-10 max-w-[700px]" aria-labelledby="settings-heading">
      <h1 id="settings-heading" className="text-4xl font-semibold sm:text-5xl">Site settings</h1>

      {!draft && (error ? (
        <div className="studio-card mt-6 flex flex-wrap items-center gap-4 p-5">
          <p className="text-sm text-red-800" role="alert">{error}</p>
          <button className="btn-pill" onClick={() => { setError(''); setRetry((value) => value + 1); }}>Retry</button>
        </div>
      ) : <p className="mt-6 text-sm text-[var(--muted)]" role="status">Loading site settings…</p>)}

      {draft && (
        <form className="studio-card mt-6 p-5 sm:p-7" onSubmit={(event) => void save(event)}>
          <fieldset disabled={saving} aria-label="Public portfolio settings">
            {toggles.map(({ key, label, description }) => (
              <label key={key} className="flex cursor-pointer items-center justify-between gap-6 border-b border-[var(--edge)] py-4 first:pt-0">
                <span className="grid gap-1">
                  <span id={key} className="font-medium">{label}</span>
                  <span id={key + '-description'} className="text-sm text-[var(--muted)]">{description}</span>
                </span>
                <input type="checkbox" className="size-5 shrink-0 cursor-pointer accent-[var(--purple-deep)]"
                  aria-labelledby={key} aria-describedby={key + '-description'}
                  checked={draft[key]} onChange={(event) => {
                    setDraft({ ...draft, [key]: event.target.checked });
                    setStatus('');
                  }} />
              </label>
            ))}

            <label className="mt-5 block font-medium" htmlFor="announcement">Announcement</label>
            <p id="announcement-help" className="my-2 text-sm text-[var(--muted)]">Leave blank to hide the announcement. Up to 500 characters.</p>
            <textarea id="announcement" aria-describedby="announcement-help" rows={3} maxLength={500}
              className="w-full resize-y rounded-lg border border-[var(--edge-strong)] bg-white px-3 py-2.5 text-base"
              value={draft.announcementText ?? ''} onChange={(event) => {
                setDraft({ ...draft, announcementText: event.target.value || null });
                setStatus('');
              }} />

            <div className="mt-5 flex flex-wrap items-center gap-4">
              <button type="submit" className="btn-pill btn-solid" disabled={saving || !hasChanges}>
                {saving ? 'Saving…' : 'Save settings'}
              </button>
              {status && <p className="text-sm font-medium text-teal-800" role="status">{status}</p>}
              {error && <p className="text-sm text-red-800" role="alert">{error}</p>}
            </div>
          </fieldset>
        </form>
      )}
    </section>
  );
}
