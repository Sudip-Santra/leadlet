import { Globe, LayoutDashboard, Plus, ScanSearch, ShieldOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Logo } from '@/components/brand/logo';
import { canSaveDraft, emptyDraft, LeadFormFields, type LeadDraft } from '@/components/leads/lead-form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

type TabInfo = { kind: 'loading' } | { kind: 'supported'; host: string; origin: string } | { kind: 'unsupported' };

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
        setInfo(webPage && !store ? { kind: 'supported', host: url.hostname, origin: url.origin } : { kind: 'unsupported' });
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

      {tab.kind === 'unsupported' ? <UnsupportedPage /> : <CaptureForm tab={tab} />}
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

function CaptureForm({ tab }: { tab: Exclude<TabInfo, { kind: 'unsupported' }> }) {
  const [draft, setDraft] = useState<LeadDraft>(() => emptyDraft());

  useEffect(() => {
    if (tab.kind === 'supported') setDraft((d) => (d.website ? d : { ...d, website: tab.origin }));
  }, [tab]);

  return (
    <>
      <div className="flex h-10 shrink-0 items-center gap-2 border-b bg-surface px-4">
        <Globe className="size-3.5 text-muted-foreground" />
        <span className="min-w-0 flex-1 truncate text-xs font-medium">
          {tab.kind === 'supported' ? tab.host : 'Reading page…'}
        </span>
        <Badge variant="accent">New lead</Badge>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3.5">
        <LeadFormFields draft={draft} onChange={setDraft} emptyPlaceholder="Not found" />
      </div>

      <footer className="flex h-12 shrink-0 items-center justify-between gap-2 border-t bg-background px-4">
        <Button variant="ghost" size="sm" disabled title="Available in the extraction step">
          <ScanSearch />
          Scan contact pages
        </Button>
        <Button disabled={!canSaveDraft(draft)}>
          <Plus />
          Add to Leads
        </Button>
      </footer>
    </>
  );
}
