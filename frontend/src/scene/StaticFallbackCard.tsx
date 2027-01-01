import { Box } from 'lucide-react';

export function StaticFallbackCard() {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center rounded-3xl border border-[var(--edge)] bg-white/80 p-8 text-center shadow-sm backdrop-blur-md">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#f0f0ff] text-[var(--purple)]">
        <Box className="h-8 w-8" />
      </div>
      <p className="font-mono text-xs uppercase tracking-wider text-[var(--purple)]">
        3D preview unavailable
      </p>
      <h3 className="mt-2 text-lg font-semibold text-[var(--ink)]">
        Interactive content stays available
      </h3>
      <p className="mt-2 max-w-[28ch] text-sm text-[var(--muted)]">
        You can still read case studies, view the resume and use the contact form.
      </p>
    </div>
  );
}
