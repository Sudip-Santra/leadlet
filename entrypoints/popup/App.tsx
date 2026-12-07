import { CircleAlert, CircleCheck, Globe, LayoutDashboard, LoaderCircle, Plus, RotateCw, ScanSearch, ShieldOff } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Logo } from '@/components/brand/logo';
import {
  canSaveDraft,
  draftToInput,
  emptyDraft,
  LeadFormFields,
  type DraftIssues,
  type LeadDraft,
} from '@/components/leads/lead-form';
import { StatusBadge } from '@/components/leads/status-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { prefillDraft } from '@/features/capture/prefill';
import { ScanSession } from '@/features/capture/scan-coordinator';
import type { ScanResult } from '@/features/capture/types';
import { describeError, useLeadForWebsite } from '@/features/leads/hooks';
import { DuplicateLeadError, leadRepository, LeadValidationError } from '@/features/leads/repository';
import type { Lead } from '@/features/leads/types';
import { displayHost } from '@/lib/urls';

type TabInfo =
  | { kind: 'loading' }
  | { kind: 'supported'; tabId: number; host: string; origin: string }
  | { kind: 'unsupported' };

function openDashboard() {
  void browser.tabs.create({ url: browser.runtime.getURL('/dashboard.html') });
  window.close();
}

function useActiveTab(): TabInfo {
  const [info, setInfo] = useState<TabInfo>({ kind: 'loading' });
  useEffect(() => {
    void browser.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
      try {
        const url = new URL(tab?.url ?? '');
        const webPage = url.protocol === 'https:' || url.protocol === 'http:';
        const store = url.hostname === 'chromewebstore.google.com' || url.hostname === 'chrome.google.com';
        setInfo(
          webPage && !store && tab?.id !== undefined
            ? { kind: 'supported', tabId: tab.id, host: url.hostname, origin: url.origin }
            : { kind: 'unsupported' },
        );
      } catch {
        setInfo({ kind: 'unsupported' });
      }
    });
  }, []);
  return info;
}

export function App() {
  const tab = useActiveTab();

  return (
    <div className="flex max-h-[600px] w-[400px] flex-col bg-background">
      <header className="flex h-11 shrink-0 items-center justify-between border-b px-4">
        <Logo />
        <Button variant="ghost" size="sm" title="Open dashboard" onClick={openDashboard} className="-mr-1.5 text-muted-foreground hover:text-foreground">
          <LayoutDashboard />
          Dashboard
        </Button>
      </header>

      {tab.kind === 'unsupported' ? <UnsupportedPage /> : tab.kind === 'supported' ? <Capture tab={tab} /> : <Loading />}
    </div>
  );
}

function Loading() {
  return (
    <div className="flex h-40 items-center justify-center text-muted-foreground">
      <LoaderCircle className="size-4 animate-spin" aria-label="Loading" />
    </div>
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
      <Button variant="outline" size="sm" onClick={openDashboard}>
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

  if (saved) return <SavedState lead={saved.lead} fresh={saved.fresh} />;
  if (existing === undefined) return <Loading />;
  if (existing) return <SavedState lead={existing} fresh={false} />;
  return <CaptureForm tab={tab} onSaved={setSaved} />;
}

type ScanState = { phase: 'scanning' | 'deep' } | { phase: 'ready' } | { phase: 'failed'; message: string };

function CaptureForm({ tab, onSaved }: { tab: SupportedTab; onSaved: (s: { lead: Lead; fresh: boolean }) => void }) {
  const session = useRef<ScanSession | null>(null);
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

  const runPageScan = useCallback(async () => {
    session.current ??= new ScanSession(tab.tabId, tab.origin);
    setScan({ phase: 'scanning' });
    try {
      apply(await session.current.scanPage());
    } catch {
      setScan({ phase: 'failed', message: 'Couldn’t read this page. You can still fill in the details yourself.' });
    }
  }, [apply, tab.origin, tab.tabId]);

  const runDeepScan = async () => {
    if (!session.current) return;
    setScan({ phase: 'deep' });
    try {
      apply(await session.current.scanDeeper());
    } catch {
      // Keep what the first scan found (CLAUDE.md: keep partial results).
      setScan({ phase: 'ready' });
      setError('The contact pages couldn’t be scanned.');
    }
  };

  // The toolbar click is the user action that starts the scan (PROJECT.md §3.1).
  useEffect(() => {
    void runPageScan();
  }, [runPageScan]);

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
      <div className="flex h-10 shrink-0 items-center gap-2 border-b bg-surface px-4">
        <Globe className="size-3.5 text-muted-foreground" />
        <span className="min-w-0 flex-1 truncate text-xs font-medium">{tab.host}</span>
        <ScanBadge scan={scan} result={result} />
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Rescan this page"
          title="Rescan this page (keeps your edits)"
          disabled={busy}
          onClick={() => void runPageScan()}
          className="-mr-1.5 text-muted-foreground"
        >
          <RotateCw />
        </Button>
      </div>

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
  if (scan.phase === 'scanning' || scan.phase === 'deep') {
    return (
      <Badge variant="neutral" aria-live="polite">
        <LoaderCircle className="size-3 animate-spin" />
        Scanning
      </Badge>
    );
  }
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

function SavedState({ lead, fresh }: { lead: Lead; fresh: boolean }) {
  return (
    <div className="flex flex-col items-center gap-3 px-8 py-10 text-center">
      <span className="inline-flex size-9 items-center justify-center rounded-control bg-primary-subtle text-primary">
        <CircleCheck className="size-4" />
      </span>
      <div className="space-y-1">
        <p className="font-medium">{fresh ? 'Saved to Leads' : 'Already saved'}</p>
        <p className="text-xs text-muted-foreground">
          <span className="font-medium text-foreground">{lead.name}</span> · {displayHost(lead.website)}
        </p>
      </div>
      <StatusBadge status={lead.status} />
      <Button variant="outline" size="sm" onClick={openDashboard}>
        <LayoutDashboard />
        View leads
      </Button>
    </div>
  );
}
