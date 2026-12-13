// Inserting alert body HTML, exactly as the alerts project does (component/src/body.ts).
// Bodies are already sanitized by the alerts sync Lambda (a bluemonday allowlist). Where the
// browser has the native Sanitizer API, setHTML() re-applies the same allowlist as defense in
// depth, so a server regression cannot inject script into the many sites using these
// components. Elsewhere the same allowlist is applied by a short walk over an inert parsed
// copy (DOMParser loads and runs nothing), so a body passed through by an embedded view's host
// (an MCP App, whose CSP allows inline handlers) cannot add a handler or load anything either.

/**
 * Mirrors the alerts project's `lambda/internal/sanitize` (bluemonday policy) and its
 * `component/src/body.ts`: keep the three in sync.
 */
export const BODY_SANITIZER = {
  elements: [
    'p',
    'br',
    'strong',
    'em',
    'b',
    'i',
    'u',
    'a',
    'ul',
    'ol',
    'li',
    'span',
    'div',
    'h2',
    'h3',
    'h4',
    'h5',
    'h6',
  ],
  attributes: ['href', 'class', 'rel'],
};

type SetHTML = (html: string, options: { sanitizer: typeof BODY_SANITIZER }) => void;

const inserted = new WeakMap<Element, string>();

/** Lit ref callback target: put `html` into `el` once per distinct value. */
export function setBody(el: Element | undefined, html: string): void {
  if (!el || inserted.get(el) === html) return;
  inserted.set(el, html);
  const setHTML = (el as Element & { setHTML?: SetHTML }).setHTML;
  if (typeof setHTML === 'function') {
    setHTML.call(el, html, { sanitizer: BODY_SANITIZER });
  } else {
    el.replaceChildren(allowed(html, el.ownerDocument));
  }
}

const ELEMENTS = new Set(BODY_SANITIZER.elements);
/** Dropped with their content (as setHTML() does); any other element is unwrapped. */
const DROPPED = new Set(['script', 'style', 'template', 'iframe', 'object', 'embed', 'noscript']);
const SAFE_PROTOCOLS = new Set(['http:', 'https:', 'mailto:', 'tel:']);
const safeHref = (href: string, base: string): boolean => {
  try {
    return SAFE_PROTOCOLS.has(new URL(href, base).protocol);
  } catch {
    return false;
  }
};

/** `html` reduced to BODY_SANITIZER's elements and attributes, as new nodes owned by `doc`. */
function allowed(html: string, doc: Document): DocumentFragment {
  const out = doc.createDocumentFragment();
  let parsed: Document;
  try {
    parsed = new DOMParser().parseFromString(html, 'text/html');
  } catch {
    out.append(html.replace(/<[^>]*>/g, ''));
    return out;
  }
  const copy = (from: Node, to: Node) => {
    for (const node of from.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) to.appendChild(doc.createTextNode(node.nodeValue!));
      if (node.nodeType !== Node.ELEMENT_NODE) continue;
      const name = (node as Element).localName;
      if (DROPPED.has(name)) continue;
      if (!ELEMENTS.has(name)) {
        copy(node, to);
        continue;
      }
      const el = doc.createElement(name);
      for (const attr of BODY_SANITIZER.attributes) {
        const value = (node as Element).getAttribute(attr);
        if (value === null || (attr === 'href' && !safeHref(value, doc.baseURI))) continue;
        el.setAttribute(attr, value);
      }
      copy(node, el);
      to.appendChild(el);
    }
  };
  copy(parsed.body, out);
  return out;
}
