// Checks synced data against the LibmapsLibrary shape (src/components/uvalib-floorplan/types.ts)
// before the sync writes it, and in test/libmaps-data.test.mjs for the committed files. Returns a
// list of problems (empty when the data is good).

const KINDS = new Set([
  'room',
  'space',
  'stacks',
  'resource',
  'service',
  'amenity',
  'entrance',
  'stairs',
  'elevator',
  'ramp',
  'restroom',
]);
const ACCENTS = new Set(['study', 'reservable', 'cafe', 'desk', 'stacks', 'accessible']);
const TYPES = new Set(['map', 'space', 'place', 'other', 'holdings']);
const SCHEMES = new Set(['LC', 'SuDoc', 'other']);
const UNMATCHED = new Set(['hotspot', 'stack', 'zone', 'space', 'location']);

/** An attribute value as the sanitiser writes it (in single quotes). */
const escAttr = (s) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isStr = (v) => typeof v === 'string' && v.length > 0;
const isPoint = (p) => Array.isArray(p) && p.length === 2 && p.every(isNum);

/** Problems with a call-number range list. */
function checkRanges(list, where, out) {
  if (!Array.isArray(list)) return out.push(`${where}: callNumbers is not a list`);
  for (const r of list) {
    if (!r || typeof r.from !== 'string') out.push(`${where}: a range without "from"`);
    else if (r.to !== undefined && typeof r.to !== 'string')
      out.push(`${where}: range "to" is not text`);
    if (r?.scheme !== undefined && !SCHEMES.has(r.scheme))
      out.push(`${where}: unknown scheme ${r.scheme}`);
  }
}

/**
 * What is wrong with `lib` as a LibmapsLibrary (an empty list when nothing). Also checks what the
 * component relies on: unique floor and location ids, coordinates inside the floor, one footprint
 * per location, a drawing whose viewBox matches the floor's size and that has every hotspot shape.
 */
export function validateLibrary(lib) {
  const out = [];
  if (!lib || typeof lib !== 'object') return ['not an object'];
  if (!isStr(lib.slug) || !/^[a-z0-9-]+$/.test(lib.slug)) out.push('slug missing or not a-z0-9-');
  if (!isStr(lib.building)) out.push('building missing');
  if (!lib.libcal || !isNum(lib.libcal.mapId) || !isStr(lib.libcal.mapUrl))
    out.push('libcal.mapId/mapUrl missing');
  if (!Array.isArray(lib.unmatched)) out.push('unmatched is not a list');
  if (!Array.isArray(lib.floors) || !lib.floors.length) return [...out, 'no floors'];
  const floorIds = new Set();
  for (const f of lib.floors) {
    const fw = `floor ${f?.id}`;
    if (!isStr(f?.id) || floorIds.has(f.id)) out.push(`${fw}: id missing or repeated`);
    else if (!/^[a-z0-9][a-z0-9-]{0,40}$/.test(f.id) || f.id === 'directory')
      out.push(`${fw}: id is not a module name (a-z0-9-, up to 41, not "directory")`);
    floorIds.add(f?.id);
    if (!isStr(f.label)) out.push(`${fw}: label missing`);
    if (f.shortName !== undefined && !isStr(f.shortName)) out.push(`${fw}: shortName is not text`);
    if (!(f.width > 0) || !(f.height > 0)) out.push(`${fw}: width/height missing`);
    if (f.level !== undefined && !isNum(f.level)) out.push(`${fw}: level is not a number`);
    if (!f.libcal || !isNum(f.libcal.mapId)) out.push(`${fw}: libcal.mapId missing`);
    if (!isStr(f.svg)) out.push(`${fw}: svg missing`);
    else {
      if (!f.svg.startsWith("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 "))
        out.push(`${fw}: svg root`);
      const vb = /viewBox='0 0 ([\d.]+) ([\d.]+)'/.exec(f.svg);
      if (!vb || Number(vb[1]) !== f.width || Number(vb[2]) !== f.height)
        out.push(`${fw}: svg viewBox ≠ width/height`);
      if (
        /<(script|style|foreignObject|image|iframe|a)\b|\son\w+=|style=|javascript:|href=["'](?!#)|url\((?!#)/i.test(
          f.svg,
        )
      )
        out.push(`${fw}: svg has something the sanitiser should have removed`);
    }
    if (!Array.isArray(f.locations)) {
      out.push(`${fw}: locations is not a list`);
      continue;
    }
    const locIds = new Set();
    for (const l of f.locations) {
      const lw = `${fw} location ${l?.id}`;
      if (!isStr(l?.id) || locIds.has(l.id)) out.push(`${lw}: id missing or repeated`);
      locIds.add(l?.id);
      if (!isStr(l.name)) out.push(`${lw}: name missing`);
      if (!KINDS.has(l.kind)) out.push(`${lw}: unknown kind ${l.kind}`);
      if (l.accent !== undefined && !ACCENTS.has(l.accent))
        out.push(`${lw}: unknown accent ${l.accent}`);
      if (!isNum(l.x) || !isNum(l.y)) out.push(`${lw}: x/y missing`);
      else if (l.x < 0 || l.y < 0 || l.x > f.width || l.y > f.height)
        out.push(`${lw}: x/y outside the floor`);
      const shapes = ['box', 'polygon', 'd'].filter((k) => l[k] !== undefined);
      if (shapes.length !== 1) out.push(`${lw}: ${shapes.length} footprints (want exactly one)`);
      if (
        l.box !== undefined &&
        !(Array.isArray(l.box) && l.box.length === 4 && l.box.every(isNum))
      )
        out.push(`${lw}: bad box`);
      if (
        l.polygon !== undefined &&
        !(Array.isArray(l.polygon) && l.polygon.length >= 3 && l.polygon.every(isPoint))
      )
        out.push(`${lw}: bad polygon`);
      if (l.d !== undefined && !/^[MmLlHhVvCcSsQqTtAaZz\d\s,.+-eE]+$/.test(l.d))
        out.push(`${lw}: bad d`);
      if (l.capacity !== undefined && !(Number.isInteger(l.capacity) && l.capacity > 0))
        out.push(`${lw}: bad capacity`);
      if (l.href !== undefined && !/^https:\/\//.test(l.href)) out.push(`${lw}: href is not https`);
      if (l.callNumbers !== undefined) checkRanges(l.callNumbers, lw, out);
      const c = l.libcal;
      if (!c || !TYPES.has(c.type) || !isNum(c.id) || !isStr(c.shape))
        out.push(`${lw}: libcal type/id/shape missing`);
      else if (isStr(f.svg) && !f.svg.includes(` id='${escAttr(c.shape)}'`))
        out.push(`${lw}: shape ${c.shape} not in the drawing`);
    }
  }
  if (
    lib.askAt !== undefined &&
    !lib.floors.some((f) => f.locations?.some((l) => l.id === lib.askAt && l.kind === 'service'))
  )
    out.push(
      `askAt "${lib.askAt}" is no service desk of ${lib.slug} (its LibCal hotspot was removed or redrawn, or is not a desk): set $libraries.${lib.slug}.askAt in scripts/libmaps/labels.json to a desk's location id`,
    );
  for (const u of lib.unmatched ?? []) {
    if (
      !UNMATCHED.has(u?.kind) ||
      !isStr(u.reason) ||
      u.id === undefined ||
      typeof u.name !== 'string'
    )
      out.push(`unmatched entry malformed: ${JSON.stringify(u).slice(0, 80)}`);
    if (u?.floorId !== undefined && !floorIds.has(u.floorId))
      out.push(`unmatched ${u.id}: unknown floorId`);
    if (u?.callNumbers !== undefined) checkRanges(u.callNumbers, `unmatched ${u.id}`, out);
  }
  return out;
}

/** What is wrong with the index (`src/data/libmaps/index.json`) given the libraries. */
export function validateIndex(index, libraries) {
  const out = [];
  if (!index || !Array.isArray(index.libraries)) return ['index has no libraries list'];
  const slugs = index.libraries.map((l) => l.slug);
  const want = libraries.map((l) => l.slug);
  if (slugs.join() !== want.join()) out.push(`index slugs ${slugs.join()} ≠ data ${want.join()}`);
  for (const e of index.libraries) {
    const lib = libraries.find((l) => l.slug === e.slug);
    if (!lib) continue;
    if (e.name !== lib.building) out.push(`${e.slug}: index name ≠ building`);
    if (e.floors.map((f) => f.id).join() !== lib.floors.map((f) => f.id).join())
      out.push(`${e.slug}: index floors differ`);
    for (const f of e.floors)
      if (f.shortName !== lib.floors.find((x) => x.id === f.id)?.shortName)
        out.push(`${e.slug}: index floor ${f.id} shortName ≠ the directory's`);
  }
  if (!Array.isArray(index.unmatched)) out.push('index has no unmatched list');
  return out;
}
