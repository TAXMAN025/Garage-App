import { defineConfig } from 'vitest/config';

// Unit tests (state machine, pricing, ledger must have them). Vitest keeps Jest's API
// (describe/it/expect, vi instead of jest) and runs Nest 12's ESM packages natively.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['src/**/*.spec.ts'],
  },
});
