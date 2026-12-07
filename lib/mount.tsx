import { StrictMode, type ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import { ThemeProvider } from '@/components/theme/theme-provider';
import { initTheme } from '@/lib/theme';

/** Shared bootstrap for extension pages: apply theme before first paint, then render. */
export function mount(App: ComponentType): void {
  initTheme();
  const el = document.getElementById('root');
  if (!el) throw new Error('#root element missing');
  createRoot(el).render(
    <StrictMode>
      <ThemeProvider>
        <App />
      </ThemeProvider>
    </StrictMode>,
  );
}
