import { SCAN_LIMITS } from './types';

/**
 * Deeper-scan fetcher; runs inside the injected extractor (isolated world of the active tab), so requests
 * are same-origin and need no host permission. Limits from CLAUDE.md: <=3 pages, 2 at once, 8 s per page,
 * 20 s overall, 1 MB per page, credentials omitted, text/html only, final URL must stay same-origin.
 * Pages are parsed as inert documents and never inserted anywhere; scripts never run.
 */

export interface FetchedPage {
  url: string;
  doc: Document;
}

export interface FetchOutcome {
  pages: FetchedPage[];
  warnings: string[];
}

class PageError extends Error {}

async function readCapped(res: Response, maxBytes: number, signal: AbortSignal): Promise<string> {
  const charset = res.headers.get('content-type')?.match(/charset=([\w-]+)/i)?.[1];
  let decoder: TextDecoder;
  try {
    decoder = new TextDecoder(charset ?? 'utf-8');
  } catch {
    decoder = new TextDecoder('utf-8');
  }
  if (!res.body) return decoder.decode(new Uint8Array(await res.arrayBuffer()).slice(0, maxBytes));

  const reader = res.body.getReader();
  const chunks: string[] = [];
  let received = 0;
  try {
    while (received < maxBytes) {
      if (signal.aborted) throw new PageError('timed out');
      const { done, value } = await reader.read();
      if (done) break;
      const room = maxBytes - received;
      const part = value.byteLength > room ? value.subarray(0, room) : value;
      received += part.byteLength;
      chunks.push(decoder.decode(part, { stream: true }));
    }
  } finally {
    void reader.cancel().catch(() => undefined);
  }
  chunks.push(decoder.decode());
  return chunks.join('');
}

export async function fetchPage(url: string, origin: string, overall: AbortSignal): Promise<FetchedPage> {
  const target = new URL(url);
  if (target.origin !== origin) throw new PageError('not same-origin');

  const signal = AbortSignal.any([overall, AbortSignal.timeout(SCAN_LIMITS.pageTimeoutMs)]);
  let res: Response;
  try {
    res = await fetch(target.href, {
      credentials: 'omit',
      redirect: 'follow',
      signal,
      headers: { Accept: 'text/html' },
    });
  } catch {
    throw new PageError(signal.aborted ? 'timed out' : 'could not be loaded');
  }
  if (new URL(res.url).origin !== origin) throw new PageError('redirected to another site');
  if (!res.ok) throw new PageError(`returned ${res.status}`);
  const type = res.headers.get('content-type') ?? '';
  if (!/^text\/html\b/i.test(type)) throw new PageError('is not an HTML page');

  const html = await readCapped(res, SCAN_LIMITS.maxBytes, signal);
  // Inert parse: no scripts run, nothing renders, nothing is inserted into any UI.
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return { url: res.url, doc };
}

/** Fetches pages with bounded concurrency; failures become warnings and partial results are kept. */
export async function fetchPages(urls: readonly string[], origin: string): Promise<FetchOutcome> {
  const queue = urls.slice(0, SCAN_LIMITS.maxPages);
  const overall = AbortSignal.timeout(SCAN_LIMITS.totalTimeoutMs);
  const fetched: { index: number; page: FetchedPage }[] = [];
  const warnings: string[] = [];

  const worker = async () => {
    for (let url = queue.shift(); url !== undefined; url = queue.shift()) {
      if (overall.aborted) {
        warnings.push(`${new URL(url).pathname} skipped: scan time limit reached`);
        continue;
      }
      try {
        fetched.push({ index: urls.indexOf(url), page: await fetchPage(url, origin, overall) });
      } catch (err) {
        const reason = err instanceof PageError ? err.message : 'could not be read';
        warnings.push(`${new URL(url).pathname} ${reason}`);
      }
    }
  };
  await Promise.all(Array.from({ length: SCAN_LIMITS.concurrency }, worker));
  // Keep the discovery order regardless of which fetch finished first (or where it redirected).
  const pages = fetched.sort((a, b) => a.index - b.index).map((f) => f.page);
  return { pages, warnings };
}
