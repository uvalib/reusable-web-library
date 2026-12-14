// The Shannon Library floor plans from LibCal LibMaps, synced by scripts/libmaps-sync.mjs
// (pnpm floorplans:sync) into src/data/libmaps/shannon.json. Regenerated when missing; edit freely.
import type { LibmapsLibrary } from '../components/uvalib-floorplan/types.js';
import data from '../data/libmaps/shannon.json' with { type: 'json' };

/**
 * Shannon Library: floors bottom to top, each with its LibCal hotspots as locations (spaces by
 * LibCal space id, stacks with call-number ranges). The floors' drawings are modules of their
 * own (`floorplans/shannon/<floor>.js`): on the CDN `<uvalib-floorplan>` imports the one it
 * shows; elsewhere, import those you need and give `withDrawings(library, …drawings)` (from
 * `floorplans/index.js`) as `.data`.
 */
const library = data as unknown as LibmapsLibrary;
export default library;
