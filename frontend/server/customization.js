const path = '/api/v1/settings/customization';
let recent;

export function settingsApiOrigin(request, env) {
  const host = new URL(request.url).hostname;
  const local = host === 'localhost' || host === '127.0.0.1';
  return /^https:\/\/[a-z0-9-]+\.onrender\.com$/.test(env.API_ORIGIN)
    ? env.API_ORIGIN
    : local ? 'http://127.0.0.1:5027' : undefined;
}

export function settingsApiHeaders(request, env) {
  const headers = new Headers({ Accept: 'application/json' });
  if (env.PORTFOLIO_PROXY_KEY) {
    headers.set('X-Portfolio-Proxy', env.PORTFOLIO_PROXY_KEY);
    headers.set('X-Portfolio-Client', request.headers.get('CF-Connecting-IP') || '127.0.0.1');
  }
  return headers;
}

export async function publishedCustomization(request, env) {
  const origin = settingsApiOrigin(request, env);
  if (!origin) return {};

  if (recent?.origin === origin && recent.until > Date.now()) return recent.document;
  try {
    const response = await fetch(origin + path, {
      headers: settingsApiHeaders(request, env), redirect: 'manual', signal: AbortSignal.timeout(2000),
    });
    if (!response.ok) return recent?.origin === origin ? recent.document : {};
    const document = await response.json();
    recent = { origin, document, until: Date.now() + 15000 };
    return document;
  } catch {
    return recent?.origin === origin ? recent.document : {};
  }
}
