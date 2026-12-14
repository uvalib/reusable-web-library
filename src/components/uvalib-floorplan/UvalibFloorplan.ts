import { css, html, nothing, svg, unsafeCSS, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import { trackEvent } from '../../base/analytics.js';
import { precedingHeadingLevel } from '../../base/heading-level.js';
import { installLightDomStyles } from '../../base/light-dom-styles.js';
import { normalize, safeHref, SourceChildren } from '../../base/source-children.js';
import { UvalibElement } from '../../base/UvalibElement.js';
import { accessible } from '../../styles/accessible.js';
import { findCallNumberLocations, isCallNumberQuery } from './call-number.js';
import { computeFloorplanRoute, resolvePresetRoute } from './routing.js';
import type {
  CallNumberMatch,
  CallNumberRange,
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
  FloorplanComputedRoute,
  FloorplanConnection,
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
  matchCallNumberRange,
  parseCallNumber,
} from './call-number.js';
export { computeFloorplanRoute, resolvePresetRoute } from './routing.js';

const TAG = 'uvalib-floorplan';
const DEFAULT_LABEL = 'Library floorplan';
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
export const floorplanTiming = { analytics: 1000 };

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

const VALID_KINDS = new Set<string>(Object.keys(KIND_NAME));
const VALID_STATUSES = new Set<string>(Object.keys(STATUS_LABEL));

function safeImageSrc(src: string, base: string): string | null {
  const trimmed = src.trim();
  if (!trimmed) return null;
  if (/^data:image\/(png|jpeg|gif|webp|svg\+xml);/i.test(trimmed)) return trimmed;
  return safeHref(trimmed, base) ? trimmed : null;
}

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
    ${host} .fp-skip {
      position: absolute;
      inset-inline-start: 0;
      inset-block-start: 0;
      z-index: 20;
      transform: translateY(-140%);
      min-block-size: 44px;
      padding: 0.5rem 0.75rem;
    }
    ${host} .fp-skip:focus-visible { transform: translateY(0); }
    ${host} .fp-shell { display: grid; gap: 0.75rem; min-inline-size: 0; }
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
      padding: 2.75rem 0.75rem 0.875rem;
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
    ${host} .fp-orbit {
      position: absolute;
      inset-inline-end: 0.5rem;
      inset-block-end: 0.5rem;
      display: flex;
      z-index: 5;
    }
    ${host} .fp-viewport {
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
    ${host} .fp-panel { min-inline-size: 0; display: grid; align-content: start; gap: 0.75rem; }
    ${host} .fp-tabs { display: flex; flex-wrap: wrap; gap: 0.375rem; }
    ${host} .fp-directory { margin: 0; padding: 0; list-style: none; display: grid; gap: 0.375rem; }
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
    @container (width >= 30rem) {
      ${host} .fp-stage { block-size: var(--uvalib-floorplan-height, 21rem); }
      ${host} .fp-stage.is-overview {
        block-size: auto;
        min-block-size: var(--uvalib-floorplan-height, 22rem);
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
    }
    @media (forced-colors: active) {
      ${host} .fp-stage,
      ${host} .fp-card,
      ${host} .fp-dir-btn,
      ${host} .fp-stack-row,
      ${host} .fp-slab-3d,
      ${host} .fp-chip,
      ${host} .fp-floor-btn,
      ${host} .fp-view-btn,
      ${host} .fp-tab-btn,
      ${host} .fp-zoom button,
      ${host} .fp-orbit button,
      ${host} .fp-action-link {
        border: 1px solid ButtonText !important;
      }
      ${host} .fp-pin-ring { stroke: Highlight !important; }
      ${host} .fp-route-line { stroke: Highlight !important; }
      ${host} :is(button, a, select, input, .fp-viewport, [role="button"]):focus-visible {
        outline: 3px solid Highlight !important;
        outline-offset: 2px;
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

/**
 * Interactive, accessible UVA Library floorplan component for finding rooms, study spaces,
 * resources, and Library of Congress call-number stack ranges, with single-floor, multi-floor,
 * and step-free accessible directions as well as curated self-guided tours.
 *
 * Works across desktop, tablet, mobile, and sandboxed AI Agent / MCP App frames with zero
 * third-party map dependencies.
 *
 * @tagname uvalib-floorplan
 * @slot - Optional fallback HTML markup (`<section data-floor>` or `<ul>`/`<ol>` of locations) used when `data` is not set.
 * @csspart header - The title and floor-switcher bar.
 * @csspart stage - The interactive floorplan viewport and zoom controls.
 * @csspart panel - The companion directory, details, and directions panel.
 * @csspart directory - The list of matching spaces and rooms.
 * @fires uvalib-floorplan-floor-change - Active floor changed: `detail` is `{ floorId, floor }`. Bubbles and is composed.
 * @fires uvalib-floorplan-view-change - View mode changed (`overview` or `floor`): `detail` is `{ view }`. Bubbles and is composed.
 * @fires uvalib-floorplan-select - A location was chosen: `detail` is `{ location, floor, matchedRange }`. Bubbles and is composed.
 * @fires uvalib-floorplan-route - Active route changed or cleared: `detail` is `{ route }`. Bubbles and is composed.
 * @fires uvalib-floorplan-navigate - A location action link was clicked: `detail` is `{ location, floor, href }`. Cancelable. Bubbles and is composed.
 * @fires uvalib-analytics-event - For `<site-analytics>`: `['uvalib-floorplan', 'floor' | 'select' | 'route' | 'filter' | 'zoom', '<label>', <number>]`. Never personal data or search text. Bubbles and is composed.
 * @cssprop [--uvalib-floorplan-height] - Overrides the floorplan viewport height (responsive defaults: 16rem narrow, 21rem tablet, 26rem wide).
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
      .fp-dir-btn {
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
      .fp-btn {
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
      .fp-chip[aria-pressed='true'] {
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
      .fp-dir-btn:hover {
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
        background: color-mix(in srgb, var(--uva-color-surface-raised, #ffffff) 92%, transparent);
        color: var(--uva-color-text, #2b2b2b);
        font: inherit;
        cursor: pointer;
        transition:
          border-color 0.16s ease,
          background-color 0.16s ease;
      }

      .fp-stack-row:hover,
      .fp-stack-row:focus-visible {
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
      .fp-stack-row:focus-visible .fp-slab-3d,
      .fp-stack-row.is-current .fp-slab-3d {
        border-color: var(--uva-color-focus, var(--uva-brand-orange, #e57200));
        box-shadow:
          0 6px 0 var(--uva-color-focus, var(--uva-brand-orange, #e57200)),
          0 14px 22px var(--uva-color-shadow, rgba(0, 0, 0, 0.24));
      }

      .fp-stack-row.is-dimmed {
        opacity: 0.55;
      }

      .fp-slab-head {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.375rem;
      }

      .fp-slab-title {
        font-size: 1rem;
        font-weight: 700;
        color: var(--uva-color-text, #2b2b2b);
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

      .fp-arch-shell {
        fill: var(--uva-color-surface, #ffffff);
        stroke: var(--uva-color-text, #2b2b2b);
        stroke-width: 2.5;
      }

      .fp-arch-corridor {
        fill: var(--uva-color-surface-raised, #ffffff);
        stroke: var(--uva-color-border, #dadada);
        stroke-width: 1.5;
      }

      .fp-arch-block {
        fill: var(--uva-color-track, #e5e7eb);
        stroke: var(--uva-color-control-border, #808080);
        stroke-width: 1.5;
      }

      .fp-arch-wall {
        fill: none;
        stroke: var(--uva-color-control-border, #808080);
        stroke-width: 1.5;
      }

      .fp-arch-entry {
        fill: none;
        stroke: var(--uva-color-text-muted, #4b5563);
        stroke-width: 2;
        stroke-dasharray: 6 5;
      }

      .fp-arch-label {
        fill: var(--uva-color-text-muted, #4b5563);
        font-size: 14px;
        font-weight: 700;
        letter-spacing: 0.04em;
        text-anchor: middle;
        dominant-baseline: central;
      }

      .fp-footprint {
        fill: var(--uva-color-surface-raised, #ffffff);
        stroke: var(--uva-color-control-border, #808080);
        stroke-width: 1.5;
        cursor: pointer;
      }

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

      .fp-pin.is-selected .fp-footprint,
      .fp-footprint.is-selected {
        stroke: var(--uva-color-focus, var(--uva-brand-orange, #e57200));
        stroke-width: 3.5;
      }

      .fp-pin.is-dimmed .fp-footprint,
      .fp-footprint.is-dimmed {
        opacity: 0.28;
      }

      .fp-footprint-label {
        fill: var(--uva-color-text, #2b2b2b);
        font-size: 13px;
        font-weight: 700;
        text-anchor: middle;
        dominant-baseline: central;
        paint-order: stroke;
        stroke: var(--uva-color-surface, #ffffff);
        stroke-width: 3.5px;
        stroke-linejoin: round;
        pointer-events: none;
      }

      .fp-route-casing {
        fill: none;
        stroke: var(--uva-color-surface, #ffffff);
        stroke-width: 8;
        stroke-linecap: round;
        stroke-linejoin: round;
      }

      .fp-route-line {
        fill: none;
        stroke: var(--uva-color-focus, var(--uva-brand-orange, #e57200));
        stroke-width: 4.5;
        stroke-linecap: round;
        stroke-linejoin: round;
      }

      .fp-route-line.is-fallback {
        stroke-dasharray: 8 6;
      }

      .fp-pin {
        cursor: pointer;
        outline: none;
      }

      .fp-pin.is-dimmed {
        opacity: 0.3;
      }

      .fp-pin-bg {
        fill: var(--uva-color-accent-bg, var(--uva-brand-blue, #232d4b));
        stroke: var(--uva-color-on-accent, #ffffff);
        stroke-width: 2;
      }

      .fp-pin.kind-service .fp-pin-bg,
      .fp-pin.kind-entrance .fp-pin-bg {
        fill: var(--uva-color-button-bg, #007bac);
      }

      .fp-pin.kind-stacks .fp-pin-bg {
        fill: var(--uva-color-accent-bg, var(--uva-brand-blue, #232d4b));
      }

      .fp-pin-glyph {
        color: var(--uva-color-on-accent, #ffffff);
      }

      .fp-pin-ring {
        fill: none;
        stroke: var(--uva-color-focus, var(--uva-brand-orange, #e57200));
        stroke-width: 3.5;
      }

      .fp-pin:focus-visible .fp-pin-ring {
        stroke-width: 4.5;
      }

      .fp-pin-caption {
        fill: var(--uva-color-text, #2b2b2b);
        font-size: 12px;
        font-weight: 700;
        text-anchor: middle;
        paint-order: stroke;
        stroke: var(--uva-color-surface, #ffffff);
        stroke-width: 3.5px;
        stroke-linejoin: round;
        pointer-events: none;
      }

      .fp-stop-badge {
        fill: var(--uva-color-focus, var(--uva-brand-orange, #e57200));
        stroke: var(--uva-color-surface, #ffffff);
        stroke-width: 2;
      }

      .fp-stop-text {
        fill: #10172b;
        font-size: 12px;
        font-weight: 800;
        text-anchor: middle;
        dominant-baseline: central;
        pointer-events: none;
      }

      /* Panel, cards & directory */
      .fp-card {
        border: 1px solid var(--uva-color-control-border, #808080);
        border-radius: 6px;
        padding: 0.75rem;
        background: var(--uva-color-surface-raised, #fff);
        display: grid;
        gap: 0.625rem;
        min-inline-size: 0;
      }

      .fp-card-title {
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

      .fp-action-link:hover {
        background: var(--uva-color-button-hover-bg, #005679);
        text-decoration: underline;
      }

      .fp-directory-wrap {
        max-block-size: 20rem;
        overflow-y: auto;
        padding-inline-end: 0.125rem;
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
        .fp-pin,
        .fp-footprint,
        .fp-route-line,
        .fp-stack-row,
        .fp-slab-3d {
          transition: none;
        }
      }
    `,
  ];

  /** Complete multi-floor floorplan data. Overrides child markup when set. */
  @property({ attribute: false }) data: FloorplanData | null = null;

  /** Optional URL to fetch JSON `FloorplanData` from (ignored when `data` or `no-fetch` is set). */
  @property({ type: String }) src = '';

  /** Prevents automatic fetching from `src` (for MCP App views or host-supplied `data`). */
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

  /** Hides the search box and category filter bar. */
  @property({ type: Boolean, attribute: 'hide-search' }) hideSearch = false;

  /** Hides the directory list tab in the companion panel. */
  @property({ type: Boolean, attribute: 'hide-directory' }) hideDirectory = false;

  /** Requires step-free accessible routes (excluding stairs). */
  @property({ type: Boolean, attribute: 'accessible-route', reflect: true }) accessibleRoute =
    false;

  @state() private fetchedData: FloorplanData | null = null;
  @state() private sourceData: FloorplanData | null = null;
  @state() private loadError = '';
  @state() private activeTab: PanelTab = 'spaces';
  @state() private hoveredId = '';
  @state() private fromId = '';
  @state() private toId = '';
  @state() private presetId = '';
  @state() private activeRoute: FloorplanComputedRoute | null = null;
  @state() private routeError = '';
  @state() private activeStepIndex = -1;
  @state() private zoom = 1;
  @state() private panX = 0;
  @state() private panY = 0;
  @state() private dragging = false;
  @state() private tilt = DEFAULT_TILT;
  @state() private yaw = DEFAULT_YAW;
  @state() private hoveredFloorId = '';
  @state() private announcement = '';
  @state() private inferredLevel = 2;
  private orbitDrag: { x: number; y: number; tilt: number; yaw: number } | null = null;

  private readonly uid = `${TAG}-${++nextUid}`;
  private sourceKey = '';
  private fetchController?: AbortController;
  private zoomTimer?: ReturnType<typeof setTimeout>;
  private activePointers = new Map<number, { x: number; y: number }>();
  private dragStart: { x: number; y: number; panX: number; panY: number } | null = null;
  private pinchStart: { dist: number; zoom: number } | null = null;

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
    this.syncDefaults();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    clearTimeout(this.zoomTimer);
    this.fetchController?.abort();
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (changed.has('src') || changed.has('noFetch') || changed.has('data')) {
      if (this.src && !this.noFetch && !this.data) {
        void this.loadFromSrc(this.src);
      } else if (!this.src || this.data) {
        this.fetchController?.abort();
        this.loadError = '';
      }
    }
    if (changed.has('callNumber') && this.callNumber) {
      this.query = this.callNumber;
    }
    if (
      changed.has('data') ||
      changed.has('fetchedData') ||
      changed.has('sourceData') ||
      changed.has('floor') ||
      changed.has('selected') ||
      changed.has('callNumber')
    ) {
      this.syncDefaults(changed);
    }
    if (
      changed.has('accessibleRoute') &&
      this.fromId &&
      this.toId &&
      !this.presetId &&
      this.activeRoute
    ) {
      this.recomputeDirections(false);
    }
  }

  private get effectiveData(): FloorplanData | null {
    return this.data ?? this.fetchedData ?? this.sourceData;
  }

  private get level(): number {
    const n = Math.trunc(Number(this.headingLevel));
    return n >= 2 && n <= 6 ? n : this.inferredLevel;
  }

  private get isInert(): boolean {
    return Boolean(this.closest('[inert]'));
  }

  private get analyticsLabel(): string {
    return normalize(this.label || this.effectiveData?.building) || DEFAULT_LABEL;
  }

  private syncDefaults(changed?: PropertyValues): void {
    const data = this.effectiveData;
    if (!data?.floors.length) return;

    if (!this.floor || !data.floors.some((f) => f.id === this.floor)) {
      this.floor = data.floors[0]!.id;
      this.resetViewState();
    }

    if (this.selected) {
      const found = this.findLocationById(this.selected);
      if (found) {
        if (changed?.has('selected') && found.floor.id !== this.floor) {
          this.floor = found.floor.id;
          this.resetViewState();
        }
        if (changed?.has('selected')) this.activeTab = 'details';
      } else {
        this.selected = '';
      }
    }

    if ((changed?.has('callNumber') || (!this.selected && this.callNumber)) && this.callNumber) {
      const matches = findCallNumberLocations(data, this.callNumber);
      if (matches.length) {
        const top = matches[0]!;
        this.floor = top.floor.id;
        this.selected = top.location.id;
        this.activeTab = 'details';
        this.announcement = `Call number ${top.normalized} is in ${top.location.name} on ${top.floor.label}.`;
      }
    }

    if (!this.fromId || !this.findLocationById(this.fromId)) {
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
      const json = (await res.json()) as FloorplanData;
      if (ctrl.signal.aborted) return;
      this.fetchedData = json;
    } catch (err) {
      if (ctrl.signal.aborted) return;
      this.loadError = err instanceof Error ? err.message : 'Unable to load floorplan data';
    }
  }

  private readSourceChildren(nodes: Node[]): void {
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
        accessible: ds.accessible === 'false' ? false : undefined,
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

  private get callNumberMatches(): CallNumberMatch[] {
    const data = this.effectiveData;
    if (!data || !this.query.trim()) return [];
    if (!isCallNumberQuery(this.query)) return [];
    return findCallNumberLocations(data, this.query);
  }

  private get filteredLocations(): {
    floor: FloorplanFloor;
    location: FloorplanLocation;
    matchedRange?: CallNumberRange;
  }[] {
    const data = this.effectiveData;
    if (!data) return [];
    const q = this.query.trim().toLowerCase();
    const cnMatches = this.callNumberMatches;
    const cnMap = new Map<string, CallNumberMatch>();
    for (const m of cnMatches) {
      if (!cnMap.has(m.location.id)) cnMap.set(m.location.id, m);
    }

    const groupFilter = (this.kind || 'all') as FilterGroup;
    const out: {
      floor: FloorplanFloor;
      location: FloorplanLocation;
      matchedRange?: CallNumberRange;
    }[] = [];

    for (const floor of data.floors) {
      for (const loc of floor.locations) {
        if (groupFilter !== 'all' && KIND_TO_GROUP[loc.kind] !== groupFilter) continue;
        const cn = cnMap.get(loc.id);
        if (q) {
          const hay = [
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
          if (!cn && !hay.includes(q)) continue;
        }
        out.push({ floor, location: loc, matchedRange: cn?.range });
      }
    }

    // Prioritize current floor, then call-number specificity
    const currentId = this.activeFloor?.id;
    out.sort((a, b) => {
      const aScore =
        (cnMap.get(a.location.id)?.specificity ?? 0) + (a.floor.id === currentId ? 0.5 : 0);
      const bScore =
        (cnMap.get(b.location.id)?.specificity ?? 0) + (b.floor.id === currentId ? 0.5 : 0);
      if (bScore !== aScore) return bScore - aScore;
      return 0;
    });
    return out;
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
    const data = this.effectiveData;
    if (!data) return false;
    const idx = data.floors.findIndex((f) => f.id === floorId);
    if (idx < 0) return false;
    const nextFloor = data.floors[idx]!;
    const floorChanged = this.floor !== nextFloor.id;
    const viewChanged = this.view !== 'floor';
    this.floor = nextFloor.id;
    this.view = 'floor';
    if (floorChanged) this.resetViewState();
    this.announcement = `Showing ${nextFloor.label}.`;
    if (viewChanged) {
      this.dispatchEvent(
        new CustomEvent('uvalib-floorplan-view-change', {
          detail: { view: 'floor' },
          bubbles: true,
          composed: true,
        }),
      );
    }
    if (floorChanged) {
      this.dispatchEvent(
        new CustomEvent('uvalib-floorplan-floor-change', {
          detail: { floorId: nextFloor.id, floor: nextFloor },
          bubbles: true,
          composed: true,
        }),
      );
    }
    return true;
  }

  /** Switches to a location's floor, enters top-down view, selects it, and opens its details card. */
  locate(locationId: string): boolean {
    const found = this.findLocationById(locationId);
    if (!found) return false;
    this.floor = found.floor.id;
    this.setView('floor');
    this.selected = found.location.id;
    this.activeTab = 'details';
    this.resetViewState();
    this.announcement = `${found.location.name} on ${found.floor.label}.`;
    return true;
  }

  /**
   * Indexes `callNumber` against all floor call-number spans, switches to the top
   * match's floor, enters top-down view, selects that location, and returns all matches.
   */
  findCallNumber(callNumber: string): CallNumberMatch[] {
    this.query = callNumber;
    this.callNumber = callNumber;
    const data = this.effectiveData;
    if (!data) return [];
    const matches = findCallNumberLocations(data, callNumber);
    if (matches.length) {
      const top = matches[0]!;
      this.floor = top.floor.id;
      this.setView('floor');
      this.selected = top.location.id;
      this.activeTab = 'details';
      this.resetViewState();
      this.announcement = `Call number ${top.normalized} is in ${top.location.name} on ${top.floor.label}.`;
    } else {
      this.announcement = `No call-number shelf range matched ${callNumber}.`;
    }
    return matches;
  }

  /** Computes and displays directions between two locations. */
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
    this.presetId = '';
    this.activeTab = 'directions';
    this.setView('floor');
    return this.recomputeDirections(false);
  }

  /** Activates a curated tour or preset route by ID. */
  showTour(presetId: string): FloorplanComputedRoute | null {
    const data = this.effectiveData;
    if (!data) return null;
    const route = resolvePresetRoute(data, presetId);
    this.presetId = presetId;
    this.activeRoute = route;
    this.routeError = route ? '' : 'Unable to load the selected tour.';
    this.activeStepIndex = route?.steps.length ? 0 : -1;
    this.activeTab = 'directions';
    if (route?.steps[0]) {
      this.floor = route.steps[0].floorId;
      this.setView('floor');
      if (route.steps[0].locationId) this.selected = route.steps[0].locationId;
      this.announcement = `${route.title}, ${route.steps.length} stops.`;
    }
    this.dispatchEvent(
      new CustomEvent('uvalib-floorplan-route', {
        detail: { route },
        bubbles: true,
        composed: true,
      }),
    );
    return route;
  }

  /** Clears any active directions or guided tour. */
  clearRoute(): void {
    this.activeRoute = null;
    this.routeError = '';
    this.presetId = '';
    this.activeStepIndex = -1;
    this.announcement = 'Directions cleared.';
    this.dispatchEvent(
      new CustomEvent('uvalib-floorplan-route', {
        detail: { route: null },
        bubbles: true,
        composed: true,
      }),
    );
  }

  zoomIn(): void {
    this.setZoom(Math.min(MAX_ZOOM, Number((this.zoom * 1.4).toFixed(2))));
  }

  zoomOut(): void {
    this.setZoom(Math.max(MIN_ZOOM, Number((this.zoom / 1.4).toFixed(2))));
  }

  resetView(): void {
    this.resetViewState();
    this.announcement = 'Map view reset.';
  }

  // ---------------------------------------------------------------- interaction handlers

  private resetViewState(): void {
    this.zoom = 1;
    this.panX = 0;
    this.panY = 0;
  }

  private setZoom(next: number, track = false): void {
    const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, next));
    if (clamped === 1) {
      this.panX = 0;
      this.panY = 0;
    } else {
      this.clampPan(clamped);
    }
    this.zoom = clamped;
    if (track) this.trackZoom();
  }

  private clampPan(z = this.zoom): void {
    const f = this.activeFloor;
    const w = f?.width ?? DEFAULT_WIDTH;
    const h = f?.height ?? DEFAULT_HEIGHT;
    const maxPanX = (w - w / z) / 2;
    const maxPanY = (h - h / z) / 2;
    this.panX = Math.max(-maxPanX, Math.min(maxPanX, this.panX));
    this.panY = Math.max(-maxPanY, Math.min(maxPanY, this.panY));
  }

  private trackZoom(): void {
    clearTimeout(this.zoomTimer);
    this.zoomTimer = setTimeout(() => {
      if (!this.isConnected) return;
      trackEvent(this, [TAG, 'zoom', this.analyticsLabel, Math.round(this.zoom * 100)]);
    }, floorplanTiming.analytics);
  }

  private onFloorClick(floor: FloorplanFloor, index: number): void {
    if (this.isInert) return;
    if (this.floor === floor.id && this.view === 'floor') return;
    const changed = this.floor !== floor.id;
    this.selectFloor(floor.id);
    if (changed) {
      trackEvent(this, [TAG, 'floor', this.analyticsLabel, index + 1]);
    }
  }

  private onOverviewClick(): void {
    if (this.isInert) return;
    this.setView('overview');
  }

  private onLocationSelect(id: string, switchFloor = true): void {
    if (this.isInert) return;
    const found = this.findLocationById(id);
    if (!found) return;
    if (switchFloor && found.floor.id !== this.floor) {
      this.floor = found.floor.id;
      this.resetViewState();
    }
    this.setView('floor');
    this.selected = found.location.id;
    this.activeTab = 'details';
    const matchedRange = this.callNumberMatches.find((m) => m.location.id === id)?.range;
    this.announcement = `${found.location.name} selected on ${found.floor.label}.`;
    this.dispatchEvent(
      new CustomEvent('uvalib-floorplan-select', {
        detail: { location: found.location, floor: found.floor, matchedRange },
        bubbles: true,
        composed: true,
      }),
    );
    trackEvent(this, [TAG, 'select', this.analyticsLabel, found.index]);
  }

  private onQueryInput(e: Event): void {
    if (this.isInert) return;
    const input = e.target as HTMLInputElement;
    this.query = input.value;
    if (!this.hideDirectory && this.activeTab === 'details' && !this.selected) {
      this.activeTab = 'spaces';
    }
    const matches = this.filteredLocations;
    trackEvent(this, [TAG, 'filter', this.analyticsLabel, matches.length]);
  }

  private onClearSearch(): void {
    if (this.isInert) return;
    this.query = '';
    this.callNumber = '';
    if (!this.hideDirectory) this.activeTab = 'spaces';
    trackEvent(this, [TAG, 'filter', this.analyticsLabel, this.filteredLocations.length]);
  }

  private onChipClick(groupId: FilterGroup): void {
    if (this.isInert) return;
    this.kind = groupId;
    const matches = this.filteredLocations;
    this.announcement = `Filtered to ${matches.length} ${matches.length === 1 ? 'location' : 'locations'}.`;
    trackEvent(this, [TAG, 'filter', this.analyticsLabel, matches.length]);
  }

  private onGetDirections(): void {
    if (this.isInert) return;
    this.presetId = '';
    this.recomputeDirections(true);
  }

  private recomputeDirections(analytics: boolean): FloorplanComputedRoute | null {
    const data = this.effectiveData;
    if (!data || !this.fromId || !this.toId) return null;
    const route = computeFloorplanRoute(data, this.fromId, this.toId, {
      accessibleOnly: this.accessibleRoute,
    });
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
      if (first) this.floor = first.floorId;
      this.announcement = `${route.title}: ${route.steps.length} steps.`;
      if (analytics) {
        trackEvent(this, [TAG, 'route', this.analyticsLabel, route.steps.length]);
      }
    }
    this.dispatchEvent(
      new CustomEvent('uvalib-floorplan-route', {
        detail: { route },
        bubbles: true,
        composed: true,
      }),
    );
    return route;
  }

  private onStepClick(step: FloorplanRouteStep, idx: number): void {
    if (this.isInert) return;
    this.activeStepIndex = idx;
    const targetFloor =
      step.toFloorId && step.kind === 'transition' ? step.toFloorId : step.floorId;
    if (targetFloor !== this.floor) {
      this.floor = targetFloor;
      this.resetViewState();
    }
    this.setView('floor');
    if (step.locationId) this.selected = step.locationId;
    this.announcement = step.instruction;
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
    // Ignore key events originating inside child pin buttons except zoom shortcuts
    const target = e.target as Element | null;
    const isViewport = target?.classList.contains('fp-viewport');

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
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        this.panX -= step;
        this.clampPan();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        this.panX += step;
        this.clampPan();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        this.panY -= step;
        this.clampPan();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        this.panY += step;
        this.clampPan();
      }
    }
  }

  private onViewportWheel(e: WheelEvent): void {
    if (this.isInert || (!e.ctrlKey && !e.metaKey)) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
    this.setZoom(this.zoom * factor, true);
  }

  private onPointerDown(e: PointerEvent): void {
    if (this.isInert) return;
    if ((e.target as Element | null)?.closest('[role="button"], button, a')) return;
    const vp = e.currentTarget as HTMLElement;
    vp.setPointerCapture?.(e.pointerId);
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.activePointers.size === 2) {
      const pts = [...this.activePointers.values()];
      this.pinchStart = {
        dist: Math.hypot(pts[1]!.x - pts[0]!.x, pts[1]!.y - pts[0]!.y),
        zoom: this.zoom,
      };
      this.dragStart = null;
      this.dragging = false;
    } else if (this.activePointers.size === 1 && this.zoom > 1) {
      this.dragStart = { x: e.clientX, y: e.clientY, panX: this.panX, panY: this.panY };
      this.dragging = true;
    }
  }

  private onPointerMove(e: PointerEvent): void {
    if (!this.activePointers.has(e.pointerId)) return;
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.activePointers.size === 2 && this.pinchStart) {
      const pts = [...this.activePointers.values()];
      const d = Math.hypot(pts[1]!.x - pts[0]!.x, pts[1]!.y - pts[0]!.y);
      if (this.pinchStart.dist > 0) {
        this.setZoom(this.pinchStart.zoom * (d / this.pinchStart.dist));
      }
      return;
    }

    if (this.dragStart && this.zoom > 1) {
      const vp = e.currentTarget as HTMLElement;
      const rect = vp.getBoundingClientRect();
      const f = this.activeFloor;
      const vw = (f?.width ?? DEFAULT_WIDTH) / this.zoom;
      const vh = (f?.height ?? DEFAULT_HEIGHT) / this.zoom;
      const scale = Math.max(vw / Math.max(1, rect.width), vh / Math.max(1, rect.height));
      this.panX = this.dragStart.panX - (e.clientX - this.dragStart.x) * scale;
      this.panY = this.dragStart.panY - (e.clientY - this.dragStart.y) * scale;
      this.clampPan();
    }
  }

  private onPointerUp(e: PointerEvent): void {
    this.activePointers.delete(e.pointerId);
    if (this.activePointers.size < 2) this.pinchStart = null;
    if (this.activePointers.size === 0) {
      this.dragStart = null;
      this.dragging = false;
    }
  }

  private onOverviewPointerDown(e: PointerEvent): void {
    if (this.isInert) return;
    if ((e.target as Element | null)?.closest('button')) return;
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

  private rotateYaw(delta: number): void {
    if (this.isInert) return;
    this.yaw = Math.max(MIN_YAW, Math.min(MAX_YAW, this.yaw + delta));
  }

  private resetOrbit(): void {
    if (this.isInert) return;
    this.tilt = DEFAULT_TILT;
    this.yaw = DEFAULT_YAW;
  }

  private onPinKeyDown(e: KeyboardEvent, id: string): void {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      this.onLocationSelect(id);
    }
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

  private computeViewBox(floor: FloorplanFloor): string {
    const baseW = floor.width ?? DEFAULT_WIDTH;
    const baseH = floor.height ?? DEFAULT_HEIGHT;
    const vw = baseW / this.zoom;
    const vh = baseH / this.zoom;
    const x = (baseW - vw) / 2 + this.panX;
    const y = (baseH - vh) / 2 + this.panY;
    return `${x.toFixed(1)} ${y.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`;
  }

  private renderSvg(floor: FloorplanFloor, options?: { preview?: boolean }) {
    const preview = Boolean(options?.preview);
    const baseW = floor.width ?? DEFAULT_WIDTH;
    const baseH = floor.height ?? DEFAULT_HEIGHT;
    const viewBox = preview ? `0 0 ${baseW} ${baseH}` : this.computeViewBox(floor);
    const matches = new Set(this.filteredLocations.map((m) => m.location.id));
    const filteringActive = Boolean(this.query.trim()) || (this.kind && this.kind !== 'all');
    const routePath = this.activeRoute?.floors.find((fp) => fp.floorId === floor.id);
    const routeStops = this.activeRoute?.steps.filter((s) => s.floorId === floor.id) ?? [];
    const imgHref = floor.image ? safeImageSrc(floor.image, this.ownerDocument.baseURI) : null;
    const arrowId = `${this.uid}-${floor.id}-arrow`;
    const stacksPatternId = `${this.uid}-${floor.id}-stacks`;

    const hasFootprint = (loc: FloorplanLocation) =>
      Boolean(loc.box || loc.polygon?.length || loc.d);

    const accessibleName = (loc: FloorplanLocation) => {
      const parts = [loc.name];
      if (loc.roomNumber) parts.push(`Room ${loc.roomNumber}`);
      parts.push(KIND_NAME[loc.kind]);
      if (loc.status) parts.push(STATUS_LABEL[loc.status]);
      if (loc.callNumbers?.length) {
        parts.push(
          `Call numbers ${loc.callNumbers.map((r) => (r.to ? `${r.from} to ${r.to}` : r.from)).join(', ')}`,
        );
      }
      return parts.join(', ');
    };

    const footprintShape = (loc: FloorplanLocation, cls: string) => {
      const showHatch = loc.kind === 'stacks' || loc.accent === 'stacks';
      return svg`
        ${
          loc.box
            ? svg`<rect class=${cls} x=${loc.box[0]} y=${loc.box[1]} width=${loc.box[2]} height=${loc.box[3]} rx="3" />`
            : loc.d
              ? svg`<path class=${cls} d=${loc.d} />`
              : svg`<polygon class=${cls} points=${loc.polygon!.map((p) => p.join(',')).join(' ')} />`
        }
        ${
          showHatch
            ? loc.box
              ? svg`<rect x=${loc.box[0]} y=${loc.box[1]} width=${loc.box[2]} height=${loc.box[3]} rx="3" fill=${`url(#${stacksPatternId})`} pointer-events="none" aria-hidden="true" />`
              : loc.d
                ? svg`<path d=${loc.d} fill=${`url(#${stacksPatternId})`} pointer-events="none" aria-hidden="true" />`
                : svg`<polygon points=${loc.polygon!.map((p) => p.join(',')).join(' ')} fill=${`url(#${stacksPatternId})`} pointer-events="none" aria-hidden="true" />`
            : nothing
        }
      `;
    };

    const footprintLocs = floor.locations.filter(hasFootprint);
    const pointLocs = floor.locations.filter((l) => !hasFootprint(l));

    return svg`
      <svg
        class="fp-svg"
        viewBox=${viewBox}
        aria-hidden=${preview ? 'true' : nothing}
        aria-label=${preview ? nothing : `${this.analyticsLabel}, ${floor.label}`}
      >
        <defs>
          <pattern
            id=${stacksPatternId}
            width="14"
            height="12"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 1 3 H 13 M 1 9 H 13"
              stroke="var(--uva-color-control-border, #808080)"
              stroke-width="1.3"
              opacity="0.55"
            />
          </pattern>
          <marker
            id=${arrowId}
            viewBox="0 0 10 10"
            refX="7"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 1 1 L 9 5 L 1 9 z" fill="var(--uva-color-focus, #e57200)" />
          </marker>
        </defs>

        ${
          imgHref
            ? svg`<image href=${imgHref} x="0" y="0" width=${baseW} height=${baseH} preserveAspectRatio="xMidYMid meet" aria-hidden="true" />`
            : nothing
        }

        <g class="fp-arch-layer" aria-hidden="true">
          ${(floor.architecture ?? []).map((w) => {
            const cls =
              w.role === 'corridor'
                ? 'fp-arch-corridor'
                : w.role === 'block'
                  ? 'fp-arch-block'
                  : w.role === 'wall'
                    ? 'fp-arch-wall'
                    : w.role === 'entry-path'
                      ? 'fp-arch-entry'
                      : 'fp-arch-shell';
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

        ${
          preview
            ? svg`
              <g class="fp-footprints-layer" aria-hidden="true">
                ${footprintLocs.map((loc) => {
                  const isDim = filteringActive && !matches.has(loc.id);
                  const cls = `fp-footprint kind-${loc.kind} ${loc.accent ? `accent-${loc.accent}` : ''} ${isDim ? 'is-dimmed' : ''}`;
                  return footprintShape(loc, cls);
                })}
                ${pointLocs.map((loc) =>
                  loc.kind === 'service' || loc.kind === 'entrance'
                    ? svg`<circle cx=${loc.x} cy=${loc.y} r="10" fill="var(--uva-color-accent-bg, #232d4b)" />`
                    : nothing,
                )}
              </g>
            `
            : svg`
              <g class="fp-pins-layer">
                ${footprintLocs.map((loc) => {
                  const isSel = loc.id === this.selected;
                  const isHover = loc.id === this.hoveredId;
                  const isDim = filteringActive && !matches.has(loc.id) && !isSel;
                  const fpCls = `fp-footprint kind-${loc.kind} ${loc.accent ? `accent-${loc.accent}` : ''} ${isSel || isHover ? 'is-selected' : ''} ${isDim ? 'is-dimmed' : ''}`;
                  return svg`
                    <g
                      class="fp-pin fp-zone kind-${loc.kind} ${isSel ? 'is-selected' : ''} ${isDim ? 'is-dimmed' : ''}"
                      role="button"
                      tabindex="0"
                      aria-label=${accessibleName(loc)}
                      aria-pressed=${isSel ? 'true' : 'false'}
                      @click=${() => this.onLocationSelect(loc.id, false)}
                      @keydown=${(e: KeyboardEvent) => this.onPinKeyDown(e, loc.id)}
                      @pointerenter=${() => {
                        this.hoveredId = loc.id;
                      }}
                      @pointerleave=${() => {
                        if (this.hoveredId === loc.id) this.hoveredId = '';
                      }}
                    >
                      ${footprintShape(loc, fpCls)}
                    </g>
                  `;
                })}
                <g class="fp-zone-labels" aria-hidden="true" style="pointer-events: none;">
                  ${footprintLocs.map((loc) => {
                    if (!loc.mapLabel) return nothing;
                    const lx = loc.x ?? (loc.box ? loc.box[0] + loc.box[2] / 2 : 0);
                    const ly = loc.y ?? (loc.box ? loc.box[1] + loc.box[3] / 2 : 0);
                    return svg`<text class="fp-footprint-label" x=${lx} y=${ly}>${loc.mapLabel}</text>`;
                  })}
                </g>
                ${pointLocs.map((loc) => {
                  const isSel = loc.id === this.selected;
                  const isHover = loc.id === this.hoveredId;
                  const isDim = filteringActive && !matches.has(loc.id) && !isSel;
                  const showCaption = isSel || isHover || (!loc.mapLabel && loc.kind !== 'amenity');
                  return svg`
                    <g
                      class="fp-pin kind-${loc.kind} ${isSel ? 'is-selected' : ''} ${isDim ? 'is-dimmed' : ''}"
                      transform=${`translate(${loc.x}, ${loc.y})`}
                      role="button"
                      tabindex="0"
                      aria-label=${accessibleName(loc)}
                      aria-pressed=${isSel ? 'true' : 'false'}
                      @click=${() => this.onLocationSelect(loc.id, false)}
                      @keydown=${(e: KeyboardEvent) => this.onPinKeyDown(e, loc.id)}
                      @pointerenter=${() => {
                        this.hoveredId = loc.id;
                      }}
                      @pointerleave=${() => {
                        if (this.hoveredId === loc.id) this.hoveredId = '';
                      }}
                    >
                      <circle r="22" fill="transparent" />
                      ${
                        isSel || isHover
                          ? svg`<circle class="fp-pin-ring" r="18" aria-hidden="true" />`
                          : nothing
                      }
                      <circle class="fp-pin-bg" r="13" aria-hidden="true" />
                      <g class="fp-pin-glyph" aria-hidden="true">${kindIcon(loc.kind)}</g>
                      ${
                        showCaption
                          ? svg`<text class="fp-pin-caption" y="25" aria-hidden="true">${loc.roomNumber || loc.name}</text>`
                          : nothing
                      }
                    </g>
                  `;
                })}
              </g>
            `
        }

        ${
          routePath && routePath.points.length > 1
            ? svg`
              <g class="fp-route-layer" aria-hidden="true">
                <polyline
                  class="fp-route-casing"
                  points=${routePath.points.map((p) => p.join(',')).join(' ')}
                />
                <polyline
                  class="fp-route-line ${this.activeRoute?.usedFallback ? 'is-fallback' : ''}"
                  points=${routePath.points.map((p) => p.join(',')).join(' ')}
                  marker-end=${`url(#${arrowId})`}
                />
              </g>
            `
            : nothing
        }

        ${
          !preview && routeStops.length
            ? svg`
              <g class="fp-stops-layer" aria-hidden="true">
                ${routeStops.map((s) => {
                  const badge =
                    s.kind === 'start'
                      ? 'A'
                      : s.kind === 'arrive'
                        ? 'B'
                        : s.kind === 'stop'
                          ? String(s.index)
                          : '';
                  if (!badge) return nothing;
                  return svg`
                    <g transform=${`translate(${s.x}, ${s.y - 20})`}>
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

  private renderOverview(data: FloorplanData, titleText: string) {
    const ordered = [...data.floors]
      .map((f, index) => ({ f, index, order: f.level ?? data.floors.length - index }))
      .sort((a, b) => b.order - a.order);

    const filteringActive = Boolean(this.query.trim()) || (this.kind && this.kind !== 'all');
    const filteredIds = new Set(this.filteredLocations.map((m) => m.location.id));
    const cnFloorIds = new Set(this.callNumberMatches.map((m) => m.floor.id));
    const routeFloorIds = new Set(this.activeRoute?.floors.map((fp) => fp.floorId) ?? []);

    return html`
      <div
        class="fp-stage-3d"
        role="region"
        aria-label=${`${titleText} — 3D stacked floors. Select a floor to open its top-down map.`}
        @pointerdown=${this.onOverviewPointerDown}
        @pointermove=${this.onOverviewPointerMove}
        @pointerup=${this.onOverviewPointerUp}
        @pointercancel=${this.onOverviewPointerUp}
      >
        <div class="fp-stage-top">
          <span class="fp-pill">3D Building Stack — Select a floor</span>
        </div>

        <ul class="fp-stack-list" aria-label="Stacked floorplans">
          ${ordered.map(({ f, index }) => {
            const matchCount = f.locations.filter((l) => filteredIds.has(l.id)).length;
            const isDim = filteringActive && matchCount === 0;
            const isCurrent = f.id === this.floor;
            const hasCn = cnFloorIds.has(f.id);
            const hasRoute = routeFloorIds.has(f.id);
            const summaryLines = f.summary?.length ? f.summary.slice(0, 3) : f.note ? [f.note] : [];
            return html`
              <li>
                <button
                  type="button"
                  class="fp-stack-row ${isCurrent ? 'is-current' : ''} ${isDim ? 'is-dimmed' : ''}"
                  @click=${() => this.onFloorClick(f, index)}
                  @pointerenter=${() => {
                    this.hoveredFloorId = f.id;
                  }}
                  @pointerleave=${() => {
                    if (this.hoveredFloorId === f.id) this.hoveredFloorId = '';
                  }}
                >
                  <span class="fp-slab-perspective">
                    <span
                      class="fp-slab-3d"
                      style=${`transform: rotateX(${this.tilt}deg) rotateZ(${this.yaw}deg);`}
                    >
                      ${this.renderSvg(f, { preview: true })}
                    </span>
                  </span>
                  <span class="fp-slab-info">
                    <span class="fp-slab-head">
                      <span class="fp-slab-title">${f.label}</span>
                      ${hasCn ? html`<span class="fp-badge status-available">Call number match</span>` : nothing}
                      ${
                        !hasCn && filteringActive && matchCount > 0
                          ? html`<span class="fp-badge"
                              >${matchCount} ${matchCount === 1 ? 'match' : 'matches'}</span
                            >`
                          : nothing
                      }
                      ${hasRoute ? html`<span class="fp-badge">Route</span>` : nothing}
                    </span>
                    ${
                      summaryLines.length
                        ? html`<span class="fp-slab-summary">
                            ${summaryLines.map((line) => html`<span>• ${line}</span>`)}
                          </span>`
                        : nothing
                    }
                  </span>
                </button>
              </li>
            `;
          })}
        </ul>

        <div class="fp-orbit" role="group" aria-label="3D view orientation">
          <button type="button" aria-label="Rotate left" @click=${() => this.rotateYaw(-10)}>
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
              <path
                d="M11 4L6 9l5 5"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </button>
          <button type="button" aria-label="Rotate right" @click=${() => this.rotateYaw(10)}>
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
              <path
                d="M7 4l5 5-5 5"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </button>
          <button type="button" aria-label="Reset 3D view" @click=${this.resetOrbit}>
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
              <path
                d="M4 9a5 5 0 1 1 1.5 3.5M4 5v4h4"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </button>
        </div>
      </div>
    `;
  }

  private renderCallNumberBanner() {
    if (!this.query.trim() || !isCallNumberQuery(this.query)) return nothing;
    const matches = this.callNumberMatches;
    if (!matches.length) {
      return html`
        <div class="fp-callout is-empty" role="status">
          <span
            >No indexed call-number shelf range matched <strong>${this.query.trim()}</strong>.</span
          >
        </div>
      `;
    }
    const top = matches[0]!;
    const span = top.range.to ? `${top.range.from}–${top.range.to}` : top.range.from;
    return html`
      <div class="fp-callout" role="status">
        <span>
          Call number <strong>${top.normalized}</strong> is in
          <strong>${top.location.name}</strong> (${span},
          ${top.floor.label})${top.range.shelf ? ` — ${top.range.shelf}` : ''}.
        </span>
        <div class="fp-actions">
          <button
            type="button"
            class="fp-btn"
            @click=${() => this.onLocationSelect(top.location.id, true)}
          >
            Show on map
          </button>
          <button
            type="button"
            class="fp-btn"
            @click=${() => {
              this.toId = top.location.id;
              this.activeTab = 'directions';
              this.recomputeDirections(true);
            }}
          >
            Directions
          </button>
        </div>
      </div>
    `;
  }

  private renderDetailsCard() {
    const found = this.selected ? this.findLocationById(this.selected) : null;
    if (!found) {
      return html`
        <div class="fp-card">
          <p class="fp-muted" style="margin:0">
            Select a room, study space, resource, or stack area on the floorplan or from Spaces to
            view details, call-number ranges, and directions.
          </p>
        </div>
      `;
    }

    const { location: loc, floor } = found;
    const matchedRange = this.callNumberMatches.find((m) => m.location.id === loc.id)?.range;
    const href = loc.href && safeHref(loc.href, this.ownerDocument.baseURI) ? loc.href : null;
    const accessibleOk = loc.accessible !== false && loc.kind !== 'stairs';

    return html`
      <div class="fp-card">
        <div class="fp-meta-row">
          <span class="fp-badge">${KIND_NAME[loc.kind]}</span>
          ${loc.roomNumber ? html`<span class="fp-badge">Room ${loc.roomNumber}</span>` : nothing}
          ${
            loc.status
              ? html`<span class="fp-badge status-${loc.status}">${STATUS_LABEL[loc.status]}</span>`
              : nothing
          }
          ${loc.reservable ? html`<span class="fp-badge">Reservable</span>` : nothing}
        </div>

        <h3 class="fp-card-title">${loc.name}</h3>
        <div class="fp-muted">
          ${floor.label}${loc.zone ? ` • ${loc.zone}` : ''}${
            loc.capacity ? ` • Seats ${loc.capacity}` : ''
          }
          • ${accessibleOk ? 'Step-free accessible' : 'Stairs only'}
        </div>

        ${loc.description ? html`<p style="margin:0">${loc.description}</p>` : nothing}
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
          <button
            type="button"
            class="fp-btn"
            @click=${() => {
              this.toId = loc.id;
              this.presetId = '';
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
              this.fromId = loc.id;
              this.presetId = '';
              this.activeTab = 'directions';
              if (this.toId) this.recomputeDirections(true);
            }}
          >
            Start here
          </button>
        </div>
      </div>
    `;
  }

  private renderDirectory() {
    const items = this.filteredLocations;
    const listId = `${this.uid}-dir`;
    if (!items.length) {
      return html`
        <div class="fp-card" id=${listId}>
          <p class="fp-muted" style="margin:0">No rooms, spaces, or resources match your filter.</p>
        </div>
      `;
    }

    return html`
      <div class="fp-directory-wrap" id=${listId}>
        <ul class="fp-directory" part="directory" aria-label="Floorplan directory">
          ${items.map(({ floor, location: loc, matchedRange }) => {
            const active = loc.id === this.selected;
            return html`
              <li>
                <button
                  type="button"
                  class="fp-dir-btn ${active ? 'is-active' : ''}"
                  aria-pressed=${active ? 'true' : 'false'}
                  @click=${() => this.onLocationSelect(loc.id, true)}
                  @pointerenter=${() => {
                    this.hoveredId = loc.id;
                  }}
                  @pointerleave=${() => {
                    if (this.hoveredId === loc.id) this.hoveredId = '';
                  }}
                >
                  <div class="fp-dir-top">
                    <span class="fp-dir-name">
                      ${loc.name}${loc.roomNumber ? ` (${loc.roomNumber})` : ''}
                    </span>
                    ${
                      loc.status
                        ? html`<span class="fp-badge status-${loc.status}"
                            >${STATUS_LABEL[loc.status]}</span
                          >`
                        : nothing
                    }
                  </div>
                  <div class="fp-muted">
                    ${floor.shortLabel || floor.label} •
                    ${KIND_NAME[loc.kind]}${
                      matchedRange
                        ? ` • Matches ${matchedRange.to ? `${matchedRange.from}–${matchedRange.to}` : matchedRange.from}`
                        : loc.callNumbers?.length
                          ? ` • ${loc.callNumbers.map((r) => (r.to ? `${r.from}–${r.to}` : r.from)).join(', ')}`
                          : ''
                    }
                  </div>
                </button>
              </li>
            `;
          })}
        </ul>
      </div>
    `;
  }

  private renderDirectionsPanel(data: FloorplanData) {
    const fromSelectId = `${this.uid}-from`;
    const toSelectId = `${this.uid}-to`;
    const tourSelectId = `${this.uid}-tour`;

    return html`
      <div class="fp-card">
        <div class="fp-form-row">
          <label class="fp-search-label" for=${fromSelectId}>Start location</label>
          <select
            id=${fromSelectId}
            class="fp-select"
            .value=${this.fromId}
            @change=${(e: Event) => {
              this.fromId = (e.target as HTMLSelectElement).value;
            }}
          >
            ${data.floors.map(
              (f) => html`
                <optgroup label=${f.label}>
                  ${f.locations.map(
                    (l) =>
                      html`<option value=${l.id} ?selected=${l.id === this.fromId}>
                        ${l.name}
                      </option>`,
                  )}
                </optgroup>
              `,
            )}
          </select>
        </div>

        <div class="fp-form-row">
          <label class="fp-search-label" for=${toSelectId}>Destination</label>
          <select
            id=${toSelectId}
            class="fp-select"
            .value=${this.toId}
            @change=${(e: Event) => {
              this.toId = (e.target as HTMLSelectElement).value;
            }}
          >
            <option value="">Choose a destination…</option>
            ${data.floors.map(
              (f) => html`
                <optgroup label=${f.label}>
                  ${f.locations.map(
                    (l) =>
                      html`<option value=${l.id} ?selected=${l.id === this.toId}>
                        ${l.name}
                      </option>`,
                  )}
                </optgroup>
              `,
            )}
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
          ${
            this.activeRoute
              ? html`<button type="button" class="fp-btn" @click=${this.clearRoute}>Clear</button>`
              : nothing
          }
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
                      if (val) this.showTour(val);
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
          this.activeRoute
            ? html`
                <div>
                  <div style="font-weight:700; margin-bottom:0.375rem">
                    ${this.activeRoute.title}
                  </div>
                  <ol class="fp-steps">
                    ${this.activeRoute.steps.map(
                      (step, idx) => html`
                        <li>
                          <button
                            type="button"
                            class="fp-step-btn ${idx === this.activeStepIndex ? 'is-active' : ''}"
                            @click=${() => this.onStepClick(step, idx)}
                          >
                            ${step.instruction}
                            ${
                              step.kind === 'transition' && step.toFloorId
                                ? html`<div class="fp-muted">
                                    Switch to
                                    ${
                                      data.floors.find((f) => f.id === step.toFloorId)?.label ??
                                      step.toFloorId
                                    }
                                  </div>`
                                : nothing
                            }
                          </button>
                        </li>
                      `,
                    )}
                  </ol>
                </div>
              `
            : nothing
        }
      </div>
    `;
  }

  protected override render() {
    const data = this.effectiveData;
    if (this.loadError) {
      return html`<div class="fp-error" role="alert">
        Could not load floorplan: ${this.loadError}
      </div>`;
    }
    if (!data?.floors.length) {
      return html`
        <div class="fp-card">
          <p class="fp-muted" style="margin:0">No floorplan floors are available yet.</p>
          ${this.lightDom ? nothing : html`<slot hidden></slot>`}
        </div>
      `;
    }

    const activeFloor = this.activeFloor!;
    const searchId = `${this.uid}-search`;
    const panelId = `${this.uid}-panel`;
    const groups = this.availableFilterGroups;
    const titleText = normalize(this.label || data.building) || DEFAULT_LABEL;
    const northAngle = activeFloor.northAngle === undefined ? 0 : activeFloor.northAngle;

    return html`
      <div class="fp-shell">
        <button
          type="button"
          class="fp-skip"
          @click=${() => {
            if (!this.hideDirectory) this.activeTab = 'spaces';
            this.updateComplete.then(() => {
              const target = this.renderRoot.querySelector<HTMLElement>(`#${panelId}`);
              target?.focus();
            });
          }}
        >
          Skip floorplan map, go to directory
        </button>

        <div class="fp-header" part="header">
          <div class="fp-title-group">
            <div class="fp-heading" role="heading" aria-level=${this.level}>${titleText}</div>
            ${data.subtitle ? html`<p class="fp-subtitle">${data.subtitle}</p>` : nothing}
          </div>

          ${
            data.floors.length > 1
              ? html`
                  <div class="fp-floors" role="group" aria-label="Floors">
                    <button
                      type="button"
                      class="fp-view-btn"
                      aria-pressed=${this.view === 'overview' ? 'true' : 'false'}
                      @click=${this.onOverviewClick}
                    >
                      3D Stack
                    </button>
                    ${data.floors.map(
                      (f, i) => html`
                        <button
                          type="button"
                          class="fp-floor-btn"
                          aria-pressed=${this.view === 'floor' && f.id === activeFloor.id ? 'true' : 'false'}
                          @click=${() => this.onFloorClick(f, i)}
                        >
                          ${f.shortLabel || f.label}
                        </button>
                      `,
                    )}
                  </div>
                `
              : nothing
          }
        </div>

        ${
          this.hideSearch
            ? nothing
            : html`
                <div class="fp-search-row">
                  <div class="fp-search-field">
                    <label class="fp-search-label" for=${searchId}>
                      Find room, space, resource, or call number
                    </label>
                    <div class="fp-search-input-wrap">
                      <input
                        id=${searchId}
                        class="fp-search-input"
                        type="search"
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
                </div>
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
                ${this.renderCallNumberBanner()}
              `
        }

        <div class="fp-body">
          <div
            class="fp-stage ${this.view === 'overview' && data.floors.length > 1 ? 'is-overview' : ''}"
            part="stage"
          >
            ${
              this.view === 'overview' && data.floors.length > 1
                ? this.renderOverview(data, titleText)
                : html`
                    <div class="fp-stage-top">
                      <div style="display:flex; flex-wrap:wrap; gap:0.375rem;">
                        <span class="fp-pill">${activeFloor.label}</span>
                        ${
                          activeFloor.note
                            ? html`<span class="fp-pill">${activeFloor.note}</span>`
                            : nothing
                        }
                      </div>
                      ${
                        northAngle !== null
                          ? html`
                              <span
                                class="fp-pill"
                                aria-label=${`North orientation ${northAngle} degrees`}
                              >
                                <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
                                  <g transform=${`rotate(${northAngle} 8 8)`}>
                                    <path d="M8 2L11 11L8 9L5 11Z" fill="currentColor" />
                                  </g>
                                </svg>
                                N
                              </span>
                            `
                          : nothing
                      }
                    </div>

                    <div
                      class="fp-viewport ${this.zoom > 1 ? 'is-zoomed' : ''} ${
                        this.dragging ? 'is-dragging' : ''
                      }"
                      tabindex="0"
                      role="region"
                      aria-label=${`${titleText} — ${activeFloor.label}. Use + and − to zoom, arrows to pan when zoomed.`}
                      @keydown=${this.onViewportKeyDown}
                      @wheel=${this.onViewportWheel}
                      @pointerdown=${this.onPointerDown}
                      @pointermove=${this.onPointerMove}
                      @pointerup=${this.onPointerUp}
                      @pointercancel=${this.onPointerUp}
                      @dblclick=${() =>
                        this.setZoom(this.zoom >= MAX_ZOOM ? 1 : this.zoom * 1.6, true)}
                    >
                      ${this.renderSvg(activeFloor)}
                    </div>

                    <div class="fp-zoom" role="group" aria-label="Map zoom controls">
                      <button
                        type="button"
                        aria-label="Zoom in"
                        ?disabled=${this.zoom >= MAX_ZOOM}
                        @click=${() => this.setZoom(this.zoom * 1.4, true)}
                      >
                        +
                      </button>
                      <button
                        type="button"
                        aria-label="Zoom out"
                        ?disabled=${this.zoom <= MIN_ZOOM}
                        @click=${() => this.setZoom(this.zoom / 1.4, true)}
                      >
                        −
                      </button>
                      <button
                        type="button"
                        aria-label="Reset zoom"
                        ?disabled=${this.zoom === 1 && this.panX === 0 && this.panY === 0}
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
                  `
            }
          </div>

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
                        Spaces (${this.filteredLocations.length})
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
        </div>

        <div class="visually-hidden" role="status" aria-live="polite">${this.announcement}</div>
        ${this.lightDom ? nothing : html`<slot hidden></slot>`}
      </div>
    `;
  }
}
