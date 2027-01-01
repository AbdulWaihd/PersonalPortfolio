export type CaptionCue = readonly [timeSeconds: number, text: string];
export type MouthCue = readonly [timeSeconds: number, open: number, width: number, round: number];

export interface VoiceClip {
  src: string;
  duration: number;
  captions: readonly CaptionCue[];
  mouth: readonly MouthCue[];
}

export interface KineticVoiceApi {
  intro: () => void;
  stop: () => void;
  play: (clip: VoiceClip) => void;
}

declare global {
  interface Window {
    kineticVoice?: KineticVoiceApi;
  }
}

export const INTRO_AUDIO_URL = '/audio/intro.mp3';

// Lip keyframes follow the real media clock: [seconds, opening (0-1), width (0.3-1.6), roundness (0-1)].
export const GREETING_CLIP: VoiceClip = {
  src: INTRO_AUDIO_URL,
  duration: 6.1,
  captions: [
    [0, 'Hi! I’m Sheikh Abdul Wahid.'],
    [2.47, 'A software engineer from Kashmir.'],
    [4.26, 'Welcome to my portfolio!'],
  ],
  mouth: [
    [0, 0, 1, 0],
    [0.33, 0, 1, 0],
    [0.425, 1, 1.04, 0.05],
    [0.52, 0.48, 1.27, 0],
    [0.62, 0.01, 1.03, 0],
    [1.06, 0, 0.93, 0],
    [1.15, 0.89, 1.1, 0],
    [1.23, 0, 1, 0],
    [1.3, 0.27, 0.68, 0.69],
    [1.39, 0.68, 1.23, 0],
    [1.47, 0.16, 0.87, 0.18],
    [1.57, 0.78, 1, 0.09],
    [1.64, 0, 0.84, 0],
    [1.72, 0.65, 0.72, 0.72],
    [1.8, 0.23, 0.59, 1],
    [1.91, 0.94, 1, 0.12],
    [2.01, 0.32, 0.99, 0],
    [2.12, 0.43, 1.24, 0],
    [2.23, 0.09, 1, 0],
    [2.29, 0, 1, 0],
    [2.58, 0, 1, 0],
    [2.66, 0.47, 0.98, 0],
    [2.72, 0.15, 1.16, 0],
    [2.83, 0.89, 0.92, 0.5],
    [2.93, 0.06, 0.93, 0.07],
    [2.99, 0.3, 0.59, 1],
    [3.07, 0.65, 1.08, 0],
    [3.18, 0.46, 1.13, 0],
    [3.24, 0.13, 0.93, 0.18],
    [3.34, 0.44, 1.17, 0],
    [3.4, 0.12, 0.95, 0],
    [3.47, 0.34, 0.83, 0.35],
    [3.54, 0.01, 1, 0],
    [3.6, 0.74, 1, 0.09],
    [3.69, 0.16, 0.74, 0.48],
    [3.74, 0.01, 0.98, 0],
    [3.82, 0.39, 1.26, 0],
    [3.97, 0, 1, 0],
    [4.41, 0, 1, 0],
    [4.46, 0.36, 0.56, 1],
    [4.54, 0.87, 1.05, 0],
    [4.63, 0.26, 0.83, 0.18],
    [4.7, 0.52, 0.84, 0.37],
    [4.77, 0, 0.94, 0],
    [4.825, 0.31, 0.63, 0.95],
    [4.86, 0.02, 0.92, 0],
    [4.93, 0.82, 1.14, 0],
    [5.01, 0, 0.88, 0],
    [5.09, 0.61, 0.67, 0.78],
    [5.16, 0.04, 1, 0],
    [5.27, 0.7, 0.67, 0.81],
    [5.36, 0.36, 1.17, 0],
    [5.46, 0.6, 0.57, 1],
    [5.59, 0, 1.11, 0.03],
    [6.1, 0, 1, 0],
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
