import Dexie from 'dexie';
import { db as defaultDb, type LeadletDB } from '@/lib/db';
import { LeadStatus, STATUS_ORDER } from '@/constants/statuses';
import { normalizeWebsite } from '@/lib/urls';
import type { Lead, LeadInput, LeadPage, LeadQuery } from './types';
import { assertStorable, LeadValidationError, normalizeLeadInput } from './validation';

/**
 * The only module that touches Dexie (CLAUDE.md). Validates every write, derives nameLower/siteKey,
 * stamps updatedAt, and never reports success before the transaction commits.
 */

export class DuplicateLeadError extends Error {
  constructor(readonly existing: Lead) {
    super('This website is already saved.');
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

    count(): Promise<number> {
      return run(() => table.count());
    },

    /** One page of leads using indexed queries; never loads the whole table. */
    list(query: LeadQuery): Promise<LeadPage> {
      return run(async () => {
        const { status, industry, sort } = query;
        const search = query.search?.trim().toLowerCase() ?? '';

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
        if (sort === 'newest') coll = coll.reverse();

        // Remaining filters the chosen index didn't cover.
        const needStatus = status !== undefined && sort === 'name';
        const needIndustry = industry !== undefined && (sort === 'name' || status !== undefined);
        const digits = search.replace(/\D/g, '');
        if (needStatus || needIndustry || search) {
          coll = coll.filter(
            (l) =>
              (!needStatus || l.status === status) &&
              (!needIndustry || l.industry === industry) &&
              (!search || matchesSearch(l, search, digits)),
          );
        }

        const total = await coll.clone().count();
        const rows = await coll.offset(query.offset).limit(query.limit).toArray();
        return { rows, total };
      });
    },
  };
}

function matchesSearch(lead: Lead, q: string, digits: string): boolean {
  if (lead.nameLower.includes(q) || lead.website.toLowerCase().includes(q)) return true;
  if (lead.emails?.some((e) => e.toLowerCase().includes(q))) return true;
  if (digits.length >= 3 && lead.phones?.some((p) => p.replace(/\D/g, '').includes(digits))) return true;
  if (lead.socials && Object.values(lead.socials).some((urls) => urls?.some((u) => u.toLowerCase().includes(q)))) return true;
  return false;
}

export type LeadRepository = ReturnType<typeof createLeadRepository>;

export const leadRepository = createLeadRepository();
