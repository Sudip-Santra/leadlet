import type { SelectOption } from '@/components/ui/select';
import { INDUSTRIES, INDUSTRY_KEYS, type IndustryKey } from '@/constants/industries';
import { STATUS_META, STATUS_ORDER, type LeadStatus } from '@/constants/statuses';
import { StatusDot } from './status-badge';

/** Status values as strings, for Select (Radix values are strings). */
export type StatusValue = `${LeadStatus}`;

export const STATUS_OPTIONS: SelectOption<StatusValue>[] = STATUS_ORDER.map((s) => ({
  value: `${s}` as StatusValue,
  label: STATUS_META[s].label,
  icon: <StatusDot status={s} />,
}));

export const INDUSTRY_OPTIONS: SelectOption<IndustryKey>[] = INDUSTRY_KEYS.map((k) => ({
  value: k,
  label: INDUSTRIES[k],
}));
