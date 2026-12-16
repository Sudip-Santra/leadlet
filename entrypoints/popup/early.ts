import { injectMapsScan, injectScan } from '@/features/capture/inject';
import { isGoogleMapsPage } from '@/lib/urls';

/**
 * Runs as soon as the popup's first chunk loads, while the rest of the popup is still loading:
 * finds the active tab and, on a supported page, starts the quick scan (on Google Maps, the Maps
 * reader instead of the website scan, PROJECT.md §9.9). Opening the popup from the
 * toolbar is the user action that starts the scan (PROJECT.md §3.1).
 */

export type EarlyTab =
  | { kind: 'unsupported' }
  | { kind: 'supported'; tabId: number; host: string; origin: string; started: Promise<unknown> }
  | { kind: 'maps'; tabId: number; started: Promise<unknown> };

async function detect(): Promise<EarlyTab> {
  try {
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    const url = new URL(tab?.url ?? '');
    const webPage = url.protocol === 'https:' || url.protocol === 'http:';
    const store = url.hostname === 'chromewebstore.google.com' || url.hostname === 'chrome.google.com';
    if (!webPage || store || tab?.id === undefined) return { kind: 'unsupported' };
    if (isGoogleMapsPage(url)) {
      const started = injectMapsScan(tab.id);
      started.catch(() => undefined);
      return { kind: 'maps', tabId: tab.id, started };
    }
    const started = injectScan(tab.id, 'page', []);
    // It is awaited later by the scan session; don't report a failure as unhandled meanwhile.
    started.catch(() => undefined);
    return { kind: 'supported', tabId: tab.id, host: url.hostname, origin: url.origin, started };
  } catch {
    return { kind: 'unsupported' };
  }
}

export const earlyTab: Promise<EarlyTab> = detect();
