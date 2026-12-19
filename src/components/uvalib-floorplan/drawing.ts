/**
 * A floor's drawing (`FloorplanFloor.svg`, LibCal's map sanitised at sync time) drawn inline.
 *
 * Defence in depth, at run time: the markup is parsed with DOMParser as XML (inert: nothing in it
 * runs or loads) and never given to innerHTML. A drawing with anything active or external in it
 * is refused whole (a DOCTYPE or entity, a script, foreign object, image, link, `<use>`, style
 * sheet or animation, an `on…` handler, any `href`, a `style` attribute or any `url()`); every
 * other drawing is rebuilt element by element from an allowlist (shapes and groups, geometry and
 * presentation attributes), so nothing else reaches the page. The drawing's `id`s (LibCal's
 * hotspot shapes, the same on every floor) become `data-shape`: no id from a drawing is ever in
 * the page, so a floor drawn twice (the 3D overview and the floor view) clashes with nothing.
 * A hotspot's `data-role` (for the theme, drawing-theme.ts) comes only from the floor's places,
 * never from the drawing.
 */

import type { FloorplanLocation } from './types.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

/** The elements a drawing may have (all the synced drawings use). */
const ELEMENTS = new Set(['g', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon']);

/** Elements that make a drawing refused: active, external or styling content. */
const REFUSED = new Set([
  'script',
  'foreignobject',
  'iframe',
  'image',
  'use',
  'a',
  'style',
  'animate',
  'animatemotion',
  'animatetransform',
  'set',
  'feimage',
  'object',
  'embed',
  'link',
  'meta',
  'audio',
  'video',
]);

/** Geometry and presentation attributes, each with the grammar its value must have. */
// Each has one way to match a value (no backtracking blow-up on a long, bad one).
const NUM = /^-?(?:\d+(?:\.\d*)?|\.\d+)(?:e-?\d+)?$/i;
const NUMS = /^[-\d.eE,\s]*$/;
const PATH = /^[MmLlHhVvCcSsQqTtAaZz\d\s,.eE+-]*$/;
const TRANSFORM =
  /^\s*(?:(?:matrix|translate|scale|rotate|skewX|skewY)\([-\d.eE, ]*\)(?:[ ,]+(?=[a-z])|\s*$))*$/;
const PAINT = /^(?:none|#[0-9a-f]{3,8}|[a-z]{3,20}|rgba?\([\d.,\s%]+\))$/i;
const KEYWORD = /^[a-z-]{1,20}$/i;

const ATTRIBUTES: Record<string, RegExp> = {
  x: NUM,
  y: NUM,
  width: NUM,
  height: NUM,
  cx: NUM,
  cy: NUM,
  r: NUM,
  rx: NUM,
  ry: NUM,
  x1: NUM,
  y1: NUM,
  x2: NUM,
  y2: NUM,
  d: PATH,
  points: NUMS,
  transform: TRANSFORM,
  fill: PAINT,
  stroke: PAINT,
  'fill-opacity': NUM,
  'stroke-opacity': NUM,
  opacity: NUM,
  'stroke-width': NUM,
  'stroke-miterlimit': NUM,
  'stroke-dasharray': /^(?:none|[-\d.eE,\s]*)$/,
  'stroke-dashoffset': NUM,
  'stroke-linecap': KEYWORD,
  'stroke-linejoin': KEYWORD,
  'fill-rule': KEYWORD,
  'clip-rule': KEYWORD,
};

/**
 * The inherited presentation values every drawing is drawn under (the SVG initial values), as
 * the sync assumes when it leaves out what an element would inherit anyway.
 */
export const DRAWING_DEFAULTS: Readonly<Record<string, string>> = {
  fill: '#000',
  'fill-opacity': '1',
  'fill-rule': 'nonzero',
  stroke: 'none',
  'stroke-width': '1',
  'stroke-opacity': '1',
  'stroke-linecap': 'butt',
  'stroke-linejoin': 'miter',
  'stroke-miterlimit': '4',
  'stroke-dasharray': 'none',
  'stroke-dashoffset': '0',
  'clip-rule': 'nonzero',
};

/** The largest drawing accepted (the largest synced one is about 61 KB). */
const MAX_LENGTH = 2_000_000;

/** Why a drawing was refused (for the console), or `''` when it may be drawn. */
export function drawingProblem(markup: string): string {
  if (typeof markup !== 'string' || !markup.trim()) return 'it is empty';
  if (markup.length > MAX_LENGTH) return 'it is too large';
  if (/<!(?:DOCTYPE|ENTITY)/i.test(markup)) return 'it has a DOCTYPE or entity';
  return '';
}

/**
 * The drawing parsed and rebuilt from the allowlist, as a detached `<g>` in `doc` (clone it for
 * each use), or `null` with a console warning when it is refused.
 */
export function buildDrawing(markup: string, doc: Document): SVGGElement | null {
  const refuse = (why: string) => {
    console.warn(`uvalib-floorplan: a floor drawing was not drawn: ${why}.`);
    return null;
  };
  const problem = drawingProblem(markup);
  if (problem) return refuse(problem);
  const parsed = new DOMParser().parseFromString(markup, 'image/svg+xml');
  // Chromium and WebKit put the error inside the result, Firefox makes it the root.
  if (parsed.getElementsByTagNameNS('*', 'parsererror').length) return refuse('it does not parse');
  const svgRoot = parsed.documentElement;
  if (svgRoot.namespaceURI !== SVG_NS || svgRoot.localName !== 'svg') {
    return refuse('it is not an SVG drawing');
  }
  for (const el of [svgRoot, ...svgRoot.querySelectorAll('*')]) {
    if (REFUSED.has(el.localName.toLowerCase())) return refuse(`it has a <${el.localName}>`);
    for (const a of el.attributes) {
      const name = a.name.toLowerCase();
      if (name.startsWith('on')) return refuse('it has an event handler');
      if (name === 'style' || name.endsWith('href')) return refuse(`it has a ${a.name} attribute`);
      if (/url\s*\(|javascript:|expression\s*\(/i.test(a.value)) {
        return refuse('it refers to something outside it');
      }
    }
  }
  const out = doc.createElementNS(SVG_NS, 'g');
  // The values the synced drawings leave out (scripts/libmaps/svg.mjs, DRAWING_DEFAULTS): nothing
  // in a drawing inherits from the page around it.
  for (const [name, value] of Object.entries(DRAWING_DEFAULTS)) out.setAttribute(name, value);
  const copy = (from: Element, to: Element) => {
    for (const child of from.children) {
      if (child.namespaceURI !== SVG_NS || !ELEMENTS.has(child.localName)) continue;
      const el = doc.createElementNS(SVG_NS, child.localName);
      for (const a of child.attributes) {
        if (a.namespaceURI) continue;
        if (a.name === 'id') {
          if (/^[\w.:-]{1,100}$/.test(a.value)) el.setAttribute('data-shape', a.value);
          continue;
        }
        const grammar = ATTRIBUTES[a.name];
        const value = a.value.trim();
        // Numbers and keywords are short; only path data and point lists are long.
        const max = grammar === PATH || grammar === NUMS ? 200_000 : 400;
        if (grammar && value.length <= max && grammar.test(value)) el.setAttribute(a.name, value);
      }
      copy(child, el);
      to.append(el);
    }
  };
  copy(svgRoot, out);
  return out;
}

/** Each floor's rebuilt drawing, once per markup string and document. */
const built = new Map<string, WeakMap<Document, SVGGElement | null>>();

/**
 * A fresh copy of `markup`'s drawing for `doc` (built once, then cloned), or `null` when it is
 * refused. Up to 24 drawings are kept (six libraries have 20 floors).
 */
export function drawingFor(markup: string, doc: Document): SVGGElement | null {
  let perDoc = built.get(markup);
  if (!perDoc) {
    perDoc = new WeakMap();
    built.set(markup, perDoc);
    if (built.size > 24) built.delete(built.keys().next().value!);
  }
  if (!perDoc.has(doc)) perDoc.set(doc, buildDrawing(markup, doc));
  const master = perDoc.get(doc);
  return master ? (master.cloneNode(true) as SVGGElement) : null;
}

/** A hotspot's role in the theme (drawing-theme.ts). */
export type DrawingRole =
  'bookable' | 'stacks' | 'place' | 'study' | 'service' | 'resource' | 'entrance';

/** By LibCal's own hotspot type. */
const BY_TYPE = new Map<string, DrawingRole>([
  ['space', 'bookable'],
  ['holdings', 'stacks'],
  ['place', 'place'],
]);
/**
 * An `other` hotspot by its kind: only the kinds the sync's named rules give
 * (scripts/libmaps/convert.mjs). Its fallbacks, a room by its number and a point of interest,
 * are guesses, so a `room` or `amenity` has no role.
 */
const BY_KIND = new Map<string, DrawingRole>([
  ['space', 'study'],
  ['service', 'service'],
  ['resource', 'resource'],
  ['entrance', 'entrance'],
]);

/** A place's role, from its LibCal hotspot; `undefined` for a place without one, or unsure. */
export function drawingRole(loc: FloorplanLocation): DrawingRole | undefined {
  const type = loc.libcal?.type;
  return type === 'other' ? BY_KIND.get(loc.kind) : type ? BY_TYPE.get(type) : undefined;
}

/**
 * Marks the hotspot shapes of `g` (a copy from `drawingFor`) with their place's role, as
 * `data-role`. A shape with no place, in the drawing more than once, or claimed by places with
 * different roles (or one without) is left plain. Returns how many were marked.
 */
export function markDrawingRoles(g: Element, locations: readonly FloorplanLocation[]): number {
  const roles = new Map<string, DrawingRole | null>();
  for (const loc of locations) {
    const shape = loc.libcal?.shape;
    if (typeof shape !== 'string') continue;
    const role = drawingRole(loc) ?? null;
    roles.set(shape, roles.has(shape) && roles.get(shape) !== role ? null : role);
  }
  const shapes = new Map<string, Element | null>();
  for (const el of g.querySelectorAll('[data-shape]')) {
    const shape = el.getAttribute('data-shape')!;
    shapes.set(shape, shapes.has(shape) ? null : el);
  }
  let marked = 0;
  for (const [shape, el] of shapes) {
    const role = roles.get(shape);
    if (role && el) {
      el.setAttribute('data-role', role);
      marked += 1;
    }
  }
  return marked;
}
