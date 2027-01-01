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
  /** Normalized origin, e.g. "https://www.acme.com". Missing only on leads that 1.1.0 saved by their mapsUrl. */
  website?: string;
  /** Place link saved by version 1.1.0. Kept with the lead, never captured or edited. */
  mapsUrl?: string;
  /** Derived by the repository: duplicate key, e.g. "acme.com", or "maps:42" without a website. */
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
  website: string;
  /** Only from an existing lead or a backup (see Lead.mapsUrl); lets the website stay empty. */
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
