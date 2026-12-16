import { normalizeMapsUrl, normalizeWebsite } from '@/lib/urls';
import { MAPS_LIMITS, type RawMapsScan, type RawPlace } from './types';

/**
 * Reads the one place open in Google Maps' side panel (PROJECT.md §9.9). Read-only: never scrolls,
 * clicks, follows links or fetches anything. A search list or the map alone yields no place.
 *
 * Maps' class names are generated and can change. Identity (the page URL's feature ID) and the
 * structural hooks (role="main" with a label, h1, data-item-id) are the stable parts and carry the
 * essentials; the class-based lookup only adds the category, and a miss just leaves it empty.
 */

const clip = (s: string) => s.slice(0, MAPS_LIMITS.maxValueLength);

function text(el: Element | null | undefined): string {
  // Private-use characters are Maps' icon-font glyphs (the "⋮" after "Sponsored").
  return clip((el?.textContent ?? '').replace(/[-]/g, '').replace(/\s+/g, ' ').trim());
}

/**
 * The business name. The panel's label is the name; a sponsored listing has a "Sponsored" heading
 * above the name heading, so take the heading that matches the label, then Maps' title heading, then
 * the label itself. Never "Sponsored" just because it comes first.
 */
function placeName(panel: Element): string {
  const label = clip((panel.getAttribute('aria-label') ?? '').replace(/\s+/g, ' ').trim());
  const headings = [...panel.querySelectorAll('h1')].map((h) => ({ el: h, value: text(h) })).filter((h) => h.value);
  const matching = label ? headings.find((h) => h.value.toLowerCase() === label.toLowerCase()) : undefined;
  return matching?.value || text(panel.querySelector('h1.DUwDvf')) || label || (headings.length === 1 ? (headings[0]?.value ?? '') : '');
}

/** A category is a short label like "Interior designer", never hours, an address or a rating. */
function asCategory(value: string): string | undefined {
  if (!value || value.length > 60 || /\d/.test(value)) return undefined;
  if (/^(?:open|closed|opens|closes|temporarily|permanently)\b/i.test(value)) return undefined;
  return value;
}

const GOOGLE_HOST = /(?:^|\.)google\.[a-z.]+$/i;

/** Resolves a listing link to its real target: Google redirects ("/url?q=…") are unwrapped; other Google links and ads ("/aclk…") yield null. */
export function linkTarget(href: string | null, base: string): URL | null {
  if (!href) return null;
  let url: URL;
  try {
    url = new URL(href, base);
  } catch {
    return null;
  }
  if (GOOGLE_HOST.test(url.hostname)) {
    if (url.pathname !== '/url') return null;
    const target = url.searchParams.get('q') ?? url.searchParams.get('url');
    if (!target) return null;
    try {
      url = new URL(target);
    } catch {
      return null;
    }
    if (GOOGLE_HOST.test(url.hostname)) return null;
  }
  return url.protocol === 'https:' || url.protocol === 'http:' || url.protocol === 'mailto:' ? url : null;
}

/** The business's own website from a listing link, as a normalized origin. */
export function websiteFromHref(href: string | null, base: string): string | undefined {
  const url = linkTarget(href, base);
  return url && url.protocol !== 'mailto:' ? normalizeWebsite(url.href)?.website : undefined;
}

function phoneFrom(el: Element | null): string | undefined {
  if (!el) return undefined;
  // data-item-id="phone:tel:09890820108"; the visible text is the formatted number.
  const shown = text(el.querySelector('.Io6YTe')) || (el.getAttribute('aria-label') ?? '').replace(/^phone:\s*/i, '').trim();
  const value = clip((shown || el.getAttribute('data-item-id')?.replace(/^phone:tel:/, '') || '').trim());
  return /\d{5}/.test(value.replace(/\D/g, '')) ? value : undefined;
}

const EMAIL_TEXT = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

export function extractMapsPlace(doc: Document, pageUrl: string): RawMapsScan {
  const none: RawMapsScan = { url: pageUrl };
  // The place's ID is in the URL ("!1s0x…:0x…"). A search that matches one business opens it straight
  // away and adds the ID to the URL a few seconds later; until then the place is read without it.
  const id = normalizeMapsUrl(pageUrl);
  // The place panel is labelled with the place's name; the results panel (with its "Results"
  // heading) has no label, so it can't be mistaken for a place.
  const panel = [...doc.querySelectorAll('[role="main"][aria-label]')].find((m) => m.querySelector('h1'));
  if (!panel) return none;
  const name = placeName(panel);
  if (!name) return none;

  const category = asCategory(text(panel.querySelector('button.DkEaL, button[jsaction*="category"]')));
  const phone = phoneFrom(panel.querySelector('[data-item-id^="phone:tel:"]'));
  const authority = panel.querySelector('a[data-item-id="authority"]');
  const website = websiteFromHref(authority?.getAttribute('href') ?? null, pageUrl);

  // Other links on the listing (WhatsApp, Instagram, a booking page…) and any email it shows.
  // Reviews are never read: only the overview's links and info rows.
  const emails = new Set<string>();
  const links = new Set<string>();
  for (const a of panel.querySelectorAll('a[href]')) {
    if (a === authority || a.closest('[data-review-id]')) continue;
    const url = linkTarget(a.getAttribute('href'), pageUrl);
    if (!url) continue;
    if (url.protocol === 'mailto:') emails.add(clip(decodeURIComponent(url.pathname)));
    else if (links.size < MAPS_LIMITS.maxLinks) links.add(clip(url.href));
  }
  for (const row of panel.querySelectorAll('[data-item-id] .Io6YTe')) {
    const t = text(row);
    if (EMAIL_TEXT.test(t)) emails.add(t);
  }

  const place: RawPlace = {
    ...(id ? { mapsUrl: id.mapsUrl } : {}),
    name,
    ...(category ? { category } : {}),
    ...(phone ? { phone } : {}),
    ...(website ? { website } : {}),
    emails: [...emails].slice(0, MAPS_LIMITS.maxLinks),
    links: [...links],
  };
  return { url: pageUrl, place };
}
