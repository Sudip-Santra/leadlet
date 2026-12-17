# Chrome Web Store Listing - Leadlet

> Last Updated: 2026-12-17 (1.1.0: Google Maps mode)

Every answer for the Chrome Web Store Developer Dashboard, kept next to the code and in the same order
as the dashboard's tabs, so each value can be copied straight into the form. Update it whenever the
manifest, permissions, data handling or user-facing features change. Not shipped in the package
(`pnpm zip` packages `.output/chrome-mv3` only).

**Quick links**

| | |
|---|---|
| **Store listing** | https://chromewebstore.google.com/detail/leadlet/oclmnlflpieiibhmcckhckcapfbcinap |
| Website (homepage) | https://leadlet.cloud |
| Privacy policy | https://leadlet.cloud/privacy |
| Support | https://github.com/Sudip-Santra/leadlet/issues |
| Source code | https://github.com/Sudip-Santra/leadlet |
| Contact email | intalix2025@gmail.com |

**Before you submit:** the website must be live, because the reviewer opens the privacy policy and
homepage links. Check that https://leadlet.cloud/privacy loads.

### 1.1.0 (Google Maps mode): what to change in the dashboard

The 1.1.0 package was submitted on 2026-12-17. While a submission is pending review the dashboard
locks the draft, so make these listing edits **after 1.1.0 is approved**, then **Submit for review**
again (listing-only edits need no new package; the live version stays up meanwhile).

| Where in the dashboard | Field | What to do |
|---|---|---|
| Package | Version | Nothing: 1.1.0 is already uploaded. The wordmark font change (Outfit) made after that zip is cosmetic and ships with the next version |
| Store listing | Description | Paste the description in §2 if the live one doesn't yet have the "New in 1.1" Google Maps paragraph |
| Store listing | Screenshots | Delete the old dark mode screenshot. Upload in this order: 1 capture, 2 dashboard, 3 overview (new), 4 settings, 5 Google Maps (new) |
| Store listing | Small promo tile | Replace with the new `store-assets/promo-small-440x280.png` (grainy gradient) |
| Privacy | Single purpose | Paste the text in §3 (mentions Google Maps listings) if it isn't there already |
| Privacy | activeTab and scripting justifications | Paste the texts in §3 (they now cover the Google Maps reader) if they aren't there already |
| Test instructions | Additional instructions | Paste the text in §5 (adds the Google Maps step for the reviewer) |
| Store listing | Summary | Nothing: it comes from the package and still fits. A summary that mentions Google Maps needs a manifest change and a new version |

Nothing changes in Distribution, Data usage (no new data categories: the Maps reader saves the same
fields, and postal addresses are still not captured), Remote code or the permissions themselves.

### Domain change: leadlet.intalix.in → leadlet.cloud (2026-12-09)

The extension's code never mentions the website, so **no new package is needed**. Only these
listing fields change. Update them in the dashboard, then **Submit for review** (listing edits are
reviewed too; the live version stays up meanwhile):

| Where in the dashboard | Field | New value |
|---|---|---|
| Store listing | Description, last two lines | `Learn more: https://leadlet.cloud` and `Privacy policy: https://leadlet.cloud/privacy` |
| Store listing → Additional fields | Homepage URL | https://leadlet.cloud |
| Store listing → Additional fields | Official URL | Optional: verify `leadlet.cloud` in Google Search Console with the developer account, then select it |
| Privacy | Privacy policy URL | https://leadlet.cloud/privacy |

Support URL (GitHub issues) and the contact email don't change. Make sure https://leadlet.cloud/privacy
loads before submitting: the reviewer opens it.

---

## 1. Package

Upload the zip from `pnpm zip` (in `.output/`). Run the full check first:

```sh
pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:e2e && pnpm zip
```

The version shown in the store comes from `package.json` (currently **1.1.0**).

---

## 2. Store listing tab

### Product details

**Title** (from the package)
Leadlet

**Summary** (from the package; ≤132 characters, matches the manifest)
Capture and manage business leads directly from websites.

**Description**

> Don't list social networks or other brand names one after another here: the first submission was
> rejected for exactly that (see Rejection History). Say "social media profiles" instead.

```
Leadlet saves a business's public contact details into a lead list that stays in your browser. Capture them from the business's own website, or from its listing on Google Maps.

On a business website, click the Leadlet button. Leadlet finds the business name, phone numbers, email addresses and social media profiles shown on the page and puts them in a form for you to check. Edit anything, set a status, and save. If the page doesn't show everything, click "Scan contact pages" and Leadlet will also look at up to three pages of the same site, such as Contact and About.

New in 1.1: on Google Maps, open a business and click the Leadlet button. Leadlet fills in its name, phone number, website, map link and any profile links shown on the listing, and suggests an industry from the business's category. It captures one business at a time: the one you have open. If none is open, Leadlet shows you how to get started.

Features
• Finds phone numbers, email addresses and links to the business's social media profiles
• Captures the business you have open on Google Maps, including businesses without a website
• Suggests the business's industry, and lets you change it
• Never invents details: anything it can't find stays empty for you to fill in
• Recognises businesses you've already saved, and on a rescan lets you pick which new details to add
• A dashboard to search, filter, sort and edit your leads, with six statuses from New to Converted
• Export to CSV for spreadsheets, and back up or restore your whole list as a JSON file
• Light and dark mode, and an accent colour you choose

How to use it
1. Open a business's website, or open a business on Google Maps.
2. Click the Leadlet button in the toolbar.
3. Check the details, change anything that's wrong, and click "Add to Leads".
4. Open the dashboard from the popup to manage, export or back up your leads.

Privacy
Leadlet has no account, no servers and no analytics. Your leads are stored only in your browser and are never sent to the developer or anyone else. Leadlet reads a page only when you click its button, and only the tab you're on. On Google Maps it reads only the business you have open, and never clicks, scrolls or collects the results list.

Learn more: https://leadlet.cloud
Privacy policy: https://leadlet.cloud/privacy
```

**Category**
Productivity → **Workflow and planning** ("Productivity" is a group heading in the dashboard, not a selectable category)

**Language**
English

### Graphic assets

| Asset | Size | Status | File |
|-------|------|--------|------|
| Store icon | 128×128 PNG | ✅ Ready | `public/icon/128.png` |
| Screenshot 1 | 1280×800 | ✅ Ready | `store-assets/screenshot-1-capture.png` |
| Screenshot 2 | 1280×800 | ✅ Ready | `store-assets/screenshot-2-dashboard.png` |
| Screenshot 3 | 1280×800 | ✅ Ready | `store-assets/screenshot-3-overview.png` |
| Screenshot 4 | 1280×800 | ✅ Ready | `store-assets/screenshot-4-settings.png` |
| Screenshot 5 | 1280×800 | ✅ Ready | `store-assets/screenshot-5-google-maps.png` |
| Small promo tile | 440×280 | ✅ Ready | `store-assets/promo-small-440x280.png` |
| Marquee promo tile | 1400×560 | Optional, not made | - |
| Global promo video | YouTube link | Optional, none | - |

Upload the screenshots in the order above.

**Screenshot notes**
1. The popup open on a business website, with the name, phones, emails and social profiles it found.
2. The dashboard with a page of leads, statuses visible, light mode.
3. Overview in the website's link-preview style: the hero's grainy gradient, the headline, and screenshots 1 and 5 as two overlapping frames (added in 1.1.0; replaces the old dark mode screenshot).
4. Settings: storage, export, backup, restore and clear all.
5. The popup on Google Maps, filled in from the business open in the details panel (a drawn map page with no Google branding, `store-assets/demo-maps.html`; added in 1.1.0).

All are rendered from the production build by `pnpm build && pnpm store:screenshots`
(`tests/store/screenshots.spec.ts`). Re-run it whenever the UI changes. Every business is made up
(`.example` domains, UK drama-range phone numbers 020 7946 0xxx); the demo business is Sudip Studio
(`store-assets/demo-site.html`). Screenshot 1 is a composite: Chrome automation can't open the real
toolbar popup, so the real popup page (fed a real scan of the demo site) is placed where Chrome
shows it.

### Additional fields

| Field | Answer |
|---|---|
| **Official URL** | Leave as *None* for now. To show "leadlet.cloud" as a verified site on the listing, first verify the domain in [Google Search Console](https://search.google.com/search-console) with the same Google account as the developer account, then pick it here |
| **Homepage URL** | https://leadlet.cloud |
| **Support URL** | https://github.com/Sudip-Santra/leadlet/issues |
| **Mature content** | No |

---

## 3. Privacy practices tab

### Single purpose

```
Save the public contact details of the business you are viewing, on its website or its Google Maps listing, into a local lead list that you can manage and export.
```

### Permission justification

**activeTab**

```
When the user clicks the Leadlet toolbar button, Leadlet reads the business contact details (name, phone numbers, email addresses, social profile links) shown on the page in that tab (on Google Maps: the one business whose details are open), so the user can review and save them. Access is limited to that one tab, starts only with the user's click, and ends when the tab navigates away. Leadlet has no other access to websites.
```

**scripting**

```
Runs Leadlet's own bundled contact-finder in the tab the user clicked Leadlet on (access granted by activeTab). If the user then clicks "Scan contact pages", the same script reads up to 3 pages of that same website (e.g. Contact, About), without cookies, to find details missing from the current page. On Google Maps it instead runs a second bundled script that only reads the business whose details are open; it makes no requests. No code is downloaded and no other sites are accessed.
```

**Host permissions**: none requested, so there's nothing to justify. No content scripts, no background access to pages.

### Remote code

**Are you using remote code?** → **No, I am not using remote code.**

```
All JavaScript is bundled in the package. Leadlet does not load or run code from any server, and pages fetched during "Scan contact pages" are parsed as text only; their scripts are never run.
```

### Data usage

Leadlet handles user data only on the user's device. Nothing is transmitted to the developer or any
third party. Tick the categories below as handled, with all three certifications, so the form
matches the privacy policy.

| Category in the form | Tick? | What Leadlet handles | Leaves the device? |
|---|---|---|---|
| Personally identifiable information | ✅ Yes | Business names, phone numbers and emails the user saves | No |
| Health information | No | - | - |
| Financial and payment information | No | - | - |
| Authentication information | No | - | - |
| Personal communications | No | - | - |
| Location | No | Postal addresses are not captured | - |
| Web history | No | No record of visited or scanned pages | - |
| User activity | No | - | - |
| Website content | ✅ Yes | Contact details read from the page the user scans | No |

**Certifications** (tick all three):
- [x] I do not sell or transfer user data to third parties, outside of the approved use cases
- [x] I do not use or transfer user data for purposes that are unrelated to my item's single purpose
- [x] I do not use or transfer user data to determine creditworthiness or for lending purposes

### Privacy policy

**Privacy policy URL**: https://leadlet.cloud/privacy

The page's source is `privacy/index.html` in [leadlet-landing](https://github.com/Sudip-Santra/leadlet-landing);
keep it in step with [docs/privacy-policy.md](docs/privacy-policy.md) in this repository, which says the same about the extension.

---

## 4. Distribution tab

| Field | Answer |
|---|---|
| **Payments** | Free of charge (no in-app purchases) |
| **Visibility** | Public |
| **Regions** | All regions |

---

## 5. Test instructions tab (for the reviewer)

**Username / password**: not needed. Leadlet has no account or sign-in.

**Additional instructions** (max 500 characters; this is 483)

```
No account or login needed.

1. Open a business website that lists its contact details and click the Leadlet toolbar button. The name, phones, emails and social profiles appear in an editable form.
2. Optional: click "Scan contact pages" to read up to 3 pages of the same site.
3. Click "Add to Leads".
4. On Google Maps, open one business and click Leadlet. Its details fill the same form.
5. Click "Dashboard" to view, edit, filter and export leads.

All data stays in the browser.
```

---

## 6. Account tab (developer account)

| Field | Answer |
|---|---|
| **Publisher name** | Intalix |
| **Contact email** | intalix2025@gmail.com (shown publicly on the listing; verify it and check it regularly) |
| **Trader / non-trader** (EU) | Your decision. Choose **trader** if Intalix is a business offering Leadlet as part of its work (the store then shows a business address and phone number to EU users); **non-trader** if you publish it personally and not commercially |

---

## Version History

| Version | Date | Changes | Status |
|---------|------|---------|--------|
| 1.0.0 | 2026-12-07 | First release: one-click capture with an optional deeper scan, editable preview, duplicate detection and rescan-merge, dashboard (search, filters, statuses), CSV export, JSON backup/restore. | Rejected 2026-12-08 (description keywords), fixed and resubmitted; **published 2026-12-09** |
| 1.1.0 | 2026-12-16 | Google Maps mode: capture the business open in Maps' details panel (name, category, phone, website, Maps link, any email and social links on the listing), or a how-to when none is open. Leads can be saved with a website, a Google Maps link, or both; CSV gains a Google Maps column; backup format version 2. Industry from the Maps category. Taller popup (600px). No new permissions. | Submitted 2026-12-17 |

## Review Notes

### Known Issues / Limitations
- Some websites build their contact pages with scripts. Those pages can't be read by the deeper scan, which never runs page scripts (PROJECT.md §18).
- Data is lost if the extension is uninstalled or browser data is cleared. Settings tells users to keep a backup.
- The name "Leadlet", its trademark status and the store listing's availability have not been checked (PROJECT.md §18).

### Rejection History

| Date | Reference | Policy | What was flagged | Fix |
|---|---|---|---|---|
| 2026-12-08 | Yellow Argon | Spam and placement in the Store: excessive keywords in the description | "Instagram, Facebook, LinkedIn, X, YouTube, WhatsApp, Pinterest and TikTok profiles" | Replaced with "links to the business's social media profiles". No code change; same package resubmitted |
