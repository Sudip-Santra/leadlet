import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js/min';
import type { Candidate, CandidateSource, Confidence } from '../types';

/**
 * Phone extraction (PROJECT.md §9.3).
 * E.164 only when the country is reliable (explicit +/00 prefix, structured address, page locale).
 * Never assumes a default country; ambiguous numbers from trusted sources are kept as written.
 */

const EXT_RE = /\s*(?:;\s*ext=|,?\s*(?:ext\.?|extension|x|#)\s*)(\d{1,6})\s*$/i;
const DATE_RE = /^\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}$/;
const YEAR_RANGE_RE = /^(?:19|20)\d{2}\s*[-–]\s*(?:19|20)\d{2}$/;
/** Phone-looking runs in text; boundaries keep us out of IDs like "GST27AAA1234". */
const TEXT_PHONE_RE = /(?<![\w+@/.])(?:\+|00)?\(?\d[\d\s().\-/]{5,22}\d(?:\s*(?:ext\.?|x|#)\s*\d{1,6})?(?![\w@])/gi;

function cleanRaw(raw: string): string {
  let s = raw.trim();
  if (/^tel:/i.test(s)) {
    s = s.replace(/^tel:/i, '');
    try {
      s = decodeURIComponent(s);
    } catch {
      // keep as-is
    }
  }
  return s.replace(/[‐-―]/g, '-').replace(/\s+/g, ' ').trim();
}

/**
 * Returns a normalized phone, or null to reject.
 * `strict` (body text) requires a number that validates with a known country.
 */
export function normalizePhoneCandidate(raw: string, country: string | undefined, strict: boolean): string | null {
  let s = cleanRaw(raw);
  if (!s || s.length > 40) return null;

  let ext: string | undefined;
  const extMatch = s.match(EXT_RE);
  if (extMatch) {
    ext = extMatch[1];
    s = s.slice(0, extMatch.index).trim();
  }

  if (DATE_RE.test(s) || YEAR_RANGE_RE.test(s)) return null;
  const digits = s.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) return null;
  if (/^(\d)\1+$/.test(digits)) return null; // 0000000, 1111111
  if (!/^[+(]?[\d\s().\-/]+$/.test(s)) return null;

  const international = s.startsWith('+') || s.startsWith('00');
  const input = s.startsWith('00') ? `+${s.slice(2)}` : s;
  const region = country && /^[A-Z]{2}$/.test(country) ? (country as CountryCode) : undefined;

  if (international || region) {
    const parsed = parsePhoneNumberFromString(input, international ? undefined : region);
    if (parsed?.isValid()) return ext ? `${parsed.number} ext. ${ext}` : parsed.number;
    if (international || strict) return null;
  }
  if (strict) return null;
  // Ambiguous but plausible: keep as written for the user to review.
  return ext ? `${s} ext. ${ext}` : s;
}

export interface PhoneContext {
  page: string;
  country?: string;
}

export function phoneFromLink(href: string, ctx: PhoneContext): Candidate | null {
  const value = normalizePhoneCandidate(href, ctx.country, false);
  return value ? { value, confidence: 'high', source: 'link', page: ctx.page } : null;
}

export function phonesFromStructured(values: readonly string[], ctx: PhoneContext): Candidate[] {
  return values.flatMap((v) => {
    const value = normalizePhoneCandidate(v, ctx.country, false);
    return value ? [{ value, confidence: 'high' as const, source: 'structured' as const, page: ctx.page }] : [];
  });
}

/** Phones in free text. Contact regions keep ambiguous numbers; body text needs a validating number. */
export function phonesFromText(text: string, region: 'contact' | 'body', ctx: PhoneContext): Candidate[] {
  const confidence: Confidence = region === 'contact' ? 'medium' : 'low';
  const source: CandidateSource = region;
  const out: Candidate[] = [];
  for (const m of text.matchAll(TEXT_PHONE_RE)) {
    const raw = m[0];
    // Unformatted digit runs in body text are usually IDs; require + or grouping there.
    if (region === 'body' && !/[+\s().-]/.test(raw)) continue;
    const value = normalizePhoneCandidate(raw, ctx.country, region === 'body');
    if (value) out.push({ value, confidence, source, page: ctx.page });
    if (out.length >= 40) break;
  }
  return out;
}

/** Key for de-duplication: digits only (E.164 and the written form of one number collapse when equal). */
export function phoneKey(value: string): string {
  return value.replace(/\D/g, '');
}
