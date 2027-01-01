import { describe, expect, it } from 'vitest';
import { isGooglePage, legacyPlaceKey, normalizeWebsite } from '@/lib/urls';

describe('Google pages', () => {
  it.each([
    ['https://www.google.com/maps/place/X', true],
    ['https://www.google.com/search?q=business+near+me', true],
    ['https://google.co.in/search?q=x', true],
    ['https://www.google.com.au/maps', true],
    ['https://maps.google.de/', true],
    ['https://sites.google.com/view/acme', false],
    ['https://google.acme.com/', false],
    ['https://notgoogle.com/maps', false],
  ])('isGooglePage(%s) = %s', (input, expected) => {
    expect(isGooglePage(new URL(input))).toBe(expected);
  });

  it('keys only the place links 1.1.0 stored', () => {
    expect(legacyPlaceKey('https://maps.google.com/?cid=42')).toBe('maps:42');
    for (const bad of ['https://maps.google.com/?cid=0', 'https://maps.google.com/?cid=42&x=1', 'https://evil.example/?cid=42', 'javascript:alert(1)']) {
      expect(legacyPlaceKey(bad)).toBeNull();
    }
  });
});

describe('normalizeWebsite', () => {
  it.each([
    ['https://www.acme.com/contact?x=1#top', 'https://www.acme.com', 'acme.com'],
    ['http://acme.com/', 'http://acme.com', 'acme.com'],
    ['acme.com', 'https://acme.com', 'acme.com'],
    ['  HTTPS://WWW.ACME.COM  ', 'https://www.acme.com', 'acme.com'],
    ['https://shop.acme.com', 'https://shop.acme.com', 'shop.acme.com'],
    ['https://www.shop.acme.com', 'https://www.shop.acme.com', 'shop.acme.com'],
    ['https://acme.com:443/', 'https://acme.com', 'acme.com'],
    ['http://acme.com:80', 'http://acme.com', 'acme.com'],
    ['https://acme.com:8443/app', 'https://acme.com:8443', 'acme.com'],
    ['https://münchen.example', 'https://xn--mnchen-3ya.example', 'xn--mnchen-3ya.example'],
    ['http://192.168.1.10:8080/x', 'http://192.168.1.10:8080', '192.168.1.10'],
    ['http://localhost:3000', 'http://localhost:3000', 'localhost'],
  ])('%s -> %s (%s)', (input, website, siteKey) => {
    expect(normalizeWebsite(input)).toEqual({ website, siteKey });
  });

  it('gives http/https and www/non-www variants the same siteKey', () => {
    const keys = ['http://acme.com', 'https://acme.com', 'http://www.acme.com', 'https://www.acme.com/about'].map(
      (u) => normalizeWebsite(u)?.siteKey,
    );
    expect(new Set(keys)).toEqual(new Set(['acme.com']));
  });

  it('only strips one leading www', () => {
    expect(normalizeWebsite('https://www.www.acme.com')?.siteKey).toBe('www.acme.com');
  });

  it.each(['', '   ', 'ftp://acme.com', 'javascript:alert(1)', 'mailto:a@acme.com', 'acme', 'https://user:pw@acme.com', 'https://'])(
    'rejects %j',
    (input) => {
      expect(normalizeWebsite(input)).toBeNull();
    },
  );
});
