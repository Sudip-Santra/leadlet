import * as v from 'valibot';
import { INDUSTRY_KEYS } from '@/constants/industries';
import { SOCIAL_PLATFORMS } from '@/lib/socials';
import { SCAN_LIMITS, type PageCandidates, type ScanMode } from './types';

/**
 * Contract between the popup and the injected extractor.
 * The popup injects /extractor.js (which defines a scan function in the isolated world), then calls it.
 * Everything returned is re-validated here: the page is untrusted territory.
 */

export const SCAN_GLOBAL = '__leadletScan';

export type ScanFunction = (mode: ScanMode, urls: string[]) => Promise<RawScan>;

export interface RawPage extends PageCandidates {
  url: string;
}

export interface RawScan {
  /** The tab's page URL when the scan ran. */
  url: string;
  pages: RawPage[];
  suggestedPages: string[];
  warnings: string[];
}

const str = v.pipe(v.string(), v.maxLength(SCAN_LIMITS.maxValueLength * 4));
const value = v.pipe(v.string(), v.minLength(1), v.maxLength(SCAN_LIMITS.maxValueLength));
const confidence = v.picklist(['high', 'medium', 'low']);
const source = v.picklist(['structured', 'link', 'meta', 'contact', 'body']);
const candidate = v.object({ value, confidence, source, page: str });
const list = <T extends v.GenericSchema>(item: T) => v.pipe(v.array(item), v.maxLength(SCAN_LIMITS.maxPerField * 3));

const RawPageSchema = v.object({
  url: str,
  names: list(candidate),
  phones: list(candidate),
  emails: list(candidate),
  socials: list(v.object({ ...candidate.entries, platform: v.picklist(SOCIAL_PLATFORMS) })),
  industryScores: v.record(v.picklist(INDUSTRY_KEYS), v.pipe(v.number(), v.finite(), v.minValue(0))),
});

export const RawScanSchema = v.object({
  url: str,
  pages: v.pipe(v.array(RawPageSchema), v.maxLength(SCAN_LIMITS.maxPages + 1)),
  suggestedPages: v.pipe(v.array(str), v.maxLength(SCAN_LIMITS.maxPages)),
  warnings: v.pipe(v.array(v.pipe(v.string(), v.maxLength(300))), v.maxLength(10)),
});

/** Validates an extractor result and drops anything not from the tab's own origin. */
export function parseRawScan(input: unknown, origin: string): RawScan | null {
  const result = v.safeParse(RawScanSchema, input);
  if (!result.success) return null;
  const sameOrigin = (u: string) => {
    try {
      return new URL(u).origin === origin;
    } catch {
      return false;
    }
  };
  const scan = result.output;
  return {
    ...scan,
    pages: scan.pages.filter((p) => sameOrigin(p.url)),
    suggestedPages: scan.suggestedPages.filter(sameOrigin),
  };
}
