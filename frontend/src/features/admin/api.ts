import { apiRequest } from '../../lib/api';
import type { PublicSettingsDto } from '../../lib/types';

export interface OwnerSession {
  email: string;
}

const ownerRequest = { sameOrigin: true, cache: 'no-store' } as const;
const settingsPath = '/api/v1/admin/settings';

async function getCsrfToken(): Promise<string> {
  const { token } = await apiRequest<{ token: string }>('/api/v1/auth/csrf', ownerRequest);
  return token;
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
