import * as RadixSelect from '@radix-ui/react-select';
import { Check, ChevronDown } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { fieldBase, fieldPadX } from './input';
import { menuItem, menuSurface } from './menu';

export interface SelectOption<V extends string> {
  value: V;
  label: string;
  /** Rendered before the label, in both the trigger and the list (e.g. a status dot). */
  icon?: ReactNode;
}

// Radix reserves "" for "no selection"; map it to a sentinel so options like "All" / "Not set" can use "".
const EMPTY = '__empty__';
const toRadix = (v: string) => (v === '' ? EMPTY : v);
const fromRadix = (v: string) => (v === EMPTY ? '' : v);

/** Custom dropdown for short, fixed lists. Use Combobox when the list needs search. */
export function Select<V extends string>({
  value,
  onValueChange,
  options,
  placeholder,
  id,
  className,
  disabled,
  'aria-label': ariaLabel,
}: {
  value: V;
  onValueChange: (value: V) => void;
  options: readonly SelectOption<V>[];
  placeholder?: string;
  id?: string;
  className?: string;
  disabled?: boolean;
  'aria-label'?: string;
}) {
  const selected = options.find((o) => o.value === value);
  // The list is mounted only while open. Closed, Radix would otherwise render every option into a
  // hidden fragment, which adds up in the leads table (a status select per row). The trigger shows the
  // selected label itself, so nothing needs the hidden copy.
  const [open, setOpen] = useState(false);

  return (
    <RadixSelect.Root
      value={toRadix(value)}
      onValueChange={(v) => onValueChange(fromRadix(v) as V)}
      disabled={disabled}
      open={open}
      onOpenChange={setOpen}
    >
      <RadixSelect.Trigger
        id={id}
        aria-label={ariaLabel}
        className={cn(
          fieldBase,
          fieldPadX,
          'group flex h-8 cursor-pointer items-center justify-between gap-2 rounded-control text-left',
          'hover:border-muted-foreground/40 data-[state=open]:border-primary data-[state=open]:ring-2 data-[state=open]:ring-ring',
          'data-placeholder:text-muted-foreground',
          className,
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          {selected?.icon}
          <span className="truncate">
            <RadixSelect.Value placeholder={placeholder}>{selected?.label}</RadixSelect.Value>
          </span>
        </span>
        <RadixSelect.Icon asChild>
          <ChevronDown className="size-3.5 shrink-0 text-muted-foreground transition-transform duration-150 group-data-[state=open]:rotate-180" />
        </RadixSelect.Icon>
      </RadixSelect.Trigger>

      {open ? (
        <RadixSelect.Portal>
          <RadixSelect.Content
            position="popper"
            sideOffset={6}
            className={cn(
              menuSurface,
              'max-h-(--radix-select-content-available-height) min-w-(--radix-select-trigger-width)',
            )}
          >
            <RadixSelect.Viewport className="max-h-72">
              {options.map((o) => (
                <RadixSelect.Item key={o.value || EMPTY} value={toRadix(o.value)} className={menuItem}>
                  {o.icon}
                  <RadixSelect.ItemText>{o.label}</RadixSelect.ItemText>
                  <RadixSelect.ItemIndicator className="absolute right-2.5 inline-flex">
                    <Check className="size-3.5 text-primary" strokeWidth={2.5} />
                  </RadixSelect.ItemIndicator>
                </RadixSelect.Item>
              ))}
            </RadixSelect.Viewport>
          </RadixSelect.Content>
        </RadixSelect.Portal>
      ) : null}
    </RadixSelect.Root>
  );
}
