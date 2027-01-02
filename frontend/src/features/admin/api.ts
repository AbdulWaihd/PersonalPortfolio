import type { CustomizationSnapshot, VoiceCustomization } from '../../lib/customization';
import { ApiError, apiRequest } from '../../lib/api';
import type { PublicSettingsDto } from '../../lib/types';

export interface OwnerSession {
  email: string;
}

const ownerRequest = { sameOrigin: true, cache: 'no-store' } as const;
const settingsPath = '/api/v1/admin/settings';

async function getCsrfToken(signal?: AbortSignal): Promise<string> {
  const { token } = await apiRequest<{ token: string }>('/api/v1/auth/csrf', { ...ownerRequest, signal });
  return token;
}

export async function previewVoice(voice: VoiceCustomization, signal: AbortSignal) {
  const csrfToken = await getCsrfToken(signal);
  const response = await fetch('/voice-preview', {
    cache: 'no-store',
    mode: 'same-origin',
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrfToken },
    body: JSON.stringify(voice),
    signal,
  });
  if (!response.ok) {
    const problem = await response.json().catch(() => ({}));
    throw new ApiError(response.status, problem ?? {});
  }
  if (!response.headers.get('Content-Type')?.startsWith('audio/mpeg')) {
    throw new Error('The preview returned an unexpected audio format.');
  }
  return response.blob();
}

export function getOwnerSession(signal: AbortSignal) {
  return apiRequest<OwnerSession>('/api/v1/auth/me', { ...ownerRequest, signal });
}

export async function signIn(email: string, password: string) {
  return apiRequest<OwnerSession>('/api/v1/auth/login', {
    ...ownerRequest,
    method: 'POST',
    body: { email, password },
    csrfToken: await getCsrfToken(),
  });
}

export async function signOut() {
  return apiRequest<void>('/api/v1/auth/logout', {
    ...ownerRequest,
    method: 'POST',
    csrfToken: await getCsrfToken(),
  });
}

export function getOwnerSettings(signal: AbortSignal) {
  return apiRequest<PublicSettingsDto>(settingsPath, { ...ownerRequest, signal });
}

export async function updateOwnerSettings(settings: Partial<PublicSettingsDto>) {
  return apiRequest<PublicSettingsDto>(settingsPath, {
    ...ownerRequest,
    method: 'PATCH',
    body: settings,
    csrfToken: await getCsrfToken(),
  });
}

export function getCustomization(signal: AbortSignal) {
  return apiRequest<CustomizationSnapshot>('/api/v1/admin/customization', { ...ownerRequest, signal });
}

export async function saveCustomization(settings: CustomizationSnapshot) {
  return apiRequest<CustomizationSnapshot>('/api/v1/admin/customization', {
    ...ownerRequest,
    method: 'PATCH',
    body: settings,
    csrfToken: await getCsrfToken(),
  });
}
