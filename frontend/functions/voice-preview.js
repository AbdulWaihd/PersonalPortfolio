import { settingsApiHeaders, settingsApiOrigin } from '../server/customization.js';
import { allowed } from '../server/limits.js';
import { aura, inworld } from '../server/speech.js';

export async function onRequest({ request, env }) {
  const fail = (status, detail) => Response.json({ detail }, {
    status, headers: { 'Cache-Control': 'no-store' },
  });
  if (request.method !== 'POST') return fail(405, 'Use POST to preview a voice.');
  if (request.headers.get('Origin') !== new URL(request.url).origin) return fail(403, 'Same-origin request required.');
  if (!request.headers.get('Cookie')) return fail(401, 'Sign in again to preview a voice.');
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) return fail(415, 'Send the voice settings as JSON.');
  const size = Number(request.headers.get('Content-Length'));
  if (!Number.isSafeInteger(size) || size <= 0 || size > 4096)
    return fail(413, 'The voice settings must be between 1 and 4096 bytes.');
  const origin = settingsApiOrigin(request, env);
  if (!origin) return fail(503, 'The owner API is unavailable.');

  try {
    const headers = settingsApiHeaders(request, env);
    for (const field of ['Cookie', 'Content-Type', 'X-CSRF-TOKEN']) {
      const value = request.headers.get(field);
      if (value) headers.set(field, value);
    }
    const validated = await fetch(origin + '/api/v1/admin/customization/voice-preview', {
      method: 'POST', headers, body: request.body, redirect: 'manual', signal: AbortSignal.timeout(12000),
    });
    if (!validated.ok) return new Response(validated.body, {
      status: validated.status,
      headers: { 'Content-Type': 'application/problem+json', 'Cache-Control': 'no-store' },
    });
    if (!allowed('preview:' + request.headers.get('CF-Connecting-IP'))) return fail(429, 'Too many previews. Try again in a minute.');

    const voice = await validated.json();
    const useAura = voice.primary === 'aura';
    if (useAura && !env.AI) return fail(503, 'The Cloudflare AI binding is unavailable.');
    if (!useAura && !env.INWORLD_API_KEY) return fail(503, 'Inworld is unavailable. Check the API secret.');
    const audio = useAura
      ? await aura(voice.greeting, env.AI, voice)
      : await inworld(voice.greeting, env.INWORLD_API_KEY, voice);
    return new Response(audio, { headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' } });
  } catch {
    return fail(502, 'The selected voice could not generate a preview. Check your provider settings and quota.');
  }
}
