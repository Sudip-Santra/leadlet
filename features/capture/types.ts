import type { IndustryKey } from '@/constants/industries';
import type { SocialPlatform } from '@/lib/socials';

/**
 * Transient scan output (PROJECT.md §9.8). Lives only in the popup preview; never persisted.
 * Everything here must stay plain and serializable: it crosses the executeScript boundary.
 */

export type Confidence = 'high' | 'medium' | 'low';

/** Where on a page a value was found; 'maps' is a Google Maps listing (PROJECT.md §9.9). */
export type CandidateSource = 'structured' | 'link' | 'meta' | 'contact' | 'body' | 'maps';

export interface Candidate {
  value: string;
  confidence: Confidence;
  source: CandidateSource;
  /** URL of the page the value came from. */
  page: string;
}

export interface SocialCandidate extends Candidate {
  platform: SocialPlatform;
}

export interface IndustryGuess {
  key: IndustryKey;
  confidence: Confidence;
}

export interface PageCandidates {
  names: Candidate[];
  phones: Candidate[];
  emails: Candidate[];
  socials: SocialCandidate[];
  /** Industry scores for this page; merged across pages by the ranker. */
  industryScores: Partial<Record<IndustryKey, number>>;
}

export interface ScanResult extends Omit<PageCandidates, 'industryScores'> {
  industry?: IndustryGuess;
  /** Pages read, current page first. */
  pages: string[];
  /** Same-origin pages worth a deeper scan (only from the current page). */
  suggestedPages: string[];
  /** Non-fatal problems (timeouts, blocked fetches). */
  warnings: string[];
}

export type ScanMode = 'page' | 'deep';

export const SCAN_LIMITS = {
  maxPages: 3,
  concurrency: 2,
  pageTimeoutMs: 8_000,
  totalTimeoutMs: 20_000,
  maxBytes: 1_000_000,
  maxPerField: 20,
  maxValueLength: 500,
} as const;

export const CONFIDENCE_RANK: Record<Confidence, number> = { high: 3, medium: 2, low: 1 };
