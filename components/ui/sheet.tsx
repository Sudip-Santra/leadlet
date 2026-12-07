import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Button } from './button';

/** Panel that slides in from the right edge. Esc, overlay click and the close button dismiss it. */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  footer,
  children,
  className,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay
          className={cn(
            'fixed inset-0 z-40 bg-(--overlay)',
            'data-[state=open]:animate-[fade-in_220ms_ease-out] data-[state=closed]:animate-[fade-out_180ms_ease-in]',
          )}
        />
        <Dialog.Content
          onOpenAutoFocus={(e) => {
            // Focus the first field rather than the close button.
            const field = (e.currentTarget as HTMLElement).querySelector<HTMLElement>('input, textarea');
            if (field) {
              e.preventDefault();
              field.focus();
            }
          }}
          className={cn(
            'fixed inset-y-0 right-0 z-50 flex w-full max-w-[420px] flex-col border-l bg-background shadow-menu outline-none',
            'data-[state=open]:animate-[sheet-in_320ms_cubic-bezier(0.32,0.72,0,1)]',
            'data-[state=closed]:animate-[sheet-out_220ms_cubic-bezier(0.4,0,1,1)]',
            className,
          )}
        >
          <header className="flex shrink-0 items-start justify-between gap-3 border-b px-5 py-3.5">
            <div className="min-w-0">
              <Dialog.Title className="text-[14px] font-semibold">{title}</Dialog.Title>
              {description ? (
                <Dialog.Description className="mt-0.5 text-xs text-muted-foreground">{description}</Dialog.Description>
              ) : null}
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Close" className="-mr-1.5 text-muted-foreground">
                <X />
              </Button>
            </Dialog.Close>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>

          {footer ? (
            <footer className="flex shrink-0 items-center justify-end gap-2 border-t px-5 py-3">{footer}</footer>
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export const SheetClose = Dialog.Close;
