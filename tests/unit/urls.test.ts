import { describe, expect, it } from 'vitest';
import { isGoogleMapsPage, normalizeMapsUrl, normalizeWebsite } from '@/lib/urls';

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

describe('Google Maps places', () => {
  it.each([
    // Card link from a search (feature ID 0x…:0x5de52e56f2dc1789 -> cid 6765864966170613641)
    [
      'https://www.google.com/maps/place/Ace+Interiors/data=!4m7!3m6!1s0x3bc2c18b0e486507:0x5de52e56f2dc1789!8m2!3d18.5!4d73.8!16s%2Fg%2F11pd?authuser=0&hl=en',
      '6765864966170613641',
    ],
    // Place page whose data segment also holds the search ("!1sinterior+designers") before the ID
    ['https://www.google.co.in/maps/place/X/@18.5,73.7,12z/data=!4m10!1m2!2m1!1sinterior+designers!3m6!1s0x1:0x2a!8m2', '42'],
    ['https://maps.google.com/?cid=00042', '42'],
    ['https://www.google.com/maps?cid=42&hl=en', '42'],
    ['http://maps.google.de/?cid=42', '42'],
  ])('%s -> cid %s', (input, cid) => {
    expect(normalizeMapsUrl(input)).toEqual({ mapsUrl: `https://maps.google.com/?cid=${cid}`, siteKey: `maps:${cid}` });
  });

  it.each([
    'https://maps.app.goo.gl/AbCdEf', // short link: no ID without a request
    'https://www.google.com/maps/place/X/@18.5,73.8,17z', // no feature ID
    'https://evil.example/maps/place/x/data=!1s0x1:0x2a',
    'https://google.com.evil.example/?cid=42',
    'https://maps.google.com/?cid=0',
    'https://maps.google.com/?cid=abc',
    'https://user:pw@maps.google.com/?cid=42',
    'javascript:alert(1)//maps.google.com/?cid=42',
    'not a url',
  ])('rejects %s', (input) => {
    expect(normalizeMapsUrl(input)).toBeNull();
  });

  it('cannot collide with a website key', () => {
    expect(normalizeMapsUrl('https://maps.google.com/?cid=42')?.siteKey).toBe('maps:42');
    expect(normalizeWebsite('maps:42')).toBeNull();
  });

  it.each([
    ['https://www.google.com/maps/search/business+near+me/', true],
    ['https://www.google.co.in/maps/place/X', true],
    ['https://www.google.com/maps', true],
    ['https://maps.google.com/', true],
    ['https://www.google.com/search?q=maps', false],
    ['https://www.google.com/mapsfake', false],
    ['https://maps.example.com/maps/x', false],
  ])('isGoogleMapsPage(%s) = %s', (input, expected) => {
    expect(isGoogleMapsPage(new URL(input))).toBe(expected);
  });
});
