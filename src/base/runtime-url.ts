/**
 * Only deployment configuration on the document root can opt into an origin list.
 * Resolve once against the document base and use that exact URL for the request.
 * "self" always means the document's origin, even with a cross-origin <base>.
 */
export function runtimeUrl(
  doc: Document,
  integration: 'alerts' | 'pagefind' | 'matomo',
  src: string,
): string | undefined {
  try {
    const url = new URL(src, doc.baseURI);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return;
    const list = doc.documentElement.getAttribute(`data-uvalib-${integration}-origins`);
    if (
      list === null ||
      list
        .split(/\s+/)
        .some((token) =>
          token === 'self' ? url.origin === doc.location?.origin : token === url.origin,
        )
    )
      return url.href;
  } catch {
    // Malformed URL or no usable base. Never fall back to the unchecked input.
  }
}
