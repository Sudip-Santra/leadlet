import { ArrowUpRight, AtSign, Check, CircleCheck, Globe, LoaderCircle, MapPin, Mail, Phone, RotateCw, ScanSearch, Tag } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { STATUS_OPTIONS } from '@/components/leads/options';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { INDUSTRIES } from '@/constants/industries';
import type { LeadStatus } from '@/constants/statuses';
import { mergePicked, proposalSize, proposeUpdates, type LeadProposal } from '@/features/capture/compare';
import type { ScanSession } from '@/features/capture/scan-coordinator';
import { describeError } from '@/features/leads/hooks';
import { leadRepository } from '@/features/leads/repository';
import type { Lead } from '@/features/leads/types';
import { detectSocialPlatform, SOCIAL_LABELS, SOCIAL_PLATFORMS } from '@/lib/socials';
import { leadHost } from '@/lib/urls';

type Phase =
  | { kind: 'idle' }
  | { kind: 'scanning' | 'deep' }
  | { kind: 'compare'; proposal: LeadProposal; canDeepScan: boolean }
  | { kind: 'updated'; added: number }
  | { kind: 'failed'; message: string };

type ListKey = 'phones' | 'emails' | 'socials';

const addedFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

/**
 * A site that is already a lead (PROJECT.md §3.2), right after saving or on a later visit: what is
 * saved, the status (changeable here), View lead, and a rescan that proposes only new details.
 */
export function ExistingLead({
  lead,
  fresh,
  tab,
  maps = false,
  onOpenLead,
}: {
  lead: Lead;
  fresh: boolean;
  tab?: { host: string; session: ScanSession };
  /** Shown for a Google Maps place (PROJECT.md §9.9): Maps icon, no rescan. */
  maps?: boolean;
  onOpenLead: (id: number | undefined) => void;
}) {
  // The popup scanned the page when it opened; the first Rescan shows that result straight away.
  const usedFirstScan = useRef(false);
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
    const { session } = tab;
    setError(null);
    setPhase({ kind: deeper ? 'deep' : 'scanning' });
    try {
      let result;
      if (deeper) result = await session.scanDeeper();
      else if (!usedFirstScan.current) {
        usedFirstScan.current = true;
        result = await session.firstScan();
      } else result = await session.scanPage();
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

  const changeStatus = async (status: LeadStatus) => {
    if (lead.id === undefined) return;
    setError(null);
    try {
      await leadRepository.updateStatus(lead.id, status);
    } catch (err) {
      setError(describeError(err));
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
  const banner =
    phase.kind === 'updated'
      ? {
          title: 'Lead updated',
          detail: phase.added ? `${phase.added} ${phase.added === 1 ? 'detail' : 'details'} added. Status unchanged.` : 'Nothing changed.',
        }
      : fresh
        ? { title: 'Saved to Leads', detail: 'Set a status here, or open the lead to edit it.' }
        : {
            title: 'Already in your leads',
            detail: `Added ${addedFormat.format(lead.createdAt)}.${tab ? ' Rescan to look for new details.' : ''}`,
          };

  return (
    <>
      <div className="flex h-10 shrink-0 items-center gap-2 border-b bg-surface px-4">
        {maps ? <MapPin className="size-3.5 text-muted-foreground" /> : <Globe className="size-3.5 text-muted-foreground" />}
        <span className="min-w-0 flex-1 truncate text-xs font-medium">{maps ? 'Google Maps' : (tab?.host ?? leadHost(lead))}</span>
        <Badge variant="accent">
          <Check className="size-3" strokeWidth={2.5} />
          Saved
        </Badge>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3.5">
        <div role="status" className="flex items-center gap-3">
          <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-control bg-primary-subtle text-primary">
            <CircleCheck className="size-4" />
          </span>
          <div className="min-w-0 space-y-0.5">
            <p className="text-[13px] font-medium leading-tight">{banner.title}</p>
            <p className="text-[11.5px] leading-tight text-muted-foreground">{banner.detail}</p>
          </div>
        </div>

        <LeadCard lead={lead} onStatus={(s) => void changeStatus(s)} />

        {phase.kind === 'failed' ? <p className="mt-3 text-[11.5px] text-destructive">{phase.message}</p> : null}
        {phase.kind === 'compare' ? <Proposal lead={lead} proposal={phase.proposal} picked={picked} onToggle={toggle} /> : null}
        {error ? (
          <p role="alert" className="mt-3 text-[11.5px] text-destructive">
            {error}
          </p>
        ) : null}
      </div>

      <footer className="flex h-12 shrink-0 items-center justify-between gap-2 border-t bg-background px-4">
        {phase.kind === 'compare' ? (
          <>
            <Button variant="ghost" size="sm" disabled={!phase.canDeepScan} onClick={() => void rescan(true)}>
              <ScanSearch />
              Scan contact pages
            </Button>
            <Button
              disabled={proposalSize(phase.proposal) === 0 || picked.size === 0 || saving}
              onClick={() => void update(phase.proposal)}
            >
              Update lead
            </Button>
          </>
        ) : (
          <>
            {!fresh && tab ? (
              <Button variant="ghost" size="sm" disabled={busy} onClick={() => void rescan(false)} title="Look for details that aren’t saved yet">
                {busy ? <LoaderCircle className="animate-spin" /> : <RotateCw />}
                {busy ? 'Scanning…' : 'Rescan page'}
              </Button>
            ) : (
              <span />
            )}
            <Button onClick={() => onOpenLead(lead.id)}>
              View lead
              <ArrowUpRight />
            </Button>
          </>
        )}
      </footer>
    </>
  );
}

/** The saved record at a glance: name, site, status, and each contact field. */
function LeadCard({ lead, onStatus }: { lead: Lead; onStatus: (status: LeadStatus) => void }) {
  const socials = SOCIAL_PLATFORMS.flatMap((p) => (lead.socials?.[p] ?? []).map((url) => ({ platform: p, url })));

  return (
    <div className="mt-3.5 rounded-card border">
      <div className="flex items-center gap-3 border-b px-3 py-2.5">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold" title={lead.name}>
            {lead.name}
          </p>
          <p className="truncate text-[11.5px] text-muted-foreground">{leadHost(lead)}</p>
        </div>
        <Select
          aria-label="Status"
          className="h-7 w-[132px] shrink-0"
          value={`${lead.status}`}
          onValueChange={(v) => onStatus(Number(v) as LeadStatus)}
          options={STATUS_OPTIONS}
        />
      </div>
      <dl className="divide-y divide-border">
        <Detail icon={<Phone />} label="Phone">
          <Values values={lead.phones} />
        </Detail>
        <Detail icon={<Mail />} label="Email">
          <Values values={lead.emails} />
        </Detail>
        <Detail icon={<AtSign />} label="Socials">
          {socials.length ? (
            <span className="flex flex-wrap gap-1">
              {socials.map(({ platform, url }) => (
                <Badge key={url} variant="outline" title={url}>
                  {SOCIAL_LABELS[platform]}
                </Badge>
              ))}
            </span>
          ) : (
            <Missing />
          )}
        </Detail>
        <Detail icon={<Tag />} label="Industry">
          {lead.industry ? INDUSTRIES[lead.industry] : <Missing />}
        </Detail>
      </dl>
    </div>
  );
}

function Detail({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-8 items-center gap-2 px-3 py-1.5 text-[12.5px]">
      <dt className="flex w-[74px] shrink-0 items-center gap-1.5 text-[12px] text-muted-foreground [&_svg]:size-3.5">
        {icon}
        {label}
      </dt>
      <dd className="min-w-0 flex-1">{children}</dd>
    </div>
  );
}

function Values({ values }: { values: string[] | undefined }) {
  const [first, ...rest] = values ?? [];
  if (first === undefined) return <Missing />;
  return (
    <span className="flex min-w-0 items-center gap-1.5" title={values?.join('\n')}>
      <span className="truncate tabular-nums">{first}</span>
      {rest.length ? <span className="shrink-0 text-[11.5px] text-muted-foreground">+{rest.length} more</span> : null}
    </span>
  );
}

function Missing() {
  return <span className="text-muted-foreground/70">Not saved</span>;
}

function Proposal({
  lead,
  proposal,
  picked,
  onToggle,
}: {
  lead: Lead;
  proposal: LeadProposal;
  picked: Set<string>;
  onToggle: (key: string) => void;
}) {
  if (proposalSize(proposal) === 0) {
    return <p className="mt-3.5 text-center text-[12.5px] text-muted-foreground">Nothing new on this page.</p>;
  }
  const lists: { key: ListKey; label: string }[] = [
    { key: 'phones', label: 'Phone' },
    { key: 'emails', label: 'Email' },
    { key: 'socials', label: 'Social link' },
  ];

  return (
    <div className="mt-3.5">
      <p className="mb-1.5 text-xs font-medium text-muted-foreground">New on this page. Pick what to add:</p>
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
    </div>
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
