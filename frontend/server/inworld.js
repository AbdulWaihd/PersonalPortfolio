import clips from '../src/lib/voiceClips.json';

const approved = new Map(Object.entries(clips).map(([text, id]) => [id, text]));
const ticketURL = (request, id, retry) =>
  new URL((retry ? '/_speech-retry/' : '/_speech/') + id, request.url).href;

async function saveTicket(request, id, text, retry = false) {
  await caches.default.put(ticketURL(request, id, retry), new Response(text, {
    headers: { 'Cache-Control': 'public, max-age=90' },
  }));
}

// Keep model replies out of URLs. Only the assistant can issue short-lived tickets.
export async function issueVoiceTicket(request, text) {
  if (Object.hasOwn(clips, text)) return clips[text];
  const id = crypto.randomUUID();
  try {
    await saveTicket(request, id, text);
    return id;
  } catch {
    return undefined;
  }
}

export async function allowVoiceRetry(request, id, text) {
  if (approved.has(id)) return;
  try {
    await saveTicket(request, id, text, true);
  } catch {
    // The primary stream can still play if the cache is unavailable.
  }
}

export async function resolveText(request, id, retry = false) {
  if (approved.has(id)) return approved.get(id);
  if (!/^[a-f0-9-]{36}$/.test(id)) return;
  const key = ticketURL(request, id, retry);
  const entry = await caches.default.match(key);
  if (entry && await caches.default.delete(key)) return entry.text();
}

export function decodeAudio(body) {
  let buffer = '';
  let received = false;
  function line(value, controller) {
    if (!value.trim()) return;
    const chunk = JSON.parse(value);
    if (chunk.error) throw new Error('Speech unavailable');
    const data = chunk.result?.audioContent;
    if (data === undefined || data === '') return;
    if (typeof data !== 'string') throw new Error('Invalid audio chunk');
    const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
    controller.enqueue(bytes);
    received = true;
  }
  return body.pipeThrough(new TextDecoderStream()).pipeThrough(new TransformStream({
    transform(chunk, controller) {
      const lines = (buffer + chunk).split('\n');
      buffer = lines.pop();
      if (buffer.length > 2097152) throw new Error('Invalid audio stream');
      for (const value of lines) line(value, controller);
    },
    flush(controller) {
      line(buffer, controller);
      if (!received) throw new Error('Empty audio stream');
    },
  }));
}
