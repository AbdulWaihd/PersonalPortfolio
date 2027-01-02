import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const apiProxyTarget = env.VITE_API_PROXY_TARGET || 'http://localhost:5027';

  const apiOrigin = env.VITE_API_BASE_URL && !env.VITE_API_BASE_URL.startsWith('/')
    ? new URL(env.VITE_API_BASE_URL).origin : '';
  const headers = {
    'Content-Security-Policy': [
      "default-src 'self'", "base-uri 'none'", "object-src 'none'", "frame-ancestors 'none'",
      "form-action 'self'", "media-src 'self' https: blob:", `connect-src 'self' ${apiOrigin}`.trim(),
    ].join('; '),
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Permissions-Policy': 'camera=(), microphone=(self), geolocation=()',
  };

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'portfolio-response-headers',
        apply: 'build',
        generateBundle() {
          // Keep Pages static responses and local preview on the same policy.
          const lines = Object.entries(headers).map(([name, value]) => `  ${name}: ${value}`);
          this.emitFile({ type: 'asset', fileName: '_headers', source: ['/*', ...lines, ''].join('\n') });
        },
      },
    ],
    server: {
      // Mirrors ADR-002 same-origin /api/* proxy in dev so 5173 or fallback 5174 work without CORS friction.
      port: Number(env.VITE_DEV_PORT || 5173),
      strictPort: false,
      proxy: {
        '^/(ask|voice|voice-preview)(?:[?]|$)': { target: 'http://127.0.0.1:8788', changeOrigin: false },
        '/api': {
          target: apiProxyTarget,
          changeOrigin: true,
        },
        '/health': {
          target: apiProxyTarget,
          changeOrigin: true,
        },
      },
    },
    preview: {
      headers,
      port: 4173,
      proxy: {
        '^/(ask|voice|voice-preview)(?:[?]|$)': { target: 'http://127.0.0.1:8788', changeOrigin: false },
        '/api': {
          target: apiProxyTarget,
          changeOrigin: true,
        },
        '/health': {
          target: apiProxyTarget,
          changeOrigin: true,
        },
      },
    },
    build: {
      target: 'es2022',
      rollupOptions: {
        output: {
          manualChunks: {
            three: ['three'],
          },
        },
      },
    },
  };
});
