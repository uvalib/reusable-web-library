import { placeLabels } from './labels.js';
import { css, html, nothing, svg, unsafeCSS, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import { guard } from 'lit/directives/guard.js';
import { trackEvent } from '../../base/analytics.js';
import { precedingHeadingLevel } from '../../base/heading-level.js';
import { installLightDomStyles } from '../../base/light-dom-styles.js';
import { isEmbedded } from '../../base/navigate.js';
import { normalize, safeHref, SourceChildren } from '../../base/source-children.js';
import { UvalibElement } from '../../base/UvalibElement.js';
import { answerSentence, floorPhrase } from '../../catalog.js';
import { accessible } from '../../styles/accessible.js';
import {
  findCallNumberLocations,
  isCallNumberQuery,
  locateCallNumber,
  type CallNumberOptions,
  type CallNumberResult,
} from './call-number.js';
import {
  ageText,
  clock,
  dateInNewYork,
  longDate,
  parseInstant,
} from '../uvalib-time-slots/slot-time.js';
import { drawingFor, markDrawingRoles } from './drawing.js';
import { drawingTheme } from './drawing-theme.js';
import { floorplanRouting, loadFloorplanRouting } from './lazy.js';
import { LIBRARY_SHAPES, shapeKinds, type FloorShape } from './shapes.js';
import type {
  CallNumberMatch,
  CallNumberRange,
  FloorplanAvailability,
  FloorplanAvailabilityInfo,
  FloorplanAvailabilityMap,
  FloorplanBusyness,
  FloorplanBusynessComparison,
  FloorplanBusynessLevel,
  FloorplanBusynessSummary,
  FloorplanCallNumberDetail,
  FloorplanFreeTime,
  LibmapsDrawing,
  LibmapsIndexEntry,
  LibmapsLibrary,
  FloorplanComputedRoute,
  FloorplanData,
  FloorplanFloor,
  FloorplanLocation,
  FloorplanLocationKind,
  FloorplanRouteStep,
  FloorplanStatus,
  FloorplanViewMode,
} from './types.js';

export type {
  CallNumberMatch,
  CallNumberRange,
  CallNumberStatus,
  FloorplanAvailability,
  FloorplanAvailabilityInfo,
  FloorplanAvailabilityMap,
  FloorplanAvailabilityValue,
  FloorplanBusyness,
  FloorplanBusynessComparison,
  FloorplanBusynessLevel,
  FloorplanBusynessSummary,
  FloorplanCallNumberDetail,
  FloorplanComputedRoute,
  FloorplanConnection,
  FloorplanFreeTime,
  FloorplanData,
  FloorplanEdge,
  FloorplanFloor,
  FloorplanFloorPath,
  FloorplanLocation,
  FloorplanLocationKind,
  FloorplanNode,
  FloorplanRoutePreset,
  FloorplanRouteStep,
  FloorplanStatus,
  FloorplanTourStop,
  FloorplanViewMode,
  FloorplanWall,
} from './types.js';

export {
  compareCallNumbers,
  findCallNumberLocations,
  isCallNumberQuery,
  locateCallNumber,
  matchCallNumberRange,
  matchSudocRange,
  parseCallNumber,
} from './call-number.js';
export type { CallNumberOptions, CallNumberResult } from './call-number.js';
export { buildDrawing } from './drawing.js';
// The routing functions are exported from routing.js (and the package root), not from here:
// this module loads them only when a route is asked for (lazy.ts).

const TAG = 'uvalib-floorplan';
const DEFAULT_LABEL = 'Library floorplan';
// Said in the panel, and laid out (unread) while a library loads.
const CHOOSE_A_PLACE =
  'Select a room, study space, resource, or stack area on the floorplan or from Spaces to view details, call-number ranges, and directions.';
const NO_MATCHES = 'No rooms, spaces, or resources match your filter.';
const NO_ROUTES =
  "These maps don't have walking routes, so step-free routes can't be shown here. Library staff can help with an accessible way to any floor.";
const DEFAULT_WIDTH = 1000;
const DEFAULT_HEIGHT = 640;
const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
const DEFAULT_TILT = 54;
const DEFAULT_YAW = -22;
const MIN_TILT = 34;
const MAX_TILT = 68;
const MIN_YAW = -42;
const MAX_YAW = 42;

/** The analytics debounce: one `zoom` event a second after the last zoom button press. */
export const floorplanTiming = { analytics: 1000, busyTick: 60000 };

let nextUid = 0;

type PanelTab = 'spaces' | 'details' | 'directions';

type FilterGroup = 'all' | 'space' | 'room' | 'stacks' | 'resource' | 'service' | 'amenity';

const FILTER_LABELS: { id: FilterGroup; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'space', label: 'Study spaces' },
  { id: 'room', label: 'Rooms' },
  { id: 'stacks', label: 'Stacks & books' },
  { id: 'resource', label: 'Resources' },
  { id: 'service', label: 'Services' },
  { id: 'amenity', label: 'Wayfinding' },
];

const KIND_TO_GROUP: Record<FloorplanLocationKind, FilterGroup> = {
  space: 'space',
  room: 'room',
  stacks: 'stacks',
  resource: 'resource',
  service: 'service',
  amenity: 'amenity',
  entrance: 'amenity',
  stairs: 'amenity',
  elevator: 'amenity',
  ramp: 'amenity',
  restroom: 'amenity',
};

const KIND_NAME: Record<FloorplanLocationKind, string> = {
  room: 'Room',
  space: 'Study space',
  stacks: 'Book stacks',
  resource: 'Resource',
  service: 'Service desk',
  amenity: 'Amenity',
  entrance: 'Entrance',
  stairs: 'Stairs',
  elevator: 'Elevator',
  ramp: 'Accessible ramp',
  restroom: 'Restrooms',
};

const STATUS_LABEL: Record<FloorplanStatus, string> = {
  available: 'Available',
  occupied: 'In use',
  unavailable: 'Unavailable',
  restricted: 'Staff / restricted',
};

/** Availability in words: always shown with its glyph, never as colour alone. */
const AVAILABILITY_LABEL: Record<FloorplanAvailability, string> = {
  available: 'Available',
  busy: 'Booked',
  closed: 'Closed',
  unknown: 'Availability unknown',
};
const AVAILABILITY_STATES = Object.keys(AVAILABILITY_LABEL) as FloorplanAvailability[];

/** Each availability's glyph (in a 18×18 box centred on 0): a tick, a clock, a cross, a "?". */
function availabilityGlyph(state: FloorplanAvailability) {
  switch (state) {
    case 'available':
      return svg`<path d="M-4.5 0.5L-1.5 3.5L4.5 -3.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
    case 'busy':
      return svg`<circle r="5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M0 -3V0L2.5 1.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`;
    case 'closed':
      return svg`<path d="M-4 -4L4 4M4 -4L-4 4" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>`;
    default:
      return svg`<path d="M-2.6 -2.4a2.7 2.7 0 1 1 3.6 2.5c-0.8 0.4-1 0.9-1 1.7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="0" cy="4.6" r="1.2" fill="currentColor"/>`;
  }
}

/** A per-space or window label: plain text, one line's worth. */
const shortLabel = (v: unknown, max = 60): string => {
  const t = typeof v === 'string' ? normalize(v) : '';
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
};

/** `availability`'s entry for one space, checked: the state, a label and free times, or undefined. */
function readAvailability(v: unknown): FloorplanAvailabilityInfo | undefined {
  if (typeof v === 'string') {
    return AVAILABILITY_STATES.includes(v as FloorplanAvailability)
      ? { status: v as FloorplanAvailability }
      : undefined;
  }
  if (!v || typeof v !== 'object') return undefined;
  const o = v as Partial<FloorplanAvailabilityInfo>;
  if (!AVAILABILITY_STATES.includes(o.status as FloorplanAvailability)) return undefined;
  const info: FloorplanAvailabilityInfo = { status: o.status as FloorplanAvailability };
  const label = shortLabel(o.label);
  if (label) info.label = label;
  if (Array.isArray(o.freeTimes)) {
    info.freeTimes = o.freeTimes.filter(
      (t): t is FloorplanFreeTime =>
        Boolean(t) &&
        typeof t === 'object' &&
        typeof t.start === 'string' &&
        typeof t.end === 'string',
    );
  }
  return info;
}

/** A space's free times in New York time, in order: `2pm–3pm`, each with its New York date. */
function freeWindows(times: FloorplanFreeTime[]): { date: string; text: string }[] {
  return times
    .map((t) => ({ start: parseInstant(t.start), end: parseInstant(t.end) }))
    .filter((t) => Number.isFinite(t.start) && Number.isFinite(t.end) && t.end > t.start)
    .sort((a, b) => a.start - b.start)
    .map((t) => ({ date: dateInNewYork(t.start), text: `${clock(t.start)}–${clock(t.end)}` }));
}

/** "today" or "Tuesday, December 15" for a New York date. */
const dayName = (date: string) => (date === dateInNewYork(Date.now()) ? 'today' : longDate(date));

const glyphIcon = (glyph: unknown) =>
  html`<svg class="fp-avail-glyph" viewBox="-7 -7 14 14" width="14" height="14" aria-hidden="true">
    ${glyph}
  </svg>`;
const availabilityIcon = (state: FloorplanAvailability) => glyphIcon(availabilityGlyph(state));

/** Busyness in words: always shown with its glyph, never as colour alone. */
const BUSY_LABEL: Record<FloorplanBusynessLevel, string> = {
  'not-busy': 'Not busy',
  'a-little-busy': 'A little busy',
  busy: 'Busy',
  'very-busy': 'Very busy',
  unknown: 'Unknown',
};
/** The filled part of each level's ring: none, a quarter, a half, all; "?" when unknown. */
const BUSY_FILL: Partial<Record<FloorplanBusynessLevel, string>> = {
  'a-little-busy': 'M0 0V-5.5A5.5 5.5 0 0 1 5.5 0Z',
  busy: 'M0 -5.5A5.5 5.5 0 0 1 0 5.5Z',
  'very-busy': 'M0 -5.5A5.5 5.5 0 1 1 0 5.5A5.5 5.5 0 1 1 0 -5.5Z',
};
const busyIcon = (level: FloorplanBusynessLevel) =>
  glyphIcon(
    level === 'unknown'
      ? availabilityGlyph('unknown')
      : svg`<circle r="5.5" fill="none" stroke="currentColor" stroke-width="1.6"/>${
          BUSY_FILL[level] ? svg`<path d=${BUSY_FILL[level]} fill="currentColor"/>` : nothing
        }`,
  );

/** A place's details line starts so (with its note and source); the answer's parts don't. */
const HOW_BUSY = 'How busy: ';
const COMPARED: Record<FloorplanBusynessComparison, string> = {
  busier: 'busier than usual',
  usual: 'as busy as usual',
  quieter: 'quieter than usual',
};
/** The levels "Not busy only" keeps, and each level's place in "Quieter first". */
const QUIET: FloorplanBusynessLevel[] = ['not-busy', 'a-little-busy', 'busy', 'very-busy'];

/** A `busyness` summary, checked: an unknown level is `unknown`; an unreadable time, NaN. */
function readBusy(v: unknown) {
  if (!v || typeof v !== 'object') return undefined;
  const o = v as Partial<FloorplanBusynessSummary>;
  const level: FloorplanBusynessLevel =
    typeof o.level === 'string' && Object.hasOwn(BUSY_LABEL, o.level) ? o.level : 'unknown';
  const p = o.percent;
  const percent =
    level !== 'unknown' && typeof p === 'number' && Number.isFinite(p)
      ? Math.round(Math.min(100, Math.max(0, p)))
      : undefined;
  const c = o.comparison;
  return {
    level,
    words: `${BUSY_LABEL[level]}${percent === undefined ? '' : `, about ${percent}% full`}`,
    // The same words as <uvalib-popular-times>'s comparison, after the level and percent.
    compared:
      typeof c === 'string' && Object.hasOwn(COMPARED, c)
        ? `, ${COMPARED[c as FloorplanBusynessComparison]}`
        : '',
    at: parseInstant(o.updated),
    note: shortLabel(o.note, 160),
    source: shortLabel(o.source),
  };
}

/** A library slug: what may name a module of the package's own floor plans. */
const SLUG = /^[a-z][a-z0-9-]{0,40}$/;
/** A floor id that may name its drawing's module (`floorplans/<slug>/<floor>.js`). */
const FLOOR_ID = /^[a-z0-9][a-z0-9-]{0,40}$/;

declare const __UVALIB_FLOORPLANS_BASE__: string | undefined;

/**
 * Where `library="…"` and `libraries="…"` load the package's own floor plans from (a dynamic
 * `import()` of `floorplans/index.js`, a library's directory `floorplans/<slug>/directory.js`,
 * and each shown floor's drawing, `floorplans/<slug>/<floor>.js`, when the data has none). Set in the CDN build, next to
 * the component (`…/v1/floorplans/`); `null` in the npm build, where a bundler could not follow a
 * computed import: there, import the library (`@uvalib/web-components/floorplans/shannon.js`) and
 * give it as `data` or in `libraries`, or point this at a copy of the CDN's floor plans. Never
 * used in an embedded view or with `no-fetch`.
 */
export const floorplanLoader: { resolve: ((name: string) => string) | null } = {
  resolve:
    typeof __UVALIB_FLOORPLANS_BASE__ === 'string'
      ? (name) => new URL(`${__UVALIB_FLOORPLANS_BASE__}${name}.js`, import.meta.url).href
      : null,
};

/** The libraries' index and data modules, imported once per URL. */
const loaded = new Map<string, Promise<unknown>>();
function loadModule(name: string): Promise<unknown> {
  const url = floorplanLoader.resolve?.(name);
  if (!url) return Promise.reject(new Error('no floor plans to load from'));
  let p = loaded.get(url);
  if (!p) {
    p = import(/* @vite-ignore */ /* webpackIgnore: true */ url);
    p.catch(() => loaded.delete(url));
    loaded.set(url, p);
  }
  return p;
}

/** Is it a library's synced data (`floorplans/<slug>.js`)? */
const isLibrary = (v: unknown): v is LibmapsLibrary =>
  Boolean(v && typeof v === 'object' && typeof (v as LibmapsLibrary).slug === 'string');

const VALID_KINDS = new Set<string>(Object.keys(KIND_NAME));
const VALID_STATUSES = new Set<string>(Object.keys(STATUS_LABEL));

/**
 * A backdrop image's URL, or `null` when it may not be used: a `data:` PNG, JPEG, GIF or WebP
 * always; otherwise, only when `remote` (no `no-fetch`, not an embedded view), a same-origin
 * http(s) raster file. Never SVG (an SVG image is a document) and never another origin.
 */
function safeImageSrc(src: string, doc: Document, remote: boolean): string | null {
  const trimmed = src.trim();
  if (!trimmed) return null;
  if (/^data:/i.test(trimmed)) {
    return /^data:image\/(png|jpeg|gif|webp)[;,]/i.test(trimmed) ? trimmed : null;
  }
  if (!remote) return null;
  try {
    const url = new URL(trimmed, doc.baseURI);
    const origin = doc.defaultView?.location.origin ?? new URL(doc.URL).origin;
    if (!/^https?:$/.test(url.protocol) || url.origin !== origin) return null;
    if (/\.svgz?$/i.test(url.pathname)) return null;
    return url.href;
  } catch {
    return null;
  }
}

const isList = (v: unknown) => v === undefined || Array.isArray(v);

/**
 * Why `raw` is not floorplan data (a message for the load error), or `''` when it is: a
 * `floors` list, each floor with an id, a label and a `locations` list, each location with an
 * id, a name, a known kind and numeric x and y.
 */
export function checkData(raw: unknown): string {
  const d = raw as FloorplanData | null;
  if (!d || typeof d !== 'object' || !Array.isArray(d.floors)) {
    return 'the data has no floors list.';
  }
  if (!isList(d.connections) || !isList(d.routes)) {
    return 'connections and routes must be lists.';
  }
  for (const f of d.floors) {
    if (
      !f ||
      typeof f !== 'object' ||
      typeof f.id !== 'string' ||
      typeof f.label !== 'string' ||
      !Array.isArray(f.locations) ||
      !isList(f.nodes) ||
      !isList(f.edges) ||
      !isList(f.architecture)
    ) {
      return 'each floor needs an id, a label and a list of locations.';
    }
    const objects = (list?: unknown[]) => (list ?? []).every((x) => x && typeof x === 'object');
    if (!objects(f.nodes) || !objects(f.edges) || !objects(f.architecture)) {
      return 'nodes, edges and architecture entries must be objects.';
    }
    for (const l of f.locations) {
      if (
        l?.callNumbers !== undefined &&
        (!Array.isArray(l.callNumbers) ||
          !l.callNumbers.every((r) => r && typeof r === 'object' && typeof r.from === 'string'))
      ) {
        return 'each call-number range needs a from call number.';
      }
      if (
        !l ||
        typeof l !== 'object' ||
        typeof l.id !== 'string' ||
        typeof l.name !== 'string' ||
        !VALID_KINDS.has(l.kind) ||
        !Number.isFinite(l.x) ||
        !Number.isFinite(l.y)
      ) {
        return 'each location needs an id, a name, a known kind, and x and y numbers.';
      }
    }
  }
  return '';
}

/**
 * "On" a floor in a sentence (issue #99): its short name ("on the fourth floor", "on the second
 * floor (Georges Student Center)"), else its label as it is ("on First Floor").
 */
const onFloor = (floor: FloorplanFloor): string => {
  const phrase = floorPhrase(floor);
  return phrase ? `on ${phrase}` : 'on its floor';
};

function parseCallNumberAttr(raw: string): CallNumberRange[] {
  return raw
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const m = /^(.+?)\s*[-–—]\s*(.+)$/.exec(part);
      if (m) return { from: m[1]!.trim(), to: m[2]!.trim() };
      return { from: part };
    });
}

/**
 * Kept with `no-style`: container query responsive layout, visually-hidden live & skip regions,
 * the open lists of the map's own controls as opaque panels (a list drawn over the map must hide
 * it to be read),
 * stage sizing without viewport units (for MCP App auto-height frames), 44px controls, and
 * `[hidden]`. `host` is `:host` or the tag.
 */
const structuralRules = (host: string) => {
  const hostIs = (sel: string) => (host === ':host' ? `:host(${sel})` : `${host}${sel}`);
  return `
    ${host} {
      display: block;
      position: relative;
      container-type: inline-size;
      min-inline-size: 0;
      max-inline-size: 100%;
      box-sizing: border-box;
    }
    ${host} *, ${host} *::before, ${host} *::after { box-sizing: border-box; }
    ${host}[hidden], ${host} [hidden] { display: none !important; }
    ${host} .visually-hidden {
      position: absolute !important;
      width: 1px !important;
      height: 1px !important;
      margin: -1px !important;
      padding: 0 !important;
      overflow: hidden !important;
      clip: rect(0, 0, 0, 0) !important;
      white-space: nowrap !important;
      border: 0 !important;
    }
    /* The skip link: hidden (as .visually-hidden) until focused, then a row of its own at the top
       of the component, inside its box: never drawn over the page above it, nor over the
       component's own controls (issue #97). */
    ${host} .fp-skip:not(:focus) {
      position: absolute !important;
      width: 1px !important;
      height: 1px !important;
      min-block-size: 0 !important;
      min-inline-size: 0 !important;
      margin: -1px !important;
      padding: 0 !important;
      overflow: hidden !important;
      clip: rect(0, 0, 0, 0) !important;
      white-space: nowrap !important;
      border: 0 !important;
    }
    ${host} .fp-skip:focus {
      position: relative;
      justify-self: start;
      z-index: 1;
      min-block-size: 44px;
      max-inline-size: 100%;
      padding: 0.5rem 0.75rem;
    }
    ${host} .fp-shell { display: grid; gap: 0.75rem; min-inline-size: 0; }
    /* Loading a library (renderLoadingPlan()): the status text over a hidden copy of the plan's
       boxes (the same classes, so the same sizes), with the map's and the directory's areas
       drawn as plain fills. Nothing animates. --uvalib-floorplan-min-height holds a page's own
       height meanwhile. */
    ${host} .fp-shell.is-loading {
      position: relative;
      align-content: start;
      min-block-size: var(--uvalib-floorplan-min-height, auto);
    }
    ${host} .fp-loading-note {
      position: absolute;
      inset-block-start: 0;
      inset-inline-start: 0;
      z-index: 1;
      margin: 0;
      max-inline-size: 100%;
    }
    ${host} .fp-skeleton { display: grid; gap: 0.75rem; min-inline-size: 0; visibility: hidden; }
    ${host} .fp-sk-words::before { content: attr(data-words); }
    ${host} .fp-skeleton :is(.fp-stage, .fp-sk-directory) { visibility: visible; }
    ${host} .fp-skeleton .fp-stage > * { visibility: hidden; }
    ${host} .fp-header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem 1rem;
      min-inline-size: 0;
    }
    ${host} .fp-title-group { min-inline-size: 0; flex: 1 1 12rem; }
    ${host} .fp-heading { margin: 0; overflow-wrap: anywhere; }
    ${host} .fp-subtitle { margin: 0.125rem 0 0; overflow-wrap: anywhere; }
    ${host} .fp-floors { display: flex; flex-wrap: wrap; gap: 0.375rem; }
    ${host} .fp-search-row { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: end; min-inline-size: 0; }
    ${host} .fp-search-field { flex: 1 1 14rem; min-inline-size: 0; display: grid; gap: 0.25rem; }
    ${host} .fp-search-input-wrap { display: flex; gap: 0.375rem; min-inline-size: 0; }
    ${host} .fp-search-input { flex: 1 1 auto; min-inline-size: 0; min-block-size: 44px; }
    ${host} .fp-chips { display: flex; flex-wrap: wrap; gap: 0.375rem; min-inline-size: 0; }
    ${host} .fp-body { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0.75rem; min-inline-size: 0; }
    ${host} .fp-stage {
      position: relative;
      min-inline-size: 0;
      block-size: var(--uvalib-floorplan-height, 16rem);
      overflow: hidden;
    }
    ${host} .fp-stage.is-overview {
      block-size: auto;
      min-block-size: var(--uvalib-floorplan-height, 18rem);
    }
    ${host} .fp-stage-3d {
      position: relative;
      display: grid;
      gap: 0.75rem;
      padding: 0.75rem;
      min-inline-size: 0;
      max-inline-size: 100%;
      overflow: hidden;
    }
    ${host} .fp-stack-list {
      display: grid;
      gap: 0.75rem;
      margin: 0;
      padding: 0;
      list-style: none;
      min-inline-size: 0;
    }
    ${host} .fp-stack-row {
      inline-size: 100%;
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 0.5rem;
      align-items: center;
      text-align: start;
      padding: 0.5rem 0.625rem;
      min-inline-size: 0;
      max-inline-size: 100%;
    }
    ${host} .fp-slab-perspective {
      perspective: 900px;
      display: flex;
      align-items: center;
      justify-content: center;
      min-inline-size: 0;
      overflow: hidden;
      padding: 0.5rem 0.25rem;
    }
    ${host} .fp-slab-3d {
      inline-size: min(100%, 9.5rem);
      aspect-ratio: 4 / 3;
      transform-style: preserve-3d;
      pointer-events: none;
    }
    ${host} .fp-slab-info {
      display: grid;
      gap: 0.25rem;
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    ${host} .fp-overview-hint { margin: 0; }
    /* The map's own controls: a bar in the 3D stack and above a floor's map (never over it). */
    ${host} .fp-overview-bar {
      position: relative;
      z-index: 6;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem;
      min-inline-size: 0;
    }
    ${host} .fp-stage.has-bar { block-size: auto; display: grid; grid-template-rows: auto auto; }
    ${host} .fp-stage.has-bar :is(.fp-viewport, .fp-sk-viewport) { block-size: var(--uvalib-floorplan-height, 16rem); }
    ${host} .fp-stage-top.is-bar {
      position: relative;
      inset: auto;
      justify-content: flex-start;
      padding: 0.5rem;
      pointer-events: auto;
      z-index: 6;
      min-inline-size: 0;
    }
    ${host} .fp-menu { min-inline-size: 0; max-inline-size: 100%; }
    ${host} :is(.fp-menu-toggle, .fp-slab-title, .fp-all-floors) {
      display: inline-flex;
      align-items: center;
      gap: 0.375rem;
      text-align: start;
    }
    ${host} :is(.fp-caret, .fp-chevron) { flex: none; }
    /* The open list: over the stage, below its bar, scrolled when long. */
    ${host} .fp-menu-list {
      position: absolute;
      inset-block-start: calc(100% + 0.25rem);
      inset-inline-start: 0;
      z-index: 12;
      inline-size: max-content;
      min-inline-size: min(12rem, calc(100% - 1rem));
      max-inline-size: calc(100% - 1rem);
      max-block-size: min(16.5rem, calc(var(--uvalib-floorplan-height, 16rem) - 1rem));
      overflow-y: auto;
      margin: 0;
      padding: 0.25rem;
      list-style: none;
      display: grid;
      gap: 0.25rem;
      background: var(--uva-color-surface-raised, #ffffff);
      color: var(--uva-color-text, #2b2b2b);
      border: 1px solid var(--uva-color-control-border, #808080);
      border-radius: 4px;
    }
    ${host} .fp-stage-top.is-bar .fp-menu-list { inset-inline-start: 0.5rem; }
    ${host} .fp-menu-item { inline-size: 100%; text-align: start; justify-content: flex-start; }
    ${host} .fp-menu-item:focus-visible {
      outline: 3px solid var(--uva-color-focus, var(--uva-brand-orange, #e57200));
      outline-offset: -3px;
      box-shadow: inset 0 0 0 5px var(--uva-color-text, #2b2b2b);
    }
    ${host} .fp-orbit {
      display: flex;
      flex-wrap: wrap;
      justify-self: end;
      max-inline-size: 100%;
    }
    ${host} .fp-viewport {
      position: relative;
      inline-size: 100%;
      block-size: 100%;
      overflow: hidden;
      touch-action: pan-y pinch-zoom;
    }
    ${host} .fp-viewport.is-zoomed { touch-action: none; }
    ${host} .fp-svg { display: block; inline-size: 100%; block-size: 100%; user-select: none; }
    ${host} .fp-zoom {
      position: absolute;
      inset-inline-end: 0.5rem;
      inset-block-end: 0.5rem;
      display: flex;
      flex-direction: column;
      z-index: 5;
    }
    ${host} .fp-stage-top {
      position: absolute;
      inset-inline-start: 0.5rem;
      inset-inline-end: 0.5rem;
      inset-block-start: 0.5rem;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 0.375rem;
      pointer-events: none;
      z-index: 4;
    }
    ${host} .fp-stage-top .fp-pill { pointer-events: none; }
    ${host} .fp-pins { position: absolute; inset: 0; pointer-events: none; }
    ${host} .fp-pin {
      position: absolute;
      inset-inline-start: 0;
      inset-block-start: 0;
      inline-size: 44px;
      block-size: 44px;
      margin: -22px 0 0 -22px;
      padding: 0;
      border: 0;
      border-radius: 50%;
      background: transparent;
      color: inherit;
      font: inherit;
      display: grid;
      place-items: center;
      cursor: pointer;
      pointer-events: auto;
    }
    ${host} .fp-pin:disabled { cursor: default; pointer-events: none; opacity: 0.45; }
    ${host} .fp-pin-dot {
      inline-size: 28px;
      block-size: 28px;
      border-radius: 50%;
      display: grid;
      place-items: center;
      background: var(--uva-color-accent-bg, var(--uva-brand-blue, #232d4b));
      color: var(--uva-color-on-accent, #ffffff);
      border: 2px solid var(--uva-color-on-accent, #ffffff);
      box-shadow: 0 1px 3px var(--uva-color-shadow, rgba(0, 0, 0, 0.3));
    }
    ${host} .fp-pin.kind-service .fp-pin-dot,
    ${host} .fp-pin.kind-entrance .fp-pin-dot {
      background: var(--uva-color-button-bg, #007bac);
    }
    ${host} .fp-pin-glyph { display: block; overflow: visible; }
    /* Selected or hovered: a ring and a larger dot, not colour alone. */
    ${host} .fp-pin:is(.is-selected, .is-hover) .fp-pin-dot {
      outline: 3px solid var(--uva-color-focus, var(--uva-brand-orange, #e57200));
      outline-offset: 2px;
    }
    ${host} .fp-pin.is-selected .fp-pin-dot { transform: scale(1.15); }
    ${host} .fp-pin:focus-visible {
      outline: 3px solid var(--uva-color-focus, var(--uva-brand-orange, #e57200));
      outline-offset: -3px;
    }
    ${host} .fp-pin-caption {
      position: absolute;
      inset-block-start: calc(100% - 6px);
      inset-inline-start: 50%;
      transform: translateX(-50%);
      visibility: hidden;
      display: block;
      inline-size: max-content;
      max-inline-size: 9rem;
      max-block-size: 2.6em;
      padding: 0 0.25rem;
      border-radius: 3px;
      overflow: hidden;
      text-align: center;
      white-space: normal;
      overflow-wrap: anywhere;
      font-size: max(12px, 0.75rem);
      font-weight: 700;
      line-height: 1.3;
      color: var(--uva-color-text, #2b2b2b);
      background: var(--uva-color-surface, #ffffff);
      pointer-events: none;
    }
    ${host} .fp-pin:disabled .fp-pin-caption { display: none; }
    ${host} .fp-pin.is-zone:not(:has(.fp-avail-badge)) .fp-pin-caption {
      inset-block-start: 50%; transform: translate(-50%, -50%);
    }

    /* The SVG map's own paint: kept with no-style (a map without it is blank). */
    ${host} .fp-arch-shell { fill: var(--uva-color-surface, #ffffff); stroke: var(--uva-color-text, #2b2b2b); stroke-width: 2.5; }
    ${host} .fp-arch-corridor { fill: var(--uva-color-surface-raised, #ffffff); stroke: var(--uva-color-border, #dadada); stroke-width: 1.5; }
    ${host} .fp-arch-block { fill: var(--uva-color-track, #e5e7eb); stroke: var(--uva-color-control-border, #808080); stroke-width: 1.5; }
    ${host} .fp-arch-wall { fill: none; stroke: var(--uva-color-control-border, #808080); stroke-width: 1.5; }
    ${host} .fp-arch-entry { fill: none; stroke: var(--uva-color-text-muted, #4b5563); stroke-width: 2; stroke-dasharray: 6 5; }
    ${host} .fp-arch-label {
      fill: var(--uva-color-text-muted, #4b5563);
      visibility: hidden;
      font-size: calc(max(12px, .875rem) * var(--fp-label-scale, 1));
      font-weight: 700;
      letter-spacing: 0.04em;
      text-anchor: middle;
      dominant-baseline: central;
    }
    ${host} .fp-hatch { fill: none; stroke: var(--uva-color-control-border, #808080); stroke-width: 1.3; opacity: 0.55; }
    ${host} .fp-hatch-fill { stroke: none; pointer-events: none; }
    ${host} .fp-zone { cursor: pointer; }
    ${host} .fp-footprint { fill: var(--uva-color-surface-raised, #ffffff); stroke: var(--uva-color-control-border, #808080); stroke-width: 1.5; }
    ${host} .fp-footprint.is-selected,
    ${host} .fp-zone.is-hover .fp-footprint {
      stroke: var(--uva-color-focus, var(--uva-brand-orange, #e57200));
      stroke-width: 4;
    }
    ${host} .fp-footprint.is-selected { stroke-dasharray: none; stroke-width: 5; }
    ${host} .fp-footprint.is-dimmed { opacity: 0.28; }
    ${drawingTheme(host)}
    /* In light DOM the later kind fills would otherwise win on specificity. Keep the drawing
       visible under the hit area in both roots, including forced colors. */
    ${host} .fp-footprints-layer.on-drawing .fp-footprint { fill: transparent; stroke: none; }
    ${host} .on-drawing .fp-footprint.is-dimmed { fill: #ffffff; fill-opacity: 0.7; opacity: 1; }
    ${host} .fp-ring { fill: none; stroke: none; pointer-events: none; }
    /* A dark ring under the outline: 3:1 over every fill of the drawing, and around the orange. */
    ${host} .fp-ring.is-selected,
    ${host} .fp-zone.is-hover .fp-ring { stroke: #1f1f1f; stroke-width: 11; }
    ${host} .on-drawing .fp-footprint.is-selected { stroke: var(--uva-brand-orange, #e57200); stroke-width: 5; }
    ${host} .on-drawing .fp-zone.is-hover .fp-footprint { stroke: var(--uva-brand-orange, #e57200); stroke-width: 4; }
    ${host} .fp-avail-fill { pointer-events: none; }
    ${host} .fp-avail-pattern { fill: none; stroke: #1f1f1f; stroke-width: 2.5; }
    ${host} .fp-avail-dot { fill: #1f1f1f; }
    ${host} .fp-avail-badge {
      position: absolute;
      inset-block-start: 2px;
      inset-inline-end: 2px;
      inline-size: 20px;
      block-size: 20px;
      border-radius: 50%;
      display: grid;
      place-items: center;
      border: 2px solid currentColor;
      background: var(--uva-color-surface, #ffffff);
      color: var(--uva-color-text, #2b2b2b);
      pointer-events: none;
    }
    ${host} .fp-pin.is-zone .fp-avail-badge { inset: auto; }
    ${host} .fp-avail-glyph { display: block; flex: none; overflow: visible; }
    ${host} .fp-libraries { display: flex; flex-wrap: wrap; gap: 0.375rem; min-inline-size: 0; margin: 0 0 0.75rem; }
    ${host} .fp-stage-col { display: grid; gap: 0.5rem; min-inline-size: 0; align-content: start; }
    ${host} .fp-busy-box { flex: 1 1 100%; display: grid; gap: 0.125rem; min-inline-size: 0; }
    ${host} :is(.fp-busy-box p, .fp-busy-line) { margin: 0; overflow-wrap: anywhere; }
    ${host} .fp-dir-badges { display: flex; flex-wrap: wrap; gap: 0.25rem; }
    ${host} .fp-busy-small {
      margin-block-start: 0.125rem;
      font-size: 0.8125rem;
      line-height: 1.3;
      overflow-wrap: anywhere;
    }
    ${host} .fp-busy-small :is(p, .fp-busy-line) { margin: 0; font-size: inherit; }
    ${host} .fp-busy-small .fp-avail-glyph { display: inline-block; vertical-align: text-bottom; }
    ${host} :is(.fp-busy-details, .fp-compact-panel) > summary {
      display: list-item;
      list-style-position: inside;
      min-block-size: 24px;
      line-height: max(24px, 1.3em);
      cursor: pointer;
    }
    ${host} .fp-busy-details > summary {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    ${host} :is(.fp-busy-details, .fp-compact-panel) > summary:focus-visible {
      outline: 2px solid currentColor;
      outline-offset: -2px;
    }
    ${host} .fp-busy-details[open] .fp-busy-preview { display: none; }
    ${host} .fp-legend { display: flex; flex-wrap: wrap; gap: 0.375rem; margin: 0; padding: 0; list-style: none; }
    ${host} .fp-app-actions { display: contents; }
    ${host} .fp-shell.is-answer { gap: 0.5rem; }
    ${host} .fp-callout.fp-answer { display: grid; gap: 0.25rem; justify-content: stretch; padding-block: 0.5rem; }
    ${host} .fp-answer-text { margin: 0; overflow-wrap: anywhere; }
    ${host} .fp-answer-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem 0.5rem; min-inline-size: 0; }
    ${host} .fp-answer-free { overflow-wrap: anywhere; }
    ${host} .fp-book-note { margin: 0; }
    ${hostIs('[answer]')} .fp-shell.is-answer .fp-stage {
      /* The map takes what the budget leaves (fitAnswer() measures the rest): never above the
         preferred height, never below 6rem (or the preferred height, if smaller). */
      block-size: clamp(
        min(6rem, var(--uvalib-floorplan-answer-height, 11rem)),
        calc(var(--uvalib-floorplan-answer-max-height, 500px) - var(--fp-answer-rest, 0px)),
        var(--uvalib-floorplan-answer-height, 11rem)
      );
    }
    /* An answer with no plan yet (loading, or waiting for the App's data) keeps about the
       answer's room (its text and actions, about 11rem, and the map's preferred height, within
       the budget), so what follows does not jump when it arrives. */
    ${host} .fp-card.is-answer-loading {
      box-sizing: border-box;
      min-block-size: min(
        calc(var(--uvalib-floorplan-answer-height, 11rem) + 11rem),
        var(--uvalib-floorplan-answer-max-height, 500px)
      );
    }
    /* The small answer (answer-size="small", #100): the sentence over a short strip of the map
       (inert: the sentence says it all) with "Show the map" in its corner. The strip takes what
       its own budget leaves, between 6rem and its preferred height, as the answer's map does. */
    ${hostIs('[answer]')} .fp-shell.is-answer.is-small > .fp-stage {
      block-size: clamp(
        min(6rem, var(--uvalib-floorplan-answer-small-height, 9rem)),
        calc(var(--uvalib-floorplan-answer-small-max-height, 230px) - var(--fp-answer-rest, 0px)),
        var(--uvalib-floorplan-answer-small-height, 9rem)
      );
    }
    ${host} .fp-strip { position: absolute; inset: 0; }
    ${host} .fp-strip :is(.fp-stage-top, .fp-zoom, .fp-pin:not(.is-selected)) { display: none; }
    ${host} .fp-strip-btn {
      position: absolute;
      inset-block-end: 0.5rem;
      inset-inline-end: 0.5rem;
      z-index: 5;
      max-inline-size: calc(100% - 1rem);
    }
    /* Loading, the small answer keeps its own room: about 5rem of text and the strip. */
    ${host} .fp-card.is-answer-loading.is-small {
      min-block-size: min(
        calc(var(--uvalib-floorplan-answer-small-height, 9rem) + 5rem),
        var(--uvalib-floorplan-answer-small-max-height, 230px)
      );
    }
    /* A map too short for the zoom column: two columns, closer to the edge. */
    ${host} .fp-stage.is-short .fp-zoom { display: grid; grid-template-columns: repeat(2, auto); inset-block-end: 0.25rem; }
    ${host} .fp-legend-caption { margin: 0; font-weight: 600; overflow-wrap: anywhere; }
    ${host} .fp-free-times { margin: 0; display: grid; gap: 0.25rem; min-inline-size: 0; }
    ${host} .fp-free-list { display: flex; flex-wrap: wrap; gap: 0.25rem 0.375rem; margin: 0; padding: 0; list-style: none; }
    ${host} .fp-preview-dot { fill: var(--uva-color-accent-bg, var(--uva-brand-blue, #232d4b)); }
    ${host} .fp-route-casing { fill: none; stroke: var(--uva-color-surface, #ffffff); stroke-width: 8; stroke-linecap: round; stroke-linejoin: round; }
    ${host} .fp-route-line { fill: none; stroke: var(--uva-color-focus, var(--uva-brand-orange, #e57200)); stroke-width: 4.5; stroke-linecap: round; stroke-linejoin: round; }
    ${host} .fp-route-line.is-fallback { stroke-dasharray: 8 6; }
    ${host} .fp-route-arrow { fill: var(--uva-color-focus, var(--uva-brand-orange, #e57200)); }
    ${host} .fp-stop-badge {
      fill: var(--uva-color-highlight, var(--uva-brand-orange-200, #ffc999));
      stroke: var(--uva-color-focus, var(--uva-brand-orange, #e57200));
      stroke-width: 2.5;
    }
    ${host} .fp-stop-text {
      fill: var(--uva-color-on-highlight, var(--uva-grey-darkest, #2b2b2b));
      font-size: 12px;
      font-weight: 800;
      text-anchor: middle;
      dominant-baseline: central;
      pointer-events: none;
    }
    /* Pressed: underlined, not colour alone. Data-driven labels wrap at 320px. */
    ${host} :is(.fp-floor-btn, .fp-view-btn, .fp-tab-btn, .fp-chip)[aria-pressed='true'],
    ${host} :is(.fp-menu-item, .fp-slab-title)[aria-current='true'] {
      text-decoration: underline;
      text-decoration-thickness: 0.15em;
      text-underline-offset: 0.25em;
    }
    ${host} :is(.fp-floor-btn, .fp-view-btn, .fp-tab-btn, .fp-chip, .fp-btn, .fp-action-link, .fp-step-btn, .fp-dir-btn, .fp-pill, .fp-badge, .fp-stack-row, .fp-card-title, .fp-route-title, .fp-menu-toggle, .fp-menu-item, .fp-slab-title) {
      max-inline-size: 100%;
      overflow-wrap: anywhere;
      white-space: normal;
    }
    ${host} .fp-select { inline-size: 100%; min-inline-size: 0; }
    ${host} .fp-callout > span { min-inline-size: 0; overflow-wrap: anywhere; }
    /* Focus rings drawn inside: never clipped by the stage or a control group. */
    ${host} .fp-viewport:focus-visible,
    ${host} .fp-zoom button:focus-visible,
    ${host} .fp-orbit button:focus-visible {
      outline: 3px solid var(--uva-color-focus, var(--uva-brand-orange, #e57200));
      outline-offset: -3px;
    }
    /* A second, contrasting ring inside: 3:1 on the hover fill as well as the surface. */
    ${host} .fp-zoom button:focus-visible,
    ${host} .fp-orbit button:focus-visible {
      box-shadow: inset 0 0 0 5px var(--uva-color-text, #2b2b2b);
    }
    ${host} .fp-panel { min-inline-size: 0; display: grid; align-content: start; gap: 0.75rem; }
    ${host} .fp-tabs { display: flex; flex-wrap: wrap; gap: 0.375rem; }
    ${host} .fp-directory { margin: 0; padding: 0; list-style: none; display: grid; gap: 0.375rem; }
    ${host} .fp-step-btn, ${host} .fp-progress button, ${host} .fp-all-steps > summary { min-block-size: 44px; }
    ${host} .fp-all-steps > summary { cursor: pointer; padding-block: .5rem; }
    ${host} .fp-progress { display: flex; flex-wrap: wrap; gap: .5rem; }
    ${host} .fp-progress button { flex: auto; }
    ${host} .fp-progress [aria-disabled="true"] { cursor: default; border-style: dashed; color: var(--uva-color-text-muted, #4b5563); }
    ${host} .fp-route-position {
      position: absolute; top: 0; left: 0; pointer-events: none;
      width: 20px; height: 20px; margin: -10px; border-radius: 50%;
      background: var(--uva-color-link, #232d4b); border: 3px solid var(--uva-color-surface, #fff);
      outline: 2px solid var(--uva-color-link, #232d4b);
    }
    ${host} .fp-steps { margin: 0; padding-inline-start: 1.25rem; display: grid; gap: 0.5rem; }
    ${host} button, ${host} .fp-action-link {
      min-block-size: 44px;
      min-inline-size: 44px;
    }
    @container (width >= 26rem) {
      ${host} .fp-stack-row {
        grid-template-columns: minmax(7.5rem, 11rem) minmax(0, 1fr);
        gap: 0.75rem;
      }
      ${host} .fp-slab-3d {
        inline-size: min(100%, 10.5rem);
      }
    }
    @container (width < 30rem) {
      ${host} .fp-shell.has-compact-busyness :is(.fp-stage:not(.is-overview, .has-bar), .fp-stage.has-bar :is(.fp-viewport, .fp-sk-viewport)) {
        block-size: var(--uvalib-floorplan-height, max(204px, 12rem));
      }
    }
    @container (width >= 30rem) {
      ${host} .fp-stage { block-size: var(--uvalib-floorplan-height, 21rem); }
      ${host} .fp-stage.is-overview {
        block-size: auto;
        min-block-size: var(--uvalib-floorplan-height, 22rem);
      }
      ${host} .fp-stage.has-bar { block-size: auto; }
      ${host} .fp-stage.has-bar :is(.fp-viewport, .fp-sk-viewport) { block-size: var(--uvalib-floorplan-height, 21rem); }
    }
    @container (width >= 30rem) {
      ${host} .fp-card.is-answer-loading {
        min-block-size: min(
          calc(var(--uvalib-floorplan-answer-height, 16rem) + 11rem),
          var(--uvalib-floorplan-answer-max-height, 500px)
        );
      }
      ${hostIs('[answer]')} .fp-shell.is-answer .fp-stage {
        block-size: clamp(
          min(6rem, var(--uvalib-floorplan-answer-height, 16rem)),
          calc(var(--uvalib-floorplan-answer-max-height, 500px) - var(--fp-answer-rest, 0px)),
          var(--uvalib-floorplan-answer-height, 16rem)
        );
      }
    }
    @container (width >= 48rem) {
      ${hostIs(':not([compact])')} .fp-body {
        grid-template-columns: minmax(0, 1fr) minmax(17rem, 22rem);
        align-items: start;
      }
      ${hostIs(':not([compact])')} .fp-stage {
        block-size: var(--uvalib-floorplan-height, 26rem);
      }
      ${hostIs(':not([compact])')} .fp-stage.is-overview {
        block-size: auto;
        min-block-size: var(--uvalib-floorplan-height, 26rem);
      }
      ${hostIs(':not([compact])')} .fp-stage.has-bar { block-size: auto; }
      ${hostIs(':not([compact])')} .fp-stage.has-bar :is(.fp-viewport, .fp-sk-viewport) {
        block-size: var(--uvalib-floorplan-height, 26rem);
      }
    }
    @media (forced-colors: active) {
      ${host} .fp-stage,
      ${host} :is(.fp-card, .fp-sk-card),
      ${host} .fp-dir-btn,
      ${host} .fp-stack-row,
      ${host} .fp-slab-3d,
      ${host} .fp-chip,
      ${host} .fp-floor-btn,
      ${host} .fp-view-btn,
      ${host} .fp-tab-btn,
      ${host} .fp-zoom button,
      ${host} .fp-orbit button,
      ${host} .fp-action-link,
      ${host} .fp-slab-title,
      ${host} .fp-menu-toggle,
      ${host} .fp-menu-item,
      ${host} .fp-menu-list {
        border: 1px solid ButtonText !important;
      }
      ${host} .fp-route-line { stroke: Highlight !important; }
      ${host} .fp-route-arrow { fill: Highlight !important; }
      ${host} .fp-route-casing { stroke: Canvas !important; }
      ${host} .fp-footprint.is-selected,
      ${host} .fp-zone.is-hover .fp-footprint { stroke: Highlight !important; }
      ${host} .fp-stop-badge { fill: Highlight !important; stroke: CanvasText !important; }
      ${host} .fp-stop-text { fill: HighlightText !important; }
      ${host} .fp-pin-dot {
        forced-color-adjust: none;
        background: ButtonText !important;
        color: ButtonFace !important;
        border-color: ButtonFace !important;
      }
      ${host} .fp-pin:is(.is-selected, .is-hover) .fp-pin-dot,
      ${host} .fp-stack-row.is-current .fp-slab-3d { outline-color: Highlight; border-color: Highlight !important; }
      ${host} .fp-pin-caption { forced-color-adjust: none; background: Canvas; color: CanvasText; }
      ${host} .fp-avail-badge { forced-color-adjust: none; background: Canvas !important; color: CanvasText !important; border-color: CanvasText !important; }
      ${host} .fp-ring.is-selected, ${host} .fp-zone.is-hover .fp-ring { stroke: Canvas !important; }
      ${host} .on-drawing .fp-footprint.is-selected,
      ${host} .on-drawing .fp-zone.is-hover .fp-footprint { stroke: Highlight !important; }
      ${host} :is(.fp-avail, .fp-busy) { forced-color-adjust: none; background: Canvas !important; color: CanvasText !important; border-color: CanvasText !important; }
      ${host} .fp-libraries .fp-library-btn,
      ${host} .fp-busy-box { border: 1px solid ButtonText !important; }
      ${host} :is(.fp-floor-btn, .fp-view-btn, .fp-tab-btn, .fp-chip)[aria-pressed='true'],
      ${host} :is(.fp-menu-item, .fp-slab-title)[aria-current='true'] {
        forced-color-adjust: none;
        background: Highlight !important;
        color: HighlightText !important;
        border-color: Highlight !important;
      }
      ${host} :is(button, a, select, input, .fp-viewport, [tabindex]):focus-visible {
        outline-color: Highlight !important;
      }
    }
  `;
};

const shadowStructure = unsafeCSS(structuralRules(':host'));

function kindIcon(kind: FloorplanLocationKind) {
  switch (kind) {
    case 'room':
      return svg`<rect x="-6" y="-5" width="12" height="10" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M-2 5v-3h4v3" fill="none" stroke="currentColor" stroke-width="1.6"/>`;
    case 'stacks':
      return svg`<path d="M-6 -6v12M-2 -6v12M2 -6v12M6 -6v12M-7 6h14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`;
    case 'resource':
      return svg`<rect x="-6" y="-3" width="12" height="7" rx="1" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M-4 -3v-3h8v3M-3 4v3h6v-3" fill="none" stroke="currentColor" stroke-width="1.6"/>`;
    case 'service':
      return svg`<circle cx="0" cy="-3.5" r="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M-6 6c0-3 2.7-4.5 6-4.5s6 1.5 6 4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`;
    case 'elevator':
      return svg`<rect x="-6" y="-6" width="12" height="12" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M-2.5 -1L0 -3.5 2.5 -1M-2.5 1L0 3.5 2.5 1" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`;
    case 'stairs':
      return svg`<path d="M-6 5h4v-3.5h4v-3.5h4V-5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`;
    case 'ramp':
      return svg`<path d="M-6 5L6 -3M-6 5h12" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`;
    case 'entrance':
      return svg`<path d="M-2 -6h7v12h-7M-6 0h7m-2-2.5L2 0l-3 2.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`;
    case 'restroom':
      return svg`<circle cx="-3" cy="-4" r="1.5" fill="currentColor"/><path d="M-3 -1.5v7M3 -1.5v7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="3" cy="-4" r="1.5" fill="currentColor"/>`;
    case 'space':
    default:
      return svg`<circle cx="0" cy="0" r="4.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="0" cy="0" r="1.5" fill="currentColor"/>`;
  }
}

const ARCH_CLASS: Record<string, string> = {
  shell: 'fp-arch-shell',
  corridor: 'fp-arch-corridor',
  block: 'fp-arch-block',
  wall: 'fp-arch-wall',
  'entry-path': 'fp-arch-entry',
  'stacks-grid': 'fp-arch-shell',
  label: 'fp-arch-shell',
};

/** The overview's buttons: each does what dragging it does (WCAG 2.5.7). */
const ORBIT_BUTTONS = [
  { label: 'Tilt up', tilt: -8, yaw: 0, d: 'M4 11l5-5 5 5' },
  { label: 'Tilt down', tilt: 8, yaw: 0, d: 'M4 7l5 5 5-5' },
  { label: 'Rotate left', tilt: 0, yaw: -10, d: 'M11 4L6 9l5 5' },
  { label: 'Rotate right', tilt: 0, yaw: 10, d: 'M7 4l5 5-5 5' },
  { label: 'Reset 3D view', tilt: 0, yaw: 0, reset: true, d: 'M4 9a5 5 0 1 1 1.5 3.5M4 5v4h4' },
];

/** A place "Book this space" may book: a LibCal space, or a reservable hand-written place. */
const isBookable = (loc: FloorplanLocation) =>
  loc.libcal ? loc.libcal.type === 'space' : Boolean(loc.reservable);

const hasFootprint = (loc: FloorplanLocation) => Boolean(loc.box || loc.polygon?.length || loc.d);

/** "3 places match." (or, for a badge, "3 matches"). */
const matchesText = (n: number, sentence = true) =>
  sentence
    ? `${n} ${n === 1 ? 'place matches' : 'places match'}.`
    : `${n} ${n === 1 ? 'match' : 'matches'}`;

/** The text a query is looked for in (lower case). */
function haystack(loc: FloorplanLocation): string {
  return [
    loc.name,
    loc.roomNumber,
    loc.zone,
    loc.description,
    KIND_NAME[loc.kind],
    ...(loc.keywords ?? []),
    ...(loc.callNumbers?.flatMap((r) => [r.from, r.to, r.label, r.shelf]) ?? []),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

/**
 * A place button's name: "Group Study Room 214, Room 214, Room, Available", then how busy it is
 * when `busyness.spaces` says ("How busy: Busy"; no age, so the pins need no minute redraw).
 */
function accessibleName(
  loc: FloorplanLocation,
  availability?: FloorplanAvailabilityInfo,
  busy?: string,
): string {
  const parts = [loc.name];
  if (loc.roomNumber) parts.push(`Room ${loc.roomNumber}`);
  if (loc.mapLabel && !parts.join(' ').includes(loc.mapLabel)) parts.push(loc.mapLabel);
  parts.push(KIND_NAME[loc.kind]);
  if (availability) {
    parts.push(AVAILABILITY_LABEL[availability.status]);
    if (availability.label) parts.push(availability.label);
  } else if (loc.status) parts.push(STATUS_LABEL[loc.status]);
  if (busy) parts.push(busy);
  if (loc.callNumbers?.length) {
    parts.push(
      `Call numbers ${loc.callNumbers.map((r) => (r.to ? `${r.from} to ${r.to}` : r.from)).join(', ')}`,
    );
  }
  return parts.join(', ');
}

/**
 * A place's footprint: its outline (`cls`), a hatch for stacks (not over a drawing, which has
 * its own), a pattern for its availability, and a dark ring under a selected or hovered one
 * (so the outline keeps its contrast over any of a drawing's fills).
 */
function footprintShape(
  loc: FloorplanLocation,
  cls: string,
  patternId: string,
  opts: { drawing?: boolean; availability?: string; ring?: boolean } = {},
) {
  const hatch = !opts.drawing && (loc.kind === 'stacks' || loc.accent === 'stacks');
  const shape = (c: string, f?: string) =>
    loc.box
      ? svg`<rect class=${c} x=${loc.box[0]} y=${loc.box[1]} width=${loc.box[2]} height=${loc.box[3]} rx="3" fill=${f ?? nothing} />`
      : loc.d
        ? svg`<path class=${c} d=${loc.d} fill=${f ?? nothing} />`
        : svg`<polygon class=${c} points=${loc.polygon!.map((p) => p.join(',')).join(' ')} fill=${f ?? nothing} />`;
  const ring = `fp-ring${cls.includes('is-selected') ? ' is-selected' : ''}`;
  return svg`${opts.ring ? shape(ring) : nothing}${shape(cls)}${
    hatch ? shape('fp-hatch-fill', `url(#${patternId})`) : nothing
  }${
    opts.availability && opts.availability !== 'available'
      ? shape(`fp-avail-fill avail-${opts.availability}`, `url(#${patternId}-${opts.availability})`)
      : nothing
  }`;
}

/**
 * Interactive, accessible UVA Library floorplan component for finding rooms, study spaces,
 * resources, and Library of Congress call-number stack ranges, with single-floor, multi-floor,
 * and step-free accessible directions as well as curated self-guided tours.
 *
 * Works across desktop, tablet, mobile, and sandboxed AI Agent / MCP App frames with zero
 * third-party map dependencies.
 *
 * The directory (Spaces) is the main way to choose a place; the map repeats it. Each place on
 * the map is a 44px button placed in screen space (its size never depends on the zoom or the
 * frame's width), and the buttons are one tab stop: the arrow keys, Home and End move between
 * the ones in view; places a filter leaves out are disabled. The map itself is one image named
 * with the floor and its `imageAlt`. With the map focused, + and − zoom and the arrow keys pan.
 * Choosing a place from the directory moves focus to its Details heading (one level below the
 * component's). The map chooses the floor and the library itself: in the 3D overview each
 * floor's title is its button (one tab stop per floor, the current one `aria-current`; a click
 * on its slab opens it too), and with several libraries the overview's corner names the
 * current one in a button that opens a list of them; with `hide-floor-buttons` a floor's map has
 * "All floors" and a button naming the floor that opens a list of the floors, in a bar above the
 * map (never over it), in place of the row of buttons above the map ("3D Stack", the floors,
 * the library picker), which otherwise stays. Tilt and Rotate buttons do what dragging the overview does. In an embedded view (`<html data-uva-embedded>`) or with `no-fetch` nothing is
 * fetched: no `src`, and only `data:` PNG, JPEG, GIF or WebP backdrops (otherwise a backdrop
 * must be a same-origin raster file; never SVG).
 *
 * The Library's buildings come synced from LibCal LibMaps (`floorplans/<slug>.js`): give one as
 * `data`, several as `libraries` (a picker of 44px buttons), or name it with `library`. A floor
 * with a drawing (`svg`) is drawn inline from LibCal's map, rebuilt from an allowlist (a drawing
 * with anything active or external is refused); its hotspots are the place buttons. LibCal's maps
 * have no corridors, so no route is drawn: the Directions panel describes the place's floor.
 * `availability` (by LibCal space id, from the page or App) is shown in words with a glyph and a
 * pattern; `book-href` adds a booking link; `call-number` opens the stack's floor, or the floor of
 * a stack the map does not mark, and says which. `busyness` (an occupancy estimate, from the page
 * or App) is shown in words with a glyph and its age: the library's in a labelled box under the
 * title (`busyness-size="small"`: one line, with an "Estimate details" disclosure), a floor's
 * as a badge in the 3D stack and a pill on its map, a place's (`spaces`) as a line in its
 * details, a badge in its directory row and in its button's name, with "Not busy only" and
 * "Quieter first" toggles.
 *
 * @tagname uvalib-floorplan
 * @slot - Optional fallback HTML markup (`<section data-floor>` or `<ul>`/`<ol>` of locations) used when `data` is not set.
 * @csspart header - The title and floor-switcher bar.
 * @cssprop --uvalib-floorplan-paper - Background behind the synced drawing.
 * @cssprop --uvalib-floorplan-drawing-opacity - Opacity of the drawing behind the places.
 * @cssprop --uvalib-floorplan-drawing-filter - Optional CSS filter for the synced drawing.
 * @cssprop --uvalib-floorplan-drawing-line - Outline for classified hotspots.
 * @csspart stage - The interactive floorplan viewport and zoom controls.
 * @csspart panel - The companion directory, details, and directions panel.
 * @csspart directory - The list of matching spaces and rooms.
 * @fires uvalib-floorplan-floor-change - Active floor changed by the component or its methods (floor buttons, the overview, a chosen place, a call number, directions, a tour or its steps; not by setting `floor`): `detail` is `{ floorId, floor }`. Bubbles and is composed.
 * @fires uvalib-floorplan-view-change - View mode changed (`overview` or `floor`): `detail` is `{ view }`. Bubbles and is composed.
 * @fires uvalib-floorplan-select - A location was chosen (map, directory, search, `locate()`, `findCallNumber()`, a tour's stop; not by setting `selected`): `detail` is `{ location, floor, matchedRange, kind, libcalId, libcalType, availability }` (the LibCal fields for synced data). Bubbles and is composed.
 * @fires uvalib-floorplan-call-number - A call number was looked up (`call-number`, `findCallNumber()`, the search box): `detail` is `{ callNumber, status, floorId, locationId, libcalId, stack, range, sentence }` (`FloorplanCallNumberDetail`), `status` being `found`, `not-mapped` (its floor is known, its stack is not marked on the map), `not-found` or `invalid`, and `sentence` where it is in words for the visitor, the one the component shows (`answerSentence()` in catalog.js says the same without the component). Bubbles and is composed.
 * @fires uvalib-floorplan-library-change - The visitor chose a library in the picker or the map's library list: `detail` is `{ slug }`. Bubbles and is composed.
 * @fires uvalib-floorplan-route - Active route changed or cleared: `detail` is `{ route }`. Bubbles and is composed.
 * @slot actions - The App's own buttons in a place's details, after the built-in ones (shown while a place's details are; in light DOM the `slot="actions"` children are moved there). Read the place from `uvalib-floorplan-select`.
 * @fires uvalib-floorplan-expand - The answer view's "Show the whole floor" (or "Show the floor plans") was pressed: `detail` is `{ reason: 'whole-floor' }`; or the small answer's "Show the map": `{ reason: 'show-map' }`. Cancelable: cancel it to ask the host for more room first, then set `answer` to `false` (or `answer-size` to `normal`) yourself; otherwise the component leaves the answer view (focus goes to the map), or the small answer opens the full answer view (focus on its map). Bubbles and is composed.
 * @fires uvalib-floorplan-book - "Book this space" was activated (the `book-action` button, or the `book-href` link): `detail` is `{ libcalId, id, location, floor, availability, availabilityLabel, freeTimes }`. Cancelable: cancel it to say the App books it (a link is then not followed). Bubbles and is composed.
 * @fires uvalib-floorplan-navigate - A location action link was clicked: `detail` is `{ location, floor, href }`. Cancelable. Bubbles and is composed.
 * @fires uvalib-analytics-event - For `<site-analytics>`, fixed names and numbers only (never the label, building, a place or search text): `floor` (`floors`, from the floor buttons or the map's floor list, or `overview`, a floor's title or slab; the floor's position), `select` (`map`, `directory` or `search`, the place's position), `route` (`directions` or `tour`, its step count), `filter` (`search` once typing pauses, or `category`, the match count) and `zoom` (`map`, the zoom %, 1 s after the last change), `library` (`picker`, the picker or the map's library list; its position), `call-number` (the visitor's search: `found`, `not-mapped` or `not-found`, the match count), `filter` `available` or `quiet` (the count), `sort` `quieter` (the count), `book` (`button` or `link`, the place's position) and `answer` (`directions`, `whole-floor` or `show-map`, 1). Bubbles and is composed.
 * @cssprop [--uvalib-floorplan-height] - Overrides the floorplan viewport height (responsive defaults: 16rem narrow, 21rem tablet, 26rem wide). Below 30rem, with a small library busyness summary and `compact hide-directory hide-search`, the floor viewport defaults to 204px (12rem if larger).
 * @cssprop [--uvalib-floorplan-min-height] - Height held while `library` loads (the full view; not set by default) and, with base.css, before the element upgrades. Without it the loading view already takes the plan's room, drawn from the library's shape (its floors, the 3D stack, the search and chips, the map, the key and the directory, at every width); set it where the plan will be taller than that (a chosen place's details or a call number's banner below 48rem) or for an exact height before upgrade. Once the plan shows it takes its own height (unlike `--uvalib-popular-times-min-height`, not kept as a minimum).
 * @cssprop [--uvalib-floorplan-answer-height] - The map's preferred (and largest) height in the answer view (`answer`; defaults 11rem narrow, 16rem from 30rem wide). The map shrinks below it, to 6rem at least, when the view would pass `--uvalib-floorplan-answer-max-height`.
 * @cssprop [--uvalib-floorplan-answer-max-height=500px] - The answer view's height budget (`answer`; Claude's limit for an inline App): the map takes what the title, sentence, free times and actions leave, between 6rem and `--uvalib-floorplan-answer-height`, so wider fonts or longer text shrink the map, not the budget. Open Directions add to it. If the text is so long that even the smallest map does not fit, the view grows past the budget (it never scrolls inside): shorten the App's labels. Its least height, with the 6rem map, is about 330px at 320px wide for a call number (more with free times, Book and the App's buttons): for less, use `answer-size="small"`.
 * @cssprop [--uvalib-floorplan-answer-small-height=9rem] - The small answer's map strip: its preferred (and largest) height (`answer-size="small"`). It shrinks, to 6rem at least, when the small answer would pass `--uvalib-floorplan-answer-small-max-height`.
 * @cssprop [--uvalib-floorplan-answer-small-max-height=230px] - The small answer's height budget (`answer-size="small"`): the strip takes what the sentence leaves, so it fits under an App's own content (a 420px card) within a host's 500px whatever the fonts. If the sentence is so long that even a 6rem strip does not fit, it grows past the budget (it never scrolls inside).
 * @cssprop [--uva-brand-blue=#232D4B] - Primary brand accent in light mode.
 * @cssprop [--uva-brand-orange=#E57200] - Route line and focus/selection highlight.
 * @cssprop [--uva-color-surface] - Dark-mode role token: stage and shell surface.
 * @cssprop [--uva-color-surface-raised] - Dark-mode role token: cards and controls.
 * @cssprop [--uva-color-surface-hover] - Dark-mode role token: hovered controls and directory rows.
 * @cssprop [--uva-color-track] - Dark-mode role token: floorplan background blocks and badges.
 * @cssprop [--uva-color-text] - Dark-mode role token: primary text.
 * @cssprop [--uva-color-text-muted] - Dark-mode role token: muted text and labels.
 * @cssprop [--uva-color-link] - Dark-mode role token: links and active accents.
 * @cssprop [--uva-color-accent-bg] - Dark-mode role token: filled active buttons and primary pins.
 * @cssprop [--uva-color-on-accent] - Dark-mode role token: text/icons on accent fills.
 * @cssprop [--uva-color-focus] - Dark-mode role token: focus rings, selection outlines, and route paths.
 * @cssprop [--uva-color-control-border] - Dark-mode role token: control borders.
 */
export class UvalibFloorplan extends UvalibElement {
  static styles = [
    accessible,
    shadowStructure,
    css`
      :host {
        font-family: var(--uva-font-family, inherit);
        color: var(--uva-color-text, var(--uva-grey-darkest, #2b2b2b));
        line-height: 1.5;
      }

      .fp-skip {
        border: 2px solid var(--uva-color-focus, var(--uva-brand-orange, #e57200));
        border-radius: 4px;
        background: var(--uva-color-surface-raised, #fff);
        color: var(--uva-color-link, var(--uva-brand-blue, #232d4b));
        font: inherit;
        font-weight: 700;
        cursor: pointer;
      }

      .fp-panel:focus {
        outline: none;
      }

      .fp-panel:focus-visible {
        outline: 3px solid var(--uva-color-focus, var(--uva-brand-orange, #e57200));
        outline-offset: 2px;
      }

      .fp-heading {
        font-size: 1.25rem;
        font-weight: 700;
        line-height: 1.25;
        color: var(--uva-color-text, var(--uva-grey-darkest, #2b2b2b));
      }

      .fp-subtitle {
        font-size: 0.875rem;
        color: var(--uva-color-text-muted, #4b5563);
      }

      .fp-floor-btn,
      .fp-view-btn,
      .fp-chip,
      .fp-tab-btn,
      .fp-btn,
      .fp-zoom button,
      .fp-dir-btn,
      .fp-menu-toggle,
      .fp-menu-item,
      .fp-slab-title {
        font: inherit;
        cursor: pointer;
        border: 1px solid var(--uva-color-control-border, #808080);
        border-radius: 4px;
        background: var(--uva-color-surface-raised, #fff);
        color: var(--uva-color-text, var(--uva-grey-darkest, #2b2b2b));
      }

      .fp-floor-btn,
      .fp-view-btn,
      .fp-tab-btn,
      .fp-btn,
      .fp-menu-toggle,
      .fp-menu-item,
      .fp-slab-title {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.375rem;
        padding: 0.375rem 0.75rem;
        font-size: 0.9375rem;
        font-weight: 600;
      }

      .fp-floor-btn[aria-pressed='true'],
      .fp-view-btn[aria-pressed='true'],
      .fp-tab-btn[aria-pressed='true'],
      .fp-chip[aria-pressed='true'],
      .fp-menu-item[aria-current='true'],
      .fp-slab-title[aria-current='true'] {
        background: var(--uva-color-accent-bg, var(--uva-brand-blue, #232d4b));
        border-color: var(--uva-color-accent-bg, var(--uva-brand-blue, #232d4b));
        color: var(--uva-color-on-accent, #ffffff);
      }

      .fp-floor-btn:hover:not([aria-pressed='true']),
      .fp-view-btn:hover:not([aria-pressed='true']),
      .fp-tab-btn:hover:not([aria-pressed='true']),
      .fp-chip:hover:not([aria-pressed='true']),
      .fp-btn:hover,
      .fp-zoom button:hover:not(:disabled),
      .fp-dir-btn:hover,
      .fp-menu-toggle:hover,
      .fp-menu-item:hover:not([aria-current='true']),
      .fp-slab-title:hover:not([aria-current='true']),
      .fp-stack-row:hover .fp-slab-title:not([aria-current='true']) {
        background: var(--uva-color-surface-hover, #dadada);
      }

      .fp-search-label {
        font-size: 0.875rem;
        font-weight: 600;
        color: var(--uva-color-text, var(--uva-grey-darkest, #2b2b2b));
      }

      .fp-search-input,
      .fp-select {
        padding: 0.4375rem 0.625rem;
        border: 1px solid var(--uva-color-control-border, #808080);
        border-radius: 4px;
        background: var(--uva-color-surface-raised, #fff);
        color: var(--uva-color-input-text, var(--uva-color-text, #1f2937));
        font: inherit;
        min-block-size: 44px;
        max-inline-size: 100%;
      }

      .fp-chip {
        display: inline-flex;
        align-items: center;
        padding: 0.25rem 0.75rem;
        border-radius: 999px;
        font-size: 0.875rem;
        font-weight: 600;
      }

      .fp-callout {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem 0.75rem;
        padding: 0.625rem 0.75rem;
        border: 1px solid var(--uva-color-alert-info-border, #007bac);
        border-inline-start-width: 0.375rem;
        border-radius: 4px;
        background: var(--uva-color-alert-info-bg, #bfe7f7);
        color: var(--uva-color-alert-text, #2b2b2b);
        font-size: 0.9375rem;
      }

      .fp-callout.is-empty {
        border-color: var(--uva-color-alert-warning-border, #ecc602);
        background: var(--uva-color-alert-warning-bg, #fef6c8);
      }

      .fp-stage {
        border: 1px solid var(--uva-color-control-border, #808080);
        border-radius: 6px;
        background: var(--uva-color-track, #e5e7eb);
      }

      .fp-viewport {
        cursor: grab;
      }

      .fp-viewport.is-dragging {
        cursor: grabbing;
      }

      .fp-viewport:focus-visible,
      button:focus-visible,
      a:focus-visible,
      input:focus-visible,
      select:focus-visible,
      [role='button']:focus-visible {
        outline: 3px solid var(--uva-color-focus, var(--uva-brand-orange, #e57200));
        outline-offset: 2px;
      }

      .fp-pill {
        pointer-events: auto;
        display: inline-flex;
        align-items: center;
        gap: 0.375rem;
        padding: 0.1875rem 0.5rem;
        border: 1px solid var(--uva-color-control-border, #808080);
        border-radius: 999px;
        background: var(--uva-color-surface-raised, #ffffff);
        color: var(--uva-color-text, #2b2b2b);
        font-size: 0.8125rem;
        font-weight: 600;
      }

      .fp-zoom {
        border: 1px solid var(--uva-color-control-border, #808080);
        border-radius: 4px;
        overflow: hidden;
        background: var(--uva-color-surface-raised, #fff);
        box-shadow: 0 1px 4px var(--uva-color-shadow, rgba(0, 0, 0, 0.2));
      }

      .fp-zoom button {
        display: flex;
        align-items: center;
        justify-content: center;
        border: 0;
        border-radius: 0;
        font-size: 1.125rem;
        font-weight: 700;
        line-height: 1;
        padding: 0;
      }

      .fp-zoom button + button {
        border-block-start: 1px solid var(--uva-color-control-border, #808080);
      }

      .fp-stage.is-short .fp-zoom button:nth-child(2) {
        border-block-start: 0;
        border-inline-start: 1px solid var(--uva-color-control-border, #808080);
      }

      .fp-zoom button:disabled {
        background: var(--uva-color-track, #e5e7eb);
        color: var(--uva-color-text-muted, #4b5563);
        cursor: not-allowed;
      }

      /* SVG floorplan elements */
      .fp-stage-3d {
        background-color: var(--uva-color-surface, #ffffff);
        background-image:
          linear-gradient(to right, var(--uva-color-border, #dadada) 1px, transparent 1px),
          linear-gradient(to bottom, var(--uva-color-border, #dadada) 1px, transparent 1px);
        background-size: 24px 24px;
      }

      .fp-stack-row {
        border: 1px solid var(--uva-color-control-border, #808080);
        border-radius: 8px;
        background: var(--uva-color-surface-raised, #ffffff);
        color: var(--uva-color-text, #2b2b2b);
        font: inherit;
        cursor: pointer;
        transition:
          border-color 0.16s ease,
          background-color 0.16s ease;
      }

      .fp-stack-row:hover,
      .fp-stack-row:focus-within {
        border-color: var(--uva-color-focus, var(--uva-brand-orange, #e57200));
        background: var(--uva-color-surface-raised, #ffffff);
      }

      .fp-slab-3d {
        border: 2px solid var(--uva-color-control-border, #808080);
        border-radius: 6px;
        background: var(--uva-color-surface, #ffffff);
        box-shadow:
          0 5px 0 var(--uva-color-border, #dadada),
          0 10px 18px var(--uva-color-shadow, rgba(0, 0, 0, 0.18));
        overflow: hidden;
        transition:
          transform 0.2s ease,
          border-color 0.16s ease,
          box-shadow 0.2s ease;
      }

      .fp-stack-row:hover .fp-slab-3d,
      .fp-stack-row:focus-within .fp-slab-3d,
      .fp-stack-row.is-current .fp-slab-3d {
        border-color: var(--uva-color-focus, var(--uva-brand-orange, #e57200));
        box-shadow:
          0 6px 0 var(--uva-color-focus, var(--uva-brand-orange, #e57200)),
          0 14px 22px var(--uva-color-shadow, rgba(0, 0, 0, 0.24));
      }

      /* A floor with no match: its picture fades, its text keeps full contrast. */
      .fp-stack-row.is-dimmed .fp-slab-3d {
        opacity: 0.5;
      }

      .fp-slab-head {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.375rem;
      }

      /* Each floor's title is its button: a raised, bordered control with a chevron. */
      .fp-slab-title {
        font-size: 1rem;
        font-weight: 700;
        border-width: 2px;
        border-color: var(--uva-color-link, var(--uva-brand-blue, #232d4b));
      }

      .fp-slab-badges {
        display: inline-flex;
        flex-wrap: wrap;
        gap: 0.375rem;
      }

      .fp-stage-top.is-bar {
        background: var(--uva-color-surface, #ffffff);
        border-block-end: 1px solid var(--uva-color-control-border, #808080);
      }

      .fp-menu-list {
        box-shadow: 0 4px 12px var(--uva-color-shadow, rgba(0, 0, 0, 0.25));
      }

      .fp-slab-badges .fp-busy-note,
      .fp-slab-badges time,
      .fp-slab-summary {
        background-color: var(--uva-color-surface-raised, #ffffff);
      }

      .fp-slab-summary {
        margin: 0;
        padding-inline-start: 1.125rem;
        font-size: 0.8125rem;
        color: var(--uva-color-text-muted, #4b5563);
        display: grid;
        gap: 0.125rem;
      }

      .fp-orbit {
        border: 1px solid var(--uva-color-control-border, #808080);
        border-radius: 4px;
        overflow: hidden;
        background: var(--uva-color-surface-raised, #fff);
        box-shadow: 0 1px 4px var(--uva-color-shadow, rgba(0, 0, 0, 0.2));
      }

      .fp-orbit button {
        display: flex;
        align-items: center;
        justify-content: center;
        border: 0;
        border-radius: 0;
        background: var(--uva-color-surface-raised, #fff);
        color: var(--uva-color-text, #2b2b2b);
        cursor: pointer;
        padding: 0;
      }

      .fp-orbit button + button {
        border-inline-start: 1px solid var(--uva-color-control-border, #808080);
      }

      .fp-orbit button:hover {
        background: var(--uva-color-surface-hover, #dadada);
      }

      /* Footprint fills by kind (the outlines are structural) */
      .fp-footprint.kind-stacks,
      .fp-footprint.accent-stacks {
        fill: var(--uva-color-alert-info-bg, #bfe7f7);
        fill-opacity: 0.32;
      }

      .fp-footprint.kind-room,
      .fp-footprint.accent-reservable {
        fill: var(--uva-color-alert-regional-info-bg, #c8f2f4);
        fill-opacity: 0.65;
      }

      .fp-footprint.kind-space,
      .fp-footprint.accent-study {
        fill: var(--uva-color-alert-info-bg, #bfe7f7);
        fill-opacity: 0.72;
      }

      .fp-footprint.kind-service,
      .fp-footprint.accent-cafe,
      .fp-footprint.accent-accessible {
        fill: var(--uva-color-alert-warning-bg, #fef6c8);
        fill-opacity: 0.85;
      }

      .fp-footprint.accent-desk {
        fill: var(--uva-color-alert-critical-border, #b30000);
        stroke: var(--uva-color-alert-critical-border, #b30000);
        fill-opacity: 0.9;
      }

      /* Panel, cards & directory */
      .fp-card,
      .fp-sk-card {
        border: 1px solid var(--uva-color-control-border, #808080);
        border-radius: 6px;
        padding: 0.75rem;
        background: var(--uva-color-surface-raised, #fff);
        display: grid;
        gap: 0.625rem;
        min-inline-size: 0;
      }

      .fp-card-title,
      .fp-route-title {
        margin: 0;
        font-size: 1.0625rem;
        font-weight: 700;
        line-height: 1.3;
        overflow-wrap: anywhere;
      }

      .fp-meta-row {
        display: flex;
        flex-wrap: wrap;
        gap: 0.375rem;
        align-items: center;
      }

      .fp-badge {
        display: inline-flex;
        align-items: center;
        gap: 0.25rem;
        padding: 0.125rem 0.5rem;
        border: 1px solid var(--uva-color-control-border, #808080);
        border-radius: 999px;
        background: var(--uva-color-track, #e5e7eb);
        color: var(--uva-color-text, #2b2b2b);
        font-size: 0.8125rem;
        font-weight: 600;
      }

      .fp-badge.status-available {
        background: var(--uva-color-status-success-bg, #ddefdc);
        border-color: var(--uva-color-status-success-border, #4e9737);
        color: var(--uva-color-alert-text, #2b2b2b);
      }

      .fp-badge.status-occupied {
        background: var(--uva-color-alert-warning-bg, #fef6c8);
        border-color: var(--uva-color-alert-warning-border, #ecc602);
        color: var(--uva-color-alert-text, #2b2b2b);
      }

      .fp-badge.status-unavailable,
      .fp-badge.status-restricted {
        background: var(--uva-color-alert-critical-bg, #fbcfda);
        border-color: var(--uva-color-alert-critical-border, #b30000);
        color: var(--uva-color-alert-text, #2b2b2b);
      }

      .fp-avail.avail-available,
      .fp-busy.lvl-not-busy {
        background: var(--uva-color-status-success-bg, #ddefdc);
        border-color: var(--uva-color-status-success-border, #4e9737);
        color: var(--uva-color-alert-text, #2b2b2b);
      }

      .fp-avail.avail-busy,
      .fp-busy.lvl-busy {
        background: var(--uva-color-alert-warning-bg, #fef6c8);
        border-color: var(--uva-color-alert-warning-border, #ecc602);
        color: var(--uva-color-alert-text, #2b2b2b);
      }

      .fp-avail.avail-closed,
      .fp-busy.lvl-very-busy {
        background: var(--uva-color-alert-critical-bg, #fbcfda);
        border-color: var(--uva-color-alert-critical-border, #b30000);
        color: var(--uva-color-alert-text, #2b2b2b);
      }

      .fp-busy-box {
        padding: 0.5rem 0.75rem;
        border: 1px solid var(--uva-color-control-border, #808080);
        border-inline-start: 4px solid var(--uva-color-link, var(--uva-brand-blue, #232d4b));
        border-radius: 4px;
        background: var(--uva-color-surface-raised, #ffffff);
      }

      .fp-busy-head {
        font-weight: 700;
      }

      .fp-busy-meta,
      .fp-busy-note,
      .fp-busy-line {
        font-size: 0.875rem;
      }

      .fp-muted {
        color: var(--uva-color-text-muted, #4b5563);
        font-size: 0.875rem;
      }

      .fp-ranges {
        margin: 0;
        padding: 0;
        list-style: none;
        display: grid;
        gap: 0.375rem;
      }

      .fp-free-times {
        font-size: 0.875rem;
      }

      .fp-free-list li {
        padding: 0.0625rem 0.5rem;
        border: 1px solid var(--uva-color-status-success-border, #4e9737);
        border-radius: 999px;
        background: var(--uva-color-surface, #ffffff);
        color: var(--uva-color-text, #2b2b2b);
        font-variant-numeric: tabular-nums;
      }

      .fp-ranges li {
        padding: 0.375rem 0.5rem;
        border: 1px solid var(--uva-color-border, #dadada);
        border-radius: 4px;
        background: var(--uva-color-surface, #ffffff);
        font-size: 0.875rem;
      }

      .fp-ranges li.is-matched {
        border-color: var(--uva-color-focus, var(--uva-brand-orange, #e57200));
        border-inline-start-width: 4px;
      }

      .fp-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
      }

      .fp-action-link {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 0.4375rem 0.875rem;
        border-radius: 4px;
        background: var(--uva-color-button-bg, #007bac);
        color: var(--uva-color-button-text, #ffffff);
        font-weight: 600;
        text-decoration: none;
      }

      button.fp-action-link {
        border: 0;
        font: inherit;
        font-weight: 600;
        cursor: pointer;
      }

      .fp-action-link:hover {
        background: var(--uva-color-button-hover-bg, #005679);
        text-decoration: underline;
      }

      .fp-directory-wrap {
        max-block-size: 20rem;
        overflow-y: auto;
        padding-inline-end: 0.125rem;
      }

      /* Loading: the directory's room (every synced library has enough places to fill it). */
      .fp-sk-directory {
        block-size: 20rem;
        border-radius: 6px;
        background: var(--uva-color-track, #e5e7eb);
      }

      .fp-dir-btn {
        inline-size: 100%;
        display: grid;
        gap: 0.1875rem;
        text-align: start;
        padding: 0.5rem 0.625rem;
      }

      .fp-dir-btn.is-active {
        border-color: var(--uva-color-focus, var(--uva-brand-orange, #e57200));
        border-inline-start-width: 0.3125rem;
        background: var(--uva-color-surface-hover, #dadada);
      }

      .fp-dir-top {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        justify-content: space-between;
        gap: 0.25rem 0.5rem;
      }

      .fp-dir-name {
        font-weight: 700;
        overflow-wrap: anywhere;
      }

      .fp-form-row {
        display: grid;
        gap: 0.25rem;
        min-inline-size: 0;
      }

      .fp-check-label {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        min-block-size: 44px;
        font-size: 0.9375rem;
        font-weight: 600;
        cursor: pointer;
      }

      .fp-check-label input {
        inline-size: 1.125rem;
        block-size: 1.125rem;
        accent-color: var(--uva-color-accent-bg, var(--uva-brand-blue, #232d4b));
      }

      .fp-step-btn {
        display: block;
        inline-size: 100%;
        text-align: start;
        padding: 0.375rem 0.5rem;
        border: 1px solid var(--uva-color-border, #dadada);
        border-radius: 4px;
        background: var(--uva-color-surface, #ffffff);
        color: var(--uva-color-text, #2b2b2b);
        font: inherit;
        font-size: 0.9375rem;
        cursor: pointer;
      }

      .fp-step-btn:hover {
        background: var(--uva-color-surface-hover, #dadada);
      }

      .fp-step-btn.is-note {
        border-style: dashed;
        font-style: italic;
      }

      .fp-step-btn.is-active {
        border-color: var(--uva-color-focus, var(--uva-brand-orange, #e57200));
        border-inline-start-width: 4px;
      }

      .fp-error {
        padding: 0.625rem 0.75rem;
        border: 1px solid var(--uva-color-alert-critical-border, #b30000);
        border-inline-start-width: 4px;
        border-radius: 4px;
        background: var(--uva-color-alert-critical-bg, #fbcfda);
        color: var(--uva-color-alert-text, #2b2b2b);
        font-size: 0.9375rem;
      }

      @media (prefers-reduced-motion: reduce) {
        .fp-stack-row,
        .fp-slab-3d {
          transition: none;
        }
      }
    `,
  ];

  /** Complete multi-floor floorplan data. Overrides child markup when set. */
  @property({ attribute: false }) data: FloorplanData | null = null;

  /**
   * Optional URL to fetch JSON `FloorplanData` from (ignored when `data` or `no-fetch` is set,
   * and in an embedded view, `<html data-uva-embedded>`, which gets its data by property).
   */
  @property({ type: String }) src = '';

  /**
   * Fetches nothing: no `src`, and no backdrop image except a `data:` one. Set it in an MCP App
   * view (an embedded view behaves this way anyway) or when the host supplies `data`.
   */
  @property({ type: Boolean, attribute: 'no-fetch' }) noFetch = false;

  /** Accessible name and default heading for the floorplan component. */
  @property({ type: String }) label = DEFAULT_LABEL;

  /** Heading level (2–6). Defaults to one below the preceding heading in the page. */
  @property({ type: Number, attribute: 'heading-level' }) headingLevel?: number;

  /** Active presentation mode: `'overview'` (3D tilted floor stack) or `'floor'` (top-down floor view). */
  @property({ type: String, reflect: true }) view: FloorplanViewMode = 'floor';

  /** Active floor ID. */
  @property({ type: String, reflect: true }) floor = '';

  /** Currently selected location ID. */
  @property({ type: String, reflect: true }) selected = '';

  /** Search query matching rooms, spaces, resources, keywords, or LC call numbers. */
  @property({ type: String }) query = '';

  /** Library of Congress call number to index and highlight directly. */
  @property({ type: String, attribute: 'call-number' }) callNumber = '';

  /** Active category filter (`all`, `space`, `room`, `stacks`, `resource`, `service`, `amenity`). */
  @property({ type: String }) kind = 'all';

  /** Forces the single-column mobile/agent layout regardless of container width. */
  @property({ type: Boolean, reflect: true }) compact = false;

  /**
   * The answer view, for an MCP App answering one question ("where is this book", "where is
   * room 318 G"): the place's floor zoomed to and centred on it, highlighted, the answer in a
   * sentence with its availability and free times, and "Book this space", "Directions" and
   * "Show the whole floor" buttons. The library picker, floor buttons, search, filters, tabs and
   * directory are not drawn (no tab stops) until "Show the whole floor" (which fires
   * `uvalib-floorplan-expand`, and unless canceled turns `answer` off). At most 500px tall
   * (`--uvalib-floorplan-answer-max-height`): the map takes what the text and actions leave
   * (from `--uvalib-floorplan-answer-height` down to 6rem), whatever the fonts; opening
   * Directions adds to it.
   */
  @property({ type: Boolean, reflect: true }) answer = false;

  /**
   * With `answer`, `small`: the answer to sit under other content in an App (an item's card):
   * the sentence and a short strip of the map centred on the place (it takes no tab stop), with
   * one "Show the map" button, about 230px tall at 320px wide whatever the fonts
   * (`--uvalib-floorplan-answer-small-max-height`). "Show the map" fires
   * `uvalib-floorplan-expand` (`{ reason: 'show-map' }`, cancelable) and, unless canceled, opens
   * the full answer view (the attribute stays; it is small again when `answer`, `answer-size` or
   * `call-number` changes). A call number the plans can't place is its sentence alone, as in the
   * full view. `normal` (the default): the full answer view.
   */
  @property({ type: String, attribute: 'answer-size' }) answerSize: 'normal' | 'small' = 'normal';

  /** Hides the search box and category filter bar. */
  @property({ type: Boolean, attribute: 'hide-search' }) hideSearch = false;

  /**
   * Hides the directory list tab in the companion panel. The map's place buttons are then the
   * only way to choose a place, and at narrow widths their 44px targets can overlap.
   */
  @property({ type: Boolean, attribute: 'hide-directory' }) hideDirectory = false;

  /**
   * Hides the row of buttons above the map: "3D Stack", the floor buttons and the library picker.
   * The map's own controls choose instead: each floor's title in the 3D stack, the library list
   * in the 3D stack's corner, and a bar above a floor's map (shown only with this attribute) with
   * "All floors" and the floor list. (While the
   * plan cannot show, loading or failed, the picker stays, so another library can be chosen.)
   */
  @property({ type: Boolean, attribute: 'hide-floor-buttons' }) hideFloorButtons = false;

  /**
   * Requires step-free routes for directions and tours: never stairs, nor anything marked
   * `accessible: false`.
   */
  @property({ type: Boolean, attribute: 'accessible-route', reflect: true }) accessibleRoute =
    false;

  /**
   * One of the Library's buildings, by slug (`clemons`, `shannon`, `brown`, `fine-arts`, `music`,
   * `harrison-small`): its floor plans synced from LibCal. Taken from `libraries` when that holds
   * the library's data; otherwise, on the CDN, the package's own `floorplans/<slug>.js` is
   * imported (nothing else is requested). Never imported in an embedded view or with `no-fetch`:
   * there, give the data (`data`, or `libraries`). `data` wins over `library`.
   */
  @property({ type: String, reflect: true }) library = '';

  /**
   * A library picker above the plan: the libraries' data (`[clemons, shannon]`, imported from
   * `floorplans/<slug>.js`), or as an attribute `"all"` or slugs (`"clemons shannon"`), whose names
   * come from the package's `floorplans/index.js` (on the CDN; see `library`).
   */
  @property({
    converter: {
      fromAttribute: (v: string | null) => v ?? '',
      toAttribute: (v: unknown) => (typeof v === 'string' ? v : null),
    },
  })
  libraries: string | LibmapsLibrary[] = '';

  /**
   * Each bookable space's availability, from the page or App (never fetched), by LibCal space
   * id (`location.libcal.id`; for data without LibCal ids, the location's `id`):
   * `{ [spaceId]: 'available' | 'busy' | 'closed' | 'unknown' }` (now), or for a chosen time
   * `{ [spaceId]: { status, label?, freeTimes?: [{ start, end }] } }` (`label` a few words for
   * that space, such as "Free until 3pm"; `freeTimes` ISO 8601, shown in New York time in its
   * details), or a function `(spaceId, location) => either`. Assign a new object to update it
   * (after changing what a function reads, call `requestUpdate('availability')`). Shown in words
   * with a glyph. Say which time it is for with `availability-label`.
   */
  @property({ attribute: false }) availability: FloorplanAvailabilityMap | null = null;

  /**
   * The time `availability` is for, in words ("Free 2–3 pm today"): the key's caption and the
   * filter's name ("Free 2–3 pm today only"). Without it, availability is "now".
   */
  @property({ type: String, attribute: 'availability-label' }) availabilityLabel = '';

  /**
   * A booking link for each LibCal space: a URL template with `{id}` for the space id, e.g.
   * `https://cal.lib.virginia.edu/space/{id}` (a "Book this space" link in its details).
   */
  @property({ type: String, attribute: 'book-href' }) bookHref = '';

  /**
   * A "Book this space" button in each bookable space's details (a LibCal space, or a
   * `reservable` place in hand-written data) that fires `uvalib-floorplan-book` for the App to
   * book with its own tools; nothing leaves the page. Call `preventDefault()` on the event to say
   * you took it (otherwise the button says booking is not available here). With `book-href` the
   * link is shown instead, and canceling the event stops the link.
   */
  @property({ type: Boolean, attribute: 'book-action' }) bookAction = false;

  /** Optional location IDs allowed to show booking actions and links, independent of availability. Replace the array to update it. An empty list allows none. */
  @property({ attribute: false }) bookableIds?: readonly string[];

  private allowsBooking(loc: FloorplanLocation): boolean {
    return (
      this.bookableIds === undefined ||
      (Array.isArray(this.bookableIds) && this.bookableIds.includes(loc.id))
    );
  }

  /**
   * How busy the library is, and each floor when a source has them, from the page or App (never
   * fetched): `{ library?: summary, floors?: { [floorId]: summary } }`, each summary
   * `{ level, percent?, updated, note?, source? }` (`FloorplanBusynessSummary`). `level` is
   * `not-busy`, `a-little-busy`, `busy`, `very-busy` or `unknown` (any other value is `unknown`),
   * shown in words with a glyph; `percent` (0–100) adds "about 70% full"; `updated` (ISO 8601) is
   * its age, "Updated 5 minutes ago", kept current each minute (none if it is not a date). The
   * library's is a labelled box under the title (one line with `busyness-size="small"`; in the
   * answer view, a line under the sentence);
   * a floor's is a badge in the 3D stack and a pill on its map. Set it with the data, or before
   * the plan is drawn, so the box does not move what follows. Without it nothing changes.
   *
   * `spaces: { [key]: summary }` gives each room or space its own: the key is its LibCal space id
   * (as `availability`) or its location `id`; when both match one place, the location `id` wins.
   * Any summary may add `comparison`: `busier`, `usual` or `quieter` ("busier than usual", "as
   * busy as usual", "quieter than usual"). A place's is never drawn on the map: its details have
   * a line of their own, "How busy: Very busy, busier than usual, updated 5 minutes ago.", apart
   * from its availability; its directory row a badge with the level ("Very busy"); its place
   * button's name says "How busy: Very busy" after its availability; and the answer view's line
   * starts "This room: …".
   * With a reading of a known level, the toolbar has "Not busy only" (`quiet-only`) and "Quieter first"
   * (`quieter-first`). Assign a new object to update it (or call `requestUpdate('busyness')`).
   */
  @property({ attribute: false }) busyness: FloorplanBusyness | null = null;

  /**
   * `small` (for a narrow App frame) puts the library's `busyness` in a line under the title,
   * "Whole library: Busy. Updated 5 minutes ago." (the level's glyph and words; the age in a
   * `<time datetime>`; one line at 320px, two for the longest level and age with a 17px root), in
   * the same named group, with an "Estimate details" disclosure for the percent and comparison,
   * the note and the source (its summary previews the note on one line, for the eye only, and
   * adds "(may be out of date)" when stale). A floor's badge (3D stack) and pill (map) show the
   * level and stale wording; the badge's percent, comparison and note and the pill's percent are
   * said to screen readers only. With `compact hide-directory hide-search`, the Details and
   * Directions panel waits in a "Details and directions" disclosure (it opens when a place is
   * chosen or a route shown, never closes by itself, and the routing code loads once it is open
   * or a place is chosen), and below 30rem a floor's map defaults to 204px (12rem if larger); the
   * 3D stack keeps its height, so give `view="floor"` in the markup. Places' readings are
   * unchanged. Any other value is the normal box.
   */
  @property({ type: String, attribute: 'busyness-size' })
  busynessSize: 'normal' | 'small' = 'normal';

  /** After how many minutes a `busyness` estimate is said to be possibly out of date (120). */
  @property({ type: Number, attribute: 'busyness-stale-after' }) busynessStaleAfter = 120;

  /** Shows only the spaces whose availability is `available` (with `availability`). */
  @property({ type: Boolean, attribute: 'available-only', reflect: true }) availableOnly = false;

  /**
   * Shows only the places `busyness.spaces` says are `not-busy` or `a-little-busy` (its "Not busy
   * only" toggle): busier places, `unknown` and places without a reading are left out. Only while
   * some place has a reading of a known level (else it filters nothing); with `available-only`,
   * both apply. A stale reading still counts.
   */
  @property({ type: Boolean, attribute: 'quiet-only', reflect: true }) quietOnly = false;

  /**
   * Lists the directory quietest first by `busyness.spaces` (its "Quieter first" toggle):
   * `not-busy`, `a-little-busy`, `busy`, `very-busy`, then `unknown` and places without a
   * reading; otherwise in the usual order. The map is unchanged.
   */
  @property({ type: Boolean, attribute: 'quieter-first', reflect: true }) quieterFirst = false;

  /**
   * The item's collection for `call-number` (`"Graphic Novels"`, `"Current Periodicals"`): only
   * that collection's ranges match. Without it, only the general stacks' ranges do.
   */
  @property({ type: String, attribute: 'call-number-collection' }) callNumberCollection = '';

  @state() private libraryData: LibmapsLibrary | null = null;
  @state() private libraryError = '';
  @state() private libraryIndex: LibmapsIndexEntry[] | null = null;
  @state() private libraryLoading = '';
  @state() private pickerError = '';
  @state() private fetchedData: FloorplanData | null = null;
  @state() private sourceData: FloorplanData | null = null;
  @state() private loadError = '';
  @state() private activeTab: PanelTab = 'spaces';
  @state() private fromId = '';
  @state() private toId = '';
  @state() private presetId = '';
  @state() private activeRoute: FloorplanComputedRoute | null = null;
  @state() private routeError = '';
  /** The companion panel's disclosure is open (`busyness-size="small"` in a compact App frame). */
  @state() private companionOpen = false;
  @state() private activeStepIndex = -1;
  @state() private tilt = DEFAULT_TILT;
  @state() private yaw = DEFAULT_YAW;
  @state() private announcement = '';
  @state() private inferredLevel = 2;
  /** The place whose "Book this space" nobody took (a note says so). */
  @state() private bookRefused = '';
  /** The time busyness ages are counted to: set when shown, and each minute while shown. */
  @state() private now = Date.now();
  /** The answer view's Directions disclosure is open. */
  @state() private answerDirections = false;
  /** The small answer's "Show the map" opened the full answer view. */
  @state() private smallOpened = false;
  /** What the answer view last centred on: [floor, place, request]. */
  private centredKey = '';
  /** Bumped whenever the component chooses a place: the answer view centres on it again. */
  private centreRequest = 0;
  /** Focus was inside when the answer view was turned off (it moves to the map). */
  private refocusMap = false;
  /** The map's open list: the libraries or the floors (one at a time). */
  @state() private openMenu: '' | 'library' | 'floor' = '';
  /** Where focus goes once the map's controls are drawn again (after a choice in them). */
  private pendingFocus: 'from' | 'to' | '' | 'library' | 'floor' | 'stack' = '';
  /** The document whose pointerdown closes an open list. */
  private listenedDocument?: Document;

  // The map view is not reactive: panning, zooming and hovering write the SVG's viewBox and the
  // place buttons' positions directly (applyViewport), and never re-render the floor.
  private zoom = 1;
  private detailed = false;
  private labelFrame = 0;
  private scheduleLabels = (): void => {
    if (this.labelFrame || !this.isConnected) return;
    this.labelFrame = requestAnimationFrame(() => {
      this.labelFrame = 0;
      const view = this.renderRoot.querySelector<HTMLElement>('.fp-viewport');
      if (view) placeLabels(view, this.detailed);
    });
  };
  private panX = 0;
  private panY = 0;
  private hoveredId = '';
  private rovingId = '';
  private pinOrder: HTMLButtonElement[] = [];
  private frame = 0;
  private resizeObserver?: ResizeObserver;
  private observed: Element | null = null;
  /** The answer view: watches the host and its shell, so the map takes what the budget leaves. */
  private answerObserver?: ResizeObserver;
  private answerObserved: Element | null = null;
  private answerFrame = 0;
  /** The last two heights written as the rest of the answer view, and when (A-B-A guard). */
  private answerRests: [number, number][] = [];
  private orbitDrag: { x: number; y: number; tilt: number; yaw: number } | null = null;

  private readonly uid = `${TAG}-${++nextUid}`;
  private sourceKey = '';
  private fetchController?: AbortController;
  private zoomTimer?: ReturnType<typeof setTimeout>;
  private filterTimer?: ReturnType<typeof setTimeout>;
  private activePointers = new Map<number, { x: number; y: number }>();
  private dragStart: { x: number; y: number; panX: number; panY: number } | null = null;
  private pinchStart: { dist: number; zoom: number } | null = null;
  private dataMemo: { raw: FloorplanData | null; error: string } | null = null;
  private matchMemo: MatchState | null = null;
  private matchVersion = 0;

  // ---------------------------------------------------------------- lazy routing (lazy.ts)

  /** This element's load of the routing code in flight. */
  private routingLoad: Promise<void> | null = null;
  /** The routing code failed to load: nothing prefetches it again (a route request retries). */
  private routingFailed = false;
  /** Route requests waiting for the routing code: `updateComplete` waits for these (never for a prefetch alone). */
  private lazyWork = new Set<Promise<void>>();
  /** The route request waiting for the routing code (0: none); a newer request or clearRoute() replaces it. */
  private routeWaiting = 0;
  private routeToken = 0;

  /** Starts loading the routing code (once); an update follows when it arrives or fails. */
  private prefetchRouting(): Promise<void> {
    if (floorplanRouting.loaded) return Promise.resolve();
    this.routingLoad ??= loadFloorplanRouting()
      .then(
        () => {
          this.routingFailed = false;
        },
        (err: unknown) => {
          this.routingFailed = true;
          console.error('<uvalib-floorplan>: could not load its routing code.', err);
        },
      )
      .finally(() => {
        this.routingLoad = null;
        this.requestUpdate();
      });
    return this.routingLoad;
  }

  /** `updateComplete` also waits for route requests waiting on the routing code (not prefetches). */
  protected override async getUpdateComplete(): Promise<boolean> {
    let done = await super.getUpdateComplete();
    while (this.lazyWork.size) {
      await Promise.allSettled([...this.lazyWork]);
      done = await super.getUpdateComplete();
    }
    return done;
  }

  /**
   * A route request: now if the routing code is here, else when it arrives (dropped if another
   * request or clearRoute() comes first, or if the code fails to load).
   */
  private routeWhenLoaded(job: () => FloorplanComputedRoute | null): FloorplanComputedRoute | null {
    if (floorplanRouting.loaded) {
      this.routeWaiting = 0;
      this.routeToken += 1;
      return job();
    }
    const token = (this.routeWaiting = ++this.routeToken);
    const p = this.prefetchRouting()
      .then(() => {
        if (this.routeWaiting !== token) return;
        this.routeWaiting = 0;
        if (floorplanRouting.loaded) job();
      })
      .catch((err: unknown) => console.error(err))
      .finally(() => this.lazyWork.delete(p));
    this.lazyWork.add(p);
    return null;
  }
  private lastData: FloorplanData | null = null;
  /** The component set `selected` itself (it has already picked the floor and the tab). */
  private selectingInternally = false;
  /** The route was computed since the last update, with the current data and setting. */
  private routeFresh = false;
  /** The page set `view` itself: a library loaded by `library` keeps it. */
  private viewGiven = false;
  /** What the last call-number lookup was for: [data, call number, collection]. */
  private callKey: unknown[] = [];
  /** Bumped whenever `availability` is set or requested: part of the map's render key. */
  private availabilityVersion = 0;
  /** Bumped whenever `busyness` is set or requested: part of the matches' and pins' keys. */
  private busynessVersion = 0;
  /** The last `busyness` change had places' readings. */
  private hadSpaces = false;
  /** A How busy toggle had focus before this update. */
  private busyFocus = false;
  /** `selected` was set from outside and its floor not yet shown (the data may still be loading). */
  private selectPending = false;
  /** The last render showed a busyness time: the earliest shown, which the minute tick follows. */
  private busyAt = NaN;
  private busyTimerAt = NaN;
  private busyTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    super();
    new SourceChildren(
      this,
      () => this.lightDom,
      (nodes) => this.readSourceChildren(nodes),
    );
  }

  protected override createRenderRoot(): HTMLElement | DocumentFragment {
    const root = super.createRenderRoot();
    if (this.noStyle && root instanceof ShadowRoot && shadowStructure.styleSheet) {
      root.adoptedStyleSheets = [shadowStructure.styleSheet];
    }
    return root;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (this.lightDom && this.noStyle) {
      const node = this.getRootNode();
      installLightDomStyles(
        `${this.localName}::structure`,
        unsafeCSS(structuralRules(this.localName)),
        {
          root: node instanceof ShadowRoot || node instanceof Document ? node : undefined,
          scope: false,
        },
      );
    }
    const above = precedingHeadingLevel(this);
    this.inferredLevel = above === null ? 2 : Math.min(Math.max(above + 1, 2), 6);
    if (this.callNumber && !this.query) this.query = this.callNumber;
    this.viewGiven ||= this.hasAttribute('view');
    this.ownerDocument.addEventListener('pointerdown', this.onDocumentPointerDown, true);
    this.ownerDocument.addEventListener('visibilitychange', this.onVisibility);
    this.listenedDocument = this.ownerDocument;
    this.listenedDocument.fonts?.addEventListener('loadingdone', this.scheduleLabels);
    if (!Number.isNaN(this.busyAt)) {
      this.now = Date.now();
      this.syncBusyTick();
    }
    this.syncDefaults();
    // Reconnected: updated() observes the answer view (and the map) again.
    if (this.hasUpdated) this.requestUpdate();
    // Reconnected after a disconnect aborted the load: start it again.
    if (this.hasUpdated && this.wantsFetch && !this.fetchedData && !this.fetchController) {
      void this.loadFromSrc(this.src);
    }
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.listenedDocument?.removeEventListener('pointerdown', this.onDocumentPointerDown, true);
    this.listenedDocument?.removeEventListener('visibilitychange', this.onVisibility);
    this.listenedDocument?.fonts?.removeEventListener('loadingdone', this.scheduleLabels);
    cancelAnimationFrame(this.labelFrame);
    this.labelFrame = 0;
    this.listenedDocument = undefined;
    this.stopBusyTick();
    clearTimeout(this.zoomTimer);
    clearTimeout(this.filterTimer);
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.fetchController?.abort();
    this.fetchController = undefined;
    this.resizeObserver?.disconnect();
    this.observed = null;
    this.answerObserver?.disconnect();
    this.answerObserved = null;
    cancelAnimationFrame(this.answerFrame);
    this.answerFrame = 0;
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (changed.has('selected') || changed.has('bookableIds')) this.bookRefused = '';
    if (
      this.openMenu &&
      (changed.has('view') ||
        changed.has('floor') ||
        changed.has('library') ||
        changed.has('answer'))
    ) {
      // Closed by a change from outside: focus in the list goes back to its button.
      if (this.renderRoot.querySelector('.fp-menu.is-open')?.matches(':focus-within'))
        this.pendingFocus ||= this.openMenu;
      this.openMenu = '';
    }
    if (changed.has('answer') || changed.has('answerSize') || changed.has('callNumber'))
      this.smallOpened = false;
    // The host made room after canceling "Show the map" (answer-size="normal"): its button goes,
    // so focus that was inside moves to the full answer's map.
    if (changed.get('answerSize') === 'small' && this.answerSize !== 'small' && this.hasUpdated)
      this.refocusMap ||= this.matches(':focus-within');
    if (changed.has('answer') && this.hasUpdated) {
      this.answerDirections = false;
      this.centredKey = '';
      if (!this.answer) {
        // The whole floor: the zoom reset, the place's details, focus to the map.
        this.refocusMap = this.matches(':focus-within');
        if (this.selected && !this.hideDirectory) this.activeTab = 'details';
        this.view = 'floor';
        this.resetViewState();
      }
    }
    if (changed.has('availability')) this.availabilityVersion += 1;
    // Only for places' readings, now or at the last change (the object may have been changed in
    // place): a library or floor update redraws no map.
    if (changed.has('busyness')) {
      const spaces = Boolean(this.busyness?.spaces);
      if (spaces || this.hadSpaces) this.busynessVersion += 1;
      this.hadSpaces = spaces;
    }
    // Focus on a How busy toggle that this update may take away (its last known reading gone).
    this.busyFocus = Boolean(this.renderRoot?.querySelector('.fp-busy-chips :focus'));
    if (changed.has('busyness') || changed.has('busynessStaleAfter')) {
      this.now = Date.now();
      this.stopBusyTick();
    }
    if (changed.has('libraries') || changed.has('noFetch')) this.loadIndex();
    if (
      changed.has('library') ||
      changed.has('libraries') ||
      changed.has('data') ||
      changed.has('noFetch')
    ) {
      this.resolveLibrary();
    }
    if (changed.has('src') || changed.has('noFetch') || changed.has('data')) {
      if (this.wantsFetch) {
        void this.loadFromSrc(this.src);
      } else {
        // no-fetch, data, an embedded view or no src: stop a load already on its way.
        this.fetchController?.abort();
        this.fetchController = undefined;
        this.loadError = '';
      }
    }
    if (changed.has('callNumber') && this.callNumber) {
      this.query = this.callNumber;
    }
    // A place chosen or a route shown opens the companion disclosure (it never closes by itself,
    // so focus in it is never lost).
    if (
      (changed.has('selected') || changed.has('activeRoute') || changed.has('routeError')) &&
      (this.selected || this.activeRoute || this.routeError)
    )
      this.companionOpen = true;
    // Directions about to be used: the routing code starts loading (lazy.ts); in a closed
    // companion disclosure, once it is opened.
    if (
      ((this.activeTab === 'directions' && (this.companionOpen || !this.companionTucked)) ||
        this.answerDirections) &&
      !this.routingFailed
    )
      void this.prefetchRouting();
    if (
      changed.has('data') ||
      changed.has('libraryData') ||
      changed.has('fetchedData') ||
      changed.has('sourceData') ||
      changed.has('floor') ||
      changed.has('selected') ||
      changed.has('callNumber') ||
      changed.has('callNumberCollection')
    ) {
      // A place chosen from outside: its floor is shown once the data that has it is here, even
      // when that arrives later (a library still loading, data set after the attribute).
      if (changed.has('selected') && !this.selectingInternally) this.selectPending = true;
      this.syncDefaults();
    }
    this.selectingInternally = false;
    const data = this.effectiveData;
    const dataChanged = data !== this.lastData;
    this.lastData = data;
    // New data, or a new step-free setting: the route on screen is recomputed, never left stale
    // (unless it was just computed with them, as showDirections() does).
    if (
      (dataChanged || changed.has('accessibleRoute')) &&
      (this.activeRoute || this.presetId) &&
      !this.routeFresh
    ) {
      this.refreshRoute();
    }
    this.routeFresh = false;
  }

  /** Light DOM: the author's `slot="actions"` nodes, kept across re-renders of the details. */
  private appActions = new Set<Element>();

  /**
   * Light DOM has no slots: the `slot="actions"` children go into the details' actions while a
   * place's details show, and back to the hidden source holder otherwise. A node already in
   * place is not moved (so it keeps focus).
   */
  private placeAppActions(): void {
    if (!this.lightDom) return;
    const holder = this.querySelector<HTMLElement>(`:scope > .${this.localName}-source`);
    if (holder) {
      for (const n of holder.querySelectorAll(':scope > [slot="actions"]')) this.appActions.add(n);
    }
    const box = this.querySelector('.fp-app-actions');
    for (const n of this.appActions) {
      if (!n.parentNode) {
        // Removed by the author: no longer ours.
        this.appActions.delete(n);
        continue;
      }
      if (n.parentNode === holder && holder) {
        if (box) box.append(n);
        continue;
      }
      if (box && n.parentNode === box) continue;
      if (n.parentNode && n.parentNode !== box && !n.parentElement?.closest('.fp-app-actions')) {
        // Moved elsewhere by the author: no longer ours.
        this.appActions.delete(n);
        continue;
      }
      if (box) box.append(n);
      else if (holder) holder.append(n);
    }
  }

  /**
   * One timer while a busyness age is shown, the element connected and the page visible: it
   * fires when the oldest shown age reaches its next minute, and the render sets the next one.
   */
  private syncBusyTick(): void {
    if (Number.isNaN(this.busyAt) || !this.isConnected || this.ownerDocument.hidden) {
      this.stopBusyTick();
      return;
    }
    if (this.busyTimer && this.busyTimerAt === this.busyAt) return;
    this.stopBusyTick();
    this.busyTimerAt = this.busyAt;
    const tick = floorplanTiming.busyTick;
    const into = (((Date.now() - this.busyAt) % tick) + tick) % tick;
    this.busyTimer = setTimeout(
      () => {
        this.busyTimer = undefined;
        this.now = Date.now();
        this.requestUpdate();
      },
      tick - into + 20,
    );
  }

  private stopBusyTick(): void {
    clearTimeout(this.busyTimer);
    this.busyTimer = undefined;
  }

  /** Hidden: the tick stops. Shown again: the ages are brought up to date (and it restarts). */
  private onVisibility = (): void => {
    if (this.ownerDocument.hidden) this.stopBusyTick();
    else if (!Number.isNaN(this.busyAt)) {
      this.now = Date.now();
      this.syncBusyTick();
    }
  };

  protected override updated(): void {
    this.syncBusyTick();
    this.placeAppActions();
    if (this.answer) this.centreAnswer();
    const vp = this.renderRoot.querySelector('.fp-viewport');
    if (vp !== this.observed) {
      this.resizeObserver ??= new ResizeObserver(() => this.scheduleViewport());
      if (this.observed) this.resizeObserver.unobserve(this.observed);
      if (vp) this.resizeObserver.observe(vp);
      this.observed = vp;
    }
    this.applyViewport();
    this.observeAnswer();
    this.applyHover();
    if (this.refocusMap) {
      this.refocusMap = false;
      if (!this.matches(':focus-within'))
        this.renderRoot.querySelector<HTMLElement>('.fp-viewport')?.focus();
    }
    this.applyPendingFocus();
    // The How busy toggles went (no known reading left): focus stays in the filters, not lost.
    if (this.busyFocus && !this.renderRoot.querySelector('.fp-busy-chips')) {
      // The first there of: Available now only, the search field, a category, the map.
      const to = [
        '[aria-label="Availability"] .fp-chip',
        '.fp-search-input',
        '.fp-chip',
        '.fp-viewport',
      ]
        .map((q) => this.renderRoot.querySelector<HTMLElement>(q))
        .find(Boolean);
      to?.focus();
    }
  }

  /**
   * After a choice in the map's controls: focus goes back to the control (its new label), or
   * for "All floors" to the current floor's title, once it is drawn. A library still loading
   * keeps the wish; one that failed sends focus to the picker shown in its place. Focus the
   * visitor has since moved elsewhere is left alone.
   */
  private applyPendingFocus(): void {
    const want = this.pendingFocus;
    if (!want) return;
    // The loading copy's controls (renderLoadingPlan()) are no target: wait for the plan.
    if (this.libraryLoading && !this.effectiveData?.floors.length) return;
    const r = this.renderRoot;
    const target =
      want === 'from' || want === 'to'
        ? r.querySelector<HTMLElement>(`#${this.uid}-${want}`)
        : want === 'stack'
          ? (r.querySelector<HTMLElement>('.fp-slab-title[aria-current="true"]') ??
            r.querySelector<HTMLElement>('.fp-slab-title'))
          : (r.querySelector<HTMLElement>(`.fp-menu[data-menu="${want}"] > .fp-menu-toggle`) ??
            (this.libraryLoading
              ? null
              : (r.querySelector<HTMLElement>('.fp-library-btn[aria-pressed="true"]') ??
                r.querySelector<HTMLElement>('.fp-library-btn'))));
    if (!target && this.libraryLoading) return;
    this.pendingFocus = '';
    // Only when focus went nowhere (the control the visitor used was redrawn or removed): focus
    // they have since moved anywhere, inside the component or out, stays where it is.
    const active = (this.getRootNode() as Document | ShadowRoot).activeElement;
    const free = !active || active === this.ownerDocument.body;
    if (target && free) target.focus();
  }

  /**
   * The answer view: watch the host and its shell (text that wraps differently in other fonts,
   * a font that loads late, new availability or a new place, another width) and fit the map.
   */
  private observeAnswer(): void {
    const shell = this.answer ? this.renderRoot.querySelector('.fp-shell.is-answer') : null;
    if (shell !== this.answerObserved) {
      this.answerObserver?.disconnect();
      this.answerObserved = shell;
      this.answerRests = [];
      if (shell) {
        this.answerObserver ??= new ResizeObserver(() => this.scheduleAnswerFit());
        this.answerObserver.observe(this);
        this.answerObserver.observe(shell);
        void this.ownerDocument.fonts?.ready.then(() => this.scheduleAnswerFit());
      }
    }
    if (shell) this.fitAnswer();
  }

  /** Fits the answer view's map after the observers' layout, never inside their callback. */
  private scheduleAnswerFit(): void {
    if (this.answerFrame) return;
    this.answerFrame = requestAnimationFrame(() => {
      this.answerFrame = 0;
      this.fitAnswer();
    });
  }

  /**
   * The answer view's map gets what `--uvalib-floorplan-answer-max-height` (500px) leaves after
   * the title, sentence, free times and actions: the CSS clamps `budget - rest` between 6rem
   * and `--uvalib-floorplan-answer-height`. The rest is written only when it changes by 1px or
   * more; the map's own height is not part of it, so writing it never changes it again. Open
   * Directions add to the view and keep the map as it was.
   */
  private fitAnswer(): void {
    if (!this.answer || this.answerDirections) return;
    const stage = this.renderRoot.querySelector<HTMLElement>('.fp-shell.is-answer > .fp-stage');
    if (!stage) return;
    const map = parseFloat(getComputedStyle(stage).blockSize);
    // Not laid out (hidden, or not yet in a page): nothing to measure.
    if (!Number.isFinite(map) || !this.getClientRects().length) return;
    const rest = Math.ceil(this.getBoundingClientRect().height - map);
    const prev = parseFloat(stage.style.getPropertyValue('--fp-answer-rest'));
    // A-B-A within a second (a page scrollbar that comes and goes with the height, say): keep
    // the larger rest, the smaller map, which fits either way.
    const now = performance.now();
    const [older] = this.answerRests.length === 2 ? this.answerRests : [];
    let next = rest;
    if (older && older[0] === rest && now - older[1] < 1000 && Number.isFinite(prev))
      next = Math.max(rest, prev);
    const write = !Number.isFinite(prev) || Math.abs(next - prev) >= 1;
    if (write) {
      this.answerRests = [...this.answerRests, [next, now] as [number, number]].slice(-2);
      stage.style.setProperty('--fp-answer-rest', `${next}px`);
    }
    // Too short for the zoom column (three 44px buttons): two columns instead.
    const zoomBtn = stage.querySelector<HTMLElement>('.fp-zoom button');
    if (zoomBtn)
      stage.classList.toggle('is-short', stage.clientHeight < zoomBtn.offsetHeight * 3 + 20);
    if (!write) return;
    // The viewBox keeps its centre (xMidYMid): the place stays where it was, in the middle.
    this.applyViewport();
  }

  /**
   * The answer view: zoom to the place and centre it (as far as the floor's edges allow), once
   * per place, floor or new choice; the visitor's own zooming afterwards is kept.
   */
  private centreAnswer(): void {
    // A route on screen is the visitor's to follow: never cropped to the place.
    if (this.activeRoute) return;
    const floor = this.activeFloor;
    const found = this.selected ? this.findLocationById(this.selected) : null;
    const key = `${floor?.id}|${found?.floor === floor ? this.selected : ''}|${this.centreRequest}`;
    if (!floor || key === this.centredKey) return;
    this.centredKey = key;
    if (!found || found.floor !== floor) return;
    const loc = found.location;
    const w = floor.width ?? DEFAULT_WIDTH;
    const h = floor.height ?? DEFAULT_HEIGHT;
    // A footprint fills about a third of the view; a point (or a path) gets twice the floor.
    let size: [number, number] | null = null;
    if (loc.box) size = [loc.box[2], loc.box[3]];
    else if (loc.polygon?.length) {
      const xs = loc.polygon.map((p) => p[0]);
      const ys = loc.polygon.map((p) => p[1]);
      size = [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
    }
    const fit = size ? Math.min(w / (size[0] * 3 || w), h / (size[1] * 3 || h)) : 2;
    this.zoom = Math.max(1.5, Math.min(3, fit));
    this.panX = loc.x - w / 2;
    this.panY = loc.y - h / 2;
    this.clampPan();
    this.applyViewport();
  }

  private get wantsFetch(): boolean {
    return (
      Boolean(this.src) &&
      !this.noFetch &&
      !this.data &&
      !this.library &&
      !isEmbedded(this.ownerDocument)
    );
  }

  /** May `library` / `libraries` import the package's own floor plans? Never in an App frame. */
  private get mayImport(): boolean {
    return !this.noFetch && !isEmbedded(this.ownerDocument) && Boolean(floorplanLoader.resolve);
  }

  /** The libraries given as data in `libraries`. */
  private get givenLibraries(): LibmapsLibrary[] {
    return Array.isArray(this.libraries) ? this.libraries.filter(isLibrary) : [];
  }

  /** `libraries` as an attribute ("all" or slugs): the package's index names them. */
  private loadIndex(): void {
    if (typeof this.libraries !== 'string' || !this.libraries.trim() || this.libraryIndex) return;
    if (!this.mayImport) return;
    loadModule('index').then(
      (m) => {
        const list = (m as { libraries?: unknown }).libraries;
        if (Array.isArray(list)) this.libraryIndex = list as LibmapsIndexEntry[];
      },
      () => {
        // The plan itself may be fine: only the picker says so.
        this.pickerError = 'The list of libraries could not be loaded.';
      },
    );
  }

  /** The picker's libraries: slug and name, in the order given (or the index's). */
  private get pickerEntries(): { slug: string; name: string }[] {
    const given = this.givenLibraries;
    if (given.length) return given.map((l) => ({ slug: l.slug, name: l.building }));
    const raw = typeof this.libraries === 'string' ? this.libraries.trim() : '';
    if (!raw || !this.libraryIndex) return [];
    const wanted = raw === 'all' ? null : raw.split(/[\s,]+/);
    const index = this.libraryIndex.map((l) => ({ slug: l.slug, name: l.name }));
    return wanted ? wanted.flatMap((slug) => index.filter((l) => l.slug === slug)) : index;
  }

  /** Finds the data for `library`: in `libraries`, else (on the CDN) its module. */
  private resolveLibrary(): void {
    const slug = this.library.trim();
    if (this.data || !slug) {
      this.libraryData = null;
      this.libraryError = '';
      this.libraryLoading = '';
      return;
    }
    const given = this.givenLibraries.find((l) => l.slug === slug);
    if (given) {
      if (this.libraryData !== given) this.useLibrary(given);
      this.libraryLoading = '';
      return;
    }
    if (this.libraryData?.slug === slug) return;
    if (!SLUG.test(slug)) {
      this.libraryData = null;
      this.libraryError = 'there is no library by that name.';
      return;
    }
    if (!this.mayImport) {
      this.libraryData = null;
      this.libraryError = `the floor plans for “${slug}” are not in this page: give them as data (import @uvalib/web-components/floorplans/${slug}.js).`;
      return;
    }
    // The library on screen stays (marked busy) until the next one arrives: the picker and
    // focus never go away.
    this.libraryError = '';
    this.libraryLoading = slug;
    // The directory, not the all-in-one module: a shown floor's drawing is imported on its own.
    loadModule(`${slug}/directory`)
      .then((m) => {
        const lib = (m as { default?: unknown }).default;
        if (this.library.trim() !== slug || this.data) return;
        if (!isLibrary(lib) || lib.slug !== slug) throw new Error('not a library');
        this.libraryLoading = '';
        if (this.announcement.startsWith('Loading '))
          this.announcement = `Showing ${lib.building}.`;
        this.useLibrary(lib);
      })
      .catch(() => {
        if (this.library.trim() !== slug) return;
        this.libraryLoading = '';
        this.libraryData = null;
        this.libraryError = `the floor plans for “${slug}” could not be loaded.`;
      });
  }

  private useLibrary(lib: LibmapsLibrary): void {
    this.libraryError = '';
    this.libraryData = lib;
    // The picker's order: the building's floors in 3D first, unless the page chose a view or a
    // call number or place says which floor to open.
    if (!this.viewGiven && !this.callNumber && !this.selected && lib.floors.length > 1) {
      this.view = 'overview';
    }
  }

  /** The data in use (`data`, `library`, `src`, then the child markup), or `null` when not valid. */
  private get effectiveData(): FloorplanData | null {
    const raw = this.data ?? this.libraryData ?? this.fetchedData ?? this.sourceData;
    if (this.dataMemo?.raw !== raw) {
      this.dataMemo = { raw, error: raw ? checkData(raw) : '' };
    }
    return this.dataMemo.error ? null : raw;
  }

  private get dataError(): string {
    void this.effectiveData;
    return this.dataMemo?.error ?? '';
  }

  private get level(): number {
    const n = Math.trunc(Number(this.headingLevel));
    return n >= 2 && n <= 6 ? n : this.inferredLevel;
  }

  private get isInert(): boolean {
    return Boolean(this.closest('[inert]'));
  }

  private get titleText(): string {
    return normalize(this.label || this.effectiveData?.building) || DEFAULT_LABEL;
  }

  private syncDefaults(): void {
    const data = this.effectiveData;
    if (!data?.floors.length) return;

    if (!this.floor || !data.floors.some((f) => f.id === this.floor)) {
      this.floor = data.floors[0]!.id;
      this.resetViewState();
    }

    const external = this.selectPending;
    this.selectPending = false;
    if (this.selected) {
      const found = this.findLocationById(this.selected);
      if (found) {
        if (external && found.floor.id !== this.floor) {
          this.floor = found.floor.id;
          this.resetViewState();
        }
        if (external) this.activeTab = 'details';
      } else {
        this.selected = '';
      }
    }

    // A library re-assigned (a refresh) is the same library: the lookup is not repeated.
    const key = [
      (data as Partial<LibmapsLibrary>).slug ?? data,
      this.callNumber.trim(),
      this.callNumberCollection,
    ];
    if (!this.callNumber.trim()) {
      this.callKey = key;
    } else if (key.some((k, i) => k !== this.callKey[i])) {
      this.callKey = key;
      this.applyCallNumber(this.callNumber, false);
    }

    // (Not while a route request waits for the routing code: it is computed from the start it
    // was given, as it would have been at once.)
    if (!this.routeWaiting && (!this.fromId || !this.findLocationById(this.fromId))) {
      const entrance =
        (data.defaultStartId && this.findLocationById(data.defaultStartId)?.location.id) ||
        data.floors.flatMap((f) => f.locations).find((l) => l.isEntrance || l.kind === 'entrance')
          ?.id ||
        data.floors[0]!.locations[0]?.id ||
        '';
      this.fromId = entrance;
    }

    if (this.hideDirectory && this.activeTab === 'spaces') {
      this.activeTab = this.selected ? 'details' : 'directions';
    }
  }

  private async loadFromSrc(url: string): Promise<void> {
    this.fetchController?.abort();
    const ctrl = new AbortController();
    this.fetchController = ctrl;
    this.loadError = '';
    try {
      const res = await fetch(url, { signal: ctrl.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json: unknown = await res.json();
      if (ctrl.signal.aborted) return;
      const error = checkData(json);
      if (error) {
        this.loadError = error;
        return;
      }
      this.fetchedData = json as FloorplanData;
    } catch (err) {
      if (ctrl.signal.aborted) return;
      this.loadError = err instanceof Error ? err.message : 'Unable to load floorplan data';
    }
  }

  private readSourceChildren(nodes: Node[]): void {
    if (this.hasUpdated) this.placeAppActions();
    const elements = nodes.filter((n): n is Element => n.nodeType === Node.ELEMENT_NODE);
    const sections = elements.filter((el) => el.localName === 'section');
    const lists = elements.filter((el) => el.localName === 'ul' || el.localName === 'ol');

    let parsed: FloorplanData | null = null;
    if (sections.length) {
      const floors: FloorplanFloor[] = sections.map((sec, idx) => {
        const ds = (sec as HTMLElement).dataset;
        const img = sec.querySelector('img');
        const list = sec.querySelector('ul, ol');
        const locations = this.parseLocationList(list, idx);
        return {
          id: ds.floor || sec.id || `floor-${idx + 1}`,
          label:
            ds.label ||
            sec.querySelector('h1, h2, h3, h4')?.textContent?.trim() ||
            `Floor ${idx + 1}`,
          shortLabel: ds.shortLabel || undefined,
          note: ds.note || undefined,
          image: img?.getAttribute('src') || undefined,
          imageAlt: img?.getAttribute('alt') || undefined,
          width: Number(ds.width) || DEFAULT_WIDTH,
          height: Number(ds.height) || DEFAULT_HEIGHT,
          locations,
        };
      });
      parsed = { floors };
    } else if (lists.length) {
      const locations = this.parseLocationList(lists[0]!, 0);
      if (locations.length) {
        parsed = {
          floors: [
            {
              id: 'main',
              label: 'Main Floor',
              width: DEFAULT_WIDTH,
              height: DEFAULT_HEIGHT,
              locations,
            },
          ],
        };
      }
    }

    const key = JSON.stringify(parsed);
    if (key === this.sourceKey) return;
    this.sourceKey = key;
    this.sourceData = parsed;
  }

  private parseLocationList(list: Element | null, floorIndex: number): FloorplanLocation[] {
    if (!list) return [];
    const out: FloorplanLocation[] = [];
    for (const [i, li] of [...list.children].entries()) {
      if (li.localName !== 'li' || !(li instanceof HTMLElement)) continue;
      const ds = li.dataset;
      const link = li.querySelector('a[href]');
      const x = Number(ds.x);
      const y = Number(ds.y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;

      const rawKind = (ds.kind ?? 'space').toLowerCase();
      const kind: FloorplanLocationKind = VALID_KINDS.has(rawKind)
        ? (rawKind as FloorplanLocationKind)
        : 'space';
      const rawStatus = (ds.status ?? '').toLowerCase();
      const status: FloorplanStatus | undefined = VALID_STATUSES.has(rawStatus)
        ? (rawStatus as FloorplanStatus)
        : undefined;

      let box: [number, number, number, number] | undefined;
      if (ds.box) {
        const nums = ds.box.split(',').map((n) => Number(n.trim()));
        if (nums.length === 4 && nums.every(Number.isFinite)) {
          box = nums as [number, number, number, number];
        }
      }

      const name = normalize(ds.name || link?.textContent || li.textContent) || `Location ${i + 1}`;
      out.push({
        id: ds.id || li.id || `f${floorIndex + 1}-loc-${i + 1}`,
        name,
        kind,
        roomNumber: ds.room || undefined,
        x,
        y,
        box,
        zone: ds.zone || undefined,
        description: ds.description || undefined,
        status,
        reservable: ds.reservable !== undefined && ds.reservable !== 'false',
        accessible: ds.accessible === 'false' ? false : ds.accessible === 'true' ? true : undefined,
        isEntrance: ds.entrance !== undefined && ds.entrance !== 'false',
        href: link?.getAttribute('href') || ds.href || undefined,
        callNumbers: ds.callNumbers ? parseCallNumberAttr(ds.callNumbers) : undefined,
        keywords: ds.keywords
          ? ds.keywords
              .split(/[;,]/)
              .map((k) => k.trim())
              .filter(Boolean)
          : undefined,
      });
    }
    return out;
  }

  private findLocationById(
    id: string,
  ): { floor: FloorplanFloor; location: FloorplanLocation; index: number } | null {
    const data = this.effectiveData;
    if (!data) return null;
    let index = 0;
    for (const floor of data.floors) {
      for (const location of floor.locations) {
        index += 1;
        if (location.id === id) return { floor, location, index };
      }
    }
    return null;
  }

  private get activeFloor(): FloorplanFloor | null {
    const data = this.effectiveData;
    if (!data?.floors.length) return null;
    return data.floors.find((f) => f.id === this.floor) ?? data.floors[0]!;
  }

  /**
   * The call-number matches and the filtered directory for the current data, query, category
   * and floor: computed once per change of those, not on every render.
   */
  private get matchState(): MatchState {
    const data = this.effectiveData;
    const query = this.query;
    const kind = (this.kind || 'all') as FilterGroup;
    const floor = this.floor;
    const availableOnly = this.availableOnly;
    const availability = this.availabilityVersion;
    const quiet = this.quietOnly && this.busynessVersion;
    const collection = this.callNumberCollection;
    const m = this.matchMemo;
    if (
      m &&
      m.data === data &&
      m.query === query &&
      m.kind === kind &&
      m.floor === floor &&
      m.availableOnly === availableOnly &&
      m.availability === availability &&
      m.quiet === quiet &&
      m.collection === collection
    ) {
      return m;
    }
    const q = query.trim().toLowerCase();
    const options = this.callOptions();
    const isCn = Boolean(data && q && isCallNumberQuery(query));
    const cn = isCn ? findCallNumberLocations(data!, query, options) : [];
    const located = isCn ? locateCallNumber(data!, query, options) : null;
    // Without any availability, available-only would hide everything with no way back.
    const onlyAvailable = availableOnly && this.hasAvailability;
    const onlyQuiet = quiet !== false && this.hasSpaceBusy;
    const cnMap = new Map<string, CallNumberMatch>();
    for (const match of cn) {
      if (!cnMap.has(match.location.id)) cnMap.set(match.location.id, match);
    }
    const filtered: Filtered[] = [];
    for (const f of data?.floors ?? []) {
      for (const loc of f.locations) {
        if (kind !== 'all' && KIND_TO_GROUP[loc.kind] !== kind) continue;
        if (onlyAvailable && this.availabilityOf(loc) !== 'available') continue;
        if (onlyQuiet && !(this.quietRank(loc) < 2)) continue;
        const hit = cnMap.get(loc.id);
        if (q && !hit && !haystack(loc).includes(q)) continue;
        filtered.push({ floor: f, location: loc, matchedRange: hit?.range });
      }
    }
    // The current floor first, then call-number specificity (a stable sort keeps data order).
    const score = (r: Filtered) =>
      (cnMap.get(r.location.id)?.specificity ?? 0) + (r.floor.id === floor ? 0.5 : 0);
    filtered.sort((a, b) => score(b) - score(a));
    this.matchMemo = {
      data,
      query,
      kind,
      floor,
      availableOnly,
      availability,
      quiet,
      collection,
      cn,
      located,
      filtered,
      ids: new Set(filtered.map((r) => r.location.id)),
      filtering: Boolean(q) || kind !== 'all' || onlyAvailable || onlyQuiet,
      version: ++this.matchVersion,
    };
    return this.matchMemo;
  }

  /** A space's availability state from `availability` (by LibCal space id, else its id). */
  private availabilityOf(loc: FloorplanLocation): FloorplanAvailability | undefined {
    return this.availabilityInfoOf(loc)?.status;
  }

  /** A space's whole availability entry: state, label and free times (checked). */
  private availabilityInfoOf(loc: FloorplanLocation): FloorplanAvailabilityInfo | undefined {
    const map = this.availability;
    if (!map) return undefined;
    const lc = loc.libcal;
    if (lc && lc.type !== 'space') return undefined;
    const id = lc ? lc.id : loc.id;
    let v: unknown;
    try {
      v = typeof map === 'function' ? map(id, loc) : (map as Record<string, unknown>)[String(id)];
    } catch {
      v = undefined;
    }
    return readAvailability(v);
  }

  /** `availability-label`, checked (plain text, one line). */
  private get windowLabel(): string {
    return shortLabel(this.availabilityLabel, 80);
  }

  /** Whether any place has an availability (the legend and the "Available now" filter). */
  private get hasAvailability(): boolean {
    const data = this.effectiveData;
    return Boolean(
      this.availability &&
      data?.floors.some((f) => f.locations.some((l) => this.availabilityOf(l) !== undefined)),
    );
  }

  /**
   * A place's `busyness.spaces` summary (own keys only): by its location `id`, else by its
   * LibCal space id (as `availability`); the location `id` wins when both are there.
   */
  private spaceBusy(loc: FloorplanLocation): object | undefined {
    const spaces = this.busyness?.spaces;
    if (!spaces || typeof spaces !== 'object') return undefined;
    const lc = loc.libcal;
    const key = Object.hasOwn(spaces, loc.id)
      ? loc.id
      : lc?.type === 'space' && Object.hasOwn(spaces, String(lc.id))
        ? String(lc.id)
        : '';
    const v: unknown = key ? spaces[key] : undefined;
    return v && typeof v === 'object' ? v : undefined;
  }

  /** A place's level as a number, quietest first: 0–3, or 4 for unknown or no reading. */
  private quietRank(loc: FloorplanLocation): number {
    const i = QUIET.indexOf(readBusy(this.spaceBusy(loc))?.level ?? 'unknown');
    return i < 0 ? 4 : i;
  }

  /**
   * Whether any place has a `busyness.spaces` reading with a known level (the "Not busy only"
   * and sort toggles): with only `unknown` ones, neither would find a quieter seat.
   */
  private get hasSpaceBusy(): boolean {
    return Boolean(
      this.busyness?.spaces &&
      this.effectiveData?.floors.some((f) => f.locations.some((l) => this.quietRank(l) < 4)),
    );
  }

  /**
   * Can directions be drawn? Not on LibCal's maps, which have no corridors: a line from pin to
   * pin there would be a guess, so the place and its floor are described instead.
   */
  /**
   * The companion panel waits in a disclosure: a small library summary with `compact`,
   * `hide-directory` and `hide-search` (a narrow App frame), not in the answer view.
   */
  private get companionTucked(): boolean {
    return (
      this.busynessSize === 'small' &&
      this.compact &&
      this.hideDirectory &&
      this.hideSearch &&
      !this.answer &&
      readBusy(this.busyness?.library) !== undefined
    );
  }

  private get routable(): boolean {
    const data = this.effectiveData;
    if (!data) return false;
    return !(data.libcal && !data.floors.some((f) => f.nodes?.length));
  }

  // ---------------------------------------------------------------- public API

  /** Switches between `'overview'` (3D tilted building stack) and `'floor'` (top-down detail). */
  setView(mode: FloorplanViewMode): void {
    const next: FloorplanViewMode = mode === 'overview' ? 'overview' : 'floor';
    if (this.view === next) return;
    this.view = next;
    this.announcement =
      next === 'overview'
        ? 'Showing 3D stacked building overview.'
        : `Showing ${this.activeFloor?.label ?? 'floor view'}.`;
    this.dispatchEvent(
      new CustomEvent('uvalib-floorplan-view-change', {
        detail: { view: next },
        bubbles: true,
        composed: true,
      }),
    );
  }

  /** Switches to `floorId`, enters top-down floor view, and resets zoom/pan. Returns `false` if unknown. */
  selectFloor(floorId: string): boolean {
    const nextFloor = this.effectiveData?.floors.find((f) => f.id === floorId);
    if (!nextFloor) return false;
    this.goToFloor(nextFloor.id);
    this.setView('floor');
    this.announcement = `Showing ${nextFloor.label}.`;
    return true;
  }

  /** Switches to a location's floor, enters top-down view, selects it, and opens its details card. */
  locate(locationId: string): boolean {
    const found = this.findLocationById(locationId);
    if (!found) return false;
    this.choose(found);
    this.resetViewState();
    this.announcement = `${found.location.name} ${onFloor(found.floor)}.`;
    return true;
  }

  /**
   * Finds `callNumber` on the stacks' ranges: opens the floor and selects the stack, or, when
   * the floor's stack is not marked on its map (LibCal lists it, the map does not), opens that
   * floor and says so; otherwise says it is not on these plans. Announced politely, and fired as
   * `uvalib-floorplan-call-number`. Returns every mapped match, best first.
   */
  findCallNumber(callNumber: string, options?: CallNumberOptions): CallNumberMatch[] {
    this.query = callNumber;
    this.callNumber = callNumber;
    // The collection belongs to this call number only.
    this.callNumberCollection = options?.collection ?? '';
    const data = this.effectiveData;
    if (!data) return [];
    this.callKey = [
      (data as Partial<LibmapsLibrary>).slug ?? data,
      callNumber.trim(),
      this.callNumberCollection,
    ];
    this.applyCallNumber(callNumber, true, options?.scheme);
    return findCallNumberLocations(data, callNumber, this.callOptions(options?.scheme));
  }

  private callOptions(scheme?: CallNumberOptions['scheme']): CallNumberOptions {
    return { collection: this.callNumberCollection.trim() || undefined, scheme };
  }

  /** Looks `callNumber` up and shows the result (`direct`: a method or the visitor, not a property). */
  private applyCallNumber(
    callNumber: string,
    direct: boolean,
    scheme?: CallNumberOptions['scheme'],
  ): CallNumberResult | null {
    const data = this.effectiveData;
    if (!data) return null;
    const r = locateCallNumber(data, callNumber, this.callOptions(scheme));
    if (r.status === 'found') {
      const m = r.match!;
      if (direct) {
        this.choose(m, m.range);
      } else {
        this.floor = m.floor.id;
        this.selectingInternally = true;
        this.selected = m.location.id;
        this.activeTab = 'details';
      }
      this.resetViewState();
    } else if (r.status === 'not-mapped') {
      if (direct) {
        this.goToFloor(r.floor!.id);
        this.setView('floor');
      } else {
        this.floor = r.floor!.id;
      }
      this.selected = '';
      this.resetViewState();
    }
    this.announcement = this.callMessage(r);
    this.dispatchCallNumber(r);
    return r;
  }

  private dispatchCallNumber(r: CallNumberResult): void {
    this.dispatchEvent(
      new CustomEvent<FloorplanCallNumberDetail>('uvalib-floorplan-call-number', {
        detail: this.callDetail(r),
        bubbles: true,
        composed: true,
      }),
    );
  }

  /** A call-number result as `uvalib-floorplan-call-number`'s detail, with its sentence. */
  private callDetail(r: CallNumberResult): FloorplanCallNumberDetail {
    const loc = r.match?.location;
    const detail = {
      callNumber: r.callNumber,
      status: r.status,
      floorId: r.floor?.id,
      locationId: loc?.id,
      libcalId: loc?.libcal?.id,
      stack: r.stack?.name ?? loc?.name,
      range: r.match?.range ?? r.stack?.range,
    };
    return { ...detail, sentence: answerSentence(this.effectiveData!, detail) };
  }

  /** A call-number result in words (the banner, the announcement, the answer view; #98). */
  private callMessage(r: CallNumberResult): string {
    return this.callDetail(r).sentence;
  }

  /**
   * Computes and displays directions between two locations. The routing code loads on first
   * use: called before it has arrived, it returns `null` and draws the route (with its event)
   * when it lands; `await el.updateComplete` waits for it.
   */
  showDirections(
    fromId: string,
    toId: string,
    options?: { accessibleOnly?: boolean },
  ): FloorplanComputedRoute | null {
    const data = this.effectiveData;
    if (!data) return null;
    if (options?.accessibleOnly !== undefined) {
      this.accessibleRoute = options.accessibleOnly;
    }
    this.fromId = fromId;
    this.toId = toId;
    this.activeTab = 'directions';
    this.setView('floor');
    return this.recomputeDirections(false);
  }

  /**
   * Activates a curated tour or preset route by ID. Its legs are step-free when the tour is
   * marked `accessible` or `accessible-route` is set. Like showDirections(), `null` until the
   * routing code has arrived (the tour then starts).
   */
  showTour(presetId: string): FloorplanComputedRoute | null {
    return this.startTour(presetId, false);
  }

  /** Clears any active directions or guided tour. */
  clearRoute(): void {
    this.routeWaiting = 0;
    this.activeRoute = null;
    this.routeError = '';
    this.presetId = '';
    this.activeStepIndex = -1;
    this.announcement = 'Directions cleared.';
    this.dispatchRoute(null);
  }

  zoomIn(): void {
    this.setZoom(Number((this.zoom * 1.4).toFixed(2)));
  }

  zoomOut(): void {
    this.setZoom(Number((this.zoom / 1.4).toFixed(2)));
  }

  resetView(): void {
    this.resetViewState();
    this.announcement = 'Map view reset.';
  }

  // ---------------------------------------------------------------- state changes

  /** Every floor change the component makes goes through here: one floor-change event each. */
  private goToFloor(floorId: string): void {
    if (this.floor === floorId) return;
    this.floor = floorId;
    this.resetViewState();
    this.dispatchEvent(
      new CustomEvent('uvalib-floorplan-floor-change', {
        detail: { floorId, floor: this.effectiveData?.floors.find((f) => f.id === floorId) },
        bubbles: true,
        composed: true,
      }),
    );
  }

  /** Every selection the component makes goes through here: one select event each. */
  private choose(
    found: { floor: FloorplanFloor; location: FloorplanLocation },
    matchedRange?: CallNumberRange,
    openDetails = true,
  ): void {
    clearTimeout(this.filterTimer);
    this.goToFloor(found.floor.id);
    this.setView('floor');
    this.selectingInternally = true;
    this.selected = found.location.id;
    this.centreRequest += 1;
    if (openDetails) this.activeTab = 'details';
    const info = this.availabilityInfoOf(found.location);
    this.dispatchEvent(
      new CustomEvent('uvalib-floorplan-select', {
        detail: {
          location: found.location,
          floor: found.floor,
          matchedRange,
          kind: found.location.kind,
          libcalId: found.location.libcal?.id,
          libcalType: found.location.libcal?.type,
          availability: info?.status,
          availabilityLabel: info?.label,
          freeTimes: info?.freeTimes,
        },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private dispatchRoute(route: FloorplanComputedRoute | null): void {
    this.dispatchEvent(
      new CustomEvent('uvalib-floorplan-route', {
        detail: { route },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private startTour(presetId: string, analytics: boolean): FloorplanComputedRoute | null {
    if (!this.effectiveData) return null;
    // Without the routing code yet, the tour starts when it arrives (lazy.ts).
    return this.routeWhenLoaded(() => this.tourNow(presetId, analytics));
  }

  private tourNow(presetId: string, analytics: boolean): FloorplanComputedRoute | null {
    const data = this.effectiveData;
    const routing = floorplanRouting.loaded;
    if (!data || !routing) return null;
    const route = routing.resolvePresetRoute(data, presetId, {
      accessibleOnly: this.accessibleRoute,
    });
    this.routeFresh = true;
    this.presetId = presetId;
    this.activeRoute = route;
    this.routeError = route ? '' : 'Unable to load the selected tour.';
    this.activeStepIndex = route?.steps.length ? 0 : -1;
    this.activeTab = 'directions';
    const first = route?.steps[0];
    if (route && first) {
      this.goToFloor(first.floorId);
      this.setView('floor');
      const found = first.locationId ? this.findLocationById(first.locationId) : null;
      if (found) this.choose(found, undefined, false);
      this.announcement = `${route.title}, ${route.steps.filter((s) => s.kind === 'stop').length} stops.`;
      if (analytics) trackEvent(this, [TAG, 'route', 'tour', route.steps.length]);
    }
    this.dispatchRoute(route);
    return route;
  }

  /** The data or the step-free setting changed: recompute the route on screen. */
  private refreshRoute(): void {
    // A route waiting for its code is computed from the state as it is then.
    if (this.routeWaiting) return;
    const data = this.effectiveData;
    // (A route on screen means the routing code is here.)
    const routing = floorplanRouting.loaded;
    if (this.presetId) {
      const route =
        data && routing
          ? routing.resolvePresetRoute(data, this.presetId, {
              accessibleOnly: this.accessibleRoute,
            })
          : null;
      this.activeRoute = route;
      this.routeError = route ? '' : 'Unable to load the selected tour.';
      this.activeStepIndex = route ? Math.min(this.activeStepIndex, route.steps.length - 1) : -1;
      this.dispatchRoute(route);
    } else if (this.fromId && this.toId) {
      this.recomputeDirections(false, false);
    } else {
      this.clearRoute();
    }
  }

  private recomputeDirections(analytics: boolean, jump = true): FloorplanComputedRoute | null {
    if (!this.effectiveData || !this.fromId || !this.toId) return null;
    // Without the routing code yet, the route is computed when it arrives, from the start and
    // destination as they are then (lazy.ts).
    return this.routeWhenLoaded(() => this.directionsNow(analytics, jump));
  }

  private directionsNow(analytics: boolean, jump: boolean): FloorplanComputedRoute | null {
    const data = this.effectiveData;
    const routing = floorplanRouting.loaded;
    if (!data || !routing || !this.fromId || !this.toId) return null;
    const route = routing.computeFloorplanRoute(data, this.fromId, this.toId, {
      accessibleOnly: this.accessibleRoute,
    });
    this.routeFresh = true;
    this.presetId = '';
    this.activeRoute = route;
    if (!route) {
      this.routeError = this.accessibleRoute
        ? 'No step-free accessible route connects these locations.'
        : 'Could not compute a route between these locations.';
      this.activeStepIndex = -1;
      this.announcement = this.routeError;
    } else {
      this.routeError = '';
      this.activeStepIndex = 0;
      const first = route.steps[0];
      if (first && jump) this.goToFloor(first.floorId);
      this.announcement = `${route.title}: ${route.steps.length} steps.`;
      if (analytics) trackEvent(this, [TAG, 'route', 'directions', route.steps.length]);
    }
    this.dispatchRoute(route);
    return route;
  }

  // ---------------------------------------------------------------- map view

  private resetViewState(): void {
    this.zoom = 1;
    this.panX = 0;
    this.panY = 0;
    if (this.hasUpdated) this.applyViewport();
  }

  private setZoom(next: number, track = false): void {
    const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, next));
    this.zoom = clamped;
    if (clamped === 1) {
      this.panX = 0;
      this.panY = 0;
    } else {
      this.clampPan();
    }
    this.applyViewport();
    if (track) this.trackZoom();
  }

  private clampPan(): void {
    const f = this.activeFloor;
    const w = f?.width ?? DEFAULT_WIDTH;
    const h = f?.height ?? DEFAULT_HEIGHT;
    const maxPanX = (w - w / this.zoom) / 2;
    const maxPanY = (h - h / this.zoom) / 2;
    this.panX = Math.max(-maxPanX, Math.min(maxPanX, this.panX));
    this.panY = Math.max(-maxPanY, Math.min(maxPanY, this.panY));
  }

  private scheduleViewport(): void {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.applyViewport();
    });
  }

  /**
   * Writes the zoom and pan: the SVG's viewBox, each place button's screen position (44px
   * targets that keep their size at any zoom, as in `<uvalib-map>`), which are in view, the
   * one tab stop among them, and the zoom buttons' states. No re-render.
   */
  private applyViewport(): void {
    const vp = this.renderRoot.querySelector<HTMLElement>('.fp-viewport');
    const floor = this.activeFloor;
    if (!vp || !floor) return;
    const w = floor.width ?? DEFAULT_WIDTH;
    const h = floor.height ?? DEFAULT_HEIGHT;
    const vw = w / this.zoom;
    const vh = h / this.zoom;
    const vx = (w - vw) / 2 + this.panX;
    const vy = (h - vh) / 2 + this.panY;
    vp.querySelector('.fp-svg')?.setAttribute(
      'viewBox',
      `${vx.toFixed(1)} ${vy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`,
    );
    vp.classList.toggle('is-zoomed', this.zoom > 1);

    // preserveAspectRatio="xMidYMid meet": one scale, centred.
    const cw = vp.clientWidth;
    const ch = vp.clientHeight;
    const scale = Math.min(cw / vw, ch / vh);
    const ox = (cw - vw * scale) / 2;
    const oy = (ch - vh * scale) / 2;
    if (scale) vp.style.setProperty('--fp-label-scale', String(1 / scale));
    this.detailed = scale >= 0.6 || this.zoom > 1;
    this.scheduleLabels();
    const order: HTMLButtonElement[] = [];
    for (const pin of vp.querySelectorAll<HTMLButtonElement>('.fp-pin')) {
      const sx = ox + (Number(pin.dataset.x) - vx) * scale;
      const sy = oy + (Number(pin.dataset.y) - vy) * scale;
      const inView = cw > 0 && sx >= 0 && sx <= cw && sy >= 0 && sy <= ch;
      pin.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
      pin.hidden = !inView;
      if (inView && !pin.classList.contains('is-dimmed')) order.push(pin);
    }
    const marker = vp.querySelector<HTMLElement>('.fp-route-position');
    const step = this.activeRoute?.steps[this.activeStepIndex];
    if (marker && step)
      marker.style.transform = `translate(${ox + (step.x - vx) * scale}px, ${oy + (step.y - vy) * scale}px)`;
    this.pinOrder = order;
    this.syncRoving();

    const stage = vp.parentElement;
    const btn = (name: string) =>
      stage?.querySelector<HTMLButtonElement>(`.fp-zoom button[data-zoom="${name}"]`);
    const zin = btn('in');
    const zout = btn('out');
    const zreset = btn('reset');
    if (zin) zin.disabled = this.zoom >= MAX_ZOOM;
    if (zout) zout.disabled = this.zoom <= MIN_ZOOM;
    if (zreset) zreset.disabled = this.zoom === 1 && this.panX === 0 && this.panY === 0;
  }

  /** One tab stop among the place buttons: the last focused, else the selected, else the first. */
  private syncRoving(): void {
    const order = this.pinOrder;
    const keep =
      order.find((p) => p.dataset.loc === this.rovingId) ??
      order.find((p) => p.dataset.loc === this.selected) ??
      order[0];
    for (const pin of this.renderRoot.querySelectorAll<HTMLButtonElement>('.fp-pin')) {
      pin.tabIndex = pin === keep ? 0 : -1;
    }
  }

  /** Hover is a class on the place's button, footprint and directory entry: no re-render. */
  private setHover(id: string): void {
    if (this.hoveredId === id) return;
    this.hoveredId = id;
    this.scheduleLabels();
    this.applyHover();
  }

  private applyHover(): void {
    for (const el of this.renderRoot.querySelectorAll<HTMLElement | SVGElement>('[data-loc]')) {
      el.classList.toggle('is-hover', Boolean(this.hoveredId) && el.dataset.loc === this.hoveredId);
    }
  }

  private trackZoom(): void {
    clearTimeout(this.zoomTimer);
    this.zoomTimer = setTimeout(() => {
      if (!this.isConnected) return;
      trackEvent(this, [TAG, 'zoom', 'map', Math.round(this.zoom * 100)]);
    }, floorplanTiming.analytics);
  }

  // ---------------------------------------------------------------- interaction handlers

  private onFloorClick(floor: FloorplanFloor, index: number, source: 'floors' | 'overview'): void {
    if (this.isInert) return;
    if (this.floor === floor.id && this.view === 'floor') return;
    const changed = this.floor !== floor.id;
    this.selectFloor(floor.id);
    if (changed) trackEvent(this, [TAG, 'floor', source, index + 1]);
    if (source === 'overview') {
      // The overview's row is gone: focus goes to the floor's map.
      void this.updateComplete.then(() =>
        this.renderRoot.querySelector<HTMLElement>('.fp-viewport')?.focus(),
      );
    }
  }

  private onOverviewClick(): void {
    if (this.isInert) return;
    this.setView('overview');
  }

  // ---------------------------------------------------------------- the map's own controls

  /** A press outside the open list closes it (a click inside it never does). */
  private onDocumentPointerDown = (e: PointerEvent): void => {
    if (!this.openMenu) return;
    const menu = this.renderRoot.querySelector('.fp-menu.is-open');
    if (menu && !e.composedPath().includes(menu)) this.openMenu = '';
  };

  private toggleMenu(which: 'library' | 'floor'): void {
    if (this.isInert) return;
    this.openMenu = this.openMenu === which ? '' : which;
  }

  /** Escape closes the open list (and goes no further); focus returns to its button. */
  private onMenuKeyDown(e: KeyboardEvent): void {
    if (e.key !== 'Escape' || !this.openMenu) return;
    e.preventDefault();
    e.stopPropagation();
    this.pendingFocus = this.openMenu;
    this.openMenu = '';
  }

  /**
   * Focus moving to something outside closes the list. A focus loss with nowhere to go (a click
   * in Safari, which does not focus buttons) does not: the pointerdown listener handles clicks.
   */
  private onMenuFocusOut(e: FocusEvent): void {
    const to = e.relatedTarget as Node | null;
    if (to && !(e.currentTarget as Element).contains(to)) this.openMenu = '';
  }

  /** The map's library list: as the picker above it (same event, analytics and loading). */
  private onLibraryPick(slug: string, name: string, index: number): void {
    if (this.isInert) return;
    this.openMenu = '';
    this.pendingFocus = 'library';
    this.onLibraryClick(slug, name, index);
  }

  /** The floor map's floor list: as the floor buttons above it (same event and analytics). */
  private onFloorPick(floor: FloorplanFloor, index: number): void {
    if (this.isInert) return;
    this.openMenu = '';
    this.pendingFocus = 'floor';
    this.onFloorClick(floor, index, 'floors');
  }

  /** "All floors" in a floor's map: the 3D stack, focus on the current floor's title. */
  private onAllFloors(): void {
    if (this.isInert) return;
    this.pendingFocus = 'stack';
    this.onOverviewClick();
  }

  /**
   * A floor's map has its bar of controls only with `hide-floor-buttons` (otherwise the row above
   * the map does the same): several floors, or one floor of several libraries.
   */
  private get hasMapBar(): boolean {
    if (!this.hideFloorButtons) return false;
    const n = this.effectiveData?.floors.length ?? 0;
    return n > 1 || (n === 1 && this.mapLibraries.length > 1);
  }

  /** The libraries the map's own list offers: as the picker, when there are two or more. */
  private get mapLibraries(): { slug: string; name: string }[] {
    if (this.data) return [];
    const entries = this.pickerEntries;
    return entries.length > 1 ? entries : [];
  }

  /**
   * A disclosure in the map: a button named with the current choice ("Library: Clemons
   * Library"), and while open, a list of 44px buttons, the current one marked `aria-current`.
   */
  private renderMenu(
    which: 'library' | 'floor',
    noun: string,
    current: string,
    items: { name: string; current: boolean; pick: () => void }[],
  ) {
    const open = this.openMenu === which;
    const listId = `${this.uid}-${which}-list`;
    return html`<div
      class="fp-menu ${open ? 'is-open' : ''}"
      data-menu=${which}
      @keydown=${this.onMenuKeyDown}
      @focusout=${this.onMenuFocusOut}
    >
      <button
        type="button"
        class="fp-menu-toggle"
        aria-expanded=${open ? 'true' : 'false'}
        aria-controls=${open ? listId : nothing}
        @click=${() => this.toggleMenu(which)}
      >
        <span>${current}</span><span class="visually-hidden">, choose ${noun.toLowerCase()}</span>
        <svg class="fp-caret" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path
            d="M2 4l4 4 4-4"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </button>
      ${
        open
          ? html`<ul
              class="fp-menu-list"
              id=${listId}
              aria-label=${which === 'library' ? 'Libraries' : 'Floors'}
            >
              ${items.map(
                (it) =>
                  html`<li>
                    <button
                      type="button"
                      class="fp-menu-item"
                      aria-current=${it.current ? 'true' : nothing}
                      @click=${it.pick}
                    >
                      ${it.name}
                    </button>
                  </li>`,
              )}
            </ul>`
          : nothing
      }
    </div>`;
  }

  /** The library list in the map, or nothing with one library (or `data`). */
  private renderLibraryMenu() {
    const entries = this.mapLibraries;
    if (!entries.length) return nothing;
    const slug = this.library.trim();
    const current = entries.find((l) => l.slug === slug)?.name ?? 'Choose a library';
    return this.renderMenu(
      'library',
      'Library',
      current,
      entries.map((l, i) => ({
        name: l.name,
        current: l.slug === slug,
        pick: () => this.onLibraryPick(l.slug, l.name, i),
      })),
    );
  }

  private onLocationSelect(id: string, source: 'map' | 'directory' | 'search'): void {
    if (this.isInert) return;
    const found = this.findLocationById(id);
    if (!found) return;
    const matchedRange = this.matchState.cn.find((m) => m.location.id === id)?.range;
    this.choose(found, matchedRange);
    this.announcement = `${found.location.name} selected ${onFloor(found.floor)}.`;
    trackEvent(this, [TAG, 'select', source, found.index]);
    if (source !== 'map') {
      // The directory (or the search) the choice came from is replaced by the details.
      void this.updateComplete.then(() =>
        this.renderRoot.querySelector<HTMLElement>('.fp-card-title')?.focus(),
      );
    }
  }

  private onQueryInput(e: Event): void {
    if (this.isInert) return;
    this.query = (e.target as HTMLInputElement).value;
    if (!this.hideDirectory) this.activeTab = 'spaces';
    // The count is announced and reported once typing pauses, never the text.
    clearTimeout(this.filterTimer);
    this.filterTimer = setTimeout(() => {
      if (!this.isConnected) return;
      const n = this.matchState.filtered.length;
      // A call number is said once typing pauses (the banner itself is not a live region).
      const located = this.matchState.located;
      if (located && located.status !== 'invalid' && !/^[a-z]{1,2}$/.test(this.query.trim()))
        this.announcement = this.callMessage(located);
      else if (this.query.trim()) this.announcement = matchesText(n);
      trackEvent(this, [TAG, 'filter', 'search', n]);
    }, floorplanTiming.analytics);
  }

  /** Enter in the search box: a call number goes to its shelf; other text shows its matches. */
  private onSearchSubmit(e: Event): void {
    e.preventDefault();
    if (this.isInert || !this.query.trim()) return;
    const { cn, filtered, located } = this.matchState;
    const top = cn[0];
    if (located && located.status !== 'invalid') {
      // The visitor's own call number: where it is, never what it is.
      trackEvent(this, [TAG, 'call-number', located.status, cn.length]);
    }
    if (located) this.dispatchCallNumber(located);
    if (top) {
      this.onLocationSelect(top.location.id, 'search');
      this.announcement = located ? this.callMessage(located) : '';
      return;
    }
    if (located?.status === 'not-mapped') {
      this.goToFloor(located.floor!.id);
      this.setView('floor');
      this.selected = '';
      this.announcement = this.callMessage(located);
      return;
    }
    if (located?.status === 'not-found' && !/^[a-z]{1,2}$/.test(this.query.trim())) {
      this.announcement = this.callMessage(located);
      return;
    }
    if (!this.hideDirectory) this.activeTab = 'spaces';
    this.announcement = `${matchesText(filtered.length)}`;
  }

  private onClearSearch(): void {
    if (this.isInert) return;
    clearTimeout(this.filterTimer);
    this.query = '';
    this.callNumber = '';
    if (!this.hideDirectory) this.activeTab = 'spaces';
    trackEvent(this, [TAG, 'filter', 'search', this.matchState.filtered.length]);
  }

  private onChipClick(groupId: FilterGroup): void {
    if (this.isInert) return;
    this.kind = groupId;
    const n = this.matchState.filtered.length;
    this.announcement = `Filtered to ${n} ${n === 1 ? 'location' : 'locations'}.`;
    trackEvent(this, [TAG, 'filter', 'category', n]);
  }

  private onLibraryClick(slug: string, name: string, index: number): void {
    if (this.isInert || this.data || slug === this.library.trim()) return;
    this.library = slug;
    this.view = 'overview';
    // Another building: the last one's search and call number do not carry over.
    this.query = '';
    this.callNumber = '';
    this.announcement = this.givenLibraries.some((l) => l.slug === slug)
      ? `Showing ${name}.`
      : `Loading ${name}…`;
    trackEvent(this, [TAG, 'library', 'picker', index + 1]);
    this.dispatchEvent(
      new CustomEvent('uvalib-floorplan-library-change', {
        detail: { slug },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private onAvailableOnlyClick(): void {
    if (this.isInert) return;
    this.availableOnly = !this.availableOnly;
    const n = this.matchState.filtered.length;
    this.announcement = this.availableOnly
      ? `Showing ${n} available ${n === 1 ? 'space' : 'spaces'}.`
      : `Showing all places, ${n}.`;
    trackEvent(this, [TAG, 'filter', 'available', n]);
  }

  private onQuietOnlyClick(): void {
    if (this.isInert) return;
    this.quietOnly = !this.quietOnly;
    const n = this.matchState.filtered.length;
    this.announcement = this.quietOnly
      ? `Showing ${n} not busy ${n === 1 ? 'place' : 'places'}.`
      : this.matchState.filtering
        ? `Showing ${n} ${n === 1 ? 'place' : 'places'}.`
        : `Showing all places, ${n}.`;
    trackEvent(this, [TAG, 'filter', 'quiet', n]);
  }

  private onQuieterFirstClick(): void {
    if (this.isInert) return;
    this.quieterFirst = !this.quieterFirst;
    this.announcement = this.quieterFirst
      ? 'Quieter places first.'
      : 'Places in their usual order.';
    trackEvent(this, [TAG, 'sort', 'quieter', this.matchState.filtered.length]);
  }

  private onGetDirections(): void {
    if (this.isInert) return;
    this.recomputeDirections(true);
  }

  /** A new start or destination: the old route never stays on screen. */
  private onEndpointChange(which: 'from' | 'to', id: string): void {
    if (which === 'from') this.fromId = id;
    else this.toId = id;
    if ((this.activeRoute || this.routeWaiting) && !this.presetId) {
      if (this.fromId && this.toId) this.recomputeDirections(false);
      else this.clearRoute();
    }
  }

  private onStepClick(step: FloorplanRouteStep, idx: number): void {
    if (this.isInert) return;
    this.activeStepIndex = idx;
    const targetFloor =
      step.toFloorId && step.kind === 'transition' ? step.toFloorId : step.floorId;
    this.goToFloor(targetFloor);
    this.setView('floor');
    const found =
      step.locationId && targetFloor === step.floorId
        ? this.findLocationById(step.locationId)
        : null;
    if (found && this.selected !== found.location.id) this.choose(found, undefined, false);
    // Transition coordinates describe the departure, never the arrival floor.
    if (targetFloor === step.floorId && step.kind !== 'note') {
      this.panX = step.x - (this.activeFloor?.width ?? DEFAULT_WIDTH) / 2;
      this.panY = step.y - (this.activeFloor?.height ?? DEFAULT_HEIGHT) / 2;
      this.setZoom(2);
    } else this.resetViewState();
    this.announcement = `Step ${idx + 1}. ${step.instruction}`;
  }

  /** The `book-action` button: when nobody takes the event, it says so, seen and heard. */
  private onBookButton(loc: FloorplanLocation, floor: FloorplanFloor): void {
    if (!this.onBook(loc, floor, 'button')) return;
    this.bookRefused = loc.id;
    const msg = `Booking ${loc.name} isn't available here.`;
    // The same words again are announced again.
    this.announcement = this.announcement === msg ? `${msg}\u00a0` : msg;
  }

  /** The note under the actions when booking the place was not taken. */
  private renderBookRefused(loc: FloorplanLocation) {
    return this.bookRefused === loc.id
      ? html`<p class="fp-muted fp-book-note">Booking isn't available here.</p>`
      : nothing;
  }

  /**
   * "Book this space": fires `uvalib-floorplan-book` (cancelable). Returns `true` when nobody
   * canceled it (a link is then followed; a button says booking is not available here).
   */
  private onBook(
    loc: FloorplanLocation,
    floor: FloorplanFloor,
    source: 'button' | 'link',
  ): boolean {
    if (this.isInert || !this.allowsBooking(loc)) return false;
    const info = this.availabilityInfoOf(loc);
    const found = this.findLocationById(loc.id);
    trackEvent(this, [TAG, 'book', source, found?.index ?? 0]);
    return this.dispatchEvent(
      new CustomEvent('uvalib-floorplan-book', {
        detail: {
          libcalId: loc.libcal?.id,
          id: loc.id,
          location: loc,
          floor,
          availability: info?.status,
          availabilityLabel: info?.label,
          freeTimes: info?.freeTimes,
        },
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    );
  }

  private onActionLinkClick(
    e: MouseEvent,
    loc: FloorplanLocation,
    floor: FloorplanFloor,
    href: string,
  ): void {
    if (this.isInert) {
      e.preventDefault();
      return;
    }
    const ev = new CustomEvent('uvalib-floorplan-navigate', {
      detail: { location: loc, floor, href },
      bubbles: true,
      composed: true,
      cancelable: true,
    });
    if (!this.dispatchEvent(ev)) {
      e.preventDefault();
    }
  }

  private onViewportKeyDown(e: KeyboardEvent): void {
    if (this.isInert) return;
    const isViewport = (e.target as Element | null)?.classList.contains('fp-viewport');
    if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      this.setZoom(this.zoom * 1.4, true);
    } else if (e.key === '-' || e.key === '_') {
      e.preventDefault();
      this.setZoom(this.zoom / 1.4, true);
    } else if (e.key === '0') {
      e.preventDefault();
      this.resetViewState();
      this.trackZoom();
    } else if (isViewport && this.zoom > 1) {
      const step = 45 / this.zoom;
      const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
      const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
      if (!dx && !dy) return;
      e.preventDefault();
      this.panX += dx;
      this.panY += dy;
      this.clampPan();
      this.applyViewport();
    }
  }

  /** Arrow keys, Home and End move between the place buttons in view (one tab stop). */
  private onPinKeyDown(e: KeyboardEvent): void {
    const order = this.pinOrder;
    const at = order.indexOf(e.currentTarget as HTMLButtonElement);
    let next: HTMLButtonElement | undefined;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = order[at + 1];
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp')
      next = at > 0 ? order[at - 1] : undefined;
    else if (e.key === 'Home') next = order[0];
    else if (e.key === 'End') next = order[order.length - 1];
    else return;
    e.preventDefault();
    e.stopPropagation();
    if (!next) return;
    this.rovingId = next.dataset.loc ?? '';
    this.syncRoving();
    next.focus();
  }

  private onPinFocus(id: string): void {
    this.rovingId = id;
    this.syncRoving();
  }

  private onViewportWheel(e: WheelEvent): void {
    if (this.isInert || (!e.ctrlKey && !e.metaKey)) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
    this.setZoom(this.zoom * factor, true);
  }

  private onPointerDown(e: PointerEvent): void {
    if (this.isInert) return;
    if ((e.target as Element | null)?.closest('button, a, .fp-pin')) return;
    // No pointer capture yet: a click on a footprint must still reach it. Capture starts
    // once the pointer has moved far enough to be a drag (onPointerMove).
    const vp = e.currentTarget as HTMLElement;
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.activePointers.size === 2) {
      const pts = [...this.activePointers.values()];
      this.pinchStart = {
        dist: Math.hypot(pts[1]!.x - pts[0]!.x, pts[1]!.y - pts[0]!.y),
        zoom: this.zoom,
      };
      this.dragStart = null;
      vp.classList.remove('is-dragging');
    } else if (this.activePointers.size === 1 && this.zoom > 1) {
      this.dragStart = { x: e.clientX, y: e.clientY, panX: this.panX, panY: this.panY };
      vp.classList.add('is-dragging');
    }
  }

  private onPointerMove(e: PointerEvent): void {
    if (!this.activePointers.has(e.pointerId)) return;
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.activePointers.size === 2 && this.pinchStart) {
      const pts = [...this.activePointers.values()];
      const d = Math.hypot(pts[1]!.x - pts[0]!.x, pts[1]!.y - pts[0]!.y);
      if (this.pinchStart.dist > 0) {
        this.zoom = Math.max(
          MIN_ZOOM,
          Math.min(MAX_ZOOM, this.pinchStart.zoom * (d / this.pinchStart.dist)),
        );
        this.clampPan();
        this.scheduleViewport();
      }
      return;
    }

    if (this.dragStart && this.zoom > 1) {
      const vp = e.currentTarget as HTMLElement;
      const moved = Math.hypot(e.clientX - this.dragStart.x, e.clientY - this.dragStart.y);
      if (moved < 4 && !vp.hasPointerCapture?.(e.pointerId)) return;
      if (!vp.hasPointerCapture?.(e.pointerId)) vp.setPointerCapture?.(e.pointerId);
      const f = this.activeFloor;
      const vw = (f?.width ?? DEFAULT_WIDTH) / this.zoom;
      const vh = (f?.height ?? DEFAULT_HEIGHT) / this.zoom;
      const scale = Math.max(vw / Math.max(1, vp.clientWidth), vh / Math.max(1, vp.clientHeight));
      this.panX = this.dragStart.panX - (e.clientX - this.dragStart.x) * scale;
      this.panY = this.dragStart.panY - (e.clientY - this.dragStart.y) * scale;
      this.clampPan();
      this.scheduleViewport();
    }
  }

  private onPointerUp(e: PointerEvent): void {
    this.activePointers.delete(e.pointerId);
    if (this.activePointers.size < 2) this.pinchStart = null;
    if (this.activePointers.size === 0) {
      this.dragStart = null;
      (e.currentTarget as HTMLElement).classList.remove('is-dragging');
    }
  }

  private onOverviewPointerDown(e: PointerEvent): void {
    if (this.isInert) return;
    // A floor (its title or its slab) and the library list are clicked, never dragged.
    if ((e.target as Element | null)?.closest('button, .fp-stack-row, .fp-menu')) return;
    const stage = e.currentTarget as HTMLElement;
    stage.setPointerCapture?.(e.pointerId);
    this.orbitDrag = { x: e.clientX, y: e.clientY, tilt: this.tilt, yaw: this.yaw };
  }

  private onOverviewPointerMove(e: PointerEvent): void {
    if (!this.orbitDrag) return;
    const dx = e.clientX - this.orbitDrag.x;
    const dy = e.clientY - this.orbitDrag.y;
    this.yaw = Math.max(MIN_YAW, Math.min(MAX_YAW, Math.round(this.orbitDrag.yaw + dx * 0.25)));
    this.tilt = Math.max(MIN_TILT, Math.min(MAX_TILT, Math.round(this.orbitDrag.tilt - dy * 0.2)));
  }

  private onOverviewPointerUp(): void {
    this.orbitDrag = null;
  }

  /** The buttons that do what dragging the overview does (WCAG 2.5.7), with a spoken result. */
  private orbit(dTilt: number, dYaw: number): void {
    if (this.isInert) return;
    this.tilt = Math.max(MIN_TILT, Math.min(MAX_TILT, this.tilt + dTilt));
    this.yaw = Math.max(MIN_YAW, Math.min(MAX_YAW, this.yaw + dYaw));
    this.announcement = `3D view tilted ${this.tilt} degrees, turned ${this.yaw} degrees.`;
  }

  private resetOrbit(): void {
    if (this.isInert) return;
    this.tilt = DEFAULT_TILT;
    this.yaw = DEFAULT_YAW;
    this.announcement = '3D view reset.';
  }

  // ---------------------------------------------------------------- rendering

  private get availableFilterGroups(): { id: FilterGroup; label: string }[] {
    const data = this.effectiveData;
    if (!data) return [];
    const present = new Set<FilterGroup>();
    for (const f of data.floors) {
      for (const l of f.locations) present.add(KIND_TO_GROUP[l.kind]);
    }
    return FILTER_LABELS.filter((g) => g.id === 'all' || present.has(g.id));
  }

  /** Backdrops fetch nothing unless allowed: `data:` raster images, else same-origin raster files. */
  private get remoteImagesAllowed(): boolean {
    return !this.noFetch && !isEmbedded(this.ownerDocument);
  }

  /**
   * Floor drawings imported for a library's data without them (`floorplans/<slug>/<floor>.js`),
   * by module name: the markup, or `null` when it could not be loaded (not tried again).
   */
  private importedDrawings = new Map<string, string | null>();
  /** Bumped when an imported drawing arrives: the key that lets guard() redraw its floor. */
  private drawingsVersion = 0;

  /**
   * A floor's drawing markup: its `svg`, else (for the Library's synced data) its drawing module,
   * imported the first time the floor is shown and only where importing is allowed (on the CDN,
   * not in an embedded view or with `no-fetch`); the floor is drawn without it meanwhile.
   */
  private floorMarkup(floor: FloorplanFloor): string | undefined {
    if (floor.svg) return floor.svg;
    const data = this.effectiveData;
    // Only a floor of the Library's synced data (it has its LibCal map) has a drawing module.
    if (!isLibrary(data) || !floor.libcal || !data.floors.includes(floor)) return undefined;
    if (!SLUG.test(data.slug) || !FLOOR_ID.test(floor.id)) return undefined;
    const name = `${data.slug}/${floor.id}`;
    if (this.importedDrawings.has(name)) return this.importedDrawings.get(name) ?? undefined;
    if (!this.mayImport) {
      this.importedDrawings.set(name, null);
      console.warn(
        `uvalib-floorplan: the drawing of ${name} is not in this page: import @uvalib/web-components/floorplans/${name}.js and give withDrawings(library, drawing) as data.`,
      );
      return undefined;
    }
    this.importedDrawings.set(name, null);
    loadModule(name).then(
      (m) => {
        const d = (m as { default?: Partial<LibmapsDrawing> }).default;
        const ok = d?.slug === data.slug && d.floor === floor.id && typeof d.svg === 'string';
        if (!ok) {
          console.warn(`uvalib-floorplan: ${name}.js is not a floor drawing.`);
          return;
        }
        this.importedDrawings.set(name, d.svg!);
        this.drawingsVersion += 1;
        this.requestUpdate();
      },
      () => console.warn(`uvalib-floorplan: the drawing of ${name} could not be loaded.`),
    );
    return undefined;
  }

  /** Each floor's drawing in this element: one copy for the floor view, one for the overview. */
  private drawings = new WeakMap<
    FloorplanFloor,
    { main?: Element | null; preview?: Element | null }
  >();

  /**
   * The floor's drawing (LibCal's map) as a node for the map's SVG: rebuilt from an allowlist
   * (drawing.ts), kept per floor, so a re-render that keeps the floor never touches it.
   */
  private drawingNode(floor: FloorplanFloor, markup: string, preview: boolean): Element | null {
    let entry = this.drawings.get(floor);
    if (!entry) this.drawings.set(floor, (entry = {}));
    const which = preview ? 'preview' : 'main';
    if (entry[which] === undefined) {
      const g = drawingFor(markup, this.ownerDocument);
      if (g) {
        markDrawingRoles(g, floor.locations);
        g.setAttribute('class', 'fp-drawing');
        g.setAttribute('aria-hidden', 'true');
      }
      entry[which] = g;
    }
    return entry[which]!;
  }

  private renderSvg(floor: FloorplanFloor, preview = false) {
    const baseW = floor.width ?? DEFAULT_WIDTH;
    const baseH = floor.height ?? DEFAULT_HEIGHT;
    const { ids, filtering } = this.matchState;
    const route = preview ? null : this.activeRoute;
    const lines = route?.floors.filter((fp) => fp.floorId === floor.id) ?? [];
    const routeStops = route?.steps.filter((s) => s.floorId === floor.id) ?? [];
    const imgHref = floor.image
      ? safeImageSrc(floor.image, this.ownerDocument, this.remoteImagesAllowed)
      : null;
    const arrowId = `${this.uid}-${floor.id}-arrow`;
    const stacksPatternId = `${this.uid}-${floor.id}${preview ? '-p' : ''}-stacks`;
    const footprintLocs = floor.locations.filter(hasFootprint);
    const pointLocs = floor.locations.filter((l) => !hasFootprint(l));
    const description = normalize(floor.imageAlt);
    const markup = this.floorMarkup(floor);
    const drawing = markup ? this.drawingNode(floor, markup, preview) : null;
    const pattern = (state: string, body: unknown) =>
      svg`<pattern id=${`${stacksPatternId}-${state}`} width="16" height="16" patternUnits="userSpaceOnUse">${body}</pattern>`;

    return svg`
      <svg
        class="fp-svg"
        viewBox=${`0 0 ${baseW} ${baseH}`}
        preserveAspectRatio="xMidYMid meet"
        role=${preview ? nothing : 'img'}
        aria-hidden=${preview ? 'true' : nothing}
        aria-label=${preview ? nothing : `Map of ${floor.label}${description ? `: ${description}` : ''}`}
      >
        <defs>
          <pattern id=${stacksPatternId} width="14" height="12" patternUnits="userSpaceOnUse">
            <path class="fp-hatch" d="M 1 3 H 13 M 1 9 H 13" />
          </pattern>
          ${
            this.availability
              ? svg`${pattern('busy', svg`<path class="fp-avail-pattern" d="M -4 4 L 4 -4 M 0 16 L 16 0 M 12 20 L 20 12" />`)}
                ${pattern('closed', svg`<path class="fp-avail-pattern" d="M 0 0 L 16 16 M 16 0 L 0 16" />`)}
                ${pattern('unknown', svg`<circle class="fp-avail-dot" cx="8" cy="8" r="2" />`)}`
              : nothing
          }
          ${
            preview
              ? nothing
              : svg`<marker
                  id=${arrowId}
                  viewBox="0 0 10 10"
                  refX="7"
                  refY="5"
                  markerWidth="5"
                  markerHeight="5"
                  orient="auto-start-reverse"
                >
                  <path class="fp-route-arrow" d="M 1 1 L 9 5 L 1 9 z" />
                </marker>`
          }
        </defs>

        ${
          imgHref && !drawing
            ? svg`<image href=${imgHref} x="0" y="0" width=${baseW} height=${baseH} preserveAspectRatio="xMidYMid meet" />`
            : nothing
        }
        ${
          drawing
            ? svg`<rect class="fp-paper" x="0" y="0" width=${baseW} height=${baseH} />${drawing}`
            : nothing
        }

        <g class="fp-arch-layer">
          ${(floor.architecture ?? []).map((w) => {
            const cls = ARCH_CLASS[w.role ?? 'shell'] ?? 'fp-arch-shell';
            const fillAttr = w.role === 'stacks-grid' ? `url(#${stacksPatternId})` : nothing;
            return svg`
              ${
                w.d
                  ? svg`<path class=${cls} d=${w.d} fill=${fillAttr} stroke-dasharray=${w.strokeDasharray ?? nothing} />`
                  : nothing
              }
              ${
                w.box
                  ? svg`<rect class=${cls} x=${w.box[0]} y=${w.box[1]} width=${w.box[2]} height=${w.box[3]} rx="3" fill=${fillAttr} />`
                  : nothing
              }
              ${
                w.polygon?.length
                  ? svg`<polygon class=${cls} points=${w.polygon.map((p) => p.join(',')).join(' ')} fill=${fillAttr} />`
                  : nothing
              }
              ${
                !preview && w.label && w.x !== undefined && w.y !== undefined
                  ? svg`<text class="fp-arch-label" x=${w.x} y=${w.y}>${w.label}</text>`
                  : nothing
              }
            `;
          })}
        </g>

        <g class="fp-footprints-layer ${drawing ? 'on-drawing' : ''}">
          ${footprintLocs.map((loc) => {
            const isSel = !preview && loc.id === this.selected;
            const isDim = filtering && !ids.has(loc.id) && !isSel;
            const cls = `fp-footprint kind-${loc.kind} ${loc.accent ? `accent-${loc.accent}` : ''} ${isSel ? 'is-selected' : ''} ${isDim ? 'is-dimmed' : ''}`;
            const opts = {
              drawing: Boolean(drawing),
              availability: this.availabilityOf(loc),
              ring: !preview && Boolean(drawing),
            };
            return preview
              ? footprintShape(loc, cls, stacksPatternId, opts)
              : svg`<g
                  class="fp-zone"
                  data-loc=${loc.id}
                  @click=${() => this.onLocationSelect(loc.id, 'map')}
                  @pointerenter=${() => this.setHover(loc.id)}
                  @pointerleave=${() => this.setHover('')}
                >${footprintShape(loc, cls, stacksPatternId, opts)}</g>`;
          })}
          ${
            preview
              ? pointLocs.map((loc) =>
                  loc.kind === 'service' || loc.kind === 'entrance'
                    ? svg`<circle class="fp-preview-dot" cx=${loc.x} cy=${loc.y} r="10" />`
                    : nothing,
                )
              : nothing
          }
        </g>

        ${lines.map(
          (line) => svg`
            <g class="fp-route-layer">
              <polyline class="fp-route-casing" points=${line.points.map((p) => p.join(',')).join(' ')} />
              <polyline
                class="fp-route-line ${route?.usedFallback ? 'is-fallback' : ''}"
                points=${line.points.map((p) => p.join(',')).join(' ')}
                marker-end=${`url(#${arrowId})`}
              />
            </g>
          `,
        )}

        ${
          routeStops.length
            ? svg`
              <g class="fp-stops-layer">
                ${routeStops.map((s) => {
                  const badge =
                    s.kind === 'start'
                      ? 'A'
                      : s.kind === 'arrive'
                        ? 'B'
                        : s.kind === 'stop'
                          ? String(s.stop ?? s.index)
                          : '';
                  if (!badge) return nothing;
                  return svg`
                    <g transform=${`translate(${s.x}, ${s.y - 30})`}>
                      <circle class="fp-stop-badge" r="11" />
                      <text class="fp-stop-text">${badge}</text>
                    </g>
                  `;
                })}
              </g>
            `
            : nothing
        }
      </svg>
    `;
  }

  /**
   * The place buttons over the map: 44px HTML buttons placed in screen space by applyViewport,
   * so their size never depends on the zoom or the frame's width.
   */
  private renderPins(floor: FloorplanFloor) {
    const { ids, filtering } = this.matchState;
    const zones = floor.locations.filter(hasFootprint);
    const points = floor.locations.filter((l) => !hasFootprint(l));
    const pin = (loc: FloorplanLocation, zone: boolean) => {
      const isSel = loc.id === this.selected;
      const isDim = filtering && !ids.has(loc.id) && !isSel;
      const priority = filtering
        ? 3
        : loc.mapLabel ||
            loc.kind === 'service' ||
            loc.kind === 'entrance' ||
            loc.kind === 'elevator'
          ? 2
          : 1;
      const info = this.availabilityInfoOf(loc);
      const avail = info?.status;
      const busy = readBusy(this.spaceBusy(loc))?.level;
      return html`<button
        type="button"
        class="fp-pin kind-${loc.kind} ${zone ? 'is-zone' : ''} ${isSel ? 'is-selected' : ''} ${
          isDim ? 'is-dimmed' : ''
        }"
        tabindex="-1"
        ?disabled=${isDim}
        data-loc=${loc.id}
        data-x=${loc.x}
        data-y=${loc.y}
        aria-label=${accessibleName(
          loc,
          info,
          busy && (busy === 'unknown' ? 'Busyness unknown' : `How busy: ${BUSY_LABEL[busy]}`),
        )}
        aria-pressed=${isSel ? 'true' : 'false'}
        @click=${() => this.onLocationSelect(loc.id, 'map')}
        @keydown=${this.onPinKeyDown}
        @focus=${() => this.onPinFocus(loc.id)}
        @pointerenter=${() => this.setHover(loc.id)}
        @pointerleave=${() => this.setHover('')}
      >
        ${
          zone
            ? nothing
            : html`<span class="fp-pin-dot" aria-hidden="true"
                ><svg viewBox="-9 -9 18 18" width="16" height="16" class="fp-pin-glyph">
                  ${kindIcon(loc.kind)}
                </svg></span
              >`
        }
        <span class="fp-pin-caption" data-priority=${priority} aria-hidden="true"
          >${loc.mapLabel || loc.roomNumber || loc.name}</span
        >
        ${
          avail
            ? html`<span class="fp-avail-badge avail-${avail}" aria-hidden="true"
                >${availabilityIcon(avail)}</span
              >`
            : nothing
        }
      </button>`;
    };
    return html`<div class="fp-pins" role="group" aria-label=${`Places on ${floor.label}`}>
      ${zones.map((l) => pin(l, true))} ${points.map((l) => pin(l, false))}
    </div>`;
  }

  private renderOverview(data: FloorplanData, titleText: string) {
    const ordered = [...data.floors]
      .map((f, index) => ({ f, index, order: f.level ?? data.floors.length - index }))
      .sort((a, b) => b.order - a.order);

    const { ids, filtering, cn, version } = this.matchState;
    const cnFloorIds = new Set(cn.map((m) => m.floor.id));
    const routeFloorIds = new Set([
      ...(this.activeRoute?.floors.map((fp) => fp.floorId) ?? []),
      ...(this.activeRoute?.steps.map((s) => s.floorId) ?? []),
    ]);

    return html`
      <div
        class="fp-stage-3d"
        role="region"
        aria-label=${`${titleText}: 3D stack of floors, top floor first`}
        @pointerdown=${this.onOverviewPointerDown}
        @pointermove=${this.onOverviewPointerMove}
        @pointerup=${this.onOverviewPointerUp}
        @pointercancel=${this.onOverviewPointerUp}
      >
        <div class="fp-overview-bar">
          ${this.renderLibraryMenu()}
          <p class="fp-overview-hint fp-pill">Choose a floor to open its map.</p>
        </div>
        <ul class="fp-stack-list" aria-label="Floors">
          ${ordered.map(({ f, index }) => {
            const shown = filtering ? f.locations.filter((l) => ids.has(l.id)) : f.locations;
            const matchCount = shown.length;
            const isDim = filtering && matchCount === 0;
            const isCurrent = f.id === this.floor;
            const hasCn = cnFloorIds.has(f.id);
            const hasRoute = routeFloorIds.has(f.id);
            // Synced floors often lack a curated summary. Use only categories present on this floor.
            const summaryLines =
              !filtering && f.summary?.length
                ? f.summary.slice(0, 3)
                : !filtering && f.note
                  ? [f.note]
                  : [...new Set(shown.map((l) => KIND_NAME[l.kind]))].slice(0, 3);
            const badges = [
              hasCn ? html`<span class="fp-badge">Call number match</span>` : null,
              filtering
                ? html`<span class="fp-badge">${matchesText(matchCount, false)}</span>`
                : null,
              hasRoute ? html`<span class="fp-badge">On the route</span>` : null,
              this.renderBusy(this.floorBusy(f.id), 'badge'),
            ].filter(Boolean);
            const badgesId = `${this.uid}-floor-${index}-badges`;
            const summaryId = `${this.uid}-floor-${index}-summary`;
            const describedBy = [
              badges.length ? badgesId : '',
              summaryLines.length ? summaryId : '',
            ]
              .filter(Boolean)
              .join(' ');
            // The title is the floor's one control; a click anywhere on the row (its slab, its
            // summary) does what it does. The button's own click bubbles here too.
            return html`
              <li
                class="fp-stack-row ${isCurrent ? 'is-current' : ''} ${isDim ? 'is-dimmed' : ''}"
                @click=${() => this.onFloorClick(f, index, 'overview')}
              >
                <span class="fp-slab-perspective" aria-hidden="true">
                  <span
                    class="fp-slab-3d"
                    style=${`transform: rotateX(${this.tilt}deg) rotateZ(${this.yaw}deg);`}
                  >
                    ${guard(
                      [
                        f,
                        version,
                        this.remoteImagesAllowed,
                        this.availabilityVersion,
                        this.drawingsVersion,
                      ],
                      () => this.renderSvg(f, true),
                    )}
                  </span>
                </span>
                <span class="fp-slab-info">
                  <span class="fp-slab-head">
                    <button
                      type="button"
                      class="fp-slab-title"
                      aria-current=${isCurrent ? 'true' : nothing}
                      aria-describedby=${describedBy || nothing}
                    >
                      <span>${f.label}</span>
                      <svg
                        class="fp-chevron"
                        width="12"
                        height="12"
                        viewBox="0 0 12 12"
                        aria-hidden="true"
                      >
                        <path
                          d="M4 2l4 4-4 4"
                          fill="none"
                          stroke="currentColor"
                          stroke-width="2"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                        />
                      </svg>
                    </button>
                    ${
                      isCurrent
                        ? html`<span class="fp-badge" aria-hidden="true">Current floor</span>`
                        : nothing
                    }
                    ${badges.length ? html`<span class="fp-slab-badges" id=${badgesId}>${badges}</span>` : nothing}
                  </span>
                  ${
                    summaryLines.length
                      ? html`<span class="fp-slab-summary" id=${summaryId}>
                          ${summaryLines.map((line) => html`<span>• ${line}</span>`)}
                        </span>`
                      : nothing
                  }
                </span>
              </li>
            `;
          })}
        </ul>

        <div class="fp-orbit" role="group" aria-label="Turn the 3D view">
          ${ORBIT_BUTTONS.map(
            (b) =>
              html`<button
                type="button"
                aria-label=${b.label}
                @click=${() => (b.reset ? this.resetOrbit() : this.orbit(b.tilt, b.yaw))}
              >
                <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
                  <path
                    d=${b.d}
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </svg>
              </button>`,
          )}
        </div>
      </div>
    `;
  }

  private renderCallNumberBanner() {
    if (!this.query.trim() || !isCallNumberQuery(this.query)) return nothing;
    const r = this.matchState.located;
    if (!r || r.status === 'invalid') return nothing;
    if (r.status === 'not-found') {
      // Two lower-case letters are as likely a word as a class: say nothing about them.
      if (/^[a-z]{1,2}$/.test(this.query.trim())) return nothing;
      return html`
        <div class="fp-callout is-empty">
          <span>${this.callMessage(r)}</span>
        </div>
      `;
    }
    if (r.status === 'not-mapped') {
      const floor = r.floor!;
      return html`
        <div class="fp-callout is-empty">
          <span>${this.callMessage(r)}</span>
          ${
            this.floor === floor.id && this.view === 'floor'
              ? nothing
              : html`<div class="fp-actions">
                  <button
                    type="button"
                    class="fp-btn"
                    @click=${() => this.onFloorClick(floor, this.floorIndex(floor), 'floors')}
                  >
                    Show ${floor.label}
                  </button>
                </div>`
          }
        </div>
      `;
    }
    const top = r.match!;
    const span = top.range.to ? `${top.range.from}–${top.range.to}` : top.range.from;
    return html`
      <div class="fp-callout">
        <span>
          Call number <strong>${top.normalized}</strong> is in
          <strong>${top.location.name}</strong> (${span},
          ${top.floor.label})${top.range.shelf ? ` — ${top.range.shelf}` : ''}.
        </span>
        <div class="fp-actions">
          <button
            type="button"
            class="fp-btn"
            @click=${() => this.onLocationSelect(top.location.id, 'search')}
          >
            Show on map
          </button>
          ${
            this.routable
              ? html`<button
                  type="button"
                  class="fp-btn"
                  @click=${() => {
                    this.toId = top.location.id;
                    this.activeTab = 'directions';
                    this.recomputeDirections(true);
                  }}
                >
                  Directions
                </button>`
              : nothing
          }
        </div>
      </div>
    `;
  }

  private floorIndex(floor: FloorplanFloor): number {
    return Math.max(0, this.effectiveData?.floors.indexOf(floor) ?? 0);
  }

  /**
   * A badge with the availability's glyph and its words: the space's own label when it has one
   * (the state's word then said to screen readers only; the glyph shows it).
   */
  private renderAvailability(state: FloorplanAvailability, label = '') {
    return html`<span class="fp-badge fp-avail avail-${state}"
      >${availabilityIcon(state)}${
        label
          ? html`<span class="visually-hidden">${AVAILABILITY_LABEL[state]}: </span>${label}`
          : AVAILABILITY_LABEL[state]
      }</span
    >`;
  }

  /** A floor's busyness summary, by its id (own keys only). */
  private floorBusy(id: string): unknown {
    const floors = this.busyness?.floors;
    return floors && typeof floors === 'object' && Object.hasOwn(floors, id)
      ? floors[id]
      : undefined;
  }

  /**
   * A busyness summary: its glyph and words, its age and whether it may be out of date: the
   * library's `box` (or `small` summary) under the title, its `line` in the answer view, a floor's `badge` in the 3D
   * stack and `pill` on its map, a place's `tag` in the directory (the level alone) and `part`
   * of a line (its details, the answer view): `pre`, the words, the comparison and the age.
   * Nothing here is a live region: the ticking age is not announced.
   */
  private renderBusy(
    raw: unknown,
    mode: 'box' | 'small' | 'line' | 'badge' | 'pill' | 'tag' | 'part',
    pre = '',
    shared = '',
  ) {
    const b = readBusy(raw);
    if (!b) return null;
    const now = this.now;
    // A time over five minutes ahead is no reading of this clock: no age.
    const timed = Number.isFinite(b.at) && b.at - now < 300000;
    // The tick follows the library's age (the one shown), else the first floor's.
    const library = mode === 'box' || mode === 'small' || mode === 'line';
    if (timed && (library || Number.isNaN(this.busyAt))) this.busyAt = b.at;
    const limit = this.busynessStaleAfter > 0 ? this.busynessStaleAfter : 120;
    const stale = timed && now - b.at > limit * 60000;
    const age = timed
      ? html`<time datetime=${new Date(b.at).toISOString()}>${ageText(now - b.at)}</time>`
      : nothing;
    const badge = (pre: unknown, post: unknown = '', words: unknown = b.words) =>
      html`<span class="fp-badge fp-busy lvl-${b.level}"
        >${busyIcon(b.level)}${pre}${words}${post}</span
      >`;
    if (mode === 'badge' || mode === 'pill' || mode === 'tag') {
      // On a floor, a bare "Unknown" doesn't say what is unknown: the other levels do.
      const unknown = b.level === 'unknown';
      // With a small summary a floor's badge and pill show the level; the rest is still said.
      const small = this.busynessSize === 'small' && mode !== 'tag';
      const rest = `${b.words.slice(BUSY_LABEL[b.level].length)}${mode === 'badge' ? b.compared : ''}`;
      const out = badge(
        unknown ? nothing : html`<span class="visually-hidden">How busy: </span>`,
        stale ? ', may be out of date' : '',
        unknown
          ? 'Busyness unknown'
          : mode === 'tag'
            ? BUSY_LABEL[b.level]
            : small
              ? html`${BUSY_LABEL[b.level]}<span class="visually-hidden">${rest}</span>`
              : `${BUSY_LABEL[b.level]}${rest}`,
      );
      return mode !== 'badge'
        ? out
        : html`${out}${
            b.note
              ? html`<span class=${small ? 'visually-hidden' : 'fp-busy-note'}
                  ><span class="visually-hidden">. </span>${b.note}</span
                >`
              : nothing
          }${timed ? html`<span class=${small ? 'visually-hidden' : 'fp-busy-note'}>Updated ${age}</span>` : nothing}`;
    }
    if (mode === 'part') {
      const own = pre === HOW_BUSY;
      return html`${badge(pre)}${b.compared}${
        timed && shared !== ageText(now - b.at) ? html`, updated ${age}` : nothing
      }${stale ? ', may be out of date' : ''}.${own && b.note ? ` ${b.note}` : ''}${
        own && b.source ? ` Estimate from ${b.source}.` : ''
      }`;
    }
    const staleText = stale ? ' This estimate may be out of date.' : '';
    if (mode === 'line') {
      return html`<p class="fp-busy-line">
        ${badge('Whole library: ', html`${b.compared}<span class="visually-hidden">.</span>`)}${
          timed ? html` Updated ${age}.` : nothing
        }${staleText}
      </p>`;
    }
    const id = `${this.uid}-busy`;
    // (While a library loads, its name from its shape: the loading copy is the same size.)
    const name =
      normalize(this.effectiveData?.building ?? LIBRARY_SHAPES[this.library.trim()]?.[0]) ||
      'The library';
    if (mode === 'small') {
      // Two short rows at most, stale or not: the level and age, then the details' summary
      // (which says when the estimate may be out of date) or, without details, that warning.
      // The percent and comparison, as a sentence: "About 70% full, busier than usual."
      const more = `${b.words.slice(BUSY_LABEL[b.level].length)}${b.compared}`.slice(2);
      const old = stale ? ' (may be out of date)' : '';
      return html`<div class="fp-busy-small" role="group" aria-labelledby=${id}>
        <span class="visually-hidden" id=${id}>${name}: how busy</span>
        <p class="fp-busy-line">
          Whole library: ${busyIcon(b.level)} <strong>${BUSY_LABEL[b.level]}</strong>.${
            timed ? html` Updated ${age}.` : nothing
          }
        </p>
        ${
          b.note || more || b.source
            ? html`<details class="fp-busy-details">
                <summary>
                  Estimate
                  details${old}${
                    b.note
                      ? html`<span class="fp-busy-preview" aria-hidden="true">: ${b.note}</span>`
                      : nothing
                  }
                </summary>
                ${more ? html`<p>${more[0]!.toUpperCase()}${more.slice(1)}.</p>` : nothing}
                ${b.note ? html`<p>${b.note}</p>` : nothing}
                ${b.source ? html`<p>Estimate from ${b.source}.</p>` : nothing}
              </details>`
            : stale
              ? html`<p>This estimate may be out of date.</p>`
              : nothing
        }
      </div>`;
    }
    return html`<div class="fp-busy-box" role="group" aria-labelledby=${id}>
      <p class="fp-busy-head" id=${id}>${name}: how busy</p>
      <p>${badge(nothing)}${b.compared}</p>
      <p class="fp-busy-meta">
        For the whole library${timed ? html`, updated ${age}` : nothing}.${staleText}
      </p>
      ${b.note ? html`<p class="fp-busy-meta">${b.note}</p>` : nothing}
      ${b.source ? html`<p class="fp-busy-meta">Estimate from ${b.source}.</p>` : nothing}
    </div>`;
  }

  /** The details' free times: "Free times today: 2pm–3pm, 4pm–5pm.", grouped by day. */
  private renderFreeTimes(info: FloorplanAvailabilityInfo | undefined) {
    if (!info?.freeTimes) return nothing;
    // An empty list says none; a list with nothing readable says nothing (not "none").
    if (!info.freeTimes.length) return html`<p class="fp-free-times">No free times.</p>`;
    const windows = freeWindows(info.freeTimes);
    if (!windows.length) return nothing;
    const days = [...new Set(windows.map((w) => w.date))];
    return html`${days.map((d) => {
      const list = windows.filter((w) => w.date === d);
      return html`<div class="fp-free-times">
        <strong>Free times ${dayName(d)}</strong>
        <ul class="fp-free-list">
          ${list.map((w) => html`<li>${w.text}</li>`)}
        </ul>
      </div>`;
    })}`;
  }

  /** The booking link for a LibCal space (`book-href`), or `null`. */
  private bookLink(loc: FloorplanLocation): string | null {
    if (!this.allowsBooking(loc)) return null;
    const template = this.bookHref.trim();
    if (!template || loc.libcal?.type !== 'space' || !template.includes('{id}')) return null;
    const href = template.split('{id}').join(encodeURIComponent(String(loc.libcal.id)));
    return safeHref(href, this.ownerDocument.baseURI) ? href : null;
  }

  private renderDetailsCard() {
    const found = this.selected ? this.findLocationById(this.selected) : null;
    if (!found) {
      return html`
        <div class="fp-card">
          <p class="fp-muted" style="margin:0">${CHOOSE_A_PLACE}</p>
        </div>
      `;
    }

    const { location: loc, floor } = found;
    const matchedRange = this.matchState.cn.find((m) => m.location.id === loc.id)?.range;
    const book = this.bookLink(loc);
    const same = (a: string, b: string) => {
      try {
        return (
          new URL(a, this.ownerDocument.baseURI).href ===
          new URL(b, this.ownerDocument.baseURI).href
        );
      } catch {
        return a === b;
      }
    };
    // One link to one place: the booking link replaces a link to the same address, and the
    // App's booking button replaces a reservable place's own booking page.
    const bookButton = !book && this.bookAction && isBookable(loc) && this.allowsBooking(loc);
    const href =
      loc.href &&
      safeHref(loc.href, this.ownerDocument.baseURI) &&
      !(book && same(book, loc.href)) &&
      !((bookButton || !this.allowsBooking(loc)) && loc.reservable)
        ? loc.href
        : null;
    const access =
      loc.kind === 'stairs' || loc.accessible === false
        ? 'No step-free access'
        : loc.accessible === true
          ? 'Step-free access'
          : '';
    const info = this.availabilityInfoOf(loc);
    const avail = info?.status;
    const routable = this.routable;
    const busy = this.spaceBusy(loc);

    return html`
      <div class="fp-card">
        <div class="fp-meta-row">
          <span class="fp-badge">${KIND_NAME[loc.kind]}</span>
          ${loc.roomNumber ? html`<span class="fp-badge">Room ${loc.roomNumber}</span>` : nothing}
          ${
            avail
              ? this.renderAvailability(avail, info?.label)
              : loc.status
                ? html`<span class="fp-badge status-${loc.status}"
                    >${STATUS_LABEL[loc.status]}</span
                  >`
                : nothing
          }
          ${loc.reservable ? html`<span class="fp-badge">Reservable</span>` : nothing}
        </div>

        <div
          class="fp-card-title"
          role="heading"
          aria-level=${Math.min(this.level + 1, 6)}
          tabindex="-1"
        >
          ${loc.name}
        </div>
        <div class="fp-muted">
          ${this.effectiveData?.building ? `${this.effectiveData.building} • ` : ''}${floor.label}${loc.zone ? ` • ${loc.zone}` : ''}${
            loc.libcal?.category ? ` • ${loc.libcal.category}` : ''
          }${loc.capacity ? ` • Seats ${loc.capacity}` : ''}${
            routable && access ? ` • ${access}` : ''
          }
        </div>
        ${avail && this.windowLabel ? html`<p class="fp-muted">Availability: ${this.windowLabel}</p>` : nothing}
        ${busy ? html`<p class="fp-busy-line">${this.renderBusy(busy, 'part', HOW_BUSY)}</p>` : nothing}
        ${loc.description ? html`<p style="margin:0">${loc.description}</p>` : nothing}
        ${this.renderFreeTimes(info)}
        ${
          loc.callNumbers?.length
            ? html`
                <div>
                  <strong style="font-size:0.875rem">Call number ranges</strong>
                  <ul class="fp-ranges">
                    ${loc.callNumbers.map((r) => {
                      const isMatch = matchedRange === r;
                      const span = r.to ? `${r.from}–${r.to}` : r.from;
                      return html`
                        <li class=${isMatch ? 'is-matched' : ''}>
                          ${isMatch ? html`<span class="fp-badge">Your call number</span> ` : nothing}
                          <strong>${span}</strong>${r.label ? ` — ${r.label}` : ''}${
                            r.shelf ? html`<div class="fp-muted">${r.shelf}</div>` : nothing
                          }
                        </li>
                      `;
                    })}
                  </ul>
                </div>
              `
            : nothing
        }

        <div class="fp-actions">
          ${
            book
              ? html`<a
                  class="fp-action-link"
                  href=${book}
                  @click=${(e: MouseEvent) => {
                    if (this.onBook(loc, floor, 'link'))
                      this.onActionLinkClick(e, loc, floor, book);
                    else e.preventDefault();
                  }}
                  >Book this space</a
                >`
              : bookButton
                ? html`<button
                    type="button"
                    class="fp-action-link"
                    @click=${() => this.onBookButton(loc, floor)}
                  >
                    Book this space
                  </button>`
                : nothing
          }
          ${
            href
              ? html`<a
                  class="fp-action-link"
                  href=${href}
                  @click=${(e: MouseEvent) => this.onActionLinkClick(e, loc, floor, href)}
                >
                  ${loc.actionLabel || (loc.reservable ? 'Reserve space' : 'More information')}
                </a>`
              : nothing
          }
          ${
            routable
              ? html`
                  <button
                    type="button"
                    class="fp-btn"
                    @click=${() => {
                      this.pendingFocus = 'from';
                      this.toId = loc.id;
                      this.activeTab = 'directions';
                      if (this.fromId) this.recomputeDirections(true);
                    }}
                  >
                    Directions to here
                  </button>
                  <button
                    type="button"
                    class="fp-btn"
                    @click=${() => {
                      this.pendingFocus = 'to';
                      this.fromId = loc.id;
                      this.activeTab = 'directions';
                      if (this.toId) this.recomputeDirections(true);
                    }}
                  >
                    Start here
                  </button>
                `
              : nothing
          }
          ${
            this.lightDom
              ? html`<span class="fp-app-actions"></span>`
              : html`<slot name="actions"></slot>`
          }
        </div>
        ${this.renderBookRefused(loc)}
      </div>
    `;
  }

  private renderDirectory() {
    const filtered = this.matchState.filtered;
    // Quieter first: a stable sort of the list only (the map is unchanged, so not redrawn).
    const items =
      this.quieterFirst && this.hasSpaceBusy
        ? filtered
            .map((r) => ({ r, k: this.quietRank(r.location) }))
            .sort((a, b) => a.k - b.k)
            .map((x) => x.r)
        : filtered;
    const listId = `${this.uid}-dir`;
    if (!items.length) {
      return html`
        <div class="fp-card" id=${listId}>
          <p class="fp-muted" style="margin:0">${NO_MATCHES}</p>
        </div>
      `;
    }

    return html`
      <div class="fp-directory-wrap" id=${listId}>
        <ul class="fp-directory" part="directory" aria-label="Floorplan directory">
          ${items.map(({ floor, location: loc, matchedRange }) => {
            const active = loc.id === this.selected;
            const info = this.availabilityInfoOf(loc);
            const busy = this.spaceBusy(loc);
            const state = info
              ? this.renderAvailability(info.status, info.label)
              : loc.status
                ? html`<span class="fp-badge status-${loc.status}"
                    >${STATUS_LABEL[loc.status]}</span
                  >`
                : nothing;
            return html`
              <li>
                <button
                  type="button"
                  class="fp-dir-btn ${active ? 'is-active' : ''}"
                  data-loc=${loc.id}
                  aria-pressed=${active ? 'true' : 'false'}
                  @click=${() => this.onLocationSelect(loc.id, 'directory')}
                  @pointerenter=${() => this.setHover(loc.id)}
                  @pointerleave=${() => this.setHover('')}
                >
                  <span class="fp-dir-top">
                    <span class="fp-dir-name">
                      ${loc.name}${loc.roomNumber ? ` (${loc.roomNumber})` : ''}
                    </span>
                    ${
                      busy
                        ? html`<span class="fp-dir-badges"
                            >${state}${
                              state === nothing
                                ? nothing
                                : html`<span class="visually-hidden">. </span>`
                            }${this.renderBusy(busy, 'tag')}</span
                          >`
                        : state
                    }
                  </span>
                  <span class="fp-muted">
                    ${floor.label} •
                    ${KIND_NAME[loc.kind]}${
                      matchedRange
                        ? ` • Matches ${matchedRange.to ? `${matchedRange.from}–${matchedRange.to}` : matchedRange.from}`
                        : loc.callNumbers?.length
                          ? ` • ${loc.callNumbers.map((r) => (r.to ? `${r.from}–${r.to}` : r.from)).join(', ')}`
                          : ''
                    }
                  </span>
                </button>
              </li>
            `;
          })}
        </ul>
      </div>
    `;
  }

  /**
   * LibCal's maps have no corridors, so no route is drawn (it would be a guess): the place, its
   * floor and that floor's desks, entrances, lifts and other wayfinding places, in words.
   */
  private renderGettingThere(data: FloorplanData) {
    const found = this.selected ? this.findLocationById(this.selected) : null;
    const floor = found?.floor ?? this.activeFloor!;
    const order = [...data.floors].sort((a, b) => (a.level ?? 0) - (b.level ?? 0));
    const n = order.indexOf(floor) + 1;
    const helpful = floor.locations.filter(
      (l) => l.kind === 'service' || KIND_TO_GROUP[l.kind] === 'amenity',
    );
    const building = data.building ? ` of ${data.building}` : '';
    return html`
      <div class="fp-card">
        <p style="margin:0">
          ${
            found
              ? html`<strong>${found.location.name}</strong> is ${onFloor(floor)}`
              : `Showing ${floor.label}`
          }${building}:
          ${n} of ${order.length} floors, counting from the lowest.
        </p>
        ${
          helpful.length
            ? html`<div>
                <strong style="font-size:0.875rem">On this floor</strong>
                <ul class="fp-ranges">
                  ${helpful.map(
                    (l) =>
                      html`<li>${l.name} <span class="fp-muted">(${KIND_NAME[l.kind]})</span></li>`,
                  )}
                </ul>
              </div>`
            : nothing
        }
        <p class="fp-muted" style="margin:0">${NO_ROUTES}</p>
      </div>
    `;
  }

  private renderDirectionsPanel(data: FloorplanData) {
    if (!this.routable) return this.renderGettingThere(data);
    const fromSelectId = `${this.uid}-from`;
    const toSelectId = `${this.uid}-to`;
    const tourSelectId = `${this.uid}-tour`;
    const route = this.activeRoute;
    const index = this.activeStepIndex;
    const step = route?.steps[index];
    const options = (current: string) =>
      data.floors.map(
        (f) => html`
          <optgroup label=${f.label}>
            ${f.locations.map(
              (l) => html`<option value=${l.id} ?selected=${l.id === current}>${l.name}</option>`,
            )}
          </optgroup>
        `,
      );

    return html`
      <div class="fp-card">
        <div class="fp-form-row">
          <label class="fp-search-label" for=${fromSelectId}>Start location</label>
          <select
            id=${fromSelectId}
            class="fp-select"
            .value=${this.fromId}
            @change=${(e: Event) =>
              this.onEndpointChange('from', (e.target as HTMLSelectElement).value)}
          >
            ${options(this.fromId)}
          </select>
        </div>

        <div class="fp-form-row">
          <label class="fp-search-label" for=${toSelectId}>Destination</label>
          <select
            id=${toSelectId}
            class="fp-select"
            .value=${this.toId}
            @change=${(e: Event) =>
              this.onEndpointChange('to', (e.target as HTMLSelectElement).value)}
          >
            <option value="">Choose a destination…</option>
            ${options(this.toId)}
          </select>
        </div>

        <label class="fp-check-label">
          <input
            type="checkbox"
            .checked=${this.accessibleRoute}
            @change=${(e: Event) => {
              this.accessibleRoute = (e.target as HTMLInputElement).checked;
            }}
          />
          <span>Accessible route (step-free)</span>
        </label>

        <div class="fp-actions">
          <button
            type="button"
            class="fp-btn"
            ?disabled=${!this.fromId || !this.toId}
            @click=${this.onGetDirections}
          >
            Show directions
          </button>
          ${route ? html`<button type="button" class="fp-btn" @click=${this.clearRoute}>Clear</button>` : nothing}
        </div>

        ${
          data.routes?.length
            ? html`
                <div class="fp-form-row">
                  <label class="fp-search-label" for=${tourSelectId}>Self-guided tours</label>
                  <select
                    id=${tourSelectId}
                    class="fp-select"
                    .value=${this.presetId}
                    @change=${(e: Event) => {
                      const val = (e.target as HTMLSelectElement).value;
                      if (val) this.startTour(val, true);
                      else this.clearRoute();
                    }}
                  >
                    <option value="">Select a tour…</option>
                    ${data.routes.map(
                      (r) =>
                        html`<option value=${r.id} ?selected=${r.id === this.presetId}>
                          ${r.label}
                        </option>`,
                    )}
                  </select>
                </div>
              `
            : nothing
        }
        ${this.routeError ? html`<div class="fp-error" role="alert">${this.routeError}</div>` : nothing}
        ${
          route
            ? html`
                <div>
                  <div
                    class="fp-route-title"
                    role="heading"
                    aria-level=${Math.min(this.level + 1, 6)}
                  >
                    ${route.title}${route.accessible ? ' (step-free)' : ''}${
                      route.incomplete ? ', with unmapped legs' : ''
                    }
                  </div>
                  ${
                    route.usedFallback
                      ? html`<p class="fp-muted">
                          The dashed line is approximate: this floor has no mapped corridors.
                        </p>`
                      : nothing
                  }
                  ${
                    step
                      ? html` <p>
                            <strong
                              >Step ${index + 1} of ${route.steps.length} ·
                              ${step.floorLabel}</strong
                            ><br />${step.instruction}
                          </p>
                          <div class="fp-progress">
                            ${([-1, 0, 1] as const).map((delta) => {
                              const next = route.steps[index + delta];
                              return html`<button
                                type="button"
                                class="fp-btn"
                                aria-disabled=${String(!next)}
                                @click=${() => {
                                  if (!next) return;
                                  this.onStepClick(next, index + delta);
                                  if (!delta)
                                    void this.updateComplete.then(() =>
                                      this.renderRoot
                                        .querySelector<HTMLElement>('.fp-viewport')
                                        ?.focus(),
                                    );
                                }}
                              >
                                ${delta < 0 ? 'Previous step' : delta ? 'Next step' : 'Show on map'}
                              </button>`;
                            })}
                          </div>`
                      : nothing
                  }
                  <details class="fp-all-steps" open>
                    <summary>All steps</summary>
                    <ol class="fp-steps">
                      ${route.steps.map(
                        (step, idx) => html`
                          <li>
                            <button
                              type="button"
                              class="fp-step-btn ${idx === this.activeStepIndex ? 'is-active' : ''} ${
                                step.kind === 'note' ? 'is-note' : ''
                              }"
                              aria-current=${idx === this.activeStepIndex ? 'step' : nothing}
                              @click=${() => this.onStepClick(step, idx)}
                            >
                              ${step.instruction}
                              ${
                                step.kind === 'transition' && step.toFloorId
                                  ? html`<span class="fp-muted">
                                      Switch to
                                      ${
                                        data.floors.find((f) => f.id === step.toFloorId)?.label ??
                                        step.toFloorId
                                      }
                                    </span>`
                                  : nothing
                              }
                            </button>
                          </li>
                        `,
                      )}
                    </ol>
                  </details>
                </div>
              `
            : nothing
        }
      </div>
    `;
  }

  /**
   * The floor's map. With `controls` (not in the answer view) and more than one floor (or one
   * floor of several libraries), its top becomes a bar of its own, above the map and never over
   * it: "All floors" and the floor list (or the library list).
   */
  private renderFloorView(
    activeFloor: FloorplanFloor,
    titleText: string,
    describedBy = '',
    controls = false,
  ) {
    const northAngle = activeFloor.northAngle === undefined ? 0 : activeFloor.northAngle;
    const { version } = this.matchState;
    const imageKey = this.remoteImagesAllowed;
    const floors = this.effectiveData?.floors ?? [];
    const bar = controls && this.hasMapBar;
    const step = this.activeRoute?.steps[this.activeStepIndex];
    return html`
      <div class="fp-stage-top ${bar ? 'is-bar' : ''}">
        ${
          bar && floors.length > 1
            ? html`<button type="button" class="fp-btn fp-all-floors" @click=${this.onAllFloors}>
                  <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
                    <path
                      d="M9 2l7 3.5-7 3.5-7-3.5zM2 9l7 3.5 7-3.5M2 12.5l7 3.5 7-3.5"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="1.6"
                      stroke-linejoin="round"
                    />
                  </svg>
                  All floors
                </button>
                ${this.renderMenu(
                  'floor',
                  'Floor',
                  activeFloor.label,
                  floors.map((f, i) => ({
                    name: f.label,
                    current: f.id === activeFloor.id,
                    pick: () => this.onFloorPick(f, i),
                  })),
                )}`
            : bar
              ? html`${this.renderLibraryMenu()}<span class="fp-pill">${activeFloor.label}</span>`
              : html`<span class="fp-pill">${activeFloor.label}</span>`
        }
        ${activeFloor.note ? html`<span class="fp-pill">${activeFloor.note}</span>` : nothing}
        ${this.answer ? nothing : this.renderBusy(this.floorBusy(activeFloor.id), 'pill')}
        ${
          northAngle !== null
            ? html`
                <span
                  class="fp-pill"
                  role="img"
                  aria-label=${`North is ${northAngle} degrees clockwise from up`}
                >
                  <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
                    <g transform=${`rotate(${northAngle} 8 8)`}>
                      <path d="M8 2L11 11L8 9L5 11Z" fill="currentColor" />
                    </g>
                  </svg>
                  <span aria-hidden="true">N</span>
                </span>
              `
            : nothing
        }
      </div>

      <div
        class="fp-viewport"
        tabindex="0"
        role="region"
        aria-label=${`${titleText}, ${activeFloor.label} map. Plus and minus zoom; arrow keys pan when zoomed.`}
        aria-describedby=${describedBy || nothing}
        @focusin=${this.scheduleLabels}
        @focusout=${this.scheduleLabels}
        @keydown=${this.onViewportKeyDown}
        @wheel=${this.onViewportWheel}
        @pointerdown=${this.onPointerDown}
        @pointermove=${this.onPointerMove}
        @pointerup=${this.onPointerUp}
        @pointercancel=${this.onPointerUp}
        @dblclick=${(e: MouseEvent) => {
          if ((e.target as Element).closest('.fp-pin')) return;
          this.setZoom(this.zoom >= MAX_ZOOM ? 1 : this.zoom * 1.6, true);
        }}
      >
        ${guard(
          [
            activeFloor,
            version,
            this.selected,
            this.activeRoute,
            imageKey,
            this.availabilityVersion,
            this.busynessVersion,
            this.drawingsVersion,
          ],
          () => html`${this.renderSvg(activeFloor)}${this.renderPins(activeFloor)}`,
        )}
        ${
          step?.floorId === activeFloor.id && (step.kind === 'walk' || step.kind === 'turn')
            ? html`<span aria-hidden="true" class="fp-route-position"></span>`
            : nothing
        }
      </div>

      <div class="fp-zoom" role="group" aria-label="Map zoom controls">
        <button
          type="button"
          data-zoom="in"
          aria-label="Zoom in"
          @click=${() => this.setZoom(this.zoom * 1.4, true)}
        >
          +
        </button>
        <button
          type="button"
          data-zoom="out"
          aria-label="Zoom out"
          @click=${() => this.setZoom(this.zoom / 1.4, true)}
        >
          −
        </button>
        <button
          type="button"
          data-zoom="reset"
          aria-label="Reset zoom"
          @click=${() => {
            this.resetViewState();
            this.trackZoom();
          }}
        >
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <path
              d="M3 7V3h4M11 3h4v4M15 11v4h-4M7 15H3v-4"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </button>
      </div>
    `;
  }

  /** The library picker: one pressed button per library, 44px, in a named group. */
  private renderPicker() {
    const entries = this.pickerEntries;
    if (this.pickerError && !entries.length) {
      return html`<p class="fp-muted fp-libraries">${this.pickerError}</p>`;
    }
    if (entries.length < 2) return nothing;
    const current = this.data ? '' : this.library.trim();
    return html`
      <div class="fp-libraries" role="group" aria-label="Libraries">
        ${entries.map(
          (l, i) =>
            html`<button
              type="button"
              class="fp-floor-btn fp-library-btn"
              aria-pressed=${l.slug === current ? 'true' : 'false'}
              @click=${() => this.onLibraryClick(l.slug, l.name, i)}
            >
              ${l.name}
            </button>`,
        )}
      </div>
    `;
  }

  /** The availability key, when availability is given: each glyph with its words. */
  private renderLegend() {
    if (!this.hasAvailability) return nothing;
    const when = this.windowLabel;
    return html`${when ? html`<p class="fp-legend-caption">${when}:</p>` : nothing}
      <ul class="fp-legend" aria-label=${when ? `Availability key, ${when}` : 'Availability key'}>
        ${AVAILABILITY_STATES.map((st) => html`<li>${this.renderAvailability(st)}</li>`)}
      </ul>`;
  }

  /** The answer view's sentence: where the place (or the call number) is, and its state. */
  private answerSentence(data: FloorplanData): {
    text: string;
    tone: '' | 'is-empty';
    map: boolean;
  } {
    const cn = this.callNumber.trim();
    const located = cn && this.query === this.callNumber ? this.matchState.located : null;
    const found = this.selected ? this.findLocationById(this.selected) : null;
    if (located && located.status !== 'found') {
      // Not on these plans, or on a shelf the map does not mark: the sentence alone (#98), no
      // map that answers nothing.
      return { text: this.callMessage(located), tone: 'is-empty', map: false };
    }
    if (located?.status === 'found' && found?.location === located.match?.location) {
      return { text: this.callMessage(located), tone: '', map: true };
    }
    if (!found) return { text: 'Choose a place on the map for its details.', tone: '', map: true };
    // Its availability is the badge beside the sentence, said once.
    return {
      text: answerSentence(data, { locationId: found.location.id }),
      tone: '',
      map: true,
    };
  }

  /**
   * The answer view's busyness line: the library's; with the place's reading, one paragraph,
   * "This room: Busy, updated 2 minutes ago. Whole library: A little busy, updated 6 minutes ago."
   */
  private renderAnswerBusy(loc: FloorplanLocation | undefined) {
    const busy = loc && this.spaceBusy(loc);
    if (!busy) return this.renderBusy(this.busyness?.library, 'line');
    const noun = loc.kind === 'room' || loc.kind === 'space' ? loc.kind : 'place';
    const lib = this.busyness?.library;
    // Read at the same time (to the minute, as said): one age for both, at the end. (The minute
    // tick follows the place's: the library's may turn up to a minute late.)
    const at = readBusy(busy)!.at;
    const age = (t = NaN) => (t - this.now < 300000 ? ageText(this.now - t) : '');
    const one = age(at) === age(readBusy(lib)?.at) ? age(at) : '';
    return html`<p class="fp-busy-line">
      ${this.renderBusy(busy, 'part', `This ${noun}: `, one)}
      ${this.renderBusy(lib, 'part', 'Whole library: ', one)}${
        one ? html` Updated <time datetime=${new Date(at).toISOString()}>${one}</time>.` : nothing
      }
    </p>`;
  }

  /** The answer view's free times: one line, the first four ("and 3 more"). */
  private renderAnswerFreeTimes(info: FloorplanAvailabilityInfo | undefined) {
    if (!info?.freeTimes) return nothing;
    if (!info.freeTimes.length) return html`<span class="fp-answer-free">No free times.</span>`;
    const windows = freeWindows(info.freeTimes);
    if (!windows.length) return nothing;
    const days = new Set(windows.map((w) => w.date));
    const several = days.size > 1;
    const shown = windows
      .slice(0, 4)
      .map((w) => (several ? `${w.text} ${dayName(w.date)}` : w.text));
    const more = windows.length - shown.length;
    const head = several ? 'Free times' : `Free times ${dayName(windows[0]!.date)}`;
    return html`<span class="fp-answer-free"
      >${head}: ${shown.join(', ')}${more ? ` and ${more} more` : ''}.</span
    >`;
  }

  /**
   * The answer view (`answer`): the title, the sentence, the place's floor centred on it, and
   * the actions; nothing else is drawn, so nothing else takes a tab stop or height.
   */
  private renderAnswer(data: FloorplanData) {
    const titleText = this.titleText;
    const sentenceId = `${this.uid}-answer`;
    const directionsId = `${this.uid}-answer-directions`;
    const { text, tone, map } = this.answerSentence(data);
    const found = this.selected ? this.findLocationById(this.selected) : null;
    const loc = found?.location;
    const info = loc ? this.availabilityInfoOf(loc) : undefined;
    if (this.isSmallAnswer) {
      return html`
        <div
          class="fp-shell is-answer is-small"
          aria-busy=${this.libraryLoading ? 'true' : 'false'}
        >
          <div class="visually-hidden" role="heading" aria-level=${this.level}>${titleText}</div>
          <div class="fp-callout fp-answer ${tone}">
            <p class="fp-answer-text" id=${sentenceId}>${text}</p>
            ${
              info
                ? html`<span class="fp-answer-meta"
                    >${this.renderAvailability(info.status, info.label)}</span
                  >`
                : nothing
            }
            ${this.renderAnswerBusy(loc)}
          </div>
          ${
            map
              ? html`<div class="fp-stage" part="stage">
                  <div class="fp-strip" inert>
                    ${this.renderFloorView(this.activeFloor!, titleText, sentenceId)}
                  </div>
                  <button type="button" class="fp-btn fp-strip-btn" @click=${this.onShowMap}>
                    Show the map
                  </button>
                </div>`
              : html`<div class="fp-actions fp-answer-actions">
                  <button type="button" class="fp-btn" @click=${this.onShowWholeFloor}>
                    Show the floor plans
                  </button>
                </div>`
          }
          ${this.lightDom ? nothing : html`<slot hidden></slot>`}
        </div>
      `;
    }
    const book = loc ? this.bookLink(loc) : null;
    const bookButton = Boolean(
      loc && !book && this.bookAction && isBookable(loc) && this.allowsBooking(loc),
    );
    return html`
      <div class="fp-shell is-answer" aria-busy=${this.libraryLoading ? 'true' : 'false'}>
        <div class="fp-header" part="header">
          <div class="fp-title-group">
            <div class="fp-heading" role="heading" aria-level=${this.level}>${titleText}</div>
          </div>
        </div>
        <div class="fp-callout fp-answer ${tone}">
          <p class="fp-answer-text" id=${sentenceId}>${text}</p>
          ${
            info
              ? html`<span class="fp-answer-meta"
                  >${this.renderAvailability(info.status, info.label)}${
                    !info.label && this.windowLabel
                      ? html`<span class="fp-answer-free">${this.windowLabel}</span>`
                      : nothing
                  }${this.renderAnswerFreeTimes(info)}</span
                >`
              : nothing
          }
          ${this.renderAnswerBusy(loc)}
        </div>
        ${
          map
            ? html`<div class="fp-stage" part="stage">
                ${this.renderFloorView(this.activeFloor!, titleText, sentenceId)}
              </div>`
            : nothing
        }
        <div class="fp-actions fp-answer-actions">
          ${
            book && loc && found
              ? html`<a
                  class="fp-action-link"
                  href=${book}
                  @click=${(e: MouseEvent) => {
                    if (this.onBook(loc, found.floor, 'link'))
                      this.onActionLinkClick(e, loc, found.floor, book);
                    else e.preventDefault();
                  }}
                  >Book this space</a
                >`
              : bookButton && loc && found
                ? html`<button
                    type="button"
                    class="fp-action-link"
                    @click=${() => this.onBookButton(loc, found.floor)}
                  >
                    Book this space
                  </button>`
                : nothing
          }
          ${
            loc
              ? this.lightDom
                ? html`<span class="fp-app-actions"></span>`
                : html`<slot name="actions"></slot>`
              : nothing
          }
          ${
            found
              ? html`<button
                  type="button"
                  class="fp-btn"
                  aria-expanded=${this.answerDirections ? 'true' : 'false'}
                  aria-controls=${directionsId}
                  @click=${this.onAnswerDirections}
                >
                  Directions
                </button>`
              : nothing
          }
          <button type="button" class="fp-btn" @click=${this.onShowWholeFloor}>
            ${map ? 'Show the whole floor' : 'Show the floor plans'}
          </button>
        </div>
        ${loc ? this.renderBookRefused(loc) : nothing}
        <div class="fp-answer-directions" id=${directionsId} ?hidden=${!this.answerDirections}>
          ${this.answerDirections ? this.renderDirectionsPanel(data) : nothing}
        </div>
        ${this.lightDom ? nothing : html`<slot hidden></slot>`}
      </div>
    `;
  }

  /** The answer view's Directions: shown in place (a disclosure), the place as destination. */
  private onAnswerDirections(): void {
    if (this.isInert) return;
    this.answerDirections = !this.answerDirections;
    if (!this.answerDirections) return;
    trackEvent(this, [TAG, 'answer', 'directions', 1]);
    if (this.routable && this.selected) {
      // The place as destination; the route waits for "Show directions" (the map stays put).
      this.toId = this.selected;
    }
  }

  /** The small answer, until "Show the map" opens the full one. */
  private get isSmallAnswer(): boolean {
    return this.answer && this.answerSize === 'small' && !this.smallOpened;
  }

  /**
   * The small answer's "Show the map": fires `uvalib-floorplan-expand` (`show-map`, cancelable:
   * an App may make room first, then set `answer-size="normal"`); unless canceled, the full
   * answer view opens, focus on its map.
   */
  private onShowMap(): void {
    if (this.isInert) return;
    trackEvent(this, [TAG, 'answer', 'show-map', 1]);
    const go = this.dispatchEvent(
      new CustomEvent('uvalib-floorplan-expand', {
        detail: { reason: 'show-map' },
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    );
    if (!go) return;
    this.smallOpened = true;
    this.refocusMap = true;
  }

  /**
   * "Show the whole floor": fires `uvalib-floorplan-expand` (cancelable, so an App can ask its
   * host for more room first and then turn `answer` off itself); unless canceled, the answer
   * view ends here.
   */
  private onShowWholeFloor(): void {
    if (this.isInert) return;
    trackEvent(this, [TAG, 'answer', 'whole-floor', 1]);
    const go = this.dispatchEvent(
      new CustomEvent('uvalib-floorplan-expand', {
        detail: { reason: 'whole-floor' },
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    );
    if (go) this.answer = false;
  }

  protected override render() {
    const data = this.effectiveData;
    const error = this.loadError || this.dataError || (this.data ? '' : this.libraryError);
    // The picker and the live region stay put whatever the plan below shows, so focus and
    // announcements survive a library loading or failing.
    // With hide-floor-buttons the map's own controls choose, unless the plan cannot show.
    // A library still loading shows its plan's room (renderLoadingPlan()), map bar and all.
    const planShows = !error && (Boolean(data?.floors.length) || Boolean(this.libraryLoading));
    this.busyAt = NaN;
    return html`${
        this.answer || (this.hideFloorButtons && planShows) ? nothing : this.renderPicker()
      }${this.renderBody(data, error)}
      <div class="visually-hidden" role="status" aria-live="polite">${this.announcement}</div>`;
  }

  /**
   * The full view while its library loads: the status text over an empty, `inert` and
   * `aria-hidden` copy of the plan's own boxes (header and floor buttons, search and chips, the
   * map or the 3D stack, the key, the directory), with the same classes, so the same rules and
   * container queries size them and nothing below moves when the plan arrives. The counts and
   * the words that wrap (floors, labels, kinds of places) come from the library's shape
   * (shapes.ts, written with the synced data); the words are drawn from attributes, so they are
   * in no one's text. `--uvalib-floorplan-min-height` holds a page's own height meanwhile.
   */
  private renderLoadingPlan() {
    const shape = LIBRARY_SHAPES[this.library.trim()];
    const floors: FloorShape[] = shape?.[1] ?? [];
    const n = floors.length;
    // The view the plan will open in (useLibrary(), syncDefaults()).
    const view =
      !this.viewGiven && !this.callNumber && !this.selected && n > 1 ? 'overview' : this.view;
    const overview = view === 'overview' && n > 1;
    const current = floors.find((f) => f[0] === this.floor)?.[0] ?? floors[0]?.[0];
    const words = (t: string) => html`<span class="fp-sk-words" data-words=${t}></span>`;
    const kinds = floors.flatMap(shapeKinds);
    const present = new Set(kinds.map((k) => KIND_TO_GROUP[k]));
    const groups = FILTER_LABELS.filter((g) => g.id === 'all' || present.has(g.id));
    const avail = this.availability;
    const hasAvail = Boolean(avail && typeof avail === 'object' && Object.keys(avail).length);
    const spaces = this.busyness?.spaces;
    const hasSpaceBusy = Boolean(
      spaces &&
      typeof spaces === 'object' &&
      Object.values(spaces).some((v) => QUIET.includes(readBusy(v)?.level as never)),
    );
    const library = this.busyness?.library;
    const smallBusyness = this.busynessSize === 'small' ? this.renderBusy(library, 'small') : null;
    const tucked = Boolean(smallBusyness) && this.companionTucked;
    const places = floors.reduce((sum, f) => sum + f[4], 0);
    // The panel the plan opens with (syncDefaults()): a place's details when one is chosen,
    // else, without the directory, the floor in words (LibCal's maps have no routes); with a
    // call number, the directory is filtered (often to nothing).
    const details = Boolean(this.selected) || (!this.hideDirectory && this.activeTab === 'details');
    const directions = !details && (this.hideDirectory || this.activeTab === 'directions');
    const cn = this.query.trim() && isCallNumberQuery(this.query);
    const caret = (d: string, size = 12) =>
      html`<svg width=${size} height=${size} viewBox="0 0 ${size} ${size}" aria-hidden="true">
        <path d=${d} fill="none" stroke="currentColor" stroke-width="2" />
      </svg>`;
    const shown = floors.find((f) => f[0] === current);
    const wayfinding = shown?.[6] ?? [];
    const byLevel = [...floors].sort((a, b) => (a[3] ?? 0) - (b[3] ?? 0));
    // The map's library list: drawn once the index is in, named before then too.
    const listed = typeof this.libraries === 'string' ? this.libraries.trim() : '';
    const manyLibraries =
      this.mapLibraries.length > 1 || listed === 'all' || listed.split(/[\s,]+/).length > 1;
    const libraryName =
      this.mapLibraries.find((l) => l.slug === this.library.trim())?.name ?? shape?.[0] ?? '';
    const bar = this.hideFloorButtons && (n > 1 || (n === 1 && manyLibraries));

    const stage = overview
      ? html`<div class="fp-stage-3d">
          <div class="fp-overview-bar">
            ${manyLibraries ? this.renderSkeletonMenu(libraryName) : nothing}
            <p class="fp-overview-hint fp-pill">${words('Choose a floor to open its map.')}</p>
          </div>
          <ul class="fp-stack-list">
            ${floors
              .map((f, index) => ({ f, order: f[3] ?? n - index }))
              .sort((a, b) => b.order - a.order)
              .map(({ f }) => {
                const names = shapeKinds(f).map((k) => KIND_NAME[k]);
                const lines = f[7] ?? [...new Set(names)].slice(0, 3);
                const busy = this.renderBusy(this.floorBusy(f[0]), 'badge');
                return html`<li class="fp-stack-row ${f[0] === current ? 'is-current' : ''}">
                  <span class="fp-slab-perspective"><span class="fp-slab-3d"></span></span>
                  <span class="fp-slab-info">
                    <span class="fp-slab-head">
                      <button type="button" class="fp-slab-title" tabindex="-1">
                        ${words(f[1])}${caret('M4 2l4 4-4 4')}
                      </button>
                      ${f[0] === current ? html`<span class="fp-badge">${words('Current floor')}</span>` : nothing}
                      ${busy ? html`<span class="fp-slab-badges">${busy}</span>` : nothing}
                    </span>
                    ${
                      lines.length
                        ? html`<span class="fp-slab-summary">
                            ${lines.map((l) => html`<span>${words(`• ${l}`)}</span>`)}
                          </span>`
                        : nothing
                    }
                  </span>
                </li>`;
              })}
          </ul>
          <div class="fp-orbit">
            ${ORBIT_BUTTONS.map(
              () => html`<button type="button" tabindex="-1">${caret('M4 9h10', 18)}</button>`,
            )}
          </div>
        </div>`
      : bar
        ? html`<div class="fp-stage-top is-bar">
              ${
                n > 1
                  ? html`<button type="button" class="fp-btn fp-all-floors" tabindex="-1">
                        ${caret('M9 2l7 3.5-7 3.5z', 18)}${words('All floors')}
                      </button>
                      ${this.renderSkeletonMenu(shown?.[1] ?? '')}`
                  : html`${this.renderSkeletonMenu(libraryName)}<span class="fp-pill"
                        >${words(shown?.[1] ?? '')}</span
                      >`
              }
              ${this.renderBusy(this.floorBusy(current ?? ''), 'pill')}
            </div>
            <div class="fp-sk-viewport"></div>`
        : nothing;

    const panel = html`<div class="fp-panel">
      <div class="fp-tabs">
        ${
          this.hideDirectory
            ? nothing
            : html`<button type="button" class="fp-tab-btn" tabindex="-1">
                ${words(`Spaces (${places})`)}
              </button>`
        }
        <button type="button" class="fp-tab-btn" tabindex="-1">${words('Details')}</button>
        <button type="button" class="fp-tab-btn" tabindex="-1">${words('Directions')}</button>
      </div>
      ${
        directions
          ? html`<div class="fp-sk-card">
              <p style="margin:0">
                ${words(
                  `Showing ${shown?.[1] ?? ''}${shape ? ` of ${shape[0]}` : ''}: ${byLevel.indexOf(shown!) + 1} of ${n} floors, counting from the lowest.`,
                )}
              </p>
              ${
                wayfinding.length
                  ? html`<div>
                      <strong style="font-size:0.875rem">${words('On this floor')}</strong>
                      <ul class="fp-ranges">
                        ${wayfinding.map((p) => {
                          const [place, kind] = p.split('|') as [string, FloorplanLocationKind];
                          return html`<li>
                            ${words(place)}
                            <span class="fp-muted">${words(`(${KIND_NAME[kind]})`)}</span>
                          </li>`;
                        })}
                      </ul>
                    </div>`
                  : nothing
              }
              <p class="fp-muted" style="margin:0">${words(NO_ROUTES)}</p>
            </div>`
          : details || cn
            ? html`<div class="fp-sk-card">
                <p class="fp-muted" style="margin:0">
                  ${words(details ? CHOOSE_A_PLACE : NO_MATCHES)}
                </p>
              </div>`
            : html`<div class="fp-sk-directory"></div>`
      }
    </div>`;

    return html`
      <div
        class="fp-shell is-loading ${tucked ? 'has-compact-busyness' : ''}"
        aria-busy=${this.libraryLoading ? 'true' : 'false'}
      >
        <p class="fp-muted fp-loading-note">Loading the floor plans…</p>
        <div class="fp-skeleton" aria-hidden="true" inert>
          <div class="fp-header">
            <div class="fp-title-group">
              <div class="fp-heading">
                ${words(normalize(this.label || shape?.[0]) || DEFAULT_LABEL)}
              </div>
              ${smallBusyness}
            </div>
            ${
              n > 1 && !this.hideFloorButtons
                ? html`<div class="fp-floors">
                    <button type="button" class="fp-view-btn" tabindex="-1">
                      ${words('3D Stack')}
                    </button>
                    ${floors.map(
                      (f) =>
                        html`<button type="button" class="fp-floor-btn" tabindex="-1">
                          ${words(f[2] || f[1])}
                        </button>`,
                    )}
                  </div>`
                : nothing
            }
            ${this.busynessSize === 'small' ? nothing : this.renderBusy(library, 'box')}
          </div>
          ${
            this.hideSearch
              ? nothing
              : html`<div class="fp-search-row">
                    <div class="fp-search-field">
                      <span class="fp-search-label">
                        ${words('Find room, space, resource, or call number')}
                      </span>
                      <div class="fp-search-input-wrap">
                        <input class="fp-search-input" type="search" tabindex="-1" readonly />
                      </div>
                    </div>
                  </div>
                  ${
                    groups.length > 2
                      ? html`<div class="fp-chips">
                          ${groups.map(
                            (g) =>
                              html`<button type="button" class="fp-chip" tabindex="-1">
                                ${words(g.label)}
                              </button>`,
                          )}
                        </div>`
                      : nothing
                  }
                  ${
                    hasAvail
                      ? html`<div class="fp-chips">
                          <button type="button" class="fp-chip" tabindex="-1">
                            ${availabilityIcon('available')}
                            ${words(this.windowLabel ? `${this.windowLabel} only` : 'Available now only')}
                          </button>
                        </div>`
                      : nothing
                  }
                  ${
                    hasSpaceBusy
                      ? html`<div class="fp-chips">
                          <button type="button" class="fp-chip" tabindex="-1">
                            ${busyIcon('not-busy')} ${words('Not busy only')}
                          </button>
                          <button type="button" class="fp-chip" tabindex="-1">
                            ${words('Quieter first')}
                          </button>
                        </div>`
                      : nothing
                  }
                  ${
                    cn
                      ? html`<div class="fp-callout">
                          <span
                            >${words(
                              // About the length of what it will say (callMessage()), unknown yet.
                              `Call number ${this.query.trim()} is on a floor of ${shape?.[0] ?? 'the library'}, in its stacks. The floor plan doesn't mark that shelf: ask at the desk.`,
                            )}</span
                          >
                        </div>`
                      : nothing
                  }`
          }
          <div class="fp-body">
            <div class="fp-stage-col">
              <div class="fp-stage ${overview ? 'is-overview' : bar ? 'has-bar' : ''}">
                ${stage}
              </div>
              ${
                hasAvail
                  ? html`${
                        this.windowLabel
                          ? html`<p class="fp-legend-caption">${words(`${this.windowLabel}:`)}</p>`
                          : nothing
                      }
                      <ul class="fp-legend">
                        ${AVAILABILITY_STATES.map((st) => html`<li>${this.renderAvailability(st)}</li>`)}
                      </ul>`
                  : nothing
              }
            </div>
            ${
              tucked
                ? html`<details class="fp-compact-panel">
                    <summary tabindex="-1">${words('Details and directions')}</summary>
                  </details>`
                : panel
            }
          </div>
        </div>
        ${this.lightDom ? nothing : html`<slot hidden></slot>`}
      </div>
    `;
  }

  /** A menu's toggle in the loading copy (renderMenu()'s box, for its height). */
  private renderSkeletonMenu(current: string) {
    return html`<div class="fp-menu">
      <button type="button" class="fp-menu-toggle" tabindex="-1">
        <span data-words=${current} class="fp-sk-words"></span>
        <svg class="fp-caret" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="2" />
        </svg>
      </button>
    </div>`;
  }

  private renderBody(data: FloorplanData | null, error: string) {
    if (error) {
      return html`<div class="fp-error" role="alert">Could not load floorplan: ${error}</div>`;
    }
    if (!data?.floors.length && this.libraryLoading && !this.answer) {
      return this.renderLoadingPlan();
    }
    if (!data?.floors.length) {
      return html`
        <div
          class="fp-card ${this.answer ? 'is-answer-loading' : ''} ${
            this.isSmallAnswer ? 'is-small' : ''
          }"
          aria-busy=${this.libraryLoading ? 'true' : 'false'}
        >
          <p class="fp-muted" style="margin:0">
            ${this.libraryLoading ? 'Loading the floor plans…' : 'No floorplan floors are available yet.'}
          </p>
          ${this.lightDom ? nothing : html`<slot hidden></slot>`}
        </div>
      `;
    }

    if (this.answer) return this.renderAnswer(data);
    const activeFloor = this.activeFloor!;
    const searchId = `${this.uid}-search`;
    const panelId = `${this.uid}-panel`;
    const groups = this.availableFilterGroups;
    const titleText = this.titleText;
    const overview = this.view === 'overview' && data.floors.length > 1;
    const count = this.matchState.filtered.length;
    const smallBusyness =
      this.busynessSize === 'small' ? this.renderBusy(this.busyness?.library, 'small') : null;
    const compactBusyness = Boolean(smallBusyness) && this.companionTucked;

    const panel = html`
      <div class="fp-panel" part="panel" id=${panelId} tabindex="-1">
        <div class="fp-tabs" role="group" aria-label="Floorplan views">
          ${
            this.hideDirectory
              ? nothing
              : html`
                  <button
                    type="button"
                    class="fp-tab-btn"
                    aria-pressed=${this.activeTab === 'spaces' ? 'true' : 'false'}
                    @click=${() => {
                      this.activeTab = 'spaces';
                    }}
                  >
                    Spaces (${count})
                  </button>
                `
          }
          <button
            type="button"
            class="fp-tab-btn"
            aria-pressed=${this.activeTab === 'details' ? 'true' : 'false'}
            @click=${() => {
              this.activeTab = 'details';
            }}
          >
            Details
          </button>
          <button
            type="button"
            class="fp-tab-btn"
            aria-pressed=${this.activeTab === 'directions' ? 'true' : 'false'}
            @click=${() => {
              this.activeTab = 'directions';
            }}
          >
            Directions
          </button>
        </div>

        ${
          this.activeTab === 'spaces' && !this.hideDirectory
            ? this.renderDirectory()
            : this.activeTab === 'details'
              ? this.renderDetailsCard()
              : this.renderDirectionsPanel(data)
        }
      </div>
    `;

    return html`
      <div
        class=${compactBusyness ? 'fp-shell has-compact-busyness' : 'fp-shell'}
        aria-busy=${this.libraryLoading ? 'true' : 'false'}
      >
        <button
          type="button"
          class="fp-skip"
          @click=${() => {
            if (!this.hideDirectory) this.activeTab = 'spaces';
            void this.updateComplete.then(() => {
              const panel = this.renderRoot.querySelector<HTMLElement>(`#${panelId}`);
              const disclosure = panel?.closest<HTMLDetailsElement>('.fp-compact-panel');
              if (disclosure) disclosure.open = true;
              panel?.focus();
            });
          }}
        >
          ${this.hideDirectory ? 'Skip floorplan map, go to details and directions' : 'Skip floorplan map, go to directory'}
        </button>

        <div class="fp-header" part="header">
          <div class="fp-title-group">
            <div class="fp-heading" role="heading" aria-level=${this.level}>${titleText}</div>
            ${data.subtitle ? html`<p class="fp-subtitle">${data.subtitle}</p>` : nothing}
            ${smallBusyness}
          </div>

          ${
            data.floors.length > 1 && !this.hideFloorButtons
              ? html`
                  <div class="fp-floors" role="group" aria-label="Floors">
                    <button
                      type="button"
                      class="fp-view-btn"
                      aria-pressed=${overview ? 'true' : 'false'}
                      @click=${this.onOverviewClick}
                    >
                      3D Stack
                    </button>
                    ${data.floors.map(
                      (f, i) => html`
                        <button
                          type="button"
                          class="fp-floor-btn"
                          aria-pressed=${!overview && f.id === activeFloor.id ? 'true' : 'false'}
                          @click=${() => this.onFloorClick(f, i, 'floors')}
                        >
                          ${f.shortLabel || f.label}
                        </button>
                      `,
                    )}
                  </div>
                `
              : nothing
          }
          ${this.busynessSize === 'small' ? nothing : this.renderBusy(this.busyness?.library, 'box')}
        </div>

        ${
          this.hideSearch
            ? nothing
            : html`
                <form class="fp-search-row" role="search" @submit=${this.onSearchSubmit}>
                  <div class="fp-search-field">
                    <label class="fp-search-label" for=${searchId}>
                      Find room, space, resource, or call number
                    </label>
                    <div class="fp-search-input-wrap">
                      <input
                        id=${searchId}
                        class="fp-search-input"
                        type="search"
                        enterkeyhint="search"
                        placeholder="e.g. Room 214, printer, or HQ 796"
                        .value=${this.query}
                        @input=${this.onQueryInput}
                      />
                      ${
                        this.query
                          ? html`<button type="button" class="fp-btn" @click=${this.onClearSearch}>
                              Clear
                            </button>`
                          : nothing
                      }
                    </div>
                  </div>
                </form>
                ${
                  groups.length > 2
                    ? html`
                        <div class="fp-chips" role="group" aria-label="Filter by category">
                          ${groups.map(
                            (g) => html`
                              <button
                                type="button"
                                class="fp-chip"
                                aria-pressed=${(this.kind || 'all') === g.id ? 'true' : 'false'}
                                @click=${() => this.onChipClick(g.id)}
                              >
                                ${g.label}
                              </button>
                            `,
                          )}
                        </div>
                      `
                    : nothing
                }
                ${
                  this.hasAvailability
                    ? html`<div class="fp-chips" role="group" aria-label="Availability">
                        <button
                          type="button"
                          class="fp-chip"
                          aria-pressed=${this.availableOnly ? 'true' : 'false'}
                          @click=${this.onAvailableOnlyClick}
                        >
                          ${availabilityIcon('available')}
                          ${this.windowLabel ? `${this.windowLabel} only` : 'Available now only'}
                        </button>
                      </div>`
                    : nothing
                }
                ${
                  this.hasSpaceBusy
                    ? html`<div class="fp-chips fp-busy-chips" role="group" aria-label="How busy">
                        <button
                          type="button"
                          class="fp-chip"
                          aria-pressed=${this.quietOnly ? 'true' : 'false'}
                          @click=${this.onQuietOnlyClick}
                        >
                          ${busyIcon('not-busy')} Not busy only
                        </button>
                        <button
                          type="button"
                          class="fp-chip"
                          aria-pressed=${this.quieterFirst ? 'true' : 'false'}
                          @click=${this.onQuieterFirstClick}
                        >
                          Quieter first
                        </button>
                      </div>`
                    : nothing
                }
                ${this.renderCallNumberBanner()}
              `
        }

        <div class="fp-body">
          <div class="fp-stage-col">
            <div
              class="fp-stage ${overview ? 'is-overview' : this.hasMapBar ? 'has-bar' : ''}"
              part="stage"
            >
              ${
                overview
                  ? this.renderOverview(data, titleText)
                  : this.renderFloorView(activeFloor, titleText, '', true)
              }
            </div>
            ${this.renderLegend()}
          </div>

          ${
            compactBusyness
              ? html`<details
                  class="fp-compact-panel"
                  .open=${this.companionOpen}
                  @toggle=${(e: Event) => {
                    this.companionOpen = (e.currentTarget as HTMLDetailsElement).open;
                  }}
                >
                  <summary>Details and directions</summary>
                  ${panel}
                </details>`
              : panel
          }
        </div>

        ${this.lightDom ? nothing : html`<slot hidden></slot>`}
      </div>
    `;
  }
}

interface Filtered {
  floor: FloorplanFloor;
  location: FloorplanLocation;
  matchedRange?: CallNumberRange;
}

interface MatchState {
  data: FloorplanData | null;
  query: string;
  kind: FilterGroup;
  floor: string;
  availableOnly: boolean;
  availability: number;
  /** `quiet-only` off (false), or on with this busyness version. */
  quiet: number | false;
  collection: string;
  cn: CallNumberMatch[];
  /** A call-number query's result, mapped or not. */
  located: CallNumberResult | null;
  filtered: Filtered[];
  ids: Set<string>;
  filtering: boolean;
  /** Bumped on every recomputation: the key that lets guard() skip unchanged floors. */
  version: number;
}
