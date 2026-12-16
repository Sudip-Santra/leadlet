import { CircleAlert, MapPinned, Plus, RotateCw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { canSaveDraft, draftToInput, LeadFormFields, type DraftIssues, type LeadDraft } from '@/components/leads/lead-form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { injectMapsScan } from '@/features/capture/inject';
import { parseMapsScan, placeDraft, placeEvidence, type MapsPlace } from '@/features/capture/maps/places';
import { describeError, useSavedLeadsFor } from '@/features/leads/hooks';
import { DuplicateLeadError, leadRepository, LeadValidationError } from '@/features/leads/repository';
import type { Lead } from '@/features/leads/types';
import { ExistingLead } from './ExistingLead';
import { CaptureShell, openDashboard, SiteStrip } from './Shell';

/**
 * Google Maps mode (PROJECT.md §3.3, §9.9): the one place open in Maps' side panel, in the usual
 * editable form. With no place open, the popup explains how to open one.
 */

type ScanState = { phase: 'scanning' } | { phase: 'place'; place: MapsPlace } | { phase: 'none' } | { phase: 'failed' };

export function MapsCapture({ tabId, started }: { tabId: number; started: Promise<unknown> }) {
  const [scan, setScan] = useState<ScanState>({ phase: 'scanning' });

  const apply = useCallback((raw: unknown) => {
    const result = parseMapsScan(raw);
    setScan(!result ? { phase: 'failed' } : result.kind === 'place' ? { phase: 'place', place: result.place } : { phase: 'none' });
  }, []);

  useEffect(() => {
    let live = true;
    started.then(
      (raw) => live && apply(raw),
      () => live && setScan({ phase: 'failed' }),
    );
    return () => {
      live = false;
    };
  }, [apply, started]);

  const rescan = async () => {
    setScan({ phase: 'scanning' });
    try {
      apply(await injectMapsScan(tabId));
    } catch {
      setScan({ phase: 'failed' });
    }
  };

  if (scan.phase === 'scanning') return <CaptureShell host="Google Maps" maps />;
  if (scan.phase === 'place') return <PlaceCapture key={scan.place.mapsUrl ?? scan.place.name} place={scan.place} onRescan={() => void rescan()} />;
  return <MapsGuide failed={scan.phase === 'failed'} onRescan={() => void rescan()} />;
}

function PlaceCapture({ place, onRescan }: { place: MapsPlace; onRescan: () => void }) {
  const identity = useMemo(() => [{ website: place.website, mapsUrl: place.mapsUrl }], [place]);
  const existing = useSavedLeadsFor(identity);
  const [saved, setSaved] = useState<{ lead: Lead; fresh: boolean } | null>(null);
  const [draft, setDraft] = useState<LeadDraft>(() => placeDraft(place));
  const [issues, setIssues] = useState<DraftIssues>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const known = existing?.[0] ?? saved?.lead;
  // After saving, follow the live record so status changes made here show at once.
  if (saved?.fresh) return <ExistingLead lead={existing?.[0] ?? saved.lead} fresh maps onOpenLead={openDashboard} />;
  if (existing === undefined) return <CaptureShell host="Google Maps" maps />;
  if (known) return <ExistingLead lead={known} fresh={false} maps onOpenLead={openDashboard} />;

  const save = async () => {
    setSaving(true);
    setIssues({});
    setError(null);
    try {
      setSaved({ lead: await leadRepository.create(draftToInput(draft)), fresh: true });
    } catch (err) {
      if (err instanceof DuplicateLeadError) setSaved({ lead: err.existing, fresh: false });
      else {
        if (err instanceof LeadValidationError) setIssues(err.issues);
        setError(describeError(err));
      }
    } finally {
      setSaving(false);
    }
  };

  const found = place.phones.length + place.emails.length + place.socials.length + (place.website ? 1 : 0);

  return (
    <>
      <SiteStrip host="Google Maps" detail={place.category} maps>
        <Badge variant="accent">{found ? `${found} found` : 'New lead'}</Badge>
        <RescanButton onClick={onRescan} />
      </SiteStrip>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3.5">
        {!place.mapsUrl && !draft.website.trim() && !draft.mapsUrl.trim() ? (
          <div role="status" className="mb-3 flex items-start gap-2 rounded-box border bg-surface px-2.5 py-2 text-[12px] text-muted-foreground">
            <CircleAlert className="mt-px size-3.5 shrink-0" />
            <span>
              Google Maps is still loading this place’s link. Wait a moment, then{' '}
              <button type="button" className="font-medium text-primary hover:underline" onClick={onRescan}>
                read the page again
              </button>
              .
            </span>
          </div>
        ) : null}
        <LeadFormFields
          draft={draft}
          onChange={setDraft}
          issues={issues}
          evidence={placeEvidence(place)}
          emptyPlaceholder="Not on the listing"
          showMapsField
        />
        <p className="mt-3 text-[11.5px] text-muted-foreground">
          From this Google Maps listing. Check the details before saving.
          {place.emails.length ? '' : ' Maps rarely lists emails: open the website and scan it to find one.'}
        </p>
        {error ? (
          <p role="alert" className="mt-3 text-[11.5px] text-destructive">
            {error}
          </p>
        ) : null}
      </div>
      <footer className="flex h-12 shrink-0 items-center justify-end gap-2 border-t bg-background px-4">
        <Button disabled={!canSaveDraft(draft) || saving} onClick={() => void save()}>
          <Plus />
          Add to Leads
        </Button>
      </footer>
    </>
  );
}

const STEPS = [
  { title: 'Search Google Maps', detail: 'For example “restaurants near me” or “interior designers in Pune”.' },
  { title: 'Click a business', detail: 'Open it from the results list or the map, so its details panel shows on the left.' },
  { title: 'Click Leadlet', detail: 'Its name, phone, website and Maps link fill in. Check them and click Add to Leads.' },
  { title: 'Next business', detail: 'Click another business in Maps and open Leadlet again.' },
];

/** Shown on Google Maps when no business is open: how to capture one. */
function MapsGuide({ failed, onRescan }: { failed: boolean; onRescan: () => void }) {
  return (
    <>
      <SiteStrip host="Google Maps" maps>
        <Badge variant="outline">No business open</Badge>
        <RescanButton onClick={onRescan} />
      </SiteStrip>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <div className="mb-4 flex items-start gap-3">
          <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-control bg-primary-subtle text-primary">
            <MapPinned className="size-4" />
          </span>
          <div className="min-w-0 space-y-0.5">
            <p className="font-medium leading-tight">Capture a lead from Google Maps</p>
            <p className="text-[12px] text-muted-foreground">Leadlet saves one business at a time, from its details panel.</p>
          </div>
        </div>
        {failed ? (
          <div role="alert" className="mb-4 flex items-start gap-2 rounded-box border bg-surface px-2.5 py-2 text-[12px] text-muted-foreground">
            <CircleAlert className="mt-px size-3.5 shrink-0" />
            <span>Couldn’t read this Maps page. Try reloading the tab, then open Leadlet again.</span>
          </div>
        ) : null}
        <ol className="space-y-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="flex gap-3">
              <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-item border text-[11px] font-medium tabular-nums text-muted-foreground">
                {i + 1}
              </span>
              <div className="min-w-0 space-y-0.5">
                <p className="text-[12.5px] font-medium leading-tight">{s.title}</p>
                <p className="text-[12px] text-muted-foreground">{s.detail}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-[11.5px] text-muted-foreground">
          Leadlet only reads the business you have open. It doesn’t click, scroll or open listings for you.
        </p>
      </div>
      <footer className="flex h-12 shrink-0 items-center justify-end gap-2 border-t bg-background px-4">
        <Button variant="outline" onClick={onRescan}>
          <RotateCw />
          Read the page again
        </Button>
      </footer>
    </>
  );
}

function RescanButton({ onClick }: { onClick: () => void }) {
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label="Read the Maps page again"
      title="Read the Maps page again"
      onClick={onClick}
      className="-mr-1.5 text-muted-foreground"
    >
      <RotateCw />
    </Button>
  );
}
