import { useCallback, useEffect, useState } from 'react';

/**
 * Appearance preferences. Stored in localStorage (shared by all extension pages,
 * no extra permission, readable synchronously before first paint).
 */

export const DEFAULT_ACCENT = '#2563eb';

export const ACCENT_PRESETS = [
  { name: 'Blue', value: '#2563eb' },
  { name: 'Indigo', value: '#4f46e5' },
  { name: 'Violet', value: '#7c3aed' },
  { name: 'Teal', value: '#0d9488' },
  { name: 'Emerald', value: '#059669' },
  { name: 'Amber', value: '#d97706' },
  { name: 'Rose', value: '#e11d48' },
  { name: 'Graphite', value: '#334155' },
] as const;

export type ThemeMode = 'light' | 'dark' | 'system';

export interface ThemePrefs {
  accent: string;
  mode: ThemeMode;
}

const STORAGE_KEY = 'leadlet:theme';
const HEX_RE = /^#[0-9a-f]{6}$/i;
const MODES: readonly ThemeMode[] = ['light', 'dark', 'system'];

export const DEFAULT_PREFS: ThemePrefs = { accent: DEFAULT_ACCENT, mode: 'system' };

export function isValidHex(value: string): boolean {
  return HEX_RE.test(value);
}

/** Expands #abc to #aabbcc and lowercases; returns null if not a hex colour. */
export function normalizeHex(input: string): string | null {
  let v = input.trim().toLowerCase();
  if (!v.startsWith('#')) v = `#${v}`;
  if (/^#[0-9a-f]{3}$/.test(v)) v = `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}`;
  return isValidHex(v) ? v : null;
}

export function loadPrefs(): ThemePrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return DEFAULT_PREFS;
    const { accent, mode } = parsed as Record<string, unknown>;
    return {
      accent: typeof accent === 'string' && isValidHex(accent) ? accent : DEFAULT_PREFS.accent,
      mode: MODES.includes(mode as ThemeMode) ? (mode as ThemeMode) : DEFAULT_PREFS.mode,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function savePrefs(prefs: ThemePrefs): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Storage full or unavailable: the theme still applies for this session.
  }
}

// --- Contrast -------------------------------------------------------------

function channel(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const LIGHT_TEXT = '#ffffff';
const DARK_TEXT = '#111111';

/** Picks whichever of white / near-black reads better on the accent. */
export function accentForeground(accent: string): string {
  return contrastRatio(accent, LIGHT_TEXT) >= contrastRatio(accent, DARK_TEXT) ? LIGHT_TEXT : DARK_TEXT;
}

// --- Applying ---------------------------------------------------------------

function prefersDark(): boolean {
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function applyTheme(prefs: ThemePrefs): void {
  const root = document.documentElement;
  root.style.setProperty('--accent', prefs.accent);
  root.style.setProperty('--accent-fg', accentForeground(prefs.accent));
  const dark = prefs.mode === 'dark' || (prefs.mode === 'system' && prefersDark());
  root.classList.toggle('dark', dark);
}

/** Call once in each entrypoint before React renders, to avoid a colour flash. */
export function initTheme(): void {
  applyTheme(loadPrefs());
}

/** Reactive theme preferences, kept in sync across open extension pages and OS theme changes. */
export function useTheme() {
  const [prefs, setPrefsState] = useState<ThemePrefs>(loadPrefs);

  useEffect(() => {
    applyTheme(prefs);
  }, [prefs]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) setPrefsState(loadPrefs());
    };
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onMedia = () => setPrefsState((p) => ({ ...p }));
    window.addEventListener('storage', onStorage);
    media.addEventListener('change', onMedia);
    return () => {
      window.removeEventListener('storage', onStorage);
      media.removeEventListener('change', onMedia);
    };
  }, []);

  const setPrefs = useCallback((patch: Partial<ThemePrefs>) => {
    setPrefsState((prev) => {
      const next = { ...prev, ...patch };
      savePrefs(next);
      return next;
    });
  }, []);

  return { prefs, setPrefs };
}
