import { expect, test } from './fixtures';
import type { Page } from '@playwright/test';

async function addLead(page: Page, lead: { name: string; website: string; phone?: string; email?: string; social?: string }) {
  await page.getByRole('button', { name: 'Add lead' }).click();
  const sheet = page.getByRole('dialog', { name: 'Add lead' });
  await sheet.getByLabel('Business name').fill(lead.name);
  await sheet.getByLabel('Website').fill(lead.website);
  if (lead.phone) await sheet.getByLabel('Phone 1').fill(lead.phone);
  if (lead.email) await sheet.getByLabel('Email 1').fill(lead.email);
  if (lead.social) await sheet.getByLabel('Social links 1').fill(lead.social);
  await sheet.getByRole('button', { name: 'Save lead' }).click();
  return sheet;
}

const row = (page: Page, name: string) => page.getByRole('row').filter({ hasText: name });

test('shows the empty state on first run', async ({ dashboard }) => {
  await expect(dashboard.getByText('No leads yet')).toBeVisible();
  await expect(dashboard.getByText('0 records')).toBeVisible();
});

test('adds a lead from the sheet, normalizes it and blocks duplicates', async ({ dashboard }) => {
  const sheet = await addLead(dashboard, {
    name: 'Studio Interiors',
    website: 'http://www.studiointeriors.example/contact',
    phone: '+91 98200 12345',
    email: 'Hello@StudioInteriors.EXAMPLE',
    social: 'twitter.com/studioint',
  });
  await expect(sheet).toBeHidden();
  await expect(dashboard.getByText('1 record')).toBeVisible();
  const r = row(dashboard, 'Studio Interiors');
  await expect(r.getByRole('link', { name: 'www.studiointeriors.example' })).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(r.getByRole('link', { name: 'Hello@studiointeriors.example' })).toHaveAttribute('href', 'mailto:Hello@studiointeriors.example');
  await expect(r.getByRole('link', { name: 'X', exact: true })).toHaveAttribute('href', 'https://x.com/studioint');

  // Same site, different scheme and no www: rejected as a duplicate.
  const again = await addLead(dashboard, { name: 'Copy', website: 'https://studiointeriors.example' });
  await expect(again.getByRole('alert')).toContainText('Already saved');
  await again.getByRole('button', { name: 'Cancel' }).click();
  await expect(dashboard.getByText('1 record')).toBeVisible();
});

test('adds a lead with only a Google Maps link and blocks the same place twice', async ({ dashboard }) => {
  const place = 'https://www.google.com/maps/place/Ace+Interiors/data=!4m7!3m6!1s0x3bc2c18b0e486507:0x2a!8m2!3d18.5!4d73.8';
  const add = async (name: string) => {
    await dashboard.getByRole('button', { name: 'Add lead' }).click();
    const sheet = dashboard.getByRole('dialog', { name: 'Add lead' });
    await sheet.getByLabel('Business name').fill(name);
    await expect(sheet.getByRole('button', { name: 'Save lead' })).toBeDisabled();
    await sheet.getByLabel('Google Maps link').fill(place);
    await sheet.getByRole('button', { name: 'Save lead' }).click();
    return sheet;
  };

  await expect(await add('Ace Interiors')).toBeHidden();
  const link = row(dashboard, 'Ace Interiors').getByRole('link', { name: 'Google Maps' });
  await expect(link).toHaveAttribute('href', 'https://maps.google.com/?cid=42');
  await expect(link).toHaveAttribute('rel', 'noopener noreferrer');

  const again = await add('Ace Copy');
  await expect(again.getByRole('alert')).toContainText('Already saved');
  await again.getByRole('button', { name: 'Cancel' }).click();
  await expect(dashboard.getByText('1 record')).toBeVisible();
});

test('changes status inline and keeps it after reload', async ({ dashboard }) => {
  await addLead(dashboard, { name: 'Bravo Dental', website: 'bravodental.example' });
  await row(dashboard, 'Bravo Dental').getByRole('combobox', { name: 'Status of Bravo Dental' }).click();
  await dashboard.getByRole('option', { name: 'Interested', exact: true }).click();
  await dashboard.reload();
  await expect(row(dashboard, 'Bravo Dental').getByRole('combobox', { name: 'Status of Bravo Dental' })).toHaveText(/Interested/);
});

test('edits, searches and deletes with confirmation', async ({ dashboard }) => {
  await addLead(dashboard, { name: 'Alpha Cafe', website: 'alpha.example' });
  await addLead(dashboard, { name: 'Beta Logistics', website: 'beta.example', phone: '+44 20 7946 0018' });

  await row(dashboard, 'Alpha Cafe').getByRole('button', { name: 'Actions for Alpha Cafe' }).click();
  await dashboard.getByRole('menuitem', { name: 'Edit lead' }).click();
  const sheet = dashboard.getByRole('dialog', { name: 'Edit lead' });
  await sheet.getByLabel('Business name').fill('Alpha Coffee House');
  await sheet.getByRole('button', { name: 'Save changes' }).click();
  await expect(row(dashboard, 'Alpha Coffee House')).toBeVisible();

  await dashboard.getByLabel('Search leads').fill('7946');
  await expect(row(dashboard, 'Beta Logistics')).toBeVisible();
  await expect(row(dashboard, 'Alpha Coffee House')).toHaveCount(0);
  await dashboard.getByLabel('Search leads').fill('zzz-nothing');
  await expect(dashboard.getByText('No matching leads')).toBeVisible();
  await dashboard.getByRole('button', { name: 'Clear filters' }).click();

  await row(dashboard, 'Beta Logistics').getByRole('button', { name: 'Actions for Beta Logistics' }).click();
  await dashboard.getByRole('menuitem', { name: 'Delete lead' }).click();
  const confirm = dashboard.getByRole('dialog', { name: 'Delete lead?' });
  await confirm.getByRole('button', { name: 'Cancel' }).click();
  await expect(row(dashboard, 'Beta Logistics')).toBeVisible();
  await row(dashboard, 'Beta Logistics').getByRole('button', { name: 'Actions for Beta Logistics' }).click();
  await dashboard.getByRole('menuitem', { name: 'Delete lead' }).click();
  await confirm.getByRole('button', { name: 'Delete' }).click();
  await expect(row(dashboard, 'Beta Logistics')).toHaveCount(0);
  await expect(dashboard.getByText('1 record')).toBeVisible();
});

test('opens a lead from a #/?lead= deep link (as the popup does)', async ({ context, dashboard, extensionId }) => {
  await addLead(dashboard, { name: 'Gamma Studio', website: 'gamma.example' });
  await expect(row(dashboard, 'Gamma Studio')).toBeVisible();
  const tab = await context.newPage();
  await tab.goto(`chrome-extension://${extensionId}/dashboard.html#/?lead=1`);
  await expect(tab.getByRole('dialog', { name: 'Gamma Studio' })).toContainText('https://gamma.example');
  expect(new URL(tab.url()).hash).toBe('#/');
});

test('opens the view sheet from empty row space, then edits and deletes from it', async ({ dashboard }) => {
  await addLead(dashboard, { name: 'Delta Florist', website: 'delta.example', phone: '+44 20 7946 0123' });
  // Empty space in the row (the date cell) opens the read-only view.
  await row(dashboard, 'Delta Florist').getByRole('cell').nth(7).click();
  const view = dashboard.getByRole('dialog', { name: 'Delta Florist' });
  await expect(view).toContainText('+44 20 7946 0123');
  await expect(view.getByRole('textbox')).toHaveCount(0);

  await view.getByRole('button', { name: 'Edit lead' }).click();
  const edit = dashboard.getByRole('dialog', { name: 'Edit lead' });
  await edit.getByLabel('Business name').fill('Delta Flowers');
  await edit.getByRole('button', { name: 'Save changes' }).click();
  await expect(row(dashboard, 'Delta Flowers')).toBeVisible();

  // The status control and the menu don't open the view.
  await row(dashboard, 'Delta Flowers').getByRole('combobox', { name: 'Status of Delta Flowers' }).click();
  await dashboard.keyboard.press('Escape');
  await expect(dashboard.getByRole('dialog')).toHaveCount(0);

  await row(dashboard, 'Delta Flowers').getByRole('button', { name: 'Actions for Delta Flowers' }).click();
  await dashboard.getByRole('menuitem', { name: 'View lead' }).click();
  await dashboard.getByRole('dialog', { name: 'Delta Flowers' }).getByRole('button', { name: 'Delete' }).click();
  await dashboard.getByRole('dialog', { name: 'Delete lead?' }).getByRole('button', { name: 'Delete' }).click();
  await expect(row(dashboard, 'Delta Flowers')).toHaveCount(0);
});

test('paginates 25 rows per page', async ({ dashboard }) => {
  // Seed through the UI's own module graph is slow; insert via IndexedDB directly instead.
  await dashboard.evaluate(async () => {
    await new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('Leadlet');
      open.onerror = () => reject(open.error ?? new Error('open failed'));
      open.onsuccess = () => {
        const tx = open.result.transaction('leads', 'readwrite');
        const store = tx.objectStore('leads');
        for (let i = 0; i < 30; i++) {
          const name = `Lead ${String(i).padStart(2, '0')}`;
          store.add({ name, nameLower: name.toLowerCase(), website: `https://l${i}.example`, siteKey: `l${i}.example`, status: 0, createdAt: 1_800_000_000_000 + i, updatedAt: 1_800_000_000_000 + i });
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('write failed'));
      };
    });
  });
  await dashboard.reload();
  await expect(dashboard.getByText('1-25 of 30')).toBeVisible();
  await dashboard.getByRole('button', { name: 'Next page' }).click();
  await expect(dashboard.getByText('26-30 of 30')).toBeVisible();
  await expect(row(dashboard, 'Lead 00')).toBeVisible();
});
