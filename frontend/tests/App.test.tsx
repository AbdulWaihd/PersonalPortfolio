import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import App from '../src/App';
import { FALLBACK_PROJECT_DETAILS, FALLBACK_PROFILE, FALLBACK_PROJECTS, FALLBACK_TECHNOLOGIES } from '../src/lib/fallbackData';

vi.mock('../src/scene/StageSlot', () => ({ StageSlot: () => null }));
vi.mock('../src/scene/AmbientDust', () => ({ AmbientDust: () => null }));

afterEach(() => window.history.replaceState({}, '', '/'));

function showPortfolio() {
  vi.stubGlobal('scrollTo', vi.fn());
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  const routes: Record<string, unknown> = {
    '/api/v1/settings/public': {
      maintenanceMode: true, openToWork: false, contactFormEnabled: false, announcementText: 'Back on Monday',
    },
    '/api/v1/projects': FALLBACK_PROJECTS,
    '/api/v1/technologies': FALLBACK_TECHNOLOGIES,
    '/api/v1/profile': FALLBACK_PROFILE,
    '/health/live': { status: 'Healthy', checks: {} },
    '/health/ready': { status: 'Healthy', checks: {} },
  };
  vi.mocked(fetch).mockImplementation(async url => {
    if (!(String(url) in routes)) throw new TypeError('offline');
    return Response.json(routes[String(url)]);
  });
  render(<App />);
  return userEvent.setup();
}

it('applies live public flags and dismisses the announcement independently of maintenance', async () => {
  const user = showPortfolio();
  expect(await screen.findByText('Back on Monday')).toBeVisible();
  expect(screen.getByText(/Contact form disabled by site owner/)).toBeVisible();
  expect(screen.queryByText(/Open to Work/i)).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Dismiss announcement' }));
  expect(screen.queryByText('Back on Monday')).not.toBeInTheDocument();
  expect(screen.getByText(/Maintenance mode is active/)).toBeVisible();
});

it('prints the resume even if download tracking fails while contact is disabled', async () => {
  const user = showPortfolio();
  vi.stubGlobal('print', vi.fn());
  await screen.findByText('Back on Monday');
  await user.click(screen.getByRole('button', { name: 'View Resume' }));
  await user.click(screen.getByRole('button', { name: 'Print or Save PDF' }));
  expect(window.print).toHaveBeenCalledOnce();
  expect(fetch).toHaveBeenCalledWith('/api/v1/resume/download',
    expect.objectContaining({ method: 'POST', keepalive: true }));
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('navigates via the keyboard palette and labels offline case studies', async () => {
  const user = showPortfolio();
  await screen.findByText('Back on Monday');
  await user.keyboard('{Control>}k{/Control}');
  const palette = screen.getByRole('dialog', { name: /Quick jump/ });
  await user.type(within(palette).getByRole('combobox'), 'Dr. Crop{Enter}');
  const article = await screen.findByRole('article');
  expect(location.pathname).toBe('/projects/dr-crop');
  expect(within(article).getByText('Static fallback')).toBeVisible();
  expect(within(article).getAllByText('Owner note pending').length).toBeGreaterThan(0);
  expect(within(article).queryByRole('link')).not.toBeInTheDocument();
});

it('uses live case studies and respects a 404 even for a project in the local catalog', async () => {
  const user = showPortfolio();
  await screen.findByText('Back on Monday');
  vi.mocked(fetch)
    .mockResolvedValueOnce(Response.json({ ...FALLBACK_PROJECT_DETAILS[0], title: 'Live case study' }))
    .mockResolvedValueOnce(Response.json({}, { status: 404 }));

  await user.click(screen.getAllByRole('button', { name: 'Read case study' })[0]);
  expect(await screen.findByRole('heading', { name: 'Live case study' })).toBeVisible();
  await user.click(screen.getByRole('button', { name: /Next/ }));

  expect(await screen.findByRole('heading', { name: 'Case study not found' })).toBeVisible();
  expect(screen.queryByRole('heading', { name: 'Live case study' })).not.toBeInTheDocument();
  expect(fetch).toHaveBeenLastCalledWith('/api/v1/projects/hyperlocal-service-booking', expect.anything());
});

it('moves keyboard selection in the palette and closes from the close button with Escape', async () => {
  const user = showPortfolio();
  await screen.findByText('Back on Monday');
  await user.keyboard('{Control>}k{/Control}');
  const search = screen.getByRole('combobox');
  expect(search).toHaveFocus();
  await user.keyboard('{ArrowDown}');
  expect(search).toHaveAttribute('aria-activedescendant', 'ch-work');
  await user.tab();
  expect(screen.getByRole('button', { name: 'Close command palette' })).toHaveFocus();
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
