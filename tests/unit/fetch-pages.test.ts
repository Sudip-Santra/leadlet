// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchPages } from '@/features/capture/fetch-pages';
import { SCAN_LIMITS } from '@/features/capture/types';

const ORIGIN = 'https://acme.example';

function htmlResponse(body: string | Uint8Array<ArrayBuffer>, url: string, init: { type?: string; status?: number } = {}) {
  const res = new Response(body, { status: init.status ?? 200, headers: { 'content-type': init.type ?? 'text/html; charset=utf-8' } });
  Object.defineProperty(res, 'url', { value: url });
  return res;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('fetchPages', () => {
  it('omits credentials, parses HTML and keeps discovery order', async () => {
    const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
      expect(init.credentials).toBe('omit');
      return htmlResponse(`<title>${new URL(url).pathname}</title>`, url);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { pages, warnings } = await fetchPages([`${ORIGIN}/contact`, `${ORIGIN}/about`], ORIGIN);
    expect(warnings).toEqual([]);
    expect(pages.map((p) => p.doc.title)).toEqual(['/contact', '/about']);
  });

  it('fetches at most 3 pages, 2 at a time', async () => {
    let active = 0;
    let peak = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        active += 1;
        peak = Math.max(peak, active);
        await new Promise((r) => setTimeout(r, 10));
        active -= 1;
        return htmlResponse('<p>ok</p>', url);
      }),
    );
    const urls = ['/a', '/b', '/c', '/d', '/e'].map((p) => `${ORIGIN}${p}`);
    const { pages } = await fetchPages(urls, ORIGIN);
    expect(pages).toHaveLength(SCAN_LIMITS.maxPages);
    expect(peak).toBe(SCAN_LIMITS.concurrency);
  });

  it('rejects cross-origin targets and redirects, non-HTML and HTTP errors, keeping partial results', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/redirect')) return htmlResponse('<p>x</p>', 'https://evil.example/landing');
        if (url.endsWith('/pdf')) return htmlResponse('%PDF', url, { type: 'application/pdf' });
        if (url.endsWith('/gone')) return htmlResponse('', url, { status: 404 });
        return htmlResponse('<p>fine</p>', url);
      }),
    );
    const { pages, warnings } = await fetchPages([`${ORIGIN}/redirect`, `${ORIGIN}/pdf`, `${ORIGIN}/gone`], ORIGIN);
    expect(pages).toEqual([]);
    expect(warnings).toEqual(['/redirect redirected to another site', '/pdf is not an HTML page', '/gone returned 404']);

    const other = await fetchPages(['https://evil.example/contact', `${ORIGIN}/ok`], ORIGIN);
    expect(other.pages.map((p) => p.url)).toEqual([`${ORIGIN}/ok`]);
    expect(other.warnings).toEqual(['/contact not same-origin']);
  });

  it('caps each page at 1 MB while streaming', async () => {
    const big = new Uint8Array(SCAN_LIMITS.maxBytes * 2).fill(0x61); // "aaaa…"
    vi.stubGlobal('fetch', vi.fn(async (url: string) => htmlResponse(big, url)));
    const { pages } = await fetchPages([`${ORIGIN}/big`], ORIGIN);
    expect(pages[0]?.doc.body.textContent?.length).toBe(SCAN_LIMITS.maxBytes);
  });

  it('times out slow pages and reports them as warnings', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url: string, init: RequestInit) =>
          new Promise<Response>((_, reject) => init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))),
      ),
    );
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockImplementation(() => AbortSignal.abort());
    const { pages, warnings } = await fetchPages([`${ORIGIN}/slow`], ORIGIN);
    timeout.mockRestore();
    expect(pages).toEqual([]);
    expect(warnings).toHaveLength(1);
  });
});
