import { decodeAudio } from './inworld.js';

// Check the audio before committing to a provider, then forward the rest as it arrives.
async function openMp3(stream) {
  const reader = stream.getReader();
  const chunks = [];
  const prefix = new Uint8Array(3);
  let length = 0;
  try {
    while (length < prefix.length) {
      const { value, done } = await reader.read();
      if (done) throw new Error('Empty or incomplete audio stream');
      if (!value.length) continue;
      chunks.push(value);
      const bytes = value.subarray(0, prefix.length - length);
      prefix.set(bytes, length);
      length += bytes.length;
    }
    const hasId3Tag = prefix[0] === 73 && prefix[1] === 68 && prefix[2] === 51;
    const hasFrameSync = prefix[0] === 255 && (prefix[1] & 224) === 224;
    if (!hasId3Tag && !hasFrameSync) throw new Error('Expected MP3 audio');
  } catch (error) {
    void reader.cancel().catch(() => {});
    throw error;
  }
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
    },
    async pull(controller) {
      const { value, done } = await reader.read();
      if (done) controller.close();
      else controller.enqueue(value);
    },
    cancel: reason => reader.cancel(reason),
  });
}

export async function inworld(text, apiKey, voice) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const upstream = await fetch('https://api.inworld.ai/tts/v1/voice:stream', {
      method: 'POST', redirect: 'manual',
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]),
      headers: { Authorization: 'Basic ' + apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text, voice_id: voice.inworldVoiceId ?? 'posh-daisy-8110__wahid', model_id: 'inworld-tts-2',
        audio_config: { audio_encoding: 'MP3', speaking_rate: voice.rate ?? 1 }, delivery_mode: 'BALANCED',
      }),
    });
    if (!upstream.ok || !upstream.body) {
      console.warn('Inworld request failed', upstream.status);
      throw new Error('Inworld unavailable');
    }
    return await openMp3(decodeAudio(upstream.body));
  } finally {
    clearTimeout(timer);
  }
}

export async function aura(text, ai, voice) {
  const stream = await ai.run('@cf/deepgram/aura-2-en', {
    text, speaker: voice.auraSpeaker ?? 'orion', encoding: 'mp3',
  });
  return openMp3(stream);
}
