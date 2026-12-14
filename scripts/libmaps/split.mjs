// A synced library split into its directory and its floors' drawings (and joined again).

/** A synced library as its directory (floors without drawings) and one drawing per floor. */
export function splitLibrary(lib) {
  return {
    directory: {
      ...lib,
      floors: lib.floors.map((f) => {
        const floor = { ...f };
        delete floor.svg;
        return floor;
      }),
    },
    drawings: lib.floors.map((f) => ({ slug: lib.slug, floor: f.id, svg: f.svg })),
  };
}

/** A library's directory with its drawings put back (`splitLibrary`'s inverse). */
export function joinLibrary(directory, drawings) {
  return {
    ...directory,
    floors: directory.floors.map((f) => {
      const d = drawings.find((x) => x.slug === directory.slug && x.floor === f.id);
      return d ? { ...f, svg: d.svg } : f;
    }),
  };
}
