import * as v from 'valibot';
import type { ScanEvidence } from '@/components/capture/evidence';
import { emptyDraft, type LeadDraft } from '@/components/leads/lead-form';
import { normalizeEmail } from '@/features/leads/validation';
import { MAX_SOCIALS_PER_PLATFORM, parseSocialLink } from '@/lib/socials';
import { normalizeMapsUrl, normalizeWebsite } from '@/lib/urls';
import { industryFromCategory } from '../extractors/industry';
import { normalizePhoneCandidate } from '../extractors/phones';
import type { Candidate, IndustryGuess } from '../types';
import { MAPS_LIMITS } from './types';

/**
 * Popup side of Google Maps mode: checks what the injected reader returned (the page is untrusted),
 * then turns the place into a form draft and preview evidence. Nothing here is saved by itself.
 */

export interface MapsPlace {
  /** Missing while Maps hasn't put the place ID in the URL yet (see RawPlace). */
  mapsUrl?: string;
  name: string;
  category?: string;
  phones: string[];
  emails: string[];
  socials: string[];
  website?: string;
  industry?: IndustryGuess;
}

export type MapsScanResult = { kind: 'place'; place: MapsPlace } | { kind: 'none' };

const value = v.pipe(v.string(), v.maxLength(MAPS_LIMITS.maxValueLength));
const values = v.pipe(v.array(value), v.maxLength(MAPS_LIMITS.maxLinks));
const RawMapsScanSchema = v.object({
  url: v.pipe(v.string(), v.maxLength(MAPS_LIMITS.maxValueLength * 8)),
  place: v.optional(
    v.object({
      mapsUrl: v.optional(value),
      name: v.pipe(value, v.minLength(1)),
      category: v.optional(value),
      phone: v.optional(value),
      website: v.optional(value),
      emails: values,
      links: values,
    }),
  ),
});

/** Validates a Maps reader result; null when it isn't one. A place that fails the checks counts as none. */
export function parseMapsScan(input: unknown): MapsScanResult | null {
  const parsed = v.safeParse(RawMapsScanSchema, input);
  if (!parsed.success) return null;
  const raw = parsed.output.place;
  if (!raw) return { kind: 'none' };

  // The key must already be canonical: anything else didn't come from our reader.
  const id = raw.mapsUrl === undefined ? undefined : normalizeMapsUrl(raw.mapsUrl);
  const name = raw.name.replace(/\s+/g, ' ').trim();
  if (id === null || (id && id.mapsUrl !== raw.mapsUrl) || !name) return { kind: 'none' };

  const website = raw.website ? normalizeWebsite(raw.website)?.website : undefined;
  // No country: the Maps UI locale says nothing about the place (CLAUDE.md: never assume one).
  const phone = raw.phone ? normalizePhoneCandidate(raw.phone, undefined, false) : null;
  const emails = [...new Set(raw.emails.map(normalizeEmail).filter((e): e is string => e !== null))];
  const perPlatform = new Map<string, number>();
  const socials = [
    ...new Set(
      raw.links.flatMap((l) => {
        const s = parseSocialLink(l);
        return s ? [s] : [];
      }).filter((s) => {
        const n = perPlatform.get(s.platform) ?? 0;
        perPlatform.set(s.platform, n + 1);
        return n < MAX_SOCIALS_PER_PLATFORM;
      }).map((s) => s.url),
    ),
  ];
  const category = raw.category?.trim() || undefined;
  const industry = category ? industryFromCategory(category) : undefined;
  return {
    kind: 'place',
    place: {
      ...(id ? { mapsUrl: id.mapsUrl } : {}),
      name,
      phones: phone ? [phone] : [],
      emails,
      socials,
      ...(category ? { category } : {}),
      ...(website ? { website } : {}),
      ...(industry ? { industry } : {}),
    },
  };
}

/** The editable form for the place, prefilled from its listing. */
export function placeDraft(place: MapsPlace): LeadDraft {
  return {
    ...emptyDraft(place.website ?? ''),
    name: place.name,
    mapsUrl: place.mapsUrl ?? '',
    phones: place.phones,
    emails: place.emails,
    socials: place.socials,
    industry: place.industry?.key ?? '',
  };
}

/** Confidence tags for the preview: everything comes straight from the listing. */
export function placeEvidence(place: MapsPlace): ScanEvidence {
  const c = (value: string): Candidate => ({ value, confidence: 'high', source: 'maps', page: place.mapsUrl ?? '' });
  return {
    names: [c(place.name)],
    phones: place.phones.map(c),
    emails: place.emails.map(c),
    socials: place.socials.flatMap((url) => {
      const platform = parseSocialLink(url)?.platform;
      return platform ? [{ ...c(url), platform }] : [];
    }),
  };
}
