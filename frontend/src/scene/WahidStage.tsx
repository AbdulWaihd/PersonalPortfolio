import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Volume2, VolumeX, RotateCcw, Plus, Minus, Box } from 'lucide-react';
import { INTRO_AUDIO_URL } from './greetingClip';
import { SceneErrorBoundary } from './SceneErrorBoundary';
import { WahidSceneController, type StageUiSnapshot } from './WahidSceneController';

interface WahidStageProps {
  phase: number;
  motionEnabled: boolean;
  paused: boolean;
  docked: boolean;
  onControllerReady?: (controller: WahidSceneController | null) => void;
}

const INITIAL_UI: StageUiSnapshot = {
  talking: false,
  failed: false,
  caption: '',
  progressPercent: 0,
  hasPlayedIntro: false,
  rendererMode: 'webgl2',
  activeToast: null,
};

function StaticFallbackCard() {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center rounded-3xl border border-[var(--edge)] bg-white/80 p-8 text-center shadow-sm backdrop-blur-md">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#f0f0ff] text-[var(--purple)]">
        <Box className="h-8 w-8" />
      </div>
      <p className="font-mono text-xs uppercase tracking-wider text-[var(--purple)]">
        3D Stage Fallback
      </p>
      <h3 className="mt-2 text-lg font-semibold text-[var(--ink)]">
        Interactive content stays available
      </h3>
      <p className="mt-2 max-w-[28ch] text-sm text-[var(--muted)]">
        WebGL is unavailable in this browser. All case studies, architecture notes, resume download,
        and contact form work normally.
      </p>
    </div>
  );
}

function WahidStageInner({
  phase,
  motionEnabled,
  paused,
  docked,
  onControllerReady,
}: WahidStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const controllerRef = useRef<WahidSceneController | null>(null);
  const [ui, setUi] = useState<StageUiSnapshot>(INITIAL_UI);

  useEffect(() => {
    const canvas = canvasRef.current;
    const audio = audioRef.current;
    if (!canvas || !audio) return;

    const controller = new WahidSceneController({
      canvas,
      audio,
      initialMotion: motionEnabled,
      onStateChange: setUi,
    });
    controllerRef.current = controller;
    onControllerReady?.(controller);

    return () => {
      onControllerReady?.(null);
      controllerRef.current = null;
      controller.dispose();
    };
    // Intentionally initialize once per mount (single persistent Three.js stage — ADR-003).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    controllerRef.current?.setPhase(phase);
  }, [phase]);

  useEffect(() => {
    controllerRef.current?.setMotionEnabled(motionEnabled);
  }, [motionEnabled]);

  useEffect(() => {
    controllerRef.current?.setPaused(paused || docked);
  }, [paused, docked]);

  const stageClass = docked
    ? 'pointer-events-none fixed inset-auto right-4 bottom-4 z-10 h-28 w-28 opacity-0 scale-90 transition-all duration-300'
    : 'wahid-stage transition-opacity duration-300';

  return (
    <div
      className={`${stageClass} ${ui.talking ? 'is-talking' : ''} ${ui.failed ? 'is-failed' : ''}`}
      aria-hidden={docked}
      style={{ '--voice-percent': `${ui.progressPercent}%` } as CSSProperties}
    >
      <div className="wahid-spot" aria-hidden={ui.rendererMode === 'fallback'} />
      <canvas
        ref={canvasRef}
        tabIndex={docked || ui.rendererMode === 'fallback' ? -1 : 0}
        className={`wahid-canvas ${ui.rendererMode === 'fallback' ? 'invisible' : ''}`}
        aria-label="Interactive 3D developer character. Drag or use arrow keys to rotate. Tap the character to hear Wahid. Click props to animate them. Keys 1 through 5 trigger character, code tile, database, coffee, and laptop."
      />
      <audio ref={audioRef} preload="metadata" src={INTRO_AUDIO_URL} />

      {ui.rendererMode === 'fallback' && !docked && (
        <div className="pointer-events-auto absolute inset-0">
          <StaticFallbackCard />
        </div>
      )}

      {!docked && ui.rendererMode !== 'fallback' && (
        <>
          <button
            type="button"
            className={`wahid-listen ${ui.talking ? 'active' : ''}`}
            aria-pressed={ui.talking}
            onClick={() => controllerRef.current?.trigger(0)}
          >
            {ui.talking ? (
              <VolumeX className="h-4 w-4 shrink-0" />
            ) : (
              <Volume2 className="h-4 w-4 shrink-0 text-[var(--purple)]" />
            )}
            <span>{ui.talking ? 'Stop' : ui.hasPlayedIntro ? 'Replay intro' : 'Meet Wahid'}</span>
          </button>

          {(ui.talking || ui.failed) && ui.caption && (
            <div className="wahid-subtitle" role="status" aria-live="polite" aria-atomic="true">
              {ui.caption}
            </div>
          )}

          {ui.activeToast && !ui.talking && !ui.failed && (
            <div className="wahid-toast" role="status" aria-live="polite">
              {ui.activeToast}
            </div>
          )}

          {!ui.talking && !ui.failed && (
            <div className="wahid-controls">
              <button
                type="button"
                aria-label="Zoom out 3D scene"
                onClick={() => controllerRef.current?.zoomOut()}
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="hidden sm:inline">Click props · Keys 1–5 · Drag</span>
              <span className="sm:hidden">Tap · Drag</span>
              <button
                type="button"
                aria-label="Zoom in 3D scene"
                onClick={() => controllerRef.current?.zoomIn()}
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Reset 3D view"
                onClick={() => controllerRef.current?.resetView()}
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function WahidStage(props: WahidStageProps) {
  return (
    <SceneErrorBoundary
      fallback={
        <div className={props.docked ? 'hidden' : 'wahid-stage'}>
          <StaticFallbackCard />
        </div>
      }
    >
      <WahidStageInner {...props} />
    </SceneErrorBoundary>
  );
}
