import { defineConfig } from '@playwright/test';

// Chrome Web Store screenshots from the production build. Run `pnpm build` first.
export default defineConfig({
  testDir: 'tests/store',
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  reporter: [['list']],
});
