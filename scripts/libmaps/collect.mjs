// Gathers everything the converter needs from LibCal into one plain "raw" object (also what the
// fixture tests feed the converter): the maps landing, each map's fragment, drawing and hotspot
// info boxes, and the API answers. Requests are sequential (the fetcher spaces them out).
import { CDN_ORIGIN, LIBCAL_ORIGIN, parseLanding, parseMapFragment } from './source.mjs';

const landingUrl = (map) =>
  `${LIBCAL_ORIGIN}/maps/search/landing?type=0&mode=&map=${map}&location=0&preview=0`;
const hoverUrl = (h, map) =>
  `${LIBCAL_ORIGIN}/maps/hover/${h.type}/${h.id}?${new URLSearchParams({ shape: h.shape, map: String(map), status: '0' })}`;

/** Hotspot types whose info box is read (the others' data come from the API). */
const HOVER_TYPES = new Set([3, 4, 5]);
const chunks = (list, n) =>
  Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));

/**
 * `{ landing, maps: { [mapId]: { fragment, svg, hovers: { [shape]: json } } }, api: {…} }`.
 * `only` limits the libraries (by map id) for a quicker run.
 */
export async function collect({ fetcher, api, only = null, log = () => {} }) {
  const landing = await fetcher.get(landingUrl(0));
  const cards = parseLanding(landing).filter((c) => !only || only.includes(c.mapId));
  const maps = {};
  const loaded = {};
  // A building map's drawing is not used (the component draws its own overview): only floors'.
  const loadMap = async (mapId, { drawing = true } = {}) => {
    if (loaded[mapId]) return loaded[mapId];
    const fragment = await fetcher.get(landingUrl(mapId));
    const parsed = parseMapFragment(fragment);
    const svgUrl = new URL(parsed.svgUrl, LIBCAL_ORIGIN);
    if (svgUrl.origin !== CDN_ORIGIN && svgUrl.origin !== LIBCAL_ORIGIN)
      throw new Error(`map ${mapId}: drawing from an unexpected host ${svgUrl.origin}`);
    const svg = drawing ? await fetcher.get(svgUrl.href) : null;
    const hovers = {};
    for (const h of parsed.hotspots.filter((x) => HOVER_TYPES.has(x.type))) {
      hovers[h.shape] = await fetcher.get(hoverUrl(h, mapId));
    }
    maps[mapId] = { fragment, ...(svg !== null ? { svg } : {}), hovers };
    loaded[mapId] = { parsed };
    return loaded[mapId];
  };
  for (const card of cards) {
    log(`map ${card.mapId} ${card.name}`);
    const { parsed } = await loadMap(card.mapId, { drawing: false });
    for (const floor of parsed.hotspots.filter((h) => h.type === 1)) {
      const sub = await loadMap(floor.id);
      // A floor map linking further down (rare) is loaded too, one level.
      for (const deeper of sub.parsed.hotspots.filter((h) => h.type === 1))
        await loadMap(deeper.id);
    }
  }

  // API 1.1: LibMaps and the Spaces API's static fields (no availability).
  const out = { landing, maps, api: {} };
  out.api.locations = await api.get('/libmaps/locations');
  out.api.stacks = {};
  for (const loc of out.api.locations)
    out.api.stacks[loc.id] = await api.get(`/libmaps/stacks/${loc.id}`);
  out.api.collections = await api.get('/libmaps/collections');
  out.api.places = await api.get('/libmaps/places');
  out.api.spaceLocations = await api.get('/space/locations');
  const lids = out.api.spaceLocations.map((l) => l.lid);
  out.api.spaceCategories = lids.length ? await api.get(`/space/categories/${lids.join(',')}`) : [];
  const cids = out.api.spaceCategories.flatMap((l) => (l.categories ?? []).map((c) => c.cid));
  out.api.categories = [];
  for (const part of chunks(cids, 40))
    out.api.categories.push(...(await api.get(`/space/category/${part.join(',')}`)));
  const itemIds = new Set(out.api.categories.flatMap((c) => c.items ?? []));
  for (const m of Object.values(maps))
    for (const h of parseMapFragment(m.fragment).hotspots) if (h.type === 2) itemIds.add(h.id);
  out.api.items = [];
  for (const part of chunks(
    [...itemIds].sort((a, b) => a - b),
    40,
  ))
    out.api.items.push(...(await api.get(`/space/item/${part.join(',')}`)));
  return out;
}
