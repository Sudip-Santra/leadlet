/**
 * Website identity (PROJECT.md §8 "URL identity").
 *
 * website: normalized origin shown to users, e.g. "https://www.acme.com" (no path/query/fragment, no default port).
 * siteKey: duplicate key, e.g. "acme.com" (lowercase host, one leading "www." removed, no scheme or port).
 */

export interface WebsiteIdentity {
  website: string;
  siteKey: string;
}

const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;

/** Parses user/page input into a website identity, or null if it isn't a usable http(s) site. */
export function normalizeWebsite(input: string): WebsiteIdentity | null {
  const raw = input.trim();
  if (!raw) return null;

  let url: URL;
  try {
    url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  if (url.username || url.password) return null;

  const host = url.hostname.toLowerCase(); // URL API already lowercases and punycodes IDNs
  if (!host) return null;
  const isIp = IPV4.test(host) || host.startsWith('[');
  // Require a dot (a real domain) unless it's localhost or an IP.
  if (!isIp && host !== 'localhost' && !host.includes('.')) return null;
  if (host.startsWith('.') || host.endsWith('.')) return null;

  // url.host keeps a non-default port; default ports are already dropped by the URL API.
  const website = `${url.protocol}//${url.host.toLowerCase()}`;
  const siteKey = isIp ? host : host.replace(/^www\./, '');
  return { website, siteKey };
}

// --- Google Maps places (PROJECT.md §9.9) --------------------------------------------------------

export interface MapsIdentity {
  /** Canonical place link, e.g. "https://maps.google.com/?cid=6765864966170613641". */
  mapsUrl: string;
  /** Duplicate key for a lead without a website, e.g. "maps:6765864966170613641". */
  siteKey: string;
}

/** www.google.com, google.co.in, maps.google.de, … */
const GOOGLE_HOST = /^(?:www\.|maps\.)?google\.(?:[a-z]{2,3}|co\.[a-z]{2}|com\.[a-z]{2})$/;
/** Feature ID in a place link's data segment: "!1s0x3bc2c18b0e486507:0x5de52e56f2dc1789". */
const FEATURE_ID = /!1s0x[\da-f]{1,16}:0x([\da-f]{1,16})(?![\da-f])/i;
const CID = /^\d{1,20}$/;

/** True for Google Maps pages, where the popup switches to Maps mode. */
export function isGoogleMapsPage(url: URL): boolean {
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return false;
  const host = url.hostname.toLowerCase();
  if (!GOOGLE_HOST.test(host)) return false;
  return host.startsWith('maps.') || url.pathname === '/maps' || url.pathname.startsWith('/maps/');
}

/**
 * Parses a Google Maps place link into its canonical cid form, or null. Accepts the canonical form
 * ("…?cid=123") and full place links that carry a feature ID ("/maps/place/…!1s0x…:0x…").
 * Short links (maps.app.goo.gl) carry no ID and can't be resolved without a request, so they fail.
 */
export function normalizeMapsUrl(input: string): MapsIdentity | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (url.username || url.password || !GOOGLE_HOST.test(url.hostname.toLowerCase())) return null;

  let cid: string | null = url.searchParams.get('cid');
  if (cid === null || !CID.test(cid)) {
    let path = url.pathname;
    try {
      path = decodeURIComponent(path);
    } catch {
      // keep the raw path
    }
    const hex = FEATURE_ID.exec(path)?.[1];
    if (!hex) return null;
    cid = BigInt(`0x${hex}`).toString();
  }
  cid = BigInt(cid).toString(); // drop leading zeros
  if (cid === '0') return null;
  return { mapsUrl: `https://maps.google.com/?cid=${cid}`, siteKey: `maps:${cid}` };
}

/** Only http(s) URLs may be rendered as links. */
export function isSafeHttpUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

/** What to show for a lead's address on the web: its host, or "Google Maps" for a Maps-only lead. */
export function leadHost(lead: { website?: string; mapsUrl?: string }): string {
  return lead.website ? displayHost(lead.website) : lead.mapsUrl ? 'Google Maps' : '';
}

/** "https://www.acme.com" -> "www.acme.com" for compact display. */
export function displayHost(website: string): string {
  try {
    return new URL(website).host;
  } catch {
    return website;
  }
}

/** "+91 22 4000 1000 ext. 12" -> "tel:+912240001000;ext=12". Only followed when the user clicks. */
export function telHref(phone: string): string {
  const m = phone.match(/^(.*?)\s*ext\.?\s*(\d+)$/i);
  const number = (m?.[1] ?? phone).replace(/[^\d+]/g, '');
  return `tel:${number}${m?.[2] ? `;ext=${m[2]}` : ''}`;
}
