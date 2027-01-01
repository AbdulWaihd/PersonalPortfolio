import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { WorkSection } from '../src/components/WorkSection';
import { FALLBACK_PROJECTS, FALLBACK_TECHNOLOGIES } from '../src/lib/fallbackData';

function showWork(source: 'live' | 'fallback' = 'live') {
  const open = vi.fn();
  const retry = vi.fn();
  render(<WorkSection allProjects={FALLBACK_PROJECTS} technologies={FALLBACK_TECHNOLOGIES}
    bootstrapSource={source} isBootstrapping={false} onRetryBootstrap={retry} onOpenProject={open} />);
  return { open, retry, user: userEvent.setup() };
}

it('renders the catalog and opens the selected case study by slug', async () => {
  const { open, user } = showWork();
  const cards = screen.getAllByRole('article');
  expect(cards).toHaveLength(5);
  const crop = cards.find(card => within(card).queryByText('Dr. Crop'))!;
  await user.click(within(crop).getByRole('button', { name: 'Read case study' }));
  expect(open).toHaveBeenCalledWith('dr-crop');
  expect(screen.queryByRole('button', { name: /Three.js/ })).not.toBeInTheDocument();
});

it('shows loading until the filtered response arrives, then renders the server results', async () => {
  const { user } = showWork();
  let reply!: (response: Response) => void;
  vi.mocked(fetch).mockReturnValueOnce(new Promise(resolve => { reply = resolve; }));

  await user.click(screen.getByRole('button', { name: 'Full-Stack' }));

  expect(screen.getByText('Syncing projects...')).toBeVisible();
  expect(screen.queryByRole('article')).not.toBeInTheDocument();
  expect(fetch).toHaveBeenCalledWith('/api/v1/projects?category=fullstack', expect.anything());
  reply(Response.json([{ ...FALLBACK_PROJECTS[1], title: 'Fresh server result' }]));
  expect(await screen.findByRole('heading', { name: 'Fresh server result' })).toBeVisible();
  expect(screen.getByText('1 project · PostgreSQL live')).toBeVisible();
});

it('combines filters, cancels the old request and resets from the empty state', async () => {
  const { user } = showWork();
  vi.mocked(fetch).mockImplementationOnce((_, init) => new Promise((_, reject) => {
    init?.signal?.addEventListener('abort', () => reject(new Error('superseded')));
  })).mockResolvedValueOnce(Response.json([FALLBACK_PROJECTS[3]])).mockResolvedValueOnce(Response.json([]));

  await user.click(screen.getByRole('button', { name: 'AI / ML' }));
  await user.click(screen.getByRole('button', { name: /archive/i }));
  expect(vi.mocked(fetch).mock.calls[0][1]?.signal?.aborted).toBe(true);
  await user.click(screen.getByRole('button', { name: /TypeScript/ }));

  expect(await screen.findByText('No matching projects')).toBeVisible();
  expect(fetch).toHaveBeenLastCalledWith('/api/v1/projects?category=ai&tech=typescript&featured=false', expect.anything());
  await user.click(screen.getAllByRole('button', { name: 'Reset filters' })[0]);
  expect(screen.getAllByRole('article')).toHaveLength(5);
});

it('falls back to matching cached cards after a failed filter request and offers retry', async () => {
  const { user, retry } = showWork();
  vi.mocked(fetch).mockRejectedValueOnce(new TypeError('offline'));
  await user.click(screen.getByRole('button', { name: /archive/i }));

  expect(await screen.findByText(/API unreachable while filtering/)).toBeVisible();
  expect(screen.getAllByRole('article')).toHaveLength(2);
  expect(screen.queryByText('AI Virtual Companion')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Retry API' }));
  expect(retry).toHaveBeenCalledOnce();
});

it('filters offline by category, technology and scope without calling the API', async () => {
  const { user } = showWork('fallback');
  await user.click(screen.getByRole('button', { name: 'AI / ML' }));
  await user.click(screen.getByRole('button', { name: /Python/ }));
  await user.click(screen.getByRole('button', { name: /featured/i }));
  expect(screen.getByText('2 projects · Static fallback')).toBeVisible();
  expect(screen.queryByText('Dr. Crop')).not.toBeInTheDocument();
  expect(fetch).not.toHaveBeenCalled();
});
