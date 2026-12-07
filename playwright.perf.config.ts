import { defineConfig } from '@playwright/test';

// Performance measurements (PROJECT.md §14) against the production build. Run `pnpm build` first.
export default defineConfig({
  testDir: 'tests/perf',
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  reporter: [['list']],
});
