import { Pencil, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { INDUSTRIES } from '@/constants/industries';
import { useLead } from '@/features/leads/hooks';
import type { Lead } from '@/features/leads/types';
import { SOCIAL_LABELS, SOCIAL_PLATFORMS } from '@/lib/socials';
import { displayHost, isSafeHttpUrl, telHref } from '@/lib/urls';
import { cn } from '@/lib/utils';
import { StatusBadge } from './status-badge';

const dateFormat = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

/**
 * Read-only right-side sheet for one lead. Follows the stored record live, so an edit or a status
 * change elsewhere shows up here; `lead` is the snapshot shown until that first read arrives.
 */
export function LeadViewSheet({
  open,
  onOpenChange,
  lead: snapshot,
  onEdit,
  onDelete,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lead?: Lead;
  onEdit: (lead: Lead) => void;
  onDelete: (lead: Lead) => void;
}) {
  const live = useLead(open ? snapshot?.id : undefined);
  const lead = live ?? snapshot;
  const gone = open && live === null && snapshot?.id !== undefined;

  const socials = lead
    ? SOCIAL_PLATFORMS.flatMap((p) => (lead.socials?.[p] ?? []).map((url) => ({ platform: p, url })))
    : [];

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={lead?.name ?? 'Lead'}
      description={lead?.website ? displayHost(lead.website) : undefined}
      footer={
        lead && !gone ? (
          <>
            <Button variant="ghost" className="mr-auto text-destructive hover:text-destructive" onClick={() => onDelete(lead)}>
              <Trash2 />
              Delete
            </Button>
            <Button onClick={() => onEdit(lead)}>
              <Pencil />
              Edit lead
            </Button>
          </>
        ) : undefined
      }
    >
      {!lead ? null : gone ? (
        <p className="text-[12.5px] text-muted-foreground">This lead has been deleted.</p>
      ) : (
        <dl className="divide-y divide-border">
          <Row label="Status">
            <StatusBadge status={lead.status} />
          </Row>
          <Row label="Website">
            {lead.website ? <SafeLink href={lead.website}>{lead.website}</SafeLink> : <span className="text-muted-foreground">-</span>}
          </Row>
          {lead.mapsUrl ? (
            <Row label="Map link">
              <SafeLink href={lead.mapsUrl}>Open map</SafeLink>
            </Row>
          ) : null}
          <Row label={lead.phones && lead.phones.length > 1 ? 'Phones' : 'Phone'}>
            <List
              values={lead.phones}
              render={(p) => (
                <a href={telHref(p)} className="tabular-nums hover:text-primary hover:underline">
                  {p}
                </a>
              )}
            />
          </Row>
          <Row label={lead.emails && lead.emails.length > 1 ? 'Emails' : 'Email'}>
            <List
              values={lead.emails}
              render={(e) => (
                <a href={`mailto:${e}`} className="break-all hover:text-primary hover:underline">
                  {e}
                </a>
              )}
            />
          </Row>
          <Row label="Socials">
            {socials.length ? (
              <ul className="space-y-1.5">
                {socials.map(({ platform, url }) => (
                  <li key={url} className="flex min-w-0 items-baseline gap-2">
                    <span className="w-16 shrink-0 text-[11.5px] text-muted-foreground">{SOCIAL_LABELS[platform]}</span>
                    <SafeLink href={url} className="min-w-0 truncate" title={url}>
                      {url.replace(/^https?:\/\/(www\.)?/, '')}
                    </SafeLink>
                  </li>
                ))}
              </ul>
            ) : (
              <Muted />
            )}
          </Row>
          <Row label="Industry">{lead.industry ? INDUSTRIES[lead.industry] : <Muted />}</Row>
          <Row label="Added">
            <span className="text-muted-foreground">{dateFormat.format(lead.createdAt)}</span>
          </Row>
          {lead.updatedAt !== lead.createdAt ? (
            <Row label="Updated">
              <span className="text-muted-foreground">{dateFormat.format(lead.updatedAt)}</span>
            </Row>
          ) : null}
        </dl>
      )}
    </Sheet>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[88px_minmax(0,1fr)] gap-3 py-2.5 text-[12.5px] first:pt-0">
      <dt className="pt-px text-xs text-muted-foreground">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

function List({ values, render }: { values: string[] | undefined; render: (v: string) => ReactNode }) {
  if (!values?.length) return <Muted />;
  return (
    <ul className="space-y-1">
      {values.map((v) => (
        <li key={v}>{render(v)}</li>
      ))}
    </ul>
  );
}

function SafeLink({ href, className, title, children }: { href: string; className?: string; title?: string; children: ReactNode }) {
  if (!isSafeHttpUrl(href)) return <span className={className}>{children}</span>;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title={title}
      className={cn('block break-all hover:text-primary hover:underline', className)}
    >
      {children}
    </a>
  );
}

function Muted() {
  return <span className="text-muted-foreground/60">-</span>;
}
