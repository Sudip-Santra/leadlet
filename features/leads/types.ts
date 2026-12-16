import type { IndustryKey } from '@/constants/industries';
import type { LeadStatus } from '@/constants/statuses';
import type { SocialPlatform } from '@/lib/socials';

export type { IndustryKey, LeadStatus, SocialPlatform };

/** A stored lead (PROJECT.md §7.1). Empty optional fields are omitted, never stored as [] or "". */
export interface Lead {
  id?: number;
  name: string;
  /** Derived by the repository: name.trim().toLocaleLowerCase(). */
  nameLower: string;
  /** Normalized origin, e.g. "https://www.acme.com". A lead has a website, a mapsUrl, or both. */
  website?: string;
  /** Canonical Google Maps place link, e.g. "https://maps.google.com/?cid=123". */
  mapsUrl?: string;
  /** Derived by the repository: duplicate key, e.g. "acme.com", or "maps:123" without a website. */
  siteKey: string;
  phones?: string[];
  emails?: string[];
  socials?: Partial<Record<SocialPlatform, string[]>>;
  industry?: IndustryKey;
  status: LeadStatus;
  createdAt: number;
  updatedAt: number;
}

/** What callers (popup, sheet, import) hand to the repository. Raw values; the repository normalizes. */
export interface LeadInput {
  name: string;
  website?: string;
  /** A Google Maps place link in any form normalizeMapsUrl accepts. */
  mapsUrl?: string;
  phones?: readonly string[];
  emails?: readonly string[];
  /** Raw profile URLs in any order; grouped by platform on save. */
  socials?: readonly string[];
  industry?: IndustryKey | '';
  status?: LeadStatus;
}

export type LeadSort = 'newest' | 'oldest' | 'name';

export interface LeadQuery {
  status?: LeadStatus;
  industry?: IndustryKey;
  search?: string;
  sort: LeadSort;
  offset: number;
  limit: number;
}

export interface LeadPage {
  rows: Lead[];
  total: number;
}
