/**
 * Social profile links: platform detection and canonicalization (PROJECT.md §9.5, §9.7).
 * Shared by the extractor, the lead form and backup-import validation.
 */

export const SOCIAL_PLATFORMS = [
  'instagram',
  'facebook',
  'linkedin',
  'x',
  'youtube',
  'whatsapp',
  'pinterest',
  'tiktok',
] as const;

export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];

export const SOCIAL_LABELS: Record<SocialPlatform, string> = {
  instagram: 'Instagram',
  facebook: 'Facebook',
  linkedin: 'LinkedIn',
  x: 'X',
  youtube: 'YouTube',
  whatsapp: 'WhatsApp',
  pinterest: 'Pinterest',
  tiktok: 'TikTok',
};

/** Max stored URLs per platform. */
export const MAX_SOCIALS_PER_PLATFORM = 3;

// Registrable domains per platform. A host matches if it equals one or is a proper subdomain of one.
const DOMAINS: Record<SocialPlatform, readonly string[]> = {
  instagram: ['instagram.com'],
  facebook: ['facebook.com', 'fb.com'],
  linkedin: ['linkedin.com'],
  x: ['x.com', 'twitter.com'],
  youtube: ['youtube.com'],
  whatsapp: ['wa.me', 'whatsapp.com'],
  pinterest: ['pinterest.com'],
  tiktok: ['tiktok.com'],
};

// Paths that are never a profile: share dialogs, logins, single posts, search, etc.
const REJECT_PATH: Record<Exclude<SocialPlatform, 'whatsapp'>, RegExp> = {
  instagram: /^\/(p|reel|reels|tv|stories|explore|accounts|direct)(\/|$)/i,
  facebook: /^\/(sharer|share|dialog|login|plugins|watch|events|groups\/[^/]+\/posts|photo|story\.php|permalink\.php)(\/|\.php|$)/i,
  linkedin: /^\/(shareArticle|sharing|feed|login|signup|posts|pulse|jobs\/view)(\/|$)/i,
  x: /^\/(intent|share|home|login|i|search|hashtag|[^/]+\/status)(\/|$)/i,
  youtube: /^\/(watch|shorts|embed|results|playlist|feed|redirect)(\/|$)/i,
  pinterest: /^\/(pin|search|ideas)(\/|$)/i,
  tiktok: /^\/(@[^/]+\/video|tag|search|discover|login)(\/|$)/i,
};

function hostMatches(host: string, domain: string): boolean {
  return host === domain || host.endsWith(`.${domain}`);
}

function platformForHost(host: string): SocialPlatform | null {
  for (const p of SOCIAL_PLATFORMS) {
    if (DOMAINS[p].some((d) => hostMatches(host, d))) return p;
  }
  return null;
}

function parseUrl(input: string): URL | null {
  const raw = input.trim();
  if (!raw) return null;
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(raw) ? raw : `https://${raw}`);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url : null;
  } catch {
    return null;
  }
}

export interface SocialLink {
  platform: SocialPlatform;
  /** Canonical https URL to store. */
  url: string;
}

/**
 * Classifies and canonicalizes a social profile URL.
 * Returns null for unsupported hosts, non-profile pages (posts, share links, logins) and bare homepages.
 */
export function parseSocialLink(input: string): SocialLink | null {
  const url = parseUrl(input);
  if (!url) return null;
  const host = url.hostname.toLowerCase();
  const platform = platformForHost(host);
  if (!platform) return null;

  const path = url.pathname.replace(/\/{2,}/g, '/').replace(/\/+$/, '');

  // WhatsApp: only explicit click-to-chat links with a number (wa.me/<n>, api.whatsapp.com/send?phone=<n>).
  if (platform === 'whatsapp') {
    // In a query string "+" decodes to a space, so "?phone=+91…" arrives as " 91…".
    const phone = url.searchParams.get('phone')?.trim().replace(/^\+/, '');
    if (path === '/send' && phone && /^\d{6,15}$/.test(phone)) {
      return { platform, url: `https://wa.me/${phone}` };
    }
    const m = path.match(/^\/\+?(\d{6,15})$/);
    return m && hostMatches(host, 'wa.me') ? { platform, url: `https://wa.me/${m[1]}` } : null;
  }

  if (!path) return null; // platform homepage, not a profile
  if (REJECT_PATH[platform].test(path)) return null;

  // Profile identity lives in the path; drop query (tracking) and fragment.
  const canonicalHost = platform === 'x' ? 'x.com' : `www.${DOMAINS[platform][0]}`;
  return { platform, url: `https://${canonicalHost}${path}` };
}

/** Platform for display while typing; null if not (yet) a valid profile link. */
export function detectSocialPlatform(input: string): SocialPlatform | null {
  return parseSocialLink(input)?.platform ?? null;
}

/** Groups links by platform, dedupes, caps per platform. Unknown/invalid links are dropped. */
export function groupSocialLinks(inputs: readonly string[]): Partial<Record<SocialPlatform, string[]>> {
  const out: Partial<Record<SocialPlatform, string[]>> = {};
  for (const input of inputs) {
    const link = parseSocialLink(input);
    if (!link) continue;
    const list = (out[link.platform] ??= []);
    const key = link.url.toLowerCase();
    if (list.length < MAX_SOCIALS_PER_PLATFORM && !list.some((u) => u.toLowerCase() === key)) list.push(link.url);
  }
  return out;
}
