import { cva, type VariantProps } from 'class-variance-authority';
import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

/**
 * Thin buttons, 4px radius.
 * xs 22px · sm 26px · md 30px · icon 30px · icon-sm 26px
 */
export const buttonVariants = cva(
  [
    'inline-flex shrink-0 select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-control',
    'font-medium leading-none transition-[background-color,color,border-color,box-shadow] duration-150',
    'outline-none focus-visible:ring-2 focus-visible:ring-ring',
    'disabled:pointer-events-none disabled:opacity-50',
    '[&_svg]:pointer-events-none [&_svg]:shrink-0',
  ],
  {
    variants: {
      variant: {
        primary: 'bg-primary text-primary-foreground shadow-[0_1px_0_rgb(0_0_0/0.06)] hover:bg-primary-hover',
        secondary: 'bg-muted text-foreground hover:bg-muted-hover',
        outline: 'border border-input bg-background text-foreground hover:bg-muted',
        ghost: 'text-foreground hover:bg-muted',
        soft: 'bg-primary-subtle text-foreground hover:bg-muted-hover',
        destructive: 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
        link: 'h-auto px-0 text-primary underline-offset-4 hover:underline',
      },
      size: {
        xs: 'h-[22px] px-1.5 text-[11.5px] [&_svg]:size-3',
        sm: 'h-[26px] px-2 text-xs [&_svg]:size-3',
        md: 'h-[30px] px-3 text-[12.5px] [&_svg]:size-3.5',
        icon: 'size-[30px] [&_svg]:size-3.5',
        'icon-sm': 'size-[26px] [&_svg]:size-3.5',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
