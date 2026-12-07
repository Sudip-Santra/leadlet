import { parseSocialLink } from '@/lib/socials';
import { clip, contactRegions, isInContactRegion, localeCountry, textOf } from './extractors/dom';
import { emailsFromMailto, emailsFromStructured, emailsFromText } from './extractors/emails';
import { scoreIndustries } from './extractors/industry';
import { jsonLdTexts, parseJsonLdBlocks } from './extractors/jsonld';
import { extractNames } from './extractors/name';
import { phoneFromLink, phonesFromStructured, phonesFromText } from './extractors/phones';
import { SCAN_LIMITS, type Candidate, type PageCandidates, type SocialCandidate } from './types';

/**
 * Extracts candidates from one document: the live page or a DOMParser document from the deeper scan.
 * Pure function of the document; nothing here touches storage or the network.
 */
export function extractPage(doc: Document, pageUrl: string, siteKey: string): PageCandidates {
  const origin = new URL(pageUrl).origin;
  const orgs = parseJsonLdBlocks(jsonLdTexts(doc), origin);
  // The site's own organization: linked to this origin, or one that names no other website.
  const org = orgs.find((o) => o.isPrimary) ?? orgs.find((o) => !o.url);
  const country = orgs.find((o) => o.country)?.country ?? localeCountry(doc);
  const ctx = { page: pageUrl, country };

  const phones: Candidate[] = [];
  const emails: Candidate[] = [];
  const socials: SocialCandidate[] = [];

  // Structured data (high).
  for (const o of orgs) {
    if (o !== org && !o.isPrimary) continue; // ignore vendors, authors, unrelated entities
    phones.push(...phonesFromStructured(o.telephones, ctx));
    emails.push(...emailsFromStructured(o.emails, pageUrl));
    for (const url of o.sameAs) {
      const link = parseSocialLink(url);
      if (link) socials.push({ value: link.url, platform: link.platform, confidence: 'high', source: 'structured', page: pageUrl });
    }
  }

  // Links: tel/mailto (high), social profiles (medium in header/footer, low elsewhere).
  for (const a of doc.querySelectorAll<HTMLAnchorElement>('a[href]')) {
    const href = a.getAttribute('href')?.trim() ?? '';
    if (/^tel:/i.test(href)) {
      const c = phoneFromLink(href, ctx);
      if (c) phones.push(c);
    } else if (/^mailto:/i.test(href)) {
      emails.push(...emailsFromMailto(href, pageUrl));
    } else if (/^https?:/i.test(href) || href.startsWith('//')) {
      const link = parseSocialLink(href.startsWith('//') ? `https:${href}` : href);
      if (link) {
        const region = isInContactRegion(a);
        socials.push({
          value: link.url,
          platform: link.platform,
          confidence: region ? 'medium' : 'low',
          source: region ? 'contact' : 'body',
          page: pageUrl,
        });
      }
    }
  }

  // Text: contact/footer blocks (medium), then the rest of the body (low).
  const regions = contactRegions(doc);
  const contactText = regions.map((r) => textOf(r)).join('\n');
  phones.push(...phonesFromText(contactText, 'contact', ctx));
  emails.push(...emailsFromText(contactText, 'contact', pageUrl));
  const bodyText = textOf(doc.body);
  phones.push(...phonesFromText(bodyText, 'body', ctx));
  emails.push(...emailsFromText(bodyText, 'body', pageUrl));

  const footerText = [...doc.querySelectorAll('footer, [role="contentinfo"], [id*="footer" i], [class*="footer" i]')]
    .map((f) => textOf(f))
    .join('\n');
  const names = extractNames(doc, { page: pageUrl, siteKey, org, footerText: footerText || bodyText.slice(-3000) });

  const schemaTypes = org ? org.types : [];
  return {
    names: bound(names),
    phones: bound(phones),
    emails: bound(emails),
    socials: bound(socials),
    industryScores: scoreIndustries(doc, schemaTypes),
  };
}

/** Caps per field and per value (CLAUDE.md, deep scan limits); keeps more candidates than shown for merging. */
function bound<T extends Candidate>(list: T[]): T[] {
  return list.slice(0, SCAN_LIMITS.maxPerField * 3).map((c) => ({ ...c, value: clip(c.value, SCAN_LIMITS.maxValueLength) }));
}
