import type { InputHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

/** Shared look for text inputs and select/combobox triggers. */
export const fieldBase = [
  'w-full border border-input bg-background text-[12.5px] text-foreground',
  'placeholder:text-muted-foreground/70 transition-[border-color,box-shadow] duration-150',
  'outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring',
  'disabled:cursor-not-allowed disabled:opacity-50',
  'aria-invalid:border-destructive aria-invalid:ring-destructive/20',
];

/** Horizontal padding for single-line controls. */
export const fieldPadX = 'px-2.5';

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(fieldBase, 'h-8 rounded-control', fieldPadX, className)} {...props} />;
}

export function Textarea({ className, rows = 2, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      rows={rows}
      className={cn(fieldBase, 'min-h-14 resize-y rounded-box px-2.5 py-1.5', className)}
      {...props}
    />
  );
}
