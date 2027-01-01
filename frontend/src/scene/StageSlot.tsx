import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { SceneErrorBoundary } from './SceneErrorBoundary';
import { StaticFallbackCard } from './StaticFallbackCard';
import type { WahidStageProps } from './WahidStage';

const Stage = lazy(async () => ({ default: (await import('./WahidStage')).WahidStage }));

// Reserve the final stage footprint. Once mounted, the same controller survives route changes.
export function StageSlot({ requested, ...props }: WahidStageProps & { requested: boolean }) {
  const placeholder = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (loaded || props.docked) return;
    if (requested || !('IntersectionObserver' in window)) {
      setLoaded(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setLoaded(true);
    }, { rootMargin: '80px' });
    observer.observe(placeholder.current!);
    return () => observer.disconnect();
  }, [loaded, requested, props.docked]);

  const space = <div className="wahid-stage" ref={placeholder} aria-hidden="true" />;
  if (!loaded) return space;
  return (
    <SceneErrorBoundary fallback={<div className="wahid-stage"><StaticFallbackCard /></div>}>
      <Suspense fallback={space}>
        <Stage {...props} />
      </Suspense>
    </SceneErrorBoundary>
  );
}
