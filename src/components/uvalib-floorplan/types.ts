/** Presentation mode: 3D tilted stacked overview (`overview`) or top-down floor view (`floor`). */
export type FloorplanViewMode = 'overview' | 'floor';

/** Category of a mapped location on a library floorplan. */
export type FloorplanLocationKind =
  | 'room'
  | 'space'
  | 'stacks'
  | 'resource'
  | 'service'
  | 'amenity'
  | 'entrance'
  | 'stairs'
  | 'elevator'
  | 'ramp'
  | 'restroom';

/**
 * A bookable space's availability right now, from the page or App (`availability`): never
 * fetched by the component.
 */
export type FloorplanAvailability = 'available' | 'busy' | 'closed' | 'unknown';

/** A free window, ISO 8601 date-times (with an offset, or New York wall time without one). */
export interface FloorplanFreeTime {
  start: string;
  end: string;
}

/**
 * A space's availability for a chosen time (`availability-label` says which): its state, an
 * optional short label in words for this space ("Free until 3pm"), and its free times that day.
 */
export interface FloorplanAvailabilityInfo {
  status: FloorplanAvailability;
  label?: string;
  freeTimes?: FloorplanFreeTime[];
}

/** One space's entry in `availability`: the state alone, or with a label and free times. */
export type FloorplanAvailabilityValue = FloorplanAvailability | FloorplanAvailabilityInfo;

/**
 * The `availability` property: by LibCal space id (`location.libcal.id` of a `space` hotspot;
 * for hand-written data, the location's `id`), or a function asked for each space.
 */
export type FloorplanAvailabilityMap =
  | Record<string, FloorplanAvailabilityValue>
  | ((
      spaceId: number | string,
      location: FloorplanLocation,
    ) => FloorplanAvailabilityValue | undefined);

/**
 * How busy a library or a floor is, on a fixed scale (`busyness`): `not-busy` "Not busy",
 * `a-little-busy` "A little busy", `busy` "Busy", `very-busy` "Very busy", `unknown` "Unknown".
 * The App maps its source to a level; the component never derives it from `percent`.
 */
export type FloorplanBusynessLevel =
  'not-busy' | 'a-little-busy' | 'busy' | 'very-busy' | 'unknown';

/**
 * How busy it is compared with a usual day at this hour (as `<uvalib-popular-times>`):
 * `busier` "busier than usual", `usual` "as busy as usual", `quieter` "quieter than usual".
 */
export type FloorplanBusynessComparison = 'busier' | 'usual' | 'quieter';

/**
 * An occupancy estimate: its level, an optional percent full (0–100), when it was taken (ISO
 * 8601), an optional note in words, where it is from ("Estimate from …"), and an optional
 * comparison with a usual day at this hour.
 */
export interface FloorplanBusynessSummary {
  level: FloorplanBusynessLevel;
  percent?: number;
  updated: string;
  note?: string;
  source?: string;
  comparison?: FloorplanBusynessComparison;
}

/**
 * The `busyness` property: the whole library's estimate, each floor's (by floor id), and each
 * place's (`spaces`) when a source has them. A place's key is its location `id` or, for a
 * LibCal `space` hotspot, its LibCal space id (the one `availability` uses); when both are
 * given, the location `id` wins (it names one place on one plan).
 */
export interface FloorplanBusyness {
  library?: FloorplanBusynessSummary;
  floors?: Record<string, FloorplanBusynessSummary>;
  spaces?: Record<string, FloorplanBusynessSummary>;
}

/** Live or static availability status for a room or space. */
export type FloorplanStatus = 'available' | 'occupied' | 'unavailable' | 'restricted';

/**
 * A call-number scheme. Only `LC` ranges are matched by `call-number` / `findCallNumber()`; the
 * others (SuDoc government documents, alphabetical shelving) are shown but never matched.
 */
export type CallNumberScheme = 'LC' | 'SuDoc' | 'other';

/** A call-number span held at a location (Library of Congress unless `scheme` says otherwise). */
export interface CallNumberRange {
  /** Starting call number or class prefix (for example `"H"`, `"HQ 1"`, `"ML 410"`). */
  from: string;
  /** Ending call number or class prefix (for example `"J"`, `"HQ 2044"`). Defaults to `from`. */
  to?: string;
  /** Optional display label (for example `"Social Sciences (H–J)"`). */
  label?: string;
  /** Optional physical shelf/bay detail (for example `"Mobile stacks, rows 4–12"`). */
  shelf?: string;
  /** The range's scheme (default `LC`); a range in another scheme is never matched. */
  scheme?: CallNumberScheme;
  /** The collection the range belongs to (LibCal LibMaps collection name, e.g. `"Stacks"`). */
  collection?: string;
}

/** LibCal hotspot types on a LibMaps map (`data-type` 1–5). */
export type LibcalHotspotType = 'map' | 'space' | 'place' | 'other' | 'holdings';

/** Where a location came from in LibCal LibMaps (synced data, `@uvalib/web-components/floorplans/*`). */
export interface FloorplanLibcalLocation {
  /** The hotspot's type: a bookable space or seat, a holdings (stack) area, a place, or other. */
  type: LibcalHotspotType;
  /** The hotspot's LibCal id: for `space`, the Spaces API space id (match availability by it). */
  id: number;
  /** The hotspot shape's `id` in the floor's drawing (`FloorplanFloor.svg`). */
  shape: string;
  /**
   * The hotspot's name in LibCal, shipped only when it differs from the location's `name` and
   * from `shape` (LibCal names most `other` hotspots only by their shape's id).
   */
  name?: string;
  /**
   * For `holdings`: the API's stack ids (12-hex) whose ranges are in `callNumbers`. In the sync's
   * own data and report only: not shipped in `floorplans/*`.
   */
  stackIds?: string[];
  /**
   * For `space`: the Spaces API category (shown). Its `categoryId`, `location` and `locationId` are
   * the sync's only: not shipped in `floorplans/*`.
   */
  categoryId?: number;
  category?: string;
  locationId?: number;
  location?: string;
}

/** Where a floor came from in LibCal LibMaps. */
export interface FloorplanLibcalFloor {
  /** The floor's LibMaps map id (`https://cal.lib.virginia.edu/map/{hash}`). */
  mapId: number;
  /** The map's name in LibCal. */
  name: string;
  /** The LibMaps API zones joined to this floor (by name), for stacks. The sync's only: not shipped. */
  zoneIds?: number[];
  /** The drawing LibCal serves for this floor (the source of `svg`). The sync's only: not shipped. */
  svgUrl?: string;
}

/** A room, study space, book stack, resource, service desk, or wayfinding feature on a floor. */
export interface FloorplanLocation {
  id: string;
  name: string;
  kind: FloorplanLocationKind;
  roomNumber?: string;
  /** Pin / focal coordinate in floorplan SVG user units. */
  x: number;
  y: number;
  /** Optional rectangular footprint `[x, y, width, height]` in floorplan SVG user units. */
  box?: [number, number, number, number];
  /** Optional polygonal footprint `[[x, y], ...]` in floorplan SVG user units. */
  polygon?: [number, number][];
  /** Optional SVG path data (`d`) for curved or irregular architectural footprints. */
  d?: string;
  /** Semantic architectural fill accent harmonized with UVA Library maps. */
  accent?: 'study' | 'reservable' | 'cafe' | 'desk' | 'stacks' | 'accessible';
  /** Short label drawn directly inside a large footprint on the map. */
  mapLabel?: string;
  description?: string;
  zone?: string;
  capacity?: number;
  reservable?: boolean;
  status?: FloorplanStatus;
  href?: string;
  actionLabel?: string;
  keywords?: string[];
  callNumbers?: CallNumberRange[];
  /**
   * Whether the location itself is step-free accessible (defaults to `true`; `stairs` never are).
   * An elevator or ramp pin joins floors on a step-free route without a corridor graph only
   * when it is `true`.
   */
  accessible?: boolean;
  /** Optional routing graph node ID on the same floor; defaults to nearest node. */
  nodeId?: string;
  /** Marks this location as a default starting entrance for directions. */
  isEntrance?: boolean;
  /** The LibCal LibMaps hotspot this location was synced from. */
  libcal?: FloorplanLibcalLocation;
}

/** A corridor, doorway, or transition node in a floor's navigation graph. */
export interface FloorplanNode {
  id: string;
  x: number;
  y: number;
  label?: string;
  kind?: 'corridor' | 'entrance' | 'elevator' | 'stairs' | 'ramp' | 'door';
  accessible?: boolean;
}

/** An undirected walkable segment between two nodes on the same floor. */
export interface FloorplanEdge {
  from: string;
  to: string;
  accessible?: boolean;
  label?: string;
  cost?: number;
}

/** Architectural vector shape or wing label drawn beneath interactive locations. */
export interface FloorplanWall {
  d?: string;
  box?: [number, number, number, number];
  polygon?: [number, number][];
  label?: string;
  x?: number;
  y?: number;
  role?: 'shell' | 'corridor' | 'block' | 'wall' | 'stacks-grid' | 'entry-path' | 'label';
  strokeDasharray?: string;
}

/** One floor level in a building floorplan. */
export interface FloorplanFloor {
  id: string;
  /** The floor's name (synced data: LibCal's, with the library's, "Fourth floor - Shannon"). */
  label: string;
  /**
   * The floor's name in a sentence that already names the library, in sentence case ("Fourth
   * floor", "Lower level", "Second floor (Georges Student Center)"). Synced data has it; the
   * component's own sentences use it, else `label`.
   */
  shortName?: string;
  /** The floor button's short text ("4", "L"); else `label`. */
  shortLabel?: string;
  level?: number;
  /** SVG viewBox width (default 1000). */
  width?: number;
  /** SVG viewBox height (default 640). */
  height?: number;
  /** Optional raster/SVG floorplan backdrop URL (supports `data:` URLs for MCP Apps). */
  image?: string;
  /**
   * The floor's drawing as sanitised SVG markup (viewBox `0 0 width height`, the locations'
   * coordinates): no scripts, event handlers, links, images, external references, `<style>` or
   * `style=""` (presentation attributes only), so it can be drawn inline under a strict CSP.
   * Hotspot shapes keep their `id` (`location.libcal.shape`). From the synced LibCal data.
   */
  svg?: string;
  imageAlt?: string;
  /** Compass angle in degrees clockwise from up (`0` = North is up, `null` hides compass). */
  northAngle?: number | null;
  /** Short floor-level summary pill (for example `"Call numbers H–J"`). */
  note?: string;
  /** Short bullet highlights shown beside this floor's tilted slab in 3D overview mode. */
  summary?: string[];
  architecture?: FloorplanWall[];
  locations: FloorplanLocation[];
  nodes?: FloorplanNode[];
  edges?: FloorplanEdge[];
  /** The LibCal LibMaps map this floor was synced from. */
  libcal?: FloorplanLibcalFloor;
}

/** Vertical or inter-floor connection between nodes on two floors. */
export interface FloorplanConnection {
  fromFloor: string;
  fromNode: string;
  toFloor: string;
  toNode: string;
  kind: 'elevator' | 'stairs' | 'ramp' | 'passage';
  label: string;
  accessible?: boolean;
  cost?: number;
}

/** One stop in a guided tour or curated preset route. */
export interface FloorplanTourStop {
  floorId: string;
  locationId?: string;
  x?: number;
  y?: number;
  title: string;
  instruction: string;
}

/** A curated multi-stop tour or preset route (for example a self-guided floor tour). */
export interface FloorplanRoutePreset {
  id: string;
  label: string;
  description?: string;
  /** A step-free tour: every leg is routed step-free. Without it, step-free only with `accessible-route`. */
  accessible?: boolean;
  stops: FloorplanTourStop[];
}

/** Complete multi-floor building floorplan dataset. */
export interface FloorplanData {
  building?: string;
  subtitle?: string;
  defaultStartId?: string;
  floors: FloorplanFloor[];
  connections?: FloorplanConnection[];
  routes?: FloorplanRoutePreset[];
  /** For synced LibCal data: the library's ids in LibCal (see `LibmapsLibrary`). */
  libcal?: LibmapsLibraryRef;
  /**
   * The location (`id`) to send people to when the plans can't place a call number: the
   * library's main service desk (synced data: set per library in the sync's labels.json).
   * Without it, the service desk on the entrance floor, then any `service` location.
   */
  askAt?: string;
}

/** A library's ids in LibCal. */
export interface LibmapsLibraryRef {
  /** The building map's id (`https://cal.lib.virginia.edu/map/{hash}`). */
  mapId: number;
  /** The building map's public page. */
  mapUrl: string;
  /** The LibMaps API location (stacks), when the library has one. The sync's only: not shipped. */
  locationId?: number;
  /** The Spaces API locations of the spaces on its floors. The sync's only: not shipped. */
  spaceLocationIds?: number[];
}

/** Something in LibCal the sync could not place on a floor, kept here instead of dropped. */
export interface LibmapsUnmatched {
  /** `hotspot`, `stack`, `zone`, `space` or `location`. */
  kind: 'hotspot' | 'stack' | 'zone' | 'space' | 'location';
  /** Why: for example "no stack named so on the floor", "duplicate of 9917:…". */
  reason: string;
  /** Its LibCal id (number, or the 12-hex stack id). */
  id: number | string;
  name: string;
  /** The floor it belongs to, when known (a stack without a hotspot still says which floor). */
  floorId?: string;
  /** For a stack: its ranges, so a call-number search can still name the floor. */
  callNumbers?: CallNumberRange[];
}

/**
 * One library's synced LibCal LibMaps data (`@uvalib/web-components/floorplans/<slug>.js`): a
 * `FloorplanData` with each floor's drawing (`svg`), places and LibCal ids, and what did not join.
 * Its directory alone (`floorplans/<slug>/directory.js`) has no drawings: each is a module of
 * its own (`LibmapsDrawing`, `floorplans/<slug>/<floor>.js`), put in with `withDrawings()`
 * (`floorplans/index.js`), or imported by `<uvalib-floorplan>` for the floor it shows (on the CDN).
 */
export interface LibmapsLibrary extends FloorplanData {
  /** Short id, the module's name (`clemons`, `shannon`, …). */
  slug: string;
  building: string;
  libcal: LibmapsLibraryRef;
  /**
   * Everything from LibCal for this library that could not be joined (never dropped silently; a
   * stack LibCal lists twice, with the same name and ranges, once: docs/floorplans-data.md lists
   * the duplicates).
   */
  unmatched: LibmapsUnmatched[];
}

/** One floor's drawing (`@uvalib/web-components/floorplans/<slug>/<floor>.js`). */
export interface LibmapsDrawing {
  /** The library's slug (`LibmapsLibrary.slug`). */
  slug: string;
  /** The floor's id (`FloorplanFloor.id`). */
  floor: string;
  /** The floor's drawing: LibCal's map, sanitised and slimmed at sync time (`FloorplanFloor.svg`). */
  svg: string;
}

/** An entry of `@uvalib/web-components/floorplans/index.js`. */
export interface LibmapsIndexEntry {
  slug: string;
  name: string;
  /** Floor ids and labels, bottom to top. */
  floors: { id: string; label: string; shortName?: string; shortLabel?: string; level?: number }[];
  mapId: number;
}

/**
 * A call number looked up: `found` (on a mapped stack), `not-mapped` (its floor is known, its
 * stack is not marked on the map), `not-found` (no range holds it) or `invalid`.
 */
export type CallNumberStatus = 'found' | 'not-mapped' | 'not-found' | 'invalid';

/** `uvalib-floorplan-call-number`'s `detail`. */
export interface FloorplanCallNumberDetail {
  /** The call number as given, trimmed. */
  callNumber: string;
  status: CallNumberStatus;
  /** `found` and `not-mapped`: the floor's id. */
  floorId?: string;
  /** `found`: the stack's location id, and its LibCal id. */
  locationId?: string;
  libcalId?: number;
  /** `found` and `not-mapped`: the stack's name. */
  stack?: string;
  /** `found` and `not-mapped`: the range that holds it. */
  range?: CallNumberRange;
  /** Where it is, in words for the visitor (`answerSentence()` in catalog.js gives the same). */
  sentence: string;
}

/** Result from indexing and matching a Library of Congress call number query. */
export interface CallNumberMatch {
  query: string;
  normalized: string;
  floor: FloorplanFloor;
  location: FloorplanLocation;
  range: CallNumberRange;
  specificity: number;
}

/** A single human-readable step in a computed route or tour. */
export interface FloorplanRouteStep {
  index: number;
  floorId: string;
  floorLabel: string;
  /** `note`: a tour leg that could not be routed (no line is drawn for it). */
  kind: 'start' | 'walk' | 'turn' | 'transition' | 'arrive' | 'stop' | 'note';
  instruction: string;
  /** A tour stop's number, from 1 (its map badge). */
  stop?: number;
  x: number;
  y: number;
  toFloorId?: string;
  transitionKind?: 'elevator' | 'stairs' | 'ramp' | 'passage';
  locationId?: string;
}

/** Polyline path drawn on one floor for an active route. */
export interface FloorplanFloorPath {
  floorId: string;
  points: [number, number][];
}

/** Computed single-floor, multi-floor, or tour route ready to render and announce. */
export interface FloorplanComputedRoute {
  id?: string;
  title: string;
  fromId?: string;
  toId?: string;
  accessible: boolean;
  /** Drawn from pin to pin (no corridor graph on a floor): the line is approximate. */
  usedFallback?: boolean;
  /** A tour with a leg that could not be routed (a `note` step says which). */
  incomplete?: boolean;
  /** One line per visit to a floor: a floor can have more than one. */
  floors: FloorplanFloorPath[];
  steps: FloorplanRouteStep[];
}
