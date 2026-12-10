# Security policy

Leadlet handles people's saved leads, so we take security and privacy reports seriously.

## Supported versions

Only the latest version on the [Chrome Web Store](https://chromewebstore.google.com/detail/leadlet/oclmnlflpieiibhmcckhckcapfbcinap) gets security fixes. Chrome updates extensions automatically.

## Reporting a vulnerability

**Please don't report security problems in a public issue.** Instead, either:

- use GitHub's [private vulnerability reporting](https://github.com/Sudip-Santra/leadlet/security/advisories/new), or
- email **intalix2025@gmail.com** with the subject "Leadlet security".

Please include:

- what the problem is and what an attacker could do with it,
- the steps to reproduce it (a test page or HTML snippet helps a lot),
- the Leadlet and Chrome versions you used.

You'll get a reply within 5 days. We'll keep you updated while we fix it and credit you in the release notes, unless you'd rather stay anonymous. Please give us a reasonable time to release a fix before you talk about it publicly.

## What counts

Examples of things we want to hear about:

- a web page that can run code in the extension, read saved leads or reach the extension's pages,
- HTML or links from a scanned page that end up unescaped in the popup or dashboard,
- any network request the extension makes other than the user-started, same-origin deeper scan,
- CSV export cells that run as formulas in a spreadsheet,
- a backup file that can corrupt or overwrite data in ways the restore options don't allow.

Leadlet stores leads unencrypted in the browser profile by design (see the [privacy policy](https://leadlet.cloud/privacy)), so someone with access to your computer's browser profile being able to read them isn't a vulnerability.
