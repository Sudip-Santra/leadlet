import { CircleAlert, LayoutDashboard, LoaderCircle, Plus, RotateCw, ScanSearch, ShieldOff } from 'lucide-react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import {
  canSaveDraft,
  draftToInput,
  emptyDraft,
  LeadFormFields,
  type DraftIssues,
  type LeadDraft,
} from '@/components/leads/lead-form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { prefillDraft } from '@/features/capture/prefill';
import { ScanSession } from '@/features/capture/scan-coordinator';
import type { ScanResult } from '@/features/capture/types';
import { describeError, useLeadForWebsite } from '@/features/leads/hooks';
import { DuplicateLeadError, leadRepository, LeadValidationError } from '@/features/leads/repository';
import type { Lead } from '@/features/leads/types';
import { earlyTab } from './early';
import { ExistingLead } from './ExistingLead';
import { MapsCapture } from './MapsCapture';
import { CaptureShell, openDashboard, PopupFrame, ScanningBadge, ScanningBody, SiteStrip } from './Shell';

type TabInfo =
  | { kind: 'loading' }
  | { kind: 'supported'; tabId: number; host: string; origin: string; session: ScanSession }
  | { kind: 'maps'; tabId: number; started: Promise<unknown> }
  | { kind: 'unsupported' };

function useActiveTab(): TabInfo {
  const [info, setInfo] = useState<TabInfo>({ kind: 'loading' });
  useEffect(() => {
    // The tab lookup and the quick scan started in early.ts while this chunk was loading.
    void earlyTab.then((tab) => {
      if (tab.kind === 'unsupported' || tab.kind === 'maps') return setInfo(tab);
      const session = new ScanSession(tab.tabId, tab.origin, tab.started);
      void session.firstScan();
      setInfo({ kind: 'supported', tabId: tab.tabId, host: tab.host, origin: tab.origin, session });
    });
  }, []);
  return info;
}

export function App() {
  const tab = useActiveTab();

  return (
    <PopupFrame compact={tab.kind === 'unsupported'}>
      {tab.kind === 'unsupported' ? (
        <UnsupportedPage />
      ) : tab.kind === 'maps' ? (
        <MapsCapture tabId={tab.tabId} started={tab.started} />
      ) : tab.kind === 'supported' ? (
        <Capture tab={tab} />
      ) : (
        <CaptureShell />
      )}
    </PopupFrame>
  );
}

function UnsupportedPage() {
  return (
    <div className="flex flex-col items-center gap-3 px-8 py-10 text-center">
      <span className="inline-flex size-9 items-center justify-center rounded-control bg-muted text-muted-foreground">
        <ShieldOff className="size-4" />
      </span>
      <div className="space-y-1">
        <p className="font-medium">This page can’t be captured</p>
        <p className="text-xs text-muted-foreground">
          Leadlet works on regular websites. Browser pages and the Chrome Web Store are off-limits.
        </p>
      </div>
      <Button variant="outline" size="sm" onClick={() => openDashboard()}>
        <LayoutDashboard />
        Open dashboard
      </Button>
    </div>
  );
}

type SupportedTab = Extract<TabInfo, { kind: 'supported' }>;

function Capture({ tab }: { tab: SupportedTab }) {
  const existing = useLeadForWebsite(tab.origin);
  const [saved, setSaved] = useState<{ lead: Lead; fresh: boolean } | null>(null);

  // After saving, follow the live record so status changes made here show at once.
  if (saved?.fresh) return <ExistingLead lead={existing ?? saved.lead} fresh onOpenLead={openDashboard} />;
  if (existing === undefined) return <CaptureShell host={tab.host} />;
  const known = existing ?? saved?.lead;
  if (known) return <ExistingLead lead={known} fresh={false} tab={{ host: tab.host, session: tab.session }} onOpenLead={openDashboard} />;
  return <CaptureForm tab={tab} onSaved={setSaved} />;
}

type ScanState = { phase: 'scanning' | 'deep' } | { phase: 'ready' } | { phase: 'failed'; message: string };

function CaptureForm({ tab, onSaved }: { tab: SupportedTab; onSaved: (s: { lead: Lead; fresh: boolean }) => void }) {
  const { session } = tab;
  const [scan, setScan] = useState<ScanState>({ phase: 'scanning' });
  const [result, setResult] = useState<ScanResult | null>(null);
  const [draft, setDraft] = useState<LeadDraft>(() => emptyDraft(tab.origin));
  const [issues, setIssues] = useState<DraftIssues>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const apply = useCallback((r: ScanResult) => {
    setResult(r);
    setDraft((d) => prefillDraft(d, r));
    setScan({ phase: 'ready' });
  }, []);

  const failed = useCallback(
    () => setScan({ phase: 'failed', message: 'Couldn’t read this page. You can still fill in the details yourself.' }),
    [],
  );

  const rescanPage = async () => {
    setScan({ phase: 'scanning' });
    try {
      apply(await session.scanPage());
    } catch {
      failed();
    }
  };

  const runDeepScan = async () => {
    setScan({ phase: 'deep' });
    try {
      apply(await session.scanDeeper());
    } catch {
      // Keep what the first scan found (CLAUDE.md: keep partial results).
      setScan({ phase: 'ready' });
      setError('The contact pages couldn’t be scanned.');
    }
  };

  // Pick up the scan that started when the popup opened (see useActiveTab).
  useEffect(() => {
    let live = true;
    session.firstScan().then(
      (r) => live && apply(r),
      () => live && failed(),
    );
    return () => {
      live = false;
    };
  }, [apply, failed, session]);

  const save = async () => {
    setSaving(true);
    setIssues({});
    setError(null);
    try {
      onSaved({ lead: await leadRepository.create(draftToInput(draft)), fresh: true });
    } catch (err) {
      if (err instanceof DuplicateLeadError) onSaved({ lead: err.existing, fresh: false });
      else {
        if (err instanceof LeadValidationError) setIssues(err.issues);
        setError(describeError(err));
      }
    } finally {
      setSaving(false);
    }
  };

  const busy = scan.phase === 'scanning' || scan.phase === 'deep';
  const canDeepScan = scan.phase === 'ready' && (result?.suggestedPages.length ?? 0) > 0;
  const missingContact = result !== null && result.phones.length === 0 && result.emails.length === 0;

  return (
    <>
      <SiteStrip host={tab.host}>
        <ScanBadge scan={scan} result={result} />
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Rescan this page"
          title="Rescan this page (keeps your edits)"
          disabled={busy}
          onClick={() => void rescanPage()}
          className="-mr-1.5 text-muted-foreground"
        >
          <RotateCw />
        </Button>
      </SiteStrip>

      {/* Until the first results arrive, the same skeleton the popup opened with. */}
      {scan.phase === 'scanning' && !result ? (
        <ScanningBody host={tab.host} />
      ) : (
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3.5">
        {scan.phase === 'failed' ? <Notice tone="error">{scan.message}</Notice> : null}
        {canDeepScan && missingContact ? (
          <Notice>
            No phone or email on this page.{' '}
            <button type="button" className="font-medium text-primary hover:underline" onClick={() => void runDeepScan()}>
              Scan contact pages
            </button>
          </Notice>
        ) : null}
        <LeadFormFields
          draft={draft}
          onChange={setDraft}
          issues={issues}
          evidence={result ?? undefined}
          emptyPlaceholder={busy ? 'Scanning…' : result ? 'Not found' : ''}
        />
        <ScanFooter result={result} />
        {error ? (
          <p role="alert" className="mt-3 text-[11.5px] text-destructive">
            {error}
          </p>
        ) : null}
      </div>
      )}

      <footer className="flex h-12 shrink-0 items-center justify-between gap-2 border-t bg-background px-4">
        <Button
          variant="ghost"
          size="sm"
          disabled={!canDeepScan}
          onClick={() => void runDeepScan()}
          title={
            canDeepScan
              ? `Reads up to ${result?.suggestedPages.length} contact/about pages on this site`
              : result && result.pages.length > 1
                ? 'Contact pages already scanned'
                : 'No contact pages found to scan'
          }
        >
          {scan.phase === 'deep' ? <LoaderCircle className="animate-spin" /> : <ScanSearch />}
          {scan.phase === 'deep' ? 'Scanning pages…' : 'Scan contact pages'}
        </Button>
        <Button disabled={!canSaveDraft(draft) || saving} onClick={() => void save()}>
          <Plus />
          Add to Leads
        </Button>
      </footer>
    </>
  );
}

function ScanBadge({ scan, result }: { scan: ScanState; result: ScanResult | null }) {
  if (scan.phase === 'scanning' || scan.phase === 'deep') return <ScanningBadge />;
  if (scan.phase === 'failed' || !result) return <Badge variant="outline">Manual entry</Badge>;
  const found = [result.phones.length, result.emails.length, result.socials.length].reduce((a, b) => a + b, 0);
  return <Badge variant="accent">{found ? `${found} found` : 'New lead'}</Badge>;
}

function ScanFooter({ result }: { result: ScanResult | null }) {
  if (!result) return null;
  const paths = result.pages.map((p) => {
    try {
      return new URL(p).pathname;
    } catch {
      return p;
    }
  });
  return (
    <div className="mt-3 space-y-0.5 text-[11.5px] text-muted-foreground">
      <p>
        Scanned {paths.length === 1 ? 'this page' : `${paths.length} pages: ${paths.join(', ')}`}. Check the details before saving.
      </p>
      {result.warnings.map((w) => (
        <p key={w}>Skipped {w}.</p>
      ))}
    </div>
  );
}

function Notice({ tone = 'info', children }: { tone?: 'info' | 'error'; children: ReactNode }) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={
        tone === 'error'
          ? 'mb-3 flex items-start gap-2 rounded-box border border-destructive/40 bg-destructive/5 px-2.5 py-2 text-[12px] text-destructive'
          : 'mb-3 flex items-start gap-2 rounded-box border bg-surface px-2.5 py-2 text-[12px] text-muted-foreground'
      }
    >
      <CircleAlert className="mt-px size-3.5 shrink-0" />
      <span>{children}</span>
    </div>
  );
}
