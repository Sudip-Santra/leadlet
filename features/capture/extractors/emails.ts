import type { Candidate, CandidateSource, Confidence } from '../types';

/** Email extraction (PROJECT.md §9.4). No mailbox verification of any kind. */

const EMAIL_IN_TEXT = /[a-z0-9][a-z0-9._%+-]{0,63}@[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?)*\.[a-z]{2,24}/gi;
const EMAIL_EXACT = /^[a-z0-9][a-z0-9._%+-]{0,63}@[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?)*\.[a-z]{2,24}$/i;

const ASSET_TLD = /\.(?:png|jpe?g|gif|svg|webp|avif|ico|bmp|css|js|mjs|json|woff2?|ttf|mp4|webm|pdf)$/i;
const PLACEHOLDER_LOCAL = /^(?:name|email|e-?mail|your(?:name|email|mail)?|user(?:name)?|someone|somebody|test|example|john\.?doe|jane\.?doe|first\.?last|firstname\.?lastname|me|abc|xyz)$/i;
const PLACEHOLDER_DOMAIN =
  /(?:^|\.)(?:example\.(?:com|org|net)|domain\.(?:com|tld)|email\.com|yourdomain\.com|yoursite\.com|yourcompany\.com|mysite\.com|company\.com|website\.com|sentry\.io|sentry\.wixpress\.com|sentry-next\.wixpress\.com|wixpress\.com|test\.com|localhost)$/i;

/** "name [at] domain [dot] com" style obfuscation, only with explicit brackets to avoid false positives. */
export function deobfuscate(text: string): string {
  return text
    .replace(/\s*[[({]\s*at\s*[\])}]\s*/gi, '@')
    .replace(/\s*[[({]\s*dot\s*[\])}]\s*/gi, '.');
}

/** Returns a cleaned email (domain lowercased) or null if invalid or a placeholder/asset. */
export function normalizeEmailCandidate(raw: string): string | null {
  let s = raw.trim().replace(/^mailto:/i, '');
  s = s.split('?')[0] ?? '';
  try {
    s = decodeURIComponent(s);
  } catch {
    // keep as-is
  }
  s = s.trim().replace(/^[<("'[]+|[>)"'\].,;:]+$/g, '');
  // mailto:a@x.com,b@x.com -> first recipient
  s = s.split(',')[0]?.trim() ?? '';
  if (!EMAIL_EXACT.test(s) || s.length > 254) return null;
  const at = s.lastIndexOf('@');
  const local = s.slice(0, at);
  const domain = s.slice(at + 1).toLowerCase();
  if (ASSET_TLD.test(domain) || /@\d+x\./i.test(s)) return null; // logo@2x.png
  if (PLACEHOLDER_LOCAL.test(local) || PLACEHOLDER_DOMAIN.test(domain)) return null;
  if (/^[a-f0-9]{20,}$/i.test(local)) return null; // tracking hashes
  return `${local}@${domain}`;
}

export function emailsFromMailto(href: string, page: string): Candidate[] {
  const recipients = href.replace(/^mailto:/i, '').split('?')[0]?.split(',') ?? [];
  return recipients.flatMap((r) => {
    const value = normalizeEmailCandidate(r);
    return value ? [{ value, confidence: 'high' as const, source: 'link' as const, page }] : [];
  });
}

export function emailsFromStructured(values: readonly string[], page: string): Candidate[] {
  return values.flatMap((v) => {
    const value = normalizeEmailCandidate(v);
    return value ? [{ value, confidence: 'high' as const, source: 'structured' as const, page }] : [];
  });
}

export function emailsFromText(text: string, region: 'contact' | 'body', page: string): Candidate[] {
  const confidence: Confidence = region === 'contact' ? 'medium' : 'low';
  const source: CandidateSource = region;
  const out: Candidate[] = [];
  for (const m of deobfuscate(text).matchAll(EMAIL_IN_TEXT)) {
    const value = normalizeEmailCandidate(m[0]);
    if (value) out.push({ value, confidence, source, page });
    if (out.length >= 40) break;
  }
  return out;
}

const ROLE_MAILBOX = /^(?:info|contact|hello|hi|sales|enquir(?:y|ies)|inquir(?:y|ies)|office|admin|support|team|mail|business|bookings?|reservations?)$/i;

/** Ranking bonus: same-site addresses first, then role mailboxes (§9.4). */
export function emailAffinity(email: string, siteKey: string): number {
  const at = email.lastIndexOf('@');
  const domain = email.slice(at + 1);
  const local = email.slice(0, at);
  let score = 0;
  // Same host, a subdomain of it, or its parent (shop.acme.com <-> acme.com).
  if (domain === siteKey || domain.endsWith(`.${siteKey}`) || siteKey.endsWith(`.${domain}`)) score += 2;
  if (ROLE_MAILBOX.test(local)) score += 1;
  return score;
}
