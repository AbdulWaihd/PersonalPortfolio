import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { ContactSection } from '../src/components/ContactSection';

const draft = { name: 'Sample Visitor', email: 'visitor@example.invalid', message: 'Can we discuss a project?' };

function showForm(enabled = true) {
  const disabled = vi.fn();
  const resume = vi.fn();
  render(<ContactSection contactFormEnabled={enabled} openToWork
    onFormDisabledByServer={disabled} onOpenResumeFromContact={resume} />);
  return { disabled, resume };
}

function fillForm() {
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: '  ' + draft.name } });
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: draft.email } });
  fireEvent.change(screen.getByLabelText('Message'), { target: { value: draft.message + '  ' } });
}

const send = () => screen.getByRole('button', { name: 'Send Message' });

it('shows accessible errors for invalid fields before contacting the API', async () => {
  const user = userEvent.setup();
  showForm();
  await user.type(screen.getByLabelText('Name'), 'A');
  await user.type(screen.getByLabelText('Email'), 'bad@localhost');
  await user.type(screen.getByLabelText('Message'), 'Short');
  await user.click(send());

  expect(screen.getByLabelText('Name')).toHaveAccessibleDescription(/2 and 120/);
  expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(/valid email/);
  expect(screen.getByLabelText('Message')).toHaveAccessibleDescription(/10 and 4000/);
  expect(fetch).not.toHaveBeenCalled();
});

it('sends one trimmed inquiry, shows its reference, then opens a blank draft', async () => {
  const user = userEvent.setup();
  showForm();
  fillForm();
  vi.mocked(fetch).mockResolvedValueOnce(Response.json({
    id: 'reference-42', status: 'new', createdAt: '2026-01-01T12:00:00Z',
  }, { status: 201 }));

  await user.click(send());

  expect(await screen.findByRole('status')).toHaveTextContent('Reference ID: reference-42');
  expect(fetch).toHaveBeenCalledExactlyOnceWith('/api/v1/contact',
    expect.objectContaining({ method: 'POST', body: JSON.stringify(draft) }));
  await user.click(screen.getByRole('button', { name: 'Send another message' }));
  for (const input of screen.getAllByRole('textbox')) expect(input).toHaveValue('');
});

it('connects server validation to the field and displays the ProblemDetails trace', async () => {
  showForm();
  fillForm();
  vi.mocked(fetch).mockResolvedValueOnce(Response.json({
    detail: 'Please check your address.', errors: { email: ['Domain is invalid.'] }, traceId: 'trace-42',
  }, { status: 400 }));

  fireEvent.click(send());

  expect(await screen.findByRole('alert')).toHaveTextContent('trace-42');
  expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('Domain is invalid.');
  expect(screen.getByLabelText('Email')).toBeInvalid();
  expect(screen.getByLabelText('Email')).toHaveValue(draft.email);
});

it('keeps the resume available when contact is disabled', async () => {
  const { resume } = showForm(false);
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  expect(screen.getByText(/disabled by site owner/)).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'View Resume' }));
  expect(resume).toHaveBeenCalledOnce();
  expect(fetch).not.toHaveBeenCalled();
});

it('notifies the parent when the server disables an already open form', async () => {
  const { disabled } = showForm();
  fillForm();
  vi.mocked(fetch).mockResolvedValueOnce(Response.json({}, { status: 403 }));
  fireEvent.click(send());
  expect(await screen.findByRole('alert')).toHaveTextContent(/currently disabled/);
  expect(disabled).toHaveBeenCalledOnce();
});

it('counts down Retry-After and blocks resubmission until the wait expires', async () => {
  vi.useFakeTimers();
  showForm();
  fillForm();
  vi.mocked(fetch).mockResolvedValueOnce(Response.json({}, { status: 429, headers: { 'Retry-After': '62' } }));

  await act(async () => { fireEvent.click(send()); });

  expect(screen.getByRole('alert')).toHaveTextContent('Retry available in 1m 02s');
  const waiting = screen.getByRole('button', { name: 'Wait 1m 02s' });
  expect(waiting).toBeDisabled();
  fireEvent.click(waiting);
  expect(fetch).toHaveBeenCalledOnce();
  await act(() => vi.advanceTimersByTimeAsync(61_000));
  expect(waiting).toHaveTextContent('Wait 1s');
  await act(() => vi.advanceTimersByTimeAsync(1000));
  expect(send()).toBeEnabled();
});

it.each(['network', 'storage'])('preserves the editable draft after a %s failure', async (failure) => {
  showForm();
  fillForm();
  if (failure === 'network') vi.mocked(fetch).mockRejectedValueOnce(new TypeError('offline'));
  else vi.mocked(fetch).mockResolvedValueOnce(Response.json({}, { status: 503 }));

  fireEvent.click(send());

  expect(await screen.findByRole('alert')).toHaveTextContent(/draft is (safe|preserved)/);
  expect(screen.getByLabelText('Message')).toHaveValue(draft.message + '  ');
  expect(screen.getByLabelText('Email')).toHaveValue(draft.email);
  expect(send()).toBeEnabled();
});
