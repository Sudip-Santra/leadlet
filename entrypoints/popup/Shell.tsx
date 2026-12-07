import { Globe, LayoutDashboard, LoaderCircle, Plus, ScanSearch } from 'lucide-react';
import type { ReactNode } from 'react';
import { Logo } from '@/components/brand/logo';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * The popup's frame and its "scanning" skeleton. Kept free of the database, validation and form code
 * so this chunk loads and paints first while the rest of the popup loads behind it (see main.tsx).
 */

/** Opens the dashboard, optionally straight into one lead's edit sheet. */
export function openDashboard(leadId?: number) {
  const hash = leadId === undefined ? '' : `#/?lead=${leadId}`;
  void browser.tabs.create({ url: browser.runtime.getURL(`/dashboard.html${hash}`) });
  window.close();
}

/**
 * Header plus content. A fixed height from the first frame: Chrome resizes the popup to its content,
 * so growing from a spinner to the form made it jump. Content scrolls inside instead.
 */
export function PopupFrame({ compact = false, children }: { compact?: boolean; children: ReactNode }) {
  return (
    <div className={cn('flex w-[400px] flex-col bg-background', !compact && 'h-[580px]')}>
      <header className="flex h-11 shrink-0 items-center justify-between border-b px-4">
        <Logo />
        <Button variant="ghost" size="sm" title="Open dashboard" onClick={() => openDashboard()} className="-mr-1.5 text-muted-foreground hover:text-foreground">
          <LayoutDashboard />
          Dashboard
        </Button>
      </header>
      {children}
    </div>
  );
}

/** The capture layout while the page is being read: same size and structure as the form it becomes. */
export function CaptureShell({ host }: { host?: string }) {
  return (
    <>
      <SiteStrip host={host}>
        <ScanningBadge />
      </SiteStrip>
      <ScanningBody host={host} />
      <footer className="flex h-12 shrink-0 items-center justify-between gap-2 border-t bg-background px-4">
        <Button variant="ghost" size="sm" disabled>
          <ScanSearch />
          Scan contact pages
        </Button>
        <Button disabled>
          <Plus />
          Add to Leads
        </Button>
      </footer>
    </>
  );
}

export function SiteStrip({ host, children }: { host?: string; children?: ReactNode }) {
  return (
    <div className="flex h-10 shrink-0 items-center gap-2 border-b bg-surface px-4">
      <Globe className="size-3.5 text-muted-foreground" />
      <span className="min-w-0 flex-1 truncate text-xs font-medium">{host}</span>
      {children}
    </div>
  );
}

export function ScanningBadge() {
  return (
    <Badge variant="neutral" aria-live="polite">
      <LoaderCircle className="size-3 animate-spin" />
      Scanning
    </Badge>
  );
}

/** Placeholder for the form fields: a status line and field-shaped blocks. */
export function ScanningBody({ host }: { host?: string }) {
  return (
    <div className="min-h-0 flex-1 overflow-hidden px-4 py-3.5" aria-busy="true">
      <div role="status" className="mb-4 flex items-center gap-3 rounded-box border bg-surface px-3 py-2.5">
        <LoaderCircle className="size-4 shrink-0 animate-spin text-primary" />
        <div className="min-w-0 space-y-0.5">
          <p className="text-[12.5px] font-medium leading-tight">Scanning page…</p>
          <p className="truncate text-[11.5px] leading-tight text-muted-foreground">
            Fetching contact details{host ? ` from ${host}` : ''}
          </p>
        </div>
      </div>
      {['w-24', 'w-14', 'w-16', 'w-20', 'w-16'].map((w, i) => (
        <div key={i} className="mb-3.5 space-y-1.5">
          <div className={cn('h-2.5 rounded-item bg-muted motion-safe:animate-pulse', w)} />
          <div className="h-8 rounded-control bg-muted/60 motion-safe:animate-pulse" />
        </div>
      ))}
    </div>
  );
}
