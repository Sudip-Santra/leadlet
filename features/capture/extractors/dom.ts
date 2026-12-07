/** DOM helpers shared by the extractors. Work on live and DOMParser documents (no layout APIs). */

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'SVG', 'IFRAME', 'OBJECT', 'CANVAS', 'SELECT', 'OPTION']);
const MAX_TEXT = 300_000;

/** Readable text of an element, skipping scripts/styles; block-ish boundaries become newlines. */
export function textOf(root: Element | null | undefined): string {
  if (!root) return '';
  const doc = root.ownerDocument;
  const walker = doc.createTreeWalker(root, 0x1 | 0x4 /* SHOW_ELEMENT | SHOW_TEXT */);
  const parts: string[] = [];
  let size = 0;
  let node: Node | null = walker.currentNode;
  while (node && size < MAX_TEXT) {
    if (node.nodeType === 1) {
      const el = node as Element;
      if (SKIP_TAGS.has(el.tagName.toUpperCase()) || el.hasAttribute('hidden') || el.getAttribute('aria-hidden') === 'true') {
        node = skipChildren(walker);
        continue;
      }
      if (el.tagName === 'BR' || el.tagName === 'P' || el.tagName === 'DIV' || el.tagName === 'LI' || el.tagName === 'TD') parts.push('\n');
    } else if (node.nodeValue) {
      parts.push(node.nodeValue);
      size += node.nodeValue.length;
    }
    node = walker.nextNode();
  }
  return parts
    .join(' ')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .slice(0, MAX_TEXT);
}

function skipChildren(walker: TreeWalker): Node | null {
  let n: Node | null = walker.currentNode;
  while (n) {
    const sibling = walker.nextSibling();
    if (sibling) return sibling;
    n = walker.parentNode();
  }
  return null;
}

const CONTACT_SELECTOR = [
  'footer',
  'header',
  'nav',
  'address',
  '[role="contentinfo"]',
  '[role="banner"]',
  '[id*="contact" i]',
  '[class*="contact" i]',
  '[id*="footer" i]',
  '[class*="footer" i]',
].join(',');

/** Header, footer, nav and contact blocks: the "medium confidence" regions (CLAUDE.md, Extraction rules). */
export function contactRegions(doc: Document): Element[] {
  const all = [...doc.querySelectorAll(CONTACT_SELECTOR)].filter((el) => el !== doc.body && el !== doc.documentElement);
  // Keep outermost matches only, so text isn't read twice.
  return all.filter((el) => !all.some((other) => other !== el && other.contains(el)));
}

export function isInContactRegion(el: Element): boolean {
  return el.closest(CONTACT_SELECTOR) !== null;
}

export function metaContent(doc: Document, selector: string): string | undefined {
  const v = doc.querySelector(selector)?.getAttribute('content')?.trim();
  return v || undefined;
}

/** Region (ISO alpha-2) from <html lang="en-IN"> or og:locale "en_IN"; undefined if none. */
export function localeCountry(doc: Document): string | undefined {
  const candidates = [doc.documentElement.getAttribute('lang'), metaContent(doc, 'meta[property="og:locale"]')];
  for (const c of candidates) {
    const m = c?.trim().match(/^[a-z]{2,3}[-_]([a-z]{2})$/i);
    if (m?.[1]) return m[1].toUpperCase();
  }
  return undefined;
}

export function clip(value: string, max: number): string {
  return value.length > max ? value.slice(0, max) : value;
}
