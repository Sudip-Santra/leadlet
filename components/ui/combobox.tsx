import * as Popover from '@radix-ui/react-popover';
import { Check, ChevronDown, Search } from 'lucide-react';
import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { cn } from '@/lib/utils';
import { fieldBase, fieldPadX } from './input';
import { menuItem, menuSurface } from './menu';
import type { SelectOption } from './select';

/** Searchable dropdown for longer lists (e.g. industry). Keyboard: ↑ ↓ Enter Esc, type to filter. */
export function Combobox<V extends string>({
  value,
  onValueChange,
  options,
  placeholder = 'Select…',
  searchPlaceholder = 'Search…',
  emptyText = 'No matches',
  id,
  className,
  'aria-label': ariaLabel,
}: {
  value: V;
  onValueChange: (value: V) => void;
  options: readonly SelectOption<V>[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  id?: string;
  className?: string;
  'aria-label'?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const selected = options.find((o) => o.value === value);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
  }, [options, query]);

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) {
      setQuery('');
      setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    }
  };

  const choose = (o: SelectOption<V>) => {
    onValueChange(o.value);
    setOpen(false);
  };

  const scrollIntoView = (i: number) => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${i}"]`)?.scrollIntoView({ block: 'nearest' });
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!filtered.length) return;
      const delta = e.key === 'ArrowDown' ? 1 : -1;
      const next = (active + delta + filtered.length) % filtered.length;
      setActive(next);
      scrollIntoView(next);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const o = filtered[active];
      if (o) choose(o);
    }
  };

  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={ariaLabel}
        className={cn(
          fieldBase,
          fieldPadX,
          'group flex h-8 cursor-pointer items-center justify-between gap-2 rounded-control text-left',
          'hover:border-muted-foreground/40 data-[state=open]:border-primary data-[state=open]:ring-2 data-[state=open]:ring-ring',
          className,
        )}
      >
        <span className={cn('flex min-w-0 items-center gap-2 truncate', !selected && 'text-muted-foreground')}>
          {selected?.icon}
          {selected?.label ?? placeholder}
        </span>
        <ChevronDown className="size-3.5 shrink-0 text-muted-foreground transition-transform duration-150 group-data-[state=open]:rotate-180" />
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          sideOffset={6}
          align="start"
          collisionPadding={8}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement).querySelector('input')?.focus();
          }}
          className={cn(
            menuSurface,
            'flex w-(--radix-popover-trigger-width) min-w-52 flex-col p-0',
            'max-h-[min(20rem,var(--radix-popover-content-available-height))]',
          )}
        >
          <div className="flex items-center gap-2 border-b px-3">
            <Search className="size-3.5 shrink-0 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              onKeyDown={onKeyDown}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              aria-controls={listId}
              aria-activedescendant={filtered[active] ? `${listId}-${active}` : undefined}
              className="h-8 w-full bg-transparent text-[12.5px] outline-none placeholder:text-muted-foreground/70"
            />
          </div>
          <div ref={listRef} id={listId} role="listbox" className="min-h-0 flex-1 overflow-y-auto p-1">
            {filtered.length === 0 ? (
              <p className="px-2.5 py-6 text-center text-xs text-muted-foreground">{emptyText}</p>
            ) : (
              filtered.map((o, i) => {
                const isSelected = o.value === value;
                return (
                  <div
                    key={o.value || '__empty__'}
                    id={`${listId}-${i}`}
                    role="option"
                    aria-selected={isSelected}
                    data-index={i}
                    data-active={i === active ? '' : undefined}
                    onPointerMove={() => setActive(i)}
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => choose(o)}
                    className={menuItem}
                  >
                    {o.icon}
                    <span className="truncate">{o.label}</span>
                    {isSelected ? (
                      <Check className="absolute right-2.5 size-3.5 text-primary" strokeWidth={2.5} />
                    ) : null}
                  </div>
                );
              })
            )}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
