import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['test/**/*.e2e-spec.ts'],
    // Loads apps/api/.env; suites that need a database skip themselves when DATABASE_URL is unset.
    setupFiles: ['dotenv/config'],
    // Suites share one database; run files one at a time.
    fileParallelism: false,
  },
});
