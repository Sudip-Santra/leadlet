import { describe, expect, it } from 'vitest';
import { LeadStatus } from '@/constants/statuses';
import { mergePicked, proposalSize, proposeUpdates } from '@/features/capture/compare';
import type { Candidate, Confidence, ScanResult } from '@/features/capture/types';
import type { Lead } from '@/features/leads/types';

const c = (value: string, confidence: Confidence = 'high'): Candidate => ({ value, confidence, source: 'link', page: 'https://a.example/' });
const scan = (patch: Partial<ScanResult>): ScanResult => ({
  names: [],
  phones: [],
  emails: [],
  socials: [],
  pages: [],
  suggestedPages: [],
  warnings: [],
  ...patch,
});

const lead: Lead = {
  id: 7,
  name: 'Acme',
  nameLower: 'acme',
  website: 'https://a.example',
  siteKey: 'a.example',
  phones: ['022 4000 1000'],
  emails: ['hi@a.example'],
  socials: { instagram: ['https://www.instagram.com/one', 'https://www.instagram.com/two', 'https://www.instagram.com/three'] },
  status: LeadStatus.INTERESTED,
  createdAt: 1,
  updatedAt: 2,
};

describe('proposeUpdates', () => {
  it('offers only new, confident values and skips full social platforms', () => {
    const p = proposeUpdates(
      lead,
      scan({
        names: [c('ACME')],
        phones: [c('+912240001000'), c('+919820012345'), c('+919820099999', 'low')],
        emails: [c('HI@a.example', 'medium'), c('sales@a.example')],
        socials: [
          { ...c('https://www.instagram.com/four'), platform: 'instagram' },
          { ...c('https://www.linkedin.com/company/acme', 'medium'), platform: 'linkedin' },
        ],
        industry: { key: 'retail', confidence: 'medium' },
      }),
    );
    expect(p).toEqual({
      phones: ['+919820012345'],
      emails: ['sales@a.example'],
      socials: ['https://www.linkedin.com/company/acme'],
      industry: 'retail',
    });
    expect(proposalSize(p)).toBe(4);
  });

  it('proposes a different high-confidence name but never an industry over an existing one', () => {
    const p = proposeUpdates({ ...lead, industry: 'healthcare' }, scan({ names: [c('Acme Studio Pvt. Ltd.')], industry: { key: 'retail', confidence: 'high' } }));
    expect(p.name).toBe('Acme Studio Pvt. Ltd.');
    expect(p.industry).toBeUndefined();
  });

  it('proposes nothing when the scan adds nothing', () => {
    expect(proposalSize(proposeUpdates(lead, scan({ phones: [c('022 4000 1000')] })))).toBe(0);
  });
});

describe('mergePicked', () => {
  it('appends picked values and keeps status, name and existing values', () => {
    const input = mergePicked(lead, { phones: ['+919820012345'], emails: [], socials: ['https://www.linkedin.com/company/acme'] });
    expect(input).toEqual({
      name: 'Acme',
      website: 'https://a.example',
      phones: ['022 4000 1000', '+919820012345'],
      emails: ['hi@a.example'],
      socials: [
        'https://www.instagram.com/one',
        'https://www.instagram.com/two',
        'https://www.instagram.com/three',
        'https://www.linkedin.com/company/acme',
      ],
      industry: '',
      status: LeadStatus.INTERESTED,
    });
  });
});
