import { useLiveQuery } from 'dexie-react-hooks';
import { DuplicateLeadError, LeadNotFoundError, leadRepository, LeadValidationError, StorageError } from './repository';
import type { Lead, LeadPage, LeadQuery } from './types';

/** Reactive page of leads; re-runs when the table changes (in this or any other extension page). */
export function useLeadPage(query: LeadQuery): LeadPage | undefined {
  const { status, industry, search, sort, offset, limit } = query;
  return useLiveQuery(
    () => leadRepository.list({ status, industry, search, sort, offset, limit }),
    [status, industry, search, sort, offset, limit],
  );
}

export function useLeadCount(): number | undefined {
  return useLiveQuery(() => leadRepository.count(), []);
}

/** The saved lead for a website, `null` when none, `undefined` while loading. */
export function useLeadForWebsite(website: string | undefined): Lead | null | undefined {
  return useLiveQuery(async () => (website ? ((await leadRepository.findByWebsite(website)) ?? null) : null), [website]);
}

/** A short, user-facing explanation for a repository error. */
export function describeError(err: unknown): string {
  if (err instanceof DuplicateLeadError) return `Already saved as “${err.existing.name}”.`;
  if (err instanceof LeadValidationError) return 'Check the highlighted fields.';
  if (err instanceof LeadNotFoundError || err instanceof StorageError) return err.message;
  return 'Something went wrong while saving. Please try again.';
}
