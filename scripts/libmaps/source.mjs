// Parsers for what LibCal's public map pages return (scripts/libmaps-sync.mjs). Each throws a
// clear error when the markup it relies on is missing, so a change on LibCal's side fails the
// sync (and the fixture tests) instead of writing an empty map.

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
export const decodeHtml = (s) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const code = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
const clean = (s) =>
  decodeHtml(s.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();

/** The only origins the sync reads public pages and drawings from. */
export const LIBCAL_ORIGIN = 'https://cal.lib.virginia.edu';
export const CDN_ORIGIN = 'https://d68g328n4ug0e.cloudfront.net';

/**
 * The libraries on the maps landing page (`/maps/search/landing?map=0`, what LibCal's
 * maps.min.js `showLanding()` loads): one card per building map, `{ mapId, hash, name, svgUrl }`.
 */
export function parseLanding(html) {
  const cards = [];
  const re = /<a\s+href="\/map\/([0-9a-f]+)[^"]*"[^>]*\bdata-map="(\d+)"[^>]*>([\s\S]*?)<\/a>/g;
  let m;
  while ((m = re.exec(html))) {
    const heading = /class="[^"]*s-lc-mapcard-heading-text[^"]*"[^>]*>([\s\S]*?)<\/div>/.exec(m[3]);
    const img = /<img[^>]*\bsrc="([^"]+)"/.exec(m[3]);
    const name = heading ? clean(heading[1]) : '';
    if (!name) throw new Error(`maps landing: card for map ${m[2]} has no name`);
    cards.push({ mapId: Number(m[2]), hash: m[1], name, svgUrl: img ? decodeHtml(img[1]) : null });
  }
  if (!cards.length) throw new Error('maps landing: no map cards (LibCal markup changed?)');
  return cards;
}

/**
 * Reads the JSON value assigned to `key:` in an inline script (an object or array literal that
 * LibCal writes with json_encode), with a string-aware bracket scan; never evaluated.
 */
export function readScriptValue(html, key) {
  const at = new RegExp(`\\b${key}\\s*:\\s*`).exec(html);
  if (!at) return undefined;
  const start = at.index + at[0].length;
  const open = html[start];
  if (open !== '{' && open !== '[') throw new Error(`${key}: object or array expected`);
  let depth = 0;
  let inString = false;
  for (let i = start; i < html.length; i++) {
    const c = html[i];
    if (inString) {
      if (c === '\\') i++;
      else if (c === '"') inString = false;
      continue;
    }
    if (c === '"') inString = true;
    else if (c === '{' || c === '[') depth++;
    else if (c === '}' || c === ']') {
      depth--;
      if (depth === 0) return JSON.parse(html.slice(start, i + 1));
    }
  }
  throw new Error(`${key}: unterminated value`);
}

/** LibCal's hotspot types (`data-type` on the map's links). */
export const HOTSPOT_TYPES = { 1: 'map', 2: 'space', 3: 'place', 4: 'other', 5: 'holdings' };

/**
 * One map's fragment (`/maps/search/landing?map={id}`): its drawing's URL and its hotspots
 * (`springyAjax.associationsByShapeId`: the svg element id → { type, id, name }), in the page's
 * tab order, as `{ mapId, svgUrl, hotspots: [{ shape, type, id, name }] }`.
 */
export function parseMapFragment(html) {
  const img = /<img[^>]*\bid="s-lc-map-svg"[^>]*>/.exec(html);
  const src = img && /\bsrc="([^"]+)"/.exec(img[0]);
  if (!src) throw new Error('map fragment: no #s-lc-map-svg image (LibCal markup changed?)');
  const mapId = Number(/\bmapId\s*:\s*(\d+)/.exec(html)?.[1]);
  const assoc = readScriptValue(html, 'associationsByShapeId');
  if (assoc === undefined)
    throw new Error('map fragment: no associationsByShapeId (LibCal markup changed?)');
  const order = readScriptValue(html, 'shapeIdsInTabOrder') ?? [];
  // json_encode writes an empty object as [].
  const byShape = Array.isArray(assoc) ? {} : assoc;
  const shapes = [
    ...order.filter((s) => s in byShape),
    ...Object.keys(byShape).filter((s) => !order.includes(s)),
  ];
  const hotspots = shapes.map((shape) => {
    const a = byShape[shape];
    if (!a || !Number.isInteger(a.type) || !Number.isInteger(a.id))
      throw new Error(`map fragment: hotspot ${shape} has no type or id`);
    return { shape, type: a.type, id: a.id, name: typeof a.name === 'string' ? a.name.trim() : '' };
  });
  return { mapId: Number.isFinite(mapId) ? mapId : null, svgUrl: decodeHtml(src[1]), hotspots };
}

/**
 * A hotspot's info box (`/maps/hover/{type}/{id}`, JSON `{ html }`): `{ title, description, href }`.
 * The description is plain text; `href` the first http(s) link in it, resolved against LibCal.
 */
export function parseHover(json) {
  const data = typeof json === 'string' ? JSON.parse(json) : json;
  const html = typeof data?.html === 'string' ? data.html : '';
  if (!html) return { title: '', description: '', href: '' };
  const title = /<h2[^>]*class="modal-title"[^>]*>([\s\S]*?)(?:<small|<\/h2>)/.exec(html);
  const body = /<div class="modal-body">([\s\S]*?)<div class="s-lc-map-directions-details"/.exec(
    html,
  );
  let bodyHtml = body ? body[1] : '';
  // The "Directions" heading of a space's info box is a label, not description.
  bodyHtml = bodyHtml.replace(/<h2[^>]*>[\s\S]*?<\/h2>/g, ' ').replace(/<img[^>]*>/g, ' ');
  bodyHtml = bodyHtml.replace(/<p class="mt-4 s-lc-map-hover-link[\s\S]*$/, ' ');
  let href = '';
  for (const [, h] of bodyHtml.matchAll(/<a\s[^>]*href="([^"]+)"/g)) {
    try {
      const u = new URL(decodeHtml(h), LIBCAL_ORIGIN);
      if (u.protocol === 'https:' || u.protocol === 'http:') {
        href = u.href;
        break;
      }
    } catch {
      /* not a URL */
    }
  }
  return {
    title: title ? clean(title[1]) : '',
    description: clean(bodyHtml.replace(/<\/(p|li|div)>/g, ' ')),
    href,
  };
}
