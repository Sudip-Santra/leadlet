import { describe, expect, it } from 'vitest';
import { detectSocialPlatform, groupSocialLinks, parseSocialLink } from '@/lib/socials';

describe('parseSocialLink', () => {
  it.each([
    ['https://www.instagram.com/studiointeriors/', 'instagram', 'https://www.instagram.com/studiointeriors'],
    ['instagram.com/studiointeriors?utm_source=site', 'instagram', 'https://www.instagram.com/studiointeriors'],
    ['https://m.facebook.com/StudioInteriors', 'facebook', 'https://www.facebook.com/StudioInteriors'],
    ['https://fb.com/studio', 'facebook', 'https://www.facebook.com/studio'],
    ['https://in.linkedin.com/company/studio-interiors/', 'linkedin', 'https://www.linkedin.com/company/studio-interiors'],
    ['https://twitter.com/studio', 'x', 'https://x.com/studio'],
    ['https://x.com/studio#top', 'x', 'https://x.com/studio'],
    ['https://www.youtube.com/@studio', 'youtube', 'https://www.youtube.com/@studio'],
    ['https://in.pinterest.com/studio/', 'pinterest', 'https://www.pinterest.com/studio'],
    ['https://www.tiktok.com/@studio', 'tiktok', 'https://www.tiktok.com/@studio'],
    ['https://wa.me/919876543210', 'whatsapp', 'https://wa.me/919876543210'],
    ['https://api.whatsapp.com/send?phone=+919876543210&text=hi', 'whatsapp', 'https://wa.me/919876543210'],
  ])('accepts %s', (input, platform, url) => {
    expect(parseSocialLink(input)).toEqual({ platform, url });
  });

  it.each([
    'https://www.instagram.com/',
    'https://www.instagram.com/p/Cxyz123/',
    'https://www.facebook.com/sharer/sharer.php?u=https://example.com',
    'https://www.linkedin.com/shareArticle?url=x',
    'https://twitter.com/intent/tweet?text=hi',
    'https://x.com/studio/status/123456',
    'https://www.youtube.com/watch?v=abc',
    'https://wa.me/',
    'https://www.whatsapp.com/download',
    'https://instagram.com.evil.example/studio',
    'https://notinstagram.com/studio',
    'javascript:alert(1)',
    'ftp://instagram.com/studio',
    'https://example.com/studio',
    '',
  ])('rejects %s', (input) => {
    expect(parseSocialLink(input)).toBeNull();
  });
});

describe('detectSocialPlatform', () => {
  it('returns the platform for a valid profile and null otherwise', () => {
    expect(detectSocialPlatform('linkedin.com/company/acme')).toBe('linkedin');
    expect(detectSocialPlatform('https://example.com')).toBeNull();
  });
});

describe('groupSocialLinks', () => {
  it('groups by platform, dedupes case-insensitively and drops invalid links', () => {
    expect(
      groupSocialLinks([
        'https://instagram.com/Studio',
        'https://www.instagram.com/studio/',
        'https://twitter.com/studio',
        'https://example.com/nope',
      ]),
    ).toEqual({
      instagram: ['https://www.instagram.com/Studio'],
      x: ['https://x.com/studio'],
    });
  });

  it('caps each platform at 3 links', () => {
    const links = ['a', 'b', 'c', 'd'].map((h) => `https://instagram.com/${h}`);
    expect(groupSocialLinks(links).instagram).toHaveLength(3);
  });
});
