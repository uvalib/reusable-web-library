// applyHostStyles (issue #75): an opt-in bridge from an MCP host's style variables to the
// library's role tokens. Decided by the maintainer: Apps keep the UVA look by default (brand
// recognition, the library's design rules); an App may take the host's neutral surface, text and
// border colours, never its accents or font, and only where every pair still meets WCAG AA.
import { colorSchemeSupported } from './color-scheme.js';

/** An MCP host's `hostContext.styles` (`{ variables }`), or its `variables` map itself. */
export type HostStyles =
  { variables?: Record<string, string | undefined> | null } | Record<string, string | undefined>;

/** What `applyHostStyles` did: the role tokens it set, and why it kept UVA's for the others. */
export interface HostStylesResult {
  /** Role tokens now set from the host (for example `--uva-color-surface`). */
  applied: string[];
  /** One line per host colour not used: the token, the scheme and the failing contrast. */
  skipped: string[];
}

type Scheme = 'light' | 'dark';
type Rgba = [number, number, number, number];

/** Host variable → the role tokens it sets. */
const MAP: Record<string, string[]> = {
  '--color-background-primary': ['surface'],
  '--color-background-secondary': ['surface-raised'],
  '--color-text-primary': ['text', 'input-text'],
  '--color-text-secondary': ['text-muted'],
  '--color-border-primary': ['control-border'],
  // Decorative rules and grid lines: no contrast minimum (WCAG 1.4.11 does not apply).
  '--color-border-secondary': ['border', 'table-border'],
};
const DECORATIVE = new Set(['border', 'table-border']);

/**
 * UVA's values (light, dark) as in the dark-mode sheet, used when the page has no role tokens
 * (no `data-uva-color-scheme`). `border` has no single light value: each reader keeps its own.
 */
const UVA: Record<string, [string, string]> = {
  surface: ['#ffffff', '#10172b'],
  'surface-raised': ['#ffffff', '#232d4b'],
  'surface-hover': ['#dadada', '#2c3858'],
  'table-stripe': ['#f1f1f1', '#1a2340'],
  text: ['#2b2b2b', '#e8e8e8'],
  'input-text': ['#1f2937', '#e8e8e8'],
  'text-muted': ['#4b5563', '#adadad'],
  link: ['#232d4b', '#87b9d9'],
  'utility-link': ['#005679', '#91d8f2'],
  focus: ['#e57200', '#ffb370'],
  current: ['#e57200', '#e57200'],
  'control-border': ['#808080', '#7a84a0'],
  border: ['#dadada', '#7a84a0'],
  'table-border': ['#dadada', '#4f5a7a'],
};
/** UVA's darker orange, for the focus ring and current marker on a host surface where the brand orange is under 3:1. */
const ORANGE_DARK = '#b35900';

const SURFACES = ['surface', 'surface-raised'];
const ALL_BACKGROUNDS = [...SURFACES, 'surface-hover', 'table-stripe'];
/** Each foreground, the minimum contrast and the backgrounds it must meet it on. */
const FOREGROUNDS: [string, number, string[]][] = [
  ['text', 4.5, ALL_BACKGROUNDS],
  ['text-muted', 4.5, ALL_BACKGROUNDS],
  ['link', 4.5, ALL_BACKGROUNDS],
  ['utility-link', 4.5, SURFACES],
  ['control-border', 3, SURFACES],
  ['focus', 3, SURFACES],
  ['current', 3, SURFACES],
];
/** Kept UVA colours that may switch to the darker orange (the brand's own) in light. */
const ORANGES = new Set(['focus', 'current']);

const token = (name: string) => `--uva-color-${name}`;

/** Per document: the role tokens set, and the last warning (so a resize does not repeat it). */
const state = new WeakMap<Document, { set: string[]; warned: string }>();

// --- colours ----------------------------------------------------------------------------

/** sRGB channel (0–1) from linear light. */
const gamma = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

/** Oklab to sRGB (0–255), clamped. */
function oklabToRgb(L: number, a: number, b: number): [number, number, number] {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lin = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  return lin.map((c) => Math.min(255, Math.max(0, gamma(c) * 255))) as [number, number, number];
}

const num = (v: string, scale = 1) =>
  v === 'none' ? 0 : v.endsWith('%') ? (parseFloat(v) / 100) * scale : parseFloat(v);

/**
 * A computed colour (`rgb()`, `rgba()`, `color(srgb …)`, `oklab()`, `oklch()`) as RGBA, 0–255
 * and alpha 0–1; any other space is drawn on a 1×1 canvas.
 */
function parse(color: string, doc: Document): Rgba | null {
  const c = parseRaw(color, doc);
  // Clamp wide-gamut results into sRGB; anything not a number is no colour.
  if (!c || !c.every(Number.isFinite)) return null;
  return c.map((v, i) => Math.min(i < 3 ? 255 : 1, Math.max(0, v))) as Rgba;
}

function parseRaw(color: string, doc: Document): Rgba | null {
  const m = /^(rgba?|color|oklab|oklch)\(\s*(.*)\)$/i.exec(color.trim());
  if (m) {
    const fn = m[1]!.toLowerCase();
    const [body, alphaPart] = m[2]!.split('/');
    const parts = body!.replace(/,/g, ' ').trim().split(/\s+/);
    let alpha = alphaPart === undefined ? 1 : num(alphaPart.trim());
    if (fn.startsWith('rgb')) {
      if (parts.length === 4) alpha = num(parts.pop()!);
      const [r, g, b] = parts.map((p) => num(p, 255));
      return [r!, g!, b!, alpha];
    }
    if (fn === 'color' && parts[0] === 'srgb') {
      const [r, g, b] = parts.slice(1).map((p) => num(p) * 255);
      return [r!, g!, b!, alpha];
    }
    if (fn === 'oklab') {
      const [L, a, b] = [num(parts[0]!), num(parts[1]!, 0.4), num(parts[2]!, 0.4)];
      return [...oklabToRgb(L, a, b), alpha];
    }
    if (fn === 'oklch') {
      const [L, C, H] = [num(parts[0]!), num(parts[1]!, 0.4), num(parts[2]!)];
      const h = (H * Math.PI) / 180;
      return [...oklabToRgb(L, C * Math.cos(h), C * Math.sin(h)), alpha];
    }
  }
  try {
    const ctx = doc.createElement('canvas').getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    // A colour the canvas does not take leaves the previous fill: check against two.
    for (const sentinel of ['#010203', '#040506']) {
      ctx.fillStyle = sentinel;
      ctx.fillStyle = color;
      if (ctx.fillStyle === sentinel) return null;
    }
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    return [r!, g!, b!, a! / 255];
  } catch {
    return null;
  }
}

/** `top` over the opaque `bottom`. */
const over = (top: Rgba, bottom: Rgba): Rgba => {
  const a = top[3];
  return [0, 1, 2].map((i) => top[i]! * a + bottom[i]! * (1 - a)).concat(1) as Rgba;
};

const luminance = (c: Rgba) => {
  const [r, g, b] = [0, 1, 2].map((i) => {
    const s = c[i]! / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};

/** WCAG contrast of `fg` (composited over `bg`) on the opaque `bg`. */
function contrast(fg: Rgba, bg: Rgba): number {
  const [a, b] = [luminance(over(fg, bg)), luminance(bg)];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const serialize = (c: Rgba) =>
  `rgb(${c
    .slice(0, 3)
    .map((v) => Math.round(v * 100) / 100)
    .join(' ')}${c[3] < 1 ? ` / ${Math.round(c[3] * 1000) / 1000}` : ''})`;

/**
 * Resolves CSS colours in `doc` as the browser does (`light-dark()`, `var()` of the host's
 * other variables, `color-mix()` …), in a hidden probe whose colour is never forced.
 */
function resolver(doc: Document, variables: Record<string, string>) {
  const SENTINEL = 'rgb(1, 2, 3)';
  const outer = doc.createElement('span');
  const probe = doc.createElement('span');
  // CSSOM setProperty only (never a style attribute or cssText), for strict CSPs.
  for (const [k, v] of [
    ['position', 'absolute'],
    ['visibility', 'hidden'],
    ['forced-color-adjust', 'none'],
    ['color', SENTINEL],
  ])
    outer.style.setProperty(k!, v!);
  probe.style.setProperty('forced-color-adjust', 'none');
  // The host's own variables, for var() between them (never ours: UVA's are read from the page).
  for (const [k, v] of Object.entries(variables))
    if (!k.startsWith('--uva-')) probe.style.setProperty(k, v);
  outer.append(probe);
  doc.documentElement.append(outer);
  const view = doc.defaultView!;
  return {
    resolve(value: string, scheme: Scheme): Rgba | null {
      // Removed first: a value CSSOM rejects must not leave the previous one in place.
      probe.style.removeProperty('--uvalib-host-probe');
      probe.style.setProperty('--uvalib-host-probe', value);
      probe.style.colorScheme = scheme;
      probe.style.color = 'var(--uvalib-host-probe)';
      const computed = view.getComputedStyle(probe).color;
      // Invalid at computed-value time: the colour is inherited from the sentinel.
      if (!computed || computed === SENTINEL) return null;
      return parse(computed, doc);
    },
    done: () => outer.remove(),
  };
}

// --- the mapping ------------------------------------------------------------------------

function variablesOf(styles: HostStyles | null | undefined, doc: Document): Record<string, string> {
  // No argument: the host's variables as already on <html> (the SDK's applyHostStyleVariables).
  if (styles === undefined) {
    const computed = doc.defaultView?.getComputedStyle(doc.documentElement);
    const out: Record<string, string> = {};
    for (const k of Object.keys(MAP)) {
      const v = computed?.getPropertyValue(k).trim();
      if (v) out[k] = v;
    }
    return out;
  }
  if (!styles || typeof styles !== 'object') return {};
  const vars =
    'variables' in styles && (styles.variables === null || typeof styles.variables === 'object')
      ? (styles.variables ?? {})
      : (styles as Record<string, unknown>);
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(vars))
    if (k.startsWith('--') && typeof v === 'string' && v.trim()) out[k] = v.trim();
  return out;
}

const ratio = (n: number) => `${Math.floor(n * 100) / 100}:1`;

/** Decide one scheme: the host's candidates, kept where every pair passes. */
function decide(
  scheme: Scheme,
  uva: Record<string, Rgba>,
  host: Record<string, Rgba>,
  skipped: string[],
): Record<string, Rgba> {
  const alt = parseHex(ORANGE_DARK);
  // Host surfaces given up so far, and why; the foregrounds are decided again each round.
  const dropped: string[] = [];
  const surfaceNotes: string[] = [];
  for (;;) {
    const notes: string[] = [];
    const fromHost = new Set(
      Object.keys(host).filter((t) => !DECORATIVE.has(t) && !dropped.includes(t)),
    );
    const final: Record<string, Rgba> = { ...uva };
    for (const t of SURFACES) if (fromHost.has(t)) final[t] = host[t]!;
    // Backgrounds are composited over the surface below them.
    final.surface = over(final.surface!, uva.surface!);
    for (const t of ALL_BACKGROUNDS.slice(1)) final[t] = over(final[t]!, final.surface);
    const passes = (fg: Rgba, min: number, on: string[]) =>
      on.every((bg) => contrast(fg, final[bg]!) >= min - 1e-9);
    // Foregrounds: the host's where it passes on every background it sits on.
    for (const [t, min, on] of FOREGROUNDS) {
      if (!fromHost.has(t)) continue;
      if (passes(host[t]!, min, on)) final[t] = host[t]!;
      else {
        const bg = on.find((b) => contrast(host[t]!, final[b]!) < min - 1e-9)!;
        notes.push(
          `${token(t)} (${scheme}): the host's colour is ${ratio(contrast(host[t]!, final[bg]!))} on ${token(bg)}, under ${min}:1`,
        );
        fromHost.delete(t);
      }
    }
    // Input text comes from the same host colour as text: it follows text's decision.
    if (fromHost.has('text')) final['input-text'] = host['input-text']!;
    else if (fromHost.has('input-text') && uva['input-text'])
      final['input-text'] = uva['input-text'];
    // UVA's orange may give way to UVA's darker orange on a light host surface.
    if (scheme === 'light')
      for (const t of ORANGES)
        if (!passes(final[t]!, 3, SURFACES) && alt && passes(alt, 3, SURFACES)) final[t] = alt;
    // Every kept colour must still pass on the host's surfaces; else that surface goes.
    const failing = FOREGROUNDS.flatMap(([t, min, on]) =>
      on
        .filter((bg) => fromHost.has(bg) && contrast(final[t]!, final[bg]!) < min - 1e-9)
        .map((bg) => [t, bg, min] as const),
    );
    if (!failing.length) {
      for (const t of DECORATIVE) if (host[t]) final[t] = host[t];
      skipped.push(...surfaceNotes, ...notes);
      return final;
    }
    const [t, bg, min] = failing[0]!;
    surfaceNotes.push(
      `${token(bg)} (${scheme}): ${token(t)} would be ${ratio(contrast(final[t]!, final[bg]!))} on the host's colour, under ${min}:1`,
    );
    dropped.push(bg);
  }
}

function parseHex(hex: string): Rgba | null {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  return m ? [parseInt(m[1]!, 16), parseInt(m[2]!, 16), parseInt(m[3]!, 16), 1] : null;
}

/**
 * Opt-in: take an MCP host's neutral colours (`hostContext.styles.variables`) for the
 * `--uva-color-*` role tokens, keeping UVA's link, focus, accent, button, alert and brand
 * colours and the font. By default (without this call) an App keeps the UVA look.
 *
 * Maps `--color-background-primary` / `-secondary` to the surface and raised surface,
 * `--color-text-primary` / `-secondary` to text (and input text) and muted text,
 * `--color-border-primary` to control borders, and `--color-border-secondary` to the
 * decorative borders and table rules. Values may be any CSS colour, `light-dark()` pairs
 * included; each of the light and dark schemes is checked on its own. A host colour is used
 * only where every pair still meets WCAG AA: text 4.5:1 and control borders 3:1 on each
 * surface (and UVA's kept links 4.5:1, focus ring and current marker 3:1 on a host surface;
 * on a light host surface where the brand orange falls under 3:1 they take UVA's darker orange,
 * #b35900). A colour that fails keeps UVA's, with one console warning saying why.
 *
 * Sets the tokens as inline custom properties on `<html>` (allowed under a strict CSP), each
 * a `light-dark()` pair, so `setColorScheme` still picks the scheme. Call it with the host's
 * styles on connect and whenever the host context changes; each call replaces the last, and
 * `applyHostStyles(null)` goes back to the UVA look. With no argument it reads the host's
 * variables from `<html>`, where the MCP Apps SDK's `applyHostStyleVariables` puts them. Does nothing where the browser has no
 * `light-dark()`.
 */
export function applyHostStyles(
  styles?: HostStyles | null,
  doc: Document = document,
): HostStylesResult {
  const result: HostStylesResult = { applied: [], skipped: [] };
  if (!colorSchemeSupported(doc)) return result;
  const root = doc.documentElement;
  const prev = state.get(doc) ?? { set: [], warned: '' };
  for (const t of prev.set) root.style.removeProperty(t);
  prev.set = [];
  state.set(doc, prev);

  const variables = variablesOf(styles, doc);
  const mapped = Object.keys(MAP).filter((k) => variables[k]);
  if (!mapped.length) {
    prev.warned = '';
    if (!root.getAttribute('style')) root.removeAttribute('style');
    return result;
  }

  const probe = resolver(doc, variables);
  const finals: Partial<Record<Scheme, Record<string, Rgba>>> = {};
  const uvaBy: Partial<Record<Scheme, Record<string, Rgba>>> = {};
  const hostBy: Partial<Record<Scheme, Record<string, Rgba>>> = {};
  try {
    for (const [i, scheme] of (['light', 'dark'] as const).entries()) {
      const uva: Record<string, Rgba> = {};
      for (const [name, pair] of Object.entries(UVA)) {
        const fallback = parseHex(pair[i]!)!;
        // The decorative border is set in dark only: in light its readers keep their own.
        uva[name] =
          name === 'border' && scheme === 'light'
            ? fallback
            : (probe.resolve(`var(${token(name)}, ${pair[i]})`, scheme) ?? fallback);
      }
      const host: Record<string, Rgba> = {};
      for (const key of mapped) {
        const color = probe.resolve(variables[key]!, scheme);
        if (!color) {
          result.skipped.push(`${key} (${scheme}): not a colour`);
          continue;
        }
        // A see-through surface could only be judged on a backdrop the frame cannot see.
        if (key.startsWith('--color-background-') && color[3] < 1) {
          result.skipped.push(`${key} (${scheme}): not opaque`);
          continue;
        }
        for (const t of MAP[key]!) host[t] = color;
      }
      uvaBy[scheme] = uva;
      hostBy[scheme] = host;
      finals[scheme] = decide(scheme, uva, host, result.skipped);
    }
  } finally {
    probe.done();
  }

  const same = (a: Rgba, b: Rgba) =>
    a.every((v, i) => Math.abs(v - b[i]!) < 0.5 / (i < 3 ? 1 : 255));
  for (const name of Object.keys(UVA)) {
    const [light, dark] = [finals.light![name]!, finals.dark![name]!];
    if (same(light, uvaBy.light![name]!) && same(dark, uvaBy.dark![name]!)) continue;
    // A decorative border only as a pair: in light, each reader otherwise keeps its own.
    if (DECORATIVE.has(name) && !(hostBy.light![name] && hostBy.dark![name])) continue;
    const t = token(name);
    root.style.setProperty(t, `light-dark(${serialize(light)}, ${serialize(dark)})`);
    prev.set.push(t);
  }
  if (!prev.set.length && !root.getAttribute('style')) root.removeAttribute('style');
  result.applied = [...prev.set];
  const warning = result.skipped.join('\n');
  if (warning && warning !== prev.warned)
    console.warn(`applyHostStyles: kept UVA's colour where the host's fails WCAG AA:\n${warning}`);
  prev.warned = warning;
  return result;
}
