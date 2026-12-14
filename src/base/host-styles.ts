// applyHostStyles (issue #75): an opt-in bridge from an MCP host's style variables to the
// library's role tokens. Decided by the maintainer: Apps keep the UVA look by default (brand
// recognition, the library's design rules); an App may take the host's neutral surface, text and
// border colours, never its accents or font, and only where every pair still meets WCAG AA.
// Issue #80 (decided): an App may also paint no background, as the MCP connector directory asks,
// with `<html data-uva-transparent>`: the page is transparent in each scheme only where UVA's
// colours on it meet WCAG AA on the host's background; elsewhere it paints the opaque surface.
import { COLOR_SCHEME_ATTR, colorSchemeSupported } from './color-scheme.js';

/** An MCP host's `hostContext.styles` (`{ variables }`), or its `variables` map itself. */
export type HostStyles =
  { variables?: Record<string, string | undefined> | null } | Record<string, string | undefined>;

/** What `applyHostStyles` did: the role tokens it set, and why it kept UVA's for the others. */
export interface HostStylesResult {
  /** Role tokens now set from the host (for example `--uva-color-surface`). */
  applied: string[];
  /** One line per host colour not used: the token, the scheme and the failing contrast. */
  skipped: string[];
  /**
   * With `<html data-uva-transparent>`: whether the page paints no background in each scheme
   * (the host's shows through). Both `false` without the attribute.
   */
  transparent: { light: boolean; dark: boolean };
  /** One line per scheme painted opaque under `data-uva-transparent`, and why. */
  opaque: string[];
}

/** `applyHostStyles` options (or the `Document`, as before). */
export interface HostStylesOptions {
  /** The document (default `document`). */
  document?: Document;
  /**
   * `false`: take none of the host's colours for the role tokens (the UVA look), and read its
   * backgrounds only to decide `data-uva-transparent`. Default `true`.
   */
  colors?: boolean;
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
/** The host's backgrounds, one of which may be what shows through a transparent page. */
const BACKDROPS = [
  '--color-background-primary',
  '--color-background-secondary',
  '--color-background-tertiary',
];
/** The attribute on `<html>` that opts in to a transparent page. */
const TRANSPARENT_ATTR = 'data-uva-transparent';
/** The custom property base.css paints `<html>` with under `data-uva-transparent`. */
const PAGE_BACKGROUND = '--uvalib-page-background';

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
  // Drawn on the page by outline buttons (issue #85): base.css's secondary and subtle buttons, a
  // toggle while off, the components' own outline buttons: label and border, then hover, active.
  'button-bg': ['#007bac', '#55c4ec'],
  'button-hover-bg': ['#005679', '#91d8f2'],
  'accent-bg': ['#232d4b', '#87b9d9'],
};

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
  // Issue #85: every colour drawn straight on the page, not on a fill of its own. Outline buttons'
  // labels (the secondary button's, at rest, on hover and pressed) and borders (the subtle
  // button's too), a selected chip's fill and border: text, so 4.5:1. Chips, tags and badges
  // otherwise sit on fills of their own (their borders are control-border or link, above).
  ['button-bg', 4.5, SURFACES],
  ['button-hover-bg', 4.5, SURFACES],
  ['accent-bg', 4.5, SURFACES],
];
const RULES = new Map(FOREGROUNDS.map(([t, min, on]) => [t, { min, on }]));
/**
 * UVA's own darker shades, taken in light by a kept colour that falls under its minimum on a host
 * background: the darker orange (#b35900) for the focus ring and current marker; UVA's dark
 * blue-alt (#005679) for the button blue, with the darkest (#141e3c) for its hover so hover still
 * differs. Each group changes as one, and only where every colour in it then passes.
 */
const DARKER: Record<string, string>[] = [
  { focus: '#b35900', current: '#b35900' },
  { 'button-bg': '#005679', 'button-hover-bg': '#141e3c' },
];
const EPS = 1e-9;

/** The group's darker shades, if each meets its minimum on `bgs` plus its own backgrounds in `final`. */
function darker(
  group: Record<string, string>,
  final: Record<string, Rgba>,
  bgs: Rgba[] = [],
): Record<string, Rgba> | null {
  const alt: Record<string, Rgba> = {};
  for (const [t, hex] of Object.entries(group)) {
    const c = parseHex(hex)!;
    const { min, on } = RULES.get(t)!;
    if (![...on.map((b) => final[b]!), ...bgs].every((bg) => contrast(c, bg) >= min - EPS))
      return null;
    alt[t] = c;
  }
  return alt;
}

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

const same = (a: Rgba, b: Rgba) => a.every((v, i) => Math.abs(v - b[i]!) < 0.5 / (i < 3 ? 1 : 255));

// --- the mapping ------------------------------------------------------------------------

function variablesOf(styles: HostStyles | null | undefined, doc: Document): Record<string, string> {
  // No argument: the host's variables as already on <html> (the SDK's applyHostStyleVariables).
  if (styles === undefined) {
    const computed = doc.defaultView?.getComputedStyle(doc.documentElement);
    const out: Record<string, string> = {};
    for (const k of new Set([...Object.keys(MAP), ...BACKDROPS])) {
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
      on.every((bg) => contrast(fg, final[bg]!) >= min - EPS);
    // Foregrounds: the host's where it passes on every background it sits on.
    for (const [t, min, on] of FOREGROUNDS) {
      if (!fromHost.has(t)) continue;
      if (passes(host[t]!, min, on)) final[t] = host[t]!;
      else {
        const bg = on.find((b) => contrast(host[t]!, final[b]!) < min - EPS)!;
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
    // UVA's orange and button blue may give way to UVA's darker shades on a light host surface.
    if (scheme === 'light')
      for (const group of DARKER) {
        const tokens = Object.keys(group);
        if (tokens.every((t) => passes(final[t]!, RULES.get(t)!.min, RULES.get(t)!.on))) continue;
        const alt = darker(group, final);
        if (alt) Object.assign(final, alt);
      }
    // Every kept colour must still pass on the host's surfaces; else that surface goes.
    const failing = FOREGROUNDS.flatMap(([t, min, on]) =>
      on
        .filter((bg) => fromHost.has(bg) && contrast(final[t]!, final[bg]!) < min - EPS)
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

/**
 * Why the page cannot be transparent in `scheme` over each of `backdrops` (empty: it can), one
 * line per failing pair. Every foreground that sits on the page must meet its minimum on each; in
 * light, a group of UVA's colours may take UVA's darker shades (`DARKER`, changing `final`) when
 * that makes every pair pass.
 */
function transparentFails(
  scheme: Scheme,
  final: Record<string, Rgba>,
  backdrops: [string, Rgba][],
): string[] {
  const failing = (colors: Record<string, Rgba>) =>
    FOREGROUNDS.flatMap(([t, min]) =>
      backdrops
        .filter(([, bg]) => contrast(colors[t]!, bg) < min - EPS)
        .map(([where, bg]) => ({ t, where, bg, min })),
    );
  const say = (colors: Record<string, Rgba>) =>
    failing(colors).map(
      ({ t, where, bg, min }) =>
        `${token(t)} is ${ratio(contrast(colors[t]!, bg))} on ${where}, under ${min}:1`,
    );
  const fails = failing(final);
  if (scheme !== 'light' || !fails.length) return say(final);
  const swapped = { ...final };
  for (const group of DARKER) {
    if (!fails.some(({ t }) => t in group)) continue;
    const alt = darker(
      group,
      final,
      backdrops.map(([, bg]) => bg),
    );
    if (alt) Object.assign(swapped, alt);
  }
  // Still failing: the pairs that keep the page opaque (UVA's own shades stay on its surface).
  if (failing(swapped).length) return say(swapped);
  Object.assign(final, swapped);
  return [];
}

/** The scheme `<html>` shows now (its used `color-scheme`). */
function currentScheme(doc: Document): Scheme {
  const probe = doc.createElement('span');
  probe.style.setProperty('position', 'absolute');
  probe.style.setProperty('forced-color-adjust', 'none');
  probe.style.setProperty('color', 'light-dark(rgb(0, 0, 0), rgb(255, 255, 255))');
  doc.documentElement.append(probe);
  const dark = doc.defaultView?.getComputedStyle(probe).color === 'rgb(255, 255, 255)';
  probe.remove();
  return dark ? 'dark' : 'light';
}

/** Whether `doc`'s window is the top one (a cross-origin frame's `frameElement` is null too). */
function isTop(doc: Document): boolean {
  try {
    const view = doc.defaultView;
    return !!view && view.top === view;
  } catch {
    return false;
  }
}

/** The page canvas of `doc` (the `Canvas` system colour in its root's scheme). */
function canvasOf(doc: Document): Rgba | null {
  const probe = doc.createElement('span');
  probe.style.setProperty('position', 'absolute');
  probe.style.setProperty('forced-color-adjust', 'none');
  probe.style.setProperty('background-color', 'Canvas');
  doc.documentElement.append(probe);
  const c = parse(doc.defaultView?.getComputedStyle(probe).backgroundColor ?? '', doc);
  probe.remove();
  return c;
}

/**
 * What shows through a transparent page in a same-origin frame: the `<iframe>`'s and its
 * ancestors' backgrounds in the parent, else the parent's own backdrop. `null` where it cannot be
 * read (a cross-origin or sandboxed frame).
 */
function frameBackdrop(doc: Document): Rgba | null {
  let el: Element | null = null;
  try {
    el = doc.defaultView?.frameElement ?? null;
  } catch {
    return null;
  }
  if (!el) return null;
  const parent = el.ownerDocument;
  const layers: Rgba[] = [];
  for (; el; el = el.parentElement) {
    const c = parse(parent.defaultView?.getComputedStyle(el).backgroundColor ?? '', parent);
    if (!c || c[3] === 0) continue;
    layers.push(c);
    if (c[3] >= 1) break;
  }
  if (!layers.length || layers[layers.length - 1]![3] < 1) {
    const below = isTop(parent) ? canvasOf(parent) : frameBackdrop(parent);
    if (!below) return null;
    layers.push(below);
  }
  return layers.reduceRight((bottom, top) => over(top, bottom));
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
 * surface (and UVA's kept links and the outline buttons' blues 4.5:1, focus ring and current
 * marker 3:1 on a host surface; on a light host surface where the brand orange or the button blue
 * falls short they take UVA's darker shades: #b35900 for the orange, #005679 for the button blue
 * with #141e3c for its hover). A colour that fails keeps UVA's, with one console warning saying why.
 *
 * Sets the tokens as inline custom properties on `<html>` (allowed under a strict CSP), each
 * a `light-dark()` pair, so `setColorScheme` still picks the scheme. Call it with the host's
 * styles on connect and whenever the host context changes; each call replaces the last, and
 * `applyHostStyles(null)` goes back to the UVA look. With no argument it reads the host's
 * variables from `<html>`, where the MCP Apps SDK's `applyHostStyleVariables` puts them. Does nothing where the browser has no
 * `light-dark()`.
 *
 * Transparent embedded mode (issue #80): with `<html data-uva-transparent>`, base.css paints
 * `<html>` with `--uvalib-page-background` (and `<body>` with nothing), which this call sets for
 * each scheme: `transparent` when every colour that sits on the page (text and muted text, links
 * and utility links, and the outline buttons' label and border colours at rest, on hover and
 * pressed, which are also a selected chip's, 4.5:1; focus ring, current marker and control borders
 * 3:1) meets WCAG AA on each of the host's opaque `--color-background-primary`, `-secondary` and
 * `-tertiary`, else the opaque surface (UVA's, or the host's where mapped), with every failing pair
 * named in the one warning. With no
 * host background it uses the computed one where it can read it: the browser canvas in a top-level
 * page, what is behind a same-origin frame (the current scheme only); a cross-origin frame's
 * backdrop is unknown, so that scheme stays opaque. Until this runs the page is opaque. In light,
 * the orange focus ring and current marker may take UVA's darker orange (#b35900), and the button
 * blue UVA's dark blue-alt (#005679, hover #141e3c), when that is all that keeps the page from
 * being transparent. With `{ colors: false }` the host's colours are not
 * taken for the role tokens (the UVA look), only read for this decision.
 */
export function applyHostStyles(
  styles?: HostStyles | null,
  options: Document | HostStylesOptions = {},
): HostStylesResult {
  const opts: HostStylesOptions =
    options && typeof (options as Document).nodeType === 'number'
      ? { document: options as Document }
      : ((options as HostStylesOptions | null) ?? {});
  const doc = opts.document ?? document;
  const result: HostStylesResult = {
    applied: [],
    skipped: [],
    transparent: { light: false, dark: false },
    opaque: [],
  };
  if (!colorSchemeSupported(doc)) return result;
  const root = doc.documentElement;
  const prev = state.get(doc) ?? { set: [], warned: '' };
  for (const t of prev.set) root.style.removeProperty(t);
  prev.set = [];
  state.set(doc, prev);

  const variables = variablesOf(styles, doc);
  const mapped = opts.colors === false ? [] : Object.keys(MAP).filter((k) => variables[k]);
  const transparent = root.hasAttribute(TRANSPARENT_ATTR);
  if (!mapped.length && !transparent) {
    prev.warned = '';
    if (!root.getAttribute('style')) root.removeAttribute('style');
    return result;
  }

  const probe = resolver(doc, variables);
  const finals: Partial<Record<Scheme, Record<string, Rgba>>> = {};
  const uvaBy: Partial<Record<Scheme, Record<string, Rgba>>> = {};
  const hostBy: Partial<Record<Scheme, Record<string, Rgba>>> = {};
  /** The host's backgrounds, resolved in each scheme. */
  const backdropBy: Record<string, Partial<Record<Scheme, Rgba>>> = {};
  /** The mapped host colours, resolved in each scheme. */
  const resolvedBy: Record<string, Partial<Record<Scheme, Rgba>>> = {};
  const lightOnly = transparent && !root.hasAttribute(COLOR_SCHEME_ATTR);
  /** The scheme shown now, measured once. */
  let shown: Scheme | undefined;
  const now = () => (shown ??= currentScheme(doc));
  try {
    for (const [i, scheme] of (['light', 'dark'] as const).entries()) {
      const uva: Record<string, Rgba> = {};
      for (const [name, pair] of Object.entries(UVA)) {
        // Without data-uva-color-scheme the page shows UVA's light colours in either scheme.
        const fallback = parseHex(pair[lightOnly ? 0 : i]!)!;
        // The decorative border is set in dark only: in light its readers keep their own.
        uva[name] =
          name === 'border' && scheme === 'light'
            ? fallback
            : (probe.resolve(`var(${token(name)}, ${pair[lightOnly ? 0 : i]})`, scheme) ??
              fallback);
      }
      const host: Record<string, Rgba> = {};
      for (const key of mapped) {
        const color = probe.resolve(variables[key]!, scheme);
        if (color) (resolvedBy[key] ??= {})[scheme] = color;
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
      if (transparent)
        for (const key of BACKDROPS) {
          const color = variables[key] ? probe.resolve(variables[key], scheme) : null;
          if (color) (backdropBy[key] ??= {})[scheme] = color;
        }
    }
    if (transparent) {
      const keys = Object.keys(backdropBy);
      // The same colours in light and dark: the host sent its current theme only.
      const single =
        keys.length > 0 &&
        keys.every((k) => {
          const { light, dark } = backdropBy[k]!;
          return !!light && !!dark && same(light, dark);
        });
      for (const scheme of ['light', 'dark'] as const) {
        // The host's backgrounds; a see-through one could only be judged on what is behind it.
        let backdrops: [string, Rgba][] = keys
          .map((k) => [`the host's ${k}`, backdropBy[k]![scheme]] as [string, Rgba | undefined])
          .filter((b): b is [string, Rgba] => !!b[1]);
        const seeThrough = backdrops.find(([, c]) => c[3] < 1);
        // None: the computed one, where the page can read it.
        if (!backdrops.length) {
          if (isTop(doc)) {
            const canvas = probe.resolve('Canvas', scheme);
            if (canvas) backdrops = [['the page canvas', canvas]];
          } else if (scheme === now()) {
            const behind = frameBackdrop(doc);
            if (behind) backdrops = [["the frame's backdrop", behind]];
          }
        }
        const reasons = seeThrough
          ? [`${seeThrough[0]} is not opaque, so what shows through cannot be judged`]
          : backdrops.length
            ? transparentFails(scheme, finals[scheme]!, backdrops)
            : [
                'the backdrop is unknown (no host --color-background-* and the frame cannot read its host)',
              ];
        result.transparent[scheme] = !reasons.length;
        // A host that sent only its current theme: nothing to say about the other scheme.
        if (reasons.length && !(single && scheme !== now()))
          result.opaque.push(
            `${PAGE_BACKGROUND} (${scheme}): ${reasons.join('; ')}; painted the opaque surface`,
          );
      }
    }
  } finally {
    probe.done();
  }

  for (const name of Object.keys(UVA)) {
    const [light, dark] = [finals.light![name]!, finals.dark![name]!];
    if (same(light, uvaBy.light![name]!) && same(dark, uvaBy.dark![name]!)) continue;
    // A decorative border only as a pair: in light, each reader otherwise keeps its own.
    if (DECORATIVE.has(name) && !(hostBy.light![name] && hostBy.dark![name])) continue;
    const t = token(name);
    root.style.setProperty(t, `light-dark(${serialize(light)}, ${serialize(dark)})`);
    prev.set.push(t);
  }
  result.applied = [...prev.set];
  if (transparent) {
    const [l, d] = (['light', 'dark'] as const).map((scheme) =>
      result.transparent[scheme] ? 'transparent' : serialize(finals[scheme]!.surface!),
    );
    root.style.setProperty(PAGE_BACKGROUND, `light-dark(${l}, ${d})`);
    prev.set.push(PAGE_BACKGROUND);
  }
  if (!prev.set.length && !root.getAttribute('style')) root.removeAttribute('style');
  // A host that sent only its current theme (the same colours in light and dark): its colours
  // are not judged for the other scheme in the warning (the result still lists them).
  const fixed = (by: Record<string, Partial<Record<Scheme, Rgba>>>) =>
    Object.values(by).every(({ light, dark }) => !!light && !!dark && same(light, dark));
  const quiet =
    Object.keys(resolvedBy).length + Object.keys(backdropBy).length > 0 &&
    fixed(resolvedBy) &&
    fixed(backdropBy);
  const other = quiet ? (now() === 'light' ? '(dark)' : '(light)') : '';
  const warning = [...result.skipped, ...result.opaque]
    .filter((line) => !(quiet && line.includes(` ${other}:`)))
    .join('\n');
  if (warning && warning !== prev.warned)
    console.warn(
      `applyHostStyles: kept UVA's colours (and an opaque surface under data-uva-transparent) where the host's would fail WCAG AA:\n${warning}`,
    );
  prev.warned = warning;
  return result;
}
