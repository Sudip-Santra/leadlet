import { extractMapsPlace } from '@/features/capture/maps/extract-maps';
import { MAPS_SCAN_GLOBAL, type MapsScanFunction } from '@/features/capture/maps/types';

/**
 * Google Maps mode (PROJECT.md §9.9). Injected on demand into a Google Maps tab's isolated world via
 * chrome.scripting.executeScript({ files }); never declared as a content script. Reads the place
 * open in Maps' side panel and returns it. No network requests, no storage, no messaging.
 */
export default defineUnlistedScript(() => {
  const scan: MapsScanFunction = () => extractMapsPlace(document, location.href);
  Object.defineProperty(globalThis, MAPS_SCAN_GLOBAL, { value: scan, configurable: true, writable: true });
});
