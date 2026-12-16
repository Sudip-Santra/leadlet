import { Plus } from 'lucide-react';
import { evidenceKey, type EvidenceField } from '@/features/capture/prefill';
import type { Candidate, CandidateSource, Confidence, ScanResult } from '@/features/capture/types';
import { cn } from '@/lib/utils';

/** Scan evidence shown in the capture preview only (confidence and source are never saved). */
export type ScanEvidence = Pick<ScanResult, 'names' | 'phones' | 'emails' | 'socials'>;
export { evidenceKey, type EvidenceField };

const SOURCE_LABEL: Record<CandidateSource, string> = {
  structured: 'structured data',
  link: 'a contact link',
  meta: 'page metadata',
  contact: 'the header, footer or contact section',
  body: 'page text',
  maps: 'the Google Maps listing',
};

const CONFIDENCE_LABEL: Record<Confidence, string> = { high: 'High', medium: 'Medium', low: 'Low' };

export function findCandidate(evidence: ScanEvidence | undefined, field: EvidenceField, value: string): Candidate | undefined {
  if (!evidence || !value.trim()) return undefined;
  const key = evidenceKey(field, value);
  return (evidence[field] as Candidate[]).find((c) => evidenceKey(field, c.value) === key);
}

function pageLabel(url: string): string {
  try {
    const u = new URL(url);
    return u.pathname === '/' ? 'the home page' : u.pathname;
  } catch {
    return url;
  }
}

/** Three-step meter + word. The label is always shown, never colour alone. */
export function ConfidenceTag({ candidate, className }: { candidate: Candidate; className?: string }) {
  const level = candidate.confidence === 'high' ? 3 : candidate.confidence === 'medium' ? 2 : 1;
  return (
    <span
      title={`${CONFIDENCE_LABEL[candidate.confidence]} confidence · found in ${SOURCE_LABEL[candidate.source]}${candidate.source === 'maps' ? '' : ` on ${pageLabel(candidate.page)}`}`}
      className={cn('inline-flex h-[18px] shrink-0 items-center gap-1 px-1 text-[10.5px] font-medium text-muted-foreground', className)}
    >
      <span aria-hidden className="flex items-end gap-px">
        {[1, 2, 3].map((i) => (
          <span key={i} className={cn('w-[3px] rounded-[1px]', i <= level ? 'bg-primary' : 'bg-border')} style={{ height: 3 + i * 2 }} />
        ))}
      </span>
      {CONFIDENCE_LABEL[candidate.confidence]}
    </span>
  );
}

/** "Also found" chips: alternative candidates the user can add with one click. */
export function Suggestions({ values, onPick, label = 'Also found' }: { values: string[]; onPick: (value: string) => void; label?: string }) {
  if (!values.length) return null;
  return (
    <span className="flex flex-wrap items-center gap-1">
      <span className="mr-0.5">{label}:</span>
      {values.map((v) => (
        <button
          key={v}
          type="button"
          onClick={() => onPick(v)}
          title={`Use ${v}`}
          className="inline-flex h-[20px] max-w-full items-center gap-0.5 truncate rounded-control border border-dashed border-border px-1.5 text-[11px] text-foreground outline-none hover:border-primary hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Plus className="size-2.5 shrink-0" />
          <span className="truncate">{v}</span>
        </button>
      ))}
    </span>
  );
}
