import type { RawScan } from './protocol';
import type { ScanMode } from './types';

/**
 * The bare injection step, kept free of validation and ranking code so the popup can start it from
 * its first, small chunk. The result is untrusted until parseRawScan (protocol.ts) has checked it.
 */

export const SCAN_GLOBAL = '__leadletScan';

export type ScanFunction = (mode: ScanMode, urls: string[]) => Promise<RawScan>;

/** Injects /extractor.js into the tab, runs its scan function, and returns the raw, unchecked result. */
export async function injectScan(tabId: number, mode: ScanMode, urls: string[]): Promise<unknown> {
  await browser.scripting.executeScript({ target: { tabId }, files: ['/extractor.js'] });
  const [frame] = await browser.scripting.executeScript({
    target: { tabId },
    // Serialized into the page; may only use its arguments and the global the extractor defined.
    func: (name: string, m: ScanMode, u: string[]) => (globalThis as unknown as Record<string, ScanFunction>)[name]?.(m, u),
    args: [SCAN_GLOBAL, mode, urls],
  });
  return frame?.result;
}
