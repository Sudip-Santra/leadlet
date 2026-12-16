import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LeadStatus } from '@/constants/statuses';
import { BackupError, parseBackup, serializeBackup, type RestoreRecord } from '@/features/export/backup';
import { csvCell, csvFilename, leadsToCsv } from '@/features/export/csv';
import { createLeadRepository, type LeadRepository } from '@/features/leads/repository';
import type { Lead } from '@/features/leads/types';
import { LeadletDB } from '@/lib/db';

const lead = (patch: Partial<Lead> = {}): Lead => ({
  id: 1,
  name: 'Studio, "Interiors"',
  nameLower: 'studio, "interiors"',
  website: 'https://studio.example',
  siteKey: 'studio.example',
  phones: ['+912240001000', '022 4000 2000'],
  emails: ['hi@studio.example'],
  socials: { instagram: ['https://www.instagram.com/studio'], x: ['https://x.com/studio'] },
  industry: 'interior_design',
  status: LeadStatus.FOLLOW_UP,
  createdAt: new Date(2026, 11, 7, 10).getTime(),
  updatedAt: new Date(2026, 11, 7, 10).getTime(),
  ...patch,
});

describe('CSV', () => {
  it('quotes per RFC 4180 and neutralizes formula injection, phones included', () => {
    expect(csvCell('plain')).toBe('plain');
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('line\nbreak')).toBe('"line\nbreak"');
    for (const bad of ['=SUM(A1)', '+912240001000', '-1', '@cmd', '\tx', '\rx']) {
      expect(csvCell(bad).replace(/^"/, '').startsWith("'")).toBe(true);
    }
  });

  it('writes BOM, spec columns, labels, joined values and ISO dates', () => {
    const csv = leadsToCsv([lead()]);
    expect(csv.startsWith('﻿')).toBe(true);
    const [header, row] = csv.slice(1).trimEnd().split('\r\n');
    expect(header).toBe(
      'Client Name,Website,Google Maps,Phone Numbers,Email Addresses,Industry,Instagram,Facebook,LinkedIn,X,YouTube,WhatsApp,Pinterest,TikTok,Status,Date Added',
    );
    expect(row).toBe(
      `"Studio, ""Interiors""",https://studio.example,,'+912240001000; 022 4000 2000,hi@studio.example,Interior Design,https://www.instagram.com/studio,,,https://x.com/studio,,,,,Follow-up,2026-12-07`,
    );
  });

  it('writes the Google Maps link, and an empty website cell for a Maps-only lead', () => {
    const maps = lead({ website: undefined, mapsUrl: 'https://maps.google.com/?cid=42', siteKey: 'maps:42' });
    const [, row] = leadsToCsv([maps]).slice(1).trimEnd().split('\r\n');
    expect(row?.startsWith(`"Studio, ""Interiors""",,https://maps.google.com/?cid=42,`)).toBe(true);
  });

  it('names the file by date', () => {
    expect(csvFilename(new Date(2026, 0, 5).getTime())).toBe('leadlet-leads-2026-01-05.csv');
  });
});

describe('backup format', () => {
  it('round-trips and recomputes derived fields instead of trusting the file', () => {
    const text = serializeBackup([lead({ siteKey: 'tampered', nameLower: 'tampered' })], 123);
    const file = JSON.parse(text) as { format: string; version: number; exportedAt: number; leads: Record<string, unknown>[] };
    expect(file).toMatchObject({ format: 'leadlet-backup', version: 2, exportedAt: 123 });
    expect(file.leads[0]).not.toHaveProperty('id');
    expect(file.leads[0]).not.toHaveProperty('siteKey');

    const tampered = JSON.stringify({ ...file, leads: [{ ...file.leads[0], siteKey: 'evil', nameLower: 'evil', id: 99 }] });
    const [rec] = parseBackup(tampered);
    expect(rec).toMatchObject({ siteKey: 'studio.example', nameLower: 'studio, "interiors"', status: LeadStatus.FOLLOW_UP });
    expect(rec).not.toHaveProperty('id');
  });

  it.each([
    ['not json', 'valid JSON'],
    [JSON.stringify({ format: 'other', version: 1, leads: [] }), 'Leadlet backup'],
    [JSON.stringify({ format: 'leadlet-backup', version: 3, leads: [] }), 'version 3'],
    [JSON.stringify({ format: 'leadlet-backup', version: 2, leads: [{ name: 'x', status: 0, createdAt: 1, updatedAt: 1 }] }), 'Record 1'],
    [JSON.stringify({ format: 'leadlet-backup', version: 2, leads: [{ name: 'x', mapsUrl: 'https://maps.app.goo.gl/abc', status: 0, createdAt: 1, updatedAt: 1 }] }), 'Record 1'],
    [JSON.stringify({ format: 'leadlet-backup', version: 1, leads: [{ name: 'x', website: 'javascript:alert(1)', status: 0, createdAt: 1, updatedAt: 1 }] }), 'Record 1'],
    [JSON.stringify({ format: 'leadlet-backup', version: 1, leads: [{ name: 'x', website: 'x.example', status: 9, createdAt: 1, updatedAt: 1 }] }), 'Record 1'],
    [JSON.stringify({ format: 'leadlet-backup', version: 1, leads: [{ name: 'x', website: 'x.example', status: 0, createdAt: 1, updatedAt: 1, socials: { myspace: ['a'] } }] }), 'Record 1'],
  ])('rejects %#', (text, message) => {
    expect(() => parseBackup(text)).toThrow(BackupError);
    expect(() => parseBackup(text)).toThrow(message);
  });

  it('still reads version 1 files', () => {
    const [rec] = parseBackup(
      JSON.stringify({ format: 'leadlet-backup', version: 1, leads: [{ name: 'Old', website: 'old.example', status: 0, createdAt: 1, updatedAt: 1 }] }),
    );
    expect(rec).toMatchObject({ website: 'https://old.example', siteKey: 'old.example' });
  });

  it('round-trips a Maps-only lead, keyed by its place', () => {
    const maps = lead({ website: undefined, mapsUrl: 'https://maps.google.com/?cid=6765864966170613641', siteKey: 'tampered' });
    const file = JSON.parse(serializeBackup([maps])) as { leads: Record<string, unknown>[] };
    expect(file.leads[0]).not.toHaveProperty('website');
    const [rec] = parseBackup(JSON.stringify(file));
    expect(rec).toMatchObject({ mapsUrl: 'https://maps.google.com/?cid=6765864966170613641', siteKey: 'maps:6765864966170613641' });
    expect(rec).not.toHaveProperty('website');
  });
});

describe('restore', () => {
  let db: LeadletDB;
  let repo: LeadRepository;
  let n = 0;

  beforeEach(async () => {
    db = new LeadletDB(`restore-${++n}`);
    await db.open();
    repo = createLeadRepository(db);
  });
  afterEach(async () => {
    vi.restoreAllMocks();
    await db.delete();
  });

  const rec = (name: string, website: string, updatedAt: number): RestoreRecord =>
    parseBackup(JSON.stringify({ format: 'leadlet-backup', version: 1, leads: [{ name, website, status: 0, createdAt: 1, updatedAt }] }))[0]!;

  async function seedExisting() {
    vi.spyOn(Date, 'now').mockReturnValue(1000);
    await repo.create({ name: 'Old A', website: 'a.example', status: LeadStatus.CONVERTED });
    await repo.create({ name: 'Old B', website: 'b.example' });
    vi.restoreAllMocks();
  }
  const file = () => [rec('New A', 'https://www.a.example', 5000), rec('Stale B', 'b.example', 10), rec('C', 'c.example', 1), rec('C dup', 'http://c.example', 2)];

  it('previews new, duplicate, newer and in-file duplicates', async () => {
    await seedExisting();
    expect(await repo.previewRestore(file())).toEqual({ total: 3, fresh: 1, duplicates: 2, newer: 1, inFileDuplicates: 1 });
  });

  it('skips existing by default', async () => {
    await seedExisting();
    expect(await repo.restore(file(), 'skip-existing')).toEqual({ added: 1, replaced: 0, skipped: 2 });
    expect((await repo.findByWebsite('a.example'))?.name).toBe('Old A');
    expect((await repo.findByWebsite('c.example'))?.name).toBe('C dup');
  });

  it('replaces only records that are newer in the file', async () => {
    await seedExisting();
    expect(await repo.restore(file(), 'replace-newer')).toEqual({ added: 1, replaced: 1, skipped: 1 });
    expect((await repo.findByWebsite('a.example'))?.name).toBe('New A');
    expect((await repo.findByWebsite('b.example'))?.name).toBe('Old B');
    expect(await repo.count()).toBe(3);
  });

  it('replaces everything', async () => {
    await seedExisting();
    expect(await repo.restore(file(), 'replace-all')).toEqual({ added: 3, replaced: 0, skipped: 0 });
    expect((await repo.exportLeads()).map((l) => l.name).sort()).toEqual(['C dup', 'New A', 'Stale B']);
  });

  it('rolls back the whole restore when a write fails', async () => {
    await seedExisting();
    vi.spyOn(db.leads, 'bulkAdd').mockRejectedValueOnce(new Error('disk full'));
    await expect(repo.restore(file(), 'replace-all')).rejects.toThrow('disk full');
    expect((await repo.exportLeads()).map((l) => l.name).sort()).toEqual(['Old A', 'Old B']);
  });

  it('exports with filters in order', async () => {
    await seedExisting();
    expect((await repo.exportLeads({ sort: 'name', status: LeadStatus.CONVERTED })).map((l) => l.name)).toEqual(['Old A']);
  });
});
