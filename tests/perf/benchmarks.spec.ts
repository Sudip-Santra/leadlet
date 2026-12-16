import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { expect, test } from '../e2e/fixtures';

/**
 * Performance measurements for PROJECT.md §14, run against the production build in Chromium.
 * `pnpm build && pnpm test:perf`. Results go to test-results/perf.json; docs/performance.md records them.
 * Targets are asserted so regressions show up, but numbers depend on the machine.
 */

const LEADS = 10_000;
const RUNS = 5;
const EXTRACTOR = path.resolve('.output/chrome-mv3/extractor.js');
const fixture = (name: string) => readFileSync(path.resolve('tests/fixtures', name), 'utf8');
const results: Record<string, number | string> = {};

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return Math.round(s[Math.floor(s.length / 2)]! * 10) / 10;
};

test.describe.configure({ mode: 'serial' });

test.afterAll(() => {
  mkdirSync('test-results', { recursive: true });
  writeFileSync('test-results/perf.json', JSON.stringify({ measuredAt: new Date().toISOString(), runs: RUNS, ...results }, null, 2));
  console.table(results);
});

/** Serves `pages` (path → html) at a fake origin and injects the built extractor, as the popup would. */
async function openSite(page: Page, origin: string, pages: Record<string, string>) {
  await page.route(`${origin}/**`, (route) => {
    const html = pages[new URL(route.request().url()).pathname];
    return html ? route.fulfill({ contentType: 'text/html; charset=utf-8', body: html }) : route.fulfill({ status: 404 });
  });
  await page.goto(`${origin}/`);
  await page.addScriptTag({ path: EXTRACTOR });
}

async function timeScan(page: Page, mode: 'page' | 'deep', urls: string[] = []) {
  const times: number[] = [];
  for (let i = 0; i < RUNS; i++) {
    times.push(
      await page.evaluate(
        async ([m, u]) => {
          type Scan = (mode: string, urls: string[]) => Promise<unknown>;
          const scan = (globalThis as unknown as Record<string, Scan>).__leadletScan!;
          const t0 = performance.now();
          await scan(m, u);
          return performance.now() - t0;
        },
        [mode, urls] as const,
      ),
    );
  }
  return median(times);
}

/** A large page: ~3,000 blocks of text, links and number-like strings the extractor has to reject. */
function heavyPage() {
  const blocks = Array.from({ length: 3000 }, (_, i) => {
    const n = String(i).padStart(4, '0');
    return `<section><h3>Item ${n}</h3><p>Order ${n}-2026 shipped 12/03/2026, ref ID 99${n}12, PIN 4000${n.slice(-2)}.</p><a href="/products/${n}">Product ${n}</a> <a href="https://example.org/blog/${n}">Read more</a></section>`;
  }).join('');
  return `<!doctype html><html lang="en-GB"><head><title>Big Catalogue Ltd | Home</title></head><body><header><a href="/contact">Contact</a></header><main>${blocks}</main><footer>Big Catalogue Ltd · +44 20 7946 0018 · hello@bigcatalogue.example <a href="https://www.instagram.com/bigcatalogue">Instagram</a></footer></body></html>`;
}

test('current-page scan', async ({ context }) => {
  const page = await context.newPage();
  await openSite(page, 'https://studio.perf.test', { '/': fixture('interior-studio.html') });
  results['scan: fixture page (ms)'] = await timeScan(page, 'page');

  const big = await context.newPage();
  const html = heavyPage();
  await openSite(big, 'https://big.perf.test', { '/': html });
  results['scan: heavy page (ms)'] = await timeScan(big, 'page');
  results['scan: heavy page size (KB)'] = Math.round(html.length / 1024);

  expect(results['scan: fixture page (ms)']).toBeLessThan(1000);
  expect(results['scan: heavy page (ms)']).toBeLessThan(1000);
});

test('deeper scan (2 same-origin pages, served locally)', async ({ context }) => {
  const page = await context.newPage();
  await openSite(page, 'https://studio.perf.test', {
    '/': fixture('interior-studio.html'),
    '/contact': fixture('contact-page.html'),
    '/about': fixture('contact-page.html'),
  });
  // Network time is excluded here (local routes); this is the fetch + parse + extract overhead.
  results['deep scan: 2 pages, local (ms)'] = await timeScan(page, 'deep', ['https://studio.perf.test/contact', 'https://studio.perf.test/about']);
  expect(results['deep scan: 2 pages, local (ms)']).toBeLessThan(20_000);
});

test('Google Maps reader (one open place)', async ({ context }) => {
  const page = await context.newPage();
  // Routed locally: nothing is requested from Google.
  await page.route('https://www.google.com/**', (route) => route.fulfill({ contentType: 'text/html; charset=utf-8', body: fixture('maps-place.html') }));
  await page.goto('https://www.google.com/maps/place/Lotus/data=!4m7!3m6!1s0x3bc2c3c7a24a11e3:0x4d2!8m2');
  await page.addScriptTag({ path: path.resolve('.output/chrome-mv3/maps-extractor.js') });
  const times: number[] = [];
  for (let i = 0; i < RUNS; i++) {
    const r = await page.evaluate(() => {
      const scan = (globalThis as unknown as Record<string, () => { place?: unknown }>).__leadletMapsScan!;
      const t0 = performance.now();
      const out = scan();
      return { ms: performance.now() - t0, found: out.place !== undefined };
    });
    expect(r.found).toBe(true);
    times.push(r.ms);
  }
  results['maps: read the open place (ms)'] = median(times);
  expect(median(times)).toBeLessThan(1000);
});

interface Probe {
  shownAt?: number;
  clickAt?: number;
  commitAt?: number;
  closingAt?: number;
}
const probe = (page: Page) => page.evaluate(() => (window as unknown as { __probe: Probe }).__probe);

/**
 * In-page probes, so Playwright's polling is not counted. Records when the first content (a table row
 * or the empty state) is in the DOM, and for a save: the click, the IndexedDB commit, and when the
 * sheet starts closing (which it does only after the write has committed).
 */
function installProbes(page: Page, rowText: string) {
  return page.addInitScript((text) => {
    const p: Probe = {};
    (window as unknown as { __probe: Probe }).__probe = p;
    const seen = new MutationObserver(() => {
      const row = document.querySelector('tbody tr')?.textContent?.includes(text);
      if (row || document.getElementById('root')?.textContent?.includes('No leads yet')) {
        p.shownAt = performance.now();
        seen.disconnect();
      }
    });
    seen.observe(document, { childList: true, subtree: true });

    document.addEventListener('click', () => {
      p.clickAt = performance.now();
      p.commitAt = p.closingAt = undefined;
    }, true);
    const add = Object.getOwnPropertyDescriptor(IDBObjectStore.prototype, 'add')?.value as IDBObjectStore['add'];
    IDBObjectStore.prototype.add = function (this: IDBObjectStore, ...args: Parameters<IDBObjectStore['add']>) {
      this.transaction.addEventListener('complete', () => (p.commitAt = performance.now()));
      return Reflect.apply<IDBObjectStore, Parameters<IDBObjectStore['add']>, IDBRequest<IDBValidKey>>(add, this, args);
    };
    new MutationObserver(() => {
      if (p.clickAt && !p.closingAt && document.querySelector('[role="dialog"][data-state="closed"]')) p.closingAt = performance.now();
    }).observe(document, { attributes: true, attributeFilter: ['data-state'], subtree: true });
  }, rowText);
}

test(`dashboard with ${LEADS.toLocaleString('en')} leads`, async ({ dashboard }) => {
  test.setTimeout(180_000);
  const newest = `Business ${String(LEADS - 1).padStart(5, '0')}`;
  await installProbes(dashboard, newest);

  // Baseline: the same page with an empty database (fixed cost: load, parse, React mount, DB open).
  const empty: number[] = [];
  for (let i = 0; i < RUNS; i++) {
    await dashboard.reload();
    await expect(dashboard.getByText('No leads yet')).toBeVisible();
    empty.push((await probe(dashboard)).shownAt ?? NaN);
  }
  results['dashboard: first paint, empty DB (ms)'] = median(empty);

  await dashboard.evaluate(async (count) => {
    const industries = ['healthcare', 'interior_design', 'architecture', 'manufacturing'];
    await new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('Leadlet');
      open.onerror = () => reject(open.error ?? new Error('open failed'));
      open.onsuccess = () => {
        const tx = open.result.transaction('leads', 'readwrite');
        const store = tx.objectStore('leads');
        for (let i = 0; i < count; i++) {
          const n = String(i).padStart(5, '0');
          const name = `Business ${n}`;
          store.add({
            name,
            nameLower: name.toLowerCase(),
            website: `https://b${n}.example`,
            siteKey: `b${n}.example`,
            phones: [`+4420794${n}`],
            emails: [`hello@b${n}.example`],
            socials: { instagram: [`https://www.instagram.com/b${n}`], linkedin: [`https://www.linkedin.com/company/b${n}`] },
            industry: industries[i % industries.length],
            status: i % 6,
            createdAt: 1_790_000_000_000 + i * 60_000,
            updatedAt: 1_790_000_000_000 + i * 60_000,
          });
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('write failed'));
      };
    });
  }, LEADS);

  const loads: number[] = [];
  for (let i = 0; i < RUNS; i++) {
    await dashboard.reload();
    await expect(dashboard.getByRole('row').filter({ hasText: newest })).toBeVisible();
    // Navigation start until the first page of rows is in the DOM (JS load, DB open, query, render).
    loads.push((await probe(dashboard)).shownAt ?? NaN);
  }
  results['dashboard: first page, 10k leads (ms)'] = median(loads);
  await expect(dashboard.getByText(`1-25 of ${LEADS.toLocaleString('en')}`).or(dashboard.getByText(`1-25 of ${LEADS}`))).toBeVisible();

  // Free-text search is a filtered scan (PROJECT.md §18); this includes the 200 ms input debounce.
  const searches: number[] = [];
  for (let i = 0; i < RUNS; i++) {
    const target = `b0${1234 + i * 1111}.example`;
    const box = dashboard.getByLabel('Search leads');
    await box.fill('');
    await expect(dashboard.getByText('1-1 of 1')).toBeHidden();
    const t0 = Date.now();
    await box.fill(target);
    await expect(dashboard.getByText('1-1 of 1')).toBeVisible();
    searches.push(Date.now() - t0);
  }
  results['dashboard: search 10k, incl. 200 ms debounce (ms)'] = median(searches);
  await dashboard.getByLabel('Search leads').fill('');

  // Saving through the UI with 10k leads stored.
  const commits: number[] = [];
  const closes: number[] = [];
  for (let i = 0; i < RUNS; i++) {
    await dashboard.getByRole('button', { name: 'Add lead' }).click();
    const sheet = dashboard.getByRole('dialog', { name: 'Add lead' });
    await sheet.getByLabel('Business name').fill(`Perf Save ${i}`);
    await sheet.getByLabel('Website').fill(`https://save${i}.perf.example`);
    await sheet.getByRole('button', { name: 'Save lead' }).click();
    await expect(sheet).toBeHidden();
    const p = await probe(dashboard);
    commits.push((p.commitAt ?? NaN) - (p.clickAt ?? NaN));
    closes.push((p.closingAt ?? NaN) - (p.clickAt ?? NaN));
  }
  results['save: click to committed, 10k in DB (ms)'] = median(commits);
  results['save: click to sheet closing, 10k in DB (ms)'] = median(closes);

  const usage = await dashboard.evaluate(async () => (await navigator.storage.estimate()).usage ?? 0);
  results['storage: origin usage at 10k leads (MB)'] = Math.round((usage / 1024 / 1024) * 10) / 10;
  results['storage: per lead, approx (bytes)'] = Math.round(usage / LEADS);

  // PROJECT.md §14 targets (machine-dependent; see docs/performance.md).
  expect(results['dashboard: first page, 10k leads (ms)']).toBeLessThan(500);
  expect(results['save: click to committed, 10k in DB (ms)']).toBeLessThan(200);
  expect(results['save: click to sheet closing, 10k in DB (ms)']).toBeLessThan(200);
});
