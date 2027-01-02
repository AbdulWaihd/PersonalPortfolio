import clips from './voiceClips.json';

const recordings: Record<string, string> = clips;
let current: HTMLAudioElement | undefined;
let playback = 0;

export function cancelAudio() {
  playback++;
  const audio = current;
  current = undefined;
  if (audio) {
    audio.pause();
    audio.removeAttribute?.('src');
    audio.load?.();
  }
  window.speechSynthesis?.cancel();
}

function browserVoice(text: string, finished: () => void) {
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
    finished();
    return;
  }
  const speech = new SpeechSynthesisUtterance(text);
  const english = window.speechSynthesis.getVoices?.().filter(v => /^en[-_]/i.test(v.lang)) ?? [];
  const quality = (v: SpeechSynthesisVoice) =>
    (/natural|neural|premium|enhanced/i.test(v.name) ? 2 : 0) + (v.lang === 'en-IN' ? 1 : 0);
  const best = english.sort((a, b) => quality(b) - quality(a))[0];
  if (best) speech.voice = best;
  speech.lang = best?.lang ?? 'en-IN';
  speech.onend = finished;
  speech.onerror = finished;
  try {
    window.speechSynthesis.speak(speech);
  } catch {
    finished();
  }
}

export function voiceURL(id: string, retry = false) {
  return '/voice?id=' + encodeURIComponent(id) + (retry ? '&retry=aura' : '');
}

export function interruptedAudio(audio: HTMLAudioElement) {
  return audio.error?.code === 2 || audio.error?.code === 3;
}

export function speak(text: string, ticket?: string, onFinished?: () => void) {
  cancelAudio();
  const session = playback;
  function finished() {
    if (playback !== session) return;
    playback++;
    onFinished?.();
  }
  const id = Object.hasOwn(recordings, text) ? recordings[text] : undefined;
  const source = ticket || id;
  if (!source || !window.Audio) return browserVoice(text, finished);
  const retryUrl = voiceURL(source, true);
  function play(url: string, mode: 'primary' | 'retry' | 'local') {
    const audio = new Audio(url);
    current = audio;
    audio.onended = () => {
      if (current !== audio) return;
      current = undefined;
      finished();
    };
    const fallback = () => {
      if (current !== audio) return;
      current = undefined;
      if (mode === 'primary' && interruptedAudio(audio)) play(retryUrl, 'retry');
      else if (mode !== 'local' && id) play('/audio/answers/' + id + '.mp3', 'local');
      else browserVoice(text, finished);
    };
    audio.onerror = fallback;
    void audio.play().catch(fallback);
  }
  play(voiceURL(source), 'primary');
}

export function openVoiceConversation(animateGreeting = false) {
  window.dispatchEvent(new CustomEvent('wahid:ask', { detail: { animateGreeting } }));
}
