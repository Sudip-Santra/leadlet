import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { expect, test } from '../e2e/fixtures';

/**
 * Chrome Web Store screenshots (1280×800) and the small promo tile (440×280), rendered from the
 * production build with made-up businesses. `pnpm build && pnpm store:screenshots` -> store-assets/.
 * Every business here is fictional: .example domains, phone numbers from the UK drama range.
 */

const OUT = path.resolve('store-assets');
const SITE = 'https://sudip-studio.example';
const W = 1280;
const H = 800;

test.describe.configure({ mode: 'serial' });

type Status = 0 | 1 | 2 | 3 | 4 | 5;
const DEMO: [name: string, host: string, industry: string, status: Status, socials: Record<string, string[]>][] = [
  ['Sudip Studio', 'sudip-studio.example', 'interior_design', 3, { instagram: ['https://www.instagram.com/sudipstudio'], pinterest: ['https://www.pinterest.com/sudipstudio'], linkedin: ['https://www.linkedin.com/company/sudip-studio'] }],
  ['Brightwell Dental Care', 'brightwell-dental.example', 'healthcare', 1, { facebook: ['https://www.facebook.com/brightwelldental'] }],
  ['Oak & Ember Bakery', 'oakandember.example', 'food_beverage', 0, { instagram: ['https://www.instagram.com/oakandember'], tiktok: ['https://www.tiktok.com/@oakandember'] }],
  ['Harbour Point Architects', 'harbourpoint.example', 'architecture', 2, { linkedin: ['https://www.linkedin.com/company/harbour-point'] }],
  ['Meridian Physio Clinic', 'meridianphysio.example', 'healthcare', 4, { instagram: ['https://www.instagram.com/meridianphysio'] }],
  ['Copperleaf Salon', 'copperleafsalon.example', 'beauty_wellness', 0, { instagram: ['https://www.instagram.com/copperleafsalon'], facebook: ['https://www.facebook.com/copperleafsalon'] }],
  ['Northgate Freight', 'northgatefreight.example', 'logistics', 5, { linkedin: ['https://www.linkedin.com/company/northgate-freight'] }],
  ['Fernhill Montessori', 'fernhill-montessori.example', 'education', 1, { facebook: ['https://www.facebook.com/fernhillmontessori'] }],
  ['Bluebell House Hotel', 'bluebellhouse.example', 'hospitality', 3, { instagram: ['https://www.instagram.com/bluebellhouse'], youtube: ['https://www.youtube.com/@bluebellhouse'] }],
  ['Kestrel Joinery', 'kestreljoinery.example', 'construction', 0, {}],
  ['Saltmarsh Coffee Roasters', 'saltmarshcoffee.example', 'food_beverage', 2, { instagram: ['https://www.instagram.com/saltmarshcoffee'] }],
  ['Willowbrook Estates', 'willowbrook-estates.example', 'real_estate', 1, { facebook: ['https://www.facebook.com/willowbrookestates'] }],
  ['Atlas Strength Studio', 'atlasstrength.example', 'beauty_wellness', 0, { instagram: ['https://www.instagram.com/atlasstrength'] }],
  ['Pinecrest Accounting', 'pinecrest-accounting.example', 'professional_services', 4, { linkedin: ['https://www.linkedin.com/company/pinecrest-accounting'] }],
];

async function seed(page: Page) {
  const day = 86_400_000;
  const now = Date.now();
  const leads = DEMO.map(([name, host, industry, status, socials], i) => {
    const local = String(200 + i * 23).padStart(4, '0');
    const user = ['hello', 'info', 'contact', 'studio'][i % 4];
    // The first lead is the demo site from screenshot 1, with the details its scan found.
    const phones = i === 0 ? ['+442079460123', '+442079460456'] : i % 5 === 3 ? [`+44 20 7946 ${local}`, `+44 20 7946 ${String(Number(local) + 1).padStart(4, '0')}`] : [`+44 20 7946 ${local}`];
    const emails = i === 0 ? [`hello@${host}`, `projects@${host}`] : [`${user}@${host}`];
    return {
      name,
      nameLower: name.toLowerCase(),
      website: `https://${host}`,
      siteKey: host,
      phones,
      emails,
      ...(Object.keys(socials).length ? { socials } : {}),
      industry,
      status,
      createdAt: now - i * day * 1.6,
      updatedAt: now - i * day * 1.2,
    };
  });
  await page.evaluate(async (rows) => {
    await new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('Leadlet');
      open.onerror = () => reject(open.error ?? new Error('open failed'));
      open.onsuccess = () => {
        const tx = open.result.transaction('leads', 'readwrite');
        for (const row of rows) tx.objectStore('leads').add(row);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('write failed'));
      };
    });
  }, leads);
}

async function setTheme(page: Page, mode: 'light' | 'dark') {
  await page.evaluate((m) => localStorage.setItem('leadlet:theme', JSON.stringify({ accent: '#2563eb', mode: m })), mode);
  await page.reload();
}

const dataUrl = (png: Buffer) => `data:image/png;base64,${png.toString('base64')}`;

test('1 · capture popup on a business website', async ({ context, extensionId }) => {
  // The demo site, and a real scan of it by the built extractor.
  const site = await context.newPage();
  await site.setViewportSize({ width: W, height: H });
  await site.route(`${SITE}/**`, (route) =>
    route.fulfill({ contentType: 'text/html; charset=utf-8', body: readFileSync(path.join(OUT, 'demo-site.html'), 'utf8') }),
  );
  await site.goto(`${SITE}/`);
  const background = await site.screenshot();
  await site.addScriptTag({ path: path.resolve('.output/chrome-mv3/extractor.js') });
  const raw = await site.evaluate(() =>
    (globalThis as unknown as Record<string, (m: string, u: string[]) => Promise<unknown>>).__leadletScan!('page', []),
  );

  // The real popup, with the browser APIs answering as they would on that tab.
  const popup = await context.newPage();
  await popup.setViewportSize({ width: 400, height: 600 });
  await popup.addInitScript(
    ({ url, result }) => {
      localStorage.setItem('leadlet:theme', JSON.stringify({ accent: '#2563eb', mode: 'light' }));
      const c = (globalThis as unknown as { chrome: { tabs: { query: unknown }; scripting: { executeScript: unknown } } }).chrome;
      c.tabs.query = () => Promise.resolve([{ id: 1, url }]);
      c.scripting.executeScript = (opts: { files?: string[] }) => Promise.resolve(opts.files ? [] : [{ result }]);
    },
    { url: `${SITE}/`, result: raw },
  );
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await expect(popup.getByText(/\d+ found/)).toBeVisible();
  await popup.mouse.move(0, 0);
  const popupPng = await popup.screenshot();

  // Composite: the site, with the popup where Chrome shows it (under the toolbar, top right).
  const canvas = await context.newPage();
  await canvas.setViewportSize({ width: W, height: H });
  await canvas.setContent(`
    <body style="margin:0;width:${W}px;height:${H}px;overflow:hidden;position:relative">
      <img src="${dataUrl(background)}" style="position:absolute;inset:0;filter:brightness(.97)">
      <img src="${dataUrl(popupPng)}" style="position:absolute;top:10px;right:24px;width:400px;
        border:1px solid rgba(0,0,0,.12);border-radius:2px;box-shadow:0 18px 50px rgba(0,0,0,.22),0 2px 8px rgba(0,0,0,.08)">
    </body>`);
  await canvas.screenshot({ path: path.join(OUT, 'screenshot-1-capture.png') });
});

test('2 · dashboard, light', async ({ dashboard }) => {
  await dashboard.setViewportSize({ width: W, height: H });
  await seed(dashboard);
  await setTheme(dashboard, 'light');
  await expect(dashboard.getByText('Sudip Studio')).toBeVisible();
  await dashboard.mouse.move(0, 0);
  await dashboard.screenshot({ path: path.join(OUT, 'screenshot-2-dashboard.png') });
});

test('4 · settings: export, backup and restore', async ({ dashboard }) => {
  await dashboard.setViewportSize({ width: W, height: H });
  await seed(dashboard);
  await setTheme(dashboard, 'light');
  await dashboard.goto(dashboard.url().replace(/#.*$/, '') + '#/settings');
  await expect(dashboard.getByRole('button', { name: /Download CSV/ })).toBeVisible();
  // Bring the Data section to the top; that's what this screenshot is about.
  await dashboard.getByText('Data', { exact: true }).evaluate((el) => {
    const top = el.getBoundingClientRect().top + window.scrollY - 92;
    const scroller = document.scrollingElement ?? document.documentElement;
    scroller.scrollTo({ top, behavior: 'instant' });
  });
  await dashboard.mouse.move(0, 0);
  await dashboard.screenshot({ path: path.join(OUT, 'screenshot-4-settings.png') });
});

test('5 · capture popup on Google Maps', async ({ context, extensionId }) => {
  // A drawn map page (store-assets/demo-maps.html) served at a Maps place URL, read by the built reader.
  const PLACE = 'https://www.google.com/maps/place/Sudip+Studio/@51.5362,-0.1004,15z/data=!3m1!4b1!4m6!3m5!1s0x4875d0a2b1c3d4e5:0x3e8f1a2b4c5d6e7f';
  const site = await context.newPage();
  await site.setViewportSize({ width: W, height: H });
  await site.route('https://www.google.com/**', (route) =>
    route.fulfill({ contentType: 'text/html; charset=utf-8', body: readFileSync(path.join(OUT, 'demo-maps.html'), 'utf8') }),
  );
  await site.goto(PLACE);
  const background = await site.screenshot();
  await site.addScriptTag({ path: path.resolve('.output/chrome-mv3/maps-extractor.js') });
  const raw = await site.evaluate(() => (globalThis as unknown as Record<string, () => unknown>).__leadletMapsScan!());

  const popup = await context.newPage();
  await popup.setViewportSize({ width: 400, height: 600 });
  await popup.addInitScript(
    ({ url, result }) => {
      localStorage.setItem('leadlet:theme', JSON.stringify({ accent: '#2563eb', mode: 'light' }));
      const c = (globalThis as unknown as { chrome: { tabs: { query: unknown }; scripting: { executeScript: unknown } } }).chrome;
      c.tabs.query = () => Promise.resolve([{ id: 1, url }]);
      c.scripting.executeScript = (opts: { files?: string[] }) => Promise.resolve(opts.files ? [] : [{ result }]);
    },
    { url: PLACE, result: raw },
  );
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await expect(popup.getByText(/\d+ found/)).toBeVisible();
  await expect(popup.getByRole('textbox', { name: 'Business name' })).toHaveValue('Sudip Studio');
  await popup.mouse.move(0, 0);
  const popupPng = await popup.screenshot();

  const canvas = await context.newPage();
  await canvas.setViewportSize({ width: W, height: H });
  await canvas.setContent(`
    <body style="margin:0;width:${W}px;height:${H}px;overflow:hidden;position:relative">
      <img src="${dataUrl(background)}" style="position:absolute;inset:0;filter:brightness(.97)">
      <img src="${dataUrl(popupPng)}" style="position:absolute;top:10px;right:24px;width:400px;
        border:1px solid rgba(0,0,0,.12);border-radius:2px;box-shadow:0 18px 50px rgba(0,0,0,.22),0 2px 8px rgba(0,0,0,.08)">
    </body>`);
  await canvas.screenshot({ path: path.join(OUT, 'screenshot-5-google-maps.png') });
});

test('3 · overview: websites and Google Maps (after 1 and 5)', async ({ context }) => {
  // The link-preview look of leadlet.cloud: the website hero's grainy gradient, the headline,
  // and screenshots 1 and 5 (rendered above) as two overlapping glass frames.
  const b64 = (file: string) => readFileSync(file).toString('base64');
  const inter = b64(path.resolve('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2'));
  const outfit = b64(path.resolve('assets/fonts/outfit-600.woff2'));
  const serif = b64(path.join(OUT, 'instrument-serif.woff2'));
  const gradient = b64(path.join(OUT, 'gradient.webp'));
  const shot = (file: string, style: string) =>
    `<div style="position:absolute;width:560px;padding:11px;border-radius:4px;background:rgba(255,255,255,.28);border:1px solid rgba(255,255,255,.55);${style}"><img src="data:image/png;base64,${b64(path.join(OUT, file))}" style="display:block;width:100%;border-radius:2px"></div>`;
  const capsules = `<rect x="88" y="67" width="110" height="34" rx="17" opacity=".45"/><rect x="57" y="111" width="140" height="34" rx="17"/><rect x="71" y="155" width="96" height="34" rx="17" opacity=".72"/>`;
  const page = await context.newPage();
  await page.setViewportSize({ width: W, height: H });
  await page.setContent(`
    <style>@font-face{font-family:Inter;src:url(data:font/woff2;base64,${inter}) format('woff2');font-weight:100 900}@font-face{font-family:Outfit;src:url(data:font/woff2;base64,${outfit}) format('woff2');font-weight:600}@font-face{font-family:Instrument;src:url(data:font/woff2;base64,${serif}) format('woff2')}</style>
    <body style="margin:0;width:${W}px;height:${H}px;overflow:hidden;position:relative;font-family:Inter,sans-serif;color:#fff;background:#0b2350 url(data:image/webp;base64,${gradient}) 0 0/135% auto no-repeat">
      <div style="position:absolute;left:76px;top:176px;width:540px">
        <div style="display:flex;align-items:center;gap:15px">
          <div style="width:52px;height:52px;border-radius:2px;background:#2563eb;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 18px rgba(0,0,0,.25)">
            <svg width="31" height="27" viewBox="57 67 141 122" fill="#fff">${capsules}</svg>
          </div>
          <span style="font-family:Outfit,Inter,sans-serif;font-size:41px;font-weight:600;letter-spacing:-.02em">Leadlet</span>
        </div>
        <div style="margin-top:40px;font-family:Instrument,serif;font-size:96px;line-height:.98;letter-spacing:-.01em">Your leads,<br><span style="-webkit-text-stroke:.015em currentColor;background:linear-gradient(#60a5fa,#60a5fa) no-repeat left 0 bottom .16em/100% .055em">one click</span> away.</div>
        <div style="margin-top:30px;font-size:23px;line-height:1.45;color:rgba(232,240,252,.92)">Save a business's phones, emails and socials from its website or its Google Maps listing.</div>
        <div style="margin-top:30px;display:flex;align-items:center;gap:11px;font-family:ui-monospace,Consolas,monospace;font-size:16px;letter-spacing:.08em;color:#dbeafe;text-shadow:0 1px 8px rgba(11,35,80,.5)"><i style="flex:none;width:8px;height:8px;border-radius:50%;background:#60a5fa"></i>FREE CHROME EXTENSION · LOCAL-FIRST</div>
      </div>
      ${shot('screenshot-1-capture.png', 'left:628px;top:64px')}
      ${shot('screenshot-5-google-maps.png', 'left:692px;top:356px;box-shadow:0 24px 60px -16px rgba(8,20,62,.55)')}
    </body>`);
  await page.waitForFunction(() => document.fonts.check('96px Instrument') && document.fonts.check('600 41px Outfit'));
  await page.screenshot({ path: path.join(OUT, 'screenshot-3-overview.png') });
});

test('promo tile 440×280', async ({ context }) => {
  // Dark, so it stands out on the store's light pages; one headline and two tags, legible at half size.
  // The background is the website hero's grainy navy gradient (store-assets/gradient.webp).
  const gradient = readFileSync(path.join(OUT, 'gradient.webp')).toString('base64');
  const capsules = `<rect x="88" y="67" width="110" height="34" rx="17" opacity=".45"/><rect x="57" y="111" width="140" height="34" rx="17"/><rect x="71" y="155" width="96" height="34" rx="17" opacity=".72"/>`;
  const inter = readFileSync(path.resolve('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')).toString('base64');
  const outfit = readFileSync(path.resolve('assets/fonts/outfit-600.woff2')).toString('base64');
  const tag = (text: string) =>
    `<span style="font-size:12.5px;font-weight:600;color:#fff;padding:6px 11px;border-radius:2px;background:rgba(255,255,255,.12);box-shadow:inset 0 0 0 1px rgba(255,255,255,.4)">${text}</span>`;
  const page = await context.newPage();
  await page.setViewportSize({ width: 440, height: 280 });
  await page.setContent(`
    <style>@font-face{font-family:Inter;src:url(data:font/woff2;base64,${inter}) format('woff2');font-weight:100 900}@font-face{font-family:Outfit;src:url(data:font/woff2;base64,${outfit}) format('woff2');font-weight:600}</style>
    <body style="margin:0;width:440px;height:280px;overflow:hidden;position:relative;font-family:Inter,sans-serif;color:#fff;background:#0b2350 url(data:image/webp;base64,${gradient}) 0 0/190% auto no-repeat">
      <div style="position:absolute;inset:0;padding:0 34px;display:flex;flex-direction:column;justify-content:center">
        <div style="display:flex;align-items:center;gap:11px">
          <div style="width:36px;height:36px;border-radius:2px;background:#2563eb;display:flex;align-items:center;justify-content:center">
            <svg width="22" height="19" viewBox="57 67 141 122" fill="#fff">${capsules}</svg>
          </div>
          <span style="font-family:Outfit,Inter,sans-serif;font-size:24px;font-weight:600;letter-spacing:-.02em">Leadlet</span>
        </div>
        <div style="margin-top:22px;font-size:29px;font-weight:750;line-height:1.1;letter-spacing:-.025em">Capture business leads<br><span style="color:#60a5fa">in one click.</span></div>
        <div style="margin-top:18px;display:flex;gap:8px">${tag('Websites')}${tag('Google Maps')}</div>
      </div>
    </body>`);
  await page.waitForFunction(() => document.fonts.check('750 29px Inter') && document.fonts.check('600 24px Outfit'));
  await page.screenshot({ path: path.join(OUT, 'promo-small-440x280.png') });
});
