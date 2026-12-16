import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

async function addLead(page: Page, name: string, website: string, phone?: string) {
  await page.getByRole('button', { name: 'Add lead' }).click();
  const sheet = page.getByRole('dialog', { name: 'Add lead' });
  await sheet.getByLabel('Business name').fill(name);
  await sheet.getByLabel('Website').fill(website);
  if (phone) await sheet.getByLabel('Phone 1').fill(phone);
  await sheet.getByRole('button', { name: 'Save lead' }).click();
  await expect(sheet).toBeHidden();
}

async function download(page: Page, action: () => Promise<void>) {
  const pending = page.waitForEvent('download');
  await action();
  const d = await pending;
  return { name: d.suggestedFilename(), path: await d.path() };
}

test('exports CSV for all leads and for the filtered view', async ({ dashboard }) => {
  await addLead(dashboard, 'Alpha Cafe', 'alpha.example', '+44 20 7946 0018');
  await addLead(dashboard, '=Evil Corp', 'evil.example');

  const all = await download(dashboard, () => dashboard.getByRole('button', { name: 'Export' }).click());
  expect(all.name).toMatch(/^leadlet-leads-\d{4}-\d{2}-\d{2}\.csv$/);
  const csv = await readFile(all.path, 'utf8');
  expect(csv.charCodeAt(0)).toBe(0xfeff);
  const lines = csv.slice(1).trimEnd().split('\r\n');
  expect(lines[0]).toMatch(/^Client Name,Website,Google Maps,Phone Numbers,Email Addresses,Industry,Instagram/);
  expect(lines).toHaveLength(3);
  expect(csv).toContain("'=Evil Corp");
  expect(csv).toContain("'+44 20 7946 0018"); // typed phones are stored as written, still neutralized

  await dashboard.getByLabel('Search leads').fill('alpha');
  await expect(dashboard.getByRole('row').filter({ hasText: '=Evil Corp' })).toHaveCount(0);
  await dashboard.getByRole('button', { name: 'Export' }).click();
  const view = await download(dashboard, () => dashboard.getByRole('button', { name: /Current view/ }).click());
  const viewLines = (await readFile(view.path, 'utf8')).trimEnd().split('\r\n');
  expect(viewLines).toHaveLength(2);
  expect(viewLines[1]).toContain('Alpha Cafe');
});

test('backs up, clears and restores all data', async ({ dashboard, extensionId }) => {
  await addLead(dashboard, 'Alpha Cafe', 'alpha.example');
  await addLead(dashboard, 'Beta Logistics', 'beta.example');
  await dashboard.goto(`chrome-extension://${extensionId}/dashboard.html#/settings`);
  await expect(dashboard.getByText(/^2 leads/)).toBeVisible();

  const backup = await download(dashboard, () => dashboard.getByRole('button', { name: 'Back up (JSON)' }).click());
  expect(backup.name).toMatch(/^leadlet-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const json = JSON.parse(await readFile(backup.path, 'utf8')) as { format: string; version: number; leads: unknown[] };
  expect(json).toMatchObject({ format: 'leadlet-backup', version: 2 });
  expect(json.leads).toHaveLength(2);

  await dashboard.getByRole('button', { name: 'Clear all data' }).click();
  await dashboard.getByRole('dialog', { name: 'Delete all leads?' }).getByRole('button', { name: 'Delete everything' }).click();
  await expect(dashboard.getByText(/^0 leads/)).toBeVisible();

  await dashboard.getByLabel('Backup file').setInputFiles(backup.path);
  const dialog = dashboard.getByRole('dialog', { name: 'Restore backup' });
  await expect(dialog.getByText('Leads in file')).toBeVisible();
  await dialog.getByRole('button', { name: 'Restore' }).click();
  await expect(dashboard.getByText('Restore complete: 2 added.')).toBeVisible();
  await expect(dashboard.getByText(/^2 leads/)).toBeVisible();

  // Restoring the same file again skips both by default.
  await dashboard.getByLabel('Backup file').setInputFiles(backup.path);
  await dashboard.getByRole('dialog', { name: 'Restore backup' }).getByRole('button', { name: 'Restore' }).click();
  await expect(dashboard.getByText('Restore complete: 0 added, 2 skipped.')).toBeVisible();
});

test('rejects an invalid backup without changing anything', async ({ dashboard, extensionId }) => {
  await dashboard.goto(`chrome-extension://${extensionId}/dashboard.html#/settings`);
  await dashboard.getByLabel('Backup file').setInputFiles({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ format: 'leadlet-backup', version: 3, leads: [] })),
  });
  await expect(dashboard.getByRole('alert')).toContainText('version 3');
  await expect(dashboard.getByRole('dialog')).toHaveCount(0);
});
