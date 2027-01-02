// @vitest-environment node
import { expect, it, vi } from 'vitest';
import { onRequest } from '../functions/voice.js';
import { issueVoiceTicket } from '../server/inworld.js';
import clips from '../src/lib/voiceClips.json';

const env = { INWORLD_API_KEY: 'test-only' };
const req = id => new Request('https://example.org/voice?id=' + id);
const id = Object.values(clips)[0];

it('streams decoded MP3 chunks across split NDJSON lines and a final line without newline', async () => {
  const body = new ReadableStream({
    start(controller) {
      for (const part of ['{"result":{"audioCont','ent":"SUQz"}}\r\n', '{"result":{"audioContent":"AQI="}}'])
        controller.enqueue(new TextEncoder().encode(part));
      controller.close();
    },
  });
  vi.mocked(fetch).mockResolvedValueOnce(new Response(body));
  const run = vi.fn();
  const res = await onRequest({ request: req(id), env: { ...env, AI: { run } } });
  expect(res.headers.get('X-Voice-Provider')).toBe('inworld');
  expect(run).not.toHaveBeenCalled();
  expect(res.headers.get('Content-Type')).toBe('audio/mpeg');
  expect([...new Uint8Array(await res.arrayBuffer())]).toEqual([73,68,51,1,2]);
  const [url, opts] = fetch.mock.calls[0];
  expect(url).toBe('https://api.inworld.ai/tts/v1/voice:stream');
  expect(opts.headers.Authorization).toBe('Basic test-only');
  expect(JSON.parse(opts.body)).toEqual({
    text: Object.keys(clips)[0], model_id: 'inworld-tts-2', voice_id: 'posh-daisy-8110__wahid',
    delivery_mode: 'BALANCED', audio_config: { audio_encoding: 'MP3', speaking_rate: 1 },
  });
});

it.each([
  ['exhausted credit', () => new Response(null, { status: 402 })],
  ['rate limit', () => new Response(null, { status: 429 })],
  ['error message', () => new Response('{"error":{"code":8}}\n')],
  ['empty audio', () => new Response('{"result":{"audioContent":""}}\n')],
  ['invalid audio', () => new Response('{"result":{"audioContent":"YWJj"}}\n')],
  ['interrupted request', () => new Error('Network failure')],
])('uses Aura 2 for %s', async (_issue, primary) => {
  const response = primary();
  if (response instanceof Error) vi.mocked(fetch).mockRejectedValueOnce(response);
  else vi.mocked(fetch).mockResolvedValueOnce(response);
  const mp3 = Uint8Array.from([73, 68, 51, 1, 2]);
  const run = vi.fn().mockResolvedValue(new Response(mp3).body);
  const request = new Request(req(id), { headers: { 'CF-Connecting-IP': '192.0.2.2' } });
  const result = await onRequest({ request, env: { ...env, AI: { run } } });
  expect(result.status).toBe(200);
  expect(result.headers.get('X-Voice-Provider')).toBe('aura');
  expect(result.headers.get('Cache-Control')).toBe('no-store');
  expect(new Uint8Array(await result.arrayBuffer())).toEqual(mp3);
  expect(run).toHaveBeenCalledWith('@cf/deepgram/aura-2-en', {
    text: Object.keys(clips)[0], speaker: 'orion', encoding: 'mp3',
  });
});

it('rejects arbitrary speech and handles missing configuration without calling Inworld', async () => {
  expect((await onRequest({ request: req(id), env: {} })).status).toBe(503);
  expect((await onRequest({ request: req('arbitrary'), env })).status).toBe(404);
  expect(fetch).not.toHaveBeenCalled();
});

it('uses the published greeting and preferred speaker for speech', async () => {
  const customization = { voice: { primary: 'aura', auraSpeaker: 'atlas', greeting: 'Welcome to my site.' } };
  vi.mocked(fetch).mockResolvedValueOnce(Response.json(customization));
  const run = vi.fn().mockResolvedValue(new Response(Uint8Array.of(73, 68, 51)).body);
  const response = await onRequest({ request: req('greeting'), env: {
    ...env, API_ORIGIN: 'https://customization-test.onrender.com', AI: { run },
  } });
  expect(response.headers.get('X-Voice-Provider')).toBe('aura');
  expect(fetch).toHaveBeenCalledOnce();
  expect(run).toHaveBeenCalledWith('@cf/deepgram/aura-2-en', {
    text: 'Welcome to my site.', speaker: 'atlas', encoding: 'mp3',
  });
});

it('accepts a single use AI ticket and hides provider errors', async () => {
  const cache = new Map();
  vi.stubGlobal('caches', { default: {
    put: (k,v) => cache.set(k,v), match: k => cache.get(k), delete: k => cache.delete(k),
  } });
  const ticket = await issueVoiceTicket(req(id), 'A generated reply.');
  vi.mocked(fetch).mockResolvedValueOnce(new Response('private provider error', { status: 401 }));
  const result = await onRequest({ request: req(ticket), env });
  expect(result.status).toBe(502);
  expect(await result.text()).toBe('');
  expect((await onRequest({ request: req(ticket), env })).status).toBe(404);
  expect(fetch).toHaveBeenCalledOnce();
});

it('can retry the same AI reply through Aura after an interrupted Inworld stream', async () => {
  const cache = new Map();
  vi.stubGlobal('caches', { default: {
    put: (key, value) => cache.set(key, value),
    match: key => cache.get(key),
    delete: key => cache.delete(key),
  } });
  const text = 'A generated reply.';
  const ticket = await issueVoiceTicket(req(id), text);
  let stream;
  vi.mocked(fetch).mockResolvedValueOnce(new Response(new ReadableStream({
    start(controller) {
      stream = controller;
      controller.enqueue(new TextEncoder().encode('{"result":{"audioContent":"SUQz"}}\n'));
    },
  })));
  const run = vi.fn().mockResolvedValue(new Response(Uint8Array.of(73, 68, 51)).body);
  const bindings = { ...env, AI: { run } };
  const primary = await onRequest({ request: req(ticket), env: bindings });
  expect(primary.headers.get('X-Voice-Provider')).toBe('inworld');
  stream.error(new Error('Stream interrupted'));
  await expect(primary.arrayBuffer()).rejects.toThrow('Stream interrupted');

  const retry = req(ticket + '&retry=aura');
  const fallback = await onRequest({ request: retry, env: bindings });
  expect(fallback.headers.get('X-Voice-Provider')).toBe('aura');
  expect(run).toHaveBeenCalledWith('@cf/deepgram/aura-2-en', expect.objectContaining({ text }));
  expect((await onRequest({ request: retry, env: bindings })).status).toBe(404);
});
