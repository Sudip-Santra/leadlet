import { useEffect, useState } from 'react';
import { Logo } from '@/components/brand/logo';
import { ThemeModeToggle } from '@/components/theme/accent-picker';
import { cn } from '@/lib/utils';
import { LeadsView } from './LeadsView';
import { SettingsView } from './SettingsView';

type View = 'leads' | 'settings';

function viewFromHash(): View {
  return location.hash === '#/settings' ? 'settings' : 'leads';
}

export function App() {
  const [view, setView] = useState<View>(viewFromHash);

  useEffect(() => {
    const onHash = () => setView(viewFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  return (
    <div className="min-h-screen bg-surface dark:bg-background">
      <header className="sticky top-0 z-10 border-b bg-background/85 backdrop-blur">
        <div className="flex h-12 items-center gap-6 px-5">
          <Logo />
          <nav className="flex h-full items-center gap-1" aria-label="Main">
            <NavLink href="#/" active={view === 'leads'}>
              Leads
            </NavLink>
            <NavLink href="#/settings" active={view === 'settings'}>
              Settings
            </NavLink>
          </nav>
          <div className="ml-auto">
            <ThemeModeToggle compact />
          </div>
        </div>
      </header>

      <main className="px-5 py-5">{view === 'leads' ? <LeadsView /> : <SettingsView />}</main>
    </div>
  );
}

function NavLink({ href, active, children }: { href: string; active: boolean; children: string }) {
  return (
    <a
      href={href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'relative inline-flex h-7 items-center rounded px-2.5 text-[13px] font-medium outline-none transition-colors',
        'focus-visible:ring-2 focus-visible:ring-ring',
        active ? 'text-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
        active && 'after:absolute after:inset-x-2.5 after:-bottom-[11px] after:h-0.5 after:rounded-full after:bg-primary',
      )}
    >
      {children}
    </a>
  );
}
