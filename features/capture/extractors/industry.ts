import type { IndustryKey } from '@/constants/industries';
import type { IndustryGuess } from '../types';
import { metaContent, textOf } from './dom';

/**
 * Local industry classifier (PROJECT.md §9.6). Structured schema.org types outweigh keywords;
 * headings and metadata only, never arbitrary body text. Ambiguous scores leave the field empty.
 */

type Scorable = Exclude<IndustryKey, 'other'>;

const SCHEMA_TYPES: Record<Scorable, RegExp> = {
  healthcare: /^(?:MedicalOrganization|MedicalClinic|MedicalBusiness|Dentist|Physician|Hospital|Pharmacy|Optician|DiagnosticLab|VeterinaryCare|Physiotherapy)$/,
  interior_design: /^(?:InteriorDesign|HomeGoodsStore|FurnitureStore)$/,
  architecture: /^(?:ArchitectOrArchitecturalFirm)$/,
  manufacturing: /^(?:Manufacturer)$/,
  retail: /^(?:Store|OnlineStore|ClothingStore|ShoeStore|JewelryStore|ElectronicsStore|DepartmentStore|BookStore|GardenStore|HardwareStore|SportingGoodsStore|ToyStore|ConvenienceStore|OutletStore|ShoppingCenter)$/,
  education: /^(?:EducationalOrganization|School|CollegeOrUniversity|Preschool|ElementarySchool|HighSchool|MiddleSchool)$/,
  hospitality: /^(?:LodgingBusiness|Hotel|Motel|Resort|Hostel|BedAndBreakfast|TravelAgency)$/,
  real_estate: /^(?:RealEstateAgent|RealEstateListing)$/,
  technology: /^(?:SoftwareApplication|ComputerStore)$/,
  professional_services: /^(?:ProfessionalService|LegalService|Attorney|Notary|AccountingService|EmploymentAgency)$/,
  construction: /^(?:HomeAndConstructionBusiness|GeneralContractor|RoofingContractor|Electrician|Plumber|HVACBusiness|HousePainter)$/,
  food_beverage: /^(?:FoodEstablishment|Restaurant|Bakery|CafeOrCoffeeShop|BarOrPub|Brewery|Winery|FastFoodRestaurant|IceCreamShop|Distillery)$/,
  logistics: /^(?:MovingCompany|SelfStorage)$/,
  automotive: /^(?:AutomotiveBusiness|AutoDealer|AutoRepair|AutoPartsStore|AutoRental|AutoBodyShop|AutoWash|GasStation|MotorcycleDealer)$/,
  finance: /^(?:FinancialService|BankOrCreditUnion|InsuranceAgency)$/,
  beauty_wellness: /^(?:HealthAndBeautyBusiness|BeautySalon|DaySpa|HairSalon|NailSalon|HealthClub|TattooParlor)$/,
};

const KEYWORDS: Record<Scorable, RegExp> = {
  healthcare: /\b(?:clinic|hospital|dental|dentist|doctor|medical|healthcare|physiotherapy|pharmacy|diagnostic|orthopaedic|orthopedic|pediatric|paediatric|cardiology|dermatolog\w*|ayurved\w*|homeopath\w*|surgeon|patients?)\b/gi,
  interior_design: /\b(?:interior(?:s| design(?:er|ers)?)|home decor|modular kitchens?|space planning|furnishings?|wardrobes?|false ceiling)\b/gi,
  architecture: /\b(?:architects?|architecture|architectural|urban design|landscape architecture)\b/gi,
  manufacturing: /\b(?:manufactur\w+|factory|industrial|fabrication|machining|oem|exporters?|production plant)\b/gi,
  retail: /\b(?:shop now|online store|add to cart|boutique|retail(?:er)?|e-?commerce|free shipping|buy online)\b/gi,
  education: /\b(?:school|college|university|academy|courses?|tuition|coaching|admissions?|e-?learning|training institute|students?)\b/gi,
  hospitality: /\b(?:hotels?|resorts?|homestay|guest ?house|hostel|rooms? (?:and|&) suites|book your stay|travel agency|tours?)\b/gi,
  real_estate: /\b(?:real estate|realty|properties|property|apartments?|villas?|plots?|realtors?|brokerage|builders? (?:and|&) developers?|flats? for sale)\b/gi,
  technology: /\b(?:software|saas|it services|web development|app development|cloud|digital transformation|cyber ?security|data analytics|artificial intelligence|machine learning|devops|it solutions)\b/gi,
  professional_services: /\b(?:consult(?:ing|ancy|ants?)|law firm|lawyers?|advocates?|chartered accountants?|accounting|tax (?:advisory|consultants?)|audit|legal services|recruitment|staffing|marketing agency|advertising agency)\b/gi,
  construction: /\b(?:construction|contractors?|civil works?|renovation|roofing|plumbing|electrical works?|infrastructure|builders?)\b/gi,
  food_beverage: /\b(?:restaurant|cafe|café|bakery|catering|menu|cuisine|dine|dining|food|beverages?|coffee|brewery|patisserie)\b/gi,
  logistics: /\b(?:logistics|freight|shipping|courier|cargo|supply chain|warehous\w+|transport(?:ation)?|movers?|packers)\b/gi,
  automotive: /\b(?:car|cars|automotive|auto(?:mobile)?s?|vehicles?|dealership|showroom|garage|tyres?|tires?|motors|two-?wheelers?|car service)\b/gi,
  finance: /\b(?:finance|financial|banking|loans?|insurance|investments?|wealth management|mutual funds?|fintech|credit|mortgage)\b/gi,
  beauty_wellness: /\b(?:salon|spa|beauty|wellness|cosmetics?|skincare|skin care|hair ?(?:cut|care|styling)|makeup|bridal|yoga|fitness|gym|massage)\b/gi,
};

const STRUCTURED_WEIGHT = 10;

function countMatches(re: RegExp, text: string): number {
  re.lastIndex = 0;
  const seen = new Set<string>();
  for (const m of text.matchAll(re)) seen.add(m[0].toLowerCase());
  return seen.size; // distinct terms, so a repeated word doesn't dominate
}

/** Per-industry scores for one page. */
export function scoreIndustries(doc: Document, schemaTypes: readonly string[]): Partial<Record<IndustryKey, number>> {
  const scores: Partial<Record<IndustryKey, number>> = {};
  const add = (k: Scorable, n: number) => {
    if (n > 0) scores[k] = (scores[k] ?? 0) + n;
  };

  for (const [key, re] of Object.entries(SCHEMA_TYPES) as [Scorable, RegExp][]) {
    if (schemaTypes.some((t) => re.test(t))) add(key, STRUCTURED_WEIGHT);
  }

  const fields: [string, number][] = [
    [doc.querySelector('title')?.textContent ?? '', 3],
    [metaContent(doc, 'meta[name="description"]') ?? '', 2],
    [metaContent(doc, 'meta[property="og:description"]') ?? '', 1],
    [metaContent(doc, 'meta[name="keywords"]') ?? '', 1],
    [[...doc.querySelectorAll('h1, h2')].slice(0, 12).map((h) => textOf(h)).join(' \n '), 2],
  ];
  for (const [text, weight] of fields) {
    if (!text) continue;
    for (const [key, re] of Object.entries(KEYWORDS) as [Scorable, RegExp][]) add(key, countMatches(re, text) * weight);
  }
  return scores;
}

/**
 * Extra terms for Google Maps category names ("Business to business service", "Hardware store"),
 * which are short nouns rather than the marketing copy KEYWORDS is tuned for. Category labels only.
 */
const CATEGORY_TERMS: Partial<Record<Scorable, RegExp>> = {
  healthcare: /\b(?:physician|optician|optical|eye care|veterinar\w*|pathology|laborator(?:y|ies)|nursing home|chemist|gyn(?:a)?ecologist|psychiatrist|psychologist|therapist|ent specialist)\b/gi,
  interior_design: /\b(?:interior designer|furniture|home goods)\b/gi,
  technology: /\b(?:computers?|it company|it services?|website designers?|web designers?|internet service provider|telecommunications?|mobile app)\b/gi,
  professional_services: /\b(?:business to business|b2b|business services?|business management|business center|business centre|corporate office|coworking|co-working|attorney|notary|accountants?|tax preparation|marketing|advertising|employment agency|placement|human resources?|event planner|printing|photograph\w*|translation|security services?)\b/gi,
  construction: /\b(?:electricians?|plumbers?|carpenters?|painters?|waterproofing|civil engineer\w*|building materials?)\b/gi,
  food_beverage: /\b(?:bars?|pubs?|caterers?|juice|tea|sweets?|dhaba|food court|ice cream|pizza|takeaway|take away|eatery|bistro|meals?)\b/gi,
  logistics: /\b(?:trucking|delivery service|transport service)\b/gi,
  automotive: /\b(?:motorcycles?|bikes?|scooters?)\b/gi,
  finance: /\b(?:bank|atm|stock ?broker\w*|money transfer)\b/gi,
  beauty_wellness: /\b(?:barbers?|barber shop|parlou?r|nails?|tattoo)\b/gi,
};

/** Shop words that name retail only when nothing more specific matches ("Hardware store", not "Coffee shop"). */
const GENERIC_RETAIL = /\b(?:stores?|shops?|supermarket|hypermarket|mall|mart|wholesalers?|boutique|showroom|outlet)\b/gi;

/**
 * Industry from a Google Maps category label such as "Interior designer" (PROJECT.md §9.6, §9.9).
 * One industry named: that one. A shop word and nothing more specific: Retail. Nothing at all: Other,
 * since the business does have a category, just none on the list. Several industries: too close to
 * call, left empty.
 */
export function industryFromCategory(category: string): IndustryGuess | undefined {
  const label = category.trim();
  if (!label) return undefined;
  const hits = (Object.keys(KEYWORDS) as Scorable[]).filter((key) => {
    const extra = CATEGORY_TERMS[key];
    return countMatches(KEYWORDS[key], label) > 0 || (extra !== undefined && countMatches(extra, label) > 0);
  });
  const [only] = hits;
  if (hits.length === 1 && only) return { key: only, confidence: 'medium' };
  if (hits.length > 1) return undefined;
  if (countMatches(GENERIC_RETAIL, label) > 0) return { key: 'retail', confidence: 'medium' };
  return { key: 'other', confidence: 'low' };
}

/** Picks an industry only when one clearly leads. */
export function decideIndustry(scores: Partial<Record<IndustryKey, number>>): IndustryGuess | undefined {
  const ranked = (Object.entries(scores) as [IndustryKey, number][]).sort((a, b) => b[1] - a[1]);
  const [top, second] = ranked;
  if (!top || top[1] < 4) return undefined;
  if (second && top[1] < second[1] * 1.5) return undefined;
  return { key: top[0], confidence: top[1] >= STRUCTURED_WEIGHT ? 'high' : top[1] >= 8 ? 'medium' : 'low' };
}
