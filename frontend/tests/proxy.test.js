// @vitest-environment node
import { expect, it, vi } from 'vitest';
import { onRequest } from '../functions/api/[[path]].js';

it('forwards owner requests to the configured origin and replaces client-supplied proxy headers', async () => {
  const key = crypto.randomUUID();
  const request = new Request('https://portfolio.example.invalid/api/v1/admin/settings?test=1', {
    method: 'PATCH', body: '{}',
    headers: { 'CF-Connecting-IP': '192.0.2.1', 'X-Portfolio-Client': 'spoof', 'X-CSRF-TOKEN': 'test' },
  });
  const upstream = new Response(null, { status: 204 });
  vi.mocked(fetch).mockResolvedValueOnce(upstream);
  const result = await onRequest({ request, env: {
    API_ORIGIN: 'https://sample.onrender.com', PORTFOLIO_PROXY_KEY: key,
  } });
  expect(result).toBe(upstream);
  const [url, init] = vi.mocked(fetch).mock.calls[0];
  expect(url).toBe('https://sample.onrender.com/api/v1/admin/settings?test=1');
  expect(init.method).toBe('PATCH');
  expect(init.redirect).toBe('manual');
  expect(init.headers.get('X-Portfolio-Client')).toBe('192.0.2.1');
  expect(init.headers.get('X-Portfolio-Proxy') === key).toBe(true);
  expect(init.headers.get('X-CSRF-TOKEN')).toBe('test');
});
