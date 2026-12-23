import { defineConfig } from 'vitest/config';

// End-to-end tests run the real Playwright Test runner against the built package in `dist`.
// Run `npm run build` first; `npm run check` does both in order.
export default defineConfig({
  test: {
    include: ['test/e2e/**/*.e2e.ts'],
    testTimeout: 120_000,
    hookTimeout: 120_000,
  },
});
