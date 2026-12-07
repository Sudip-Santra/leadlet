// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { discoverPages } from '@/features/capture/discover-pages';
import { extractPage } from '@/features/capture/extract-page';
import { deobfuscate, normalizeEmailCandidate } from '@/features/capture/extractors/emails';
import { decideIndustry } from '@/features/capture/extractors/industry';
import { parseJsonLdBlocks } from '@/features/capture/extractors/jsonld';
import { nameFromCopyright, nameFromTitle } from '@/features/capture/extractors/name';
import { normalizePhoneCandidate, phonesFromText } from '@/features/capture/extractors/phones';
import { parseRawScan } from '@/features/capture/protocol';
import { rankCandidates } from '@/features/capture/rank';

function fixture(name: string): Document {
  const html = readFileSync(resolve(__dirname, '../fixtures', name), 'utf8');
  return new DOMParser().parseFromString(html, 'text/html');
}

const values = (list: { value: string }[]) => list.map((c) => c.value);

describe('JSON-LD', () => {
  it('reads @graph, arrays, contactPoint and address country; prefers the site organization', () => {
    const texts = [
      JSON.stringify({
        '@graph': [
          { '@type': 'Organization', name: 'Vendor', url: 'https://vendor.example', telephone: '+1 212 555 0100' },
          {
            '@type': ['LocalBusiness'],
            name: 'Acme',
            url: 'https://acme.example/',
            address: { addressCountry: { '@type': 'Country', name: 'India' } },
            contactPoint: [{ telephone: '022 4000 1000', email: 'hi@acme.example' }],
          },
        ],
      }),
    ];
    const [first, second] = parseJsonLdBlocks(texts, 'https://acme.example');
    expect(first).toMatchObject({ name: 'Acme', country: 'IN', isPrimary: true, telephones: ['022 4000 1000'], emails: ['hi@acme.example'] });
    expect(second?.name).toBe('Vendor');
  });

  it('skips malformed blocks without failing', () => {
    expect(parseJsonLdBlocks(['{ nope', '[]', 'null'], 'https://a.example')).toEqual([]);
  });
});

describe('phones', () => {
  it('converts to E.164 only with a reliable country', () => {
    expect(normalizePhoneCandidate('022 4000 1000', 'IN', false)).toBe('+912240001000');
    expect(normalizePhoneCandidate('+44 20 7946 0018', undefined, false)).toBe('+442079460018');
    expect(normalizePhoneCandidate('0044 20 7946 0018', undefined, false)).toBe('+442079460018');
    // No country: kept as written, never assumed to be Indian.
    expect(normalizePhoneCandidate('(022) 4000 1000', undefined, false)).toBe('(022) 4000 1000');
  });

  it('decodes tel: links and keeps extensions', () => {
    expect(normalizePhoneCandidate('tel:+91-98200-55555;ext=12', undefined, false)).toBe('+919820055555 ext. 12');
    expect(normalizePhoneCandidate('tel:%2B442079460018', undefined, false)).toBe('+442079460018');
  });

  it('rejects dates, year ranges, postal codes and repeated digits', () => {
    for (const s of ['12/05/2023', '2015-2024', '400050', '0000000000']) {
      expect(normalizePhoneCandidate(s, 'IN', false)).toBeNull();
    }
  });

  it('requires a validating number in body text', () => {
    const ctx = { page: 'https://a.example/' };
    expect(phonesFromText('Order ID 4839201734 and call (022) 4000 1000', 'body', ctx)).toEqual([]);
    expect(values(phonesFromText('Call (022) 4000 1000', 'contact', ctx))).toEqual(['(022) 4000 1000']);
    expect(values(phonesFromText('Call +91 98200 12345 now', 'body', ctx))).toEqual(['+919820012345']);
  });
});

describe('emails', () => {
  it('cleans mailto, lowercases the domain only, rejects placeholders and assets', () => {
    expect(normalizeEmailCandidate('mailto:Info@StudioInteriors.IN?subject=Hi')).toBe('Info@studiointeriors.in');
    for (const bad of ['email@example.com', 'you@yourdomain.com', 'logo@2x.png', 'a1b2c3d4e5f6a7b8c9d0e1f2@sentry.io', 'nope']) {
      expect(normalizeEmailCandidate(bad)).toBeNull();
    }
  });

  it('decodes bracketed obfuscation only', () => {
    expect(deobfuscate('careers [at] acme [dot] com')).toBe('careers@acme.com');
    expect(deobfuscate('meet at the cafe')).toBe('meet at the cafe');
  });
});

describe('names', () => {
  it('picks the brand segment of a title', () => {
    expect(nameFromTitle('Home | Studio Interiors – Luxury Design', 'studiointeriors.in')).toBe('Studio Interiors');
    expect(nameFromTitle('Our Services - Acme', 'unrelated.example')).toBe('Acme');
  });

  it('reads copyright lines', () => {
    expect(nameFromCopyright('© 2015–2024 Studio Interiors Pvt. Ltd. All rights reserved.')).toBe('Studio Interiors Pvt. Ltd.');
    expect(nameFromCopyright('Copyright 2024 Bramble & Co.')).toBe('Bramble & Co.');
    expect(nameFromCopyright('© 2024 All rights reserved')).toBeUndefined();
  });
});

describe('industry', () => {
  it('stays empty when scores are close', () => {
    expect(decideIndustry({ retail: 6, food_beverage: 5 })).toBeUndefined();
    expect(decideIndustry({ healthcare: 2 })).toBeUndefined();
    expect(decideIndustry({ healthcare: 12, retail: 3 })).toEqual({ key: 'healthcare', confidence: 'high' });
  });
});

describe('extractPage: interior studio fixture', () => {
  const url = 'https://www.studiointeriors.in/';
  const page = extractPage(fixture('interior-studio.html'), url, 'studiointeriors.in');
  const ranked = rankCandidates([page], 'studiointeriors.in');

  it('ranks high-confidence names first, the most corroborated on top', () => {
    expect(ranked.names[0]).toMatchObject({ value: 'Studio Interiors', confidence: 'high' });
    expect(ranked.names[1]).toMatchObject({ value: 'Studio Interiors Pvt. Ltd.', confidence: 'high', source: 'structured' });
    expect(values(ranked.names)).not.toContain('studiointeriors.in');
  });

  it('finds phones as E.164 using the JSON-LD country, ignoring vendors, dates and IDs', () => {
    const phones = values(ranked.phones);
    expect(phones.slice(0, 3)).toEqual(expect.arrayContaining(['+912240001000', '+919820012345', '+919820055555 ext. 12']));
    expect(phones).not.toContain('+442079460958'); // the web agency's number
    expect(phones.some((p) => p.includes('4839201734') || p.includes('2023'))).toBe(false);
    expect(new Set(phones.map((p) => p.replace(/\D/g, '').slice(-9))).size).toBe(phones.length);
  });

  it('finds emails, preferring same-site role mailboxes, rejecting placeholders and authors', () => {
    const emails = values(ranked.emails);
    expect(emails.slice(0, 2).sort()).toEqual(['Info@studiointeriors.in', 'hello@studiointeriors.in']);
    expect(emails).toContain('careers@studiointeriors.in');
    expect(emails).not.toContain('email@example.com');
    expect(emails).not.toContain('asha@gmail.com');
    expect(emails).not.toContain('hi@webcraft.example');
  });

  it('collects canonical social profiles, skipping share links, posts and homepages', () => {
    const socials = ranked.socials.map((s) => `${s.platform} ${s.value} ${s.confidence}`);
    expect(socials).toEqual([
      'instagram https://www.instagram.com/studiointeriors high',
      'facebook https://www.facebook.com/studiointeriors high',
      'x https://x.com/StudioInt medium',
      'linkedin https://www.linkedin.com/company/studio-interiors medium',
      'youtube https://www.youtube.com/@studiointeriors medium',
    ]);
  });

  it('classifies the industry from structured type and headings', () => {
    expect(ranked.industry).toEqual({ key: 'interior_design', confidence: 'high' });
  });

  it('discovers same-origin contact and about pages only', () => {
    expect(discoverPages(fixture('interior-studio.html'), url)).toEqual([
      'https://www.studiointeriors.in/contact',
      'https://www.studiointeriors.in/about-us',
    ]);
  });
});

describe('extractPage: malformed JSON-LD + locale fixture', () => {
  const page = extractPage(fixture('malformed.html'), 'https://bramble.co.uk/', 'bramble.co.uk');
  const ranked = rankCandidates([page], 'bramble.co.uk');

  it('survives malformed JSON-LD and ignores an unrelated organization', () => {
    expect(values(ranked.names)).not.toContain('SiteBuilder Inc');
    expect(ranked.socials).toEqual([]);
    expect(values(ranked.names)[0]).toBe('Bramble & Co Bakery');
  });

  it('uses the page locale for E.164 and rejects year ranges and references', () => {
    expect(values(ranked.phones)).toEqual(['+442079460018']);
    expect(values(ranked.emails)).toEqual(['orders@bramble.co.uk']);
  });

  it('classifies a bakery by keywords', () => {
    expect(ranked.industry?.key).toBe('food_beverage');
  });
});

describe('merging pages', () => {
  it('merges the same number across pages and keeps the E.164 form', () => {
    const home = extractPage(fixture('interior-studio.html'), 'https://www.studiointeriors.in/', 'studiointeriors.in');
    const contact = extractPage(fixture('contact-page.html'), 'https://www.studiointeriors.in/contact', 'studiointeriors.in');
    const ranked = rankCandidates([home, contact], 'studiointeriors.in');
    const phones = values(ranked.phones);
    expect(phones).toContain('+912240001000');
    expect(phones).not.toContain('(022) 4000 1000');
    expect(values(ranked.emails)).toEqual(expect.arrayContaining(['press@studiointeriors.in', 'bookings@gmail.com']));
    expect(ranked.socials.map((s) => s.platform)).toEqual(expect.arrayContaining(['whatsapp', 'pinterest']));
  });
});

describe('protocol', () => {
  const page = { url: 'https://a.example/', names: [], phones: [], emails: [], socials: [], industryScores: {} };

  it('accepts a well-formed result and drops other origins', () => {
    const scan = parseRawScan(
      { url: 'https://a.example/', pages: [page, { ...page, url: 'https://evil.example/' }], suggestedPages: ['https://evil.example/x'], warnings: [] },
      'https://a.example',
    );
    expect(scan?.pages).toHaveLength(1);
    expect(scan?.suggestedPages).toEqual([]);
  });

  it('rejects malformed or oversized payloads', () => {
    expect(parseRawScan(undefined, 'https://a.example')).toBeNull();
    expect(parseRawScan({ url: 'x', pages: 'nope', suggestedPages: [], warnings: [] }, 'https://a.example')).toBeNull();
    const huge = { ...page, names: [{ value: 'x'.repeat(501), confidence: 'high', source: 'meta', page: 'https://a.example/' }] };
    expect(parseRawScan({ url: 'x', pages: [huge], suggestedPages: [], warnings: [] }, 'https://a.example')).toBeNull();
  });
});
