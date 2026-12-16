// The converter of scripts/libmaps-sync.mjs: LibCal's raw pages, drawings and API answers (what
// collect.mjs gathers) → one LibmapsLibrary per library (src/components/uvalib-floorplan/types.ts)
// plus an index, with everything that did not join listed in `unmatched`. Pure: no network.
import {
  HOTSPOT_TYPES,
  LIBCAL_ORIGIN,
  parseHover,
  parseLanding,
  parseMapFragment,
} from './source.mjs';
import { readFileSync } from 'node:fs';
import { hotspotGeometry, parseXml, sanitizeSvg } from './svg.mjs';

/**
 * The reviewed names for hotspots LibCal names only by shape id (scripts/libmaps/labels.json):
 * `{ [slug]: { [floorId]: { [shape]: name } } }`. Its `$libraries` section holds what is set per
 * library: `{ [slug]: { askAt, shortNames: { [floorId]: name } } }`: the location id of the desk
 * to send people to when the plans can't place a call number (issue #98), and the floors' short
 * names where the one made from the label is wrong (issue #99).
 */
export const LABELS = JSON.parse(readFileSync(new URL('./labels.json', import.meta.url), 'utf8'));

/** Module names for the libraries we know; any other library gets a slug from its name. */
export const SLUGS = {
  'Clemons Library': 'clemons',
  'Shannon Library': 'shannon',
  'Brown Science & Engineering Library (Clark Hall)': 'brown',
  'Fine Arts Library': 'fine-arts',
  'Music Library': 'music',
  'Harrison/Small': 'harrison-small',
};

export const slugify = (s) =>
  s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export const librarySlug = (name) =>
  SLUGS[name] ?? slugify(name.replace(/\(.*?\)/g, '').replace(/\blibrary\b/gi, ''));

/** Lower case, letters and digits only, single spaces. */
export const normalize = (s) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** A name without the library's own words ("First floor - Shannon" → "first floor"). */
const withoutLibrary = (s, libraryWords) =>
  normalize(s)
    .split(' ')
    .filter((w) => !libraryWords.has(w))
    .join(' ');

/** An ALL-CAPS word ("RMC") keeps its case in a short name. */
const ACRONYM = /^[A-Z][A-Z0-9&]+$/;
const lowerWord = (w) => (ACRONYM.test(w) ? w : w.toLowerCase());

/**
 * A floor's name for a sentence, without the library's name (issue #99): "Fourth floor - Shannon"
 * → "Fourth floor", "Harrison/Small lower level" → "Lower level", "Fourth Floor - Main Level -
 * Clemons" → "Fourth floor (main level)", "Third Floor - RMC" → "Third floor (RMC)". Sentence
 * case: the first letter capital, the other words lower case unless ALL CAPS. The label itself
 * when nothing is left.
 */
export function floorShortName(label, libraryWords) {
  const own = (t) => {
    const n = normalize(t);
    return Boolean(n) && n.split(' ').every((w) => libraryWords.has(w));
  };
  const parts = String(label ?? '')
    .split(/\s+-\s+/)
    .map((seg) => {
      const t = seg.trim().split(/\s+/).filter(Boolean);
      while (t.length && own(t[0])) t.shift();
      while (t.length && own(t.at(-1))) t.pop();
      return t;
    })
    .filter((t) => t.length);
  if (!parts.length) return String(label ?? '').trim();
  const [first, ...rest] = parts;
  const head = first.map((w, i) =>
    i === 0 ? (ACRONYM.test(w) ? w : w[0].toUpperCase() + w.slice(1).toLowerCase()) : lowerWord(w),
  );
  return [head.join(' '), ...rest.map((t) => `(${t.map(lowerWord).join(' ')})`)].join(' ');
}

const ORDINALS = {
  first: 1,
  second: 2,
  third: 3,
  fourth: 4,
  fifth: 5,
  sixth: 6,
  seventh: 7,
  eighth: 8,
  ninth: 9,
  '1st': 1,
  '2nd': 2,
  '3rd': 3,
  '4th': 4,
  '5th': 5,
  '6th': 6,
};
/** Words that place a floor without a number (Brown: ground < intermediate < main). */
const LEVEL_WORDS = [
  [/\b(basement|ground|lower)\b/, 0, 'L'],
  [/\bintermediate\b/, 0.5, 'I'],
  [/\bstreet\b/, 1, 'S'],
  [/\b(main|entrance)\b/, 1, 'M'],
  [/\bmezzanine\b/, 1.5, 'M'],
  [/\bupper\b/, 2, 'U'],
];

/**
 * A floor's level (for ordering, bottom = lowest) and short label, from its name ("Fourth Floor"
 * → 4, "4"), else words ("Lower Level" → 0, "L"; "Mezzanine" → 1.5, "M"), else the digit or
 * letter that ends its shape id on the building map ("clemons_2" → 2). `null` level when none.
 */
export function floorLevel(name, shape) {
  const n = normalize(name);
  for (const w of n.split(' '))
    if (ORDINALS[w]) return { level: ORDINALS[w], shortLabel: String(ORDINALS[w]) };
  const digit = /\b(\d+)(st|nd|rd|th)?\s+floor\b/.exec(n);
  if (digit) return { level: Number(digit[1]), shortLabel: digit[1] };
  for (const [re, level, short] of LEVEL_WORDS) {
    if (re.test(n)) {
      // "Main" alone is only the main level; "Fourth Floor - Main Level" took its number above.
      return { level, shortLabel: short };
    }
  }
  const suffix = /_([0-9]+|[a-z])$/i.exec(shape ?? '');
  if (suffix) {
    const s = suffix[1];
    if (/^\d+$/.test(s)) return { level: Number(s), shortLabel: s };
    return { level: null, shortLabel: s.toUpperCase() };
  }
  return { level: null, shortLabel: undefined };
}

// ---------------------------------------------------------------------------------------------
// "Other" hotspots: LibCal names most of them by their shape id ("printer_4", "ss_418b_4"), so
// their kind and label come from the id's words (and, failing that, their description).

const OTHER = [
  [/^charg/, 'resource', 'Charging lockers'],
  [/^computers?\b/, 'resource', 'Computers'],
  [/^printers?\b/, 'resource', 'Printers and copiers'],
  [/^scanners?\b/, 'resource', 'Scanners'],
  [/^info\b/, 'service', 'Service and information desk', 'desk'],
  [/^con+ector\b/, 'entrance', 'Connector'],
  [/^lactation\b/, 'room', 'Lactation room'],
  [/^saxbys\b/, 'amenity', 'Saxbys', 'cafe'],
  [/\bclassroom\b/, 'room', 'Classroom'],
  [/^grad lounge\b/, 'room', 'Graduate student lounge', 'study'],
  [/^makerspace\b/, 'room', 'Makerspace'],
  [/^lab 3d\b/, 'room', '3D Printing Studio'],
  [/\bexhibit\b/, 'amenity', 'Exhibition'],
  [/\bgallery\b/, 'amenity', 'Gallery'],
  [/^rs aud\b/, 'room', 'Auditorium'],
  [/^rs video\b/, 'room', 'Video Studio'],
  [/^rs workstations\b/, 'resource', 'Media workstations'],
  [/\bcarrels\b/, 'space', 'Carrels', 'study'],
  [/^seating\b/, 'space', 'Seating', 'study'],
  [/^(ss|rs)\b/, 'space', 'Study space', 'study'],
];
/** Description words for hotspots whose id says nothing (Inkscape's "rect85", "ellipse117"). */
const BY_DESCRIPTION = [
  [/^printers\b/i, 'resource', 'Printers and copiers'],
  [/^scanners\b/i, 'resource', 'Scanners'],
  [/^charging lockers\b/i, 'resource', 'Charging lockers'],
  [/\bstudy carrels\b/i, 'space', 'Carrels', 'study'],
  [/\b(study|tables)\b/i, 'space', 'Study space', 'study'],
];

/** The words of a shape id: Illustrator escapes decoded, the floor suffix dropped. */
export function shapeWords(shape) {
  return shape
    .replace(/_x([0-9a-f]{2})_/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .toLowerCase()
    .replace(/-\d\d-[a-z]+(-[a-z]+)?$/, '') // "408-04-shannon"
    .replace(/_[0-9a-z]{1,2}$/, '') // "_4", "_g", "_3a"
    .replace(/[_\s-]+/g, ' ')
    .trim();
}

/**
 * Labels made from a shape id that say only what sort of place it is ("Study space 2", "Study
 * space (center)", "Seating 1"): a reader can't tell one from another. Labels of a known kind
 * ("Printers and copiers", "Classroom 223") are real names.
 */
export const GENERIC = /^(Study space|Seating|Carrels|Point of interest|Room)\b(?! \d{3})/;

/** Kind, label and accent of an "other" hotspot from its id (and description). */
export function describeOther(shape, description = '') {
  let words = shapeWords(shape);
  // Inkscape's own ids ("rect85", "ellipse117") say nothing: the description decides.
  if (/^(rect|ellipse|circle|path|polygon|polyline|g)\d+$/.test(words)) words = '';
  // "ss1", "rs2", "computer2": a trailing digit on the first word is an index.
  let index = '';
  words = words.replace(/^([a-z]+?)(\d+)\b/, (_, w, d) => ((index = d), w));
  const room = /\b(\d{3}[a-z]?(?: \d{3})*)\b/.exec(words)?.[1];
  let rule = words ? OTHER.find(([re]) => re.test(words)) : undefined;
  if (!rule || !words) {
    const byDesc = BY_DESCRIPTION.find(([re]) => re.test(description));
    if (byDesc) rule = byDesc;
    else if (room) rule = [null, 'room', 'Room'];
    else if (!rule) rule = [null, 'amenity', 'Point of interest'];
  }
  const [re, kind, base, accent] = rule;
  let label = base;
  if (room) label += ` ${room.toUpperCase().replace(/ /g, '/')}`;
  else if (re && kind === 'space') {
    // What is left after the rule's own words: "ss math" → "math"; "ss a" → "A".
    const rest = words
      .replace(re, '')
      .replace(/\b(ss|rs)\b/g, '')
      .trim();
    if (/^[a-z]$/.test(rest)) index = rest.toUpperCase();
    else if (rest) label += ` (${rest})`;
  }
  if (index && !room) label += ` ${index}`;
  return { kind, label, accent };
}

// ---------------------------------------------------------------------------------------------

const SCHEMES = { 'Library of Congress': 'LC', SuDoc: 'SuDoc' };
const rangeOf = (r) => ({
  from: String(r.start ?? '').trim(),
  ...(r.end && r.end !== r.start ? { to: String(r.end).trim() } : {}),
  scheme: SCHEMES[r.type] ?? 'other',
  ...(r.collection ? { collection: r.collection } : {}),
});
const rangeKey = (r) => [r.from, r.to ?? '', r.scheme, r.collection ?? ''].join('|');

/** A location's footprint: only one of polygon / d / box (the component prefers box). */
const footprint = (g) => ({
  x: g.x,
  y: g.y,
  ...(g.polygon ? { polygon: g.polygon } : g.d ? { d: g.d } : { box: g.box ?? g.bounds }),
});

/**
 * Converts the raw collection into `{ libraries: [LibmapsLibrary], index, unmatched, report,
 * names }`. `unmatched` here is what belongs to no library (an API location without a map); each
 * library has its own. `report` is a list of lines for the sync's output. `names` says where each
 * "other" hotspot's name came from (`libcal`; `label`: the `labels` table; `kind`: a real name
 * made from its shape id, "Printers and copiers"; `shape`: a generic one, "Study space 2") and
 * which labels matched no hotspot, for the data report.
 */
export function convert(raw, { labels = LABELS } = {}) {
  const names = { hotspots: [], unusedLabels: [] };
  const perLibrary = labels?.$libraries ?? {};
  // labels.json lines that name a library or floor LibCal no longer has (the sync fails on them).
  const problems = [];
  const usedLabels = new Set();
  const cards = parseLanding(raw.landing);
  const report = [];
  const globalUnmatched = [];
  const api = raw.api ?? {};
  const locations = api.locations ?? [];
  const collections = new Map((api.collections ?? []).map((c) => [c.id, c.name]));
  const places = new Map((api.places ?? []).map((p) => [p.id, p]));
  const spaceLocations = new Map((api.spaceLocations ?? []).map((l) => [l.lid, l]));
  const categoryOf = new Map(); // item id → { cid, name, lid }
  const catLocation = new Map();
  for (const l of api.spaceCategories ?? [])
    for (const c of l.categories ?? []) catLocation.set(c.cid, { lid: l.lid, public: c.public });
  for (const c of api.categories ?? [])
    for (const id of c.items ?? [])
      if (!categoryOf.has(id))
        categoryOf.set(id, {
          cid: c.cid,
          name: c.name,
          lid: catLocation.get(c.cid)?.lid,
          public: c.public,
        });
  const items = new Map((api.items ?? []).map((i) => [i.id, i]));
  const usedLocations = new Set();
  const placedSpaces = new Set();
  const libraries = [];

  for (const card of cards) {
    const slug = librarySlug(card.name);
    const libraryWords = new Set([...normalize(card.name).split(' '), 'library', 'and']);
    const unmatched = [];
    const building = raw.maps[card.mapId];
    if (!building) throw new Error(`no map ${card.mapId} (${card.name}) in the collection`);
    const buildingMap = parseMapFragment(building.fragment);
    const apiLocation = locations.find((l) => normalize(l.name) === normalize(card.name));
    if (apiLocation) usedLocations.add(apiLocation.id);
    const zones = apiLocation?.zones ?? [];
    const stacks = apiLocation ? (api.stacks?.[apiLocation.id] ?? []) : [];
    const zoneFloor = new Map(); // zone id → floor id
    const floors = [];
    const floorIds = new Set();
    const spaceLids = new Set();

    const floorLinks = buildingMap.hotspots.filter((h) => h.type === 1);
    for (const other of buildingMap.hotspots.filter((h) => h.type !== 1)) {
      // Hotspots on the building drawing itself (Brown and Fine Arts mark rooms there): placed
      // on a floor only if that floor's map has them too; checked once all floors are read.
      unmatched.push({
        kind: 'hotspot',
        reason: 'on the building map',
        id: other.id,
        name: other.name || other.shape,
        type: HOTSPOT_TYPES[other.type] ?? String(other.type),
      });
    }
    if (!floorLinks.length)
      throw new Error(`${card.name}: the building map links to no floor maps`);

    for (const link of floorLinks) {
      const entry = raw.maps[link.id];
      if (!entry?.svg) throw new Error(`${card.name}: floor map ${link.id} was not collected`);
      const frag = parseMapFragment(entry.fragment);
      const doc = parseXml(entry.svg);
      const keepIds = new Set(frag.hotspots.map((h) => h.shape));
      const clean = sanitizeSvg(doc, { keepIds });
      for (const w of new Set(clean.warnings)) report.push(`  ${slug} ${link.name}: ${w}`);
      const { level, shortLabel } = floorLevel(link.name, link.shape);
      let id = slugify(withoutLibrary(link.name, libraryWords)) || `map-${link.id}`;
      while (floorIds.has(id)) id += '-2';
      floorIds.add(id);

      // Zones: the same name (primary), or the same name without the library's words.
      const exact = zones.filter((z) => normalize(z.name) === normalize(link.name));
      const loose = zones.filter(
        (z) =>
          !exact.includes(z) &&
          withoutLibrary(z.name, libraryWords) === withoutLibrary(link.name, libraryWords),
      );
      const floorZones = [...exact, ...loose];
      for (const z of floorZones) zoneFloor.set(z.id, id);

      // This floor's stacks: duplicates (same name and ranges, from a second zone) set aside.
      const seen = new Map();
      const floorStacks = [];
      for (const z of floorZones)
        for (const s of stacks.filter((st) => st.zone_id === z.id)) {
          const ranges = (s.ranges ?? []).map(rangeOf);
          const key = `${normalize(s.name)}#${ranges.map(rangeKey).sort().join(',')}`;
          if (seen.has(key)) {
            unmatched.push({
              kind: 'stack',
              reason: `duplicate of stack ${seen.get(key)} (same name and ranges, zone ${s.zone})`,
              id: s.id,
              name: s.name,
              floorId: id,
            });
            continue;
          }
          seen.set(key, s.id);
          floorStacks.push({ ...s, ranges });
        }

      const locs = [];
      const usedStacks = new Set();
      for (const h of frag.hotspots) {
        const type = HOTSPOT_TYPES[h.type] ?? 'other';
        if (type === 'map') {
          unmatched.push({
            kind: 'hotspot',
            reason: `links to map ${h.id} from a floor`,
            id: h.id,
            name: h.name,
            floorId: id,
          });
          continue;
        }
        const g = hotspotGeometry(doc, h.shape);
        if (!g) {
          unmatched.push({
            kind: 'hotspot',
            reason: `no shape "${h.shape}" in the floor drawing`,
            id: h.id,
            name: h.name || h.shape,
            floorId: id,
          });
          continue;
        }
        const hover = entry.hovers?.[h.shape] ? parseHover(entry.hovers[h.shape]) : null;
        const libcal = { type, id: h.id, shape: h.shape, ...(h.name ? { name: h.name } : {}) };
        let loc;
        if (type === 'space') {
          const item = items.get(h.id);
          const cat = categoryOf.get(h.id);
          if (!item) {
            unmatched.push({
              kind: 'hotspot',
              reason: 'space not in the Spaces API (removed, or not public)',
              id: h.id,
              name: h.name,
              floorId: id,
            });
          }
          placedSpaces.add(h.id);
          if (cat?.lid) spaceLids.add(cat.lid);
          loc = {
            id: `space-${h.id}`,
            name: (item?.name ?? h.name).trim() || h.shape,
            kind: 'space',
            accent: 'reservable',
            reservable: true,
            ...(Number.isInteger(item?.capacity) && item.capacity > 0
              ? { capacity: item.capacity }
              : {}),
            href: `${LIBCAL_ORIGIN}/space/${h.id}`,
            libcal: {
              ...libcal,
              ...(cat ? { categoryId: cat.cid, category: cat.name } : {}),
              ...(cat?.lid
                ? { locationId: cat.lid, location: spaceLocations.get(cat.lid)?.name }
                : {}),
            },
          };
        } else if (type === 'holdings') {
          const want = normalize(h.name || hover?.title);
          const matched = floorStacks.filter((s) => normalize(s.name) === want);
          const ranges = [];
          for (const s of matched) {
            usedStacks.add(s.id);
            for (const r of s.ranges)
              if (!ranges.some((x) => rangeKey(x) === rangeKey(r))) ranges.push(r);
          }
          if (!matched.length)
            unmatched.push({
              kind: 'hotspot',
              reason: 'holdings hotspot with no stack of that name on the floor',
              id: h.id,
              name: h.name,
              floorId: id,
            });
          for (const r of ranges)
            if (r.collection && ![...collections.values()].includes(r.collection))
              report.push(`  ${slug}: collection "${r.collection}" is not in /libmaps/collections`);
          loc = {
            id: `stack-${h.id}`,
            name: h.name || hover?.title || h.shape,
            kind: 'stacks',
            accent: 'stacks',
            ...(ranges.length ? { callNumbers: ranges } : {}),
            libcal: {
              ...libcal,
              ...(matched.length ? { stackIds: matched.map((s) => s.id) } : {}),
            },
          };
        } else if (type === 'place') {
          const place = places.get(h.id);
          if (!place)
            unmatched.push({
              kind: 'hotspot',
              reason: 'place not in /libmaps/places',
              id: h.id,
              name: h.name,
              floorId: id,
            });
          loc = {
            id: `place-${h.id}`,
            name: place?.name ?? h.name ?? h.shape,
            kind: 'amenity',
            ...(hover?.description ? { description: hover.description } : {}),
            libcal,
          };
        } else {
          const d = describeOther(h.shape, hover?.description ?? '');
          const named = h.name && h.name !== h.shape && !/^[\w-]+_\w+$/.test(h.name);
          const floorLabels = labels?.[slug]?.[id];
          const label =
            floorLabels && Object.hasOwn(floorLabels, h.shape) ? floorLabels[h.shape] : undefined;
          if (label && !named) usedLabels.add(`${slug}/${id}/${h.shape}`);
          names.hotspots.push({
            slug,
            floorId: id,
            id: h.id,
            shape: h.shape,
            from: named ? 'libcal' : label ? 'label' : GENERIC.test(d.label) ? 'shape' : 'kind',
          });
          loc = {
            id: `hotspot-${h.id}`,
            name: named ? h.name : (label ?? d.label),
            kind: d.kind,
            ...(d.accent ? { accent: d.accent } : {}),
            libcal,
          };
          if (hover?.description) loc.description = hover.description;
          if (hover?.href) loc.href = hover.href;
        }
        if (hover?.description && type !== 'holdings' && !loc.description)
          loc.description = hover.description;
        locs.push({ ...loc, ...footprint(g) });
      }
      for (const s of floorStacks)
        if (!usedStacks.has(s.id))
          unmatched.push({
            kind: 'stack',
            reason: 'no holdings hotspot of that name on the floor map',
            id: s.id,
            name: s.name,
            floorId: id,
            callNumbers: s.ranges,
          });
      // Same names on one floor ("Printers and copiers" twice) get a number each.
      const counts = new Map();
      for (const l of locs) counts.set(l.name, (counts.get(l.name) ?? 0) + 1);
      const seenNames = new Map();
      for (const l of locs)
        if (counts.get(l.name) > 1) {
          const k = (seenNames.get(l.name) ?? 0) + 1;
          seenNames.set(l.name, k);
          l.name = `${l.name} ${k}`;
        }

      const shortNames = perLibrary[slug]?.shortNames ?? {};
      floors.push({
        id,
        label: link.name,
        shortName: Object.hasOwn(shortNames, id)
          ? shortNames[id]
          : floorShortName(link.name, libraryWords),
        ...(shortLabel ? { shortLabel } : {}),
        ...(level !== null ? { level } : {}),
        width: clean.width,
        height: clean.height,
        northAngle: null,
        imageAlt: `Floor plan: ${link.name}, ${card.name}`,
        svg: clean.svg,
        locations: locs,
        libcal: {
          mapId: link.id,
          name: link.name,
          ...(floorZones.length ? { zoneIds: floorZones.map((z) => z.id) } : {}),
          svgUrl: new URL(frag.svgUrl, LIBCAL_ORIGIN).href,
        },
      });
    }

    // Building-map hotspots that a floor has too are placed; the rest stay unmatched.
    const placedIds = new Set(
      floors.flatMap((f) => f.locations.map((l) => `${l.libcal.type}:${l.libcal.id}`)),
    );
    for (let k = unmatched.length - 1; k >= 0; k--) {
      const u = unmatched[k];
      if (u.reason === 'on the building map') {
        if (placedIds.has(`${u.type}:${u.id}`)) unmatched.splice(k, 1);
        else u.reason = 'on the building map only (no floor map has it)';
      }
      delete u.type;
    }
    for (const z of zones)
      if (!zoneFloor.has(z.id))
        unmatched.push({
          kind: 'zone',
          reason: 'no floor map of that name',
          id: z.id,
          name: z.name,
        });
    for (const s of stacks)
      if (!zoneFloor.has(s.zone_id))
        unmatched.push({
          kind: 'stack',
          reason: `its zone (${s.zone}) has no floor map`,
          id: s.id,
          name: s.name,
          callNumbers: (s.ranges ?? []).map(rangeOf),
        });

    // Floors bottom to top: by level where known, else as the building map lists them.
    const order = floors.map((f, i) => ({ f, i }));
    order.sort((a, b) => (a.f.level ?? a.i) - (b.f.level ?? b.i) || a.i - b.i);
    const sorted = order.map((o) => o.f);
    for (const [floorId, name] of Object.entries(perLibrary[slug]?.shortNames ?? {}))
      if (typeof name !== 'string' || !name.trim())
        problems.push(
          `${slug}: labels.json $libraries.${slug}.shortNames["${floorId}"] is empty: give a name or delete the line`,
        );
      else if (!floorIds.has(floorId))
        problems.push(
          `${slug}: labels.json $libraries.${slug}.shortNames names floor "${floorId}", which ${card.name} no longer has: fix scripts/libmaps/labels.json`,
        );

    const askAt = perLibrary[slug]?.askAt;
    libraries.push({
      slug,
      building: card.name,
      ...(askAt ? { askAt } : {}),
      libcal: {
        mapId: card.mapId,
        mapUrl: `${LIBCAL_ORIGIN}/map/${card.hash}`,
        ...(apiLocation ? { locationId: apiLocation.id } : {}),
        ...(spaceLids.size ? { spaceLocationIds: [...spaceLids].sort((a, b) => a - b) } : {}),
      },
      floors: sorted,
      unmatched,
    });
  }

  // Public spaces in a library's Spaces locations that no map shows.
  for (const lib of libraries) {
    for (const lid of lib.libcal.spaceLocationIds ?? []) {
      if (spaceLocations.get(lid)?.public === 0) continue;
      for (const [itemId, cat] of categoryOf) {
        if (cat.lid !== lid || cat.public === 0 || placedSpaces.has(itemId)) continue;
        const item = items.get(itemId);
        lib.unmatched.push({
          kind: 'space',
          reason: `not on any map (Spaces: ${spaceLocations.get(lid)?.name}, ${cat.name})`,
          id: itemId,
          name: item?.name ?? '',
        });
      }
    }
    lib.unmatched.sort(
      (a, b) =>
        a.kind.localeCompare(b.kind) ||
        String(a.floorId ?? '').localeCompare(String(b.floorId ?? '')) ||
        String(a.id).localeCompare(String(b.id)),
    );
  }
  for (const l of locations)
    if (!usedLocations.has(l.id)) {
      globalUnmatched.push({
        kind: 'location',
        reason: 'LibMaps API location with no map on /maps',
        id: l.id,
        name: l.name,
      });
      for (const s of api.stacks?.[l.id] ?? [])
        globalUnmatched.push({
          kind: 'stack',
          reason: `in location ${l.name}, which has no map`,
          id: s.id,
          name: s.name,
          callNumbers: (s.ranges ?? []).map(rangeOf),
        });
    }

  const index = libraries.map((lib) => ({
    slug: lib.slug,
    name: lib.building,
    floors: lib.floors.map((f) => ({
      id: f.id,
      label: f.label,
      ...(f.shortName ? { shortName: f.shortName } : {}),
      ...(f.shortLabel ? { shortLabel: f.shortLabel } : {}),
      ...(f.level !== undefined ? { level: f.level } : {}),
    })),
    mapId: lib.libcal.mapId,
  }));
  for (const [slug, floors] of Object.entries(labels ?? {}))
    if (!slug.startsWith('$'))
      for (const [floorId, shapes] of Object.entries(floors))
        for (const shape of Object.keys(shapes))
          if (!usedLabels.has(`${slug}/${floorId}/${shape}`))
            names.unusedLabels.push({ slug, floorId, shape });
  return { libraries, index, unmatched: globalUnmatched, report, names, problems };
}

/** One line per library: floors, locations by LibCal type, joins and what did not join. */
export function summarize({ libraries, unmatched }) {
  const lines = [];
  for (const lib of libraries) {
    const byType = {};
    for (const f of lib.floors)
      for (const l of f.locations) byType[l.libcal.type] = (byType[l.libcal.type] ?? 0) + 1;
    const joinedSpaces = lib.floors
      .flatMap((f) => f.locations)
      .filter((l) => l.libcal.type === 'space' && l.capacity !== undefined).length;
    const joinedStacks = lib.floors
      .flatMap((f) => f.locations)
      .filter((l) => l.libcal.stackIds?.length).length;
    const um = {};
    for (const u of lib.unmatched) um[u.kind] = (um[u.kind] ?? 0) + 1;
    lines.push(
      `${lib.slug}: ${lib.floors.length} floors; ` +
        Object.entries(byType)
          .map(([k, v]) => `${v} ${k}`)
          .join(', ') +
        `; joined: ${joinedSpaces} spaces (Spaces API), ${joinedStacks} stacks (LibMaps API)` +
        `; unmatched: ${
          Object.entries(um)
            .map(([k, v]) => `${v} ${k}`)
            .join(', ') || 'none'
        }`,
    );
    for (const u of lib.unmatched)
      lines.push(
        `  - ${u.kind} ${u.id} "${u.name}"${u.floorId ? ` [${u.floorId}]` : ''}: ${u.reason}`,
      );
  }
  for (const u of unmatched) lines.push(`(no library) ${u.kind} ${u.id} "${u.name}": ${u.reason}`);
  return lines;
}
