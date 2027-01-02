import { expect, it, vi } from 'vitest';
import { cancelAudio, speak } from '../src/lib/voicePlayback';
import { greeting } from '../src/lib/portfolioAnswers';

function setup() {
  const play = vi.fn().mockResolvedValue(undefined);
  const pause = vi.fn();
  const synthesis = vi.fn();
  const urls: string[] = [];
  vi.stubGlobal('Audio', class {
    constructor(src: string) { urls.push(src); }
    play = play;
    pause = pause;
  });
  vi.stubGlobal('speechSynthesis', { speak: synthesis, cancel: vi.fn(), getVoices: () => [
    { name: 'Default', lang: 'en-IN' },
    { name: 'Natural', lang: 'en-US' },
  ] });
  vi.stubGlobal('SpeechSynthesisUtterance', class { constructor(public text: string) {} });
  return { play, pause, synthesis, urls };
}

it('plays neural audio for the greeting and stops it on interruption', () => {
  const { play, pause, synthesis, urls } = setup();
  speak(greeting);
  expect(urls[0]).toMatch(/^\/voice\?id=[a-f0-9]+$/);
  expect(play).toHaveBeenCalledOnce();
  cancelAudio();
  expect(pause).toHaveBeenCalledOnce();
  expect(synthesis).not.toHaveBeenCalled();
});

it('prefers enhanced English voices for new site content', () => {
  const { synthesis, play } = setup();
  speak('New project published this week.');
  expect(play).not.toHaveBeenCalled();
  expect(synthesis.mock.calls[0][0].voice.name).toBe('Natural');
});

it('falls back on playback failure unless muted or superseded', async () => {
  const { play, synthesis } = setup();
  play.mockRejectedValue(new Error('offline'));
  speak(greeting);
  cancelAudio();
  await Promise.resolve();
  expect(synthesis).not.toHaveBeenCalled();
  speak(greeting);
  await Promise.resolve();
  await Promise.resolve();
  expect(synthesis).toHaveBeenCalledOnce();
});
