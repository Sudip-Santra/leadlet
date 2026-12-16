# Leadlet - One-Click Lead Manager

> Your leads, one click away.

**Project specification | Version 1.3 | MVP | Chrome Manifest V3**

> v1.3 changes: Google Maps mode (capture the one business open in Maps' details panel; a how-to when none is open); `mapsUrl` field; a lead needs a website or a Google Maps link; Maps-only leads are identified by their place ID; backup format version 2.
>
> v1.2 changes: address field removed; social profile links are a first-class captured field (form, table, search, CSV).
>
> v1.1 changes: `siteKey` uniqueness, `nameLower`/`updatedAt` fields, compound indexes, stable industry keys, frozen status values, Valibot validation, deep scan inside the injected script (no host permissions by default), popup-only coordination, finalized limits and tooling.

## 1. Overview

Leadlet is a lightweight, local-first Chrome extension for recording potential business clients while browsing. It extracts publicly available business contact information from the current website, presents an editable preview, and saves the approved record locally. A dedicated dashboard allows users to manage their records and outreach status.

Leadlet is a personal lead register, not a lead generation service, bulk scraper or full CRM.

### Product principles

- Install and use immediately. No signup, login, onboarding forms or API keys.
- User-triggered capture only; no continuous browsing surveillance.
- Store only necessary lead fields; never persist raw HTML, screenshots or browsing history.
- No backend, hosting, external database, AI service or paid scraping API.
- Local data is the source of truth. Missing information is never fabricated.
- Simple, professional UI with minimal animation.

## 2. Scope

| Feature | MVP |
|---|---|
| Capture current website | Yes |
| Capture the business open on Google Maps | Yes, one at a time, from its details panel |
| Scan footer, contact and about pages | Yes, bounded, same-origin only |
| Review and edit before saving | Yes |
| Multiple phone numbers and emails | Yes |
| Industry extraction | Yes, best effort |
| Social profile links (Instagram, Facebook, LinkedIn, X, YouTube, WhatsApp, Pinterest, TikTok) | Yes |
| Postal address | No (not captured or stored) |
| Duplicate detection | Yes |
| Local dashboard, search, filters, status changes | Yes |
| Edit and delete records | Yes |
| CSV download | Yes |
| JSON backup and restore | Yes |
| Google Drive CSV export | Future |
| Cross-device synchronization | Future |
| Accounts, team collaboration, outreach automation | Out of scope |

## 3. User journeys

### 3.1 First use

1. Install the extension and optionally pin it to the toolbar.
2. Visit a business website and click Leadlet.
3. Leadlet scans the current page and displays detected fields.
4. If important fields are missing, offer a deeper scan of relevant same-origin pages. No extra site permission is requested (see §9.10).
5. User reviews or edits fields and clicks Add to Leads.
6. Save locally and display success with a View Leads action.

No account or configuration is required. Unsupported pages such as chrome:// URLs, restricted browser pages and the Chrome Web Store show an explanatory message and allow opening the dashboard.

### 3.2 Returning to an existing lead

Normalize the current website URL, derive its `siteKey` and look it up. Show Already saved, current status, View Lead and Rescan actions. Rescan must never silently overwrite existing values or reset status. Show a comparison and allow explicit merging or replacement.

### 3.3 Capturing from Google Maps

1. Search Google Maps (for example "restaurants near me") and click a business, so its details panel is open.
2. Click Leadlet. It reads that one business from the panel: name, phone, website, Google Maps link, the email and social links the listing shows (WhatsApp, Instagram, …), and an industry guessed from the category.
3. The user reviews the editable form and clicks Add to Leads. A business already saved shows Already saved.
4. For the next business, the user clicks it in Maps and opens Leadlet again. Leadlet captures one business at a time; it never collects the whole results list.
5. With no business open (a results list, the map alone), the popup shows step-by-step instructions instead.

The normal website scan is unchanged everywhere else. On Google Maps pages it does not run, so the Google page itself is never captured as a lead.

### 3.4 Managing leads

Open a full extension dashboard in a browser tab. Search, filter, sort, edit, change status, delete and export records. All changes persist immediately after successful database transactions.

## 4. Technology stack

| Layer | Choice |
|---|---|
| Extension tooling | WXT, Manifest V3 |
| UI | React, TypeScript, Tailwind CSS, shadcn/ui |
| Icons | Lucide React |
| Local database | IndexedDB via Dexie.js |
| Extraction | DOM APIs, URL API, JSON-LD parsing, targeted regex |
| Phone normalization | libphonenumber-js (minimal metadata build where suitable) |
| Validation | Valibot (tree-shakable schema validator) |
| Export | Blob, TextEncoder, browser download |
| Testing | Vitest (+ fake-indexeddb, happy-dom), Playwright Chromium extension tests |
| Package manager | pnpm |

Use strict TypeScript. Bundle all executable code locally. Avoid remote scripts, unnecessary state libraries and heavy dependencies. React state and Dexie live queries are sufficient initially.

## 5. Architecture

```mermaid
flowchart TD
    A[User clicks extension] --> B[Popup]
    B --> C[Injected extractor: current page]
    C --> D[Normalize and rank candidates]
    B --> E[Injected extractor: optional same-origin page scan]
    E --> D
    D --> F[Editable preview]
    F --> G[Lead repository]
    G --> H[(IndexedDB)]
    H --> I[Dashboard]
    I --> J[CSV download]
    I --> K[JSON backup and restore]
```

### Responsibilities

- Popup: user interaction, scan coordination, scan progress, editable preview, save and navigation. The popup is the scan coordinator; closing it abandons the scan.
- Injected extractor: reads the active page DOM, and for deeper scans fetches up to three same-origin pages and parses them with DOMParser in the page's isolated world. Returns only bounded candidate data.
- Background service worker: minimal. No scan coordination or network requests in MVP; reserved for future needs (e.g. Drive export). Never assume it stays alive indefinitely.
- Repository: all persistence, validation, uniqueness and transaction logic.
- Dashboard: reads and updates the same extension-origin database.
- Export service: serializes records on demand; no remote uploads in MVP.

Content scripts must not access the lead database directly. Validate all messages and keep privileged operations in trusted extension contexts. Do not expose external messaging endpoints.

## 6. Project structure

```text
leadlet/
├── entrypoints/
│   ├── background.ts
│   ├── popup/
│   │   ├── index.html
│   │   └── main.tsx
│   └── dashboard/
│       ├── index.html
│       └── main.tsx
├── components/
│   ├── ui/
│   ├── capture/
│   └── leads/
├── features/
│   ├── capture/
│   │   ├── extract-page.ts
│   │   ├── discover-pages.ts
│   │   ├── scan-coordinator.ts   # runs in popup
│   │   ├── fetch-pages.ts        # runs in injected script
│   │   ├── extractors/
│   │   ├── normalize.ts
│   │   └── rank.ts
│   ├── leads/
│   │   ├── types.ts
│   │   ├── repository.ts
│   │   └── validation.ts
│   └── export/
│       ├── csv.ts
│       └── backup.ts
├── lib/
│   ├── db.ts
│   ├── messaging.ts
│   ├── socials.ts      # platform detection + canonical URLs
│   └── urls.ts
├── constants/
│   ├── industries.ts
│   └── statuses.ts
├── assets/
├── public/
│   └── icons/
├── tests/
│   ├── fixtures/
│   ├── unit/
│   └── e2e/
├── wxt.config.ts
├── package.json
├── CLAUDE.md
└── PROJECT.md
```

This is a proposed layout; adapt entrypoint conventions to the installed WXT version. Bundle the injected extractor as a script suitable for chrome.scripting.executeScript; do not inject functions that depend on unavailable closures.

## 7. Data model

### 7.1 Lead fields

| Field | Type | Rule |
|---|---|---|
| id | number | Auto-increment primary key |
| name | string | Required, editable business name |
| nameLower | string | Derived: `name.trim().toLocaleLowerCase()`; used for case-insensitive sorting. Never user-edited. |
| website | string | Optional, normalized display origin (e.g. `https://www.acme.com`). A lead needs a website, a Maps link, or both. |
| mapsUrl | string | Optional, canonical Google Maps place link `https://maps.google.com/?cid=<decimal id>` |
| siteKey | string | Derived, unique: from `website` when present (lowercase host without leading `www.`, without scheme/port, e.g. `acme.com`), otherwise `maps:<cid>` from `mapsUrl`. Identity key for duplicates. |
| phones | string[] | Optional, deduplicated |
| emails | string[] | Optional, deduplicated |
| industry | IndustryKey | Optional, stable slug from the controlled list (e.g. `interior_design`) |
| socials | object | Optional, platform → canonical profile URLs (allowlisted platforms only) |
| status | number | Required, default 0 |
| createdAt | number | Unix timestamp in milliseconds |
| updatedAt | number | Unix timestamp in milliseconds; set on create and on every write |

```ts
// Persisted values. NEVER renumber, reorder or reuse a value; only append.
export const LeadStatus = {
  NEW: 0,
  CONTACTED: 1,
  FOLLOW_UP: 2,
  INTERESTED: 3,
  CONVERTED: 4,
  NOT_INTERESTED: 5,
} as const;
export type LeadStatus = (typeof LeadStatus)[keyof typeof LeadStatus];

export type SocialPlatform =
  | 'instagram' | 'facebook' | 'linkedin' | 'x'
  | 'youtube' | 'whatsapp' | 'pinterest' | 'tiktok';

// Stable keys; display labels live in constants/industries.ts and may change freely.
export type IndustryKey =
  | 'healthcare' | 'interior_design' | 'architecture' | 'manufacturing'
  | 'retail' | 'education' | 'hospitality' | 'real_estate' | 'technology'
  | 'professional_services' | 'construction' | 'food_beverage' | 'logistics'
  | 'automotive' | 'finance' | 'beauty_wellness' | 'other';

export interface Lead {
  id?: number;
  name: string;
  nameLower: string;
  website?: string;
  mapsUrl?: string;
  siteKey: string;
  phones?: string[];
  emails?: string[];
  industry?: IndustryKey;
  socials?: Partial<Record<SocialPlatform, string[]>>;
  status: LeadStatus;
  createdAt: number;
  updatedAt: number;
}
```

A Maps-only lead (no website) is identified by its place: `siteKey` is `maps:<cid>`, which can't collide with a hostname. When a website is present it decides identity, so a place and a website scan of the same site are duplicates, and branches of a chain that share one website are one lead.

Derived fields (`nameLower`, `siteKey`) are computed only by the repository, never by UI code. Store full canonical social URLs rather than handles because profile paths vary by platform. Omit empty optional fields. Do not store confidence scores or source evidence permanently; keep them in the preview only. Industry keys, like status values, are persisted and must never be renamed without a Dexie migration.

### 7.2 Example record

```json
{
  "id": 1,
  "name": "Studio Interiors",
  "nameLower": "studio interiors",
  "website": "https://www.studiointeriors.example",
  "siteKey": "studiointeriors.example",
  "phones": ["+919876543210"],
  "emails": ["hello@studiointeriors.example"],
  "industry": "interior_design",
  "socials": {
    "instagram": ["https://www.instagram.com/studiointeriors/"],
    "linkedin": ["https://www.linkedin.com/company/studiointeriors/"]
  },
  "status": 0,
  "createdAt": 1796601600000,
  "updatedAt": 1796601600000
}
```

All examples are fictional. No notes, images, analytics or additional CRM fields are included.

## 8. Local database and storage efficiency

```ts
import Dexie, { type Table } from 'dexie';
import type { Lead } from '../features/leads/types';

class LeadletDB extends Dexie {
  leads!: Table<Lead, number>;
  constructor() {
    super('Leadlet');
    const leads =
      '++id, &siteKey, nameLower, createdAt, updatedAt, ' +
      '[status+createdAt], [industry+createdAt]';
    this.version(1).stores({ leads });
    // v2: website optional, mapsUrl added; indexes unchanged, existing records stay valid.
    this.version(2).stores({ leads }).upgrade(() => {});
  }
}
export const db = new LeadletDB();
```

`&siteKey` is the only uniqueness constraint. Compound indexes serve the dashboard's common queries (status or industry filter + date sort) with indexed range scans and `offset/limit` pagination. Name sort uses `nameLower`. Combined status + industry filters use the status compound index and filter industry in memory. Free-text search (name, website, email, phone, social URLs) uses a Dexie `filter()` over the narrowest indexed collection; introduce a search index only if measured performance requires it. Use pagination (default 25 rows). Do not load the entire database into React state on every render.

### URL identity

- Accept HTTP and HTTPS only; lowercase host, remove default ports, query, fragment and trailing root slash.
- For ordinary business websites, store the origin as `website`. Prefer a confirmed canonical HTTPS origin when available.
- `siteKey` = lowercase hostname with a single leading `www.` removed; no scheme, port, path. HTTP/HTTPS and www/non-www variants therefore share a `siteKey` and are duplicates. Other subdomains (`shop.acme.com`) are distinct.
- IDN hosts use the URL API's punycode form. IP-address and `localhost` hosts are accepted as-is.
- Insert inside one read-write transaction; the `&siteKey` unique index rejects concurrent duplicates (`ConstraintError` → surface as "Already saved").
- Shared hosting or multi-business directories can have multiple businesses under one origin. MVP treats them as one website; allow manual correction or defer path-based identity to a later release.

### Capacity estimates

| Leads | Raw data at 0.5-1 KB each |
|---:|---:|
| 1,000 | 0.5-1 MB |
| 10,000 | 5-10 MB |
| 100,000 | 50-100 MB |

Actual IndexedDB usage includes indexes, serialization and database overhead. These are estimates, not benchmarks or guaranteed quotas. Use navigator.storage.estimate() for origin-wide estimates where available and handle QuotaExceededError. Do not request unlimitedStorage unless measured usage warrants it. Do not compress individual records in MVP; it would complicate search and updates for little practical benefit.

Repository methods: create, getById, findBySiteKey, list, update, updateStatus, remove, count, exportAll, importBackup, clearAll. Validate every write with Valibot schemas; the repository derives `nameLower`/`siteKey` and stamps `updatedAt`. Use versioned Dexie migrations for future schema changes.

## 9. Extraction engine

### 9.1 Scan stages

1. Read current rendered DOM, metadata and structured data.
2. Extract business name, contact links, industry and social profile links.
3. Normalize, deduplicate and rank candidates.
4. If key information is missing, offer deeper scan; never crawl the entire site.
5. Discover same-origin contact/about links from navigation and footer.
6. From the injected script, fetch up to three relevant same-origin pages; parse as inert HTML with DOMParser.
7. Merge candidates, return editable preview, discard temporary content.
8. Persist only after user confirms.

### 9.2 Field extraction rules

| Field | Preferred sources | Fallback |
|---|---|---|
| Name | Organization/LocalBusiness JSON-LD, og:site_name | Logo alt, copyright text, cleaned title, hostname as editable fallback |
| Website | Current origin, verified same-site canonical | Current HTTP(S) origin |
| Phone | tel: links, structured telephone, contact/footer text | Context-aware regex and phone validation |
| Email | mailto:, structured email, contact/footer text | Regex, simple public text obfuscation |
| Industry | Specific schema.org business type, explicit category | Keyword dictionary over headings and metadata |
| Socials | JSON-LD `sameAs`, profile links in header/footer | Profile links on contact/about pages |

JSON-LD parser must support arrays, @graph and nested organization/contactPoint objects. Ignore malformed JSON and continue. Prefer the website's organization over authors, vendors or unrelated entities.

### 9.3 Phone numbers

- Decode tel: URLs, strip formatting and normalize to E.164 when possible.
- Infer country only from a reliable signal: a postal address in the page's structured data (read transiently, never stored), the page locale, or an explicit international prefix; do not assume India for all websites.
- Preserve plausible ambiguous numbers for review rather than inventing a country code.
- Reject obvious dates, order IDs, tracking IDs and postal codes.
- Preserve extensions when present. Rank business contact numbers above unrelated numbers.

### 9.4 Email addresses

- Parse mailto recipients without subject/body query parameters.
- Support obvious public obfuscation such as name [at] domain [dot] com.
- Trim punctuation, validate syntax and deduplicate conservatively (normalize domain case).
- Prefer same-domain business addresses and contact/sales/info/hello mailboxes; allow legitimate external mailbox providers.
- Reject example placeholders, asset filenames and unrelated third-party addresses.
- Do not claim mailbox deliverability; no SMTP probing or external verification.

### 9.5 Social links

Use hostname allowlists with exact or proper subdomain matching. The `x` platform accepts both `x.com` and `twitter.com`; stored URLs are rewritten to `https://x.com/<handle>`. Remove tracking parameters when safe. Accept profile/company/channel links; reject share dialogs, login pages, individual posts and generic platform homepages. Treat WhatsApp contact links as social/contact links; extract a number only if the URL explicitly contains one. Deduplicate canonical URLs. Never crawl social platforms for additional data.

### 9.6 Industry classification

Maintain a small local dictionary (keyed by `IndustryKey`, see §7.1) covering Healthcare, Interior Design, Architecture, Manufacturing, Retail, Education, Hospitality, Real Estate, Technology, Professional Services, Construction, Food & Beverage, Logistics, Automotive, Finance, Beauty & Wellness and Other.

Score explicit structured types higher than keyword matches. Prefer page headings and metadata over arbitrary body text. If scores are ambiguous, leave the field unset and allow manual selection. No AI or external classification API.

### 9.7 Social link capture

Social links are a primary output of a scan, not a by-product. Sources in priority order: JSON-LD `sameAs`, links in the header and footer, then links on contact/about pages from the deeper scan. Classify each link by hostname allowlist into one of the eight `SocialPlatform` values; anything else is ignored. Canonicalize (https, lowercase host, drop `www.` only where the platform does, strip tracking parameters and trailing fragments), keep at most 3 URLs per platform, and show each in the preview with its platform label so the user can remove wrong ones. Users can also add links manually; a pasted URL is accepted only if it classifies to a supported platform.

### 9.8 Candidate ranking

Transient candidate structure: value, source page, source type, confidence (high/medium/low). High: explicit structured data or contact link; medium: contact/footer text; low: general text inference. Confidence is heuristic, not verification. Show alternative candidates and missing-field labels. Never fabricate data.

### 9.9 Google Maps mode

- Applies when the active tab is `https://www.google.<tld>/maps…` (or `maps.google.<tld>`). A separate bundled script (`/maps-extractor.js`) is injected instead of the website extractor; same `activeTab` + `scripting` permissions, no network requests at all.
- Reads only the details panel of the one business the user has open (`[role="main"]` labelled with the place's name): name, category, website link, phone, email addresses and other links shown on the listing. Links are kept only if they classify as a social profile (`lib/socials.ts`). Reviews, ratings, hours, photos, the address and the results list are never read.
- Never scrolls, clicks, opens listings, follows links or fetches pages, from Google or from the businesses' websites. Ad click-throughs (`/aclk`) are not resolved; Google redirects (`/url?q=`) are unwrapped locally.
- Place identity comes from the feature ID in the page URL (`!1s0x…:0x…`); the second half, as a decimal, is the `cid` in `mapsUrl`. A search that matches one business opens it at once and adds the ID to the URL a few seconds later; read before that, the place has no `mapsUrl` and can be saved by its website, or the user reads the page again.
- Phones are kept as Maps shows them unless written with `+`; the Maps UI locale says nothing reliable about the place's country.
- Industry comes from the Maps category: the keyword dictionary plus Maps category terms (e.g. "Business to business service" → Professional Services). A shop word alone ("Hardware store") gives Retail; a category that names none of the industries gives Other (low confidence, the user can change it); a tie leaves it empty.
- Limits: 500 characters per value, 20 links and 20 emails. Results are validated in the popup like any other page output.
- Google may change its page structure at any time; when no business is recognised the popup shows the how-to steps and the user can still add a lead by hand.

### 9.10 Crawl limits and failure handling

- Only after user action; maximum three additional pages per scan.
- Fetching happens inside the injected extractor (isolated world of the active tab), so requests are same-origin and need no host permission beyond activeTab. Verify this in Phase 1 with a spike; if it fails on real sites, fall back to requesting the single origin's optional host permission from a user click and fetching from the popup.
- Same-origin HTTP(S) URLs only; reject cross-origin redirects (`response.url` origin must match), non-web schemes and non-`text/html` content types.
- Concurrency of two at most; timeout 8 seconds per page (AbortController) and 20 seconds overall.
- Cap fetched HTML at 1 MB per page using streamed byte limits; cap candidates at 20 per field and 500 characters per value.
- Use `credentials: 'omit'`; do not bypass authentication, CAPTCHA, paywalls or access controls.
- Respect site restrictions and applicable terms; skip disallowed paths when known.
- Do not submit forms or execute fetched scripts. Parse HTML in an inert document; never insert it into extension UI.
- For JS-rendered sites, use the active rendered DOM. If additional pages require JS, ask user to open the contact page and rescan; automated temporary-tab rendering is deferred.
- If a fetch fails, times out or no data is found, retain partial results and allow manual editing.

## 10. Manifest and permissions

Illustrative manifest configuration (WXT generates the final manifest):

```json
{
  "manifest_version": 3,
  "name": "Leadlet",
  "version": "1.0.0",
  "description": "Capture and manage business leads directly from websites.",
  "permissions": ["activeTab", "scripting"],
  "action": {"default_popup": "popup.html"},
  "background": {"service_worker": "background.js"}
}
```

- activeTab grants temporary access after a user gesture; scripting injects the extractor, which also performs the same-origin deeper scan.
- No host permissions in MVP. `optional_host_permissions` is added only if the Phase 1 spike (§9.10) shows in-page fetching is insufficient; then request one origin at a time from a direct user click, never at installation.
- IndexedDB does not require the storage permission. Add storage only if chrome.storage is used for preferences.
- CSV/JSON downloads can use an anchor with a Blob URL in an extension page; downloads permission is unnecessary for this approach.
- No identity, alarms, webRequest, history, cookies or broad tabs permission in MVP.
- If optional host permissions are ever added, provide a settings action to review and revoke them.

## 11. UI specification

### 11.1 Capture popup

Width 400 px, scrollable content, sticky primary action. Header: Leadlet logo/name, Open Dashboard icon. Show current domain, scan progress, existing lead indicator, editable fields and status default New. Phone, email and social link inputs support adding and removing entries; each social link shows its detected platform. Industry is a searchable select. Actions: Add to Leads, Scan Contact Pages, Rescan. Missing optional fields display Not found without blocking save. The name is required, plus a valid website or Google Maps link.

States: initial, scanning, partial, ready, duplicate, saving, saved, unsupported page, error. Prevent duplicate clicks during save. If popup closes, unsaved preview may be lost; dashboard data must remain intact. Do not promise background completion for closed popup in MVP.

Google Maps mode: the site strip shows "Google Maps" with a read-again button. With a business open, the usual form and Add to Leads; after saving (or for a business already saved) the same saved view as for websites, with its status control. With no business open, a numbered how-to: search, click a business, click Leadlet, repeat for the next one.

### 11.2 Dashboard

Full browser tab, slate neutrals with a user-selectable accent colour (default `#2563EB`; eight presets plus any custom hex, set in Settings → Appearance), light/dark/system themes. Compact controls: 30 px buttons, 32 px inputs, 2 px corner radius. Light/dark/system switch in the dashboard header. Full-width layout. Header includes total count, Export and Add lead (opens a right-side sheet). No summary stat cards or analytics charts.

Table columns: Client, Website (or the Google Maps link when there is no website), Phone, Email, Socials (compact platform icons/labels linking out), Industry, Status, Date Added, Actions. Provide search across name, website, email, phone and social URLs; filters by status and industry; sort by newest/oldest/name; pagination; empty and no-results states. Inline status selector persists immediately. Edit drawer contains all fields. Delete requires confirmation. Open website and social links in a new tab; use safe HTTP(S) URLs and noopener. Email/phone links are user-triggered only.

### 11.3 Settings

Show local storage explanation, estimated usage, CSV download, JSON backup, JSON restore and clear-all-data with explicit confirmation. Explain that uninstalling or deleting browser profile data can remove records. No account settings or sync toggle in MVP.

### 11.4 Status definitions

| Value | Label | Meaning |
|---:|---|---|
| 0 | New | Captured, not yet contacted |
| 1 | Contacted | Initial outreach completed |
| 2 | Follow-up | Further communication needed |
| 3 | Interested | Prospect expressed interest |
| 4 | Converted | Acquired client |
| 5 | Not Interested | Prospect declined |

Allow any manual transition; do not impose a sales workflow. Use readable labels and accessible color contrast; color must not be the only indicator.

## 12. Export and backup

### CSV export

Export all records by default; optionally export current filtered results. Columns: Client Name, Website, Google Maps, Phone Numbers, Email Addresses, Industry, Instagram, Facebook, LinkedIn, X, YouTube, WhatsApp, Pinterest, TikTok, Status, Date Added. Join multiple values within a cell using semicolon-space. Convert numeric statuses to labels and timestamps to ISO dates. Escape double quotes, commas and line breaks correctly; use UTF-8 BOM for spreadsheet compatibility. Neutralize spreadsheet formula injection for cells beginning with =, +, -, @ or dangerous control characters, including phone values, by using safe text escaping. CSV is not the canonical restore format.

Filename: leadlet-leads-YYYY-MM-DD.csv. Create Blob, download via temporary anchor, revoke object URL after use. No server or Google authorization.

### JSON backup and restore

```json
{"format":"leadlet-backup","version":2,"exportedAt":1796601600000,"leads":[]}
```

Version 2 adds the optional `mapsUrl` and makes `website` optional; restore accepts versions 1 and 2.

Validate file type, size, schema version, field lengths, URL schemes and enum values before import. File limit 25 MB; revisit with benchmarks. Recompute `siteKey`/`nameLower` on import rather than trusting the file. Show preview counts and duplicates (matched by `siteKey`). Default to merge and skip existing records; offer "replace if newer" (by `updatedAt`) and full replacement after warning and backup recommendation. Reassign local IDs. Perform writes transactionally; rollback on failure. Reject unsupported versions with clear message. Backups contain personal/business contact data in plaintext; warn users to store securely.

### Future Google Drive export

Add Save to Google Drive alongside Download CSV. User explicitly selects it, authorizes Google access, and the extension uploads the generated CSV directly using Drive API and drive.file scope. Developer configures OAuth client and consent screen once; no user API keys or custom backend. Do not request Drive access during installation. This is export only, not synchronization. OAuth verification, quotas and stable extension ID must be addressed before release.

## 13. Security and privacy

- Treat all website content and imported files as untrusted. Render text through React escaping; avoid dangerouslySetInnerHTML.
- Validate runtime message type, sender and payload; restrict scan requests to the user-selected tab and origin.
- Keep database access in trusted extension pages; no external messaging or remotely hosted executable code.
- Store only publicly presented business contact details and user-entered records. Do not capture passwords, cookies, form contents, private account data or hidden unrelated information.
- No telemetry, analytics, tracking, remote error reporting or background browsing collection.
- Local storage is not application-level encrypted in MVP. Anyone with sufficient access to the browser profile may access it. Use OS/browser profile security and secure backups.
- Publish a privacy policy explaining local storage, user-triggered extraction, permissions, export and deletion. Review Chrome Web Store policies and applicable privacy/outreach laws before distribution.
- Users control how contacts are used; Leadlet does not send unsolicited messages or automate outreach.

## 14. Performance and reliability targets

Proposed targets, to be measured rather than advertised as achieved:

| Metric | Target |
|---|---|
| Current-page scan | Under 1 second on typical pages |
| Additional page scan | Bounded by 20-second overall deadline |
| Dashboard first page | Under 500 ms with 10,000 leads on test hardware |
| Local save | Under 200 ms on test hardware |
| Supported dataset | Test with at least 10,000 synthetic leads |

Use bounded DOM traversal, targeted selectors, limited text scanning and lazy dashboard loading. Avoid polling and persistent background work. Release temporary HTML and candidate objects after scan. Use indexed queries and transactions. Handle quota errors, unavailable database, interrupted scans and duplicate races. Do not silently report success before persistence completes.

## 15. Testing plan

### Unit tests

- URL normalization, duplicate equivalence and subdomain distinctions.
- JSON-LD arrays, graphs, malformed input and unrelated organizations.
- mailto/tel parsing, international numbers, ambiguous country and false positives.
- Social profile allowlists, malicious lookalike domains, share links and twitter.com → x.com rewriting.
- Repository: `siteKey`/`nameLower` derivation, `updatedAt` stamping, `ConstraintError` on duplicate insert (fake-indexeddb).
- Industry confidence and missing fields.
- Social link classification, canonicalization, per-platform caps and manual-entry validation.
- CSV escaping, Unicode, multi-value cells and formula injection.
- Backup validation, schema versions and invalid records.

### Integration and browser tests

Use local HTML fixtures rather than relying on live websites. Test static business sites, JS-rendered active pages, missing contact pages, multiple contacts, malformed metadata, cross-origin redirects, oversized pages, timeouts and unsupported browser pages. Test extension install, capture, save, reopen, duplicate prevention, status persistence, edit, delete, search, export and restore. Test database migrations and concurrent writes. Run Chromium extension tests with a persistent context; verify packaged build in actual Chrome as well.

### Acceptance criteria

- Fresh installation works without login or external API configuration.
- Capture returns only approved fields and never fabricates missing data.
- User can save a valid name and website even if other fields are missing.
- New records default to New; rescan does not reset status.
- Duplicate capture (including http/https and www/non-www variants, and the same Google Maps place) is detected and requires explicit update.
- Data survives browser restart within the same profile and extension installation.
- CSV opens with correct Unicode and column alignment; JSON round-trip preserves records.
- Failed or aborted scans do not destroy existing data.
- No developer-owned network endpoint is contacted.
- No raw website content is persisted.

## 16. Development roadmap

| Phase | Deliverables |
|---|---|
| 1. Foundation | WXT setup, manifest, design tokens, popup/dashboard entrypoints, Dexie schema, in-page same-origin fetch spike (§9.10) |
| 2. Extraction | Current-page extractor, normalization, candidate ranking, optional deeper scan |
| 3. Capture | Editable preview, duplicate detection, manual add, save/error states |
| 4. Dashboard | Table, search, filters, pagination, edit/delete, status management |
| 5. Portability | CSV export, JSON backup/restore, settings |
| 6. Release | Tests, performance measurement, privacy policy, icons, packaged Chrome build |

Suggested implementation order is dependency-based, not a committed delivery timeline.

## 17. Local development and release

Scaffold WXT with its React template, install dependencies, configure Tailwind/shadcn for extension pages and add Dexie. Scripts: pnpm dev, pnpm build, pnpm zip, pnpm test, pnpm test:e2e, pnpm typecheck, pnpm lint. Confirm exact WXT commands against the installed version. Load the generated Chrome MV3 build directory using chrome://extensions > Developer mode > Load unpacked. Test with a stable extension ID/profile where possible because local database identity depends on extension origin. For distribution, package the build, provide icons/screenshots, privacy disclosures and permission justifications. Chrome Web Store registration may have a one-time fee; no recurring server cost is expected.

## 18. Deferred features and known limitations

- Google Drive CSV export and multi-device sync are deliberately deferred. Same Google account does not synchronize IndexedDB.
- Uninstalling, clearing profile data or changing extension identity may remove or isolate records. Manual JSON backups are the MVP mitigation.
- No guarantee that every website exposes accurate or complete contacts; manual review remains essential.
- JS-only additional pages, anti-automation restrictions and inaccessible pages may prevent deeper extraction.
- Industry classification is heuristic.
- Google Maps mode depends on Google's page structure, which can change without notice. Maps listings rarely show email addresses.
- Postal addresses are deliberately not captured; add them as a field in a later schema version if needed.
- Free-text search is a filtered scan, not an index; acceptable at the 10,000-lead target, revisit beyond.
- One record per normalized website is a deliberate MVP simplification; multi-tenant directories may need path-based identity later.
- No application-level encryption or recovery service in MVP.
- Storage and performance estimates require real measurements.
- Leadlet name, domain, trademark and Chrome Web Store availability are not verified in this specification.

## 19. Definition of done

A packaged Chrome extension that captures public business information on demand, allows review and editing, stores only the defined lead record locally, prevents duplicates, provides a functional searchable dashboard with six statuses, and supports CSV export and JSON backup/restore. No signup, backend, external API or mandatory configuration. All acceptance tests pass and known limitations are documented.

**Install. Capture. Manage. Export.**
