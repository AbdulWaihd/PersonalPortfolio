import { defineConfig } from 'vitest/config';

export default defineConfig({
  envDir: false,
  define: { 'import.meta.env.VITE_API_BASE_URL': '""' },
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.d.ts', 'src/**/*.generated.*'],
      reporter: ['text', 'html', 'json-summary', 'lcov'],
    },
  },
});
