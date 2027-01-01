// The upstream and shared credential are Pages bindings, never Vite variables.
export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  const key = env.PORTFOLIO_PROXY_KEY;
  if (!/^https:\/\/[a-z0-9-]+\.onrender\.com$/.test(env.API_ORIGIN) || !key || key.length < 32) {
    return Response.json({ title: 'API unavailable', status: 503 }, { status: 503 });
  }

  const headers = new Headers();
  for (const name of ['Accept', 'Content-Type', 'Cookie', 'X-CSRF-TOKEN', 'X-Correlation-Id']) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  headers.set('X-Portfolio-Proxy', key);
  headers.set('X-Portfolio-Client', request.headers.get('CF-Connecting-IP') || '');
  try {
    return await fetch(env.API_ORIGIN + url.pathname + url.search, {
      method: request.method, headers, body: request.body, redirect: 'manual',
    });
  } catch {
    return Response.json({ title: 'API unreachable', status: 502 }, { status: 502 });
  }
}
