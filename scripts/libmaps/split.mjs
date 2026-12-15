// A synced library split into its directory and its floors' drawings (and joined again).

/**
 * The library as the package ships it (issue #96): without what only the sync and its report
 * read, so a directory and any one of its floors stay under 100 KB as raw text. The report
 * (docs/floorplans-data.md) still lists all of it.
 * - `unmatched`: a stack LibCal lists twice (`duplicate of stack …`, no ranges of its own) is left
 *   out; the stack it repeats is kept.
 * - `libcal.name` only when it says something `name` and `libcal.shape` do not.
 * - `libcal.stackIds` (a holdings hotspot's API stack ids) and a floor's `libcal.svgUrl` (the
 *   drawing's source on LibCal's CDN) are left out.
 */
export function shippedLibrary(lib) {
  return {
    ...lib,
    floors: lib.floors.map((f) => {
      const floor = {
        ...f,
        locations: f.locations.map((l) => {
          if (!l.libcal) return l;
          const libcal = { ...l.libcal };
          if (libcal.name === l.name || libcal.name === libcal.shape) delete libcal.name;
          delete libcal.stackIds;
          return { ...l, libcal };
        }),
      };
      if (f.libcal) {
        floor.libcal = { ...f.libcal };
        delete floor.libcal.svgUrl;
      }
      return floor;
    }),
    unmatched: lib.unmatched.filter(
      (u) => !(u.kind === 'stack' && /^duplicate of /.test(u.reason)),
    ),
  };
}

/** A synced library as its directory (floors without drawings) and one drawing per floor. */
export function splitLibrary(lib) {
  const shipped = shippedLibrary(lib);
  return {
    directory: {
      ...shipped,
      floors: shipped.floors.map((f) => {
        const floor = { ...f };
        delete floor.svg;
        return floor;
      }),
    },
    drawings: lib.floors.map((f) => ({ slug: lib.slug, floor: f.id, svg: f.svg })),
  };
}

/** A library's directory with its drawings put back (`splitLibrary`'s inverse, as shipped). */
export function joinLibrary(directory, drawings) {
  return {
    ...directory,
    floors: directory.floors.map((f) => {
      const d = drawings.find((x) => x.slug === directory.slug && x.floor === f.id);
      return d ? { ...f, svg: d.svg } : f;
    }),
  };
}
