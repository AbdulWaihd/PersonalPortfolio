import { useEffect, useState, type FormEvent } from 'react';
import { ApiError, getProjectBySlug, getProjects } from '../../lib/api';
import { copyDefaults, copyGroups, copyLabels, voiceDefaults, type CopyField, type Customization,
  type CustomizationSnapshot, type ProjectCustomization } from '../../lib/customization';
import { FALLBACK_PROJECT_DETAILS, FALLBACK_PROJECTS } from '../../lib/fallbackData';
import type { ProjectDetailDto, ProjectSummaryDto } from '../../lib/types';
import { getCustomization, saveCustomization } from './api';
import { VoicePreview } from './VoicePreview';

const sections = [...Object.keys(copyGroups), 'Projects', 'Voice'];
const inputClass = 'w-full rounded-lg border border-[var(--edge-strong)] bg-white px-3 py-2.5 text-sm';
const projectFields = [
  ['title', 'Title', 180], ['capsule', 'Case study capsule', 100], ['summary', 'Summary', 650],
  ['problemStatement', 'Problem statement', 2400], ['architectureNotes', 'Architecture and implementation', 2400],
  ['tradeoffs', 'Engineering trade-offs', 2400], ['githubUrl', 'Source URL', 500], ['liveUrl', 'Demo URL', 500],
] as const;

function Field({ label, value, fallback, limit, multiline, onChange }: {
  label: string; value: string | undefined; fallback?: string | null;
  limit: number; multiline?: boolean; onChange: (value: string | undefined) => void;
}) {
  const props = { className: inputClass, value: value ?? fallback ?? '', maxLength: limit,
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(event.target.value) };
  return (
    <div className="grid gap-1.5">
      <div className="flex items-center justify-between gap-4">
        <span className="text-sm font-medium" aria-hidden="true">{label}</span>
        {value !== undefined && <button type="button" className="text-xs text-[var(--purple-deep)]"
          aria-label={'Reset ' + label} onClick={() => onChange(undefined)}>Reset</button>}
      </div>
      {multiline ? <textarea {...props} rows={3} aria-label={label} /> : <input {...props} aria-label={label} />}
    </div>
  );
}

export function CustomizationPanel({ onSessionEnded }: { onSessionEnded: () => void }) {
  const [snapshot, setSnapshot] = useState<CustomizationSnapshot>();
  const [draft, setDraft] = useState<Customization>({});
  const [section, setSection] = useState('Branding');
  const [projects, setProjects] = useState<ProjectSummaryDto[]>(FALLBACK_PROJECTS);
  const [slug, setSlug] = useState(FALLBACK_PROJECTS[0].slug);
  const [detail, setDetail] = useState<ProjectDetailDto>();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const dirty = snapshot && JSON.stringify(snapshot.document) !== JSON.stringify(draft);

  useEffect(() => {
    const controller = new AbortController();
    void getCustomization(controller.signal).then(result => {
      if (controller.signal.aborted) return;
      setSnapshot(result);
      setDraft(result.document);
    }).catch(error => {
      if (controller.signal.aborted) return;
      if (error instanceof ApiError && error.status === 401) onSessionEnded();
      else setError('Customization could not be loaded.');
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    void getProjects({}, controller.signal).then(rows => {
      if (controller.signal.aborted || !rows.length) return;
      setProjects(rows);
      setSlug(current => rows.some(p => p.slug === current) ? current : rows[0].slug);
    }).catch(() => {});
    return () => controller.abort();
  }, [onSessionEnded, retry]);

  useEffect(() => {
    if (section !== 'Projects') return;
    const controller = new AbortController();
    void getProjectBySlug(slug, controller.signal).then(setDetail).catch(() => {});
    return () => controller.abort();
  }, [section, slug]);

  useEffect(() => {
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) { event.preventDefault(); }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function edit(next: Customization) {
    setDraft(next);
    setNotice('');
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!snapshot || !dirty || saving) return;
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const result = await saveCustomization({ revision: snapshot.revision, document: draft });
      setSnapshot(result);
      setDraft(result.document);
      setNotice('Published. Refresh the portfolio to see your changes.');
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) onSessionEnded();
      else setError(error instanceof ApiError ? error.message : 'Changes could not be saved. Try again.');
    } finally {
      setSaving(false);
    }
  }

  const copyFields = copyGroups[section as keyof typeof copyGroups];
  const project = draft.projects?.[slug] ?? {};
  const original: Partial<ProjectDetailDto> | undefined = (detail?.slug === slug ? detail : FALLBACK_PROJECT_DETAILS.find(item => item.slug === slug))
    ?? projects.find(item => item.slug === slug);
  const voice = { ...voiceDefaults, ...draft.voice };
  function updateProject(update: ProjectCustomization) {
    edit({ ...draft, projects: { ...draft.projects, [slug]: { ...project, ...update } } });
  }

  return (
    <section className="mt-8" aria-labelledby="customize-heading">
      <h1 id="customize-heading" className="text-4xl font-semibold tracking-tight sm:text-5xl">Customize portfolio</h1>
      <p className="mt-2 text-sm text-[var(--muted)]">Edit your public portfolio. Changes go live when you publish.</p>
      {!snapshot && (loading ? <p className="mt-6" role="status">Loading customization…</p> : (
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <p role="alert">{error}</p>
          <button className="btn-pill" type="button" onClick={() => { setLoading(true); setRetry(value => value + 1); }}>Retry</button>
        </div>
      ))}
      {snapshot && (
        <form onSubmit={event => void save(event)} className="mt-6">
          <fieldset disabled={saving} className="grid gap-4 md:grid-cols-[170px_minmax(0,1fr)]">
            <nav aria-label="Customization sections" className="flex flex-wrap content-start gap-1 md:flex-col">
              {sections.map(name => (
                <button type="button" key={name} aria-current={name === section ? 'true' : undefined}
                  className={`rounded-lg px-3 py-2 text-left text-sm ${name === section ? 'bg-[var(--purple-deep)] text-white' : 'hover:bg-white'}`}
                  onClick={() => setSection(name)}>{name}</button>
              ))}
            </nav>
            <div className="studio-card min-w-0 p-5 sm:p-7">
              <h2 className="mb-5 text-2xl font-semibold">{section}</h2>
              <div className="grid gap-4">
                {copyFields && (Object.keys(copyFields) as CopyField[]).map(key => (
                  <Field key={key} label={copyLabels[key]} fallback={copyDefaults[key]} value={draft.copy?.[key]}
                    limit={key.endsWith('Body') ? 1000 : 250} multiline={key.endsWith('Body')}
                    onChange={value => edit({ ...draft, copy: { ...draft.copy, [key]: value } })} />
                ))}
                {section === 'Branding' && (
                  <label className="grid gap-1.5 text-sm font-medium">Accent color
                    <input type="color" className="h-10 w-16 cursor-pointer" value={draft.accent ?? '#5543e8'}
                      onChange={event => edit({ ...draft, accent: event.target.value })} />
                  </label>
                )}
                {section === 'Projects' && <>
                  <label className="grid gap-1.5 text-sm font-medium">Case study
                    <select className={inputClass} value={slug} onChange={event => setSlug(event.target.value)}>
                      {projects.map(item => <option key={item.slug} value={item.slug}>{draft.projects?.[item.slug]?.title || item.title}</option>)}
                    </select>
                  </label>
                  {projectFields.map(([key, label, limit]) => (
                    <Field key={key} label={label} limit={limit} value={project[key]} multiline={limit > 500}
                      fallback={key === 'capsule' ? copyDefaults.caseStudyCapsule : original?.[key]}
                      onChange={value => updateProject({ [key]: value })} />
                  ))}
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={project.isFeatured ?? original?.isFeatured ?? false}
                      onChange={event => updateProject({ isFeatured: event.target.checked })} /> Featured project
                  </label>
                </>}
                {section === 'Voice' && <>
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={voice.assistantEnabled}
                      onChange={event => edit({ ...draft, voice: { ...draft.voice, assistantEnabled: event.target.checked } })} /> Show the portfolio assistant
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={voice.enabled}
                      onChange={event => edit({ ...draft, voice: { ...draft.voice, enabled: event.target.checked } })} /> Enable spoken replies and greeting
                  </label>
                  <Field label="Greeting" limit={300} fallback={voiceDefaults.greeting} value={draft.voice?.greeting}
                    multiline onChange={greeting => edit({ ...draft, voice: { ...draft.voice, greeting: greeting?.trim() ? greeting : undefined } })} />
                  <label className="grid gap-1.5 text-sm font-medium">Primary provider
                    <select className={inputClass} value={voice.primary}
                      onChange={event => edit({ ...draft, voice: { ...draft.voice, primary: event.target.value === 'aura' ? 'aura' : 'inworld' } })}>
                      <option value="inworld">Inworld</option><option value="aura">Cloudflare Aura 2</option>
                    </select>
                  </label>
                  <Field label="Inworld voice ID" limit={120} value={draft.voice?.inworldVoiceId} fallback={voiceDefaults.inworldVoiceId}
                    onChange={inworldVoiceId => edit({ ...draft, voice: { ...draft.voice, inworldVoiceId: inworldVoiceId || undefined } })} />
                  <label className="grid gap-1.5 text-sm font-medium">Inworld speed · {voice.rate.toFixed(2)}×
                    <input type="range" min="0.8" max="1.2" step="0.05" value={voice.rate}
                      onChange={event => edit({ ...draft, voice: { ...draft.voice, rate: Number(event.target.value) } })} />
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={voice.auraFallback}
                      onChange={event => edit({ ...draft, voice: { ...draft.voice, auraFallback: event.target.checked } })} /> Use Aura 2 when Inworld fails
                  </label>
                  <label className="grid gap-1.5 text-sm font-medium">Aura 2 speaker
                    <select className={inputClass} value={voice.auraSpeaker}
                      onChange={event => edit({ ...draft, voice: { ...draft.voice, auraSpeaker: event.target.value } })}>
                      {['orion', 'apollo', 'atlas', 'zeus', 'aurora', 'luna', 'thalia', 'athena'].map(speaker =>
                        <option key={speaker} value={speaker}>{speaker[0].toUpperCase() + speaker.slice(1)}</option>)}
                    </select>
                  </label>
                  <VoicePreview key={JSON.stringify(voice)} voice={voice} onSessionEnded={onSessionEnded} />
                </>}
              </div>
              <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-[var(--edge)] pt-4">
                <button className="btn-pill btn-solid" type="submit" disabled={!dirty || saving}>{saving ? 'Publishing…' : 'Publish changes'}</button>
                {dirty && <button className="btn-pill" type="button" onClick={() => edit(snapshot.document)}>Discard draft</button>}
                <a className="text-sm text-[var(--purple-deep)]" href="/" target="_blank" rel="noreferrer">View portfolio ↗</a>
              </div>
              {notice && <p className="mt-3 text-sm text-teal-800" role="status">{notice}</p>}
              {error && <p className="mt-3 text-sm text-red-800" role="alert">{error}</p>}
            </div>
          </fieldset>
        </form>
      )}
    </section>
  );
}
