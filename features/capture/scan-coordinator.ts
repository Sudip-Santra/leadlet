import { normalizeWebsite } from '@/lib/urls';
import { parseRawScan, SCAN_GLOBAL, type RawPage, type ScanFunction } from './protocol';
import { rankCandidates } from './rank';
import type { ScanMode, ScanResult } from './types';

/**
 * Runs in the popup (PROJECT.md §5): injects the extractor into the active tab and ranks what comes back.
 * If the popup closes mid-scan the work is simply dropped.
 */

export class ScanError extends Error {}

async function inject(tabId: number, mode: ScanMode, urls: string[], origin: string) {
  await browser.scripting.executeScript({ target: { tabId }, files: ['/extractor.js'] });
  const [frame] = await browser.scripting.executeScript({
    target: { tabId },
    // Serialized into the page; may only use its arguments and the global the extractor defined.
    func: (name: string, m: ScanMode, u: string[]) => (globalThis as unknown as Record<string, ScanFunction>)[name]?.(m, u),
    args: [SCAN_GLOBAL, mode, urls],
  });
  const raw = parseRawScan(frame?.result, origin);
  if (!raw) throw new ScanError('The page returned an unexpected result.');
  return raw;
}

/** Accumulates pages across the quick scan and the optional deeper scan. */
export class ScanSession {
  private pages: RawPage[] = [];
  private warnings: string[] = [];
  private suggested: string[] = [];
  readonly siteKey: string;

  constructor(
    private readonly tabId: number,
    private readonly origin: string,
  ) {
    this.siteKey = normalizeWebsite(origin)?.siteKey ?? new URL(origin).hostname;
  }

  get suggestedPages(): readonly string[] {
    return this.suggested;
  }

  async scanPage(): Promise<ScanResult> {
    const raw = await inject(this.tabId, 'page', [], this.origin);
    this.pages = raw.pages;
    this.suggested = raw.suggestedPages;
    this.warnings = [];
    return this.result();
  }

  async scanDeeper(): Promise<ScanResult> {
    const scanned = new Set(this.pages.map((p) => p.url));
    const urls = this.suggested.filter((u) => !scanned.has(u));
    if (!urls.length) return this.result();
    const raw = await inject(this.tabId, 'deep', urls, this.origin);
    this.pages = [...this.pages, ...raw.pages.filter((p) => !scanned.has(p.url))];
    this.warnings = raw.warnings;
    this.suggested = [];
    return this.result();
  }

  private result(): ScanResult {
    return {
      ...rankCandidates(this.pages, this.siteKey),
      pages: this.pages.map((p) => p.url),
      suggestedPages: this.suggested,
      warnings: this.warnings,
    };
  }
}
