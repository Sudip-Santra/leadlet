import Dexie, { type Table } from 'dexie';
import type { Lead } from '@/features/leads/types';

/**
 * IndexedDB schema (PROJECT.md §8). Only features/leads/repository.ts may use this.
 * Schema changes need a new version() with an upgrade function and a migration test.
 */
export class LeadletDB extends Dexie {
  leads!: Table<Lead, number>;

  constructor(name = 'Leadlet') {
    super(name);
    const leads = '++id, &siteKey, nameLower, createdAt, updatedAt, [status+createdAt], [industry+createdAt]';
    this.version(1).stores({ leads });
    // v2 shipped in 1.1.0: a lead may have a `mapsUrl` instead of a `website`. Same indexes, nothing to rewrite.
    this.version(2)
      .stores({ leads })
      .upgrade(() => undefined);
  }
}

export const db = new LeadletDB();
