import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { AskWahid } from '../src/components/AskWahid';
import { answer, greeting } from '../src/lib/portfolioAnswers';
import { FALLBACK_PROFILE, FALLBACK_PROJECTS, FALLBACK_SETTINGS, FALLBACK_TECHNOLOGIES } from '../src/lib/fallbackData';

const data = {
  allProjects: FALLBACK_PROJECTS, settings: FALLBACK_SETTINGS,
  profile: FALLBACK_PROFILE, technologies: FALLBACK_TECHNOLOGIES,
};

it('uses portfolio facts, tracks follow-ups and suppresses unfinished details', () => {
  expect(answer('How did you build this website?', data).text).toContain('Three.js');
  const best = answer('Which is your best project?', data);
  expect(best.text).toContain(FALLBACK_PROJECTS[0].title);
  expect(answer('What stack did you use for it?', data, best.slug).text).toContain('Python');
  expect(answer('Tell me about your internship', data).text).not.toContain('TODO');
  expect(answer('What are the tradeoffs?', data, best.slug).text).toContain('don’t have');
  expect(answer('Which project verifies factual claims?', data).slug).toBe(best.slug);
  expect(answer('What is the weather?', data).text).toContain('don’t have');
});

it('supports typing and a local answer when voice and inference are unavailable', async () => {
  vi.stubGlobal('Audio', undefined);
  const user = userEvent.setup();
  render(<AskWahid data={data} />);
  await user.click(screen.getByRole('button', { name: 'Ask Wahid' }));
  expect(screen.getByText(greeting)).toBeVisible();
  await user.type(screen.getByLabelText('Question'), 'Tell me about Hyperlocal{Enter}');
  expect(screen.getByRole('log')).toHaveTextContent('booking local services');
  expect(fetch).toHaveBeenCalledWith('/ask', expect.objectContaining({ method: 'POST' }));
});

it('listens after the greeting and each spoken reply until paused', async () => {
  vi.stubGlobal('Audio', undefined);
  const user = userEvent.setup();
  const speak = vi.fn();
  const start = vi.fn();
  const abort = vi.fn();
  const sessions: { onresult?: (event: unknown) => void; onend?: () => void }[] = [];
  vi.stubGlobal('speechSynthesis', { speak, cancel: vi.fn() });
  vi.stubGlobal('SpeechSynthesisUtterance', class { constructor(public text: string) {} });
  vi.stubGlobal('webkitSpeechRecognition', class {
    start() { start(); this.onstart?.(); }
    abort = abort;
    onstart?: () => void;
    onresult?: (event: unknown) => void;
    onend?: () => void;
    constructor() { sessions.push(this); }
  });
  render(<AskWahid data={data} />);
  act(() => { window.dispatchEvent(new Event('wahid:ask')); });
  expect(speak).toHaveBeenCalledWith(expect.objectContaining({ text: greeting }));
  expect(start).not.toHaveBeenCalled();

  act(() => { speak.mock.calls[0][0].onend(); });
  expect(start).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('status')).toHaveTextContent('Listening');
  await act(async () => {
    sessions[0].onresult?.({ results: [[{ transcript: 'Tell me about Hyperlocal' }]] });
    sessions[0].onend?.();
  });
  expect(speak.mock.calls[1][0].text).toContain('booking local services');
  expect(start).toHaveBeenCalledTimes(1);

  act(() => { speak.mock.calls[1][0].onend(); });
  expect(start).toHaveBeenCalledTimes(2);
  await act(async () => {
    sessions[1].onresult?.({ results: [[{ transcript: 'What stack did you use for it?' }]] });
    sessions[1].onend?.();
  });
  expect(speak.mock.calls[2][0].text).toContain('React Native');
  await user.click(screen.getByLabelText('Pause voice conversation'));
  act(() => { speak.mock.calls[2][0].onend(); });
  expect(start).toHaveBeenCalledTimes(2);
});

it('keeps the conversation inline and stops after eight seconds of silence', () => {
  vi.useFakeTimers();
  vi.stubGlobal('Audio', undefined);
  vi.stubGlobal('speechSynthesis', undefined);
  const abort = vi.fn();
  let speechStarted: (() => void) | undefined;
  vi.stubGlobal('webkitSpeechRecognition', class {
    onstart?: () => void;
    onspeechstart?: () => void;
    start() {
      this.onstart?.();
      speechStarted = this.onspeechstart;
    }
    abort = abort;
  });
  render(<AskWahid data={data} />);
  fireEvent.click(screen.getByRole('button', { name: 'Ask Wahid' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'Ask Wahid' })).toBeVisible();
  expect(screen.getByRole('status')).toHaveTextContent('8 seconds');
  act(() => { vi.advanceTimersByTime(7999); });
  expect(abort).not.toHaveBeenCalled();
  act(() => { vi.advanceTimersByTime(1); });
  expect(abort).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('status')).toHaveTextContent('No question heard');

  fireEvent.click(screen.getByRole('button', { name: 'Ask by voice' }));
  act(() => {
    vi.advanceTimersByTime(7000);
    speechStarted?.();
    vi.advanceTimersByTime(2000);
  });
  expect(abort).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('status')).toHaveTextContent('Listening');
});

it('uses Cloudflare by default and falls back when unavailable', async () => {
  vi.stubGlobal('Audio', undefined);
  const user = userEvent.setup();
  render(<AskWahid data={data} />);
  await user.click(screen.getByRole('button', { name: 'Ask Wahid' }));
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  expect(screen.queryByText(/Use Cloudflare AI/)).not.toBeInTheDocument();
  vi.mocked(fetch).mockResolvedValueOnce(Response.json({ text: 'A model response.' }));
  await user.type(screen.getByLabelText('Question'), 'How did you build it?{Enter}');
  expect(await screen.findByText('A model response.')).toBeVisible();
  await user.type(screen.getByLabelText('Question'), 'Your education?{Enter}');
  expect(await screen.findByText(/AI unavailable/)).toBeVisible();
  expect(screen.getByRole('log')).toHaveTextContent('B.Tech');
});
