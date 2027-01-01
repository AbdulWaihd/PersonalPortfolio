import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import AdminApp from '../src/features/admin/AdminApp';
import { FALLBACK_SETTINGS } from '../src/lib/fallbackData';

const owner = { email: 'owner@example.invalid' };
const auth = '/api/v1/auth';
const settingsPath = '/api/v1/admin/settings';
const access = { mode: 'same-origin', cache: 'no-store' };

function response(body: unknown, status = 200) {
  vi.mocked(fetch).mockResolvedValueOnce(Response.json(body, { status }));
}

function guardedWrite(method: 'POST' | 'PATCH', token: string) {
  return expect.objectContaining({
    ...access, method, headers: expect.objectContaining({ 'X-CSRF-TOKEN': token }),
  });
}

async function enterLogin() {
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText('Email'), owner.email);
  await user.type(screen.getByLabelText('Password'), crypto.randomUUID());
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
  return user;
}

it('waits for session verification and keeps settings private for visitors', async () => {
  response({}, 401);
  render(<AdminApp />);
  expect(screen.getByRole('status')).toHaveTextContent('Checking session');
  expect(await screen.findByRole('heading', { name: 'Owner sign-in' })).toBeVisible();
  expect(screen.queryByText('Site settings')).not.toBeInTheDocument();
  expect(fetch).toHaveBeenCalledExactlyOnceWith(auth + '/me', expect.objectContaining(access));
});

it('offers a retry on session failure and restores the owner panel on success', async () => {
  vi.mocked(fetch).mockRejectedValueOnce(new TypeError('offline'));
  response(owner);
  response(FALLBACK_SETTINGS);
  render(<AdminApp />);
  expect(await screen.findByRole('alert')).toHaveTextContent(/session check failed/);
  expect(screen.queryByLabelText('Password')).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByLabelText('Contact form')).toBeChecked();
  expect(screen.getByText(owner.email)).toBeVisible();
});

it('surfaces invalid credentials without fetching settings', async () => {
  response({}, 401);
  response({ token: 'anonymous' });
  response({ detail: 'The email or password is incorrect.' }, 401);
  render(<AdminApp />);
  await enterLogin();
  expect(await screen.findByRole('alert')).toHaveTextContent('The email or password is incorrect.');
  expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
  expect(fetch).not.toHaveBeenCalledWith(settingsPath, expect.anything());
});

it('uses fresh CSRF tokens for login and logout, removing settings after logout', async () => {
  response({}, 401);
  response({ token: 'anonymous' });
  response(owner);
  response(FALLBACK_SETTINGS);
  response({ token: 'authenticated' });
  vi.mocked(fetch).mockResolvedValueOnce(new Response(null, { status: 204 }));
  render(<AdminApp />);

  const user = await enterLogin();
  expect(await screen.findByLabelText('Contact form')).toBeChecked();
  expect(fetch).toHaveBeenNthCalledWith(2, auth + '/csrf', expect.objectContaining(access));
  expect(fetch).toHaveBeenNthCalledWith(3, auth + '/login', guardedWrite('POST', 'anonymous'));
  expect(fetch).toHaveBeenNthCalledWith(4, settingsPath, expect.objectContaining(access));
  await user.click(screen.getByRole('button', { name: 'Sign out' }));

  expect(await screen.findByText('Signed out.')).toBeVisible();
  expect(fetch).toHaveBeenNthCalledWith(5, auth + '/csrf', expect.objectContaining(access));
  expect(fetch).toHaveBeenNthCalledWith(6, auth + '/logout', guardedWrite('POST', 'authenticated'));
  expect(screen.queryByText('Site settings')).not.toBeInTheDocument();
});

it('patches only changed settings and replaces the draft with the normalized reply', async () => {
  const user = userEvent.setup();
  response(owner);
  response(FALLBACK_SETTINGS);
  response({ token: 'editing' });
  response({ ...FALLBACK_SETTINGS, contactFormEnabled: false, announcementText: 'Paused' });
  render(<AdminApp />);
  const save = await screen.findByRole('button', { name: 'Save settings' });
  expect(save).toBeDisabled();

  await user.click(screen.getByLabelText('Contact form'));
  await user.type(screen.getByLabelText('Announcement'), ' Paused ');
  await user.click(save);

  expect(await screen.findByText('Settings saved.')).toBeVisible();
  expect(fetch).toHaveBeenLastCalledWith(settingsPath, guardedWrite('PATCH', 'editing'));
  const body = vi.mocked(fetch).mock.calls.at(-1)?.[1]?.body;
  expect(JSON.parse(String(body))).toEqual({ contactFormEnabled: false, announcementText: ' Paused ' });
  expect(screen.getByLabelText('Announcement')).toHaveValue('Paused');
  expect(screen.getByLabelText('Contact form')).not.toBeChecked();
  expect(save).toBeDisabled();
});

it('keeps unsaved changes after a validation error and returns to login if the session expires', async () => {
  const user = userEvent.setup();
  response(owner);
  response(FALLBACK_SETTINGS);
  response({ token: 'editing' });
  response({ errors: { announcementText: ['Enter plain text.'] } }, 400);
  response({ token: 'expired' });
  response({}, 401);
  render(<AdminApp />);
  const announcement = await screen.findByLabelText('Announcement');
  await user.type(announcement, 'Draft');
  const save = screen.getByRole('button', { name: 'Save settings' });
  await user.click(save);
  expect(await screen.findByRole('alert')).toHaveTextContent('Enter plain text.');
  expect(announcement).toHaveValue('Draft');

  await user.click(save);

  expect(await screen.findByText('Your session ended. Sign in again.')).toBeVisible();
  expect(screen.queryByLabelText('Announcement')).not.toBeInTheDocument();
});
