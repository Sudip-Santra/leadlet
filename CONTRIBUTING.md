# Contributing to Leadlet

Thanks for helping make Leadlet better. Bug reports, fixes, new extractor cases, docs and ideas are all welcome, and you don't need to be an expert to help.

By taking part you agree to follow our [Code of Conduct](CODE_OF_CONDUCT.md).

## Ways to help

- **Report a bug**: a site where Leadlet missed a phone, email or social profile, or picked up the wrong one, is very useful. Use the [bug report form](https://github.com/Sudip-Santra/leadlet/issues/new?template=bug_report.yml).
- **Suggest a feature**: open a [feature request](https://github.com/Sudip-Santra/leadlet/issues/new?template=feature_request.yml) first, so we can agree on it before you build it.
- **Fix something**: look for issues labelled [`good first issue`](https://github.com/Sudip-Santra/leadlet/labels/good%20first%20issue) or [`help wanted`](https://github.com/Sudip-Santra/leadlet/labels/help%20wanted).
- **Improve the docs**: the [README](README.md) and this guide.

Security problems: please don't open a public issue. See [SECURITY.md](SECURITY.md).

## Before you start

- For anything bigger than a small fix, **open or comment on an issue first** and say you're working on it. That avoids two people doing the same work, or building something that doesn't fit.
- Read [CLAUDE.md](CLAUDE.md) (the engineering rules) and the relevant part of [PROJECT.md](PROJECT.md) (the full spec). They're short and explain why things are the way they are.

## What Leadlet will never do

These rules protect users' privacy and are the reason Leadlet exists. Pull requests that break them can't be merged:

- **No network calls** to any server we own or any third party: no backend, analytics, telemetry, error reporting, AI APIs or remotely hosted code. The only requests allowed are the same-origin page fetches of the optional deeper scan.
- **Never make up data.** If a detail isn't on the website, the field stays empty. No guessed country codes, profiles or industries.
- **Nothing scans until the user clicks.** No content scripts in the manifest, no background crawling.
- **No new permissions** beyond `activeTab` and `scripting` unless agreed in an issue first.
- **Never save page HTML, page text or screenshots.** Only the lead's fields are stored.
- **No `dangerouslySetInnerHTML`**, and no native `<select>` (use the components in `components/ui/`).
- **Not a bulk scraper.** Leadlet saves one business at a time, the one the user is looking at.

## Set up

You need Node.js 22+, pnpm 10 (`corepack enable`), Google Chrome and Git.

```bash
# Fork the repo on GitHub, then:
git clone https://github.com/<your-username>/leadlet.git
cd leadlet
pnpm install
pnpm dev        # opens a Chrome window with Leadlet loaded and hot reload on
```

To load a production build in your own Chrome: `pnpm build`, then `chrome://extensions` → **Developer mode** → **Load unpacked** → `.output/chrome-mv3`.

## Make your change

1. Create a branch from `main`: `git checkout -b fix/phone-extensions` (use `fix/`, `feat/`, `docs/` or `chore/`).
2. Keep the change focused: one fix or feature per pull request.
3. Follow the conventions in [CLAUDE.md](CLAUDE.md): strict TypeScript (no `any`), build UI from `components/ui/`, use the semantic colour classes (never hard-coded colours), 2px corners.
4. Add or update tests:
   - **Extractor changes**: add an HTML fixture in `tests/fixtures/` and a case in `tests/unit/extract.test.ts`. Never test against live websites.
   - **Database or schema changes**: a new `db.version(n)` with an upgrade function and a migration test.
   - **URL or `siteKey` changes**: cover http/https, www, subdomains, ports, IDN hosts and IP addresses.
   - See section 14 of the [README](README.md#14-making-changes-checklists) for the full checklists.
5. Run the checks. All of them must pass:

   ```bash
   pnpm typecheck && pnpm lint && pnpm test && pnpm build
   ```

   Also run `pnpm test:e2e` if you touched the popup, capture or dashboard, and `pnpm test:perf` if you touched queries, the leads table or the extractor.

## Commit messages

Write a short summary in plain English that says what changed, for example:

```
Keep phone extensions when converting to international format
```

Add a few lines of detail underneath if the why isn't obvious.

## Open a pull request

1. Push your branch to your fork and open a pull request against `main`.
2. Fill in the pull request template: what changed, why, and how you tested it. Link the issue (`Fixes #123`).
3. Add screenshots for any UI change, in light and dark mode.
4. GitHub Actions runs typecheck, lint, unit tests and the build. Fix anything it flags.
5. A maintainer will review it. Small changes are usually reviewed within a few days. Please be patient and keep the discussion friendly.

Once it's merged, your change goes out with the next Chrome Web Store release, and you'll be credited in the release notes.

## Licence

Leadlet is released under the [MIT License](LICENSE). By contributing, you agree that your contributions are licensed under it too.

## Questions

Open an issue, or email intalix2025@gmail.com.
