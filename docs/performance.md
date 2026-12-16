# Performance measurements

PROJECT.md §14 sets targets "to be measured rather than advertised as achieved". This file records
what was measured, how, and what changed as a result. Re-run with:

```sh
pnpm build && pnpm test:perf     # results: test-results/perf.json
```

## Method

- Production build (`.output/chrome-mv3`) loaded in Playwright's bundled Chromium (headless, fresh
  persistent profile) on a Windows 11 laptop. Numbers are medians of 5 runs.
- **Scans** inject the built `extractor.js` into a page served from a local route and time the scan
  function inside the page. The deep scan uses local routes too, so network time is excluded.
- **Dashboard** times are taken inside the page from navigation start until the first page of rows is
  in the DOM (JS load, database open, query, React render). Playwright's polling is not counted.
- **10,000 leads** are synthetic records with a phone, an email, two social links, an industry and a
  spread of statuses, written straight into IndexedDB.
- **Save** is timed from the click on *Save lead* to the IndexedDB commit, and to the moment the sheet
  starts closing (it closes only after the commit).

## Results (2026-12-07)

| Metric | Target (§14) | Measured |
|---|---|---|
| Current-page scan, fixture business page | < 1 s | **2 ms** |
| Current-page scan, 595 KB synthetic page (3,000 blocks of number-like noise) | < 1 s | **151 ms** |
| Deeper scan, 2 same-origin pages (excl. network) | ≤ 20 s deadline | **14 ms** |
| Google Maps mode: read the open place | < 1 s | **0.4 ms** |
| Dashboard first page, 10,000 leads | < 500 ms | **330-400 ms** |
| Dashboard first paint, empty database (baseline) | - | 99 ms |
| Search over 10,000 leads, incl. 200 ms input debounce | - | ~650 ms |
| Save one lead with 10,000 stored: click → committed | < 200 ms | **17 ms** |
| Save one lead with 10,000 stored: click → sheet closing | < 200 ms | **40 ms** |
| Storage used at 10,000 leads | - | ~4 MB (~415 bytes per lead) |

Under heavy background load on the same machine the dashboard first page was measured at ~380 ms
after the fixes below. Before them it was 668-888 ms.

## What the measurements changed

1. **Counting is linear in Chromium.** `IDBIndex.count()` over 10,000 rows took 80-270 ms, and the
   dashboard waited for it before reading its 25 rows (~1 ms). Rows now render without waiting for
   any count: unfiltered views use the whole-store count (cheaper, and already needed for the
   header), fetched separately; filtered views make one pass that yields both the page and the total.
2. **Cursors are one round trip per record.** A Dexie `filter()` walks a cursor, so a free-text search
   cost two full cursor passes (rows, then count), about 1.2 s. Search now reads records in batches of
   1,000, filters in memory, and orders matches by the index's key list, in one read transaction.
3. **Closed selects rendered their options.** Radix Select renders every option into a hidden fragment
   while closed; with a status select on each of 25 rows that cost ~110 ms. The shared `Select` now
   mounts its list only while open.

## Not measured here

- Real-world pages with heavy client-side rendering, and the network part of the deeper scan (bounded
  by the 8 s per-page and 20 s overall limits).
- Slower hardware. Treat the numbers as this machine's, not as a guarantee.
