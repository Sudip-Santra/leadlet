import { createContext, useContext, type ReactNode } from 'react';
import { useTheme, type ThemePrefs } from '@/lib/theme';

type ThemeContextValue = {
  prefs: ThemePrefs;
  setPrefs: (patch: Partial<ThemePrefs>) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const value = useTheme();
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useThemePrefs(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useThemePrefs must be used inside <ThemeProvider>');
  return ctx;
}
