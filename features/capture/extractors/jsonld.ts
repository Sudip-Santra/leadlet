/**
 * JSON-LD reader (PROJECT.md §9.2). Handles arrays, @graph, nested objects and contactPoint.
 * Malformed blocks are skipped. Returns only what the extractors need.
 */

export interface LdOrganization {
  types: string[];
  name?: string;
  url?: string;
  telephones: string[];
  emails: string[];
  sameAs: string[];
  /** ISO 3166 alpha-2 country from a postal address; used only to parse phone numbers, never stored. */
  country?: string;
  /** True when this node was the page's main entity or matched the site's own origin. */
  isPrimary: boolean;
}

type Json = null | boolean | number | string | Json[] | { [k: string]: Json };
type JsonObject = { [k: string]: Json };

const ORG_TYPES =
  /^(Organization|Corporation|LocalBusiness|NGO|EducationalOrganization|MedicalOrganization|SportsOrganization|GovernmentOrganization|OnlineStore|OnlineBusiness|Store|Restaurant|Hotel|ProfessionalService|.*Business|.*Store|.*Clinic|Dentist|Physician|Hospital|Pharmacy|.*Agency|.*Office|.*Contractor|Electrician|Plumber|Locksmith|Attorney|LegalService|AccountingService|FinancialService|BankOrCreditUnion|InsuranceAgency|RealEstateAgent|AutoDealer|AutoRepair|HomeAndConstructionBusiness|FoodEstablishment|Bakery|CafeOrCoffeeShop|BarOrPub|LodgingBusiness|HealthAndBeautyBusiness|BeautySalon|DaySpa|HairSalon|HealthClub|School|CollegeOrUniversity|Preschool|MovingCompany|ArchitectOrArchitecturalFirm)$/;

const COUNTRY_NAMES: Record<string, string> = {
  india: 'IN',
  'united states': 'US',
  'united states of america': 'US',
  usa: 'US',
  'united kingdom': 'GB',
  uk: 'GB',
  'great britain': 'GB',
  england: 'GB',
  canada: 'CA',
  australia: 'AU',
  germany: 'DE',
  deutschland: 'DE',
  france: 'FR',
  spain: 'ES',
  italy: 'IT',
  netherlands: 'NL',
  ireland: 'IE',
  singapore: 'SG',
  'united arab emirates': 'AE',
  uae: 'AE',
  'new zealand': 'NZ',
  'south africa': 'ZA',
};

const isObject = (v: Json | undefined): v is JsonObject => typeof v === 'object' && v !== null && !Array.isArray(v);
const asArray = (v: Json | undefined): Json[] => (v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]);

function strings(v: Json | undefined): string[] {
  return asArray(v).flatMap((x) => {
    if (typeof x === 'string') return [x.trim()].filter(Boolean);
    if (isObject(x) && typeof x['@id'] === 'string') return [x['@id']];
    if (isObject(x) && typeof x.url === 'string') return [x.url];
    return [];
  });
}

function typesOf(node: JsonObject): string[] {
  return strings(node['@type']).map((t) => t.replace(/^https?:\/\/schema\.org\//, ''));
}

function countryOf(node: JsonObject): string | undefined {
  for (const addr of asArray(node.address)) {
    if (!isObject(addr)) continue;
    const c = addr.addressCountry;
    const raw = typeof c === 'string' ? c : isObject(c) && typeof c.name === 'string' ? c.name : undefined;
    if (!raw) continue;
    const t = raw.trim();
    if (/^[a-z]{2}$/i.test(t)) return t.toUpperCase();
    const named = COUNTRY_NAMES[t.toLowerCase()];
    if (named) return named;
  }
  return undefined;
}

/** Collects every object node, walking arrays, @graph and nested values. */
function collectNodes(root: Json, out: JsonObject[], depth = 0): void {
  if (depth > 8) return;
  if (Array.isArray(root)) {
    for (const item of root) collectNodes(item, out, depth + 1);
    return;
  }
  if (!isObject(root)) return;
  out.push(root);
  for (const [key, value] of Object.entries(root)) {
    if (key === 'contactPoint') continue; // read as part of its parent organization
    if (typeof value === 'object' && value !== null) collectNodes(value, out, depth + 1);
  }
}

export function parseJsonLdBlocks(texts: readonly string[], pageOrigin: string): LdOrganization[] {
  const nodes: JsonObject[] = [];
  for (const text of texts) {
    try {
      collectNodes(JSON.parse(text) as Json, nodes);
    } catch {
      // Malformed JSON-LD is common; skip it.
    }
  }

  const mainEntityIds = new Set(
    nodes.flatMap((n) => [...strings(n.mainEntity), ...strings(n.publisher), ...strings(n.about)]).filter((s) => s.startsWith('http') || s.startsWith('#')),
  );

  const orgs: LdOrganization[] = [];
  for (const node of nodes) {
    const types = typesOf(node);
    if (!types.some((t) => ORG_TYPES.test(t))) continue;

    const contactPoints = asArray(node.contactPoint).filter(isObject);
    const url = strings(node.url)[0];
    const id = typeof node['@id'] === 'string' ? node['@id'] : undefined;
    let sameOrigin: boolean;
    try {
      sameOrigin = url ? new URL(url, pageOrigin).origin === pageOrigin : false;
    } catch {
      sameOrigin = false;
    }

    orgs.push({
      types,
      name: typeof node.name === 'string' ? node.name.trim() || undefined : undefined,
      url,
      telephones: [...strings(node.telephone), ...contactPoints.flatMap((c) => strings(c.telephone))],
      emails: [...strings(node.email), ...contactPoints.flatMap((c) => strings(c.email))],
      sameAs: strings(node.sameAs),
      country: countryOf(node) ?? contactPoints.map(countryOf).find(Boolean),
      isPrimary: sameOrigin || (id !== undefined && mainEntityIds.has(id)),
    });
  }

  // The site's own organization first (§9.2): primary, then local businesses, then the rest.
  const score = (o: LdOrganization) =>
    (o.isPrimary ? 4 : 0) + (o.types.some((t) => t !== 'Organization' && t !== 'Corporation') ? 2 : 0) + (o.telephones.length || o.emails.length ? 1 : 0);
  return orgs.sort((a, b) => score(b) - score(a));
}

/** Raw text of all JSON-LD script blocks in a document. */
export function jsonLdTexts(doc: Document): string[] {
  return [...doc.querySelectorAll('script[type="application/ld+json" i]')].map((s) => s.textContent ?? '');
}
