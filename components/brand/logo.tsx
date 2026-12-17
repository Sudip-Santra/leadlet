import { cn } from '@/lib/utils';

/**
 * "Stream" mark: three capsules in motion. Master: assets/brand/leadlet-mark.svg (256 grid).
 * Drawn in currentColor; the tones come from opacity so it follows any accent.
 */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 256 256" className={className} fill="currentColor" aria-hidden>
      <rect x="88" y="67" width="110" height="34" rx="17" opacity="0.45" />
      <rect x="57" y="111" width="140" height="34" rx="17" />
      <rect x="71" y="155" width="96" height="34" rx="17" opacity="0.72" />
    </svg>
  );
}

/** Mark on an accent tile with 2px corners; follows the user's accent colour. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn('inline-flex size-6 items-center justify-center rounded-control bg-primary text-primary-foreground', className)}
    >
      <Mark className="size-6" />
    </span>
  );
}

/** Mark plus the "Leadlet" wordmark, set in Outfit (the brand face; UI text is Inter). */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <LogoMark />
      <span className="font-brand text-[15.5px] leading-none font-semibold tracking-[-0.02em]">Leadlet</span>
    </span>
  );
}
