# CLAUDE.md

Leadlet is a local-first Chrome MV3 extension. A user clicks it on a business website, it pulls out the public contact details, the user edits them, and the record is saved to IndexedDB. A dashboard tab manages the saved leads. The full spec is in [PROJECT.md](PROJECT.md). This file holds the engineering rules. When the two disagree, PROJECT.md wins; update this file to match.

## Stack

WXT (MV3) · React · strict TypeScript · Tailwind + shadcn/ui · Lucide · Dexie (IndexedDB) · Valibot · libphonenumber-js (min metadata) · Vitest + fake-indexeddb + happy-dom · Playwright (Chromium, persistent context) · pnpm.

## Commands

```sh
pnpm dev          # WXT dev build with HMR (loads a dev Chrome profile)
pnpm build        # production MV3 build -> .output/chrome-mv3
pnpm zip          # packaged zip for the Chrome Web Store
pnpm typecheck    # tsc --noEmit
pnpm lint
pnpm test         # Vitest unit tests
pnpm test:e2e     # Playwright extension tests (needs `pnpm build` first)
```

Before calling a task done, run `pnpm typecheck && pnpm lint && pnpm test`. If you touched capture, popup or dashboard flows, also run `pnpm test:e2e`. To load the build by hand: chrome://extensions → Developer mode → Load unpacked → `.output/chrome-mv3`.

## Never do these

- **No network calls to anything we own or any third party.** No backend, analytics, telemetry, remote error reporting, AI APIs or remotely hosted code. The only network requests allowed are the same-origin page fetches in the deeper scan.
- **Never make up data.** If a field isn't found, it stays empty. Don't guess country codes, addresses or industries.
- **Never save raw HTML, screenshots, page text, confidence scores or source evidence.** Only the `Lead` fields get stored.
- **Nothing scans unless the user clicks.** No content scripts declared in the manifest, no background crawling, no polling.
- **No new permissions** beyond `activeTab` and `scripting` unless PROJECT.md is updated first. No `host_permissions`, `tabs`, `downloads`, `storage`, `webRequest` or `history`.
- **No `dangerouslySetInnerHTML`.** Fetched HTML is only ever parsed with `DOMParser`; it is never inserted into extension UI. Links must be `http(s)` only, with `rel="noopener noreferrer"`.
- **No external messaging** (`externally_connectable`, `onMessageExternal`). Check the type, sender and payload of every runtime message.

## Architecture

```
popup (extension page)  --executeScript-->  injected extractor (active tab, isolated world)
   | scan coordinator                          reads live DOM; deep scan fetches <=3 same-origin pages
   | editable preview                          and parses them with DOMParser; returns bounded candidates
   v
features/leads/repository.ts  --Dexie-->  IndexedDB "Leadlet"  <--  dashboard (extension page)
```

- **The popup coordinates scans.** If the popup closes, the scan is dropped; that's acceptable. The background service worker does almost nothing in MVP, so don't move scan logic into it. It has no DOMParser and can be shut down at any moment.
- **The injected extractor** is a self-contained bundled script, injected with `chrome.scripting.executeScript({ files })`. It must not depend on closures or imports from the popup. It returns plain, serializable candidate objects.
- **The repository is the only code that touches Dexie.** UI code, the extractor and the export code call repository methods. Content scripts and injected code never touch the database.
- Folder layout: `entrypoints/` (background, popup, dashboard), `features/{capture,leads,export}`, `lib/` (db, messaging, urls), `constants/` (industries, statuses), `components/{ui,capture,leads}`, `tests/{fixtures,unit,e2e}`.

## Data model rules

```ts
leads: '++id, &siteKey, nameLower, createdAt, updatedAt, [status+createdAt], [industry+createdAt]'
```

- `siteKey` decides whether two records are the same site. It's the lowercase hostname with one leading `www.` removed, and no scheme, port or path. So `http://www.acme.com` and `https://acme.com` give the same key, while `shop.acme.com` gives a different one. It's the only unique index. When an insert fails with `ConstraintError`, show "Already saved".
- `website` is the normalized origin users see. Only `http(s)` is allowed; no query, fragment or trailing slash.
- Only the repository computes `nameLower` and `siteKey` and sets `updatedAt`, on every write. UI code never sets them. Backup import recalculates them instead of trusting the file.
- `LeadStatus` is a `const` object (0 New … 5 Not Interested). **Never renumber, reorder or reuse a status value.** Only add new ones at the end.
- `industry` is a fixed `IndustryKey` slug (`interior_design`, …). The display labels live in `constants/industries.ts`. Renaming a key requires a Dexie migration.
- Leave out empty optional fields; don't store `[]` or `""`.
- Every write is checked against a Valibot schema. Any schema change needs a new `db.version(n)` with an upgrade function and a migration test.
- Social URLs are stored as full canonical URLs. `twitter.com` links are rewritten to `https://x.com/<handle>`.

## Extraction rules

- Confidence: **high** = structured data, or a `tel:`/`mailto:` link; **medium** = text in a contact block or footer; **low** = general body text. Confidence and the source page appear only in the preview and are never saved.
- The JSON-LD parser must handle arrays, `@graph` and nested `contactPoint` objects. If JSON is malformed, skip it without failing. Prefer the website's own organization over authors or vendors.
- Phones: convert to E.164 only when the country is reliable (an address, the page locale, or a `+` prefix). **Never assume India.** Keep ambiguous numbers as-is. Reject dates, IDs and postal codes, and keep extensions.
- Emails: strip the query from `mailto:`, decode `[at]`/`[dot]`, and lowercase only the domain. Reject placeholders and asset filenames. Never check whether a mailbox exists.
- Socials: match hostnames against an allowlist (exact domain or a proper subdomain). Reject share links, login pages, single posts and platform homepages. Never fetch pages from social platforms.
- Industry: if the scores are too close to call, leave it empty.
- Deep scan limits: at most **3 pages**, at most **2 requests at once**, **8 s timeout per page**, **20 s overall**, **1 MB per page** (streamed byte cap), always `credentials: 'omit'`, only `text/html` responses. The final `response.url` must be on the same origin. Keep at most **20 candidates per field**, each at most **500 characters**. Never submit forms or run fetched scripts. When something fails, keep the partial results.
- Pages where scanning isn't supported (`chrome://`, the Web Store, `file:`, other non-http(s) pages) show an explanation and a link to the dashboard.

## Dashboard and export

- Pages of 25 rows, read through indexed queries. Never load the whole table into React state. Use `useLiveQuery` for reactive reads.
- Free-text search runs Dexie `filter()` over the narrowest indexed collection.
- CSV columns follow PROJECT.md §12. Multiple values in one cell are joined with `"; "`. Write a UTF-8 BOM and escape fields per RFC 4180. To block formula injection, prefix any cell starting with `= + - @ \t \r` with `'`; this includes phone numbers. Filename: `leadlet-leads-YYYY-MM-DD.csv`. Download through a Blob URL and an `<a>` element, then revoke the URL.
- JSON backup: `{"format":"leadlet-backup","version":1,"exportedAt":…,"leads":[…]}`. Restore rejects files over 25 MB and unknown versions, validates every record, writes everything in a single transaction, and rolls back the whole restore if anything fails. Merge modes: skip existing (the default), replace if newer (compared by `updatedAt`), or replace everything (only after a warning).
- Handle `QuotaExceededError` and an unavailable database by showing an error. Never report success before the transaction has committed.

## Testing

- Unit tests sit next to the area they cover in `tests/unit/`. The extractors are tested against local HTML fixtures in `tests/fixtures/` and **never against live websites**.
- Repository tests run on `fake-indexeddb`. They cover the derived fields, `updatedAt`, duplicate `ConstraintError` and migrations.
- Changes to URL normalization or `siteKey` need tests for: `http` vs `https`, `www` vs no `www`, other subdomains, ports, IDN hosts and IP addresses.
- E2E tests load `.output/chrome-mv3` in a persistent Chromium context and serve fixture pages from a local server.

## Conventions

- Strict TypeScript: no `any`, and no non-null `!` except on the Dexie table declarations.
- Prefer small pure functions in `features/capture/extractors/*` that take a `Document` or string, so they're easy to test without the browser.
- Don't add state-management libraries. React state plus Dexie live queries is enough.
- Keep dependencies few. Ask before adding a runtime dependency that isn't in the stack list above.
- UI: blue/slate palette, minimal animation, and statuses never shown by color alone (always include a label).
