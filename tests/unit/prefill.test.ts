import { describe, expect, it } from 'vitest';
import { emptyDraft } from '@/components/leads/lead-form';
import { prefillDraft } from '@/features/capture/prefill';
import type { Candidate, Confidence, ScanResult } from '@/features/capture/types';

const c = (value: string, confidence: Confidence = 'high'): Candidate => ({ value, confidence, source: 'link', page: 'https://a.example/' });

const scan = (patch: Partial<ScanResult>): ScanResult => ({
  names: [],
  phones: [],
  emails: [],
  socials: [],
  pages: ['https://a.example/'],
  suggestedPages: [],
  warnings: [],
  ...patch,
});

describe('prefillDraft', () => {
  it('fills empty fields with the top candidates, up to 3 per list, skipping low confidence when better exists', () => {
    const draft = prefillDraft(
      emptyDraft('https://a.example'),
      scan({
        names: [c('Acme'), c('Acme Ltd', 'medium')],
        phones: [c('+912240001000'), c('+919820012345', 'medium'), c('+919820055555', 'medium'), c('+919820066666', 'medium'), c('+919820077777', 'low')],
        emails: [c('x@a.example', 'low')],
        socials: [
          { ...c('https://www.instagram.com/acme'), platform: 'instagram' },
          { ...c('https://www.facebook.com/acme', 'low'), platform: 'facebook' },
        ],
        industry: { key: 'retail', confidence: 'medium' },
      }),
    );
    expect(draft).toMatchObject({
      name: 'Acme',
      website: 'https://a.example',
      phones: ['+912240001000', '+919820012345', '+919820055555'],
      emails: ['x@a.example'], // only low found: the best one is still offered
      socials: ['https://www.instagram.com/acme'],
      industry: 'retail',
    });
  });

  it('never overwrites what the user typed or chose, and does not duplicate formats of one number', () => {
    const typed = { ...emptyDraft('https://a.example'), name: 'My Name', phones: ['022 4000 1000', ''], industry: 'healthcare' as const };
    const draft = prefillDraft(typed, scan({ names: [c('Acme')], phones: [c('+912240001000'), c('+919820012345')], industry: { key: 'retail', confidence: 'high' } }));
    expect(draft.name).toBe('My Name');
    expect(draft.industry).toBe('healthcare');
    expect(draft.phones).toEqual(['022 4000 1000', '+919820012345']);
  });

  it('is stable when the same scan is applied twice (rescan)', () => {
    const result = scan({ names: [c('Acme')], emails: [c('hi@a.example'), c('sales@a.example')] });
    const once = prefillDraft(emptyDraft('https://a.example'), result);
    expect(prefillDraft(once, result)).toEqual(once);
  });
});
