import { defineConfig } from '@playwright/test';

// E2E: loads the production build (.output/chrome-mv3) in Chromium. Run `pnpm build` first.
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 30_000,
  reporter: [['list']],
  use: { trace: 'retain-on-failure' },
});
