import { css, html, nothing, unsafeCSS, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import { styleMap } from 'lit/directives/style-map.js';
import { trackEvent } from '../../base/analytics.js';
import { UvalibElement } from '../../base/UvalibElement.js';
import { precedingHeadingLevel } from '../../base/heading-level.js';
import { installLightDomStyles } from '../../base/light-dom-styles.js';
import { accessible } from '../../styles/accessible.js';
import {
  addDays,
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

/** One of today's hours so far (`today.hours`): as a day's hour, without `closed`. */
export interface PopularTimesTodayHour {
  /** The clock hour, 0–29, as in `days` (24–29: after midnight, the evening's day). */
  hour: number;
  /** How busy it was, 0–100 on the same scale as the days' values. */
  value?: number;
  /** How busy it was, in words; wins over `value` for the words. */
  level?: PopularTimesLevel;
}

/** The `today` property: how busy today has been so far, hour by hour. */
export interface PopularTimesToday {
  /** Today's past hours. The current hour and later are ignored (the live reading is now). */
  hours?: PopularTimesTodayHour[];
  /** The opening day these hours belong to, `YYYY-MM-DD` in New York; another day's are ignored. */
  date?: string;
  /** Replaces the derived sentence in the chart's name ("Busier than usual in the afternoon."). */
  summary?: string;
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
  /** The key's usual bars, and the table's column (default `Usually`). */
  usually: string;
  /** The key's live bar, and the word above the current hour (default `Now`). */
  now: string;
  /** The key's marks for today's past hours (default `Today so far`). */
  todaySoFar: string;
  /** The table's column for today (default `Today`). */
  today: string;
}

/** `day-control`: how the day is chosen. */
export type PopularTimesDayControl = 'auto' | 'stepper' | 'buttons';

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
  usually: 'Usually',
  now: 'Now',
  todaySoFar: 'Today so far',
  today: 'Today',
};
const LEVELS = Object.keys(LEVEL_HEIGHT);
/** Axis labels: every k hours, the smallest k whose labels fit. */
const STEPS = [1, 2, 3, 4, 6];
/** About the width an hour label needs ("12pm" at 0.75rem, and a gap), in px. */
const LABEL_PX = 36;
/**
 * Under this width of the element (seven 44px buttons need 308px) the days become the one-row
 * stepper (or, with `day-control="buttons"`, two rows) and the live age is shortened.
 */
const NARROW = '308px';

/** The live age, short, for narrow widths: `just now`, `5 min ago`, `3 hr ago`, `2 days ago` (as `ageText`). */
export function shortAgeText(ms: number): string {
  const m = Math.floor(ms / 60000);
  return m < 1
    ? 'just now'
    : m < 60
      ? `${m} min ago`
      : m < 2880
        ? `${Math.floor(m / 60)} hr ago`
        : `${Math.floor(m / 1440)} days ago`;
}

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

/** One of today's past hours compared with a usual day: 1 busier, 0 as usual, -1 quieter. */
type Compared = [hour: number, d: number];

const PARTS = ['morning', 'afternoon', 'evening'];
/** Morning before 12, afternoon 12 to 5pm, evening 5pm and later (with 24–29, after midnight). */
const partOf = (hour: number) => (hour < 12 ? 0 : hour < 17 ? 1 : 2);
const busier = (d: number) => (d > 0 ? 'busier' : 'quieter');
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);

/**
 * Today so far in one sentence (none under two compared hours): every hour the same way, "Busier
 * than usual today so far."; else each part of the day with at least two hours, more than half
 * of them one way, says so ("Busier than usual in the afternoon.", "… most of the afternoon.",
 * "Busier than usual in the morning, quieter in the afternoon."); else more than half of all
 * one way, "… most of the day so far."; else half or more as usual, "About as busy as usual
 * today so far."; else "Busier and quieter than usual at times today so far."
 */
export function todaySentence(hours: Compared[]): string {
  const n = hours.length;
  if (n < 2) return '';
  const count = (d: number, of = hours) => of.filter((h) => h[1] === d).length;
  for (const d of [1, -1]) if (count(d) === n) return `${cap(busier(d))} than usual today so far.`;
  const parts: [part: number, d: number, all: boolean][] = [];
  PARTS.forEach((_, p) => {
    const of = hours.filter(([h]) => partOf(h) === p);
    for (const d of [1, -1])
      if (of.length > 1 && count(d, of) * 2 > of.length)
        parts.push([p, d, count(d, of) === of.length]);
  });
  if (parts.length) {
    const d = parts[0]![1];
    const these = parts.filter((v) => v[1] === d);
    const others = parts.filter((v) => v[1] !== d);
    // "in the morning" when all its hours were, "most of the morning" when more than half.
    const named = (of: typeof parts) =>
      `${of.every((v) => v[2]) ? 'in' : 'most of'} the ${of.map((v) => PARTS[v[0]]).join(' and ')}`;
    if (others.length)
      return `${cap(busier(d))} than usual ${named(these)}, ${busier(-d)} ${named(others)}.`;
    if (these.length > 1) return `${cap(busier(d))} than usual most of the day so far.`;
    return `${cap(busier(d))} than usual ${named(these)}.`;
  }
  for (const d of [1, -1])
    if (count(d) * 2 > n) return `${cap(busier(d))} than usual most of the day so far.`;
  if (count(0) * 2 >= n) return 'About as busy as usual today so far.';
  const b = count(1) > 0;
  const q = count(-1) > 0;
  return `${b && q ? 'Busier and quieter' : cap(busier(b ? 1 : -1))} than usual at times today so far.`;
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
  ${host} .pt-stepper {
    display: none;
    grid-template-columns: 44px minmax(0, 1fr) 44px;
    align-items: stretch;
    /* Compact when forced on a wide page: the buttons beside the name, at the inline start. */
    max-inline-size: 20rem;
    margin: 0 0 0.25rem;
  }
  ${host} .pt-control[data-control='stepper'] .pt-days { display: none; }
  ${host} .pt-control[data-control='stepper'] .pt-stepper { display: grid; }
  ${host} .pt-step {
    display: flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    min-block-size: 44px;
    min-inline-size: 44px;
    margin: 0;
    padding: 0;
    font-family: inherit;
    line-height: 1;
    cursor: pointer;
  }
  ${host} .pt-step-day {
    display: flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    min-block-size: 44px;
    min-inline-size: 0;
    padding: 0 0.25rem;
    text-align: center;
    line-height: 1.2;
  }
  ${host} .pt-age-short { display: none; }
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
  ${host} .pt-bar, ${host} .pt-live-bar, ${host} .pt-today-bar {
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
  ${host} .pt-live-bar, ${host} .pt-today-bar { inset-inline: 25%; border: 1px solid; background: Canvas; }
  /* Today so far: hollow (the background's fill), its level a 2px edge. */
  ${host} .pt-today-bar { border-block-start-width: 2px; }
  ${host} .pt-key {
    display: flex;
    flex-wrap: wrap;
    gap: 0 0.75rem;
    margin-block-start: 0.25rem;
    font-size: 0.75rem;
    line-height: 1.25;
  }
  ${host} .pt-key-item { display: inline-flex; align-items: center; gap: 0.25rem; white-space: nowrap; }
  /* A swatch is a small slot: the same marks, so it is drawn as they are. */
  ${host} .pt-sw { position: relative; display: inline-block; inline-size: 1rem; block-size: 0.75rem; }
  ${host} .pt-sw > * { --pt-h: 100; }
  ${host} .pt-sw > * + * { --pt-h: 70; }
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
    ${host} .pt-control:not([data-control='buttons']) .pt-days { display: none; }
    ${host} .pt-control:not([data-control='buttons']) .pt-stepper { display: grid; }
    ${host} .pt-age-short { display: inline; }
    /* The toggle's words take two lines, so the live line beside it has room. */
    ${host} .pt-toggle { max-inline-size: 5.5em; padding-inline: 0.5rem; line-height: 1.15; text-wrap: balance; }
    ${host} .pt-age-full {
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
 * its name. Under 308px of the element's own width (an MCP App's padded 288px), or with
 * `day-control="stepper"`, they are one 44px row instead: a "Previous day" button, the day's name
 * ("Tuesday, today": today in words) and a "Next day" button, in the same "Day of the week" group.
 * Enter or Space (or a click) steps one day, Left and Right arrows step too (Right is next; in
 * right-to-left, Left), Home is Monday and End Sunday, days wrap around (Sunday to Monday), and
 * holding a key steps once. The name is not a live region: the same polite status says "Showing
 * Wednesday" once. `day-control="buttons"` keeps the buttons (two rows under 308px). When the form
 * changes under focus, focus moves to the stepper's day name or to the day buttons' tab stop.
 * The stepper is at most 20rem wide, at the inline start.
 * The chart is one image named by a sentence ("Usually busiest around 2pm on
 * Tuesday. Live: busier than usual."); "Show as a table" swaps in the same hours as a table,
 * for everyone. The live line ("Live: busier than usual, updated 5 minutes ago") is always
 * text; its age is kept current each minute and never announced. Under 308px the age is short on
 * screen ("5 min ago", "3 hr ago", "2 days ago", "just now"), with the full words in the `<time>`'s
 * `title` and for screen readers. Past `stale-after` minutes
 * (120) it adds “may be out of date” (“Live: busier than usual, updated 3 hours ago, may be out of
 * date”) and the live bar is drawn outlined only. The table's caption says the times are Eastern
 * Time.
 *
 * Today so far: `today` (`{ hours: [{ hour, value?, level? }], date?, summary? }`, the same value
 * and level rules as `days`) is drawn on today's chart only, for the hours before the current one
 * (later hours are ignored; a `date`, `YYYY-MM-DD` in New York, other than today's opening day
 * drops it all): a narrow hollow bar (the surface's fill, a text-coloured edge, 2px on top) over
 * each usual bar, in the same lane as the live bar (narrow, filled orange), so filled and hollow
 * tell now from earlier without colour. The table gains a "Today" column: the level, the live
 * reading on the current hour (moved there from the Usually cell), "—" ("No reading" for screen
 * readers) for an hour gone by without one, nothing for the current hour without a live reading
 * and the hours to come. Only the day's open hours get a mark. The chart's name adds
 * one sentence, `today.summary` or the rule's (`todaySentence`): each past hour's level against
 * the usual level (busier, quieter or as usual), morning before 12, afternoon 12 to 5pm, evening
 * after; under two hours, nothing.
 *
 * The key: one row under the hour labels, "Usually" (a usual bar), "Now" (the live bar over the
 * striped current hour, when it is drawn) and "Today so far" (when today's marks are), each
 * swatch drawn with the marks' own classes, so it matches them in dark mode and forced colours.
 * It is part of the chart's image (no list, not announced): the chart's name says the same.
 * About 20px; `hide-key` leaves it out. `labels` changes its words.
 *
 * @tagname uvalib-popular-times
 * @fires uvalib-popular-times-day-change - The visitor chose another day. `detail` is `{ day }` (`mon` … `sun`). Not fired when the app sets `day`. Bubbles and is composed.
 * @fires uvalib-analytics-event - For `<site-analytics>`, on the visitor's actions only: `['uvalib-popular-times', 'day-change', '', <1–7, Monday 1>]` and `['uvalib-popular-times', 'show-table' | 'show-chart']`. Never the place's name or the label. Bubbles and is composed.
 * @csspart heading - The heading (`label`).
 * @csspart days - The group of day buttons, and the stepper's group.
 * @csspart day - Each day button.
 * @csspart step - The stepper's Previous day and Next day buttons.
 * @csspart step-day - The stepper's day name.
 * @csspart chart - The chart (`role="img"`).
 * @csspart key - The key under the bars.
 * @csspart table - The table view.
 * @csspart live - The live line.
 * @csspart toggle - The Show as a table / Show as a chart button.
 * @cssprop [--uvalib-popular-times-chart-height=4rem] - The bars' box, with the "Now" word above them.
 * @cssprop [--uvalib-popular-times-min-height=0] - Height held, before the element upgrades (base.css) and after.
 * @cssprop --uva-color-accent-bg - Dark-mode role token: the bars and the chosen day (else `--uva-brand-blue`).
 * @cssprop --uva-color-on-accent - Dark-mode role token: the chosen day's text (else #fff).
 * @cssprop --uva-color-current - Dark-mode role token: the live bar (else `--uva-brand-orange`).
 * @cssprop --uva-color-link - Dark-mode role token: the heading and the buttons (else `--uva-brand-blue`).
 * @cssprop --uva-color-text - Dark-mode role token: the "Now" word and the live and today bars' edges (else #2b2b2b).
 * @cssprop --uva-color-text-muted - Dark-mode role token: hour labels and the live line (else #4b5563).
 * @cssprop --uva-color-surface-raised - Dark-mode role token: the buttons and today's hollow bars (else #fff).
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
      .pt-step {
        border: 1px solid ${CONTROL};
        border-radius: 0.3rem;
        background: ${RAISED};
        color: ${LINK};
        font-size: 1.375rem;
        font-weight: 700;
      }
      .pt-step:hover {
        border-color: ${LINK};
      }
      .pt-step:focus-visible,
      .pt-step-day:focus {
        outline: 3px solid ${FOCUS};
        outline-offset: 2px;
      }
      .pt-step-day {
        color: ${TEXT};
        font-size: 0.875rem;
        font-weight: 700;
      }
      .pt-chart {
        color: ${MUTED};
      }
      /* .pt-chart first: these outrank the structural rules (:host or the tag before them). */
      .pt-chart .pt-plot {
        color: ${ACCENT};
        border-block-end-color: ${CONTROL};
      }
      .pt-chart .pt-sw {
        color: ${ACCENT};
      }
      /* Today so far: hollow, the surface's fill; a light (dark-mode: dark) slit in a usual bar. */
      .pt-chart .pt-today-bar {
        border-color: ${TEXT};
        background: ${RAISED};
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
        .pt-step,
        .pt-toggle {
          border-color: ButtonText;
          color: ButtonText;
        }
        .pt-step-day {
          color: CanvasText;
        }
        .pt-day[aria-pressed='true'] {
          forced-color-adjust: none;
          border-color: Highlight;
          background: Highlight;
          color: HighlightText;
        }
        .pt-chart,
        .pt-chart .pt-plot,
        .pt-chart .pt-sw {
          color: CanvasText;
          border-block-end-color: CanvasText;
        }
        .pt-chart .pt-bar,
        .pt-chart .pt-live-bar,
        .pt-chart .pt-today-bar {
          forced-color-adjust: none;
        }
        .pt-chart .pt-today-bar {
          border-color: CanvasText;
          background: Canvas;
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

  /**
   * How busy today has been so far (see `PopularTimesToday`): `{ hours: [{ hour, value?, level? }],
   * date?, summary? }`, drawn on today's chart only, for the hours before the current one.
   * Property only.
   */
  @property({ attribute: false }) today: PopularTimesToday | null = null;

  /** No key under the bars (for a tight App). */
  @property({ type: Boolean, attribute: 'hide-key' }) hideKey = false;

  /** The day shown, `mon` … `sun`; reflected once given or chosen. Unset (default), empty or invalid: today in New York. */
  @property({ type: String, reflect: true }) day?: string;

  /** The heading, e.g. `Popular times at Clemons Library` (default `Popular times`). */
  @property({ type: String }) label = 'Popular times';

  /** `aria-level` (1–6) of the heading. Default: one below the heading before the element, or 2. */
  @property({ type: Number, attribute: 'heading-level' }) headingLevel?: number;

  /**
   * The wording: `{ live, busier, usual, quieter }` for the comparison, `{ usually, now, todaySoFar }`
   * for the key, `today` for the table's column (see `PopularTimesLabels`). Property only.
   */
  @property({ attribute: false }) labels: Partial<PopularTimesLabels> | null = null;

  /**
   * After how many minutes since `now.updated` the live reading is said to be possibly out of
   * date (120; 0, negative or not a number: 120). Past it the live line and the chart's name add
   * “may be out of date”, and the live bar is drawn outlined only.
   */
  @property({ type: Number, attribute: 'stale-after' }) staleAfter = 120;

  /** `chart` (default) or `table`: the hours as a table. Reflected. */
  @property({ type: String, reflect: true }) view: 'chart' | 'table' = 'chart';

  /**
   * How the day is chosen: `auto` (default; also any other value) gives the seven day buttons,
   * and under 308px of the element's own width the one-row stepper (Previous day, the day's name,
   * Next day); `stepper` always the stepper; `buttons` always the buttons (two rows under 308px).
   */
  @property({ type: String, attribute: 'day-control' }) dayControl: PopularTimesDayControl = 'auto';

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
  /** Whether the stepper was the form on screen when last looked at (undefined: not yet). */
  private stepperShown?: boolean;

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
        this.syncForm();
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

  protected override updated(changed: PropertyValues<this>): void {
    if (changed.has('dayControl')) this.syncForm();
  }

  // ---- the day control's two forms

  private get control(): PopularTimesDayControl {
    const c = this.dayControl;
    return c === 'stepper' || c === 'buttons' ? c : 'auto';
  }

  private get focused(): Element | null {
    const a =
      this.renderRoot instanceof ShadowRoot
        ? this.renderRoot.activeElement
        : document.activeElement;
    return a && a !== this && (this.renderRoot as Node).contains(a) ? a : null;
  }

  /**
   * The CSS chooses the form (the container query, or `day-control`). When it changes, focus on
   * the form now hidden moves to the other: a day button to the stepper's day name, the stepper
   * to the day buttons' tab stop.
   */
  private syncForm(lost?: Element): void {
    const stepper = this.renderRoot.querySelector<HTMLElement>('.pt-stepper');
    if (!stepper) return;
    const shown = getComputedStyle(stepper).display !== 'none';
    const was = this.stepperShown;
    this.stepperShown = shown;
    if (!lost && (was === undefined || was === shown)) return;
    const from = lost ?? this.focused;
    if (!from?.closest(shown ? '.pt-days' : '.pt-stepper')) return;
    const to = shown
      ? stepper.querySelector<HTMLElement>('.pt-step-day')
      : this.renderRoot.querySelector<HTMLElement>('.pt-day[tabindex="0"]');
    to?.focus();
  }

  /** An engine that blurs a control as the CSS hides it: catch it here, after the layout. */
  private onControlFocusOut = (e: FocusEvent): void => {
    const target = e.target as HTMLElement;
    if (e.relatedTarget) return;
    requestAnimationFrame(() => {
      if (!target.getClientRects().length && !this.focused) this.syncForm(target);
    });
  };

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
  private get current(): { index: number; hour: number; date: string } {
    const at = this.clock;
    const date = dateInNewYork(at);
    const [y, m, d] = date.split('-').map(Number) as [number, number, number];
    const index = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
    const hour = Math.floor(wallMinutes(at) / 60);
    if (hour < 6) {
      const prev = (index + 6) % 7;
      const openAt = (v: DayView, h: number) =>
        v.slots.some((s) => s.hour === h && s.state === 'open');
      if (openAt(this.views[prev]!, hour + 24) && !openAt(this.views[index]!, hour))
        return { index: prev, hour: hour + 24, date: addDays(date, -1) };
    }
    return { index, hour, date };
  }

  /** `today`, checked: null unless an object for this opening day (`date`, when given). */
  private get todayData(): PopularTimesToday | null {
    const t = this.today;
    if (!t || typeof t !== 'object') return null;
    return typeof t.date === 'string' && t.date && t.date !== this.current.date ? null : t;
  }

  /** Today's readings by hour: on today's chart only, on its open hours before the current one. */
  private todayMarks(view: DayView): Map<number, { level: PopularTimesLevel; height: number }> {
    const marks = new Map<number, { level: PopularTimesLevel; height: number }>();
    const t = this.todayData;
    const cur = this.current;
    const slots = view.slots;
    if (!t || view.index !== cur.index || !slots.length) return marks;
    for (const h of Array.isArray(t.hours) ? t.hours : []) {
      if (!h || typeof h !== 'object') continue;
      const hour = h.hour;
      if (
        !Number.isInteger(hour) ||
        hour >= cur.hour ||
        marks.has(hour) ||
        !slots.some((s) => s.hour === hour && s.state === 'open')
      )
        continue;
      const { level, height } = reading(h);
      if (level) marks.set(hour, { level, height: height ?? 0 });
    }
    return marks;
  }

  private get shownIndex(): number {
    const i = DAY_IDS.indexOf(this.day as PopularTimesDayId);
    return i >= 0 ? i : this.current.index;
  }

  private get words(): PopularTimesLabels {
    const l = this.labels && typeof this.labels === 'object' ? this.labels : {};
    return {
      live: word(l.live, DEFAULT_LABELS.live),
      busier: word(l.busier, DEFAULT_LABELS.busier),
      usual: word(l.usual, DEFAULT_LABELS.usual),
      quieter: word(l.quieter, DEFAULT_LABELS.quieter),
      usually: word(l.usually, DEFAULT_LABELS.usually),
      now: word(l.now, DEFAULT_LABELS.now),
      todaySoFar: word(l.todaySoFar, DEFAULT_LABELS.todaySoFar),
      today: word(l.today, DEFAULT_LABELS.today),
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
  private summary(
    view: DayView,
    isToday: boolean,
    marks: ReturnType<UvalibPopularTimes['todayMarks']>,
  ): string {
    const name = DAY_NAMES[view.index]!;
    let peak = view.slots[0]!;
    for (const s of view.slots) if (s.state === 'open' && s.height > peak.height) peak = s;
    let text = `Usually busiest around ${hourText(peak.hour)} on ${name}.`;
    // Today so far: the app's sentence, else the rule's (levels compared hour by hour).
    const own = isToday ? word(this.todayData?.summary, '') : '';
    const so = own
      ? own.replace(/([^.!?])$/, '$1.')
      : todaySentence(
          view.slots
            .filter((s) => s.state === 'open' && marks.has(s.hour))
            .map((s) => [
              s.hour,
              Math.sign(LEVELS.indexOf(marks.get(s.hour)!.level) - LEVELS.indexOf(s.level!)),
            ]),
        );
    if (so) text += ` ${so}`;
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

  private onStepKey = (e: KeyboardEvent): void => {
    if (!(e.target as Element).closest('.pt-step')) return;
    // Holding Enter would click on every repeat: a held key steps once.
    if (e.repeat && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      return;
    }
    const from = this.shownIndex;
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
    // Holding a key steps once: no run of changes.
    if (e.repeat) return;
    this.choose((to + 7) % 7);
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

  private renderStepper(shown: number, today: number) {
    const name = (i: number) => `${DAY_NAMES[i]}${i === today ? ', today' : ''}`;
    return html`<div
      class="pt-stepper"
      part="days"
      role="group"
      aria-label="Day of the week"
      @keydown=${this.onStepKey}
    >
      <button
        type="button"
        class="pt-step"
        part="step"
        aria-label="Previous day"
        @click=${() => this.choose((shown + 6) % 7)}
      >
        <span aria-hidden="true">‹</span>
      </button>
      <span class="pt-step-day" part="step-day" tabindex="-1">${name(shown)}</span>
      <button
        type="button"
        class="pt-step"
        part="step"
        aria-label="Next day"
        @click=${() => this.choose((shown + 1) % 7)}
      >
        <span aria-hidden="true">›</span>
      </button>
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
    const w = this.words;
    const marks = this.todayMarks(view);
    const liveShown = nowHour !== null && live?.height !== null && live?.height !== undefined;
    const stale = live?.stale ? 'pt-stale' : '';
    const edge = (i: number) => (i === 0 ? 'pt-start' : i === n - 1 ? 'pt-end' : '');
    // The key is inside the image: its words are what the chart's name says in a sentence.
    const item = (mark: unknown, label: string, now = false) =>
      html`<span class="pt-key-item"
        ><span class="pt-sw ${now ? 'pt-now' : ''}"><span class="pt-bar"></span>${mark}</span
        >${label}</span
      >`;
    return html`<div
      class="pt-chart"
      part="chart"
      role="img"
      aria-label=${this.summary(view, isToday, marks)}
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
              marks.has(s.hour)
                ? html`<div
                    class="pt-today-bar"
                    style=${styleMap({ '--pt-h': String(marks.get(s.hour)!.height) })}
                  ></div>`
                : nothing
            }
            ${
              now && live?.height !== null && live?.height !== undefined
                ? html`<div
                    class="pt-live-bar ${stale}"
                    style=${styleMap({ '--pt-h': String(live.height) })}
                  ></div>`
                : nothing
            }
            ${now ? html`<span class="pt-now-word ${edge(i)}">${w.now}</span>` : nothing}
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
      ${
        this.hideKey
          ? nothing
          : html`<div class="pt-key" part="key">
              ${item(nothing, w.usually)}
              ${liveShown ? item(html`<span class="pt-live-bar ${stale}"></span>`, w.now, true) : nothing}
              ${marks.size ? item(html`<span class="pt-today-bar"></span>`, w.todaySoFar) : nothing}
            </div>`
      }
    </div>`;
  }

  private renderTable(view: DayView, nowHour: number | null, isToday: boolean) {
    const live = this.liveReading;
    const name = DAY_NAMES[view.index]!;
    const w = this.words;
    // With today's readings, a Today column: the level, the live reading on the current hour,
    // "No reading" for an hour gone by without one, and nothing for this hour and those to come.
    const marks = this.todayMarks(view);
    const hour = this.current.hour;
    return html`<table class="pt-table" part="table">
      <caption class="visually-hidden">
        Popular times on ${name}${isToday ? ' (today)' : ''}, Eastern Time
      </caption>
      <thead>
        <tr>
          <th scope="col">Hour</th>
          <th scope="col">${w.usually}</th>
          ${marks.size ? html`<th scope="col">${w.today}</th>` : nothing}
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
            liveText = `${w.live}: ${parts.join(', ')}`;
          }
          const mark = marks.get(s.hour);
          return html`<tr class=${now ? 'pt-now' : ''}>
            <th scope="row">${hourText(s.hour)}${now ? ' (now)' : ''}</th>
            <td>
              ${usual}${
                liveText && !marks.size
                  ? html`<span class="visually-hidden">. </span
                      ><span class="pt-live-cell">${liveText}</span>`
                  : nothing
              }
            </td>
            ${
              !marks.size
                ? nothing
                : html`<td>
                    ${
                      liveText ||
                      (mark
                        ? LEVEL_WORDS[mark.level]
                        : s.hour < hour
                          ? html`<span aria-hidden="true">—</span
                              ><span class="visually-hidden">No reading</span>`
                          : nothing)
                    }
                  </td>`
            }
          </tr>`;
        })}
      </tbody>
    </table>`;
  }

  /** The age: in full, and under 308px short on screen with the full words for screen readers. */
  private renderAge(ms: number, at: number) {
    const full = ageText(ms);
    // Always both, even when the words are the same ("just now", "2 days ago"): under 308px
    // the full one is visually hidden, so the short one is what is on screen.
    return html`<time datetime=${new Date(at).toISOString()} title=${full}
      ><span class="pt-age-full">${full}</span
      ><span class="pt-age-short" aria-hidden="true">${shortAgeText(ms)}</span></time
    >`;
  }

  private renderLive() {
    const live = this.liveReading;
    if (!live) return nothing;
    const now = this.clock;
    const timed = live.timed;
    return html`<p class="pt-live" part="live">
      <span class="pt-live-word">${this.words.live}:</span> ${this.livePhrase(live)}${
        timed ? html`, updated ${this.renderAge(now - live.at, live.at)}` : nothing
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
    const today = this.current;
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
    const control = html`<div
      class="pt-control"
      data-control=${this.control}
      @focusout=${this.onControlFocusOut}
    >
      ${this.renderDays(shown, today.index)} ${this.renderStepper(shown, today.index)}
    </div>`;
    return html`${heading} ${control}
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
