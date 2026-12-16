import * as v from 'valibot';
import { INDUSTRY_KEYS, type IndustryKey } from '@/constants/industries';
import { LeadStatus, STATUS_ORDER } from '@/constants/statuses';
import { groupSocialLinks, MAX_SOCIALS_PER_PLATFORM, parseSocialLink, SOCIAL_PLATFORMS } from '@/lib/socials';
import { normalizeMapsUrl, normalizeWebsite } from '@/lib/urls';
import type { Lead, LeadInput } from './types';

export const LIMITS = {
  name: 200,
  perList: 20,
  phone: 40,
  email: 254,
  url: 500,
} as const;

export type LeadField = 'name' | 'website' | 'mapsUrl' | 'phones' | 'emails' | 'socials' | 'industry' | 'status';

export class LeadValidationError extends Error {
  constructor(readonly issues: Partial<Record<LeadField, string>>) {
    super(Object.values(issues)[0] ?? 'Invalid lead');
    this.name = 'LeadValidationError';
  }
}

// --- Stored-record schema: every write is checked against this ---------------------------------

const nonEmpty = (max: number) => v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(max));
const list = (max: number) => v.optional(v.pipe(v.array(nonEmpty(max)), v.minLength(1), v.maxLength(LIMITS.perList)));
const timestamp = v.pipe(v.number(), v.integer(), v.minValue(0));

const SocialsSchema = v.pipe(
  v.record(
    v.picklist(SOCIAL_PLATFORMS),
    v.pipe(
      v.array(v.pipe(v.string(), v.maxLength(LIMITS.url))),
      v.minLength(1),
      v.maxLength(MAX_SOCIALS_PER_PLATFORM),
    ),
  ),
  v.check((rec) => Object.keys(rec).length > 0, 'socials must not be empty'),
  v.check(
    (rec) => Object.entries(rec).every(([platform, urls]) => urls.every((u) => parseSocialLink(u)?.platform === platform)),
    'socials contain an unsupported or mismatched link',
  ),
);

export const StoredLeadSchema = v.pipe(
  v.object({
    id: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1))),
    name: nonEmpty(LIMITS.name),
    nameLower: v.string(),
    website: v.optional(
      v.pipe(
        v.string(),
        v.check((s) => normalizeWebsite(s)?.website === s, 'website must be a normalized http(s) origin'),
      ),
    ),
    mapsUrl: v.optional(
      v.pipe(
        v.string(),
        v.check((s) => normalizeMapsUrl(s)?.mapsUrl === s, 'mapsUrl must be a canonical Google Maps place link'),
      ),
    ),
    siteKey: v.pipe(v.string(), v.minLength(1)),
    phones: list(LIMITS.phone),
    emails: list(LIMITS.email),
    socials: v.optional(SocialsSchema),
    industry: v.optional(v.picklist(INDUSTRY_KEYS)),
    status: v.picklist(STATUS_ORDER),
    createdAt: timestamp,
    updatedAt: timestamp,
  }),
  v.check((l) => l.website !== undefined || l.mapsUrl !== undefined, 'a lead needs a website or a Google Maps link'),
  v.check(
    (l) => l.siteKey === (l.website ? normalizeWebsite(l.website)?.siteKey : normalizeMapsUrl(l.mapsUrl ?? '')?.siteKey),
    'siteKey does not match the website or Google Maps link',
  ),
);

// --- Input normalization ----------------------------------------------------------------------

const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i;
const PHONE_CHARS = /^[0-9+()\-.\s/]*(?:\s*(?:ext\.?|x|#)\s*\d{1,6})?$/i;

function cleanList(values: readonly string[] | undefined): string[] {
  return (values ?? []).map((s) => s.trim()).filter(Boolean);
}

function dedupeBy(values: string[], key: (s: string) => string): string[] {
  const seen = new Set<string>();
  return values.filter((s) => {
    const k = key(s);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

export function normalizeEmail(raw: string): string | null {
  const s = raw.trim().replace(/^mailto:/i, '').split('?')[0] ?? '';
  const at = s.lastIndexOf('@');
  if (at < 1) return null;
  const email = `${s.slice(0, at)}@${s.slice(at + 1).toLowerCase()}`;
  return email.length <= LIMITS.email && EMAIL_RE.test(email) ? email : null;
}

export function normalizePhone(raw: string): string | null {
  const s = raw.trim().replace(/^tel:/i, '').replace(/\s+/g, ' ');
  const digits = s.replace(/\D/g, '');
  if (s.length > LIMITS.phone || digits.length < 6 || digits.length > 18) return null;
  return PHONE_CHARS.test(s) ? s : null;
}

export interface NormalizedFields {
  name: string;
  nameLower: string;
  website?: string;
  mapsUrl?: string;
  siteKey: string;
  phones?: string[];
  emails?: string[];
  socials?: Lead['socials'];
  industry?: IndustryKey;
  status: LeadStatus;
}

/** Normalizes raw input into storable fields. Throws LeadValidationError with per-field messages. */
export function normalizeLeadInput(input: LeadInput, fallbackStatus: LeadStatus = LeadStatus.NEW): NormalizedFields {
  const issues: Partial<Record<LeadField, string>> = {};

  const name = input.name.trim().replace(/\s+/g, ' ');
  if (!name) issues.name = 'Business name is required.';
  else if (name.length > LIMITS.name) issues.name = `Business name must be at most ${LIMITS.name} characters.`;

  const websiteRaw = input.website?.trim() ?? '';
  const mapsRaw = input.mapsUrl?.trim() ?? '';
  const site = websiteRaw ? normalizeWebsite(websiteRaw) : null;
  const place = mapsRaw ? normalizeMapsUrl(mapsRaw) : null;
  if (websiteRaw && !site) issues.website = 'Enter a valid website, e.g. https://example.com.';
  if (mapsRaw && !place) issues.mapsUrl = 'Paste the full Google Maps link of the place (short maps.app.goo.gl links aren’t supported).';
  if (!websiteRaw && !mapsRaw) issues.website = 'Enter a website or a Google Maps link.';
  // The website decides identity when there is one; a Maps-only lead is identified by its place.
  const siteKey = site?.siteKey ?? place?.siteKey;

  const phonesRaw = cleanList(input.phones);
  const phones = phonesRaw.map(normalizePhone);
  if (phones.some((p) => p === null)) issues.phones = 'One of the phone numbers doesn’t look valid.';

  const emailsRaw = cleanList(input.emails);
  const emails = emailsRaw.map(normalizeEmail);
  if (emails.some((e) => e === null)) issues.emails = 'One of the email addresses doesn’t look valid.';

  const socialsRaw = cleanList(input.socials);
  if (socialsRaw.some((s) => !parseSocialLink(s))) issues.socials = 'Use profile links from a supported platform.';

  const industry = input.industry || undefined;
  if (industry && !INDUSTRY_KEYS.includes(industry)) issues.industry = 'Unknown industry.';

  const status = input.status ?? fallbackStatus;
  if (!STATUS_ORDER.includes(status)) issues.status = 'Unknown status.';

  const phoneList = dedupeBy(phones.filter((p): p is string => p !== null), (p) => p.replace(/\D/g, ''));
  const emailList = dedupeBy(emails.filter((e): e is string => e !== null), (e) => e.toLowerCase());
  if (phoneList.length > LIMITS.perList) issues.phones = `At most ${LIMITS.perList} phone numbers.`;
  if (emailList.length > LIMITS.perList) issues.emails = `At most ${LIMITS.perList} email addresses.`;

  if (Object.keys(issues).length || !siteKey) throw new LeadValidationError(issues);

  const socials = groupSocialLinks(socialsRaw);
  return {
    name,
    nameLower: name.toLocaleLowerCase(),
    ...(site ? { website: site.website } : {}),
    ...(place ? { mapsUrl: place.mapsUrl } : {}),
    siteKey,
    ...(phoneList.length ? { phones: phoneList } : {}),
    ...(emailList.length ? { emails: emailList } : {}),
    ...(Object.keys(socials).length ? { socials } : {}),
    ...(industry ? { industry } : {}),
    status,
  };
}

/** Final gate before any write. */
export function assertStorable(lead: Lead): Lead {
  const result = v.safeParse(StoredLeadSchema, lead);
  if (!result.success) {
    throw new LeadValidationError({ name: result.issues[0]?.message ?? 'Invalid lead record.' });
  }
  return lead;
}
