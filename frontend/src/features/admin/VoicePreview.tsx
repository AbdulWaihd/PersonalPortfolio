import { Volume2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ApiError } from '../../lib/api';
import type { VoiceCustomization } from '../../lib/customization';
import { previewVoice } from './api';

export function VoicePreview({ voice, onSessionEnded }: {
  voice: VoiceCustomization; onSessionEnded: () => void;
}) {
  const request = useRef<AbortController | null>(null);
  const player = useRef<HTMLAudioElement>(null);
  const objectUrl = useRef<string | null>(null);
  const [pending, setPending] = useState(false);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const audio = player.current;
    return () => {
      request.current?.abort();
      audio?.pause();
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    };
  }, []);

  async function play() {
    const audio = player.current;
    if (!audio) return;
    if (request.current) {
      request.current.abort();
      request.current = null;
      setPending(false);
      setStatus('');
      return;
    }

    const controller = new AbortController();
    request.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 45000);
    setPending(true);
    setReady(false);
    setStatus('Generating preview…');
    setError('');
    audio.pause();
    audio.removeAttribute('src');
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = null;

    try {
      const clip = await previewVoice(voice, controller.signal);
      if (request.current !== controller || controller.signal.aborted) return;
      objectUrl.current = URL.createObjectURL(clip);
      audio.src = objectUrl.current;
      setReady(true);
      setStatus('');
      await audio.play().catch(() => {
        if (request.current === controller && !audio.error) setStatus('Press play on the audio player to listen.');
      });
    } catch (failure) {
      if (request.current !== controller) return;
      setStatus('');
      if (failure instanceof ApiError && failure.status === 401) onSessionEnded();
      else setError(controller.signal.aborted ? 'The preview timed out. Try again.' :
        failure instanceof ApiError && failure.problem.detail ? failure.problem.detail :
          'The voice preview could not be loaded. Try again.');
    } finally {
      clearTimeout(timeout);
      if (request.current === controller) {
        request.current = null;
        setPending(false);
        if (controller.signal.aborted) setStatus('');
      }
    }
  }

  return (
    <div className="grid gap-3 rounded-xl border border-[var(--edge)] bg-white/70 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn-pill" onClick={() => void play()}>
          {pending ? <X className="size-4" aria-hidden="true" /> : <Volume2 className="size-4" aria-hidden="true" />}
          {pending ? 'Cancel preview' : 'Preview voice'}
        </button>
        <p className="text-xs text-[var(--muted)]">Listen to the draft greeting with your selected voice.</p>
      </div>
      <audio ref={player} controls hidden={!ready} aria-label="Voice preview audio" className="w-full"
        onError={() => { setReady(false); setError('This preview could not be played. Try again.'); }} />
      {status && <p className="text-xs text-[var(--muted)]" role="status">{status}</p>}
      {error && <p className="text-sm text-red-800" role="alert">{error}</p>}
    </div>
  );
}
