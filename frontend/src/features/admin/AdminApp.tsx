import { ArrowLeft, LockKeyhole, LogOut } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ApiError } from '../../lib/api';
import { getOwnerSession, signIn, signOut, type OwnerSession } from './api';
import { CustomizationPanel } from './CustomizationPanel';
import { SettingsPanel } from './SettingsPanel';

export default function AdminApp() {
  const [tab, setTab] = useState(() => window.location.hash === '#customize' ? 'customize' : 'settings');
  const [customizationOpened, setCustomizationOpened] = useState(tab === 'customize');
  const [session, setSession] = useState<OwnerSession | null>();
  const [sessionError, setSessionError] = useState('');
  const [notice, setNotice] = useState('');
  const [retry, setRetry] = useState(0);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    document.title = 'Admin | Sheikh Abdul Wahid';
    const controller = new AbortController();

    void getOwnerSession(controller.signal).then((owner) => {
      if (!controller.signal.aborted) setSession(owner);
    }).catch((error: unknown) => {
      if (controller.signal.aborted) return;
      if (error instanceof ApiError && error.status === 401) {
        setSession(null);
      } else {
        setSessionError('The session check failed. Please try again.');
      }
    });

    return () => controller.abort();
  }, [retry]);

  const sessionEnded = useCallback(() => {
    setSession(null);
    setSessionError('');
    setNotice('Your session ended. Sign in again.');
  }, []);

  async function handleSignOut() {
    setSessionError('');
    setSigningOut(true);

    try {
      await signOut();
      setSession(null);
      setNotice('Signed out.');
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) sessionEnded();
      else setSessionError('Sign-out failed. Please try again.');
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <main className="mx-auto w-[min(92%,960px)] pb-16 pt-6 sm:pt-10">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--edge)] pb-5">
        <a href="/" className="inline-flex items-center gap-2 text-sm font-medium text-[var(--muted)] hover:text-[var(--purple-deep)]">
          <ArrowLeft aria-hidden="true" className="size-4" /> Portfolio
        </a>
        {session && (
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <span className="break-all text-sm text-[var(--muted)]">{session.email}</span>
            <button className="btn-pill" disabled={signingOut} onClick={() => void handleSignOut()}>
              <LogOut aria-hidden="true" className="size-4" /> {signingOut ? 'Signing out…' : 'Sign out'}
            </button>
          </div>
        )}
      </header>

      {sessionError && (
        <div className="mt-6 flex flex-wrap items-center gap-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          <p role="alert">{sessionError}</p>
          {session === undefined && (
            <button className="btn-pill" onClick={() => { setSessionError(''); setRetry((value) => value + 1); }}>
              Retry
            </button>
          )}
        </div>
      )}

      {session === undefined && !sessionError && <p className="mt-10 text-sm text-[var(--muted)]" role="status">Checking session…</p>}
      {session === null && <AdminLogin notice={notice} onSignIn={setSession} />}
      {session && <>
        <nav aria-label="Owner dashboard" className="mt-6 flex flex-wrap gap-2">
          <button type="button" className={`btn-pill ${tab === 'settings' ? 'btn-solid' : ''}`}
            aria-pressed={tab === 'settings'} onClick={() => setTab('settings')}>General</button>
          <button type="button" className={`btn-pill ${tab === 'customize' ? 'btn-solid' : ''}`}
            aria-pressed={tab === 'customize'} onClick={() => { setCustomizationOpened(true); setTab('customize'); }}>Customization</button>
        </nav>
        <div hidden={tab !== 'settings'}><SettingsPanel onSessionEnded={sessionEnded} /></div>
        <div hidden={tab !== 'customize'}>
          {customizationOpened && <CustomizationPanel onSessionEnded={sessionEnded} />}
        </div>
      </>}
    </main>
  );
}

function AdminLogin({ notice, onSignIn }: { notice: string; onSignIn: (session: OwnerSession) => void }) {
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const inputClass = 'w-full rounded-lg border border-[var(--edge-strong)] bg-white px-3 py-2.5 text-base';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setError('');
    setPending(true);

    try {
      onSignIn(await signIn(String(data.get('email')), String(data.get('password'))));
    } catch (error) {
      setError(error instanceof ApiError && error.status < 500
        ? error.message
        : 'Sign-in is unavailable. Please try again.');
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="studio-card mx-auto mt-14 w-full max-w-[440px] p-6 sm:p-9" aria-labelledby="sign-in-heading">
      <LockKeyhole aria-hidden="true" className="mb-5 size-6 text-[var(--purple-deep)]" />
      <h1 id="sign-in-heading" className="text-3xl font-semibold">Owner sign-in</h1>
      {notice && <p className="mt-3 text-sm text-[var(--muted)]" role="status">{notice}</p>}
      <form className="mt-7" onSubmit={(event) => void submit(event)}>
        <fieldset disabled={pending} className="grid gap-4">
          <label className="grid gap-2 text-sm font-medium">
            Email
            <input className={inputClass} type="email" name="email" autoComplete="username" required maxLength={254} />
          </label>
          <label className="grid gap-2 text-sm font-medium">
            Password
            <input className={inputClass} type="password" name="password" autoComplete="current-password" required maxLength={1024} />
          </label>
          {error && <p className="text-sm text-red-800" role="alert">{error}</p>}
          <button type="submit" className="btn-pill btn-solid mt-2 w-full" disabled={pending}>
            {pending ? 'Signing in…' : 'Sign in'}
          </button>
        </fieldset>
      </form>
    </section>
  );
}
