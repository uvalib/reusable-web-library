/**
 * The library floor plans synced from LibCal LibMaps (`pnpm floorplans:sync`): which libraries
 * there are, their floors, and what in LibCal belongs to no library; and `withDrawings`, which
 * puts floors' drawings into a library. Data only, no imports of the libraries themselves: load
 * one with `@uvalib/web-components/floorplans/<slug>.js` (CDN `…/web-components/v1/floorplans/<slug>.js`;
 * all in one), or its directory (`floorplans/<slug>/directory.js`) and floors' drawings
 * (`floorplans/<slug>/<floor>.js`).
 */
import type {
  LibmapsDrawing,
  LibmapsIndexEntry,
  LibmapsLibrary,
  LibmapsUnmatched,
} from '../components/uvalib-floorplan/types.js';
import index from '../data/libmaps/index.json' with { type: 'json' };

/** Each library with its slug (the module name), name, LibCal map id and floors (bottom to top). */
export const libraries: readonly LibmapsIndexEntry[] = index.libraries as LibmapsIndexEntry[];

/** LibCal data that belongs to no library on the maps (an API location without a map). */
export const unmatched: readonly LibmapsUnmatched[] = index.unmatched as LibmapsUnmatched[];

/** The library with this slug (`clemons`, `shannon`, …), or `undefined`. */
export const findLibrary = (slug: string): LibmapsIndexEntry | undefined =>
  libraries.find((l) => l.slug === slug);

/**
 * The library with these floors' drawings in it, for `<uvalib-floorplan>`'s `data` (or
 * `libraries`) where nothing may be loaded later (an MCP App, a bundle):
 *
 * ```js
 * import shannon from '@uvalib/web-components/floorplans/shannon/directory.js';
 * import fourth from '@uvalib/web-components/floorplans/shannon/fourth-floor.js';
 * import { withDrawings } from '@uvalib/web-components/floorplans/index.js';
 * plan.data = withDrawings(shannon, fourth);
 * ```
 *
 * A new object: the imported modules are not changed. A drawing of another library, or of a
 * floor the library does not have, is left out with a console warning. Floors without a drawing
 * are still drawn, from their places' outlines.
 */
export function withDrawings(
  library: LibmapsLibrary,
  ...drawings: readonly LibmapsDrawing[]
): LibmapsLibrary {
  const byFloor = new Map<string, string>();
  for (const d of drawings) {
    if (d?.slug !== library.slug || !library.floors.some((f) => f.id === d.floor)) {
      console.warn(
        `withDrawings: ${d?.slug}/${d?.floor} is not a floor of ${library.slug}: its drawing was left out.`,
      );
      continue;
    }
    byFloor.set(d.floor, d.svg);
  }
  return {
    ...library,
    floors: library.floors.map((f) => (byFloor.has(f.id) ? { ...f, svg: byFloor.get(f.id) } : f)),
  };
}
