import { SCAN_LIMITS } from './types';

/** Finds up to three same-origin contact/about pages worth a deeper scan (PROJECT.md §9.1 step 5). */

const PATTERNS: [RegExp, number][] = [
  [/\b(?:contact(?:[-_ ]?us)?|get[-_ ]in[-_ ]touch|reach[-_ ]us|kontakt|contacto|contatti|enquir(?:y|e)|inquiry|locations?|find[-_ ]us)\b/i, 10],
  [/\b(?:about(?:[-_ ]us)?|who[-_ ]we[-_ ]are|our[-_ ]story|company|impressum|imprint|team)\b/i, 5],
  [/\b(?:support|help|offices?|visit[-_ ]us)\b/i, 2],
];
const SKIP_PATH = /\.(?:pdf|jpe?g|png|gif|svg|webp|zip|docx?|xlsx?|pptx?|mp4|mp3)$|\/(?:wp-admin|wp-login|login|signin|sign-in|logout|cart|checkout|account|my-account|feed)(?:\/|$)|^\/(?:blog|news|articles?|posts?|tags?|category|categories|\d{4})\//i;

export function discoverPages(doc: Document, pageUrl: string): string[] {
  const current = new URL(pageUrl);
  const scored = new Map<string, number>();

  for (const a of doc.querySelectorAll<HTMLAnchorElement>('a[href]')) {
    let url: URL;
    try {
      url = new URL(a.getAttribute('href') ?? '', current);
    } catch {
      continue;
    }
    if (url.origin !== current.origin || (url.protocol !== 'https:' && url.protocol !== 'http:')) continue;
    if (SKIP_PATH.test(url.pathname)) continue;
    url.hash = '';
    url.search = '';
    const key = url.href;
    if (key === `${current.origin}${current.pathname}` || url.pathname === current.pathname) continue;

    const label = `${a.textContent ?? ''} ${a.getAttribute('title') ?? ''} ${a.getAttribute('aria-label') ?? ''}`;
    const path = decodeURIComponent(url.pathname);
    let score = 0;
    for (const [re, weight] of PATTERNS) {
      if (re.test(path)) score = Math.max(score, weight);
      if (re.test(label)) score = Math.max(score, weight - 1);
    }
    if (score === 0) continue;
    if (a.closest('nav, header, footer, [role="navigation"], [role="contentinfo"]')) score += 1;
    // Prefer shallow paths: /contact over /blog/2021/how-to-contact-us.
    score -= 3 * Math.max(0, path.split('/').filter(Boolean).length - 1);
    if (score > (scored.get(key) ?? 0)) scored.set(key, score);
  }

  return [...scored.entries()]
    .filter(([, s]) => s > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, SCAN_LIMITS.maxPages)
    .map(([url]) => url);
}
