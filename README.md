<p align="center">
  <img src="assets/brand/leadlet-icon.svg" width="72" height="72" alt="Leadlet logo">
</p>

<h1 align="center">Leadlet</h1>

<p align="center">
  <strong>Your leads, one click away.</strong><br>
  A Chrome extension that captures a business's name, phone numbers, emails and social profiles from its website in one click.<br>
  Local-first: no account, no server, no tracking.
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/leadlet/oclmnlflpieiibhmcckhckcapfbcinap?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=leadlet"><strong>Add to Chrome</strong></a> ·
  <a href="https://leadlet.cloud"><strong>Website</strong></a> ·
  <a href="https://leadlet.cloud/privacy"><strong>Privacy policy</strong></a> ·
  <a href="#screenshots"><strong>Screenshots</strong></a> ·
  <a href="#4-local-setup-step-by-step"><strong>Run it locally</strong></a> ·
  <a href="CONTRIBUTING.md"><strong>Contribute</strong></a>
</p>

<p align="center">
  <img alt="Chrome extension, Manifest V3" src="https://img.shields.io/badge/Chrome-Manifest%20V3-2563eb">
  <a href="https://chromewebstore.google.com/detail/leadlet/oclmnlflpieiibhmcckhckcapfbcinap?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=leadlet"><img alt="Available on the Chrome Web Store" src="https://img.shields.io/badge/Chrome%20Web%20Store-available-2563eb"></a>
  <img alt="Local-first" src="https://img.shields.io/badge/data-local--first-1e40af">
  <img alt="Two permissions" src="https://img.shields.io/badge/permissions-2-0f172a">
  <img alt="React 19 and TypeScript" src="https://img.shields.io/badge/React%2019-TypeScript-1e3a8a">
  <img alt="No backend" src="https://img.shields.io/badge/backend-none-334155">
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-16a34a"></a>
  <a href="https://github.com/Sudip-Santra/leadlet/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/Sudip-Santra/leadlet/actions/workflows/ci.yml/badge.svg"></a>
  <a href="CONTRIBUTING.md"><img alt="PRs welcome" src="https://img.shields.io/badge/PRs-welcome-2563eb"></a>
</p>

<p align="center">
  <img src="store-assets/screenshot-3-overview.png" alt="Leadlet - Your leads, one click away. The popup capturing a business from its website and from Google Maps" width="100%">
</p>

---

## Why Leadlet

Open a business's website, click Leadlet, check the details, save. **The lead is in your list in seconds.**

| | |
|---|---|
| ⚡ **One click captures everything** | Business name, every phone number, every email and each social profile, found in a single pass and dropped into an editable form. |
| 🔎 **A deeper scan when you want it** | **Scan contact pages** reads up to three more pages on the same site (Contact, About) for details the home page doesn't show. |
| 🚫 **Never guesses** | If a detail isn't on the site, the field stays empty. Phone numbers become international only when the country is clear. |
| 🔗 **Real social profiles** | Instagram, Facebook, LinkedIn, X, YouTube, WhatsApp, Pinterest and TikTok. Share buttons, login pages and single posts are ignored. |
| 🗂️ **Every lead in one place** | A dashboard with search, status and industry filters, and a status on every lead from New to Converted. |
| 🔒 **Your data stays with you** | Leads live in your browser's own database. No account, no server, no analytics. Just two permissions. |

### What it captures

| Field | Notes |
|---|---|
| **Business name** | From structured data, the site name or the page title. Other names it found are offered as alternatives |
| **Website** | The site's address, cleaned up (`https://acme.com`) |
| **Phone numbers** | All of them, with extensions kept. International format (`+44…`) only when the country is certain |
| **Email addresses** | All of them, including `name [at] domain [dot] com` style. Placeholders and image file names are skipped |
| **Social profiles** | Up to 3 per network, 8 networks, as clean profile links (`twitter.com` links become `x.com`) |
| **Industry** | A best guess from 16 industries, left empty when it's too close to call |

Postal addresses are **not** captured or stored.

---

## Screenshots

> The business below, Sudip Studio, is made up. Its website is `.example` and its phone numbers are from a range reserved for fiction.

### Capture
Click Leadlet on a business website. Everything it found appears in a form you can edit, with how sure it is about each value.

<img src="store-assets/screenshot-1-capture.png" alt="The Leadlet popup open on a business website, showing the name, phones, emails and social profiles it found" width="100%">

### Google Maps
Open a business on Google Maps and click Leadlet. The business you have open fills the same form, even when it has no website.

<img src="store-assets/screenshot-5-google-maps.png" alt="The Leadlet popup on Google Maps, filled in from the business open in the details panel: name, phone, website, Maps link and industry" width="100%">

### Dashboard
Every saved lead in one table: search, filter by status or industry, and change a status right in the row.

<img src="store-assets/screenshot-2-dashboard.png" alt="The Leadlet dashboard: a table of saved leads with phone, email, social profiles, industry, status and date added" width="100%">

### Export and backup
Download a CSV for Excel, Google Sheets or your CRM, or a full JSON backup you can restore later.

<img src="store-assets/screenshot-4-settings.png" alt="Settings with storage, CSV export, JSON backup, restore and clear all" width="100%">

---

## About this repository

This is the **Leadlet Chrome extension**. The marketing website, [leadlet.cloud](https://leadlet.cloud), lives in a separate repository: [leadlet-landing](https://github.com/Sudip-Santra/leadlet-landing).

Leadlet is a **personal lead register**, not a lead-generation service, a bulk scraper or a CRM. It saves one business at a time, the one whose website you're looking at, and only what that site makes public.

The full product specification is [PROJECT.md](PROJECT.md). The engineering rules are [CLAUDE.md](CLAUDE.md). When the two disagree, PROJECT.md wins.

---

## Contents

1. [What the extension does](#1-what-the-extension-does)
2. [Tech stack and rules](#2-tech-stack-and-rules)
3. [Folder structure](#3-folder-structure)
4. [Local setup (step by step)](#4-local-setup-step-by-step)
5. [All commands](#5-all-commands)
6. [Using the extension](#6-using-the-extension)
7. [How capture works](#7-how-capture-works)
8. [Data and storage](#8-data-and-storage)
9. [Export and backup](#9-export-and-backup)
10. [Privacy, permissions and security](#10-privacy-permissions-and-security)
11. [Performance](#11-performance)
12. [Tests](#12-tests)
13. [Releasing to the Chrome Web Store](#13-releasing-to-the-chrome-web-store)
14. [Making changes (checklists)](#14-making-changes-checklists)
15. [Troubleshooting](#15-troubleshooting)
16. [Contributing](#16-contributing)

---

## 1. What the extension does

- **Popup (the toolbar button)**: click it on any business website. It scans the page, shows what it found in an editable form, and saves the lead with **Add to Leads**. If the site is already saved, it shows that lead instead, where you can set its status, open it, or rescan and merge anything new.
- **Deeper scan**: **Scan contact pages** reads up to 3 more same-site pages (Contact, About and similar) and adds what they have.
- **Dashboard**: a full-page tab with every lead. Search by name, website, email or phone; filter by status and industry; sort; 25 rows per page. Each row has a status selector and a **⋯** menu (View, Edit, Delete). Leads open in a side panel; `#/?lead=<id>` links straight to one.
- **Statuses**: New, Contacted, Follow-up, Interested, Converted, Not Interested. Always shown with a label, never by colour alone.
- **Settings**: accent colour, storage used, CSV export, JSON backup and restore, and **Clear all data**. The light / dark / system switch is at the top right of the dashboard.

That's intentionally all. There are no accounts, no sync, no outreach automation and no bulk scraping.

---

## 2. Tech stack and rules

| Part | Choice |
|---|---|
| Extension framework | **WXT** (Manifest V3) |
| UI | **React 19**, strict **TypeScript** (type-checked with TypeScript 7; ESLint and editors use 6.0, see `package.json`) |
| Styling | **Tailwind CSS 4** + shadcn/ui-style primitives on **Radix** (Dialog, Popover, Select) |
| Icons | **Lucide** |
| Database | **IndexedDB** via **Dexie** (`useLiveQuery` for live reads) |
| Validation | **Valibot** (every write is checked) |
| Phone numbers | **libphonenumber-js** (min metadata) |
| Font | Inter Variable, bundled locally (`@fontsource-variable/inter`) |
| Tests | **Vitest** + fake-indexeddb + happy-dom (unit), **Playwright** with Chromium (end-to-end, performance, store screenshots) |
| Package manager | **pnpm** |

House rules (see [CLAUDE.md](CLAUDE.md) for all of them):

- **No network calls** to anything we own or to any third party. The only requests are the same-origin page fetches of the deeper scan.
- **Never make up data.** A field that isn't found stays empty.
- **Never save** raw HTML, screenshots, page text, confidence scores or where a value was found.
- **Nothing scans until the user clicks.** No content scripts in the manifest, no background crawling.
- **Only `activeTab` and `scripting`.** No new permissions unless PROJECT.md is updated first.
- **No `dangerouslySetInnerHTML`**, no native `<select>`, `http(s)` links only.
- Design: slate neutrals plus a user-chosen accent (default `#2563eb`), **2px corners everywhere**, slim controls, minimal animation.

---

## 3. Folder structure

```
leadlet/
├── entrypoints/
│   ├── background.ts             service worker (does almost nothing on purpose)
│   ├── extractor.ts              the scanner injected into the page as /extractor.js
│   ├── popup/
│   │   ├── main.tsx · early.ts   paints the frame and starts the scan straight away
│   │   ├── Shell.tsx             scanning skeleton (small first chunk, no Dexie/Valibot)
│   │   ├── App.tsx               the editable preview and Add to Leads
│   │   └── ExistingLead.tsx      "Saved to Leads" view for a site you already saved
│   └── dashboard/
│       ├── App.tsx               Leads and Settings tabs
│       ├── LeadsView.tsx         table, search, filters, paging, row menu
│       ├── SettingsView.tsx      appearance, storage, export, backup, clear all
│       └── DataSection.tsx       CSV export, JSON backup and restore
├── features/
│   ├── capture/
│   │   ├── extractors/           pure functions: jsonld, dom, name, phones, emails, industry
│   │   ├── extract-page.ts       runs every extractor over one document
│   │   ├── discover-pages.ts     finds the Contact/About pages for the deeper scan
│   │   ├── fetch-pages.ts        bounded same-origin fetches (limits in section 7)
│   │   ├── rank.ts · compare.ts  ranks candidates; diffs a rescan against the saved lead
│   │   ├── prefill.ts            turns candidates into form values
│   │   ├── inject.ts · protocol.ts · scan-coordinator.ts   popup ↔ page messaging
│   │   └── types.ts
│   ├── leads/
│   │   ├── repository.ts         the only code that touches Dexie
│   │   ├── validation.ts         Valibot schemas
│   │   ├── hooks.ts · types.ts
│   └── export/                   csv.ts, backup.ts, actions.ts
├── lib/
│   ├── db.ts                     Dexie database "Leadlet" and its versions
│   ├── urls.ts                   website normalisation and siteKey
│   ├── socials.ts                social network detection and clean profile links
│   ├── theme.ts · mount.tsx      accent colour and light/dark before first paint
│   └── download.ts · utils.ts
├── components/
│   ├── ui/                       Button, Input, Select, Combobox, Sheet, Menu, Badge, dialogs…
│   ├── leads/                    lead form, edit sheet, read-only view sheet, status badge, options
│   ├── capture/                  multi-value inputs, confidence and source labels
│   ├── theme/                    accent picker, theme provider
│   └── brand/logo.tsx            <Logo>, <LogoMark>, <Mark>
├── constants/                    industries.ts, statuses.ts
├── assets/
│   ├── brand/                    logo masters (SVG): mark, icon tile, small-size icon
│   └── styles/globals.css        design tokens (CSS variables) mapped to Tailwind
├── public/icon/                  toolbar icons 16, 32, 48, 128 px
├── store-assets/                 Chrome Web Store screenshots, promo tile and the demo site they use
├── tests/
│   ├── unit/                     Vitest
│   ├── e2e/                      Playwright, loads the built extension
│   ├── perf/                     performance benchmarks
│   ├── store/                    renders the store screenshots
│   └── fixtures/                 local HTML pages the extractors are tested on
├── docs/
│   ├── privacy-policy.md
│   └── performance.md            measured numbers and what they changed
├── PROJECT.md                    full product specification
├── CLAUDE.md                     engineering rules
├── CHROMEWEBSTORE.md             store listing text, permission justifications, version history
└── wxt.config.ts                 manifest (name, permissions) and build config
```

Not in git: `node_modules/`, `.output/` (builds), `.wxt/` (generated files and the dev Chrome profile), `test-results/`, `*.zip`.

---

## 4. Local setup (step by step)

### What you need

- **Node.js 22 or newer**
- **pnpm 10** (`npm install -g pnpm`, or `corepack enable`)
- **Google Chrome** (or any Chromium browser) to load the extension
- **Git**

### Steps

```bash
# 1. Get the code
git clone https://github.com/Sudip-Santra/leadlet.git
cd leadlet

# 2. Install packages (also generates WXT's types)
pnpm install

# 3. Run it in development mode
pnpm dev
```

`pnpm dev` opens a separate Chrome window with Leadlet already loaded and hot reload on. That window uses its own profile in `.wxt/chrome-data`, so leads you save there survive restarts.

### Load it into your own Chrome

```bash
pnpm build
```

Then in Chrome: `chrome://extensions` → turn on **Developer mode** → **Load unpacked** → choose `.output/chrome-mv3`. Pin Leadlet from the puzzle-piece menu so the button is always in the toolbar. After every new build, click the reload icon on Leadlet's card.

---

## 5. All commands

| Command | What it does |
|---|---|
| `pnpm dev` | Development build with hot reload, in its own Chrome window |
| `pnpm build` | Production build → `.output/chrome-mv3` |
| `pnpm zip` | Packaged zip for the Chrome Web Store → `.output/` |
| `pnpm typecheck` | TypeScript 7 check (`tsc --noEmit`, from the `typescript-7` package) |
| `pnpm lint` | ESLint (type-aware; also bans `dangerouslySetInnerHTML` and native `<select>`) |
| `pnpm test` | Unit tests (Vitest) |
| `pnpm test:e2e` | End-to-end tests on the built extension (run `pnpm build` first) |
| `pnpm test:perf` | Performance measurements → `test-results/perf.json` (run `pnpm build` first) |
| `pnpm store:screenshots` | Renders the Chrome Web Store screenshots and promo tile into `store-assets/` (run `pnpm build` first) |

Before calling any change done:

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build
```

Also run `pnpm test:e2e` if you touched the popup, capture or dashboard, and `pnpm test:perf` if you touched queries, the leads table or the extractor.

---

## 6. Using the extension

### Capture a lead

1. Open a business's website.
2. Click **Leadlet** in the toolbar. The popup opens at once and scans the page.
3. Check the form. Each value shows how sure Leadlet is (**High** for structured data or a `tel:`/`mailto:` link, **Medium** for a contact block or footer, **Low** for general text). Remove anything wrong, add anything missing.
4. Optional: **Scan contact pages** to read the site's Contact and About pages too.
5. **Add to Leads**. The popup switches to **Saved to Leads**, where you can set a status or open the lead.

Clicking Leadlet again on a site you already saved shows that lead. **Rescan** compares the page with what you saved and lets you add what's new.

### Pages that can't be scanned

`chrome://` pages, the Chrome Web Store, local files and other non-web pages. Leadlet says so and links to the dashboard.

### Manage leads

Open the dashboard from the popup. Click a row (or its name) to view a lead, use the status selector in the row, or the **⋯** menu for View, Edit and Delete. Deleting always asks first.

---

## 7. How capture works

```
popup (extension page)  --executeScript-->  extractor (in the page, isolated world)
   | scan coordinator                          reads the live page; the deeper scan fetches
   | editable preview                          ≤3 same-site pages and parses them with DOMParser
   v
features/leads/repository.ts  --Dexie-->  IndexedDB "Leadlet"  <--  dashboard (extension page)
```

- **Where it looks**: JSON-LD structured data first (including `@graph`, arrays and nested `contactPoint`), then `tel:` and `mailto:` links, then contact blocks and the footer, then the rest of the page. Malformed JSON is skipped, and the site's own organisation wins over authors or vendors.
- **Phones**: converted to international (E.164) format only when the country is reliable: a `+` prefix, the page's language, or a postal address in its structured data (read only to find the country, never stored). **It never assumes a country.** Dates, IDs and postcodes are rejected; extensions are kept.
- **Emails**: `mailto:` queries removed, `[at]` / `[dot]` decoded, only the domain lowercased. Placeholders and asset file names are rejected. Mailboxes are never checked.
- **Socials**: `sameAs` in structured data first, then header and footer links, then the contact and about pages. Only real profiles on the 8 networks are kept, at most 3 each, with tracking parameters removed. Social sites are never fetched.
- **Industry**: scored from the page's words; left empty when the top scores are too close.
- **Deeper scan limits**: at most **3 pages**, **2 at a time**, **8 s per page**, **20 s overall**, **1 MB per page**, `credentials: 'omit'`, HTML only, and the final address must be on the same site. At most 20 candidates per field, 500 characters each. Forms are never submitted and fetched scripts never run. If something fails, the partial results are kept.

---

## 8. Data and storage

Everything is stored in your browser profile, in an IndexedDB database called **Leadlet**:

```ts
leads: '++id, &siteKey, nameLower, createdAt, updatedAt, [status+createdAt], [industry+createdAt]'
```

| Field | Holds |
|---|---|
| `name` | Business name |
| `website` | Clean address, `http(s)` only, no path, query or trailing slash |
| `siteKey` | What makes two records the same site: lowercase host without `www.` (`https://www.acme.com` = `http://acme.com`, but `shop.acme.com` is different). The only unique index |
| `phones`, `emails` | Lists, left out when empty |
| `socials` | Network → up to 3 profile links |
| `industry` | One of 16 fixed keys (`interior_design`, `food_beverage`…), labels in `constants/industries.ts` |
| `status` | 0 New · 1 Contacted · 2 Follow-up · 3 Interested · 4 Converted · 5 Not Interested |
| `createdAt`, `updatedAt` | Timestamps; `updatedAt` is set by the repository on every write |

- Only the repository computes `siteKey` and `nameLower` and sets `updatedAt`. Saving a site that's already there shows **Already saved**.
- **Status numbers are never renumbered or reused**; new ones only go at the end.
- Any schema change needs a new `db.version(n)` with an upgrade function and a migration test.
- About **415 bytes per lead**: 10,000 leads take about 4 MB.
- Theme preferences (`{accent, mode}`) are in `localStorage` under `leadlet:theme`.

---

## 9. Export and backup

### CSV (for Excel, Google Sheets and CRMs)

Columns: Client Name, Website, Phone Numbers, Email Addresses, Industry, Instagram, Facebook, LinkedIn, X, YouTube, WhatsApp, Pinterest, TikTok, Status, Date Added. Several values in one cell are joined with `"; "`. UTF-8 with BOM, escaped per RFC 4180, and any cell starting with `= + - @`, tab or return gets a leading `'` to block formula injection. File name: `leadlet-leads-YYYY-MM-DD.csv`.

### JSON backup and restore

```json
{"format":"leadlet-backup","version":1,"exportedAt":1796601600000,"leads":[]}
```

Restore rejects files over 25 MB and unknown versions, checks every record, recalculates `siteKey` and `nameLower`, and writes everything in **one transaction**: if anything fails, nothing changes. Three modes: **skip existing** (default), **replace if newer** (by `updatedAt`), or **replace everything** (after a warning).

Backups contain contact details in plain text, so keep them somewhere safe.

---

## 10. Privacy, permissions and security

| Permission | Why |
|---|---|
| `activeTab` | Read the tab you clicked Leadlet on, only after you click, only that tab |
| `scripting` | Run the scanner in that tab |

No `host_permissions`, `tabs`, `storage`, `downloads`, `webRequest` or `history`. No content scripts in the manifest.

- **No backend, accounts, analytics, telemetry or remote error reporting.** Nothing is sent to the developer or anyone else.
- Page content is processed in memory during a scan and thrown away. Only the lead fields are saved.
- Fetched pages are parsed with `DOMParser` and never inserted into the extension's UI. All text is rendered through React's escaping.
- Every runtime message is checked for type, sender and payload. No external messaging (`externally_connectable`, `onMessageExternal`).
- Data isn't encrypted by Leadlet beyond your OS and browser profile.

The full policy: [docs/privacy-policy.md](docs/privacy-policy.md), also at [leadlet.cloud/privacy](https://leadlet.cloud/privacy).

---

## 11. Performance

Measured on the production build (medians of 5 runs). Details and method: [docs/performance.md](docs/performance.md).

| Metric | Target | Measured |
|---|---|---|
| Scan of a business page | < 1 s | **2 ms** |
| Scan of a 595 KB noisy page | < 1 s | **151 ms** |
| Deeper scan, 2 pages (excluding network) | ≤ 20 s | **14 ms** |
| Dashboard first page with 10,000 leads | < 500 ms | **330-400 ms** |
| Save one lead with 10,000 stored | < 200 ms | **17 ms** to commit, **40 ms** to close the sheet |

The popup opens at a fixed size and paints its frame and scanning skeleton from a small first chunk while the scan is already running. The dashboard never waits for a count before showing rows.

---

## 12. Tests

```bash
pnpm test                 # unit tests
pnpm build && pnpm test:e2e
```

| File | Covers |
|---|---|
| `unit/extract.test.ts` | Every extractor against the HTML fixtures: names, phones, emails, socials, industry, malformed JSON-LD |
| `unit/fetch-pages.test.ts` | Deeper-scan limits: page count, timeouts, size cap, same-origin redirects |
| `unit/urls.test.ts` | `siteKey`: http/https and www/non-www give the same key; only one leading `www.` is removed |
| `unit/socials.test.ts` | Network detection, clean profile links, rejected share/login/post links |
| `unit/repository.test.ts` | Derived fields, `updatedAt`, duplicates (`ConstraintError`), migrations (fake-indexeddb) |
| `unit/export.test.ts` | CSV escaping and formula injection, backup validation and restore modes |
| `unit/prefill.test.ts`, `unit/compare.test.ts` | Form prefill; rescan diff against a saved lead |
| `e2e/dashboard.spec.ts`, `e2e/data.spec.ts` | Dashboard, filters, view/edit/delete, export, backup and restore in a real Chromium |
| `e2e/extension.spec.ts` | Manifest permission rules, the popup's unsupported-page state, and no network requests while idle |

Extractors are tested on local fixtures in `tests/fixtures/`, **never on live websites**. Automation can't click the toolbar button, so the capture flow itself is covered by the fixture tests.

---

## 13. Releasing to the Chrome Web Store

1. Bump `version` in `package.json`.
2. Run the full check: `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:e2e`.
3. If the UI changed: `pnpm store:screenshots` and check `store-assets/`.
4. `pnpm zip` and upload the zip from `.output/` in the Chrome Web Store Developer Dashboard.
5. Listing text, permission justifications, the data-use answers and the version history are in [CHROMEWEBSTORE.md](CHROMEWEBSTORE.md). Add a row to its version history.
6. Updates reach users automatically once approved. The listing is https://chromewebstore.google.com/detail/leadlet/oclmnlflpieiibhmcckhckcapfbcinap, and the website's **Add to Chrome** buttons already point there.

---

## 14. Making changes (checklists)

**New or changed lead field**: update the Valibot schema, add a `db.version(n)` with an upgrade function, add a migration test, update CSV columns and backup validation if needed.

**Touched the extractor**: add or update a fixture in `tests/fixtures/`, extend `extract.test.ts`, run `pnpm test:perf` and update `docs/performance.md` if the numbers move.

**Touched URL normalisation or `siteKey`**: tests for http vs https, www vs no www, other subdomains, ports, IDN hosts and IP addresses.

**New UI**: build on `components/ui/` (`Button`, `Input`, `Select`, `Combobox`, `Sheet`…), use the semantic colour classes (`bg-primary`, `text-muted-foreground`), never hard-coded colours, and 2px corners.

**Changed a logo master** in `assets/brand/`: re-render `public/icon/{16,32,48,128}.png`.

**New permission**: update PROJECT.md first, then `wxt.config.ts`, the privacy policy and CHROMEWEBSTORE.md.

---

## 15. Troubleshooting

| Problem | Fix |
|---|---|
| The Leadlet button does nothing on a page | It's a page that can't be scanned (`chrome://`, the Web Store, a local file). Open a normal website |
| A detail on the site wasn't found | It may be in an image or loaded by scripts after the page opens. Try **Scan contact pages**, or type it in |
| A phone number isn't in `+` format | The country wasn't clear from the page, so it was kept as written. That's on purpose |
| "Already saved" | That site (same `siteKey`) is in your leads. Open it from the popup or the dashboard |
| Changes don't show after `pnpm build` | Click the reload icon on Leadlet's card in `chrome://extensions`, then reopen the popup |
| `pnpm test:e2e` fails at once | Build first: `pnpm build` |
| All leads disappeared | Uninstalling the extension or clearing browser data deletes them. Restore from a JSON backup |

---

## 16. Contributing

Leadlet is open source and contributions are welcome: bug reports, extractor fixes for sites it gets wrong, features, tests and docs.

- Read [CONTRIBUTING.md](CONTRIBUTING.md) for setup, the rules every change must follow and how to open a pull request.
- New here? Try an issue labelled [`good first issue`](https://github.com/Sudip-Santra/leadlet/labels/good%20first%20issue).
- Found a site where Leadlet missed a detail? [Report a bug](https://github.com/Sudip-Santra/leadlet/issues/new?template=bug_report.yml).
- Questions and ideas go in [Discussions](https://github.com/Sudip-Santra/leadlet/discussions).
- Security problems: report them privately, see [SECURITY.md](SECURITY.md).

Everyone taking part follows the [Code of Conduct](CODE_OF_CONDUCT.md).

## License

Leadlet is released under the [MIT License](LICENSE). © 2026 Sudip Santra.

---

<p align="center">
  <img src="assets/brand/leadlet-icon.svg" width="28" height="28" alt=""><br>
  <sub><strong>Leadlet</strong> · Your leads, one click away · <a href="https://leadlet.cloud">leadlet.cloud</a></sub>
</p>
