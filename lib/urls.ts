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

/** Only http(s) URLs may be rendered as links. */
export function isSafeHttpUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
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
