import { loadFloorplanModule } from '../../src/components/uvalib-floorplan/lazy.js';

/**
 * Loads <uvalib-floorplan>'s lazy code (routing, call-number lookups, sentences) up front, so a
 * test file's synchronous calls (findCallNumber()'s matches, showDirections()'s route) see the
 * element as it is once the code is here, whatever ran before them on the page.
 * test/uvalib-floorplan-lazy.test.ts covers the code arriving late.
 */
export const loadFloorplanCode = (): Promise<unknown> =>
  Promise.all([
    loadFloorplanModule('routing'),
    loadFloorplanModule('callNumber'),
    loadFloorplanModule('sentences'),
  ]);
