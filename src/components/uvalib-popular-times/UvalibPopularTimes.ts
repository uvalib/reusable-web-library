import { css, html, nothing, unsafeCSS, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import { styleMap } from 'lit/directives/style-map.js';
import { trackEvent } from '../../base/analytics.js';
import { UvalibElement } from '../../base/UvalibElement.js';
import { precedingHeadingLevel } from '../../base/heading-level.js';
import { installLightDomStyles } from '../../base/light-dom-styles.js';
import { accessible } from '../../styles/accessible.js';
import {
  ageText,
  dateInNewYork,
  parseInstant,
  wallMinutes,
} from '../uvalib-time-slots/slot-time.js';

/** A weekday: `mon` … `sun`. */
export type PopularTimesDayId = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

/** How busy, on the same scale as `<uvalib-floorplan>`'s `busyness`. */
export type PopularTimesLevel = 'not-busy' | 'a-little-busy' | 'busy' | 'very-busy';

/** How busy it is now compared with a usual day at this hour. */
export type PopularTimesComparison = 'busier' | 'usual' | 'quieter';

/** One hour of a weekday. */
export interface PopularTimesHour {
  /**
   * The clock hour, 0–23, in New York time. 24–29 are the hours after midnight that belong to
   * this day's opening (Monday's 24 and 25 are 12am and 1am on Tuesday morning).
   */
  hour: number;
  /** How busy it usually is, 0–100, relative to the place's own busiest hour (100). */
  value?: number;
  /** How busy it usually is, in words; wins over `value` for the words. */
  level?: PopularTimesLevel;
  /** Closed this hour. Closed hours at either end of the day are left out. */
  closed?: boolean;
}

/** One weekday: its hours, or `closed: true` for a day the place is closed. */
export interface PopularTimesDay {
  closed?: boolean;
  hours?: PopularTimesHour[];
}

/** The `days` property: each weekday's typical busyness by hour. */
export type PopularTimesDays = Partial<Record<PopularTimesDayId, PopularTimesDay>>;

/** The `now` property: the live reading for the current hour. */
export interface PopularTimesNow {
  /** How busy it is now, 0–100 on the same scale as the days' values. */
  value?: number;
  /** How busy it is now, in words; wins over `value` for the words. */
  level?: PopularTimesLevel;
  /** Compared with a usual day at this hour. */
  comparison?: PopularTimesComparison;
  /** When the reading was made, ISO 8601 (a time without an offset is New York time). */
  updated?: string;
}

/** The words the app may change (`labels`). */
export interface PopularTimesLabels {
  /** Before the live comparison (default `Live`). */
  live: string;
  /** Default `busier than usual`. */
  busier: string;
  /** Default `as busy as usual`. */
  usual: string;
  /** Default `quieter than usual`. */
  quieter: string;
}

/** `uvalib-popular-times-day-change`'s detail. */
export interface PopularTimesDayChangeDetail {
  day: PopularTimesDayId;
}

const TAG = 'uvalib-popular-times';
/** The minute tick (the live age, the current hour); the status's delay. Tests may shorten them. */
export const popularTimesTiming = { tick: 60000, announce: 150, clear: 5000 };
let uid = 0;

const DAY_IDS: PopularTimesDayId[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const LEVEL_WORDS: Record<PopularTimesLevel, string> = {
  'not-busy': 'Not busy',
  'a-little-busy': 'A little busy',
  busy: 'Busy',
  'very-busy': 'Very busy',
};
/** A bar's height when only a level is given. */
const LEVEL_HEIGHT: Record<PopularTimesLevel, number> = {
  'not-busy': 25,
  'a-little-busy': 50,
  busy: 75,
  'very-busy': 100,
};
const DEFAULT_LABELS: PopularTimesLabels = {
  live: 'Live',
  busier: 'busier than usual',
  usual: 'as busy as usual',
  quieter: 'quieter than usual',
};
/** Axis labels: every k hours, the smallest k whose labels fit. */
const STEPS = [1, 2, 3, 4, 6];
/** About the width an hour label needs ("12pm" at 0.75rem, and a gap), in px. */
const LABEL_PX = 36;
/** Under this width of the element the days take two rows (seven 44px buttons need 308px). */
const NARROW = '308px';

/**
 * A value (0–100) in words, relative to the place's busiest hour: under 25 Not busy, 25–49 A
 * little busy, 50–74 Busy, 75 and up Very busy.
 */
export function popularTimesLevel(value: number): PopularTimesLevel {
  return value < 25 ? 'not-busy' : value < 50 ? 'a-little-busy' : value < 75 ? 'busy' : 'very-busy';
}

const isLevel = (v: unknown): v is PopularTimesLevel =>
  typeof v === 'string' && Object.hasOwn(LEVEL_WORDS, v);
const readValue = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : null;

/** A level and height from a value and/or a level: the level wins for words, the value for height. */
function reading(raw: { value?: unknown; level?: unknown } | null | undefined) {
  const value = readValue(raw?.value);
  const given = isLevel(raw?.level) ? raw.level : null;
  const level = given ?? (value === null ? null : popularTimesLevel(value));
  const height = value ?? (given ? LEVEL_HEIGHT[given] : null);
  return { level, height };
}

/** `9am`, `12pm`, `12am`: the library's hours style. 24–29 are after midnight. */
export const hourText = (hour: number): string => {
  const h = hour % 24;
  return `${h % 12 || 12}${h < 12 ? 'am' : 'pm'}`;
};

interface Slot {
  hour: number;
  state: 'open' | 'closed' | 'unknown';
  level: PopularTimesLevel | null;
  height: number;
}

interface DayView {
  index: number;
  status: 'open' | 'closed' | 'none';
  slots: Slot[];
}

/** One weekday's data, checked: its open range, with the gaps inside it filled in. */
function readDay(raw: unknown, index: number): DayView {
  const view: DayView = { index, status: 'none', slots: [] };
  if (!raw || typeof raw !== 'object') return view;
  const day = raw as PopularTimesDay;
  if (day.closed === true) return { ...view, status: 'closed' };
  const byHour = new Map<number, Slot>();
  let anyClosed = false;
  for (const h of Array.isArray(day.hours) ? day.hours : []) {
    if (!h || typeof h !== 'object') continue;
    const hour = h.hour;
    if (!Number.isInteger(hour) || hour < 0 || hour > 29 || byHour.has(hour)) continue;
    if (h.closed === true) {
      anyClosed = true;
      byHour.set(hour, { hour, state: 'closed', level: null, height: 0 });
      continue;
    }
    const { level, height } = reading(h);
    byHour.set(hour, {
      hour,
      state: level ? 'open' : 'unknown',
      level,
      height: height ?? 0,
    });
  }
  const open = [...byHour.values()].filter((s) => s.state === 'open').map((s) => s.hour);
  if (!open.length) return { ...view, status: anyClosed ? 'closed' : 'none' };
  const first = Math.min(...open);
  const last = Math.max(...open);
  for (let hour = first; hour <= last; hour++)
    view.slots.push(byHour.get(hour) ?? { hour, state: 'unknown', level: null, height: 0 });
  return { ...view, status: 'open' };
}

const word = (s: unknown, fallback: string) =>
  typeof s === 'string' && s.replace(/\s+/g, ' ').trim() ? s.replace(/\s+/g, ' ').trim() : fallback;

/**
 * Kept with `no-style`: the layout (the days' grid and 44px buttons, the bars' geometry and
 * their essential paint, the hour axis, the 44px toggle), the hidden text and `[hidden]`.
 * `host` is `:host` or the tag.
 */
const structuralRules = (host: string) => `
  ${host} { display: block; container-type: inline-size; min-block-size: var(--uvalib-popular-times-min-height, 0); }
  ${host} .pt-heading { margin: 0 0 0.25rem; }
  ${host} .pt-days { display: grid; grid-template-columns: repeat(7, minmax(44px, 1fr)); margin: 0 0 0.25rem; }
  ${host} .pt-day {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    min-block-size: 44px;
    min-inline-size: 44px;
    margin: 0;
    padding: 0 2px;
    font: inherit;
    line-height: 1.2;
    cursor: pointer;
  }
  ${host} .pt-mark {
    display: block;
    box-sizing: border-box;
    inline-size: 6px;
    block-size: 6px;
    margin-block-start: 2px;
    border: 3px solid currentColor;
    border-radius: 50%;
  }
  ${host} .pt-plot {
    display: grid;
    align-items: end;
    column-gap: 2px;
    box-sizing: border-box;
    block-size: var(--uvalib-popular-times-chart-height, 4rem);
    padding-block-start: 0.875rem;
    border-block-end: 1px solid currentColor;
  }
  ${host} .pt-slot { position: relative; block-size: 100%; min-inline-size: 0; }
  ${host} .pt-bar, ${host} .pt-live-bar {
    position: absolute;
    inset-block-end: 0;
    box-sizing: border-box;
    block-size: calc(var(--pt-h, 0) * 1%);
    min-block-size: 2px;
  }
  ${host} .pt-bar { inset-inline: 0; background: currentColor; }
  ${host} .pt-now .pt-bar {
    background: repeating-linear-gradient(135deg, currentColor 0 2px, transparent 2px 5px);
    outline: 2px solid currentColor;
    outline-offset: -2px;
  }
  ${host} .pt-live-bar { inset-inline: 25%; border: 1px solid; background: Canvas; }
  ${host} .pt-now-word {
    position: absolute;
    inset-block-end: 100%;
    inset-inline-start: 50%;
    transform: translateX(-50%);
    font-size: 0.75rem;
    line-height: 1;
    white-space: nowrap;
  }
  ${host} .pt-now-word.pt-start { inset-inline-start: 0; transform: none; }
  ${host} .pt-now-word.pt-end { inset-inline-start: auto; inset-inline-end: 0; transform: none; }
  ${host} .pt-axis { display: grid; column-gap: 2px; font-size: 0.75rem; line-height: 1.25; min-block-size: 1.25em; }
  ${host} .pt-tick { justify-self: center; white-space: nowrap; }
  ${host} .pt-tick.pt-start { justify-self: start; }
  ${host} .pt-tick.pt-end { justify-self: end; }
  ${host} .pt-empty {
    display: flex;
    align-items: center;
    box-sizing: border-box;
    min-block-size: calc(var(--uvalib-popular-times-chart-height, 4rem) + 0.9375rem);
    margin: 0;
  }
  ${host} .pt-table { border-collapse: collapse; inline-size: 100%; }
  ${host} .pt-table :is(th, td) { padding: 0.25rem 0.5rem; text-align: start; vertical-align: top; }
  ${host} .pt-live-cell { display: block; }
  ${host} .pt-foot { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem 0.75rem; margin-block-start: 0.25rem; }
  ${host} .pt-live { flex: 1 1 7rem; margin: 0; }
  ${host} .pt-toggle {
    box-sizing: border-box;
    min-block-size: 44px;
    min-inline-size: 44px;
    margin: 0;
    margin-inline-start: auto;
    padding: 0 0.75rem;
    font: inherit;
    cursor: pointer;
  }
  ${host} .visually-hidden {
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
  ${host}[hidden], ${host} [hidden] { display: none !important; }
  @container (width < ${NARROW}) {
    ${host} .pt-days { grid-template-columns: repeat(4, minmax(44px, 1fr)); }
  }
`;
const shadowStructure = unsafeCSS(structuralRules(':host'));

const LINK = unsafeCSS('var(--uva-color-link, var(--uva-brand-blue, #232d4b))');
const ACCENT = unsafeCSS('var(--uva-color-accent-bg, var(--uva-brand-blue, #232d4b))');
const ON_ACCENT = unsafeCSS('var(--uva-color-on-accent, #ffffff)');
const TEXT = unsafeCSS('var(--uva-color-text, #2b2b2b)');
const MUTED = unsafeCSS('var(--uva-color-text-muted, #4b5563)');
const RAISED = unsafeCSS('var(--uva-color-surface-raised, #ffffff)');
const CONTROL = unsafeCSS('var(--uva-color-control-border, var(--uva-grey, #808080))');
const CURRENT = unsafeCSS('var(--uva-color-current, var(--uva-brand-orange, #e57200))');
const BORDER = unsafeCSS('var(--uva-color-table-border, var(--uva-color-border, #dadada))');
const FOCUS = unsafeCSS('var(--uva-color-focus, var(--uva-brand-orange, #e57200))');

/**
 * A place's popular times: how busy it usually is, hour by hour, for each day of the week, with
 * the current hour marked and the live reading drawn over it ("Live: busier than usual"), as map
 * apps show. The app gives the data (`days`, `now`); the element fetches nothing. Times are New
 * York time.
 *
 * Data: `days` has each weekday's hours (`mon` … `sun`), each with a `value` (0–100, relative
 * to the place's own busiest hour) and/or a `level` (`not-busy`, `a-little-busy`, `busy`,
 * `very-busy`, the floorplan's busyness words), or `closed: true`. A level wins for the words,
 * a value for the bar's height; with a level alone the bar is 25, 50, 75 or 100% tall. A value
 * alone is put in words by fixed thresholds: under 25 Not busy, 25–49 A little busy, 50–74
 * Busy, 75 and up Very busy. Hours 24–29 are after midnight, part of the day's opening (a
 * library open to 2am lists Monday's last hour as 25). Closed hours at either end are left out;
 * a gap inside reads "Closed" (or "No data"). A day with `closed: true`, or only closed hours,
 * says "Closed on Saturday"; a day with no data, "No popular times for Sunday". Replace `days`
 * (or call `requestUpdate()`) after changing it.
 *
 * The day buttons (one tab stop: Left and Right arrows, Home and End move between them, Enter
 * or Space chooses; `aria-pressed`) show `day`, else today in New York (after midnight, the
 * evening's day while its late hours run). Today's button is marked with a dot and "today" in
 * its name. The chart is one image named by a sentence ("Usually busiest around 2pm on
 * Tuesday. Live: busier than usual."); "Show as a table" swaps in the same hours as a table,
 * for everyone. The live line ("Live: busier than usual, updated 5 minutes ago") is always
 * text; its age is kept current each minute and never announced. Past `stale-after` minutes
 * (120) it adds “may be out of date” (“Live: busier than usual, updated 3 hours ago, may be out of
 * date”) and the live bar is drawn outlined only. The table's caption says the times are Eastern
 * Time.
 *
 * @tagname uvalib-popular-times
 * @fires uvalib-popular-times-day-change - The visitor chose another day. `detail` is `{ day }` (`mon` … `sun`). Not fired when the app sets `day`. Bubbles and is composed.
 * @fires uvalib-analytics-event - For `<site-analytics>`, on the visitor's actions only: `['uvalib-popular-times', 'day-change', '', <1–7, Monday 1>]` and `['uvalib-popular-times', 'show-table' | 'show-chart']`. Never the place's name or the label. Bubbles and is composed.
 * @csspart heading - The heading (`label`).
 * @csspart days - The group of day buttons.
 * @csspart day - Each day button.
 * @csspart chart - The chart (`role="img"`).
 * @csspart table - The table view.
 * @csspart live - The live line.
 * @csspart toggle - The Show as a table / Show as a chart button.
 * @cssprop [--uvalib-popular-times-chart-height=4rem] - The bars' box, with the "Now" word above them.
 * @cssprop [--uvalib-popular-times-min-height=0] - Height held, before the element upgrades (base.css) and after.
 * @cssprop --uva-color-accent-bg - Dark-mode role token: the bars and the chosen day (else `--uva-brand-blue`).
 * @cssprop --uva-color-on-accent - Dark-mode role token: the chosen day's text (else #fff).
 * @cssprop --uva-color-current - Dark-mode role token: the live bar (else `--uva-brand-orange`).
 * @cssprop --uva-color-link - Dark-mode role token: the heading and the buttons (else `--uva-brand-blue`).
 * @cssprop --uva-color-text - Dark-mode role token: the "Now" word and the live bar's edge (else #2b2b2b).
 * @cssprop --uva-color-text-muted - Dark-mode role token: hour labels and the live line (else #4b5563).
 * @cssprop --uva-color-surface-raised - Dark-mode role token: the buttons (else #fff).
 * @cssprop --uva-color-control-border - Dark-mode role token: button borders and the baseline (else #808080).
 * @cssprop --uva-color-table-border - Dark-mode role token: table rules (else `--uva-color-border`).
 * @cssprop --uva-color-focus - Dark-mode role token: focus ring (else `--uva-brand-orange`).
 */
export class UvalibPopularTimes extends UvalibElement {
  static styles = [
    accessible,
    shadowStructure,
    css`
      .pt-heading {
        font-size: 1.125rem;
        font-weight: bold;
        line-height: 1.3;
        color: ${LINK};
        text-wrap: balance;
      }
      .pt-day {
        border: 1px solid ${CONTROL};
        background: ${RAISED};
        color: ${LINK};
        font-size: 0.875rem;
        font-weight: 600;
      }
      .pt-day + .pt-day {
        margin-inline-start: -1px;
      }
      .pt-day:first-child {
        border-start-start-radius: 0.3rem;
        border-end-start-radius: 0.3rem;
      }
      .pt-day:last-child {
        border-start-end-radius: 0.3rem;
        border-end-end-radius: 0.3rem;
      }
      .pt-day:hover {
        z-index: 1;
        border-color: ${LINK};
      }
      .pt-day[aria-pressed='true'] {
        z-index: 1;
        border-color: ${ACCENT};
        background: ${ACCENT};
        color: ${ON_ACCENT};
        font-weight: 800;
      }
      .pt-day:focus-visible {
        z-index: 2;
        outline: 3px solid ${FOCUS};
        outline-offset: 2px;
      }
      .pt-chart {
        color: ${MUTED};
      }
      /* .pt-chart first: these outrank the structural rules (:host or the tag before them). */
      .pt-chart .pt-plot {
        color: ${ACCENT};
        border-block-end-color: ${CONTROL};
      }
      .pt-chart .pt-live-bar {
        border-color: ${TEXT};
        background: ${CURRENT};
      }
      /* An out-of-date reading: outlined only, dashed. */
      .pt-chart .pt-live-bar.pt-stale {
        border: 2px dashed ${TEXT};
        background: transparent;
      }
      .pt-now-word {
        color: ${TEXT};
        font-weight: bold;
      }
      .pt-empty {
        color: ${MUTED};
      }
      .pt-table {
        font-size: 0.875rem;
      }
      .pt-table th,
      .pt-table td {
        border-block-end: 1px solid ${BORDER};
      }
      .pt-table thead th {
        border-block-end-color: ${CONTROL};
      }
      .pt-table tr.pt-now > * {
        font-weight: bold;
      }
      .pt-live {
        font-size: 0.875rem;
        line-height: 1.3;
        color: ${MUTED};
      }
      .pt-live-word {
        color: ${TEXT};
        font-weight: bold;
      }
      /* Two rows of days: apart, each rounded, so no border is doubled or squared off. */
      @container (width < ${unsafeCSS(NARROW)}) {
        .pt-days {
          gap: 4px;
        }
        .pt-day + .pt-day {
          margin-inline-start: 0;
        }
        .pt-day {
          border-radius: 0.3rem;
        }
      }
      .pt-toggle {
        border: 1px solid ${LINK};
        border-radius: 0.3rem;
        background: ${RAISED};
        color: ${LINK};
        font-size: 0.875rem;
        font-weight: 600;
      }
      .pt-toggle:hover {
        background: ${ACCENT};
        border-color: ${ACCENT};
        color: ${ON_ACCENT};
      }
      @media (forced-colors: active) {
        .pt-day,
        .pt-toggle {
          border-color: ButtonText;
          color: ButtonText;
        }
        .pt-day[aria-pressed='true'] {
          forced-color-adjust: none;
          border-color: Highlight;
          background: Highlight;
          color: HighlightText;
        }
        .pt-chart,
        .pt-chart .pt-plot {
          color: CanvasText;
          border-block-end-color: CanvasText;
        }
        .pt-chart .pt-bar,
        .pt-chart .pt-live-bar {
          forced-color-adjust: none;
        }
        .pt-chart .pt-bar {
          background: CanvasText;
        }
        .pt-chart .pt-now .pt-bar {
          background: repeating-linear-gradient(135deg, CanvasText 0 2px, Canvas 2px 5px);
          outline-color: Highlight;
        }
        .pt-chart .pt-live-bar {
          border-color: CanvasText;
          background: Highlight;
        }
        .pt-chart .pt-live-bar.pt-stale {
          border-color: Highlight;
          background: Canvas;
        }
        .pt-now-word,
        .pt-live,
        .pt-live-word,
        .pt-empty {
          color: CanvasText;
        }
      }
    `,
  ];

  /** Each weekday's typical busyness by hour (see `PopularTimesDays`). Property only. */
  @property({ attribute: false }) days: PopularTimesDays | null = null;

  /** The live reading for the current hour (see `PopularTimesNow`). Property only. */
  @property({ attribute: false }) now: PopularTimesNow | null = null;

  /** The day shown, `mon` … `sun`; reflected once given or chosen. Unset (default), empty or invalid: today in New York. */
  @property({ type: String, reflect: true }) day?: string;

  /** The heading, e.g. `Popular times at Clemons Library` (default `Popular times`). */
  @property({ type: String }) label = 'Popular times';

  /** `aria-level` (1–6) of the heading. Default: one below the heading before the element, or 2. */
  @property({ type: Number, attribute: 'heading-level' }) headingLevel?: number;

  /** The comparison wording: `{ live, busier, usual, quieter }` (see `PopularTimesLabels`). Property only. */
  @property({ attribute: false }) labels: Partial<PopularTimesLabels> | null = null;

  /**
   * After how many minutes since `now.updated` the live reading is said to be possibly out of
   * date (120; 0, negative or not a number: 120). Past it the live line and the chart's name add
   * “may be out of date”, and the live bar is drawn outlined only.
   */
  @property({ type: Number, attribute: 'stale-after' }) staleAfter = 120;

  /** `chart` (default) or `table`: the hours as a table. Reflected. */
  @property({ type: String, reflect: true }) view: 'chart' | 'table' = 'chart';

  @state() private inferredLevel = 2;
  /** The day button that holds the tab stop ('' : the shown day's). */
  @state() private focusDay: PopularTimesDayId | '' = '';
  @state() private announcement = '';
  /** The element's width, for thinning the hour labels (0 until measured). */
  @state() private width = 0;
  /** The clock the current hour and the live age follow; set each minute. */
  @state() private clock = Date.now();

  private readonly uid = `${TAG}-${++uid}`;
  /** The visitor is choosing a day: the tab stop stays on their button. */
  private choosing = false;
  private memo?: { raw: unknown; views: DayView[] };
  private resize?: ResizeObserver;
  private tickTimer?: ReturnType<typeof setTimeout>;
  private announcing?: ReturnType<typeof setTimeout>;
  private clearing?: ReturnType<typeof setTimeout>;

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
      installLightDomStyles(`${TAG}::structure`, unsafeCSS(structuralRules(TAG)), {
        root: node instanceof ShadowRoot || node instanceof Document ? node : undefined,
        scope: false,
      });
    }
    if (typeof ResizeObserver !== 'undefined') {
      this.resize ??= new ResizeObserver((entries) => {
        const w = entries[entries.length - 1]?.contentRect.width ?? 0;
        if (Math.abs(w - this.width) >= 1) this.width = w;
      });
      this.resize.observe(this);
    }
    this.ownerDocument.addEventListener('visibilitychange', this.onVisibility);
    this.clock = Date.now();
    this.scheduleTick();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.resize?.disconnect();
    this.ownerDocument.removeEventListener('visibilitychange', this.onVisibility);
    this.stopTick();
    clearTimeout(this.announcing);
    clearTimeout(this.clearing);
  }

  // ---- time

  /** One timer while connected and visible: each minute (aligned to the live age's minute). */
  private scheduleTick(): void {
    this.stopTick();
    if (!this.isConnected || this.ownerDocument.hidden) return;
    const tick = popularTimesTiming.tick;
    const at = this.liveReading?.at;
    const base = at !== undefined && Number.isFinite(at) ? at : 0;
    const into = (((Date.now() - base) % tick) + tick) % tick;
    this.tickTimer = setTimeout(
      () => {
        this.tickTimer = undefined;
        this.clock = Date.now();
        this.scheduleTick();
      },
      tick - into + 20,
    );
  }

  private stopTick(): void {
    clearTimeout(this.tickTimer);
    this.tickTimer = undefined;
  }

  private onVisibility = (): void => {
    if (this.ownerDocument.hidden) this.stopTick();
    else {
      this.clock = Date.now();
      this.scheduleTick();
    }
  };

  protected override willUpdate(changed: PropertyValues<this>): void {
    if (changed.has('now')) {
      this.clock = Date.now();
      if (this.isConnected) this.scheduleTick();
    }
    // The app moved the day: the tab stop follows it.
    if (changed.has('day') && !this.choosing) this.focusDay = '';
    this.choosing = false;
    // Read the days again on every update: an app may have changed them in place.
    this.memo = undefined;
  }

  // ---- data

  private get views(): DayView[] {
    const raw = this.days;
    if (this.memo?.raw !== raw) {
      const ok = raw && typeof raw === 'object';
      this.memo = {
        raw,
        views: DAY_IDS.map((id, i) =>
          readDay(ok && Object.hasOwn(raw, id) ? (raw as PopularTimesDays)[id] : undefined, i),
        ),
      };
    }
    return this.memo.views;
  }

  private get hasData(): boolean {
    return this.views.some((v) => v.status !== 'none');
  }

  /**
   * Today and the current hour in New York. After midnight, while the evening's day still has
   * that hour open (Monday's 25 at 1:30am on Tuesday) and today has no open hour of its own
   * then, today is the evening's day.
   */
  private get today(): { index: number; hour: number } {
    const at = this.clock;
    const [y, m, d] = dateInNewYork(at).split('-').map(Number) as [number, number, number];
    const index = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
    const hour = Math.floor(wallMinutes(at) / 60);
    if (hour < 6) {
      const prev = (index + 6) % 7;
      const openAt = (v: DayView, h: number) =>
        v.slots.some((s) => s.hour === h && s.state === 'open');
      if (openAt(this.views[prev]!, hour + 24) && !openAt(this.views[index]!, hour))
        return { index: prev, hour: hour + 24 };
    }
    return { index, hour };
  }

  private get shownIndex(): number {
    const i = DAY_IDS.indexOf(this.day as PopularTimesDayId);
    return i >= 0 ? i : this.today.index;
  }

  private get words(): PopularTimesLabels {
    const l = this.labels && typeof this.labels === 'object' ? this.labels : {};
    return {
      live: word(l.live, DEFAULT_LABELS.live),
      busier: word(l.busier, DEFAULT_LABELS.busier),
      usual: word(l.usual, DEFAULT_LABELS.usual),
      quieter: word(l.quieter, DEFAULT_LABELS.quieter),
    };
  }

  /** `now`, checked: null without a level, value or comparison. */
  private get liveReading() {
    const raw = this.now;
    if (!raw || typeof raw !== 'object') return undefined;
    const { level, height } = reading(raw);
    const c = raw.comparison;
    const comparison = c === 'busier' || c === 'usual' || c === 'quieter' ? c : null;
    if (!level && !comparison) return undefined;
    const at = parseInstant(raw.updated);
    const now = this.clock;
    // A time over five minutes ahead is no reading of this clock: no age, never stale.
    const timed = Number.isFinite(at) && at - now < 300000;
    const n = Number(this.staleAfter);
    const limit = Number.isFinite(n) && n > 0 ? n : 120;
    return { level, height, comparison, at, timed, stale: timed && now - at > limit * 60000 };
  }

  /** The live reading in words: the comparison, else the level ("busier than usual", "very busy"). */
  private livePhrase(live: NonNullable<UvalibPopularTimes['liveReading']>): string {
    return live.comparison ? this.words[live.comparison] : LEVEL_WORDS[live.level!].toLowerCase();
  }

  private get level(): number {
    const n = Math.trunc(Number(this.headingLevel));
    return n >= 1 && n <= 6 ? n : this.inferredLevel;
  }

  /** The sentence that names the chart. */
  private summary(view: DayView, isToday: boolean): string {
    const name = DAY_NAMES[view.index]!;
    let peak = view.slots[0]!;
    for (const s of view.slots) if (s.state === 'open' && s.height > peak.height) peak = s;
    let text = `Usually busiest around ${hourText(peak.hour)} on ${name}.`;
    const live = this.liveReading;
    if (isToday && live)
      text += ` ${this.words.live}: ${this.livePhrase(live)}${live.stale ? ', may be out of date' : ''}.`;
    return text;
  }

  // ---- actions

  private choose(index: number): void {
    const id = DAY_IDS[index]!;
    this.focusDay = id;
    if (index === this.shownIndex) return;
    this.choosing = true;
    this.day = id;
    this.dispatchEvent(
      new CustomEvent<PopularTimesDayChangeDetail>(`${TAG}-day-change`, {
        detail: { day: id },
        bubbles: true,
        composed: true,
      }),
    );
    trackEvent(this, [TAG, 'day-change', '', index + 1]);
    this.announce(`Showing ${DAY_NAMES[index]}`);
  }

  private onDayKey = (e: KeyboardEvent): void => {
    const button = (e.target as Element).closest<HTMLButtonElement>('.pt-day');
    if (!button) return;
    const from = Number(button.dataset.index);
    const rtl = getComputedStyle(this).direction === 'rtl';
    let to: number;
    switch (e.key) {
      case 'ArrowRight':
        to = from + (rtl ? -1 : 1);
        break;
      case 'ArrowLeft':
        to = from + (rtl ? 1 : -1);
        break;
      case 'Home':
        to = 0;
        break;
      case 'End':
        to = 6;
        break;
      default:
        return;
    }
    e.preventDefault();
    to = (to + 7) % 7;
    this.focusDay = DAY_IDS[to]!;
    this.updateComplete.then(() =>
      this.renderRoot.querySelector<HTMLElement>(`.pt-day[data-index="${to}"]`)?.focus(),
    );
  };

  private onToggle = (): void => {
    const table = this.view !== 'table';
    this.view = table ? 'table' : 'chart';
    trackEvent(this, [TAG, table ? 'show-table' : 'show-chart']);
  };

  private announce(text: string): void {
    clearTimeout(this.clearing);
    clearTimeout(this.announcing);
    this.announcement = '';
    this.announcing = setTimeout(() => {
      this.announcement = text;
      this.clearing = setTimeout(() => (this.announcement = ''), popularTimesTiming.clear);
    }, popularTimesTiming.announce);
  }

  // ---- render

  private renderDays(shown: number, today: number) {
    const focus = this.focusDay ? DAY_IDS.indexOf(this.focusDay) : shown;
    return html`<div
      class="pt-days"
      part="days"
      role="group"
      aria-label="Day of the week"
      @keydown=${this.onDayKey}
    >
      ${DAY_NAMES.map((name, i) => {
        const isToday = i === today;
        return html`<button
          type="button"
          class="pt-day"
          part="day"
          data-index=${i}
          aria-pressed=${i === shown ? 'true' : 'false'}
          tabindex=${i === focus ? '0' : '-1'}
          @click=${() => this.choose(i)}
        >
          <span
            >${name.slice(0, 3)}<span class="visually-hidden"
              >${name.slice(3)}${isToday ? ', today' : ''}</span
            ></span
          >${isToday ? html`<span class="pt-mark" aria-hidden="true"></span>` : nothing}
        </button>`;
      })}
    </div>`;
  }

  private renderChart(view: DayView, nowHour: number | null, isToday: boolean) {
    const slots = view.slots;
    const n = slots.length;
    const width = this.width;
    const slotPx = width ? width / n : 0;
    const step = slotPx ? (STEPS.find((k) => k * slotPx >= LABEL_PX) ?? 12) : 3;
    const columns = styleMap({ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` });
    const live = this.liveReading;
    const edge = (i: number) => (i === 0 ? 'pt-start' : i === n - 1 ? 'pt-end' : '');
    return html`<div
      class="pt-chart"
      part="chart"
      role="img"
      aria-label=${this.summary(view, isToday)}
    >
      <div class="pt-plot" style=${columns}>
        ${slots.map((s, i) => {
          const now = s.hour === nowHour;
          return html`<div class="pt-slot ${now ? 'pt-now' : ''}" data-hour=${s.hour}>
            ${
              s.state === 'open'
                ? html`<div class="pt-bar" style=${styleMap({ '--pt-h': String(s.height) })}></div>`
                : nothing
            }
            ${
              now && live?.height !== null && live?.height !== undefined
                ? html`<div
                    class="pt-live-bar ${live.stale ? 'pt-stale' : ''}"
                    style=${styleMap({ '--pt-h': String(live.height) })}
                  ></div>`
                : nothing
            }
            ${now ? html`<span class="pt-now-word ${edge(i)}">Now</span>` : nothing}
          </div>`;
        })}
      </div>
      <div class="pt-axis" style=${columns}>
        ${slots.map((s, i) =>
          (s.hour % 24) % step === 0
            ? html`<span class="pt-tick ${edge(i)}">${hourText(s.hour)}</span>`
            : html`<span></span>`,
        )}
      </div>
    </div>`;
  }

  private renderTable(view: DayView, nowHour: number | null, isToday: boolean) {
    const live = this.liveReading;
    const name = DAY_NAMES[view.index]!;
    return html`<table class="pt-table" part="table">
      <caption class="visually-hidden">
        Popular times on ${name}${isToday ? ' (today)' : ''}, Eastern Time
      </caption>
      <thead>
        <tr>
          <th scope="col">Hour</th>
          <th scope="col">Usually</th>
        </tr>
      </thead>
      <tbody>
        ${view.slots.map((s) => {
          const now = s.hour === nowHour;
          const usual =
            s.state === 'open'
              ? LEVEL_WORDS[s.level!]
              : s.state === 'closed'
                ? 'Closed'
                : 'No data';
          let liveText = '';
          if (now && live) {
            const parts = [
              live.level ? LEVEL_WORDS[live.level].toLowerCase() : '',
              live.comparison ? this.words[live.comparison] : '',
            ].filter(Boolean);
            liveText = `${this.words.live}: ${parts.join(', ')}`;
          }
          return html`<tr class=${now ? 'pt-now' : ''}>
            <th scope="row">${hourText(s.hour)}${now ? ' (now)' : ''}</th>
            <td>
              ${usual}${
                liveText
                  ? html`<span class="visually-hidden">. </span
                      ><span class="pt-live-cell">${liveText}</span>`
                  : nothing
              }
            </td>
          </tr>`;
        })}
      </tbody>
    </table>`;
  }

  private renderLive() {
    const live = this.liveReading;
    if (!live) return nothing;
    const now = this.clock;
    const timed = live.timed;
    return html`<p class="pt-live" part="live">
      <span class="pt-live-word">${this.words.live}:</span> ${this.livePhrase(live)}${
        timed
          ? html`, updated
              <time datetime=${new Date(live.at).toISOString()}>${ageText(now - live.at)}</time>`
          : nothing
      }${live.stale ? ', may be out of date' : ''}
    </p>`;
  }

  protected override render() {
    const heading = html`<div
      class="pt-heading"
      part="heading"
      role="heading"
      aria-level=${this.level}
    >
      ${word(this.label, 'Popular times')}
    </div>`;
    const status = html`<span class="visually-hidden" role="status" aria-atomic="true"
      >${this.announcement}</span
    >`;
    if (!this.hasData) {
      return html`${heading}
        <p class="pt-empty">No popular times to show.</p>
        ${status}`;
    }
    const today = this.today;
    const shown = this.shownIndex;
    const view = this.views[shown]!;
    const name = DAY_NAMES[shown]!;
    const isToday = shown === today.index;
    // The current hour is marked only when it is an open hour of today's chart.
    const nowHour =
      isToday && view.slots.some((s) => s.hour === today.hour && s.state === 'open')
        ? today.hour
        : null;
    const table = this.view === 'table';
    const viewId = `${this.uid}-view`;
    let body;
    if (view.status === 'open')
      body = table
        ? this.renderTable(view, nowHour, isToday)
        : this.renderChart(view, nowHour, isToday);
    else
      body = html`<p class="pt-empty">
        ${view.status === 'closed' ? `Closed on ${name}.` : `No popular times for ${name}.`}
      </p>`;
    return html`${heading} ${this.renderDays(shown, today.index)}
      <div class="pt-view" id=${viewId}>${body}</div>
      <div class="pt-foot">
        ${this.renderLive()}
        ${
          view.status === 'open'
            ? html`<button
                type="button"
                class="pt-toggle"
                part="toggle"
                aria-expanded=${table ? 'true' : 'false'}
                aria-controls=${viewId}
                @click=${this.onToggle}
              >
                ${table ? 'Show as a chart' : 'Show as a table'}
              </button>`
            : nothing
        }
      </div>
      ${status}`;
  }
}
