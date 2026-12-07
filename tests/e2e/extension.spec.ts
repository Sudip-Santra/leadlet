import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from './fixtures';

test('manifest keeps to the permission rules', () => {
  const manifest = JSON.parse(readFileSync(path.resolve('.output/chrome-mv3/manifest.json'), 'utf8')) as Record<string, unknown>;
  expect(manifest.permissions).toEqual(['activeTab', 'scripting']);
  for (const key of ['host_permissions', 'optional_host_permissions', 'content_scripts', 'externally_connectable']) {
    expect(manifest).not.toHaveProperty(key);
  }
});

test('popup explains unsupported pages and links to the dashboard', async ({ context, extensionId }) => {
  // Opened as a tab, the active tab is the extension page itself: an unsupported page.
  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await expect(popup.getByText('This page can’t be captured')).toBeVisible();
  const opened = context.waitForEvent('page');
  await popup.getByRole('button', { name: 'Open dashboard' }).click();
  const dashboard = await opened;
  await expect(dashboard).toHaveURL(/dashboard\.html$/);
});

test('makes no network requests outside the extension while idle', async ({ context, extensionId }) => {
  const external: string[] = [];
  context.on('request', (r) => {
    if (!r.url().startsWith(`chrome-extension://${extensionId}/`)) external.push(r.url());
  });
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/dashboard.html`);
  await page.goto(`chrome-extension://${extensionId}/dashboard.html#/settings`);
  await page.waitForTimeout(500);
  expect(external).toEqual([]);
});
