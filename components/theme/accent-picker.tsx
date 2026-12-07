import { Check, Monitor, Moon, Pipette, Sun } from 'lucide-react';
import { useId, useState } from 'react';
import { Input } from '@/components/ui/input';
import { ACCENT_PRESETS, contrastRatio, normalizeHex, type ThemeMode } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { useThemePrefs } from './theme-provider';

export function AccentPicker() {
  const { prefs, setPrefs } = useThemePrefs();
  const [draft, setDraft] = useState(prefs.accent);
  const hexId = useId();
  const isPreset = ACCENT_PRESETS.some((p) => p.value === prefs.accent);

  // Follow accent changes made elsewhere (presets, another tab), adjusted during render.
  const [synced, setSynced] = useState(prefs.accent);
  if (synced !== prefs.accent) {
    setSynced(prefs.accent);
    setDraft(prefs.accent);
  }

  const commitDraft = () => {
    const hex = normalizeHex(draft);
    if (hex) setPrefs({ accent: hex });
    else setDraft(prefs.accent);
  };

  // Low contrast against both page backgrounds makes focus rings and links hard to see.
  const weak = contrastRatio(prefs.accent, '#ffffff') < 2 || contrastRatio(prefs.accent, '#1a1a1a') < 2;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Accent colour">
        {ACCENT_PRESETS.map((p) => {
          const selected = p.value === prefs.accent;
          return (
            <button
              key={p.value}
              type="button"
              role="radio"
              aria-checked={selected}
              title={p.name}
              aria-label={p.name}
              onClick={() => setPrefs({ accent: p.value })}
              className={cn(
                'relative inline-flex size-6 items-center justify-center rounded-control outline-none transition-shadow',
                'focus-visible:ring-2 focus-visible:ring-ring',
                selected && 'ring-2 ring-foreground/80 ring-offset-2 ring-offset-background',
              )}
              style={{ backgroundColor: p.value }}
            >
              {selected ? <Check className="size-3 text-white" strokeWidth={3} /> : null}
            </button>
          );
        })}

        <label
          title="Custom colour"
          className={cn(
            'relative inline-flex size-6 cursor-pointer items-center justify-center rounded-control border border-dashed border-input',
            'text-muted-foreground transition-colors hover:bg-muted focus-within:ring-2 focus-within:ring-ring',
            !isPreset && 'border-solid ring-2 ring-foreground/80 ring-offset-2 ring-offset-background',
          )}
          style={!isPreset ? { backgroundColor: prefs.accent, borderColor: prefs.accent } : undefined}
        >
          <Pipette className={cn('size-3.5', !isPreset && 'text-white mix-blend-difference')} />
          <input
            type="color"
            aria-label="Custom accent colour"
            value={prefs.accent}
            onChange={(e) => setPrefs({ accent: e.target.value })}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
      </div>

      <div className="flex items-center gap-2">
        <label htmlFor={hexId} className="text-xs text-muted-foreground">
          Hex
        </label>
        <Input
          id={hexId}
          value={draft}
          spellCheck={false}
          maxLength={7}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commitDraft}
          onKeyDown={(e) => e.key === 'Enter' && commitDraft()}
          aria-invalid={normalizeHex(draft) === null}
          className="h-6 w-24 font-mono text-[11.5px] uppercase"
        />
        {weak ? <span className="text-[11.5px] text-muted-foreground">Low contrast in one theme</span> : null}
      </div>
    </div>
  );
}

const MODE_OPTIONS: { value: ThemeMode; label: string; Icon: typeof Sun }[] = [
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'dark', label: 'Dark', Icon: Moon },
  { value: 'system', label: 'System', Icon: Monitor },
];

/** Light / Dark / System switch. `compact` shows icons only (for headers). */
export function ThemeModeToggle({ compact = false }: { compact?: boolean }) {
  const { prefs, setPrefs } = useThemePrefs();
  return (
    <div role="radiogroup" aria-label="Theme" className="inline-flex h-[30px] items-center gap-0.5 rounded-control border border-input bg-surface p-0.5">
      {MODE_OPTIONS.map(({ value, label, Icon }) => {
        const selected = prefs.mode === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={label}
            title={compact ? label : undefined}
            onClick={() => setPrefs({ mode: value })}
            className={cn(
              'inline-flex h-full items-center justify-center gap-1.5 rounded-control text-xs font-medium outline-none transition-colors',
              compact ? 'w-[26px]' : 'px-2',
              'focus-visible:ring-2 focus-visible:ring-ring',
              selected ? 'bg-background text-foreground shadow-[0_1px_2px_rgb(0_0_0/0.08)]' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <Icon className="size-3.5" />
            {compact ? null : label}
          </button>
        );
      })}
    </div>
  );
}

