// Keys are persisted. Renaming a key requires a Dexie migration; labels may change freely.
export const INDUSTRIES = {
  healthcare: 'Healthcare',
  interior_design: 'Interior Design',
  architecture: 'Architecture',
  manufacturing: 'Manufacturing',
  retail: 'Retail',
  education: 'Education',
  hospitality: 'Hospitality',
  real_estate: 'Real Estate',
  technology: 'Technology',
  professional_services: 'Professional Services',
  construction: 'Construction',
  food_beverage: 'Food & Beverage',
  logistics: 'Logistics',
  automotive: 'Automotive',
  finance: 'Finance',
  beauty_wellness: 'Beauty & Wellness',
  other: 'Other',
} as const;

export type IndustryKey = keyof typeof INDUSTRIES;

export const INDUSTRY_KEYS = Object.keys(INDUSTRIES) as IndustryKey[];
