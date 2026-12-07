import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';

// See PROJECT.md §10. Do not add permissions without updating the spec first.
export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'Leadlet',
    description: 'Capture and manage business leads directly from websites.',
    permissions: ['activeTab', 'scripting'],
    action: { default_title: 'Leadlet' },
  },
  // `pnpm dev` browser: persistent profile (leads/settings survive restarts), opens a real site to test on.
  webExt: {
    chromiumArgs: ['--user-data-dir=./.wxt/chrome-data'],
    startUrls: ['https://example.com'],
  },
  vite: () => ({
    plugins: [tailwindcss()],
  }),
});
