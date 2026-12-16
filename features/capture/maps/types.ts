/**
 * Google Maps mode (PROJECT.md §9.9): what the injected Maps reader hands back to the popup.
 * Plain and serializable: it crosses the executeScript boundary and is re-validated in the popup.
 */

/** The place open in Maps' side panel, as Maps shows it, before the popup has checked anything. */
export interface RawPlace {
  /**
   * Canonical place link, "https://maps.google.com/?cid=…". Missing for the first seconds after a
   * search that opens one business directly: Maps puts the place ID in the URL only afterwards.
   */
  mapsUrl?: string;
  name: string;
  /** The Maps category, e.g. "Interior designer". Only used to guess the industry. */
  category?: string;
  /** As Maps writes it, e.g. "098908 20108". */
  phone?: string;
  /** Normalized origin of the business's own website (never an ad or Google redirect). */
  website?: string;
  /** Email addresses the listing shows (rare on Maps). */
  emails: string[];
  /** Other links on the listing (e.g. wa.me, instagram.com); the popup keeps only social profiles. */
  links: string[];
}

export interface RawMapsScan {
  /** The tab's URL when the scan ran. */
  url: string;
  /** Absent when no place is open (a search list, the map alone): the popup shows how to pick one. */
  place?: RawPlace;
}

export const MAPS_LIMITS = {
  maxValueLength: 500,
  maxLinks: 20,
} as const;

export const MAPS_SCAN_GLOBAL = '__leadletMapsScan';

export type MapsScanFunction = () => RawMapsScan;
