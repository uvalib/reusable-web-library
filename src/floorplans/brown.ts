// The Brown Science & Engineering Library (Clark Hall) floor plans from LibCal LibMaps, synced by scripts/libmaps-sync.mjs
// (pnpm floorplans:sync) into src/data/libmaps/brown.json. Regenerated when missing; edit freely.
import type { LibmapsLibrary } from '../components/uvalib-floorplan/types.js';
import data from '../data/libmaps/brown.json' with { type: 'json' };

/**
 * Brown Science & Engineering Library (Clark Hall): floors bottom to top, each with its LibCal hotspots as locations (spaces by
 * LibCal space id, stacks with call-number ranges). The floors' drawings are modules of their
 * own (`floorplans/brown/<floor>.js`): on the CDN `<uvalib-floorplan>` imports the one it
 * shows; elsewhere, import those you need and give `withDrawings(library, …drawings)` (from
 * `floorplans/index.js`) as `.data`.
 */
const library = data as unknown as LibmapsLibrary;
export default library;
