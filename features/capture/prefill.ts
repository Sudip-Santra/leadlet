import type { LeadDraft } from '@/components/leads/lead-form';
import { parseSocialLink } from '@/lib/socials';
import type { Candidate, ScanResult } from './types';

export type EvidenceField = 'names' | 'phones' | 'emails' | 'socials';

/** Comparison key per field, so "+91 98200 12345" matches "+919820012345". */
export function evidenceKey(field: EvidenceField, value: string): string {
  const v = value.trim();
  switch (field) {
    case 'phones': {
      const ext = v.match(/ext\.?\s*(\d+)$/i)?.[1] ?? '';
      const digits = v.replace(/\s*ext\.?\s*\d+$/i, '').replace(/\D/g, '');
      return `${digits.length > 9 ? digits.slice(-9) : digits}#${ext}`;
    }
    case 'socials':
      return (parseSocialLink(v)?.url ?? v).toLowerCase();
    default:
      return v.toLowerCase().replace(/\s+/g, ' ');
  }
}

const PREFILL_LIMIT = 3;

/** Strong candidates first; low-confidence ones only when nothing better exists. */
function pick(candidates: readonly Candidate[], limit: number): string[] {
  const strong = candidates.filter((c) => c.confidence !== 'low');
  return (strong.length ? strong : candidates.slice(0, 1)).slice(0, limit).map((c) => c.value);
}

function addMissing(field: EvidenceField, current: readonly string[], incoming: readonly string[], limit: number): string[] {
  const kept = current.filter((v) => v.trim());
  const seen = new Set(kept.map((v) => evidenceKey(field, v)));
  const out = [...kept];
  for (const v of incoming) {
    if (out.length >= Math.max(limit, kept.length)) break;
    const k = evidenceKey(field, v);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(v);
  }
  return out;
}

/**
 * Fills the editable draft from a scan. Never overwrites what is already there (user edits or an
 * earlier scan): empty fields are filled, lists only gain values. The rest stays as "Also found".
 */
export function prefillDraft(draft: LeadDraft, scan: ScanResult): LeadDraft {
  const name = draft.name.trim() ? draft.name : (scan.names[0]?.value ?? draft.name);
  return {
    ...draft,
    name,
    phones: addMissing('phones', draft.phones, pick(scan.phones, PREFILL_LIMIT), PREFILL_LIMIT),
    emails: addMissing('emails', draft.emails, pick(scan.emails, PREFILL_LIMIT), PREFILL_LIMIT),
    socials: addMissing(
      'socials',
      draft.socials,
      scan.socials.filter((c) => c.confidence !== 'low').map((c) => c.value),
      Number.POSITIVE_INFINITY,
    ),
    industry: draft.industry || scan.industry?.key || '',
  };
}
