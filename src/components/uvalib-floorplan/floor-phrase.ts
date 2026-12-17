import type { FloorplanFloor } from './types.js';

/*
 * The component's own copy of floorPhrase() in src/catalog.ts, which its announcements need at
 * once: catalog.js is loaded only when a sentence is (see lazy.ts), and it imports nothing on
 * the CDN, so the two can't share a chunk. Change both together; test/catalog-floorplan.test.ts
 * checks they agree on every synced floor.
 */

const text = (v: unknown): string =>
  typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '';

/** Floor names that read as a common phrase: "the fourth floor", "the mezzanine". */
const FLOOR_WORDS =
  /^(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|ground|lower|street|upper|main|intermediate|mezzanine|basement)\b/i;

/** A floor in a sentence, as catalog.js's floorPhrase() says it. */
export function floorPhrase(floor: Pick<FloorplanFloor, 'label' | 'shortName'>): string {
  const name = text(floor?.shortName);
  if (name && FLOOR_WORDS.test(name)) return `the ${name[0]!.toLowerCase()}${name.slice(1)}`;
  return name || text(floor?.label);
}
