import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LeadStatus } from '@/constants/statuses';
import {
  createLeadRepository,
  DuplicateLeadError,
  LeadNotFoundError,
  LeadValidationError,
  type LeadRepository,
} from '@/features/leads/repository';
import Dexie from 'dexie';
import { LeadletDB } from '@/lib/db';

let db: LeadletDB;
let repo: LeadRepository;
let n = 0;

beforeEach(async () => {
  db = new LeadletDB(`test-${++n}`);
  await db.open();
  repo = createLeadRepository(db);
});

afterEach(async () => {
  vi.useRealTimers();
  await db.delete();
});

const base = { name: '  Studio   Interiors ', website: 'https://www.studiointeriors.example/contact' };

describe('create', () => {
  it('derives nameLower/siteKey, normalizes website, stamps timestamps, defaults to New', async () => {
    vi.useFakeTimers({ now: 1_800_000_000_000, toFake: ['Date'] });
    const lead = await repo.create(base);
    expect(lead).toMatchObject({
      name: 'Studio Interiors',
      nameLower: 'studio interiors',
      website: 'https://www.studiointeriors.example',
      siteKey: 'studiointeriors.example',
      status: LeadStatus.NEW,
      createdAt: 1_800_000_000_000,
      updatedAt: 1_800_000_000_000,
    });
    expect(lead.id).toBeTypeOf('number');
  });

  it('omits empty optional fields', async () => {
    const lead = await repo.create({ ...base, phones: ['', '  '], emails: [], socials: [''], industry: '' });
    const stored = await db.leads.get(lead.id!);
    expect(stored).not.toHaveProperty('phones');
    expect(stored).not.toHaveProperty('emails');
    expect(stored).not.toHaveProperty('socials');
    expect(stored).not.toHaveProperty('industry');
  });

  it('dedupes phones by digits and emails case-insensitively, lowercases email domains', async () => {
    const lead = await repo.create({
      ...base,
      phones: ['+91 98765 43210', '+919876543210', 'tel:+1 (555) 010-2000'],
      emails: ['Hello@Studio.EXAMPLE', 'hello@studio.example', 'mailto:sales@studio.example?subject=hi'],
    });
    expect(lead.phones).toEqual(['+91 98765 43210', '+1 (555) 010-2000']);
    expect(lead.emails).toEqual(['Hello@studio.example', 'sales@studio.example']);
  });

  it('groups socials by platform', async () => {
    const lead = await repo.create({ ...base, socials: ['instagram.com/studio', 'https://twitter.com/studio'] });
    expect(lead.socials).toEqual({ instagram: ['https://www.instagram.com/studio'], x: ['https://x.com/studio'] });
  });

  it.each([
    [{ name: '' }, 'name'],
    [{ website: 'not a site' }, 'website'],
    [{ phones: ['12'] }, 'phones'],
    [{ emails: ['nope'] }, 'emails'],
    [{ socials: ['https://example.com/me'] }, 'socials'],
  ])('rejects invalid %o', async (patch, field) => {
    const err = await repo.create({ ...base, ...patch }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(LeadValidationError);
    expect((err as LeadValidationError).issues).toHaveProperty(field);
    expect(await repo.count()).toBe(0);
  });

  it('detects duplicates across http/https and www variants', async () => {
    const first = await repo.create(base);
    for (const website of ['http://studiointeriors.example', 'https://studiointeriors.example/about']) {
      const err = await repo.create({ ...base, website }).catch((e: unknown) => e);
      expect(err).toBeInstanceOf(DuplicateLeadError);
      expect((err as DuplicateLeadError).existing.id).toBe(first.id);
    }
    expect(await repo.count()).toBe(1);
  });

  it('treats other subdomains as different sites', async () => {
    await repo.create(base);
    await repo.create({ ...base, website: 'https://shop.studiointeriors.example' });
    expect(await repo.count()).toBe(2);
  });

  it('lets the unique index reject concurrent duplicates', async () => {
    const results = await Promise.allSettled([repo.create(base), repo.create(base), repo.create(base)]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    for (const r of results.filter((r) => r.status === 'rejected')) {
      expect(r.reason).toBeInstanceOf(DuplicateLeadError);
    }
    expect(await repo.count()).toBe(1);
  });
});

describe('update / updateStatus / remove', () => {
  it('replaces fields, keeps createdAt, bumps updatedAt, keeps status when not given', async () => {
    vi.useFakeTimers({ now: 1000, toFake: ['Date'] });
    const lead = await repo.create({ ...base, phones: ['+91 98765 43210'], status: LeadStatus.INTERESTED });
    vi.setSystemTime(5000);
    const next = await repo.update(lead.id!, { name: 'Studio Two', website: base.website });
    expect(next).toMatchObject({ name: 'Studio Two', nameLower: 'studio two', createdAt: 1000, updatedAt: 5000 });
    expect(next.status).toBe(LeadStatus.INTERESTED);
    expect(next).not.toHaveProperty('phones');
  });

  it('rejects changing the website to one that is already saved', async () => {
    const a = await repo.create(base);
    await repo.create({ ...base, website: 'other.example' });
    await expect(repo.update(a.id!, { ...base, website: 'www.other.example' })).rejects.toBeInstanceOf(DuplicateLeadError);
  });

  it('updates status and timestamp only', async () => {
    vi.useFakeTimers({ now: 1000, toFake: ['Date'] });
    const lead = await repo.create(base);
    vi.setSystemTime(2000);
    await repo.updateStatus(lead.id!, LeadStatus.CONVERTED);
    expect(await repo.getById(lead.id!)).toMatchObject({ status: LeadStatus.CONVERTED, updatedAt: 2000, createdAt: 1000 });
  });

  it('throws LeadNotFoundError for missing ids', async () => {
    await expect(repo.updateStatus(999, LeadStatus.CONTACTED)).rejects.toBeInstanceOf(LeadNotFoundError);
    await expect(repo.update(999, base)).rejects.toBeInstanceOf(LeadNotFoundError);
  });

  it('removes and clears', async () => {
    const lead = await repo.create(base);
    await repo.create({ ...base, website: 'b.example' });
    await repo.remove(lead.id!);
    expect(await repo.count()).toBe(1);
    await repo.clearAll();
    expect(await repo.count()).toBe(0);
  });

  it('finds by any website variant', async () => {
    const lead = await repo.create(base);
    expect((await repo.findByWebsite('http://studiointeriors.example/x'))?.id).toBe(lead.id);
    expect(await repo.findByWebsite('nothing.example')).toBeUndefined();
  });
});

describe('list', () => {
  async function seed() {
    const rows = [
      { name: 'Bravo Clinic', website: 'bravo.example', industry: 'healthcare', status: LeadStatus.NEW },
      { name: 'alpha Studio', website: 'alpha.example', industry: 'interior_design', status: LeadStatus.CONTACTED },
      { name: 'Charlie Cafe', website: 'charlie.example', industry: 'food_beverage', status: LeadStatus.NEW, emails: ['eat@charlie.example'] },
      { name: 'Delta Dental', website: 'delta.example', industry: 'healthcare', status: LeadStatus.CONTACTED, phones: ['+1 555 010 2000'] },
    ] as const;
    vi.useFakeTimers({ now: 1000, toFake: ['Date'] });
    for (const [i, r] of rows.entries()) {
      vi.setSystemTime(1000 + i * 1000);
      await repo.create({ ...r, phones: 'phones' in r ? [...r.phones] : [], emails: 'emails' in r ? [...r.emails] : [] });
    }
    vi.useRealTimers();
  }
  const q = { sort: 'newest' as const, offset: 0, limit: 25 };
  const names = (p: { rows: { name: string }[] }) => p.rows.map((r) => r.name);

  it('sorts newest, oldest and by name (case-insensitive)', async () => {
    await seed();
    expect(names(await repo.list(q))).toEqual(['Delta Dental', 'Charlie Cafe', 'alpha Studio', 'Bravo Clinic']);
    expect(names(await repo.list({ ...q, sort: 'oldest' }))).toEqual(['Bravo Clinic', 'alpha Studio', 'Charlie Cafe', 'Delta Dental']);
    expect(names(await repo.list({ ...q, sort: 'name' }))).toEqual(['alpha Studio', 'Bravo Clinic', 'Charlie Cafe', 'Delta Dental']);
  });

  it('filters by status, industry and both, with totals', async () => {
    await seed();
    const byStatus = await repo.list({ ...q, status: LeadStatus.NEW });
    expect(names(byStatus)).toEqual(['Charlie Cafe', 'Bravo Clinic']);
    expect(byStatus.total).toBe(2);
    expect(names(await repo.list({ ...q, industry: 'healthcare' }))).toEqual(['Delta Dental', 'Bravo Clinic']);
    expect(names(await repo.list({ ...q, status: LeadStatus.CONTACTED, industry: 'healthcare' }))).toEqual(['Delta Dental']);
    expect(names(await repo.list({ ...q, sort: 'name', status: LeadStatus.NEW }))).toEqual(['Bravo Clinic', 'Charlie Cafe']);
  });

  it('searches name, website, email and phone digits', async () => {
    await seed();
    expect(names(await repo.list({ ...q, search: 'studio' }))).toEqual(['alpha Studio']);
    expect(names(await repo.list({ ...q, search: 'bravo.ex' }))).toEqual(['Bravo Clinic']);
    expect(names(await repo.list({ ...q, search: 'eat@' }))).toEqual(['Charlie Cafe']);
    expect(names(await repo.list({ ...q, search: '010-2000' }))).toEqual(['Delta Dental']);
  });

  it('paginates with a stable total', async () => {
    await seed();
    const page = await repo.list({ ...q, offset: 2, limit: 1 });
    expect(names(page)).toEqual(['alpha Studio']);
    expect(page.total).toBe(4);
  });

  it('searches across read batches, in index order, with exact totals', async () => {
    // 2,500 leads span three 1,000-record scan batches; every 7th matches "seven".
    await db.leads.bulkAdd(
      Array.from({ length: 2500 }, (_, i) => {
        const name = `${i % 7 === 0 ? 'Seven' : 'Other'} ${String(i).padStart(4, '0')}`;
        return { name, nameLower: name.toLowerCase(), website: `https://s${i}.example`, siteKey: `s${i}.example`, status: i % 2 === 0 ? LeadStatus.NEW : LeadStatus.CONTACTED, createdAt: 10_000 + i, updatedAt: 10_000 + i };
      }),
    );
    const all = await repo.list({ ...q, search: 'seven', limit: 3 });
    expect(all.total).toBe(Math.ceil(2500 / 7));
    expect(names(all)).toEqual(['Seven 2499', 'Seven 2492', 'Seven 2485']);

    const deep = await repo.list({ ...q, search: 'seven', sort: 'oldest', offset: 300, limit: 2 });
    expect(names(deep)).toEqual(['Seven 2100', 'Seven 2107']);

    // Index range (status) plus search: every 14th lead.
    const both = await repo.list({ ...q, search: 'seven', status: LeadStatus.NEW });
    expect(both.total).toBe(Math.ceil(2500 / 14));
    expect(names(both).slice(0, 2)).toEqual(['Seven 2492', 'Seven 2478']);
  });
});

describe('Google Maps leads', () => {
  const place = 'https://www.google.com/maps/place/Ace/data=!4m7!3m6!1s0x3bc2c18b0e486507:0x2a!8m2';

  it('saves a lead with only a Maps link, keyed by the place', async () => {
    const lead = await repo.create({ name: 'Ace Interiors', mapsUrl: place, phones: ['098908 20108'] });
    expect(lead).toMatchObject({ mapsUrl: 'https://maps.google.com/?cid=42', siteKey: 'maps:42', phones: ['098908 20108'] });
    expect(lead).not.toHaveProperty('website');
    await expect(repo.create({ name: 'Copy', mapsUrl: 'https://maps.google.com/?cid=42' })).rejects.toBeInstanceOf(DuplicateLeadError);
  });

  it('lets the website decide identity when there is one', async () => {
    await repo.create({ name: 'From the site', website: 'https://acme.example' });
    const err = await repo.create({ name: 'From Maps', website: 'http://www.acme.example', mapsUrl: place }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(DuplicateLeadError);
  });

  it('needs a website or a Maps link, and rejects unusable Maps links', async () => {
    const none = await repo.create({ name: 'Nowhere' }).catch((e: unknown) => e);
    expect((none as LeadValidationError).issues).toHaveProperty('website');
    const short = await repo.create({ name: 'Short', mapsUrl: 'https://maps.app.goo.gl/x' }).catch((e: unknown) => e);
    expect((short as LeadValidationError).issues).toHaveProperty('mapsUrl');
    expect(await repo.count()).toBe(0);
  });

  it('re-keys a Maps-only lead when a website is added, and back', async () => {
    const lead = await repo.create({ name: 'Ace', mapsUrl: place });
    const withSite = await repo.update(lead.id!, { name: 'Ace', mapsUrl: place, website: 'ace.example' });
    expect(withSite.siteKey).toBe('ace.example');
    const mapsOnly = await repo.update(lead.id!, { name: 'Ace', mapsUrl: place, website: '' });
    expect(mapsOnly).toMatchObject({ siteKey: 'maps:42' });
    expect(mapsOnly).not.toHaveProperty('website');
  });

  it('looks up many places at once, in order', async () => {
    const a = await repo.create({ name: 'A', mapsUrl: 'https://maps.google.com/?cid=1' });
    const b = await repo.create({ name: 'B', website: 'b.example' });
    const found = await repo.findByIdentities([
      { mapsUrl: 'https://maps.google.com/?cid=1' },
      { mapsUrl: 'https://maps.google.com/?cid=2' },
      { website: 'https://www.b.example', mapsUrl: 'https://maps.google.com/?cid=3' },
      {},
    ]);
    expect(found.map((l) => l?.id)).toEqual([a.id, undefined, b.id, undefined]);
  });

  it('finds Maps-only leads in search by name, without a website to match', async () => {
    await repo.create({ name: 'Ace Interiors', mapsUrl: place });
    const page = await repo.list({ search: 'ace', sort: 'newest', offset: 0, limit: 25 });
    expect(page.total).toBe(1);
  });
});

describe('migration v1 -> v2', () => {
  it('opens a v1 database and keeps its records valid', async () => {
    const name = `migrate-${++n}`;
    const v1 = new Dexie(name);
    v1.version(1).stores({ leads: '++id, &siteKey, nameLower, createdAt, updatedAt, [status+createdAt], [industry+createdAt]' });
    await v1.table('leads').add({ name: 'Old', nameLower: 'old', website: 'https://old.example', siteKey: 'old.example', status: 0, createdAt: 1, updatedAt: 1 });
    v1.close();

    const v2 = new LeadletDB(name);
    await v2.open();
    expect(v2.verno).toBe(2);
    const migrated = createLeadRepository(v2);
    const [old] = await migrated.findByIdentities([{ website: 'old.example' }]);
    expect(old).toMatchObject({ name: 'Old', website: 'https://old.example' });
    // Still writable under the v2 rules, and a Maps-only lead can join it.
    await migrated.update(old!.id!, { name: 'Old Co', website: 'https://old.example' });
    await migrated.create({ name: 'New', mapsUrl: 'https://maps.google.com/?cid=9' });
    expect(await migrated.count()).toBe(2);
    await v2.delete();
  });
});
