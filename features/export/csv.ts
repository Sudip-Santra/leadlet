import { INDUSTRIES } from '@/constants/industries';
import { STATUS_META } from '@/constants/statuses';
import type { Lead } from '@/features/leads/types';
import { SOCIAL_PLATFORMS, SOCIAL_LABELS } from '@/lib/socials';

/**
 * CSV export (PROJECT.md §12). RFC 4180 quoting, UTF-8 BOM, "; " inside multi-value cells,
 * and formula-injection neutralizing on every cell (phones included). Not a restore format.
 */

export const CSV_HEADERS = [
  'Client Name',
  'Website',
  'Google Maps',
  'Phone Numbers',
  'Email Addresses',
  'Industry',
  ...SOCIAL_PLATFORMS.map((p) => SOCIAL_LABELS[p]),
  'Status',
  'Date Added',
] as const;

const BOM = '﻿';
const FORMULA_START = /^[=+\-@\t\r]/;

/** Prefix cells that a spreadsheet would treat as a formula, then quote per RFC 4180 when needed. */
export function csvCell(value: string): string {
  const safe = FORMULA_START.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** Local calendar date, YYYY-MM-DD. */
export function isoDate(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const join = (values: readonly string[] | undefined) => (values ?? []).join('; ');

export function leadToRow(lead: Lead): string[] {
  return [
    lead.name,
    lead.website ?? '',
    lead.mapsUrl ?? '',
    join(lead.phones),
    join(lead.emails),
    lead.industry ? INDUSTRIES[lead.industry] : '',
    ...SOCIAL_PLATFORMS.map((p) => join(lead.socials?.[p])),
    STATUS_META[lead.status].label,
    isoDate(lead.createdAt),
  ];
}

export function leadsToCsv(leads: readonly Lead[]): string {
  const lines = [CSV_HEADERS as readonly string[], ...leads.map(leadToRow)].map((row) => row.map(csvCell).join(','));
  return `${BOM}${lines.join('\r\n')}\r\n`;
}

export function csvFilename(now: number = Date.now()): string {
  return `leadlet-leads-${isoDate(now)}.csv`;
}
