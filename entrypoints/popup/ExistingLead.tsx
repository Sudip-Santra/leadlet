import { CircleCheck, LayoutDashboard, LoaderCircle, RotateCw, ScanSearch } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { StatusBadge } from '@/components/leads/status-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { INDUSTRIES } from '@/constants/industries';
import { mergePicked, proposalSize, proposeUpdates, type LeadProposal } from '@/features/capture/compare';
import { ScanSession } from '@/features/capture/scan-coordinator';
import { describeError } from '@/features/leads/hooks';
import { leadRepository } from '@/features/leads/repository';
import type { Lead } from '@/features/leads/types';
import { detectSocialPlatform, SOCIAL_LABELS } from '@/lib/socials';
import { displayHost } from '@/lib/urls';

type Phase =
  | { kind: 'idle' }
  | { kind: 'scanning' | 'deep' }
  | { kind: 'compare'; proposal: LeadProposal; canDeepScan: boolean }
  | { kind: 'updated'; added: number }
  | { kind: 'failed'; message: string };

type ListKey = 'phones' | 'emails' | 'socials';

/** Already-saved site (PROJECT.md §3.2): status, View lead, and a rescan that proposes changes. */
export function ExistingLead({
  lead,
  fresh,
  tab,
  onOpenLead,
}: {
  lead: Lead;
  fresh: boolean;
  tab?: { tabId: number; origin: string };
  onOpenLead: (id: number | undefined) => void;
}) {
  const session = useRef<ScanSession | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const showProposal = (proposal: LeadProposal, canDeepScan: boolean) => {
    // Additions are pre-selected; replacing the saved name is opt-in.
    const keys = new Set<string>();
    for (const k of ['phones', 'emails', 'socials'] as const) for (const v of proposal[k]) keys.add(`${k}:${v}`);
    if (proposal.industry) keys.add('industry');
    setPicked(keys);
    setPhase({ kind: 'compare', proposal, canDeepScan });
  };

  const rescan = async (deeper: boolean) => {
    if (!tab) return;
    session.current ??= new ScanSession(tab.tabId, tab.origin);
    setError(null);
    setPhase({ kind: deeper ? 'deep' : 'scanning' });
    try {
      const result = deeper ? await session.current.scanDeeper() : await session.current.scanPage();
      showProposal(proposeUpdates(lead, result), result.suggestedPages.length > 0);
    } catch {
      setPhase({ kind: 'failed', message: 'Couldn’t read this page.' });
    }
  };

  const update = async (proposal: LeadProposal) => {
    if (lead.id === undefined) return;
    const pick: LeadProposal = {
      ...(picked.has('name') && proposal.name ? { name: proposal.name } : {}),
      phones: proposal.phones.filter((v) => picked.has(`phones:${v}`)),
      emails: proposal.emails.filter((v) => picked.has(`emails:${v}`)),
      socials: proposal.socials.filter((v) => picked.has(`socials:${v}`)),
      ...(picked.has('industry') && proposal.industry ? { industry: proposal.industry } : {}),
    };
    setSaving(true);
    setError(null);
    try {
      await leadRepository.update(lead.id, mergePicked(lead, pick));
      setPhase({ kind: 'updated', added: proposalSize(pick) });
    } catch (err) {
      setError(describeError(err));
    } finally {
      setSaving(false);
    }
  };

  const toggle = (key: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const busy = phase.kind === 'scanning' || phase.kind === 'deep';

  return (
    <>
      <div className="flex flex-col items-center gap-3 px-8 pb-5 pt-8 text-center">
        <span className="inline-flex size-9 items-center justify-center rounded-control bg-primary-subtle text-primary">
          <CircleCheck className="size-4" />
        </span>
        <div className="space-y-1">
          <p className="font-medium">
            {phase.kind === 'updated' ? 'Lead updated' : fresh ? 'Saved to Leads' : 'Already saved'}
          </p>
          <p className="text-xs text-muted-foreground">
            <span className="font-medium text-foreground">{lead.name}</span> · {displayHost(lead.website)}
          </p>
        </div>
        <StatusBadge status={lead.status} />
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => onOpenLead(lead.id)}>
            <LayoutDashboard />
            View lead
          </Button>
          {!fresh && tab && phase.kind !== 'compare' ? (
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => void rescan(false)}>
              {busy ? <LoaderCircle className="animate-spin" /> : <RotateCw />}
              {busy ? 'Scanning…' : 'Rescan'}
            </Button>
          ) : null}
        </div>
        {phase.kind === 'failed' ? <p className="text-[11.5px] text-destructive">{phase.message}</p> : null}
        {phase.kind === 'updated' ? (
          <p className="text-[11.5px] text-muted-foreground">
            {phase.added ? `${phase.added} ${phase.added === 1 ? 'change' : 'changes'} saved. Status unchanged.` : 'Nothing changed.'}
          </p>
        ) : null}
      </div>

      {phase.kind === 'compare' ? (
        <Comparison
          lead={lead}
          proposal={phase.proposal}
          picked={picked}
          onToggle={toggle}
          canDeepScan={phase.canDeepScan}
          onDeepScan={() => void rescan(true)}
          onUpdate={() => void update(phase.proposal)}
          saving={saving}
          error={error}
        />
      ) : null}
    </>
  );
}

function Comparison({
  lead,
  proposal,
  picked,
  onToggle,
  canDeepScan,
  onDeepScan,
  onUpdate,
  saving,
  error,
}: {
  lead: Lead;
  proposal: LeadProposal;
  picked: Set<string>;
  onToggle: (key: string) => void;
  canDeepScan: boolean;
  onDeepScan: () => void;
  onUpdate: () => void;
  saving: boolean;
  error: string | null;
}) {
  const empty = proposalSize(proposal) === 0;
  const lists: { key: ListKey; label: string }[] = [
    { key: 'phones', label: 'Phone' },
    { key: 'emails', label: 'Email' },
    { key: 'socials', label: 'Social link' },
  ];

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto border-t px-4 py-3.5">
        {empty ? (
          <p className="py-2 text-center text-[12.5px] text-muted-foreground">Nothing new found on this page.</p>
        ) : (
          <>
            <p className="mb-2 text-xs font-medium text-muted-foreground">New on this page. Pick what to add:</p>
            <div className="flex flex-col gap-0.5">
              {proposal.name ? (
                <PickRow checked={picked.has('name')} onChange={() => onToggle('name')} tag="Name">
                  Replace <span className="text-muted-foreground line-through">{lead.name}</span> with {proposal.name}
                </PickRow>
              ) : null}
              {lists.flatMap(({ key, label }) =>
                proposal[key].map((v) => {
                  const platform = key === 'socials' ? detectSocialPlatform(v) : null;
                  return (
                    <PickRow
                      key={`${key}:${v}`}
                      checked={picked.has(`${key}:${v}`)}
                      onChange={() => onToggle(`${key}:${v}`)}
                      tag={platform ? SOCIAL_LABELS[platform] : label}
                    >
                      {v}
                    </PickRow>
                  );
                }),
              )}
              {proposal.industry ? (
                <PickRow checked={picked.has('industry')} onChange={() => onToggle('industry')} tag="Industry">
                  {INDUSTRIES[proposal.industry]}
                </PickRow>
              ) : null}
            </div>
          </>
        )}
        {error ? (
          <p role="alert" className="mt-3 text-[11.5px] text-destructive">
            {error}
          </p>
        ) : null}
      </div>
      <footer className="flex h-12 shrink-0 items-center justify-between gap-2 border-t px-4">
        <Button variant="ghost" size="sm" disabled={!canDeepScan} onClick={onDeepScan}>
          <ScanSearch />
          Scan contact pages
        </Button>
        <Button disabled={empty || picked.size === 0 || saving} onClick={onUpdate}>
          Update lead
        </Button>
      </footer>
    </>
  );
}

function PickRow({ checked, onChange, tag, children }: { checked: boolean; onChange: () => void; tag: string; children: ReactNode }) {
  return (
    <label className="flex min-h-[30px] cursor-pointer items-center gap-2.5 rounded-item px-1.5 text-[12.5px] hover:bg-muted">
      <input type="checkbox" checked={checked} onChange={onChange} className="size-3.5 shrink-0 cursor-pointer accent-primary" />
      <span className="min-w-0 flex-1 truncate">{children}</span>
      <Badge variant="outline">{tag}</Badge>
    </label>
  );
}
