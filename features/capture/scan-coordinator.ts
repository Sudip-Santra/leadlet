import { normalizeWebsite } from '@/lib/urls';
import { injectScan } from './inject';
import { parseRawScan, type RawPage } from './protocol';
import { rankCandidates } from './rank';
import type { ScanMode, ScanResult } from './types';

/**
 * Runs in the popup (PROJECT.md §5): injects the extractor into the active tab and ranks what comes back.
 * If the popup closes mid-scan the work is simply dropped.
 */

export class ScanError extends Error {}

function check(result: unknown, origin: string) {
  const raw = parseRawScan(result, origin);
  if (!raw) throw new ScanError('The page returned an unexpected result.');
  return raw;
}

async function inject(tabId: number, mode: ScanMode, urls: string[], origin: string) {
  return check(await injectScan(tabId, mode, urls), origin);
}

/** Accumulates pages across the quick scan and the optional deeper scan. */
export class ScanSession {
  private pages: RawPage[] = [];
  private warnings: string[] = [];
  private suggested: string[] = [];
  readonly siteKey: string;

  /** `started`: a quick page scan already injected (see popup/early.ts); it becomes firstScan(). */
  constructor(
    private readonly tabId: number,
    private readonly origin: string,
    private readonly started?: Promise<unknown>,
  ) {
    this.siteKey = normalizeWebsite(origin)?.siteKey ?? new URL(origin).hostname;
  }

  get suggestedPages(): readonly string[] {
    return this.suggested;
  }

  private first?: Promise<ScanResult>;

  /**
   * The quick scan started as soon as the popup knows its tab, in parallel with the saved-lead
   * lookup. Every caller shares that one scan; use scanPage() for a fresh one.
   */
  firstScan(): Promise<ScanResult> {
    if (!this.first) {
      const { started } = this;
      this.first = started ? started.then((result) => this.applyPage(check(result, this.origin))) : this.scanPage();
      // Nobody may wait on it (e.g. the site is already saved); don't report that as unhandled.
      this.first.catch(() => undefined);
    }
    return this.first;
  }

  async scanPage(): Promise<ScanResult> {
    return this.applyPage(await inject(this.tabId, 'page', [], this.origin));
  }

  private applyPage(raw: { pages: RawPage[]; suggestedPages: string[] }): ScanResult {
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
