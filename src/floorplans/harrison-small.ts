// The Harrison/Small floor plans from LibCal LibMaps, synced by scripts/libmaps-sync.mjs
// (pnpm floorplans:sync) into src/data/libmaps/harrison-small.json. Regenerated when missing; edit freely.
import type { LibmapsLibrary } from '../components/uvalib-floorplan/types.js';
import data from '../data/libmaps/harrison-small.json' with { type: 'json' };

/**
 * Harrison/Small: floors bottom to top, each with its drawing (`svg`, sanitised) and its
 * LibCal hotspots as locations (spaces by LibCal space id, stacks with call-number ranges).
 * Give it to `<uvalib-floorplan>` as `.data`.
 */
const library = data as unknown as LibmapsLibrary;
export default library;
