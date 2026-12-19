import type { CSSResultGroup, CSSResultOrNative } from 'lit';

const HOST = ':host';
type Root = Document | ShadowRoot;
/** Per root, every installed sheet by key, in install order (re-adopted in that order). */
const installed = new WeakMap<Root, Map<string, CSSStyleSheet>>();
/** On the host of a styled light-DOM instance (see UvalibElement): `styled` sheets match only these. */
export const STYLED_LIGHT = 'data-uvalib-styled-light';
const STYLE_RULE = 1;
const KEYFRAMES_RULE = 7;

/** Rewrite `:host(<sel>)` to `<tag><sel>` and bare `:host` to `<tag>`. `:host-context(` is left as is. */
export function rewriteHost(cssText: string, tag: string): string {
  let out = '';
  let i = 0;
  while (i < cssText.length) {
    const at = cssText.indexOf(HOST, i);
    if (at === -1) break;
    out += cssText.slice(i, at);
    const after = at + HOST.length;
    const next = cssText[after];
    if (next === '(') {
      let depth = 0;
      let j = after;
      for (; j < cssText.length; j++) {
        if (cssText[j] === '(') depth++;
        else if (cssText[j] === ')' && --depth === 0) break;
      }
      if (j < cssText.length) {
        out += tag + cssText.slice(after + 1, j).trim();
        i = j + 1;
        continue;
      }
      out += HOST; // unbalanced: leave untouched
      i = after;
    } else if (next !== undefined && /[\w-]/.test(next)) {
      out += HOST; // e.g. :host-context(, not our pseudo-class
      i = after;
    } else {
      out += tag;
      i = after;
    }
  }
  return out + cssText.slice(i);
}

function isNativeSheet(s: unknown): s is CSSStyleSheet {
  return typeof s === 'object' && s !== null && 'cssRules' in s;
}

function flatten(styles: CSSResultGroup | CSSResultOrNative | undefined, out: string[]): void {
  if (!styles) return;
  if (Array.isArray(styles)) {
    for (const s of styles) flatten(s, out);
  } else if (isNativeSheet(styles)) {
    out.push([...styles.cssRules].map((r) => r.cssText).join('\n'));
  } else {
    out.push((styles as { cssText: string }).cssText);
  }
}

/** Split a selector list on commas that are not inside parentheses or brackets. */
function splitSelectors(list: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if (c === ',' && depth === 0) {
      parts.push(list.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(list.slice(start));
  return parts.map((p) => p.trim()).filter(Boolean);
}

/**
 * Index of the start of the last compound selector of `sel` (0 when `sel` is one compound), and
 * of its first top-level pseudo-element (or `sel.length`). Brackets, parentheses and quoted
 * strings are skipped.
 */
function subject(sel: string): [number, number] {
  let depth = 0;
  let last = 0;
  let pseudo = -1;
  for (let i = 0; i < sel.length; i++) {
    const c = sel[i];
    if (c === '"' || c === "'") {
      for (i++; i < sel.length && sel[i] !== c; i++) if (sel[i] === '\\') i++;
    } else if (c === '\\') i++;
    else if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if (depth === 0 && /[\s>+~]/.test(c)) {
      last = i + 1;
      pseudo = -1;
    } else if (depth === 0 && c === ':' && sel[i + 1] === ':' && pseudo < 0) pseudo = i;
  }
  return [last, pseudo < 0 ? sel.length : pseudo];
}

/**
 * `host` replaces `:host` (and prefixes other selectors). With `inner` (styled sheets), a
 * selector that reaches past the host also stops at a nested unstyled instance of the tag:
 * `inner` is inserted into its subject compound, before any pseudo-element.
 */
function scopeRules(rules: CSSRuleList, host: string, inner: string): string {
  let out = '';
  for (const rule of rules) {
    const text = rule.cssText;
    if (rule.type === STYLE_RULE) {
      // Nested (`&`) rules inside are copied as they are; no component uses CSS nesting.
      const sel = (rule as CSSStyleRule).selectorText;
      const scoped = splitSelectors(sel)
        .map((s) => {
          const r = s.startsWith(HOST) ? rewriteHost(s, host) : `${host} ${s}`;
          const [start, at] = subject(r);
          return inner && start ? r.slice(0, at) + inner + r.slice(at) : r;
        })
        .join(', ');
      out += scoped + text.slice(text.indexOf('{'));
    } else if (rule.type !== KEYFRAMES_RULE && 'cssRules' in rule) {
      out += `${text.slice(0, text.indexOf('{'))}{${scopeRules((rule as CSSGroupingRule).cssRules, host, inner)}}`;
    } else {
      out += text;
    }
  }
  return out;
}

function sheetConstructor(root: Root): typeof CSSStyleSheet {
  const doc = (root as ShadowRoot).ownerDocument ?? (root as Document);
  return (doc.defaultView as (Window & typeof globalThis) | null)?.CSSStyleSheet ?? CSSStyleSheet;
}

/**
 * Install `styles` once per tag per root as an adopted constructed sheet. `tag` is also the
 * dedupe key: `<tag>::<name>` installs another sheet for the same tag. With `layer`
 * (default) the sheet is wrapped in `@layer uvalib`, so unlayered page CSS always wins;
 * with `layer: false` it is unlayered and, adopted after the document's own stylesheets,
 * wins ties against host rules of equal specificity (used for page-level base styles).
 * With `scope` (default) every selector is confined to `tag` and `:host` is rewritten to
 * it. With `styled` (and `scope`) the rules match only hosts carrying `data-uvalib-styled-light`
 * (`:where()`, so no added specificity), and rules for descendants stop at a nested instance
 * of the tag without it: a component's look reaches no `no-style` instance. Returns true only
 * on first successful install.
 *
 * Later calls for the same tag and root re-adopt the sheet if the root's list no longer has it
 * (a host replaced `adoptedStyleSheets`), together with any other sheet installed there that
 * is missing, in install order, appended after the root's current sheets. So a sheet a page
 * removes comes back the next time an instance of that tag connects in that root; to leave a
 * component unstyled, use `no-style`. A sheet is never adopted twice.
 */
export function installLightDomStyles(
  tag: string,
  styles: CSSResultGroup,
  opts: { root?: Root; scope?: boolean; layer?: boolean; styled?: boolean } = {},
): boolean {
  const root = opts.root ?? document;
  const Ctor = sheetConstructor(root);
  let sheets = installed.get(root);
  // A shadow root moved to another document: its sheets belong to the old one.
  if (sheets && !([...sheets.values()][0] instanceof Ctor)) sheets = undefined;
  sheets ??= new Map<string, CSSStyleSheet>();
  const own = sheets.get(tag);
  if (own) {
    const list = root.adoptedStyleSheets;
    if (!list.includes(own))
      root.adoptedStyleSheets = [...list, ...[...sheets.values()].filter((s) => !list.includes(s))];
    return false;
  }
  const parts: string[] = [];
  flatten(styles, parts);
  const raw = parts.join('\n');
  let body = raw;
  if (opts.scope ?? true) {
    const tmp = new Ctor();
    tmp.replaceSync(raw);
    // The tag, without a key suffix (`uvalib-slides::chrome`): a tag name has no colon.
    const name = tag.split(':')[0];
    const host = opts.styled ? `${name}:where([${STYLED_LIGHT}])` : name;
    const inner = opts.styled ? `:where(:not(${host} ${name}:not([${STYLED_LIGHT}]) *))` : '';
    body = scopeRules(tmp.cssRules, host, inner);
  }
  const sheet = new Ctor();
  sheet.replaceSync((opts.layer ?? true) ? `@layer uvalib{${body}}` : body);
  root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
  sheets.set(tag, sheet);
  installed.set(root, sheets);
  return true;
}

const hiddenSheets = new WeakMap<Root, { sheet: CSSStyleSheet; tags: Set<string> }>();

/**
 * The `hidden` attribute for a component's host element, in every mode: a component's own
 * `:host { display: … }` (or its light-DOM `tag { display: … }`) beats the browser's
 * `[hidden] { display: none }`, so `<uvalib-card hidden>` stayed on screen once upgraded.
 * Hiding is behaviour, not look, so this is installed with `no-style` too.
 *
 * One unlayered sheet per root (the document or the shadow root the element sits in) holds
 * `:is(<tag>, …)[hidden] { display: none !important }` for every tag connected there. It
 * applies to the host from outside, so it beats the shadow tree's `:host` rules and the
 * light-DOM `@layer uvalib` rules; a page can still show a hidden element with its own more
 * specific `!important` rule. The sheet is re-adopted if something replaced the root's list.
 */
export function installHiddenRule(tag: string, root: Root = document): void {
  let entry = hiddenSheets.get(root);
  if (!entry || !(entry.sheet instanceof sheetConstructor(root))) {
    entry = { sheet: new (sheetConstructor(root))(), tags: new Set() };
    hiddenSheets.set(root, entry);
  }
  if (!entry.tags.has(tag)) {
    entry.tags.add(tag);
    entry.sheet.replaceSync(
      `:is(${[...entry.tags].join(', ')})[hidden] { display: none !important; }`,
    );
  }
  if (!root.adoptedStyleSheets.includes(entry.sheet))
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, entry.sheet];
}
