/**
 * `<uvalib-floorplan>`'s routing (Directions and tours), which most views never use: loaded with
 * `import()` on first use (a chunk of its own on the CDN; a split point, or inlined, in a
 * bundler), once per page, shared by every element.
 */
import type * as Routing from './routing.js';

export type RoutingModule = typeof Routing;

/** @internal The loader (tests wrap it to make the chunk arrive late) and the loaded module. */
export const floorplanRouting: {
  import: () => Promise<RoutingModule>;
  loaded: RoutingModule | null;
} = {
  import: () => import('./routing.js'),
  loaded: null,
};

let loading: Promise<RoutingModule> | null = null;
/** Bumped by resetFloorplanRouting(): a load from before a reset is not kept. */
let generation = 0;

/** Loads the routing module once (a failed load is tried again on the next use). */
export function loadFloorplanRouting(): Promise<RoutingModule> {
  if (floorplanRouting.loaded) return Promise.resolve(floorplanRouting.loaded);
  if (loading) return loading;
  const gen = generation;
  let started: Promise<RoutingModule>;
  try {
    started = floorplanRouting.import();
  } catch (err) {
    // (A one-file build whose inlining ran before the bundler finished this import() throws
    // here, `__VITE_PRELOAD__ is not defined`: the element goes on without routing.)
    started = Promise.reject(err);
  }
  const p = started.then(
    (m) => {
      if (gen === generation) {
        floorplanRouting.loaded = m;
        loading = null;
      }
      return m;
    },
    (err: unknown) => {
      if (gen === generation) loading = null;
      throw err;
    },
  );
  loading = p;
  return p;
}

/** @internal For tests: forget the loaded module, so the next use loads it again. */
export function resetFloorplanRouting(): void {
  generation += 1;
  floorplanRouting.loaded = null;
  loading = null;
}
