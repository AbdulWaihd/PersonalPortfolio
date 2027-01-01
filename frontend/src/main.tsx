import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import '@fontsource-variable/space-grotesk';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import './index.css';

const Page = /^\/admin\/?$/.test(window.location.pathname)
  ? lazy(() => import('./features/admin/AdminApp'))
  : lazy(() => import('./App'));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Suspense fallback={<p className="m-8 text-sm text-[var(--muted)]" role="status">Loading…</p>}>
      <Page />
    </Suspense>
  </StrictMode>,
);
