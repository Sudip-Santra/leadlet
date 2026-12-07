import { STATUS_META, type LeadStatus } from '@/constants/statuses';
import { cn } from '@/lib/utils';

export function StatusDot({ status, className }: { status: LeadStatus; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn('inline-block size-1.5 shrink-0 rounded-full', className)}
      style={{ backgroundColor: STATUS_META[status].dot }}
    />
  );
}

export function StatusBadge({ status, className }: { status: LeadStatus; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-[18px] items-center gap-1.5 whitespace-nowrap rounded-control border border-border px-1.5 text-[11px] font-medium',
        className,
      )}
    >
      <StatusDot status={status} />
      {STATUS_META[status].label}
    </span>
  );
}
