import { discoverPages } from '@/features/capture/discover-pages';
import { extractPage } from '@/features/capture/extract-page';
import { fetchPages } from '@/features/capture/fetch-pages';
import { SCAN_GLOBAL, type RawPage, type RawScan, type ScanFunction } from '@/features/capture/protocol';
import type { ScanMode } from '@/features/capture/types';
import { normalizeWebsite } from '@/lib/urls';

/**
 * Injected on demand into the active tab's isolated world via chrome.scripting.executeScript({ files }).
 * Never declared as a content script. Defines one scan function; the popup calls it and gets back
 * bounded, serializable candidates. No storage access, no messaging, no cross-origin requests.
 */
export default defineUnlistedScript(() => {
  const scan: ScanFunction = async (mode: ScanMode, urls: string[]): Promise<RawScan> => {
    const here = location.href;
    const siteKey = normalizeWebsite(location.origin)?.siteKey ?? location.hostname;

    if (mode === 'page') {
      const page: RawPage = { url: here, ...extractPage(document, here, siteKey) };
      return { url: here, pages: [page], suggestedPages: discoverPages(document, here), warnings: [] };
    }

    const { pages, warnings } = await fetchPages(urls, location.origin);
    return {
      url: here,
      pages: pages.map(({ url, doc }) => ({ url, ...extractPage(doc, url, siteKey) })),
      suggestedPages: [],
      warnings,
    };
  };

  Object.defineProperty(globalThis, SCAN_GLOBAL, { value: scan, configurable: true, writable: true });
});
