/** The library site, which page-chrome links are joined to by default (`root-link-domain`). */
export const LIBRARY_ROOT = 'https://www.library.virginia.edu';

/** Join a site root and a path with exactly one "/"; paths with a URL scheme or starting with //  pass through. */
export function siteLink(root: string, path: string): string {
  if (/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(path)) return path;
  return `${root.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
}

/**
 * `root` (a `root-link-domain`) when links joined to it are web pages: an http(s) URL, or a
 * site-relative root such as `""` or `/lib`, resolved against `base` (the document's base
 * URI). Null for anything else (`javascript:…//`, `data:…`), so the caller uses LIBRARY_ROOT.
 */
export function safeRoot(root: string, base: string): string | null {
  try {
    const { protocol } = new URL(siteLink(root, '/'), base);
    return protocol === 'http:' || protocol === 'https:' ? root : null;
  } catch {
    return null;
  }
}

const warnedRoot = new WeakSet<Element>();

/**
 * The root `host` joins its links to: its `root-link-domain` when safeRoot() accepts it
 * against the host's document, else LIBRARY_ROOT, with one console warning per element.
 */
export function linkRoot(host: Element, root: string): string {
  const ok = safeRoot(root, host.ownerDocument.baseURI);
  if (ok !== null) return ok;
  if (!warnedRoot.has(host)) {
    warnedRoot.add(host);
    console.warn(`${host.localName}: ignoring root-link-domain, not an http(s) URL or a path.`);
  }
  return LIBRARY_ROOT;
}
