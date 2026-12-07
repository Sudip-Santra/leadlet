# Chrome Web Store Listing - Leadlet

> Last Updated: 2026-12-07

Everything needed for the Chrome Developer Dashboard, kept next to the code. Update it whenever the
manifest, permissions, data handling or user-facing features change. Not shipped in the package
(`pnpm zip` packages `.output/chrome-mv3` only).

## Store Listing

**Extension Name**
Leadlet

**Short Description** (≤132 chars; matches the manifest)
Capture and manage business leads directly from websites.

**Detailed Description**

```
Leadlet saves a business's public contact details from its website into a lead list that stays in your browser.

Open a business website and click the Leadlet button. Leadlet finds the business name, phone numbers, email addresses and social media profiles shown on the page and puts them in a form for you to check. Edit anything, set a status, and save. If the page doesn't show everything, click "Scan contact pages" and Leadlet will also look at up to three pages of the same site, such as Contact and About.

Features
• Finds phone numbers, email addresses and Instagram, Facebook, LinkedIn, X, YouTube, WhatsApp, Pinterest and TikTok profiles
• Suggests the business's industry, and leaves it blank when unsure
• Never invents details: anything it can't find stays empty for you to fill in
• Recognises sites you've already saved, and on a rescan lets you pick which new details to add
• A dashboard to search, filter, sort and edit your leads, with six statuses from New to Converted
• Export to CSV for spreadsheets, and back up or restore your whole list as a JSON file
• Light and dark mode, and an accent colour you choose

How to use it
1. Open a business's website.
2. Click the Leadlet button in the toolbar.
3. Check the details, change anything that's wrong, and click "Add to Leads".
4. Open the dashboard from the popup to manage, export or back up your leads.

Privacy
Leadlet has no account, no servers and no analytics. Your leads are stored only in your browser and are never sent to the developer or anyone else. Leadlet reads a page only when you click its button, and only the website you're on.
```

**Category**
Productivity → Workflow and planning ("Productivity" is a group heading in the dashboard, not a selectable category)

**Single Purpose**
Save the public contact details of the business website you are viewing into a local lead list that you can manage and export.

**Primary Language**
English

## Graphics & Assets

| Asset | Dimensions | Status | Filename |
|-------|-----------|--------|----------|
| Store Icon | 128×128 PNG | ✅ Ready | `public/icon/128.png` |
| Screenshot 1 | 1280×800 | ✅ Ready | `store-assets/screenshot-1-capture.png` |
| Screenshot 2 | 1280×800 | ✅ Ready | `store-assets/screenshot-2-dashboard.png` |
| Screenshot 3 | 1280×800 | ✅ Ready | `store-assets/screenshot-3-edit-dark.png` |
| Screenshot 4 | 1280×800 | ✅ Ready | `store-assets/screenshot-4-settings.png` |
| Small Promo Tile | 440×280 | ✅ Ready | `store-assets/promo-small-440x280.png` |

### Screenshot Notes
1. The popup open on a business website, with the name, phones, emails and social profiles it found.
2. The dashboard with a page of leads, statuses visible, light mode.
3. Dark mode, editing a lead in the side sheet.
4. Settings: storage, export, backup, restore and clear all.

All are rendered from the production build by `pnpm build && pnpm store:screenshots`
(`tests/store/screenshots.spec.ts`). Re-run it whenever the UI changes. Every business is made up
(`.example` domains, UK drama-range phone numbers 020 7946 0xxx). The demo website is
`store-assets/demo-site.html`. Screenshot 1 is a composite: Chrome automation can't open the real
toolbar popup, so the real popup page (fed a real scan of the demo site) is placed where Chrome
shows it.

## Permissions Justification

| Permission | Type | Justification |
|------------|------|---------------|
| `activeTab` | permissions | When the user clicks the Leadlet toolbar button, Leadlet reads the business contact details (name, phone numbers, email addresses, social profile links) shown on the page in that tab, so the user can review and save them. Access is limited to that one tab, starts only with the user's click, and ends when the tab navigates away. Leadlet has no other access to websites. |
| `scripting` | permissions | Runs Leadlet's own bundled contact-finder in the tab the user clicked Leadlet on (access granted by `activeTab`). If the user then clicks "Scan contact pages", the same script reads up to 3 pages of that same website (e.g. Contact, About), without cookies, to find details missing from the current page. No code is downloaded and no other sites are accessed. |

No host permissions, no content scripts, no background access to pages.

**Remote code:** No. All code is bundled in the package.

## Privacy & Data Use

### Data Collection

Leadlet handles user data only on the user's device. Nothing is transmitted to the developer or any
third party. Declare the categories below as handled, with the certifications, so the form matches
the privacy policy.

| Data Type | Handled? | Transmitted Off-Device? | Purpose | Shared with Third Parties? |
|-----------|-----------|------------------------|---------|---------------------------|
| Personally identifiable info | Yes: business names, phone numbers, emails the user saves | No | The user's lead list | No |
| Health info | No | - | - | - |
| Financial info | No | - | - | - |
| Authentication info | No | - | - | - |
| Personal communications | No | - | - | - |
| Location | No (postal addresses are not captured) | - | - | - |
| Web history | No (no record of visited or scanned pages) | - | - | - |
| User activity | No | - | - | - |
| Website content | Yes: contact details read from the page the user scans | No | Pre-filling the lead form | No |

### Data Use Certification
- [x] Data is NOT sold to third parties
- [x] Data is NOT used for purposes unrelated to the extension's core functionality
- [x] Data is NOT used for creditworthiness or lending purposes

## Privacy Policy

**Privacy Policy URL**: https://github.com/Sudip-Santra/leadlet/blob/main/docs/privacy-policy.md
(source: [docs/privacy-policy.md](docs/privacy-policy.md); keep the repository public and the file at this path).

## Distribution

**Visibility**: _to decide_ (Public / Unlisted / Private)
**Regions**: _to decide_

## Developer Info

**Publisher Name**: _to fill in_
**Contact Email**: work.sudip16@gmail.com (shown publicly; must be monitored)
**Support URL / Email**: work.sudip16@gmail.com
**Homepage URL**: _optional_

## Version History

| Version | Date | Changes | Status |
|---------|------|---------|--------|
| 1.0.0 | 2026-12-07 | First release: one-click capture with an optional deeper scan, editable preview, duplicate detection and rescan-merge, dashboard (search, filters, statuses), CSV export, JSON backup/restore. | Draft |

## Review Notes

### Known Issues / Limitations
- Some websites build their contact pages with scripts. Those pages can't be read by the deeper scan, which never runs page scripts (PROJECT.md §18).
- Data is lost if the extension is uninstalled or browser data is cleared. Settings tells users to keep a backup.
- The name "Leadlet", its trademark status and the store listing's availability have not been checked (PROJECT.md §18).

### Rejection History
None yet.
