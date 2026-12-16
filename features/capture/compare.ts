import type { IndustryKey } from '@/constants/industries';
import type { Lead, LeadInput } from '@/features/leads/types';
import { MAX_SOCIALS_PER_PLATFORM, parseSocialLink, SOCIAL_PLATFORMS } from '@/lib/socials';
import { evidenceKey } from './prefill';
import type { Candidate, ScanResult } from './types';

/**
 * Rescanning a site that is already saved (PROJECT.md §3.2): never overwrite silently, never reset
 * status. The scan is turned into a list of proposed changes that the user picks from explicitly.
 */

export interface LeadProposal {
  /** A different name the scan is confident about; replacing is opt-in. */
  name?: string;
  phones: string[];
  emails: string[];
  socials: string[];
  /** Only offered when the lead has no industry yet. */
  industry?: IndustryKey;
}

export type ProposalPick = LeadProposal;

const strong = (list: readonly Candidate[]) => list.filter((c) => c.confidence !== 'low').map((c) => c.value);

function newValues(field: 'phones' | 'emails' | 'socials', saved: readonly string[], found: readonly string[]): string[] {
  const seen = new Set(saved.map((v) => evidenceKey(field, v)));
  const out: string[] = [];
  for (const v of found) {
    const k = evidenceKey(field, v);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(v);
  }
  return out;
}

function savedSocials(lead: Lead): string[] {
  return SOCIAL_PLATFORMS.flatMap((p) => lead.socials?.[p] ?? []);
}

export function proposeUpdates(lead: Lead, scan: ScanResult): LeadProposal {
  const topName = scan.names[0];
  const name =
    topName && topName.confidence === 'high' && topName.value.trim().toLowerCase() !== lead.name.trim().toLowerCase()
      ? topName.value
      : undefined;

  // Socials: skip platforms that are already full.
  const perPlatform = new Map<string, number>();
  for (const url of savedSocials(lead)) {
    const p = parseSocialLink(url)?.platform;
    if (p) perPlatform.set(p, (perPlatform.get(p) ?? 0) + 1);
  }
  const socials = newValues('socials', savedSocials(lead), strong(scan.socials)).filter((url) => {
    const p = parseSocialLink(url)?.platform;
    if (!p) return false;
    const n = perPlatform.get(p) ?? 0;
    if (n >= MAX_SOCIALS_PER_PLATFORM) return false;
    perPlatform.set(p, n + 1);
    return true;
  });

  return {
    ...(name ? { name } : {}),
    phones: newValues('phones', lead.phones ?? [], strong(scan.phones)),
    emails: newValues('emails', lead.emails ?? [], strong(scan.emails)),
    socials,
    ...(!lead.industry && scan.industry ? { industry: scan.industry.key } : {}),
  };
}

export function proposalSize(p: LeadProposal): number {
  return (p.name ? 1 : 0) + p.phones.length + p.emails.length + p.socials.length + (p.industry ? 1 : 0);
}

/** Saved lead + the picked changes -> repository input. Existing values and status are kept. */
export function mergePicked(lead: Lead, pick: ProposalPick): LeadInput {
  return {
    name: pick.name ?? lead.name,
    website: lead.website,
    mapsUrl: lead.mapsUrl,
    phones: [...(lead.phones ?? []), ...pick.phones],
    emails: [...(lead.emails ?? []), ...pick.emails],
    socials: [...savedSocials(lead), ...pick.socials],
    industry: lead.industry ?? pick.industry ?? '',
    status: lead.status,
  };
}
