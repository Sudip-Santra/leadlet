import { cn } from '@/lib/utils';

/** Shared styling for floating menus (Select content, Combobox popover). */
export const menuSurface = cn(
  'z-50 overflow-hidden rounded-box border border-border bg-background p-1 text-foreground shadow-menu',
);

/** One row inside a menu. Highlight via data-highlighted (Radix) or data-active (Combobox). */
export const menuItem = cn(
  'relative flex h-[30px] w-full cursor-pointer select-none items-center gap-2 rounded-item pl-2 pr-7 text-[12.5px] outline-none',
  'data-highlighted:bg-muted data-active:bg-muted',
  'data-disabled:pointer-events-none data-disabled:opacity-50',
);
