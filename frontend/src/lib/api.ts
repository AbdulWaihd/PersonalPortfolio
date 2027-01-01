import type {
  ProblemDetails,
  ProjectDetailDto,
  ProjectSummaryDto,
  ProfileDto,
  PublicSettingsDto,
  TechnologyDto,
} from './types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');
const DEFAULT_TIMEOUT_MS = 8000;

export class ApiError extends Error {
  public readonly status: number;
  public readonly problem: ProblemDetails;
  public readonly retryAfterSeconds: number | null;

  constructor(status: number, problem: ProblemDetails, retryAfterSeconds: number | null = null) {
    super(problem.detail || problem.title || `Request failed with status ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.problem = problem;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

function buildUrl(path: string): string {
  return `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`;
}

function parseRetryAfter(headerValue: string | null, detail?: string): number | null {
  if (headerValue) {
    const asSeconds = Number.parseInt(headerValue, 10);
    if (Number.isFinite(asSeconds) && asSeconds > 0) return asSeconds;
    const asDate = Date.parse(headerValue);
    if (!Number.isNaN(asDate)) {
      const diff = Math.ceil((asDate - Date.now()) / 1000);
      return diff > 0 ? diff : 1;
    }
  }
  if (detail) {
    const match = detail.match(/(\d+)\s*second/i);
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    }
  }
  return null;
}

async function parseErrorResponse(response: Response): Promise<ApiError> {
  let problem: ProblemDetails = {
    status: response.status,
    title: response.statusText || 'Request failed',
  };

  try {
    const text = await response.text();
    if (text) {
      const parsed = JSON.parse(text) as ProblemDetails;
      if (parsed && typeof parsed === 'object') {
        problem = { ...problem, ...parsed };
      }
    }
  } catch {
    // Response body wasn't JSON (e.g., proxy HTML error page). Keep status metadata.
  }

  const retryAfter = parseRetryAfter(response.headers.get('Retry-After'), problem.detail);
  return new ApiError(response.status, problem, retryAfter);
}

interface FetchOptions {
  method?: 'GET' | 'POST' | 'PATCH';
  body?: unknown;
  signal?: AbortSignal;
  timeoutMs?: number;
  keepalive?: boolean;
  cache?: RequestCache;
  sameOrigin?: boolean;
  csrfToken?: string;
}

export async function apiRequest<T>(path: string, options: FetchOptions = {}): Promise<T> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);

  const forwardAbort = () => controller.abort();
  if (options.signal) {
    if (options.signal.aborted) controller.abort();
    else options.signal.addEventListener('abort', forwardAbort, { once: true });
  }

  try {
    const headers: Record<string, string> = {
      Accept: 'application/json, application/problem+json',
    };
    const init: RequestInit = {
      method: options.method ?? 'GET',
      headers,
      signal: controller.signal,
      keepalive: options.keepalive,
      cache: options.cache,
      mode: options.sameOrigin ? 'same-origin' : undefined,
    };

    if (options.csrfToken) headers['X-CSRF-TOKEN'] = options.csrfToken;

    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(options.body);
    }

    const response = await fetch(options.sameOrigin ? path : buildUrl(path), init);
    if (!response.ok) {
      throw await parseErrorResponse(response);
    }

    return response.status === 204 ? (undefined as T) : (await response.json()) as T;
  } finally {
    window.clearTimeout(timeoutId);
    options.signal?.removeEventListener('abort', forwardAbort);
  }
}

export function getPublicSettings(signal?: AbortSignal): Promise<PublicSettingsDto> {
  return apiRequest<PublicSettingsDto>('/api/v1/settings/public', { signal, cache: 'no-cache' });
}

export interface ProjectFilters {
  category?: string;
  tech?: string;
  featured?: boolean;
}

export function getProjects(
  filters: ProjectFilters = {},
  signal?: AbortSignal,
): Promise<ProjectSummaryDto[]> {
  const params = new URLSearchParams();
  if (filters.category && filters.category !== 'all') params.set('category', filters.category);
  if (filters.tech && filters.tech !== 'all') params.set('tech', filters.tech);
  if (filters.featured !== undefined) params.set('featured', String(filters.featured));
  const query = params.toString();
  return apiRequest<ProjectSummaryDto[]>(`/api/v1/projects${query ? `?${query}` : ''}`, { signal });
}

export function getProjectBySlug(slug: string, signal?: AbortSignal): Promise<ProjectDetailDto> {
  return apiRequest<ProjectDetailDto>(`/api/v1/projects/${encodeURIComponent(slug)}`, { signal });
}

export function getTechnologies(signal?: AbortSignal): Promise<TechnologyDto[]> {
  return apiRequest<TechnologyDto[]>('/api/v1/technologies', { signal });
}

export function getProfile(signal?: AbortSignal): Promise<ProfileDto> {
  return apiRequest<ProfileDto>('/api/v1/profile', { signal });
}

export function submitContactInquiry(payload: {
  name: string;
  email: string;
  message: string;
}) {
  return apiRequest<{ id: string; status: string; createdAt: string }>('/api/v1/contact', {
    method: 'POST',
    body: payload,
    timeoutMs: 12000,
  });
}

/**
 * Non-blocking resume download tracker (ADR-004).
 * Uses keepalive JSON POST so Content-Type is always application/json (avoiding 415)
 * and never throws or blocks the visitor's print/download action.
 */
export function trackResumeDownload(source: string, resumeVersion = 'v1-web-print'): void {
  try {
    void fetch(buildUrl('/api/v1/resume/download'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resumeVersion, source }),
      keepalive: true,
    }).catch(() => {
      // Intentionally swallow tracking errors so download/print stays instantaneous.
    });
  } catch {
    // Ignore unexpected browser fetch construction issues.
  }
}

export interface HealthProbeResult {
  reachable: boolean;
  ok: boolean;
  statusCode: number | null;
  latencyMs: number;
  report: {
    status: string;
    totalDurationMs: number;
    checks: Record<string, { status: string; description: string | null; durationMs: number }>;
  } | null;
}

export async function probeHealth(path: '/health/live' | '/health/ready'): Promise<HealthProbeResult> {
  const started = performance.now();
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(buildUrl(path), {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
    });
    const latencyMs = Math.round(performance.now() - started);
    let report = null;
    try {
      report = (await response.json()) as HealthProbeResult['report'];
    } catch {
      report = null;
    }
    return {
      reachable: true,
      ok: response.ok,
      statusCode: response.status,
      latencyMs,
      report,
    };
  } catch {
    return {
      reachable: false,
      ok: false,
      statusCode: null,
      latencyMs: Math.round(performance.now() - started),
      report: null,
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}
