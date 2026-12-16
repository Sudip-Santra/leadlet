import Dexie from 'dexie';
import { db as defaultDb, type LeadletDB } from '@/lib/db';
import { LeadStatus, STATUS_ORDER } from '@/constants/statuses';
import { normalizeMapsUrl, normalizeWebsite } from '@/lib/urls';
import type { RestoreRecord } from '@/features/export/backup';
import type { Lead, LeadInput, LeadPage, LeadQuery } from './types';
import { assertStorable, LeadValidationError, normalizeLeadInput } from './validation';

/**
 * The only module that touches Dexie (CLAUDE.md). Validates every write, derives nameLower/siteKey,
 * stamps updatedAt, and never reports success before the transaction commits.
 */

export class DuplicateLeadError extends Error {
  constructor(readonly existing: Lead) {
    super('This business is already saved.');
    this.name = 'DuplicateLeadError';
  }
}

export class LeadNotFoundError extends Error {
  constructor(readonly id: number) {
    super('This lead no longer exists.');
    this.name = 'LeadNotFoundError';
  }
}

export class StorageError extends Error {
  constructor(
    message: string,
    override readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'StorageError';
  }
}

export { LeadValidationError };

function errorName(err: unknown): string | undefined {
  if (err && typeof err === 'object') {
    const e = err as { name?: string; inner?: { name?: string } };
    return e.inner?.name ?? e.name;
  }
  return undefined;
}

/** Maps low-level IndexedDB/Dexie failures to user-presentable errors. */
function toStorageError(err: unknown): unknown {
  if (err instanceof DuplicateLeadError || err instanceof LeadNotFoundError || err instanceof LeadValidationError) return err;
  switch (errorName(err)) {
    case 'QuotaExceededError':
      return new StorageError('Browser storage is full. Free up space or export and remove old leads.', err);
    case 'DatabaseClosedError':
    case 'OpenFailedError':
    case 'MissingAPIError':
    case 'InvalidStateError':
      return new StorageError('Local storage is unavailable in this browser profile.', err);
    default:
      return err;
  }
}

export function createLeadRepository(database: LeadletDB = defaultDb) {
  const table = database.leads;

  async function run<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (err) {
      throw toStorageError(err);
    }
  }

  function listRows(query: LeadQuery): Promise<Lead[]> {
    return run(() => filteredCollection(table, query).offset(query.offset).limit(query.limit).toArray());
  }

  return {
    async create(input: LeadInput): Promise<Lead> {
      const fields = normalizeLeadInput(input, LeadStatus.NEW);
      const now = Date.now();
      const lead = assertStorable({ ...fields, createdAt: now, updatedAt: now });
      return run(async () => {
        try {
          return await database.transaction('rw', table, async () => {
            const existing = await table.where('siteKey').equals(lead.siteKey).first();
            if (existing) throw new DuplicateLeadError(existing);
            const id = await table.add(lead);
            return { ...lead, id };
          });
        } catch (err) {
          // Unique index caught a concurrent insert of the same site.
          if (errorName(err) === 'ConstraintError') {
            const existing = await table.where('siteKey').equals(lead.siteKey).first();
            if (existing) throw new DuplicateLeadError(existing);
          }
          throw err;
        }
      });
    },

    async update(id: number, input: LeadInput): Promise<Lead> {
      return run(() =>
        database.transaction('rw', table, async () => {
          const current = await table.get(id);
          if (!current) throw new LeadNotFoundError(id);
          const fields = normalizeLeadInput(input, current.status);
          if (fields.siteKey !== current.siteKey) {
            const clash = await table.where('siteKey').equals(fields.siteKey).first();
            if (clash) throw new DuplicateLeadError(clash);
          }
          // Full replacement: optional fields cleared in the form are removed.
          const next = assertStorable({ ...fields, id, createdAt: current.createdAt, updatedAt: Date.now() });
          await table.put(next);
          return next;
        }),
      );
    },

    async updateStatus(id: number, status: LeadStatus): Promise<void> {
      if (!STATUS_ORDER.includes(status)) throw new LeadValidationError({ status: 'Unknown status.' });
      await run(async () => {
        const changed = await table.update(id, { status, updatedAt: Date.now() });
        if (!changed) throw new LeadNotFoundError(id);
      });
    },

    async remove(id: number): Promise<void> {
      await run(() => table.delete(id));
    },

    async clearAll(): Promise<void> {
      await run(() => table.clear());
    },

    getById(id: number): Promise<Lead | undefined> {
      return run(() => table.get(id));
    },

    /** Looks up by any website form; http/https and www variants match. */
    async findByWebsite(website: string): Promise<Lead | undefined> {
      const identity = normalizeWebsite(website);
      if (!identity) return undefined;
      return run(() => table.where('siteKey').equals(identity.siteKey).first());
    },

    /**
     * Saved leads for several places at once (Google Maps mode), in input order. Each place is keyed
     * like a saved lead would be: by its website when it has one, otherwise by its Maps place.
     */
    async findByIdentities(places: readonly { website?: string; mapsUrl?: string }[]): Promise<(Lead | undefined)[]> {
      const keys = places.map((p) =>
        p.website ? normalizeWebsite(p.website)?.siteKey : p.mapsUrl ? normalizeMapsUrl(p.mapsUrl)?.siteKey : undefined,
      );
      const wanted = [...new Set(keys.filter((k): k is string => k !== undefined))];
      if (!wanted.length) return keys.map(() => undefined);
      const found = await run(() => table.where('siteKey').anyOf(wanted).toArray());
      const bySite = new Map(found.map((l) => [l.siteKey, l]));
      return keys.map((k) => (k === undefined ? undefined : bySite.get(k)));
    },

    count(): Promise<number> {
      return run(() => table.count());
    },

    /** One page of leads using indexed queries; never loads the whole table. */
    listRows,

    /**
     * One page plus the number of matching leads. Unfiltered, the page comes from the index alongside
     * the whole-store count. Filtered, one pass yields the ordered matching keys, which give both the
     * total and the page. In Chromium both a count and a cursor cost one step per record (a cursor is a
     * round trip each), so filters the index can't answer are checked over records read in batches.
     */
    async list(query: LeadQuery): Promise<LeadPage> {
      if (!isFiltered(query)) {
        const [rows, total] = await Promise.all([listRows(query), run(() => table.count())]);
        return { rows, total };
      }
      return run(() =>
        database.transaction('r', table, async () => {
          const keys = await indexedCollection(table, query).primaryKeys();
          const matches = memoryFilter(query);
          let ordered = keys;
          if (matches) {
            const ids = await matchingIds(table, matches);
            ordered = keys.filter((k) => ids.has(k));
          }
          const page = await table.bulkGet(ordered.slice(query.offset, query.offset + query.limit));
          return { rows: page.filter((l): l is Lead => l !== undefined), total: ordered.length };
        }),
      );
    },

    /** Every lead matching the filters, in the chosen order; for export only (never held in UI state). */
    exportLeads(filter: LeadFilter = { sort: 'oldest' }): Promise<Lead[]> {
      return run(() => filteredCollection(table, filter).toArray());
    },

    /** Counts for the restore preview: which records are new, already saved, or newer than what is saved. */
    previewRestore(records: readonly RestoreRecord[]): Promise<RestorePreview> {
      return run(async () => {
        const incoming = dedupeBySite(records);
        const existing = await table.where('siteKey').anyOf(incoming.map((r) => r.siteKey)).toArray();
        const bySite = new Map(existing.map((l) => [l.siteKey, l]));
        let duplicates = 0;
        let newer = 0;
        for (const r of incoming) {
          const current = bySite.get(r.siteKey);
          if (!current) continue;
          duplicates += 1;
          if (r.updatedAt > current.updatedAt) newer += 1;
        }
        return { total: incoming.length, fresh: incoming.length - duplicates, duplicates, newer, inFileDuplicates: records.length - incoming.length };
      });
    },

    /**
     * Restores a validated backup in a single transaction: any failure rolls everything back.
     * Restored records keep the file's timestamps so "replace if newer" stays meaningful.
     */
    restore(records: readonly RestoreRecord[], mode: RestoreMode): Promise<RestoreResult> {
      return run(() =>
        database.transaction('rw', table, async () => {
          const incoming = dedupeBySite(records).map((r) => assertStorable({ ...r }));
          const result: RestoreResult = { added: 0, replaced: 0, skipped: 0 };
          if (mode === 'replace-all') {
            await table.clear();
            await table.bulkAdd(incoming);
            result.added = incoming.length;
            return result;
          }
          const existing = await table.where('siteKey').anyOf(incoming.map((r) => r.siteKey)).toArray();
          const bySite = new Map(existing.map((l) => [l.siteKey, l]));
          const toAdd: Lead[] = [];
          const toPut: Lead[] = [];
          for (const r of incoming) {
            const current = bySite.get(r.siteKey);
            if (!current) toAdd.push(r);
            else if (mode === 'replace-newer' && r.updatedAt > current.updatedAt) toPut.push({ ...r, id: current.id });
            else result.skipped += 1;
          }
          if (toAdd.length) await table.bulkAdd(toAdd);
          if (toPut.length) await table.bulkPut(toPut);
          result.added = toAdd.length;
          result.replaced = toPut.length;
          return result;
        }),
      );
    },
  };
}

export type LeadFilter = Omit<LeadQuery, 'offset' | 'limit'>;
export type RestoreMode = 'skip-existing' | 'replace-newer' | 'replace-all';
export interface RestorePreview {
  total: number;
  fresh: number;
  duplicates: number;
  newer: number;
  /** Records dropped because the file had the same site more than once (newest kept). */
  inFileDuplicates: number;
}
export interface RestoreResult {
  added: number;
  replaced: number;
  skipped: number;
}

/** A file may list the same site twice (e.g. http and https); keep the most recently updated one. */
function dedupeBySite(records: readonly RestoreRecord[]): RestoreRecord[] {
  const bySite = new Map<string, RestoreRecord>();
  for (const r of records) {
    const prev = bySite.get(r.siteKey);
    if (!prev || r.updatedAt > prev.updatedAt) bySite.set(r.siteKey, r);
  }
  return [...bySite.values()];
}

export function isFiltered(filter: LeadFilter): boolean {
  return filter.status !== undefined || filter.industry !== undefined || Boolean(filter.search?.trim());
}

/** Picks the narrowest index for the filters, then filters the rest in memory (CLAUDE.md, Dashboard). */
function filteredCollection(table: LeadletDB['leads'], query: LeadFilter): Dexie.Collection<Lead, number> {
  const coll = indexedCollection(table, query);
  const matches = memoryFilter(query);
  return matches ? coll.filter(matches) : coll;
}

/** Records read per round trip when a filter has to look at every lead. */
const SCAN_BATCH = 1000;

/** Ids of the leads passing `matches`, reading the table in primary-key batches. */
async function matchingIds(table: LeadletDB['leads'], matches: (lead: Lead) => boolean): Promise<Set<number>> {
  const ids = new Set<number>();
  let after: number | undefined;
  for (;;) {
    const from = after === undefined ? table.toCollection() : table.where(':id').above(after);
    const batch = await from.limit(SCAN_BATCH).toArray();
    for (const lead of batch) if (lead.id !== undefined && matches(lead)) ids.add(lead.id);
    after = batch.at(-1)?.id;
    if (batch.length < SCAN_BATCH || after === undefined) return ids;
  }
}

/** The narrowest index for the filters, in the requested order. */
function indexedCollection(table: LeadletDB['leads'], query: LeadFilter): Dexie.Collection<Lead, number> {
  const { status, industry, sort } = query;
  let coll: Dexie.Collection<Lead, number>;
  if (sort === 'name') {
    coll = table.orderBy('nameLower');
  } else if (status !== undefined) {
    coll = table.where('[status+createdAt]').between([status, Dexie.minKey], [status, Dexie.maxKey]);
  } else if (industry !== undefined) {
    coll = table.where('[industry+createdAt]').between([industry, Dexie.minKey], [industry, Dexie.maxKey]);
  } else {
    coll = table.orderBy('createdAt');
  }
  return sort === 'newest' ? coll.reverse() : coll;
}

/** The filters the chosen index doesn't cover, as a predicate; null when the index covers them all. */
function memoryFilter(query: LeadFilter): ((lead: Lead) => boolean) | null {
  const { status, industry, sort } = query;
  const search = query.search?.trim().toLowerCase() ?? '';
  const needStatus = status !== undefined && sort === 'name';
  const needIndustry = industry !== undefined && (sort === 'name' || status !== undefined);
  if (!needStatus && !needIndustry && !search) return null;
  const digits = search.replace(/\D/g, '');
  return (l) =>
    (!needStatus || l.status === status) &&
    (!needIndustry || l.industry === industry) &&
    (!search || matchesSearch(l, search, digits));
}

function matchesSearch(lead: Lead, q: string, digits: string): boolean {
  if (lead.nameLower.includes(q) || lead.website?.toLowerCase().includes(q)) return true;
  if (lead.emails?.some((e) => e.toLowerCase().includes(q))) return true;
  if (digits.length >= 3 && lead.phones?.some((p) => p.replace(/\D/g, '').includes(digits))) return true;
  if (lead.socials && Object.values(lead.socials).some((urls) => urls?.some((u) => u.toLowerCase().includes(q)))) return true;
  return false;
}

export type LeadRepository = ReturnType<typeof createLeadRepository>;

export const leadRepository = createLeadRepository();
