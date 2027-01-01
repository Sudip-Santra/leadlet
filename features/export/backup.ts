import * as v from 'valibot';
import { INDUSTRY_KEYS } from '@/constants/industries';
import { STATUS_ORDER } from '@/constants/statuses';
import { isoDate } from '@/features/export/csv';
import type { Lead } from '@/features/leads/types';
import { LeadValidationError, normalizeLeadInput, type NormalizedFields } from '@/features/leads/validation';
import { SOCIAL_PLATFORMS } from '@/lib/socials';

/**
 * JSON backup format (PROJECT.md §12):
 *   {"format":"leadlet-backup","version":2,"exportedAt":…,"leads":[…]}
 * Version 2 came with 1.1.0: `website` may be missing when the lead has a `mapsUrl`. Version 1 is still read.
 * On restore nothing in the file is trusted: every record is re-validated and its derived fields
 * (siteKey, nameLower) are recomputed. IDs are reassigned locally.
 */

export const BACKUP_FORMAT = 'leadlet-backup';
export const BACKUP_VERSION = 2;
const READABLE_VERSIONS: readonly number[] = [1, BACKUP_VERSION];
export const MAX_BACKUP_BYTES = 25 * 1024 * 1024;

/** What goes into the file: stored fields minus local ids and derived keys. */
export interface BackupLead {
  name: string;
  website?: string;
  mapsUrl?: string;
  phones?: string[];
  emails?: string[];
  socials?: Lead['socials'];
  industry?: Lead['industry'];
  status: Lead['status'];
  createdAt: number;
  updatedAt: number;
}

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  exportedAt: number;
  leads: BackupLead[];
}

export function serializeBackup(leads: readonly Lead[], now: number = Date.now()): string {
  const file: BackupFile = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: now,
    leads: leads.map(({ name, website, mapsUrl, phones, emails, socials, industry, status, createdAt, updatedAt }) => ({
      name,
      ...(website ? { website } : {}),
      ...(mapsUrl ? { mapsUrl } : {}),
      ...(phones ? { phones } : {}),
      ...(emails ? { emails } : {}),
      ...(socials ? { socials } : {}),
      ...(industry ? { industry } : {}),
      status,
      createdAt,
      updatedAt,
    })),
  };
  return JSON.stringify(file, null, 2);
}

export function backupFilename(now: number = Date.now()): string {
  return `leadlet-backup-${isoDate(now)}.json`;
}

/** A validated record ready for the repository; timestamps come from the file. */
export interface RestoreRecord extends NormalizedFields {
  createdAt: number;
  updatedAt: number;
}

export class BackupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupError';
  }
}

// Shape check only; content rules (URL schemes, lengths, socials) are enforced by normalizeLeadInput.
const str = (max: number) => v.pipe(v.string(), v.maxLength(max));
const timestamp = v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(8_640_000_000_000_000));
const RecordSchema = v.object({
  name: str(1000),
  website: v.optional(str(2000)),
  mapsUrl: v.optional(str(2000)),
  phones: v.optional(v.pipe(v.array(str(200)), v.maxLength(100))),
  emails: v.optional(v.pipe(v.array(str(500)), v.maxLength(100))),
  socials: v.optional(v.record(v.picklist(SOCIAL_PLATFORMS), v.pipe(v.array(str(2000)), v.maxLength(20)))),
  industry: v.optional(v.picklist(INDUSTRY_KEYS)),
  status: v.picklist(STATUS_ORDER),
  createdAt: timestamp,
  updatedAt: timestamp,
});
const HeaderSchema = v.object({
  format: v.literal(BACKUP_FORMAT),
  version: v.number(),
  exportedAt: v.optional(v.number()),
  leads: v.array(v.unknown()),
});

/** Parses and validates a whole backup. Any invalid record rejects the file (all-or-nothing restore). */
export function parseBackup(text: string): RestoreRecord[] {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new BackupError('This file isn’t valid JSON.');
  }
  const header = v.safeParse(HeaderSchema, json);
  if (!header.success) throw new BackupError('This isn’t a Leadlet backup file.');
  if (!READABLE_VERSIONS.includes(header.output.version)) {
    throw new BackupError(`Backup version ${header.output.version} isn’t supported by this version of Leadlet.`);
  }

  return header.output.leads.map((raw, i) => {
    const where = `Record ${i + 1}`;
    const rec = v.safeParse(RecordSchema, raw);
    if (!rec.success) {
      const path = rec.issues[0]?.path?.map((p) => String(p.key)).join('.');
      throw new BackupError(`${where} is invalid${path ? ` (${path})` : ''}.`);
    }
    const r = rec.output;
    try {
      const fields = normalizeLeadInput({
        name: r.name,
        website: r.website ?? '',
        mapsUrl: r.mapsUrl,
        phones: r.phones,
        emails: r.emails,
        socials: r.socials ? SOCIAL_PLATFORMS.flatMap((p) => r.socials?.[p] ?? []) : [],
        industry: r.industry ?? '',
        status: r.status,
      });
      return { ...fields, createdAt: r.createdAt, updatedAt: Math.max(r.updatedAt, r.createdAt) };
    } catch (err) {
      if (err instanceof LeadValidationError) throw new BackupError(`${where} is invalid: ${err.message}`);
      throw err;
    }
  });
}

/** Reads a user-picked file with the size limit applied before anything is parsed. */
export async function readBackupFile(file: File): Promise<RestoreRecord[]> {
  if (file.size > MAX_BACKUP_BYTES) throw new BackupError('This file is larger than 25 MB.');
  if (file.type && !/json|text\/plain/i.test(file.type)) throw new BackupError('Choose a .json backup file.');
  return parseBackup(await file.text());
}
