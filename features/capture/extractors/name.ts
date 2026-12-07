import type { Candidate } from '../types';
import { metaContent } from './dom';
import type { LdOrganization } from './jsonld';

/** Business-name candidates (PROJECT.md §9.2), best first. The hostname is the last, editable fallback. */

const GENERIC = /^(?:home(?:page)?|welcome|index|official (?:site|website)|main page|contact(?: us)?|about(?: us)?|untitled|default|page not found|404)$/i;
const TITLE_SEPARATORS = /\s+[|–—•·:»\-]\s+/;

function cleanName(raw: string | undefined | null): string | undefined {
  if (!raw) return undefined;
  const s = raw
    .replace(/\s+/g, ' ')
    .replace(/^welcome to\s+/i, '')
    .replace(/\s*[-|–—]\s*$/, '')
    .trim();
  if (s.length < 2 || s.length > 120 || GENERIC.test(s)) return undefined;
  return s;
}

/** Letters/digits only, for loose comparison with the hostname. */
const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Picks the title segment that looks like a brand: matches the hostname, else the last segment. */
export function nameFromTitle(title: string, siteKey: string): string | undefined {
  const parts = title
    .split(TITLE_SEPARATORS)
    .map((p) => cleanName(p))
    .filter((p): p is string => p !== undefined);
  if (!parts.length) return undefined;
  const hostLabel = squash(siteKey.split('.')[0] ?? '');
  const matching = parts.find((p) => {
    const sq = squash(p);
    return sq.length >= 3 && (hostLabel.includes(sq) || sq.includes(hostLabel));
  });
  if (matching) return matching;
  return parts.length > 1 ? parts[parts.length - 1] : parts[0];
}

/** "© 2024 Acme Interiors Pvt. Ltd. All rights reserved." -> "Acme Interiors Pvt. Ltd." */
export function nameFromCopyright(text: string): string | undefined {
  const m = text.match(/(?:©|\(c\)|copyright)\s*(?:©\s*)?(?:(?:19|20)\d{2}(?:\s*[-–]\s*(?:19|20)\d{2}|\s*[-–]\s*present)?)?\s*[,.]?\s*([^\n|•]{2,80}?)(?:\s*,?\s*all rights reserved|\s*\||\s*•|\n|$)/i);
  let raw = m?.[1]?.replace(/^by\s+/i, '').trim();
  // Drop a sentence-ending period, but keep the one in "Pvt. Ltd." / "Inc.".
  if (raw && !/\b(?:ltd|inc|co|corp|llc|llp|pvt)\.$/i.test(raw)) raw = raw.replace(/\.$/, '');
  const name = cleanName(raw);
  if (!name || /^(?:all rights reserved|the authors?)$/i.test(name) || /(?:19|20)\d{2}/.test(name)) return undefined;
  return name;
}

export function extractNames(
  doc: Document,
  ctx: { page: string; siteKey: string; org?: LdOrganization; footerText: string },
): Candidate[] {
  const { page } = ctx;
  const out: Candidate[] = [];
  const push = (value: string | undefined, confidence: Candidate['confidence'], source: Candidate['source']) => {
    if (value) out.push({ value, confidence, source, page });
  };

  push(cleanName(ctx.org?.name), 'high', 'structured');
  push(cleanName(metaContent(doc, 'meta[property="og:site_name"]')), 'high', 'meta');
  push(cleanName(metaContent(doc, 'meta[name="application-name"]')), 'medium', 'meta');

  const logo = doc.querySelector<HTMLImageElement>(
    'header img[alt], [class*="logo" i] img[alt], img[class*="logo" i][alt], img[id*="logo" i][alt], a[class*="brand" i] img[alt]',
  );
  push(cleanName(logo?.getAttribute('alt')?.replace(/\s*\blogo\b\s*/gi, ' ')), 'medium', 'contact');
  push(nameFromCopyright(ctx.footerText), 'medium', 'contact');

  const title = doc.querySelector('title')?.textContent ?? metaContent(doc, 'meta[property="og:title"]');
  if (title) push(nameFromTitle(title, ctx.siteKey), 'low', 'meta');

  push(ctx.siteKey, 'low', 'meta');
  return out;
}
