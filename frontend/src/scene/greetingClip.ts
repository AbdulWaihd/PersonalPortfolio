import { voiceURL } from '../lib/voicePlayback';
import clips from '../lib/voiceClips.json';
import { greeting } from '../lib/portfolioAnswers';

export type CaptionCue = readonly [timeSeconds: number, text: string];
export type MouthCue = readonly [timeSeconds: number, open: number, width: number, round: number];

export interface VoiceClip {
  src: string;
  duration: number;
  captions: readonly CaptionCue[];
  mouth: readonly MouthCue[];
}

export interface KineticVoiceApi {
  intro: (onFinished?: (played: boolean) => void) => void;
  stop: () => void;
  play: (clip: VoiceClip) => void;
}

declare global {
  interface Window {
    kineticVoice?: KineticVoiceApi;
  }
}

export const INTRO_AUDIO_URL = voiceURL('greeting');
export const INTRO_AURA_URL = voiceURL('greeting', true);
export const LOCAL_INTRO_URL = `/audio/answers/${clips[greeting]}.mp3`;

// Lip keyframes follow the real media clock: [seconds, opening (0-1), width (0.3-1.6), roundness (0-1)].
export const GREETING_CLIP: VoiceClip = {
  src: INTRO_AUDIO_URL,
  duration: 4.3,
  captions: [
    [0, 'Hi! I’m Sheikh Abdul Wahid.'],
    [2.55, 'How can I assist you?'],
  ],
  mouth: [
    [0.0, 0, 1, 0],
    [0.43, 0, 1, 0],
    [0.519, 1, 1.04, 0.05],
    [0.608, 0.48, 1.27, 0],
    [0.702, 0.01, 1.03, 0],
    [1.115, 0, 0.93, 0],
    [1.2, 0.89, 1.1, 0],
    [1.275, 0, 1, 0],
    [1.341, 0.27, 0.68, 0.69],
    [1.425, 0.68, 1.23, 0],
    [1.5, 0.16, 0.87, 0.18],
    [1.594, 0.78, 1, 0.09],
    [1.66, 0, 0.84, 0],
    [1.735, 0.65, 0.72, 0.72],
    [1.81, 0.23, 0.59, 1],
    [1.913, 0.94, 1, 0.12],
    [2.007, 0.32, 0.99, 0],
    [2.11, 0.43, 1.24, 0],
    [2.214, 0.09, 1, 0],
    [2.27, 0, 1, 0],
    [2.6, 0, 1, 0],
    [2.68, 0.9, 1.1, 0.16],
    [2.75, 0.41, 0.65, 0.78],
    [2.83, 0.65, 1.04, 0],
    [2.92, 0.18, 1, 0],
    [3.01, 0.8, 1.21, 0],
    [3.08, 0.43, 1, 0.15],
    [3.16, 0.13, 1.15, 0],
    [3.26, 0.55, 1.22, 0],
    [3.38, 0.12, 1.12, 0],
    [3.49, 0.48, 0.68, 0.84],
    [3.65, 0, 1, 0],
    [4.3, 0, 1, 0],
  ],
};

function isSafeAudioSrc(src: string): boolean {
  if (src.startsWith('/') && !src.startsWith('//')) return true;
  try {
    const parsed = new URL(src, window.location.origin);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function validateVoiceClip(clip: unknown): asserts clip is VoiceClip {
  const validRows = (rows: unknown, len: number): rows is number[][] =>
    Array.isArray(rows) &&
    rows.length > 0 &&
    rows.every(
      (row, idx) =>
        Array.isArray(row) &&
        row.length === len &&
        typeof row[0] === 'number' &&
        Number.isFinite(row[0]) &&
        row[0] >= 0 &&
        (idx === 0 || row[0] > (rows[idx - 1] as number[])[0]),
    );

  const candidate = clip as Partial<VoiceClip> | null | undefined;
  if (
    !candidate ||
    typeof candidate.src !== 'string' ||
    !candidate.src ||
    !isSafeAudioSrc(candidate.src) ||
    typeof candidate.duration !== 'number' ||
    !Number.isFinite(candidate.duration) ||
    candidate.duration <= 0 ||
    !validRows(candidate.captions, 2) ||
    candidate.captions.some((row) => typeof row[1] !== 'string') ||
    !validRows(candidate.mouth, 4) ||
    candidate.mouth.length < 2 ||
    candidate.mouth.some(
      (row) =>
        !row.every((v) => typeof v === 'number' && Number.isFinite(v)) ||
        row[1] < 0 ||
        row[1] > 1 ||
        row[2] < 0.3 ||
        row[2] > 1.6 ||
        row[3] < 0 ||
        row[3] > 1,
    )
  ) {
    throw new TypeError('Expected safe audio URL, captions, and strictly increasing timed mouth cues.');
  }
}

export const INTERACTIVE_TARGETS = [
  { key: '1', label: 'Meet Wahid', toast: 'Speaking intro — drag to orbit or press Esc to stop.' },
  { key: '2', label: 'Code tile', toast: 'Build verified — code tile flipped to checkmark.' },
  { key: '3', label: 'Database', toast: 'PostgreSQL 3NF layers expanded & pulsed.' },
  { key: '4', label: 'Coffee', toast: 'Brewing — +1 focus.' },
  { key: '5', label: 'Laptop', toast: 'Deploying — typing 6 lines of code.' },
] as const;
