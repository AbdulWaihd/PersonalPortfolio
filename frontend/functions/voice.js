import { aura, inworld } from '../server/speech.js';
import { publishedCustomization } from '../server/customization.js';
import { allowVoiceRetry, resolveText } from '../server/inworld.js';
import { allowed } from '../server/limits.js';

export async function onRequest({ request, env }) {
  const fail = status => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });
  if (request.method !== 'GET') return fail(405);
  if (request.headers.get('Sec-Fetch-Site') === 'cross-site') return fail(403);
  if (!env.INWORLD_API_KEY && !env.AI) return fail(503);
  const params = new URL(request.url).searchParams;
  const id = params.get('id');
  const retry = params.get('retry') === 'aura';
  if (!allowed('voice:' + request.headers.get('CF-Connecting-IP'))) return fail(429);
  try {
    const customization = await publishedCustomization(request, env);
    const voice = customization.voice ?? {};
    if (voice.enabled === false) return fail(403);
    const useAura = voice.primary === 'aura' || voice.auraFallback !== false;
    const text = id === 'greeting'
      ? voice.greeting ?? 'Hi, I’m Sheikh Abdul Wahid. How can I assist you?'
      : await resolveText(request, id, retry);
    if (!text || text.length > 800) return fail(404);
    let audio;
    let provider = 'aura';
    if (env.INWORLD_API_KEY && voice.primary !== 'aura' && !retry) {
      try {
        audio = await inworld(text, env.INWORLD_API_KEY, voice);
        provider = 'inworld';
        if (env.AI && useAura && id !== 'greeting') await allowVoiceRetry(request, id, text);
      } catch {
        // Try Aura before sending any audio to the browser.
      }
    }
    if (!audio && env.AI && useAura) {
      audio = await aura(text, env.AI, voice);
    }
    if (!audio) return fail(502);
    return new Response(audio, {
      headers: { 'Content-Type': 'audio/mpeg', 'Accept-Ranges': 'none',
        'Cache-Control': provider === 'inworld' && id.length === 12 ? 'private, max-age=15' : 'no-store',
        'X-Voice-Provider': provider,
        'Cross-Origin-Resource-Policy': 'same-origin' },
    });
  } catch {
    return fail(502);
  }
}
