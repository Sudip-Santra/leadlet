import type { IndustryKey } from '@/constants/industries';
import { MAX_SOCIALS_PER_PLATFORM } from '@/lib/socials';
import { emailAffinity } from './extractors/emails';
import { decideIndustry } from './extractors/industry';
import { CONFIDENCE_RANK, SCAN_LIMITS, type Candidate, type PageCandidates, type ScanResult, type SocialCandidate } from './types';

/** Merges candidates from several pages: dedupe, keep the strongest evidence, rank, cap (PROJECT.md §9.8). */

interface Tally<T extends Candidate> {
  best: T;
  hits: number;
  order: number;
}

function merge<T extends Candidate>(
  lists: readonly (readonly T[])[],
  key: (c: T) => string,
  prefer: (a: T, b: T) => T = (a) => a,
): Tally<T>[] {
  const map = new Map<string, Tally<T>>();
  let order = 0;
  for (const list of lists) {
    for (const c of list) {
      const k = key(c);
      if (!k) continue;
      const t = map.get(k);
      if (!t) {
        map.set(k, { best: c, hits: 1, order: order++ });
        continue;
      }
      t.hits += 1;
      const stronger = CONFIDENCE_RANK[c.confidence] > CONFIDENCE_RANK[t.best.confidence];
      // Keep the strongest evidence, but let `prefer` choose the nicer written form (e.g. E.164).
      const winner = stronger ? c : t.best;
      const loser = stronger ? t.best : c;
      t.best = { ...winner, value: prefer(winner, loser).value };
    }
  }
  return [...map.values()];
}

function rank<T extends Candidate>(tallies: Tally<T>[], bonus: (c: T) => number = () => 0): T[] {
  return tallies
    .sort(
      (a, b) =>
        CONFIDENCE_RANK[b.best.confidence] - CONFIDENCE_RANK[a.best.confidence] ||
        bonus(b.best) - bonus(a.best) ||
        b.hits - a.hits ||
        a.order - b.order,
    )
    .map((t) => t.best);
}

/** Same number in E.164 and local form shares its trailing national digits. */
function phoneMergeKey(value: string): string {
  const digits = value.replace(/\s*ext\.?\s*\d+$/i, '').replace(/\D/g, '');
  const ext = value.match(/ext\.?\s*(\d+)$/i)?.[1] ?? '';
  return `${digits.length > 9 ? digits.slice(-9) : digits}#${ext}`;
}

const preferE164 = <T extends Candidate>(a: T, b: T): T => (!a.value.startsWith('+') && b.value.startsWith('+') ? b : a);

export function rankCandidates(pages: readonly PageCandidates[], siteKey: string): Omit<ScanResult, 'pages' | 'suggestedPages' | 'warnings'> {
  const names = rank(merge(pages.map((p) => p.names), (c) => c.value.toLowerCase().replace(/\s+/g, ' ')));
  // The hostname fallback only matters if nothing else was found.
  const realNames = names.filter((n) => n.value !== siteKey);
  const nameList = realNames.length ? realNames : names;

  const phones = rank(merge(pages.map((p) => p.phones), (c) => phoneMergeKey(c.value), preferE164));
  const emails = rank(
    merge(pages.map((p) => p.emails), (c) => c.value.toLowerCase()),
    (c) => emailAffinity(c.value, siteKey),
  );

  const perPlatform = new Map<string, number>();
  const socials = rank(merge<SocialCandidate>(pages.map((p) => p.socials), (c) => c.value.toLowerCase())).filter((s) => {
    const n = perPlatform.get(s.platform) ?? 0;
    perPlatform.set(s.platform, n + 1);
    return n < MAX_SOCIALS_PER_PLATFORM;
  });

  const totals: Partial<Record<IndustryKey, number>> = {};
  for (const p of pages) {
    for (const [k, v] of Object.entries(p.industryScores) as [IndustryKey, number][]) totals[k] = (totals[k] ?? 0) + v;
  }

  const cap = <T,>(l: T[]) => l.slice(0, SCAN_LIMITS.maxPerField);
  return {
    names: cap(nameList),
    phones: cap(phones),
    emails: cap(emails),
    socials: cap(socials),
    industry: decideIndustry(totals),
  };
}
