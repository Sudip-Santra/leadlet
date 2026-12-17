# CLAUDE.md

Leadlet is a local-first Chrome MV3 extension. A user clicks it on a business website, it pulls out the public contact details, the user edits them, and the record is saved to IndexedDB. A dashboard tab manages the saved leads. The full spec is in [PROJECT.md](PROJECT.md). This file holds the engineering rules. When the two disagree, PROJECT.md wins; update this file to match.

## Stack

WXT (MV3) · React · strict TypeScript · Tailwind + shadcn/ui · Lucide · Dexie (IndexedDB) · Valibot · libphonenumber-js (min metadata) · Vitest + fake-indexeddb + happy-dom · Playwright (Chromium, persistent context) · pnpm.

## Commands

```sh
pnpm dev          # WXT dev build with HMR (loads a dev Chrome profile)
pnpm build        # production MV3 build -> .output/chrome-mv3
pnpm zip          # packaged zip for the Chrome Web Store
pnpm typecheck    # TypeScript 7 tsc --noEmit (the typescript-7 package)
pnpm lint         # ESLint (type-aware; also bans dangerouslySetInnerHTML and native <select>)
pnpm test         # Vitest unit tests (tests/unit)
pnpm test:e2e     # Playwright extension tests (needs `pnpm build` first)
pnpm test:perf    # PROJECT.md §14 measurements (needs `pnpm build` first) -> test-results/perf.json
```

Before calling a task done, run `pnpm typecheck && pnpm lint && pnpm test && pnpm build`. If you touched capture, popup or dashboard flows, also run `pnpm test:e2e`. If you touched queries, the leads table or the extractor, run `pnpm test:perf` and update [docs/performance.md](docs/performance.md) when the numbers move. To load the build by hand: chrome://extensions → Developer mode → Load unpacked → `.output/chrome-mv3`.

## Never do these

- **No network calls to anything we own or any third party.** No backend, analytics, telemetry, remote error reporting, AI APIs or remotely hosted code. The only network requests allowed are the same-origin page fetches in the deeper scan.
- **Never make up data.** If a field isn't found, it stays empty. Don't guess country codes, social profiles or industries.
- **Never save raw HTML, screenshots, page text, confidence scores or source evidence.** Only the `Lead` fields get stored.
- **Nothing scans unless the user clicks.** No content scripts declared in the manifest, no background crawling, no polling.
- **No new permissions** beyond `activeTab` and `scripting` unless PROJECT.md is updated first. No `host_permissions`, `tabs`, `downloads`, `storage`, `webRequest` or `history`.
- **No `dangerouslySetInnerHTML`.** Fetched HTML is only ever parsed with `DOMParser`; it is never inserted into extension UI. Links must be `http(s)` only, with `rel="noopener noreferrer"`.
- **No external messaging** (`externally_connectable`, `onMessageExternal`). Check the type, sender and payload of every runtime message.

## Architecture

```
popup (extension page)  --executeScript-->  injected extractor (active tab, isolated world)
   |                    --executeScript-->  maps-extractor (Google Maps tabs only; reads the open business, no requests)
   | scan coordinator                          reads live DOM; deep scan fetches <=3 same-origin pages
   | editable preview                          and parses them with DOMParser; returns bounded candidates
   v
features/leads/repository.ts  --Dexie-->  IndexedDB "Leadlet"  <--  dashboard (extension page)
```

- **The popup opens fast and at a fixed size.**
  - `main.tsx` paints the frame and the scanning skeleton (`Shell.tsx`) from a small first chunk.
  - At the same time, `early.ts` finds the tab and starts the quick scan (`features/capture/inject.ts`).
  - `App.tsx` and its heavy code (database, form, ranking) load in parallel and then take over.
  - Keep `Shell.tsx`, `early.ts` and `inject.ts` free of Dexie, Valibot and the form.
  - Don't use React `lazy`/Suspense for this swap, because React delays the reveal by ~300 ms.
  - Supported pages render at 600px tall (Chrome's popup maximum) and scroll inside, so the popup never resizes.
- **The popup coordinates scans.** If the popup closes, the scan is dropped; that's acceptable. The background service worker does almost nothing in MVP, so don't move scan logic into it. It has no DOMParser and can be shut down at any moment.
- **The injected extractor** is a self-contained bundled script, injected with `chrome.scripting.executeScript({ files })`. It must not depend on closures or imports from the popup. It returns plain, serializable candidate objects.
- **Google Maps mode** (PROJECT.md §3.3, §9.9): on `google.<tld>/maps` tabs, `early.ts` injects `/maps-extractor.js` (`entrypoints/maps-extractor.ts` → `features/capture/maps/extract-maps.ts`) instead of the website extractor, and `App.tsx` renders `MapsCapture.tsx`: the one business open in Maps' details panel in the usual form, or a how-to when none is open. One business at a time, never the results list. The reader never scrolls, clicks, follows links or fetches. Its output is re-validated in `features/capture/maps/places.ts`. Maps class names change; identity relies on the place link's feature ID, and class-based lookups only add category and phone.
- **The repository is the only code that touches Dexie.** UI code, the extractor and the export code call repository methods. Content scripts and injected code never touch the database.
- Folder layout: `entrypoints/` (background, popup, dashboard, and `extractor.ts`: the unlisted script injected as `/extractor.js`), `features/{capture,leads,export}`, `lib/` (db, messaging, urls, socials), `constants/` (industries, statuses), `components/{ui,capture,leads}`, `tests/{fixtures,unit,e2e}`.

## Data model rules

```ts
leads: '++id, &siteKey, nameLower, createdAt, updatedAt, [status+createdAt], [industry+createdAt]'
```

Database version 2 (indexes unchanged): `website` became optional and `mapsUrl` was added. A lead needs a `website`, a `mapsUrl`, or both.

- `siteKey` decides whether two records are the same site. It's the lowercase hostname with one leading `www.` removed, and no scheme, port or path. So `http://www.acme.com` and `https://acme.com` give the same key, while `shop.acme.com` gives a different one. It's the only unique index. When an insert fails with `ConstraintError`, show "Already saved". A lead without a website is keyed `maps:<cid>` from its `mapsUrl`; when a website is present, the website decides identity.
- `mapsUrl` is always the canonical `https://maps.google.com/?cid=<decimal>` (`normalizeMapsUrl` in `lib/urls.ts`, derived from the `!1s0x…:0x…` feature ID). Short `maps.app.goo.gl` links are rejected: resolving them would need a request.
- `website` is the normalized origin users see. Only `http(s)` is allowed; no query, fragment or trailing slash.
- Only the repository computes `nameLower` and `siteKey` and sets `updatedAt`, on every write. UI code never sets them. Backup import recalculates them instead of trusting the file.
- `LeadStatus` is a `const` object (0 New … 5 Not Interested). **Never renumber, reorder or reuse a status value.** Only add new ones at the end.
- `industry` is a fixed `IndustryKey` slug (`interior_design`, …). The display labels live in `constants/industries.ts`. Renaming a key requires a Dexie migration.
- Leave out empty optional fields; don't store `[]` or `""`.
- Every write is checked against a Valibot schema. Any schema change needs a new `db.version(n)` with an upgrade function and a migration test.
- There is **no address field**: postal addresses are neither captured nor stored. A postal address in the page's JSON-LD may only be read during a scan to work out a phone number's country.
- `socials` maps a `SocialPlatform` to a list of canonical profile URLs, at most 3 per platform, and only for the 8 allowlisted platforms. `twitter.com` links are rewritten to `https://x.com/<handle>`. Platform detection lives in `lib/socials.ts` and is shared by the extractor, the form and import validation.

## Extraction rules

- Confidence: **high** = structured data, or a `tel:`/`mailto:` link; **medium** = text in a contact block or footer; **low** = general body text. Confidence and the source page appear only in the preview and are never saved.
- The JSON-LD parser must handle arrays, `@graph` and nested `contactPoint` objects. If JSON is malformed, skip it without failing. Prefer the website's own organization over authors or vendors.
- Phones: convert to E.164 only when the country is reliable (a postal address in the page's JSON-LD, read but never stored; the page locale; or a `+` prefix). **Never assume India.** Keep ambiguous numbers as-is. Reject dates, IDs and postal codes, and keep extensions.
- Emails: strip the query from `mailto:`, decode `[at]`/`[dot]`, and lowercase only the domain. Reject placeholders and asset filenames. Never check whether a mailbox exists.
- Socials are a **primary scan output**. Look in JSON-LD `sameAs` first, then header and footer links, then contact and about pages. Use `lib/socials.ts` to classify links (exact domain or a proper subdomain from the allowlist), canonicalize them and strip tracking parameters. Reject share links, login pages, single posts and platform homepages. Never fetch pages from social platforms. Show each link in the preview with its platform label.
- Industry: if the scores are too close to call, leave it empty.
- Deep scan limits: at most **3 pages**, at most **2 requests at once**, **8 s timeout per page**, **20 s overall**, **1 MB per page** (streamed byte cap), always `credentials: 'omit'`, only `text/html` responses. The final `response.url` must be on the same origin. Keep at most **20 candidates per field**, each at most **500 characters**. Never submit forms or run fetched scripts. When something fails, keep the partial results.
- Pages where scanning isn't supported (`chrome://`, the Web Store, `file:`, other non-http(s) pages) show an explanation and a link to the dashboard.

## Dashboard and export

- Pages of 25 rows, read through indexed queries. Never load the whole table into React state. Use `useLiveQuery` for reactive reads.
- In Chromium, IndexedDB counts and cursors cost one step per record, and each cursor step is a round trip. So rows never wait for a count. Unfiltered views use the whole-store count. Filtered views make one pass that yields both the ordered keys and the total.
- Free-text search and other filters the index can't answer read records in batches of 1,000 (`matchingIds` in the repository), filter in memory, and order the matches by the index's key list. Don't add a per-record cursor `filter()` to the dashboard path. Export may use one.
- CSV columns follow PROJECT.md §12 (a Google Maps column follows Website). Multiple values in one cell are joined with `"; "`. Write a UTF-8 BOM and escape fields per RFC 4180. To block formula injection, prefix any cell starting with `= + - @ \t \r` with `'`; this includes phone numbers. Filename: `leadlet-leads-YYYY-MM-DD.csv`. Download through a Blob URL and an `<a>` element, then revoke the URL.
- JSON backup: `{"format":"leadlet-backup","version":2,"exportedAt":…,"leads":[…]}`. Restore reads versions 1 and 2, rejects files over 25 MB and unknown versions, validates every record, writes everything in a single transaction, and rolls back the whole restore if anything fails. Merge modes: skip existing (the default), replace if newer (compared by `updatedAt`), or replace everything (only after a warning).
- Handle `QuotaExceededError` and an unavailable database by showing an error. Never report success before the transaction has committed.

## Testing

- Unit tests sit next to the area they cover in `tests/unit/`. The extractors are tested against local HTML fixtures in `tests/fixtures/` and **never against live websites**.
- Repository tests run on `fake-indexeddb`. They cover the derived fields, `updatedAt`, duplicate `ConstraintError` and migrations.
- Changes to URL normalization or `siteKey` need tests for: `http` vs `https`, `www` vs no `www`, other subdomains, ports, IDN hosts and IP addresses.
- E2E tests load `.output/chrome-mv3` in a persistent Chromium context (`tests/e2e/fixtures.ts`). Automation can't click the toolbar icon, so `activeTab` is never granted there: the capture flow is covered by fixture unit tests, while E2E covers the dashboard, the popup's unsupported state and the manifest rules.

## Conventions

- Strict TypeScript: no `any`, and no non-null `!` except on the Dexie table declarations.
- Two TypeScript versions on purpose: `pnpm typecheck` runs **TypeScript 7** (`typescript-7`, an npm alias), while `typescript` stays on **6.0** because typescript-eslint doesn't support 7 yet. Code must pass both. When typescript-eslint supports 7, set `typescript` to 7, drop the alias and the Dependabot ignore rule.
- Prefer small pure functions in `features/capture/extractors/*` that take a `Document` or string, so they're easy to test without the browser.
- Don't add state-management libraries. React state plus Dexie live queries is enough.
- Keep dependencies few. Ask before adding a runtime dependency that isn't in the stack list above.
- UI: slate neutrals plus a user-chosen accent, minimal animation, and statuses never shown by color alone (always include a label).

## Design system

- Tokens live in [assets/styles/globals.css](assets/styles/globals.css): CSS variables in `:root` and `.dark`, mapped to Tailwind with `@theme inline`. Use the semantic classes (`bg-primary`, `text-muted-foreground`, `border-border`, `bg-surface`). **Never hard-code hex colors or Tailwind palette colors** (`blue-600`, …) in components. The only exception is the fixed status dot colors in `constants/statuses.ts`.
- **The accent is set by the user.** The default is `#2563eb`. `lib/theme.ts` sets `--accent` and `--accent-fg` at runtime; `--accent-fg` is white or near-black, whichever has more contrast. The hover, subtle and ring shades are calculated from the accent with `color-mix`. Text on an accent background always uses `text-primary-foreground`.
- Dark mode uses neutral greys with a `#1a1a1a` page background. Scrollbars are 4px thumbs styled with `::-webkit-scrollbar` only; don't set `scrollbar-width` or `scrollbar-color`, because Chrome then ignores the webkit styles.
- Logo: the "Stream" mark, three capsules in motion. It is abstract, with no letters, and its tones come from opacity so it works in any accent. The vector masters are in `assets/brand/`: the mark, the icon tile, and a heavier 16-32px version with thicker bars and wider gaps. In the UI, use `<Logo>`, `<LogoMark>` or `<Mark>` from `components/brand/logo.tsx`; the tile has **2px** corners and follows the user's accent. The toolbar icons `public/icon/{16,32,48,128}.png` are rendered from the masters in the default blue. Re-render them whenever a master changes.
- Adding and editing leads happens in `Sheet` (`components/ui/sheet.tsx`, a right-side drawer built on Radix Dialog), using `LeadFormFields` from `components/leads/lead-form.tsx`. The popup uses the same form component. Viewing a lead uses the read-only `LeadViewSheet` (`components/leads/lead-view-sheet.tsx`). Clicking empty space in a dashboard row, the lead name, the row's ⋯ menu (View, Edit, Delete) or the `#/?lead=<id>` deep link opens it. Deleting always goes through a confirmation dialog.
- Theme preferences (`{accent, mode}`) are saved in **localStorage** under `leadlet:theme`. That needs no permission, can be read before the first paint, and stays in sync across pages through the `storage` event. Each entrypoint renders through `mount()` from `lib/mount.tsx`, which applies the theme before React renders.
- Size and shape: **2px radius everywhere**: buttons, inputs, dropdowns, menus, cards, badges and the logo tile (`rounded-control`, `rounded-box`, `rounded-card`, `rounded-item`; plain `rounded` is 2px too). Never add a larger radius. Controls are slim. Buttons are 30px tall by default (`md`), with `sm` 26px and `xs` 22px. Inputs and select triggers are 32px, and menu rows are 30px. Focus rings are 2px. Control text is 12.5px; secondary text is 12px or 11.5px. Font: Inter Variable, bundled locally through `@fontsource-variable/inter`. The "Leadlet" wordmark alone uses Outfit SemiBold (`font-brand`, bundled as `assets/fonts/outfit-600.woff2`); the landing page and promo tile use it too.
- Build on the primitives in `components/ui/` (`Button`, `Input`, `Textarea`, `Select`, `Combobox`, `Field`, `Badge`) rather than styling elements one at a time. `Select` mounts its option list only while open, so it is cheap to render in every table row. **Never use a native `<select>`.** Use `Select` (Radix) for short fixed lists and `Combobox` (searchable, built on Radix Popover) for long ones such as industry. Shared option lists live in `components/leads/options.tsx`.
