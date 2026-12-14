/**
 * The library floor plans synced from LibCal LibMaps (`pnpm floorplans:sync`): which libraries
 * there are, their floors, and what in LibCal belongs to no library. Data only, no imports of
 * the libraries themselves: load one with `@uvalib/web-components/floorplans/<slug>.js` (CDN
 * `…/web-components/v1/floorplans/<slug>.js`).
 */
import type { LibmapsIndexEntry, LibmapsUnmatched } from '../components/uvalib-floorplan/types.js';
import index from '../data/libmaps/index.json' with { type: 'json' };

/** Each library with its slug (the module name), name, LibCal map id and floors (bottom to top). */
export const libraries: readonly LibmapsIndexEntry[] = index.libraries as LibmapsIndexEntry[];

/** LibCal data that belongs to no library on the maps (an API location without a map). */
export const unmatched: readonly LibmapsUnmatched[] = index.unmatched as LibmapsUnmatched[];

/** The library with this slug (`clemons`, `shannon`, …), or `undefined`. */
export const findLibrary = (slug: string): LibmapsIndexEntry | undefined =>
  libraries.find((l) => l.slug === slug);
