import { css, html, nothing, svg, unsafeCSS, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import { trackEvent } from '../../base/analytics.js';
import { UvalibElement } from '../../base/UvalibElement.js';
import { precedingHeadingLevel } from '../../base/heading-level.js';
import { installLightDomStyles } from '../../base/light-dom-styles.js';
import { accessible } from '../../styles/accessible.js';
import {
  addDays,
  clock,
  wallMinutes,
  dateInNewYork,
  duration,
  fullDate,
  isoInNewYork,
  longDate,
  parseInstant,
  shortClock,
  zoneName,
} from './slot-time.js';

/** A slot's state: free to book, unreported, already taken, or not allowed (outside hours, over a limit). */
export type TimeSlotStatus = 'free' | 'taken' | 'unknown' | 'not-allowed';

/** One bookable time on one item. */
export interface TimeSlot {
  /**
   * ISO 8601 start. With `Z` or an offset it is that instant; without one it is a time in
   * New York (America/New_York), whatever the visitor's own zone.
   */
  start: string;
  /** ISO 8601 end, read like `start`. Default: `start` plus the rules' `slotMinutes`. */
  end?: string;
  /** `free`, `unknown`, `taken` or `not-allowed`; anything else is read as `not-allowed`. */
  status: TimeSlotStatus;
  /** Context for an unavailable or unknown time, shown in words (`Outside opening hours`). Never a person's name. */
  reason?: string;
}

/** A row: a space, a piece of equipment, an appointment type. */
export interface TimeSlotItem {
  /** Handed back in `change`. */
  id: string;
  /** The row header (`Room 314`). */
  name: string;
  /** A second line (`Seats 6, screen`). */
  details?: string;
  slots: TimeSlot[];
}

/** The booking rules, in minutes. */
export interface TimeSlotRules {
  /** One slot's length (default 30). */
  slotMinutes?: number;
  /** The shortest booking (default one slot). */
  minMinutes?: number;
  /** The longest booking (default: no limit). */
  maxMinutes?: number;
}

/** The chosen run of slots: start and end as ISO 8601 with New York's offset. */
export interface TimeSlotSelection {
  itemId: string;
  start: string;
  end: string;
  minutes: number;
}

/** `change`'s detail. */
export interface TimeSlotsChangeDetail {
  selection: TimeSlotSelection | null;
}

/** The valid selection requested for review, before the host confirms anything. */
export interface TimeSlotsReviewDetail {
  selection: TimeSlotSelection;
}

/** `uvalib-time-slots-day`'s detail. */
export interface TimeSlotsDayDetail {
  /** The day now shown, `YYYY-MM-DD` in New York. */
  date: string;
  direction: 'next' | 'previous';
  /** Whether the data has slots for it; false asks the app to supply them. */
  available: boolean;
}

type Status = TimeSlotStatus;

/** A slot as laid out: one per item per column, filled in where the item has none. */
interface Cell {
  status: Status;
  reason: string;
  start: number;
  end: number;
  /** For list view: the first cell of a run of unavailable cells with the same state and reason. */
  runStart: boolean;
  /** For a run start: the end of its run. */
  runEnd: number;
}

interface Row {
  item: TimeSlotItem;
  cells: Cell[];
}

interface Day {
  date: string;
  columns: number[];
  rows: Row[];
}

interface Range {
  itemId: string;
  start: number;
  end: number;
}

interface Parsed {
  item: TimeSlotItem;
  slots: { start: number; end: number; status: Status; reason: string }[];
}

const TAG = 'uvalib-time-slots';
/** The analytics debounce: one `select` event a second after the last change. */
export const timeSlotsTiming = { analytics: 1000 };
let uid = 0;

/** List view below this width of the element's own box (the theme's small breakpoint). */
const NARROW = '36rem';

/**
 * Kept with `no-style`: the grid's scrolling, sticky item column and 44px cells, the list view
 * (a container query on the element's own width, or `view`), and the hidden text. `host` is
 * `:host` or the tag. `--uvalib-time-slots-view` on the grid tells the script which view is on.
 */
const structuralRules = (host: string) => {
  const hostIs = (sel: string) => (host === ':host' ? `:host(${sel})` : `${host}${sel}`);
  const list = (scope: string) => `
    ${scope} .ts-grid { --uvalib-time-slots-view: list; display: block; inline-size: 100%; }
    ${scope} .ts-scroll { overflow: visible; }
    ${scope} .ts-grid > thead { display: none; }
    ${scope} .ts-grid > tbody { display: block; }
    ${scope} .ts-row { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: stretch; }
    ${scope} .ts-item { position: static; display: block; flex: 1 0 100%; inline-size: auto; max-inline-size: none; }
    ${scope} .ts-slot { display: inline-flex; align-items: center; gap: 0.375rem; min-block-size: 44px; min-inline-size: 44px; box-sizing: border-box; }
    ${scope} .ts-slot.ts-free { min-inline-size: 5.5rem; justify-content: center; }
    ${scope} .ts-slot:not(.ts-choice):not(.ts-run-start) { display: none; }
    ${scope} .ts-slot:not(.ts-choice) .ts-one { display: none; }
    ${scope} .ts-slot.ts-run-start .ts-run { display: inline; }
    ${scope} .ts-slot.ts-free .ts-time { position: static; inline-size: auto; block-size: auto; margin: 0; overflow: visible; clip: auto; white-space: nowrap; }
  `;
  return `
  ${host} { display: block; container-type: inline-size; max-inline-size: 100%; }
  ${hostIs('[loading]')} { min-block-size: var(--uvalib-time-slots-min-height, 0); }
  ${host} .ts-matrix { table-layout: fixed; inline-size: 100%; border-collapse: collapse; }
  ${host} .ts-overview { overflow-wrap: anywhere; }
  ${host} .ts-overview button { box-sizing: border-box; min-inline-size: 44px; min-block-size: 44px; max-inline-size: 100%; padding: 2px; white-space: normal; overflow-wrap: anywhere; }
  ${host} .ts-days { display: none; }
  @container (width < 35rem) {
    ${host} .ts-matrix { display: none; }
    ${host} .ts-days { display: block; }
  }
  ${host} .ts-header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem; }
  ${host} .ts-heading { flex: 1 1 12rem; text-align: center; }
  ${host} .ts-header button, ${host} .ts-clear { min-block-size: 44px; min-inline-size: 44px; }
  ${host} .ts-scroll { min-inline-size: 0; max-inline-size: 100%; overflow-x: auto; scroll-padding-inline-start: var(--uvalib-time-slots-item-width, 9rem); }
  ${host} .ts-grid { --uvalib-time-slots-view: grid; border-collapse: collapse; }
  ${host} .ts-item {
    position: sticky;
    inset-inline-start: 0;
    z-index: 1;
    box-sizing: border-box;
    inline-size: var(--uvalib-time-slots-item-width, 9rem);
    min-inline-size: var(--uvalib-time-slots-item-width, 9rem);
    max-inline-size: var(--uvalib-time-slots-item-width, 9rem);
    overflow-wrap: anywhere;
  }
  ${host} .ts-slot { box-sizing: border-box; min-inline-size: 3rem; block-size: 44px; cursor: pointer; }
  ${host} .ts-slot[aria-disabled='true'] { cursor: not-allowed; }
  ${hostIs('[readonly]')} .ts-slot { cursor: default; }
  ${host} .ts-run { display: none; }
  ${host} .ts-legend { display: flex; flex-wrap: wrap; gap: 0.25rem 1rem; margin: 0; padding: 0; list-style: none; }
  ${host} .ts-legend li { display: inline-flex; align-items: center; gap: 0.375rem; }
  ${host} .visually-hidden, ${host} .ts-one > *, ${host} .ts-time {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: -1px;
    padding: 0;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }
  /* Every cell holds its hidden text, so none of it escapes the scrolling box. */
  ${host} .ts-grid :is(th, td):not(.ts-item) { position: relative; }
  ${host} [hidden] { display: none !important; }
  @container (width < ${NARROW}) {
    ${list(hostIs(':not([view=grid])'))}
  }
  ${list(hostIs('[view=list]'))}
`;
};
const shadowStructure = unsafeCSS(structuralRules(':host'));

const BORDER = unsafeCSS('var(--uva-color-table-border, var(--uva-color-border, #dadada))');
const ACCENT = unsafeCSS('var(--uva-color-accent-bg, var(--uva-brand-blue, #232d4b))');
const ON_ACCENT = unsafeCSS('var(--uva-color-on-accent, #ffffff)');
const MUTED = unsafeCSS('var(--uva-color-text-muted, #4b5563)');
const RAISED = unsafeCSS('var(--uva-color-surface-raised, #ffffff)');
const SURFACE = unsafeCSS('var(--uva-color-surface, #ffffff)');
const TRACK = unsafeCSS('var(--uva-color-track, #e5e7eb)');
const LINK = unsafeCSS('var(--uva-color-link, var(--uva-brand-blue, #232d4b))');
const CONTROL = unsafeCSS('var(--uva-color-control-border, var(--uva-grey, #808080))');

const ICON = {
  selected: svg`<path d="M3 8.5l3.5 3.5L13 4.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`,
  unknown: svg`<path d="M5 5a3 3 0 1 1 4 2.8Q8 8.2 8 10M8 13v.1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,
  taken: svg`<path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,
  'not-allowed': svg`<path d="M4 8h8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,
  free: svg`<circle cx="8" cy="8" r="4" fill="none" stroke="currentColor" stroke-width="2"/>`,
};
const icon = (kind: keyof typeof ICON) =>
  html`<svg
    class="ts-icon"
    viewBox="0 0 16 16"
    width="16"
    height="16"
    aria-hidden="true"
    focusable="false"
  >
    ${ICON[kind]}
  </svg>`;

const WORD: Record<Status | 'selected', string> = {
  free: 'free',
  unknown: 'availability unknown',
  taken: 'taken',
  'not-allowed': 'not available',
  selected: 'selected',
};
const LEGEND: [keyof typeof ICON, string][] = [
  ['free', 'Free'],
  ['selected', 'Selected'],
  ['unknown', 'Availability unknown'],
  ['taken', 'Taken'],
  ['not-allowed', 'Not available'],
];

const positive = (n: unknown): number | undefined =>
  typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : undefined;
const text = (s: unknown): string => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim() : '');

/**
 * A booking availability grid: rows are spaces, equipment or appointment types, columns the
 * day's time slots, each slot free, unknown, taken or not available (outside opening hours, over the
 * person's limits), in words as well as by look. The visitor chooses a run of consecutive free
 * slots on one row, from the rules' minimum to their maximum length; the element reports it in
 * `change` (item id, start, end) and the app confirms the booking. Data comes in as properties
 * (`items`, `rules`); the element makes no requests. Times are shown in America/New_York.
 *
 * Choosing: activate (click, Enter or Space) a free slot to start there (at the minimum
 * length), then a later slot on the same row to set the end; any other slot starts again.
 * Shift with Left or Right (or Shift+click) moves the end; Escape or the Clear button clears.
 * The status line under the grid says what is selected, and why a slot cannot be.
 *
 * Keyboard: the grid is one tab stop (an ARIA data grid with a roving tabindex). Arrow keys
 * move between slots and rows, Home and End to the row's first and last slot, Ctrl+Home and
 * Ctrl+End to the grid's, Page Up and Page Down to the previous and next day.
 *
 * Days: slots are grouped by their New York date and one day is shown (`date`, by default the
 * first). With more than one day, or `request-days`, Previous day and Next day buttons appear.
 * With `request-days`, moving to a day the data does not have fires `uvalib-time-slots-day`
 * with `available: false`: set `loading`, then `items` with that day's slots.
 *
 * Narrow (the element under 36rem wide, a container query, or `view="list"`): a compact list,
 * each row's name above its free times as 44px buttons, with each run of unavailable slots
 * as one line in words (`9am to 11am: taken`). `view="grid"` keeps the grid at any width.
 *
 * @tagname uvalib-time-slots
 * @fires uvalib-availability-select - Summary drill-down request with `{ itemId, date }`. Bubbles, composed and cancelable. The host opens the day.
 * @fires uvalib-time-slots-review - Explicit Review selection activation. Detail is `{ selection }` for the current valid range. Bubbles and is composed. The host handles review and booking.
 * @fires change - The visitor changed the selection (chose, moved the end, cleared). `detail` is `{ selection }`: `{ itemId, start, end, minutes }` (ISO 8601 with New York's offset) or null. Not fired when the app sets `selection` or `items`. Bubbles and is composed.
 * @fires uvalib-time-slots-before-day - Before day navigation, with the proposed `{ date, direction, available }`. Cancel synchronously to keep the current grid and focus while loading. Set items and date on success. Bubbles and is composed.
 * @fires uvalib-time-slots-day - The visitor moved to another day (the buttons, Page Up or Page Down). `detail` is `{ date, direction, available }` (`available` false: the data has no slots for it, so supply them). Bubbles and is composed.
 * @fires uvalib-analytics-event - For `<site-analytics>`: `['uvalib-time-slots', 'select', 'grid' | 'list', <minutes>]` a second after the visitor's last change to a selection, `['uvalib-time-slots', 'clear']` when they clear it, and `['uvalib-time-slots', 'day-change', 'next' | 'previous']`. Never an item's name or id, a reason or a time. Bubbles and is composed.
 * @csspart grid - The table (`role="grid"`).
 * @csspart slot - Each slot cell.
 * @csspart status - The status line under the grid.
 * @cssprop [--uvalib-time-slots-item-width=9rem] - The item column's width in the grid view.
 * @cssprop [--uvalib-time-slots-min-height=0] - Height held before the element upgrades (base.css).
 * @cssprop --uva-color-table-border - Dark-mode role token: cell borders (else `--uva-color-border`, #dadada).
 * @cssprop --uva-color-surface-raised - Dark-mode role token: free slots and buttons (else #fff).
 * @cssprop --uva-color-track - Dark-mode role token: taken slots (else #e5e7eb).
 * @cssprop --uva-color-accent-bg - Dark-mode role token: selected slots (else `--uva-brand-blue`).
 * @cssprop --uva-color-on-accent - Dark-mode role token: the selected slots' mark (else #fff).
 * @cssprop --uva-color-text-muted - Dark-mode role token: marks, notes and the unavailable runs (else #4b5563).
 * @cssprop --uva-color-link - Dark-mode role token: heading and day buttons (else `--uva-brand-blue`).
 * @cssprop --uva-color-focus - Dark-mode role token: focus ring (else `--uva-brand-orange`).
 */
export class UvalibTimeSlots extends UvalibElement {
  static styles = [
    accessible,
    shadowStructure,
    css`
      .ts-header {
        margin-block-end: 0.5rem;
      }
      .ts-matrix th,
      .ts-matrix td,
      .ts-days li {
        border-block-end: 1px solid ${BORDER};
        padding: 0.25rem;
        text-align: start;
      }
      .ts-matrix caption {
        font-weight: bold;
      }
      .ts-days ul {
        list-style: none;
        padding: 0;
      }
      .ts-days li {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem;
      }
      .ts-overview button {
        font: inherit;
        color: ${LINK};
        background: ${RAISED};
        border: 0;
        cursor: pointer;
        text-decoration: underline;
      }
      .ts-days [role='tab'] {
        padding-inline: 0.5rem;
      }
      .ts-days [aria-selected='true'] {
        color: ${ON_ACCENT};
        background: ${ACCENT};
        font-weight: bold;
        border-block-end: 3px solid currentColor;
      }
      .ts-heading {
        font-size: 1.25rem;
        font-weight: bold;
        color: ${LINK};
        text-wrap: balance;
      }
      .uvalib-button {
        font: inherit;
        padding: 0.4rem 0.9rem;
        border: 1px solid ${LINK};
        border-radius: 0.3rem;
        background: ${RAISED};
        color: ${LINK};
        cursor: pointer;
      }
      .uvalib-button[aria-disabled='true'] {
        border-color: ${CONTROL};
        color: ${MUTED};
        cursor: not-allowed;
      }
      .ts-note,
      .ts-hint {
        margin: 0 0 0.5rem;
        color: ${MUTED};
        text-align: center;
      }
      .ts-hint {
        text-align: start;
        color: inherit;
      }
      .ts-legend {
        margin-block-end: 0.75rem;
        font-size: 0.875rem;
      }
      .ts-swatch {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        inline-size: 1.25rem;
        block-size: 1.25rem;
        border: 1px solid ${CONTROL};
      }
      .ts-grid {
        margin-block: 0;
      }
      .ts-grid th,
      .ts-grid td {
        padding: 0;
        border: 1px solid ${BORDER};
        text-align: center;
        vertical-align: middle;
      }
      .ts-grid thead th {
        padding: 0.25rem;
        font-size: 0.875rem;
        font-weight: bold;
        white-space: nowrap;
      }
      .ts-item {
        padding: 0.25rem 0.5rem;
        text-align: start;
        background: ${SURFACE};
      }
      .ts-grid tbody .ts-item {
        font-weight: bold;
      }
      .ts-details {
        display: block;
        font-weight: normal;
        font-size: 0.875rem;
        color: ${MUTED};
      }
      .ts-slot {
        background: ${RAISED};
      }
      .ts-slot:hover:not([aria-disabled='true']) {
        background: ${TRACK};
      }
      .ts-icon {
        display: inline-block;
        vertical-align: middle;
      }
      .ts-taken,
      .ts-swatch.ts-taken {
        color: ${MUTED};
        background: repeating-linear-gradient(135deg, ${TRACK} 0 4px, transparent 4px 8px);
        background-color: ${RAISED};
      }
      .ts-not-allowed,
      .ts-swatch.ts-not-allowed {
        color: ${MUTED};
        background: ${TRACK};
      }
      .ts-slot.ts-free,
      .ts-swatch.ts-free {
        color: ${LINK};
        background: ${RAISED};
      }
      .ts-slot[aria-selected='true'],
      .ts-slot[aria-selected='true']:hover,
      .ts-swatch.ts-selected {
        background: ${ACCENT};
        color: ${ON_ACCENT};
      }
      .ts-slot:focus-visible {
        outline: 3px solid var(--uva-color-focus, var(--uva-brand-orange, #e57200));
        outline-offset: -3px;
      }
      /* On a selected slot the ring is set off from the fill by a band of the mark's colour,
         so it stands out in dark mode too (orange beside light blue alone is too faint). */
      .ts-slot[aria-selected='true']:focus-visible {
        box-shadow: inset 0 0 0 5px ${ON_ACCENT};
      }
      .ts-status {
        margin-block: 0.75rem 0;
        min-block-size: 1.5em;
      }
      .ts-status-line {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.5rem 1rem;
      }
      .ts-message {
        font-weight: bold;
      }
      .ts-empty {
        margin: 0.5rem 0;
        color: ${MUTED};
      }
      @container (width < ${unsafeCSS(NARROW)}) {
        :host(:not([view='grid'])) .ts-row {
          padding-block: 0.75rem;
          border-block-end: 1px solid ${BORDER};
        }
        :host(:not([view='grid'])) .ts-grid .ts-item,
        :host(:not([view='grid'])) .ts-grid .ts-slot {
          border: 0;
        }
        :host(:not([view='grid'])) .ts-grid .ts-item {
          padding: 0;
          background: none;
        }
        :host(:not([view='grid'])) .ts-grid .ts-slot {
          padding-inline: 0.75rem;
          border: 1px solid ${CONTROL};
          border-radius: 0.3rem;
        }
        :host(:not([view='grid'])) .ts-grid .ts-slot.ts-run-start {
          border-style: dashed;
          background: none;
          color: ${MUTED};
          cursor: default;
          text-align: start;
        }
      }
      :host([view='list']) .ts-row {
        padding-block: 0.75rem;
        border-block-end: 1px solid ${BORDER};
      }
      :host([view='list']) .ts-grid .ts-item {
        padding: 0;
        border: 0;
        background: none;
      }
      :host([view='list']) .ts-grid .ts-slot {
        padding-inline: 0.75rem;
        border: 1px solid ${CONTROL};
        border-radius: 0.3rem;
      }
      :host([view='list']) .ts-grid .ts-slot.ts-run-start {
        border-style: dashed;
        background: none;
        color: ${MUTED};
        cursor: default;
        text-align: start;
      }
      @media (forced-colors: active) {
        .ts-grid th,
        .ts-grid td,
        .ts-swatch {
          border-color: CanvasText;
        }
        .ts-unknown,
        .ts-taken,
        .ts-not-allowed {
          color: GrayText;
        }
        .ts-slot[aria-selected='true'],
        .ts-swatch.ts-selected {
          forced-color-adjust: none;
          background: Highlight;
          color: HighlightText;
        }
        .uvalib-button[aria-disabled='true'] {
          color: GrayText;
          border-color: GrayText;
        }
      }
    `,
  ];

  /** The rows, each with its slots (see `TimeSlotItem`). Property only. */
  @property({ attribute: false }) items: TimeSlotItem[] = [];

  /** `{ slotMinutes, minMinutes, maxMinutes }`. Property only. */
  @property({ attribute: false }) rules: TimeSlotRules = {};

  /** The day shown, `YYYY-MM-DD` in New York. Default: the first day in the data. */
  @property({ type: String, reflect: true }) date = '';

  /** The grid's name, before the day (default `Availability`). */
  @property({ type: String }) label = 'Availability';

  /** The header of the row-name column (default `Space`). */
  @property({ type: String, attribute: 'item-label' }) itemLabel = 'Space';

  /** `auto` (default: list under 36rem of the element's width), `grid`, `list` or `summary` for several days. */
  @property({ type: String, reflect: true }) view: 'auto' | 'grid' | 'list' | 'summary' = 'auto';

  /** Additional YYYY-MM-DD dates to include in the summary even when no slots were supplied. */
  @property({ attribute: false }) summaryDates: string[] = [];
  @state() private summaryDay = '';

  /** Browse without choosing times. In list view, contiguous free times are grouped. */
  @property({ type: Boolean, attribute: 'readonly', reflect: true }) readOnly = false;

  /** Hide the Eastern Time note and booking hint when the host supplies that context. */
  @property({ type: Boolean }) compact = false;

  /** Previous day and Next day are always on; a day without data fires `uvalib-time-slots-day`. */
  @property({ type: Boolean, attribute: 'request-days' }) requestDays = false;

  /** Offer a Review selection button for a valid selection on the displayed day. */
  @property({ type: Boolean, attribute: 'review-action' }) reviewAction = false;

  /** The app is loading slots: the grid is busy and says “Loading times…”. */
  @property({ type: Boolean, reflect: true }) loading = false;

  /** `aria-level` (1–6) of the day heading. Default: one below the heading before the element, or 2. */
  @property({ type: Number, attribute: 'heading-level' }) headingLevel?: number;

  @state() private range: Range | null = null;
  /** The selection was just started: the next activation on its row may set the end. */
  @state() private open = false;
  @state() private active = { row: 0, col: 0 };
  @state() private message = '';
  /** The live region's text: set only for the visitor's own actions (never on render or by the app). */
  @state() private announcement = '';
  /** Announce the message and summary after this update. */
  private announceNext = false;
  @state() private listView = false;
  @state() private inferredLevel = 2;

  private readonly uid = `${TAG}-${++uid}`;
  private parsed: Parsed[] = [];
  private days: string[] = [];
  private dayView?: Day;
  private resize?: ResizeObserver;
  private analyticsTimer?: ReturnType<typeof setTimeout>;
  /** Focus the active cell after the next render. */
  private focusAfter = false;
  private focusHeading = false;
  private focusing = false;
  /** A focused slot the layout hid: the browser dropped its focus (#147). */
  private hiddenSlotLostFocus = false;
  private announceTimer?: ReturnType<typeof setTimeout>;
  /** The day's zone names in order: two on the days the clocks change. */
  private zones: string[] = [];
  private lastGrid: Element | null = null;

  /** A time, with its zone on a day the clocks change (1:30am comes twice in November). */
  private t(at: number): string {
    return this.zones.length > 1 ? `${clock(at)} ${zoneName(at)}` : clock(at);
  }
  private span(a: number, b: number): string {
    return `${this.t(a)} to ${this.t(b)}`;
  }

  /** The chosen run of slots, or null. Setting it (`{ itemId, start, end }`) does not fire `change`. */
  get selection(): TimeSlotSelection | null {
    const r = this.range;
    return r
      ? {
          itemId: r.itemId,
          start: isoInNewYork(r.start),
          end: isoInNewYork(r.end),
          minutes: Math.round((r.end - r.start) / 60000),
        }
      : null;
  }
  set selection(value: { itemId: string; start: string; end: string } | null | undefined) {
    const start = parseInstant(value?.start);
    const end = parseInstant(value?.end);
    this.range =
      value && typeof value.itemId === 'string' && start < end
        ? { itemId: value.itemId, start, end }
        : null;
    this.open = false;
  }

  /** Clear the selection (no `change` event). */
  clearSelection(): void {
    this.range = null;
    this.open = false;
  }

  protected override createRenderRoot(): HTMLElement | DocumentFragment {
    const root = super.createRenderRoot();
    if (root instanceof ShadowRoot && this.noStyle) {
      const sheet = shadowStructure.styleSheet;
      if (sheet) root.adoptedStyleSheets = [sheet];
    }
    return root;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    const above = precedingHeadingLevel(this);
    this.inferredLevel = above === null ? 2 : Math.min(above + 1, 6);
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
    if (typeof ResizeObserver !== 'undefined') {
      this.resize ??= new ResizeObserver(() => this.readView());
      this.resize.observe(this);
    }
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.resize?.disconnect();
    this.flushAnalytics();
    clearTimeout(this.announceTimer);
  }

  /** Which view the CSS chose (the container query or `view`). */
  private readView() {
    const grid = this.renderRoot.querySelector('.ts-grid');
    if (!grid) return;
    const list =
      getComputedStyle(grid).getPropertyValue('--uvalib-time-slots-view').trim() === 'list';
    if (list === this.listView) return;
    this.listView = list;
    // The focused slot may be one the list hides: keep focus on the one that stands for it.
    // Focus on a control (Review selection, the day buttons) stays where it is (#147).
    // A hidden slot has usually lost focus before this runs.
    const lost =
      this.hiddenSlotLostFocus &&
      (!document.activeElement || document.activeElement === document.body);
    this.hiddenSlotLostFocus = false;
    if (this.focusedSlot() || lost) this.focusAfter = true;
  }

  // --- data ------------------------------------------------------------------------------

  private get slotMinutes(): number {
    return positive(this.rules?.slotMinutes) ?? 30;
  }
  private get minMinutes(): number {
    return positive(this.rules?.minMinutes) ?? this.slotMinutes;
  }
  private get maxMinutes(): number {
    return positive(this.rules?.maxMinutes) ?? Infinity;
  }

  private parse() {
    const slotMs = this.slotMinutes * 60000;
    const items = Array.isArray(this.items) ? this.items : [];
    const days = new Set<string>();
    this.parsed = items
      .filter((it) => it && typeof it.id === 'string')
      .map((item) => {
        const slots = (Array.isArray(item.slots) ? item.slots : [])
          .map((s) => {
            const start = parseInstant(s?.start);
            const given = parseInstant(s?.end);
            const end = s?.end === undefined ? start + slotMs : given;
            const status: Status =
              s?.status === 'free' || s?.status === 'taken' || s?.status === 'unknown'
                ? s.status
                : 'not-allowed';
            return end > start
              ? { start, end, status, reason: text(s?.reason) }
              : {
                  start,
                  end: start + slotMs,
                  status: 'not-allowed' as const,
                  reason: text(s?.reason),
                };
          })
          .filter((s) => Number.isFinite(s.start))
          .sort((a, b) => a.start - b.start);
        for (const s of slots) days.add(dateInNewYork(s.start));
        return { item, slots };
      });
    this.days = [...days].sort();
  }

  private get shownDate(): string {
    return this.date || this.days[0] || '';
  }

  private buildDay(date: string): Day {
    const slotMs = this.slotMinutes * 60000;
    const onDay = this.parsed.map((p) => ({
      item: p.item,
      slots: p.slots.filter((s) => dateInNewYork(s.start) === date),
    }));
    const columns = [...new Set(onDay.flatMap((p) => p.slots.map((s) => s.start)))].sort(
      (a, b) => a - b,
    );
    const rows = onDay.map(({ item, slots }) => {
      const at = new Map(slots.map((s) => [s.start, s]));
      const cells: Cell[] = columns.map((col) => {
        const s = at.get(col);
        return s
          ? { ...s, runStart: false, runEnd: s.end }
          : {
              start: col,
              end: col + slotMs,
              status: 'not-allowed',
              reason: 'not offered',
              runStart: false,
              runEnd: col + slotMs,
            };
      });
      // Runs of non-interactive cells with the same state and reason, for the list view.
      let start: Cell | undefined;
      cells.forEach((c, i) => {
        const prev = cells[i - 1];
        const same =
          prev &&
          start &&
          prev.status === c.status &&
          prev.reason === c.reason &&
          prev.end === c.start;
        if (!this.readOnly && c.status === 'free') start = undefined;
        else if (same) start!.runEnd = c.end;
        else {
          start = c;
          c.runStart = true;
          c.runEnd = c.end;
        }
      });
      return { item, cells };
    });
    return { date, columns, rows: rows.filter((r) => r.cells.length) };
  }

  protected override willUpdate(changed: PropertyValues<this>) {
    if (changed.has('items') || changed.has('rules')) {
      this.parse();
      // New data may make the selection impossible: it is dropped (no event: the app changed it).
      if (this.range && !this.rangeStillFree(this.range)) {
        this.clearSelection();
        this.message = '';
      }
    }
    if (this.view === 'summary') {
      if (changed.has('date')) this.summaryDay = '';
      return;
    }
    this.dayView = this.buildDay(this.shownDate);
    this.zones = [...new Set(this.dayView.columns.map(zoneName))];
    const rows = this.dayView.rows;
    const row = Math.min(this.active.row, Math.max(rows.length - 1, 0));
    const col = Math.min(this.active.col, Math.max((rows[row]?.cells.length ?? 1) - 1, 0));
    if (row !== this.active.row || col !== this.active.col) this.active = { row, col };
    if (this.announceNext) {
      this.announceNext = false;
      const text = [this.message, this.summary()].filter(Boolean).join(' ');
      // The same words again (a second refusal) still change the region, so they are read.
      const next = text === this.announcement ? `${text}\u00a0` : text;
      // After a focus move, a moment later: the focused slot is read first, then this.
      clearTimeout(this.announceTimer);
      if (this.focusAfter || this.focusHeading)
        this.announceTimer = setTimeout(() => (this.announcement = next), 150);
      else this.announcement = next;
    }
  }

  private rangeStillFree(r: Range): boolean {
    const p = this.parsed.find((x) => x.item.id === r.itemId);
    if (!p) return false;
    const inside = p.slots.filter((s) => s.start >= r.start && s.end <= r.end);
    if (!inside.length || inside[0]!.start !== r.start || inside.at(-1)!.end !== r.end)
      return false;
    return inside.every(
      (s, i) => s.status === 'free' && (i === 0 || inside[i - 1]!.end === s.start),
    );
  }

  // --- navigation ------------------------------------------------------------------------

  /** In list view, the cell that stands for column `c` (a free cell, or its run's start). */
  private rep(row: Row, c: number): number {
    if (!this.listView) return c;
    let i = c;
    while (i > 0 && (this.readOnly || row.cells[i]!.status !== 'free') && !row.cells[i]!.runStart)
      i--;
    return i;
  }

  private navigable(row: Row): number[] {
    return row.cells
      .map((c, i) =>
        !this.listView || (!this.readOnly && c.status === 'free') || c.runStart ? i : -1,
      )
      .filter((i) => i >= 0);
  }

  private cellEl(row: number, col: number): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(
      `.ts-slot[data-row="${row}"][data-col="${col}"]`,
    );
  }

  private moveTo(row: number, col: number) {
    this.active = { row, col };
    if (!this.announceNext) this.message = '';
    this.focusAfter = true;
  }

  protected override updated(changed: PropertyValues<this>) {
    // The view is known once the new styles apply; read it after this update.
    const grid = this.renderRoot.querySelector('.ts-grid');
    if (changed.has('readOnly') && this.listView && this.focusedSlot()) this.focusAfter = true;
    if (changed.has('view') || grid !== this.lastGrid) {
      this.lastGrid = grid;
      void this.updateComplete.then(() => this.readView());
    }
    if (this.focusAfter) {
      this.focusAfter = false;
      const row = this.dayView?.rows[this.active.row];
      const cell = row && this.cellEl(this.active.row, this.rep(row, this.active.col));
      // The tab stop is already on it (rendered from `active`): no update from its focusin.
      this.focusing = true;
      cell?.focus();
      this.focusing = false;
    }
    if (this.focusHeading) {
      this.focusHeading = false;
      this.renderRoot.querySelector<HTMLElement>('.ts-heading')?.focus();
    }
  }

  private onKeydown(e: KeyboardEvent) {
    const target = (e.target as Element).closest?.('.ts-slot') as HTMLElement | null;
    const day = this.dayView;
    if (!target || !day) return;
    const r = Number(target.dataset.row);
    const c = Number(target.dataset.col);
    const row = day.rows[r];
    if (!row) return;
    const nav = this.navigable(row);
    const at = nav.indexOf(c);
    const ctrl = e.ctrlKey || e.metaKey;
    let handled = true;
    switch (e.key) {
      case 'ArrowRight':
      case 'ArrowLeft': {
        const forward = e.key === 'ArrowRight';
        if (!this.readOnly && e.shiftKey && !e.altKey) {
          this.adjustEnd(r, forward ? 1 : -1);
          break;
        }
        const next = nav[at + (forward ? 1 : -1)];
        if (next !== undefined) this.moveTo(r, next);
        break;
      }
      case 'ArrowDown':
      case 'ArrowUp': {
        const nr = r + (e.key === 'ArrowDown' ? 1 : -1);
        const nrow = day.rows[nr];
        if (nrow) this.moveTo(nr, this.rep(nrow, Math.min(c, nrow.cells.length - 1)));
        break;
      }
      case 'Home':
        if (ctrl) this.moveTo(0, this.navigable(day.rows[0]!)[0] ?? 0);
        else this.moveTo(r, nav[0] ?? 0);
        break;
      case 'End': {
        if (ctrl) {
          const last = day.rows.length - 1;
          this.moveTo(last, this.navigable(day.rows[last]!).at(-1) ?? 0);
        } else this.moveTo(r, nav.at(-1) ?? 0);
        break;
      }
      case 'PageUp':
      case 'PageDown':
        if (!this.changeDay(e.key === 'PageDown' ? 1 : -1, true)) {
          this.announceNext = true;
          this.message = e.key === 'PageDown' ? 'No later day.' : 'No earlier day.';
        }
        break;
      case 'Enter':
      case ' ':
        if (!this.readOnly) this.activate(r, c, e.shiftKey);
        break;
      case 'Escape':
        if (!this.readOnly && this.range) this.clear();
        else handled = false;
        break;
      default:
        handled = false;
    }
    if (handled) e.preventDefault();
  }

  /** The roving tab stop follows focus, however it got there. */
  private onFocusin(e: FocusEvent) {
    this.hiddenSlotLostFocus = false;
    const target = (e.target as Element).closest?.('.ts-slot') as HTMLElement | null;
    if (!target || this.focusing) return;
    const row = Number(target.dataset.row);
    const col = Number(target.dataset.col);
    if (row !== this.active.row || col !== this.active.col) this.active = { row, col };
  }

  /**
   * Focus leaving a slot to nowhere because the list view hid that slot. Not when the
   * whole component was hidden: showing it again should not take focus.
   */
  private onFocusout(e: FocusEvent) {
    const slot = (e.target as Element).closest?.('.ts-slot');
    this.hiddenSlotLostFocus =
      !!slot &&
      !e.relatedTarget &&
      !slot.getClientRects().length &&
      !!slot.closest('.ts-grid')?.getClientRects().length;
  }

  private onClick(e: MouseEvent) {
    const target = (e.target as Element).closest?.('.ts-slot') as HTMLElement | null;
    if (!target) return;
    const r = Number(target.dataset.row);
    const c = Number(target.dataset.col);
    this.active = { row: r, col: c };
    if (!this.readOnly) this.activate(r, c, e.shiftKey);
  }

  // --- selection -------------------------------------------------------------------------

  /** The index range of the current selection in `row`, or null when it is not on that row. */
  private rangeIn(row: Row): [number, number] | null {
    const r = this.range;
    if (!r || r.itemId !== row.item.id) return null;
    const i = row.cells.findIndex((c) => c.start === r.start);
    const j = row.cells.findIndex((c) => c.end === r.end);
    return i >= 0 && j >= i ? [i, j] : null;
  }

  /** Whether cells i..j are free, back to back, and at most the maximum length. */
  private runOk(row: Row, i: number, j: number): boolean {
    for (let k = i; k <= j; k++) {
      const c = row.cells[k];
      if (!c || c.status !== 'free') return false;
      if (k > i && row.cells[k - 1]!.end !== c.start) return false;
    }
    return row.cells[j]!.end - row.cells[i]!.start <= this.maxMinutes * 60000;
  }

  /** The first j ≥ i where i..j reaches the minimum length and is free, or -1. */
  private minEnd(row: Row, i: number): number {
    const min = this.minMinutes * 60000;
    for (let j = i; j < row.cells.length; j++) {
      if (!this.runOk(row, i, j)) return -1;
      if (row.cells[j]!.end - row.cells[i]!.start >= min) return j;
    }
    return -1;
  }

  private describe(row: Row, cell: Cell): string {
    const what = cell.reason ? `${WORD[cell.status]}, ${cell.reason}` : WORD[cell.status];
    return `${row.item.name}, ${this.span(cell.start, cell.end)}: ${what}.`;
  }

  private activate(r: number, c: number, extend: boolean) {
    const row = this.dayView?.rows[r];
    const cell = row?.cells[c];
    if (!row || !cell) return;
    if (cell.status !== 'free') {
      // In list view a run stands for all its slots: say the whole run.
      const shown = this.listView && cell.runStart ? { ...cell, end: cell.runEnd } : cell;
      this.announceNext = true;
      this.message = this.describe(row, shown);
      return;
    }
    const cur = this.rangeIn(row);
    if (cur && (this.open || extend) && c >= cur[0]) {
      const end = Math.max(c, this.minEnd(row, cur[0]));
      if (end >= 0 && this.runOk(row, cur[0], end)) {
        this.select(row, cur[0], end, false);
        return;
      }
      if (extend) {
        this.announceNext = true;
        this.message = this.cannotReach(row, cur[0], c);
        return;
      }
    }
    const end = this.minEnd(row, c);
    if (this.minMinutes > this.maxMinutes) {
      this.announceNext = true;
      this.message = 'No booking is possible: the shortest allowed is longer than the longest.';
      return;
    }
    if (end < 0) {
      this.announceNext = true;
      this.message = `Not enough free time from ${this.t(cell.start)} on ${row.item.name}: at least ${duration(this.minMinutes)} is needed.`;
      return;
    }
    this.select(row, c, end, true);
  }

  private cannotReach(row: Row, i: number, j: number): string {
    const minutes = (row.cells[j]!.end - row.cells[i]!.start) / 60000;
    return minutes > this.maxMinutes
      ? `At most ${duration(this.maxMinutes)} can be booked.`
      : `${row.item.name} is not free all the way to ${this.t(row.cells[j]!.end)}.`;
  }

  /** Shift+Left/Right: the end one slot earlier or later, within the rules. */
  private adjustEnd(r: number, step: 1 | -1) {
    const row = this.dayView?.rows[r];
    const cur = row && this.rangeIn(row);
    if (!row || !cur) {
      this.announceNext = true;
      this.message = this.range
        ? 'The selection is on another row or day.'
        : 'Choose a start time first.';
      return;
    }
    const [i, j] = cur;
    const nj = j + step;
    if (!row.cells[nj]) {
      this.announceNext = true;
      this.message = 'That is the last time on this row.';
      return;
    }
    if (step < 0 && row.cells[nj]!.end - row.cells[i]!.start < this.minMinutes * 60000) {
      this.announceNext = true;
      this.message = `At least ${duration(this.minMinutes)} is needed.`;
      return;
    }
    if (step > 0 && !this.runOk(row, i, nj)) {
      this.announceNext = true;
      this.message = this.cannotReach(row, i, nj);
      return;
    }
    this.select(row, i, nj, false);
    this.moveTo(r, this.rep(row, nj));
  }

  private select(row: Row, i: number, j: number, open: boolean) {
    this.range = { itemId: row.item.id, start: row.cells[i]!.start, end: row.cells[j]!.end };
    this.open = open;
    this.announceNext = true;
    this.message = '';
    this.emitChange();
    clearTimeout(this.analyticsTimer);
    const minutes = this.selection!.minutes;
    const view = this.listView ? 'list' : 'grid';
    this.analyticsTimer = setTimeout(() => {
      this.analyticsTimer = undefined;
      trackEvent(this, [TAG, 'select', view, minutes]);
    }, timeSlotsTiming.analytics);
  }

  private flushAnalytics() {
    if (this.analyticsTimer === undefined) return;
    clearTimeout(this.analyticsTimer);
    this.analyticsTimer = undefined;
    const s = this.selection;
    if (s) trackEvent(this, [TAG, 'select', this.listView ? 'list' : 'grid', s.minutes]);
  }

  private clear() {
    const hadFocus = this.focusedInside();
    this.range = null;
    this.open = false;
    this.announceNext = true;
    this.message = 'Selection cleared.';
    clearTimeout(this.analyticsTimer);
    this.analyticsTimer = undefined;
    this.emitChange();
    trackEvent(this, [TAG, 'clear']);
    if (hadFocus) this.focusAfter = true;
  }

  private focusedElement(): Element | null {
    const a =
      this.renderRoot instanceof ShadowRoot
        ? this.renderRoot.activeElement
        : document.activeElement;
    return a && (this.renderRoot as Node).contains(a) && a !== this ? a : null;
  }

  private focusedInside(): boolean {
    return !!this.focusedElement();
  }

  /** Whether a time slot has focus (not a control such as Review selection). */
  private focusedSlot(): boolean {
    return !!this.focusedElement()?.closest('.ts-slot');
  }

  private canReview(): boolean {
    const r = this.range;
    if (!this.reviewAction || this.loading || !r || dateInNewYork(r.start) !== this.shownDate)
      return false;
    const minutes = (r.end - r.start) / 60000;
    return minutes >= this.minMinutes && minutes <= this.maxMinutes && this.rangeStillFree(r);
  }

  private async requestReview() {
    // A host may have replaced the availability just before activation.
    const range = this.range;
    await this.updateComplete;
    const selection = this.selection;
    if (!selection || this.range !== range || !this.canReview()) return;
    this.dispatchEvent(
      new CustomEvent<TimeSlotsReviewDetail>('uvalib-time-slots-review', {
        detail: { selection },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private emitChange() {
    this.dispatchEvent(
      new CustomEvent<TimeSlotsChangeDetail>('change', {
        detail: { selection: this.selection },
        bubbles: true,
        composed: true,
      }),
    );
  }

  // --- days ------------------------------------------------------------------------------

  private target(step: 1 | -1): string | undefined {
    const date = this.shownDate;
    if (!date) return undefined;
    if (this.requestDays) return addDays(date, step);
    const i = this.days.indexOf(date);
    if (i < 0)
      return step > 0 ? this.days.find((d) => d > date) : this.days.findLast((d) => d < date);
    return this.days[i + step];
  }

  /** Show the previous or next day; false when there is none. */
  private changeDay(step: 1 | -1, fromGrid: boolean): boolean {
    const date = this.target(step);
    if (!date) return false;
    const available = this.days.includes(date);
    const direction = step > 0 ? 'next' : 'previous';
    const proceed = this.dispatchEvent(
      new CustomEvent<TimeSlotsDayDetail>('uvalib-time-slots-before-day', {
        detail: { date, direction, available },
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    );
    // Cancellation handled the key. Don't announce that the day doesn't exist.
    if (!proceed) return true;
    this.flushAnalytics();
    this.date = date;
    this.announceNext = true;
    this.message = `Showing ${fullDate(date)}.`;
    this.open = false;
    if (fromGrid) {
      // The same row and the nearest time of day on the new day, or the heading when it is empty.
      const before = this.dayView;
      const row = before?.rows[this.active.row];
      const cell = row?.cells[this.active.col];
      const next = this.buildDay(date);
      if (next.rows.length && row && cell) {
        const r = Math.max(
          next.rows.findIndex((x) => x.item.id === row.item.id),
          0,
        );
        const want = wallMinutes(cell.start);
        let best = 0;
        next.columns.forEach((t, i) => {
          if (Math.abs(wallMinutes(t) - want) < Math.abs(wallMinutes(next.columns[best]!) - want))
            best = i;
        });
        this.active = { row: r, col: best };
        this.focusAfter = true;
      } else this.focusHeading = true;
    }
    this.dispatchEvent(
      new CustomEvent<TimeSlotsDayDetail>('uvalib-time-slots-day', {
        detail: { date, direction, available },
        bubbles: true,
        composed: true,
      }),
    );
    trackEvent(this, [TAG, 'day-change', direction]);
    return true;
  }

  // --- rendering -------------------------------------------------------------------------

  private get level(): number {
    const n = Math.trunc(this.headingLevel ?? Number.NaN);
    return n >= 1 && n <= 6 ? n : this.inferredLevel;
  }

  private rulesText(): string {
    const min = this.minMinutes;
    const max = this.maxMinutes;
    if (max === Infinity) return `at least ${duration(min)}`;
    return min >= max ? `${duration(max)}` : `${duration(min)} to ${duration(max)}`;
  }

  private summary(): string {
    const r = this.range;
    if (this.readOnly) return '';
    if (!r) return 'No time selected.';
    const item = this.parsed.find((p) => p.item.id === r.itemId)?.item;
    const minutes = Math.round((r.end - r.start) / 60000);
    const more =
      this.open && minutes < this.maxMinutes
        ? ' To end later, choose a later time on this row (or press Shift and Right arrow).'
        : '';
    return `Selected: ${item?.name ?? r.itemId}, ${longDate(dateInNewYork(r.start))}, ${this.span(r.start, r.end)} (${duration(minutes)}).${more}`;
  }

  private renderDayNav() {
    const show = this.requestDays || this.days.length > 1;
    if (!show) return nothing;
    const button = (step: 1 | -1, label: string) => {
      const off = !this.target(step);
      return html`<button
        type="button"
        class="uvalib-button uvalib-button--basic"
        aria-describedby="${this.uid}-heading"
        aria-disabled=${off ? 'true' : nothing}
        @click=${() => {
          if (!off) this.changeDay(step, false);
        }}
      >
        ${label}
      </button>`;
    };
    return [button(-1, 'Previous day'), button(1, 'Next day')] as const;
  }

  private renderCell(row: Row, r: number, cell: Cell, c: number, sel: [number, number] | null) {
    const selected = !!sel && c >= sel[0] && c <= sel[1];
    const free = cell.status === 'free' && !this.readOnly;
    const activeRow = this.dayView!.rows[this.active.row];
    const focusCol = activeRow ? this.rep(activeRow, this.active.col) : 0;
    const tab = r === this.active.row && c === focusCol ? 0 : -1;
    const word = selected ? WORD.selected : WORD[cell.status];
    const why = cell.reason ? `, ${cell.reason}` : '';
    const kind = selected ? 'selected' : cell.status;
    return html`<td
      role="gridcell"
      part="slot"
      class="ts-slot ts-${cell.status}${free ? ' ts-choice' : ''}${cell.runStart ? ' ts-run-start' : ''}"
      data-row=${r}
      data-col=${c}
      aria-colindex=${c + 2}
      tabindex=${tab}
      aria-selected=${free ? String(selected) : nothing}
      aria-disabled=${cell.status === 'free' ? nothing : 'true'}
    >
      ${icon(kind)}<span class="ts-one"
        ><span class="ts-time">${this.t(cell.start)}</span
        ><span> to ${this.t(cell.end)}, ${word}${why}</span></span
      >${
        cell.runStart
          ? html`<span class="ts-run"
              >${this.span(cell.start, cell.runEnd)}: ${WORD[cell.status]}${why}</span
            >`
          : nothing
      }
    </td>`;
  }

  private renderGrid(day: Day) {
    if (!day.rows.length) {
      const text = this.loading
        ? 'Loading times…'
        : day.date
          ? `No times to show for ${fullDate(day.date)}.`
          : 'No times to show.';
      return html`<p class="ts-empty">${text}</p>`;
    }
    // tabindex -1: Firefox makes a scrolling box a tab stop of its own, an extra, unnamed stop
    // before the grid; the grid's arrow keys scroll the focused slot into view instead.
    return html`<div class="ts-scroll" tabindex="-1">
      <table
        role="grid"
        part="grid"
        class="ts-grid"
        aria-labelledby="${this.uid}-label ${this.uid}-heading"
        aria-describedby="${this.uid}-keys"
        aria-readonly=${this.readOnly ? 'true' : nothing}
        aria-multiselectable=${this.readOnly ? nothing : 'true'}
        aria-rowcount=${day.rows.length + 1}
        aria-colcount=${day.columns.length + 1}
        aria-busy=${this.loading ? 'true' : nothing}
        @keydown=${this.onKeydown}
        @click=${this.onClick}
        @focusin=${this.onFocusin}
        @focusout=${this.onFocusout}
      >
        <thead role="rowgroup">
          <tr role="row" aria-rowindex="1">
            <th role="columnheader" class="ts-item" aria-colindex="1">${this.itemLabel}</th>
            ${day.columns.map(
              (col, i) =>
                html`<th role="columnheader" aria-colindex=${i + 2}>
                  <span aria-hidden="true">${shortClock(col)}</span
                  ><span class="visually-hidden">${this.t(col)}</span>
                </th>`,
            )}
          </tr>
        </thead>
        <tbody role="rowgroup">
          ${day.rows.map((row, r) => {
            const sel = this.readOnly ? null : this.rangeIn(row);
            return html`<tr role="row" class="ts-row" aria-rowindex=${r + 2}>
              <th role="rowheader" class="ts-item" aria-colindex="1">
                ${row.item.name}
                ${
                  row.item.details
                    ? html`<span class="ts-details">${row.item.details}</span>`
                    : nothing
                }
              </th>
              ${row.cells.map((cell, c) => this.renderCell(row, r, cell, c, sel))}
            </tr>`;
          })}
        </tbody>
      </table>
    </div>`;
  }

  private tabKey(e: KeyboardEvent) {
    const tabs = [...this.renderRoot.querySelectorAll<HTMLButtonElement>('.ts-days [role=tab]')];
    const index = tabs.indexOf(e.currentTarget as HTMLButtonElement);
    const next =
      e.key === 'Home'
        ? 0
        : e.key === 'End'
          ? tabs.length - 1
          : e.key === 'ArrowRight'
            ? index + 1
            : e.key === 'ArrowLeft'
              ? index - 1
              : null;
    if (next == null) return;
    e.preventDefault();
    const tab = tabs[(next + tabs.length) % tabs.length]!;
    tab.focus();
    tab.click();
  }

  private renderOverview() {
    const dates = new Set(this.days);
    for (const d of Array.isArray(this.summaryDates) ? this.summaryDates : [])
      if (/^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d)) && addDays(d, 0) === d)
        dates.add(d);
    const open = new Set<string>();
    const rows = this.parsed.map(({ item, slots }) => {
      const byDate = new Map<string, Parsed['slots']>();
      for (const slot of slots) {
        const d = dateInNewYork(slot.start);
        if (slot.status !== 'not-allowed') open.add(d);
        if (!byDate.has(d)) byDate.set(d, []);
        byDate.get(d)!.push(slot);
      }
      return { item, byDate };
    });
    const days = [...open].sort();
    const empty = [...dates].filter((d) => !open.has(d)).sort();
    const current = [this.summaryDay, this.date].find((d) => open.has(d)) ?? days[0];
    const cell = ({ item, byDate }: (typeof rows)[number], date: string) => {
      const slots = byDate.get(date) ?? [];
      const runs: { start: number; end: number }[] = [];
      for (const slot of slots) {
        if (slot.status !== 'free') continue;
        const prev = runs.at(-1);
        if (prev && prev.end === slot.start) prev.end = slot.end;
        else runs.push({ start: slot.start, end: slot.end });
      }
      const unknown = slots.some((t) => t.status === 'unknown');
      if (!runs.length) return unknown ? 'Unknown' : slots.length ? 'No free times' : 'No data';
      const zones = new Set(slots.flatMap((s) => [zoneName(s.start), zoneName(s.end)]));
      const ranges = runs
        .map(({ start, end }) =>
          zones.size === 1
            ? `${clock(start)}–${clock(end)}`
            : `${clock(start)} ${zoneName(start)}–${clock(end)} ${zoneName(end)}`,
        )
        .join(', ');
      return html`<button
          type="button"
          aria-label=${`${item.name}, ${fullDate(date)}, free ${ranges}`}
          @click=${() => this.dispatchEvent(new CustomEvent('uvalib-availability-select', { detail: { itemId: item.id, date }, cancelable: true, composed: true, bubbles: true }))}
        >
          ${ranges}</button
        >${unknown ? ' Other times unknown.' : nothing}`;
    };
    const short = (date: string) => longDate(date).slice(0, 3) + ' ' + Number(date.slice(-2));
    const title = this.label + (this.compact ? '' : ' (Eastern Time)');
    return html`<div class="ts-overview">
      ${empty.length ? html`<p>No times offered or reported for ${empty.map(longDate).join('; ')}.</p>` : nothing}
      ${
        !current
          ? !empty.length
            ? html`<p>${this.loading ? 'Loading times…' : 'No times to show.'}</p>`
            : nothing
          : html` <table class="ts-matrix">
                <caption>
                  ${title}
                </caption>
                <thead>
                  <tr>
                    <th scope="col">${this.itemLabel}</th>
                    ${days.map((d) => html`<th scope="col" aria-description=${fullDate(d)}>${short(d)}</th>`)}
                  </tr>
                </thead>
                <tbody>
                  ${rows.map(
                    (row) =>
                      html`<tr>
                        <th scope="row">${row.item.name}</th>
                        ${days.map((d) => html`<td>${cell(row, d)}</td>`)}
                      </tr>`,
                  )}
                </tbody>
              </table>
              <div class="ts-days">
                <strong>${title}</strong>
                <div role="tablist" aria-label="Day">
                  ${days.map(
                    (d) =>
                      html`<button
                        type="button"
                        role="tab"
                        id="${this.uid}-${d}"
                        aria-selected=${String(d === current)}
                        tabindex=${d === current ? 0 : -1}
                        aria-controls="${this.uid}-panel"
                        aria-description=${fullDate(d)}
                        @keydown=${this.tabKey}
                        @click=${() => {
                          this.summaryDay = d;
                        }}
                      >
                        ${short(d)}
                      </button>`,
                  )}
                </div>
                <div
                  id="${this.uid}-panel"
                  role="tabpanel"
                  aria-labelledby="${this.uid}-${current}"
                  tabindex="0"
                >
                  <ul>
                    ${rows.map((row) => html`<li><strong>${row.item.name}</strong><span>${cell(row, current)}</span></li>`)}
                  </ul>
                </div>
              </div>`
      }
    </div>`;
  }

  render() {
    if (this.view === 'summary') return this.renderOverview();
    const day = this.dayView ?? { date: '', columns: [], rows: [] };
    const date = day.date;
    const nav = this.renderDayNav();
    const zoneAt = day.columns[0] ?? Date.now();
    const keys = this.readOnly
      ? 'Arrow keys move between times and rows, Home and End to the first and last time.'
      : 'Arrow keys move between times and rows, Home and End to the first and last time. Enter or Space chooses a start time, then a later time on the same row chooses the end. Shift with Left or Right arrow moves the end. Escape clears.';
    const dayKeys = nav === nothing ? '' : ' Page Up and Page Down change the day.';
    return html`<div class="ts-header">
        ${nav === nothing ? nothing : nav[0]}
        <div
          class="ts-heading"
          role="heading"
          aria-level=${this.level}
          id="${this.uid}-heading"
          tabindex="-1"
        >
          ${date ? fullDate(date) : this.label}
        </div>
        ${nav === nothing ? nothing : nav[1]}
      </div>
      <p class="ts-note" ?hidden=${this.compact}>
        Times are Eastern Time (${this.zones.join(', then ') || zoneName(zoneAt)}).
      </p>
      <p class="ts-hint" ?hidden=${this.compact || this.readOnly}>
        Choose a start time, then an end time: ${this.rulesText()}.
      </p>
      <ul class="ts-legend" aria-label="Key">
        ${LEGEND.filter(([kind]) =>
          kind === 'selected'
            ? !this.readOnly && day.rows.length > 0
            : day.rows.some((row) => row.cells.some((cell) => cell.status === kind)),
        ).map(
          ([kind, word]) =>
            html`<li>
              <span class="ts-swatch ts-${kind}" aria-hidden="true">${icon(kind)}</span>${word}
            </li>`,
        )}
      </ul>
      ${this.renderGrid(day)}
      <span class="visually-hidden" id="${this.uid}-label">${this.label}</span>
      <span class="visually-hidden" id="${this.uid}-keys">${keys}${dayKeys}</span>
      <div class="ts-status" part="status">
        <div class="ts-status-line" ?hidden=${this.readOnly}>
          <p class="ts-summary">
            ${this.message ? html`<span class="ts-message">${this.message}</span> ` : nothing}<span
              >${this.summary()}</span
            >
          </p>
          ${this.canReview() ? html`<button type="button" class="uvalib-button" @click=${this.requestReview}>Review selection</button>` : nothing}
          ${
            this.range
              ? html`<button
                  type="button"
                  class="uvalib-button uvalib-button--basic ts-clear"
                  @click=${this.clear}
                >
                  Clear selection
                </button>`
              : nothing
          }
        </div>
        <div class="visually-hidden" role="status" aria-atomic="true">${this.announcement}</div>
      </div>`;
  }
}
