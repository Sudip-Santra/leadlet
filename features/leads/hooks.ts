import { useLiveQuery } from 'dexie-react-hooks';
import { DuplicateLeadError, isFiltered, LeadNotFoundError, leadRepository, LeadValidationError, StorageError } from './repository';
import type { Lead, LeadPage, LeadQuery } from './types';

/**
 * Reactive page of leads; re-runs when the table changes (in this or any other extension page).
 * Unfiltered, the rows come straight from the index and the total is the separate whole-store count,
 * so rows render without waiting for a count (a linear scan in Chromium). Filtered, one pass gives
 * both. Either value may be undefined while loading.
 */
export function useLeadPage(query: LeadQuery): Partial<LeadPage> {
  const { status, industry, search, sort, offset, limit } = query;
  const filtered = isFiltered(query);
  const page = useLiveQuery(
    async (): Promise<Partial<LeadPage>> => {
      const q = { status, industry, search, sort, offset, limit };
      return filtered ? leadRepository.list(q) : { rows: await leadRepository.listRows(q) };
    },
    [filtered, status, industry, search, sort, offset, limit],
  );
  const count = useLeadCount();
  return { rows: page?.rows, total: filtered ? page?.total : count };
}

export function useLeadCount(): number | undefined {
  return useLiveQuery(() => leadRepository.count(), []);
}

/** One lead, kept current as it changes; `null` once deleted, `undefined` while loading. */
export function useLead(id: number | undefined): Lead | null | undefined {
  return useLiveQuery(async () => (id === undefined ? null : ((await leadRepository.getById(id)) ?? null)), [id]);
}

/** The saved lead for a website, `null` when none, `undefined` while loading. */
export function useLeadForWebsite(website: string | undefined): Lead | null | undefined {
  return useLiveQuery(async () => (website ? ((await leadRepository.findByWebsite(website)) ?? null) : null), [website]);
}

/**
 * Saved leads for a list of places (Google Maps mode), in the same order; `undefined` while loading.
 * Follows the database live, so a place saved here or elsewhere shows as saved at once.
 */
export function useSavedLeadsFor(places: readonly { website?: string; mapsUrl?: string }[]): (Lead | undefined)[] | undefined {
  return useLiveQuery(() => leadRepository.findByIdentities(places), [places]);
}

/** A short, user-facing explanation for a repository error. */
export function describeError(err: unknown): string {
  if (err instanceof DuplicateLeadError) return `Already saved as “${err.existing.name}”.`;
  if (err instanceof LeadValidationError) return 'Check the highlighted fields.';
  if (err instanceof LeadNotFoundError || err instanceof StorageError) return err.message;
  return 'Something went wrong while saving. Please try again.';
}
