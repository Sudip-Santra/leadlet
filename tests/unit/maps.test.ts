// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { industryFromCategory } from '@/features/capture/extractors/industry';
import { extractMapsPlace, websiteFromHref } from '@/features/capture/maps/extract-maps';
import { parseMapsScan, placeDraft } from '@/features/capture/maps/places';
import type { RawPlace } from '@/features/capture/maps/types';

function fixture(name: string): Document {
  const html = readFileSync(resolve(__dirname, '../fixtures', name), 'utf8');
  return new DOMParser().parseFromString(html, 'text/html');
}

const SEARCH_URL = 'https://www.google.com/maps/search/interior+designers/@18.5,73.8,14z?hl=en';
const PLACE_URL =
  'https://www.google.com/maps/place/Lotus+Interiors/@18.5,73.7,12z/data=!4m10!1m2!2m1!1sinterior+designers!3m6!1s0x3bc2c3c7a24a11e3:0x00000000000004d2!8m2!3d18.5!4d73.8?hl=en';

describe('Maps reader', () => {
  it('reads the open place, and only that place', () => {
    const { place } = extractMapsPlace(fixture('maps-place.html'), PLACE_URL);
    expect(place).toEqual({
      mapsUrl: 'https://maps.google.com/?cid=1234',
      name: 'Lotus Interiors & Decor',
      category: 'Interior designer',
      phone: '098908 20108',
      website: 'https://lotusinteriors.example',
      emails: ['studio@lotusinteriors.example', 'Hello@LotusInteriors.EXAMPLE'],
      links: ['https://wa.me/919890820108?text=Hi', 'https://www.instagram.com/lotusinteriors/'],
    });
  });

  it('never reads the address, reviews or the other results', () => {
    const scan = JSON.stringify(extractMapsPlace(fixture('maps-place.html'), PLACE_URL));
    expect(scan).not.toMatch(/411002|Example Complex|some\.reviewer|Kiran Dental/);
  });

  it('finds no place on a search list with nothing open', () => {
    expect(extractMapsPlace(fixture('maps-search.html'), SEARCH_URL)).toEqual({ url: SEARCH_URL });
  });

  it('finds no place when no details panel is open', () => {
    expect(extractMapsPlace(fixture('maps-search.html'), PLACE_URL).place).toBeUndefined();
  });

  it('takes the business name, not the "Sponsored" heading of an ad listing', () => {
    const doc = new DOMParser().parseFromString(
      `<div role="main" aria-label="CA Sumit S Chouhan &amp; Associates">
        <h1 class="kPY6ve">Sponsored<span></span></h1>
        <h1 class="DUwDvf">CA Sumit S Chouhan &amp; Associates</h1>
        <button class="DkEaL">Chartered accountant</button>
      </div>`,
      'text/html',
    );
    expect(extractMapsPlace(doc, PLACE_URL).place).toMatchObject({ name: 'CA Sumit S Chouhan & Associates', category: 'Chartered accountant' });

    // Class names gone: the heading that matches the panel label still wins.
    const bare = new DOMParser().parseFromString(
      '<div role="main" aria-label="Acme Clinic"><h1>Sponsored</h1><h1>Acme Clinic</h1></div>',
      'text/html',
    );
    expect(extractMapsPlace(bare, PLACE_URL).place?.name).toBe('Acme Clinic');
  });

  it('still reads the panel before Maps has put the place ID in the URL', () => {
    // A search matching one business opens it at once; the URL gains "/maps/place/…!1s0x…" seconds later.
    const { place } = extractMapsPlace(fixture('maps-place.html'), SEARCH_URL);
    expect(place).toMatchObject({ name: 'Lotus Interiors & Decor', website: 'https://lotusinteriors.example' });
    expect(place).not.toHaveProperty('mapsUrl');
    const parsed = parseMapsScan({ url: SEARCH_URL, place });
    expect(parsed?.kind === 'place' && placeDraft(parsed.place)).toMatchObject({ mapsUrl: '', website: 'https://lotusinteriors.example' });
  });

  it('reads a place quickly', () => {
    const doc = fixture('maps-place.html');
    const t0 = performance.now();
    for (let i = 0; i < 20; i++) extractMapsPlace(doc, PLACE_URL);
    expect((performance.now() - t0) / 20).toBeLessThan(50);
  });
});

describe('websiteFromHref', () => {
  it.each([
    ['https://acme.example/contact?utm_source=gmb', 'https://acme.example'],
    ['https://www.google.com/url?q=https://acme.example/x&sa=U', 'https://acme.example'],
    ['/url?q=http://www.acme.example/', 'http://www.acme.example'],
    ['/aclk?sa=L&adurl=https://acme.example', undefined],
    ['https://www.google.com/maps/place/x', undefined],
    ['https://www.google.com/url?q=https://www.google.com/evil', undefined],
    ['mailto:hi@acme.example', undefined],
    ['javascript:alert(1)', undefined],
    [null, undefined],
  ])('%s -> %s', (href, expected) => {
    expect(websiteFromHref(href, SEARCH_URL)).toBe(expected);
  });
});

describe('parseMapsScan (popup side)', () => {
  const good: RawPlace = {
    mapsUrl: 'https://maps.google.com/?cid=1234',
    name: '  Lotus   Interiors ',
    category: 'Interior designer',
    phone: '098908 20108',
    website: 'https://lotus.example',
    emails: ['Hello@Lotus.EXAMPLE', 'not an email'],
    links: ['https://wa.me/919890820108?text=Hi', 'https://www.instagram.com/lotus/', 'https://booking.example/lotus', 'https://www.instagram.com/p/abc123/'],
  };

  it('normalizes the place, keeps only social profiles, and guesses the industry from the category', () => {
    expect(parseMapsScan({ url: PLACE_URL, place: good })).toEqual({
      kind: 'place',
      place: {
        mapsUrl: good.mapsUrl,
        name: 'Lotus Interiors',
        category: 'Interior designer',
        phones: ['098908 20108'],
        emails: ['Hello@lotus.example'],
        socials: ['https://wa.me/919890820108', 'https://www.instagram.com/lotus'],
        website: 'https://lotus.example',
        industry: { key: 'interior_design', confidence: 'medium' },
      },
    });
  });

  it('keeps national numbers as written and formats explicit international ones', () => {
    const result = parseMapsScan({ url: PLACE_URL, place: { ...good, phone: '+91 20 4000 1234' } });
    expect(result?.kind === 'place' && result.place.phones).toEqual(['+912040001234']);
  });

  it('reports no place, and treats a forged place as none', () => {
    expect(parseMapsScan({ url: SEARCH_URL })).toEqual({ kind: 'none' });
    expect(parseMapsScan({ url: PLACE_URL, place: { ...good, mapsUrl: 'https://evil.example/?cid=1' } })).toEqual({ kind: 'none' });
    expect(parseMapsScan({ url: PLACE_URL, place: { ...good, mapsUrl: 'https://www.google.com/maps/place/x/data=!1s0x1:0x2' } })).toEqual({ kind: 'none' });
    const unsafe = parseMapsScan({ url: PLACE_URL, place: { ...good, website: 'javascript:alert(1)' } });
    expect(unsafe?.kind === 'place' && unsafe.place.website).toBeUndefined();
  });

  it('rejects malformed results', () => {
    expect(parseMapsScan(null)).toBeNull();
    expect(parseMapsScan({ place: 'x' })).toBeNull();
    expect(parseMapsScan({ url: '', place: { ...good, name: 'x'.repeat(600) } })).toBeNull();
    expect(parseMapsScan({ url: '', place: { ...good, links: Array.from({ length: 50 }, (_, i) => `https://x.example/${i}`) } })).toBeNull();
  });

  it('prefills a draft with the place, and leaves missing fields empty', () => {
    const result = parseMapsScan({ url: '', place: { mapsUrl: good.mapsUrl, name: 'Only Name', emails: [], links: [] } });
    expect(result?.kind === 'place' && placeDraft(result.place)).toMatchObject({
      name: 'Only Name',
      website: '',
      mapsUrl: good.mapsUrl,
      phones: [],
      emails: [],
      socials: [],
      industry: '',
    });
  });
});

describe('industryFromCategory', () => {
  it.each([
    ['Interior designer', 'interior_design'],
    ['Construction Material Wholesaler', 'construction'],
    ['Dentist', 'healthcare'],
    ['Business management consultant', 'professional_services'],
    ['Business to business service', 'professional_services'],
    ['Business center', 'professional_services'],
    ['Chartered accountant', 'professional_services'],
    ['Computer Wholesaler', 'technology'],
    ['Coffee shop', 'food_beverage'], // the specific word wins over "shop"
    ['Furniture store', 'interior_design'],
    ['Hardware store', 'retail'], // only a shop word
    ['Barber shop', 'beauty_wellness'],
    ['Banquet hall', 'other'], // a category, but none on the list
    ['Restaurant and car service', undefined], // two industries: too close to call
  ])('%s -> %s', (category, key) => {
    expect(industryFromCategory(category)?.key).toBe(key);
  });

  it('marks the Other fallback as low confidence and ignores an empty label', () => {
    expect(industryFromCategory('Banquet hall')).toEqual({ key: 'other', confidence: 'low' });
    expect(industryFromCategory('  ')).toBeUndefined();
  });
});
