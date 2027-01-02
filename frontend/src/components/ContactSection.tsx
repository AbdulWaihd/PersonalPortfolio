import { useCustomization } from '../lib/CustomizationContext';
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  Send,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { ApiError, submitContactInquiry } from '../lib/api';

interface ContactSectionProps {
  contactFormEnabled: boolean;
  openToWork: boolean;
  onFormDisabledByServer: () => void;
  onOpenResumeFromContact: () => void;
}

interface FieldErrors {
  name?: string;
  email?: string;
  message?: string;
}

interface SubmittedReceipt {
  id: string;
  status: string;
  createdAt: string;
}

function validateClient(nameRaw: string, emailRaw: string, messageRaw: string): FieldErrors {
  const errors: FieldErrors = {};
  const name = nameRaw.trim();
  if (name.length < 2 || name.length > 120) {
    errors.name = 'Name must be between 2 and 120 characters.';
  } else if (/\p{Cc}/u.test(name)) {
    errors.name = 'Name cannot contain control characters or line breaks.';
  }

  const email = emailRaw.trim();
  if (
    email.length < 5 ||
    email.length > 254 ||
    /\s/.test(email) ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    email.includes('..') ||
    email.endsWith('.')
  ) {
    errors.email = 'A valid email address is required.';
  }

  const message = messageRaw.trim();
  if (message.length < 10 || message.length > 4000) {
    errors.message = 'Message must be between 10 and 4000 characters.';
  }

  return errors;
}

export function ContactSection({
  contactFormEnabled,
  openToWork,
  onFormDisabledByServer,
  onOpenResumeFromContact,
}: ContactSectionProps) {
  const { copy, settings } = useCustomization();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [bannerError, setBannerError] = useState<{ message: string; traceId?: string } | null>(null);
  const [retryRemaining, setRetryRemaining] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<SubmittedReceipt | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (retryRemaining <= 0) return;
    const id = window.setInterval(() => {
      setRetryRemaining((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [retryRemaining]);

  const formatCountdown = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return mins > 0 ? `${mins}m ${String(secs).padStart(2, '0')}s` : `${secs}s`;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!contactFormEnabled || submitting || retryRemaining > 0) return;

    setBannerError(null);
    const clientErrors = validateClient(name, email, message);
    setFieldErrors(clientErrors);
    if (Object.keys(clientErrors).length > 0) {
      document.getElementById('contact-' + Object.keys(clientErrors)[0])?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const created = await submitContactInquiry({
        name: name.trim(),
        email: email.trim(),
        message: message.trim(),
      });
      setReceipt(created);
      setName('');
      setEmail('');
      setMessage('');
      setFieldErrors({});
    } catch (error: unknown) {
      if (error instanceof ApiError) {
        if (error.status === 400 && error.problem.errors) {
          setFieldErrors({
            name: error.problem.errors.name?.[0],
            email: error.problem.errors.email?.[0],
            message: error.problem.errors.message?.[0],
          });
          setBannerError({
            message: error.problem.detail || 'Please fix the highlighted fields.',
            traceId: error.problem.traceId,
          });
        } else if (error.status === 403) {
          onFormDisabledByServer();
          setBannerError({
            message: error.problem.detail || 'The contact form is currently disabled.',
            traceId: error.problem.traceId,
          });
        } else if (error.status === 429) {
          const waitSeconds = error.retryAfterSeconds ?? 600;
          setRetryRemaining(waitSeconds);
          setBannerError({
            message:
              error.problem.detail ||
              `Rate limit reached. Please wait ${formatCountdown(waitSeconds)} before sending again.`,
            traceId: error.problem.traceId,
          });
        } else if (error.status === 503) {
          setBannerError({
            message:
              'Site settings or database storage is temporarily unavailable. Your draft is safe below.',
            traceId: error.problem.traceId,
          });
        } else {
          setBannerError({
            message: error.message || 'Unable to submit right now. Please try again later.',
            traceId: error.problem.traceId,
          });
        }
      } else {
        setBannerError({
          message:
            'Could not reach the backend API. Your message draft is preserved so you can retry or copy it.',
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyDraft = async () => {
    const draft = message.trim() || `Hi Wahid, I saw your portfolio and would like to discuss `;
    try {
      await navigator.clipboard.writeText(draft);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const isDisabled = !contactFormEnabled || submitting || retryRemaining > 0;

  return (
    <section
      tabIndex={-1}
      id="contact"
      className="min-h-[92svh] scroll-mt-20 py-20 lg:flex lg:items-center lg:py-28"
    >
      <div className="w-full lg:w-[49.5%]">
        <div className="eyebrow-pill">
          <span
            className={`h-2 w-2 rounded-full ${openToWork ? 'bg-[var(--mint)]' : 'bg-[#9a99a3]'}`}
            aria-hidden="true"
          />
          <span>
            {copy('contactCapsule')} {openToWork ? '· Open to Work' : ''}
          </span>
        </div>

        <h2 className="mt-5 text-[clamp(2.35rem,4vw,3.85rem)] font-bold leading-[1.03] text-[var(--ink)]">
          {settings.copy?.contactTitle ?? <>Let’s build
          <br />
          something <em className="font-semibold text-[var(--purple)] italic">together.</em></>}
        </h2>

        <p className="mt-4 max-w-[50ch] text-[15.5px] leading-[1.68] text-[var(--muted)]">
          {settings.copy?.contactBody ?? <>Based in Jammu &amp; Kashmir, India. Interested in full-stack, frontend, and applied AI
          engineering roles. Messages go directly to <code className="font-mono text-[13px]">POST /api/v1/contact</code>.</>}
        </p>

        <div className="studio-card mt-6 p-6 sm:p-7">
          {!contactFormEnabled ? (
            <div className="flex flex-col items-start gap-3 py-4">
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 font-mono text-xs text-amber-900">
                <Ban className="h-3.5 w-3.5" />
                Contact form disabled by site owner
              </div>
              <p className="text-sm leading-relaxed text-[var(--muted)]">
                Public submissions are currently paused via the server-side{' '}
                <code className="font-mono">contact_form_enabled</code> flag. You can still view or
                print the resume below.
              </p>
              <button type="button" onClick={onOpenResumeFromContact} className="btn-pill mt-1">
                <FileText className="h-4 w-4" />
                View Resume
              </button>
            </div>
          ) : receipt ? (
            <div className="space-y-4 py-3" role="status" aria-live="polite">
              <div className="flex items-center gap-2.5 text-[var(--mint-ink)]">
                <CheckCircle2 className="h-6 w-6" />
                <h3 className="text-xl font-semibold text-[var(--ink)]">Inquiry received</h3>
              </div>
              <p className="text-sm leading-relaxed text-[var(--muted)]">
                Saved directly to PostgreSQL with status{' '}
                <span className="rounded bg-[#e9f7f6] px-1.5 py-0.5 font-mono text-xs text-[var(--mint-ink)]">
                  {receipt.status}
                </span>
                . Thank you for reaching out!
              </p>
              <div className="rounded-xl border border-[var(--edge)] bg-[#f9f9fc] p-3.5 font-mono text-[11px] text-[#52525b]">
                <div>Reference ID: {receipt.id}</div>
                <div className="mt-1">
                  Received: {new Date(receipt.createdAt).toLocaleString()}
                </div>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => setReceipt(null)}
                  className="btn-pill btn-solid"
                >
                  Send another message
                </button>
                <button type="button" onClick={onOpenResumeFromContact} className="btn-pill">
                  <FileText className="h-4 w-4" />
                  View Resume
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {bannerError && (
                <div
                  role="alert"
                  className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-sm ${
                    retryRemaining > 0
                      ? 'border-amber-200 bg-amber-50 text-amber-950'
                      : 'border-rose-200 bg-rose-50 text-rose-900'
                  }`}
                >
                  {retryRemaining > 0 ? (
                    <Clock className="mt-0.5 h-4 w-4 shrink-0" />
                  ) : (
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p>{bannerError.message}</p>
                    {retryRemaining > 0 && (
                      <p className="mt-1 font-mono text-xs">
                        Retry available in {formatCountdown(retryRemaining)}
                      </p>
                    )}
                    {bannerError.traceId && (
                      <p className="mt-1 break-all font-mono text-[10.5px] opacity-75">
                        traceId: {bannerError.traceId}
                      </p>
                    )}
                  </div>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="contact-name"
                    className="mb-1.5 block font-mono text-[11.5px] font-medium text-[#3f3e46]"
                  >
                    Name
                  </label>
                  <input
                    id="contact-name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (fieldErrors.name) setFieldErrors((f) => ({ ...f, name: undefined }));
                    }}
                    placeholder="Your name"
                    disabled={submitting}
                    aria-invalid={Boolean(fieldErrors.name)}
                    aria-describedby={fieldErrors.name ? 'contact-name-err' : undefined}
                    className={`w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder:text-[#666573] ${
                      fieldErrors.name ? 'border-rose-400' : 'border-[var(--edge-strong)]'
                    }`}
                  />
                  {fieldErrors.name && (
                    <p id="contact-name-err" className="mt-1 text-xs text-rose-700">
                      {fieldErrors.name}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="contact-email"
                    className="mb-1.5 block font-mono text-[11.5px] font-medium text-[#3f3e46]"
                  >
                    Email
                  </label>
                  <input
                    id="contact-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldErrors.email) setFieldErrors((f) => ({ ...f, email: undefined }));
                    }}
                    placeholder="you@company.com"
                    disabled={submitting}
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={fieldErrors.email ? 'contact-email-err' : undefined}
                    className={`w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder:text-[#666573] ${
                      fieldErrors.email ? 'border-rose-400' : 'border-[var(--edge-strong)]'
                    }`}
                  />
                  {fieldErrors.email && (
                    <p id="contact-email-err" className="mt-1 text-xs text-rose-700">
                      {fieldErrors.email}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="contact-message"
                    className="font-mono text-[11.5px] font-medium text-[#3f3e46]"
                  >
                    Message
                  </label>
                  <span className="font-mono text-[10.5px] text-[var(--muted)]">
                    {message.trim().length} / 4000
                  </span>
                </div>
                <textarea
                  id="contact-message"
                  name="message"
                  rows={5}
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    if (fieldErrors.message) setFieldErrors((f) => ({ ...f, message: undefined }));
                  }}
                  placeholder="Share role details, project context, or engineering questions..."
                  disabled={submitting}
                  aria-invalid={Boolean(fieldErrors.message)}
                  aria-describedby={fieldErrors.message ? 'contact-message-err' : undefined}
                  className={`w-full resize-y rounded-lg border bg-white px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder:text-[#666573] ${
                    fieldErrors.message ? 'border-rose-400' : 'border-[var(--edge-strong)]'
                  }`}
                />
                {fieldErrors.message && (
                  <p id="contact-message-err" className="mt-1 text-xs text-rose-700">
                    {fieldErrors.message}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <button type="submit" disabled={isDisabled} className="btn-pill btn-solid px-5">
                    <Send className="h-4 w-4" />
                    {submitting
                      ? 'Sending...'
                      : retryRemaining > 0
                        ? `Wait ${formatCountdown(retryRemaining)}`
                        : 'Send Message'}
                  </button>
                  <button type="button" onClick={() => void handleCopyDraft()} className="btn-pill">
                    <Copy className="h-3.5 w-3.5" />
                    {copied ? 'Copied' : 'Copy draft'}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onOpenResumeFromContact}
                  className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-xs text-[var(--muted)] hover:text-[var(--purple)]"
                >
                  <FileText className="h-3.5 w-3.5" />
                  View Resume
                </button>
              </div>
              <p className="font-mono text-[10.5px] text-[var(--muted)]">
                Protected by server-side validation and sliding-window rate limiting (5 inquiries /
                10 min per IP).
              </p>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
