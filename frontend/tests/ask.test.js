// @vitest-environment node
import { expect, it, vi } from 'vitest';
import { onRequest } from '../functions/ask.js';

function request(question, origin = 'https://portfolio.example') {
  const body = JSON.stringify({ question });
  return new Request('https://portfolio.example/ask', {
    method: 'POST', body, headers: { Origin: origin, 'Content-Type': 'application/json', 'Content-Length': String(body.length) },
  });
}

it('uses only the server AI binding and rejects invalid requests before inference', async () => {
  const run = vi.fn().mockResolvedValue({ choices: [{ message: { content: 'React and TypeScript.' } }] });
  const env = { AI: { run } };
  expect((await onRequest({ request: request('Hello'), env: {} })).status).toBe(503);
  expect((await onRequest({ request: request('Hello', 'https://other.example'), env })).status).toBe(403);
  expect((await onRequest({ request: request('a'.repeat(401)), env })).status).toBe(400);
  const response = await onRequest({ request: request('What frontend stack?'), env });
  expect(await response.json()).toEqual({ text: 'React and TypeScript.' });
  expect(run).toHaveBeenCalledOnce();
  expect(run.mock.calls[0][1].messages[0].content).toContain('Hyperlocal');
});
