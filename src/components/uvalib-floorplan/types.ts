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

/** Live or static availability status for a room or space. */
export type FloorplanStatus = 'available' | 'occupied' | 'unavailable' | 'restricted';

/** A Library of Congress call-number span held at a location. */
export interface CallNumberRange {
  /** Starting call number or class prefix (for example `"H"`, `"HQ 1"`, `"ML 410"`). */
  from: string;
  /** Ending call number or class prefix (for example `"J"`, `"HQ 2044"`). Defaults to `from`. */
  to?: string;
  /** Optional display label (for example `"Social Sciences (H–J)"`). */
  label?: string;
  /** Optional physical shelf/bay detail (for example `"Mobile stacks, rows 4–12"`). */
  shelf?: string;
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
  label: string;
  shortLabel?: string;
  level?: number;
  /** SVG viewBox width (default 1000). */
  width?: number;
  /** SVG viewBox height (default 640). */
  height?: number;
  /** Optional raster/SVG floorplan backdrop URL (supports `data:` URLs for MCP Apps). */
  image?: string;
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
