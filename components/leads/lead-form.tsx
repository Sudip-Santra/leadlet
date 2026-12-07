import { useId } from 'react';
import { MultiValueInput } from '@/components/capture/multi-value-input';
import { Combobox } from '@/components/ui/combobox';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import type { IndustryKey } from '@/constants/industries';
import { LeadStatus } from '@/constants/statuses';
import type { Lead, LeadInput } from '@/features/leads/types';
import type { LeadField } from '@/features/leads/validation';
import { detectSocialPlatform, SOCIAL_LABELS, SOCIAL_PLATFORMS } from '@/lib/socials';
import { INDUSTRY_OPTIONS, STATUS_OPTIONS, type StatusValue } from './options';

/** Editable form state. Converted to a Lead (and validated) by the repository on save. */
export interface LeadDraft {
  name: string;
  website: string;
  phones: string[];
  emails: string[];
  /** Social profile URLs; grouped by platform (lib/socials.ts) when saved. */
  socials: string[];
  industry: IndustryKey | '';
  status: StatusValue;
}

export function emptyDraft(website = ''): LeadDraft {
  return { name: '', website, phones: [], emails: [], socials: [], industry: '', status: `${LeadStatus.NEW}` };
}

/** Form state -> repository input. The repository trims, normalizes and validates. */
export function draftToInput(d: LeadDraft): LeadInput {
  return {
    name: d.name,
    website: d.website,
    phones: d.phones,
    emails: d.emails,
    socials: d.socials,
    industry: d.industry,
    status: Number(d.status) as LeadStatus,
  };
}

/** Stored lead -> form state, for editing. */
export function leadToDraft(lead: Lead): LeadDraft {
  return {
    name: lead.name,
    website: lead.website,
    phones: lead.phones ?? [],
    emails: lead.emails ?? [],
    socials: SOCIAL_PLATFORMS.flatMap((p) => lead.socials?.[p] ?? []),
    industry: lead.industry ?? '',
    status: `${lead.status}`,
  };
}

export type DraftIssues = Partial<Record<LeadField, string>>;

const isUnsupportedSocial = (v: string) => detectSocialPlatform(v) === null;

/** Name and website are the only required fields (PROJECT.md §11.1); typed social links must be recognised. */
export function canSaveDraft(d: LeadDraft): boolean {
  const socialsOk = d.socials.every((v) => !v.trim() || !isUnsupportedSocial(v));
  return d.name.trim().length > 0 && d.website.trim().length > 0 && socialsOk;
}

/** Lead fields shared by the capture popup and the dashboard's add/edit sheet. */
export function LeadFormFields({
  draft,
  onChange,
  emptyPlaceholder = '',
  issues = {},
}: {
  draft: LeadDraft;
  onChange: (next: LeadDraft) => void;
  /** Per-field messages from the repository's validation. */
  issues?: DraftIssues;
  /** Shown in empty fields, e.g. "Not found" after a scan. */
  emptyPlaceholder?: string;
}) {
  const id = useId();
  const set = <K extends keyof LeadDraft>(key: K, value: LeadDraft[K]) => onChange({ ...draft, [key]: value });

  return (
    <div className="flex flex-col gap-3">
      <Field label="Business name" htmlFor={`${id}-name`} error={issues.name}>
        <Input
          id={`${id}-name`}
          value={draft.name}
          placeholder={emptyPlaceholder || 'Acme Interiors'}
          onChange={(e) => set('name', e.target.value)}
        />
      </Field>
      <Field label="Website" htmlFor={`${id}-website`} error={issues.website}>
        <Input
          id={`${id}-website`}
          type="url"
          value={draft.website}
          placeholder="https://example.com"
          onChange={(e) => set('website', e.target.value)}
        />
      </Field>
      <MultiValueInput
        label="Phone"
        error={issues.phones}
        type="tel"
        values={draft.phones}
        onChange={(v) => set('phones', v)}
        placeholder={emptyPlaceholder || '+91 98765 43210'}
        addLabel="Add"
      />
      <MultiValueInput
        label="Email"
        error={issues.emails}
        type="email"
        values={draft.emails}
        onChange={(v) => set('emails', v)}
        placeholder={emptyPlaceholder || 'hello@example.com'}
        addLabel="Add"
      />
      <MultiValueInput
        label="Social links"
        error={issues.socials}
        type="url"
        values={draft.socials}
        onChange={(v) => set('socials', v)}
        placeholder={emptyPlaceholder || 'https://instagram.com/yourbusiness'}
        addLabel="Add"
        isInvalid={isUnsupportedSocial}
        adornment={(v) => {
          const platform = detectSocialPlatform(v);
          return platform ? (
            <Badge variant="accent">{SOCIAL_LABELS[platform]}</Badge>
          ) : (
            <Badge variant="outline">Unsupported</Badge>
          );
        }}
      />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Industry" htmlFor={`${id}-industry`} error={issues.industry}>
          <Combobox
            id={`${id}-industry`}
            value={draft.industry}
            onValueChange={(v) => set('industry', v)}
            options={INDUSTRY_OPTIONS}
            placeholder="Not set"
            searchPlaceholder="Search industries…"
          />
        </Field>
        <Field label="Status" htmlFor={`${id}-status`} error={issues.status}>
          <Select id={`${id}-status`} value={draft.status} onValueChange={(v) => set('status', v)} options={STATUS_OPTIONS} />
        </Field>
      </div>
    </div>
  );
}
