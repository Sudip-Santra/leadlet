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
    this.version(1).stores({
      leads: '++id, &siteKey, nameLower, createdAt, updatedAt, [status+createdAt], [industry+createdAt]',
    });
  }
}

export const db = new LeadletDB();
