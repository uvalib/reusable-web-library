/**
 * The parts of `<uvalib-floorplan>` most views never use, loaded with `import()` on first use
 * (separate chunks on the CDN; split points, or inlined, in a bundler): routing (Directions and
 * tours), call-number lookups, and the answer sentences (`answerSentence()` in catalog.js, its
 * own entry, so the CDN loads that one file). Loaded once per page and shared by every element.
 */
import type * as Routing from './routing.js';
import type * as CallNumbers from './call-number.js';
import type * as Sentences from '../../catalog.js';

export interface FloorplanModules {
  routing: typeof Routing;
  callNumber: typeof CallNumbers;
  sentences: typeof Sentences;
}

export type FloorplanModuleName = keyof FloorplanModules;

/**
 * @internal The loaders (tests wrap them to make a chunk arrive late) and what has loaded.
 */
export const floorplanModules: {
  import: { [K in FloorplanModuleName]: () => Promise<FloorplanModules[K]> };
  loaded: Partial<FloorplanModules>;
} = {
  import: {
    routing: () => import('./routing.js'),
    callNumber: () => import('./call-number.js'),
    sentences: () => import('../../catalog.js'),
  },
  loaded: {},
};

const loading = new Map<FloorplanModuleName, Promise<unknown>>();

/** The module if it has loaded, else `undefined`. */
export function loadedModule<K extends FloorplanModuleName>(
  name: K,
): FloorplanModules[K] | undefined {
  return floorplanModules.loaded[name] as FloorplanModules[K] | undefined;
}

/** Loads a module once (a failed load is tried again on the next use). */
export function loadFloorplanModule<K extends FloorplanModuleName>(
  name: K,
): Promise<FloorplanModules[K]> {
  const done = loadedModule(name);
  if (done) return Promise.resolve(done);
  let p = loading.get(name) as Promise<FloorplanModules[K]> | undefined;
  if (!p) {
    p = floorplanModules.import[name]().then(
      (m) => {
        floorplanModules.loaded[name] = m;
        loading.delete(name);
        return m;
      },
      (err: unknown) => {
        loading.delete(name);
        throw err;
      },
    );
    loading.set(name, p);
  }
  return p;
}

/** @internal For tests: forget what has loaded, so the next use loads again. */
export function resetFloorplanModules(): void {
  floorplanModules.loaded = {};
  loading.clear();
}
