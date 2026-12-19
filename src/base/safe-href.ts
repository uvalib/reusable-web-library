/** Schemes a component may link to; anything else (javascript:, data:, …) is shown as text. */
const SAFE_SCHEMES = new Set(['http:', 'https:', 'mailto:', 'tel:']);

/**
 * Whether `href` may be a link: relative, hash, http(s), mailto and tel. It is checked as the
 * browser will follow it, resolved against `base` (the owning document's base URI), so case,
 * leading spaces and control characters, tabs and line breaks inside the scheme, and markup
 * entities (already decoded by the parser) make no difference.
 */
export function safeHref(href: string, base: string): boolean {
  try {
    return SAFE_SCHEMES.has(new URL(href, base).protocol);
  } catch {
    return false;
  }
}
