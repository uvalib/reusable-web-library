/**
 * Embedded mode's links (issue #72). Inside an MCP App the frame may not navigate: the App asks
 * its host to open each link. With `<html data-uva-embedded>`, a click on a link that belongs to
 * a library component (or in the page's own markup) fires one `uvalib-navigate` event
 * (cancelable, bubbling, composed) before the browser follows it, so an App routes every link
 * with one listener:
 *
 *   document.addEventListener('uvalib-navigate', (e) => {
 *     e.preventDefault(); // the frame does not navigate
 *     app.openLink({ url: e.detail.href });
 *   });
 *
 * One click listener per document (bubble phase), so a component's own click handling (a card's
 * or the pager's navigate event, a lightbox opening its image) runs first, and a click already
 * canceled is left alone.
 */

/** The library site, which relative links resolve against in embedded mode. */
export const LINK_BASE = 'https://www.library.virginia.edu/';

/** `detail` of `uvalib-navigate`. */
export interface NavigateDetail {
  /** The link's URL, absolute: the href as written, resolved against the link base (not the frame). */
  href: string;
  /**
   * The link's `download` attribute (a file to save rather than a page to show): `null` when it
   * has none, else its value, a file name or `''` (so test `download !== null`).
   */
  download: string | null;
  /**
   * The tag name of the component the link belongs to, e.g. `uvalib-metadata`; `null` for a link
   * in the page's own markup (outside every component, or in content `<site-page>` wraps).
   */
  source: string | null;
}

declare global {
  interface HTMLElementEventMap {
    'uvalib-navigate': CustomEvent<NavigateDetail>;
  }
  interface DocumentEventMap {
    'uvalib-navigate': CustomEvent<NavigateDetail>;
  }
}

/** Library components, and whether links in content given to them count as theirs. */
const owners = new WeakMap<Element, { childLinks: boolean }>();
const listening = new WeakSet<Document>();

/** The base relative links resolve against: `<html data-uva-link-base>`, else the library site. */
function linkBase(doc: Document): string {
  const set = doc.documentElement?.getAttribute('data-uva-link-base')?.trim();
  if (set) {
    try {
      // A base is a folder: "https://example.edu/lib" means "https://example.edu/lib/".
      const url = new URL(set);
      if (!url.pathname.endsWith('/')) url.pathname += '/';
      return url.href;
    } catch {
      /* not an absolute URL: the default */
    }
  }
  return LINK_BASE;
}

/**
 * The URL `href` (as written) points to in embedded mode: resolved against the link base
 * (`<html data-uva-link-base="https://…/">`, default https://www.library.virginia.edu/), not
 * the frame's own URL, so "/hours" is the library's hours page. Returns `href` (trimmed) when
 * it cannot be resolved.
 */
export function resolveLink(href: string, doc: Document = document): string {
  const raw = href.trim();
  try {
    return new URL(raw, linkBase(doc)).href;
  } catch {
    return raw;
  }
}

/** Whether `doc` is an embedded view (`<html data-uva-embedded>`). */
export function isEmbedded(doc: Document = document): boolean {
  return !!doc.documentElement?.hasAttribute('data-uva-embedded');
}

/**
 * Mark `host` as a library component whose links fire `uvalib-navigate` in embedded mode, and
 * listen on its document. `childLinks: false` is for elements that wrap the page's own content
 * (`<site-page>`, a dialog's body…): only links in their own shadow root count. UvalibElement
 * does this for every component.
 */
export function registerLinkOwner(host: Element, options: { childLinks?: boolean } = {}): void {
  owners.set(host, { childLinks: options.childLinks ?? true });
  listenForLinks(host.ownerDocument);
}

/** Listen for link clicks on `doc` (once). Called on registration and when a component connects. */
export function listenForLinks(doc: Document | null | undefined): void {
  if (!doc || listening.has(doc)) return;
  listening.add(doc);
  doc.addEventListener('click', onClick);
  doc.addEventListener('auxclick', onClick);
}

/** An element, from any realm (a component adopted into a frame's document keeps its own). */
const isElement = (t: EventTarget): t is Element => (t as Node).nodeType === 1;

/**
 * The library component a link belongs to: the nearest one above it in the composed path, or
 * none for a link in the page's own markup.
 */
function ownerOf(path: EventTarget[], from: number, a: HTMLAnchorElement): Element | undefined {
  for (let i = from + 1; i < path.length; i++) {
    const el = path[i];
    if (!isElement(el)) continue;
    const owner = owners.get(el);
    if (!owner) continue;
    // A wrapper's own links are in its shadow root. A link in the content it wraps is the
    // page's when it is in the document; when it is in an outer component's shadow root (a
    // dialog that component drew), it belongs to that component, further up.
    if (!owner.childLinks && a.getRootNode() !== el.shadowRoot) {
      if (!('host' in a.getRootNode())) return undefined;
      continue;
    }
    return el;
  }
  return undefined;
}

/** A link click: the primary button (a click, Enter on a link) or the middle one (auxclick). */
function onClick(e: Event): void {
  // Duck-typed, not instanceof: a listener from one realm may serve another's document.
  if (!('button' in e) || e.defaultPrevented) return;
  if (e.type === 'click' ? e.button !== 0 : e.button !== 1) return;
  const doc = e.currentTarget as Document;
  if (!isEmbedded(doc)) return;
  const path = e.composedPath();
  const at = path.findIndex((t) => isElement(t) && t.localName === 'a');
  const a = path[at] as HTMLAnchorElement | undefined;
  if (!a || a.namespaceURI !== 'http://www.w3.org/1999/xhtml' || !a.hasAttribute('href')) return;
  // A dialog opener link is a control: <uvalib-dialog> opens the dialog on a click (and keeps
  // the link put). A middle click on it is still a link.
  if (e.type === 'click' && a.hasAttribute('data-uvalib-dialog')) return;
  const raw = a.getAttribute('href')!.trim();
  // An in-page link moves within the frame, as it should; an empty or a script link goes
  // nowhere.
  if (!raw || raw.startsWith('#') || /^javascript:/i.test(raw)) return;
  const owner = ownerOf(path, at, a);
  // A component's relative link is the library site's ("/hours"); the page's own resolve as
  // the browser would resolve them.
  const href = owner ? resolveLink(raw, doc) : a.href;
  const go = new CustomEvent<NavigateDetail>('uvalib-navigate', {
    detail: { href, download: a.getAttribute('download'), source: owner?.localName ?? null },
    bubbles: true,
    composed: true,
    cancelable: true,
  });
  if (!a.dispatchEvent(go)) {
    e.preventDefault();
    return;
  }
  // Not canceled: the browser follows the link. A component's relative one would resolve
  // against the frame's own URL; point it at the link base first.
  if (owner && a.href !== href) a.setAttribute('href', href);
}

if (typeof document !== 'undefined') listenForLinks(document);
