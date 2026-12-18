/**
 * Loan and hold status helpers for Library account views (checkouts, holds, requests) in pages
 * and MCP Apps (issue #113): a loan's or hold's status in words, its tone, and a rank to sort
 * by, as `<uvalib-loan-status>` shows them. Pure functions: no DOM, no Lit, no requests, and no
 * run-time imports. Their own entry (`@uvalib/web-components/loans.js`, CDN
 * `…/web-components/v1/loans.js`), not in the package root, so an app can word and sort a list
 * without loading the element.
 *
 * Dates are New York dates, in the library's style ("Monday, December 21", "December 22,
 * 2027"): the same `Intl.DateTimeFormat` options as the hours and time-slot components
 * (`timeZone: 'America/New_York'`, en-US), repeated here so this module imports nothing;
 * test/uvalib-loan-status.test.ts keeps the two in step.
 */

/** A loan's or hold's state, as the library system gives it. */
export type LoanState =
  'due' | 'overdue' | 'recalled' | 'lost' | 'claims-returned' | 'in-transit' | 'ready' | 'waiting';

/** What the status says, which decides its rank and tone. */
export type LoanStatusKind =
  | 'overdue'
  | 'recalled'
  | 'lost'
  | 'claims-returned'
  | 'due-soon'
  | 'ready'
  | 'due'
  | 'pickup-expired'
  | 'in-transit'
  | 'waiting'
  | 'none';

/** The badge colour, as base.css's `.uvalib-badge--<tone>` (`''`: the plain badge). The words always say it. */
export type LoanStatusTone = 'danger' | 'warning' | 'success' | 'info' | '';

/** A date or a date and time: ISO 8601 (`2027-12-22`, `2027-12-22T15:00`, `2027-12-22T20:00Z`), ms, or a Date. */
export type LoanDate = string | number | Date;

/** A loan or hold. Every field is optional; values that are not valid are ignored. */
export interface LoanStatusInput {
  /** When it is due. A date alone is due by the end of that New York day. */
  due?: LoanDate | null;
  state?: LoanState | string | null;
  /** A recall's return-by date; it wins over `due`, and alone marks the loan recalled. */
  recallDue?: LoanDate | null;
  /** A hold ready for pickup: the last day (or time) to pick it up. */
  pickupBy?: LoanDate | null;
  /** A waiting hold's place in line, from 1. */
  queuePosition?: number | string | null;
  /** Due within this many New York days (today is 0) is "due soon". Default 7. */
  soonDays?: number | string | null;
}

/** A date in the status line: its words and its `<time datetime>` value. */
export interface LoanStatusDate {
  text: string;
  datetime: string;
}

export interface LoanStatus {
  kind: LoanStatusKind;
  /** Lower first: see `LOAN_STATUS_RANK`. */
  rank: number;
  tone: LoanStatusTone;
  /** The line: "Due in 3 days, Monday, December 21". */
  text: string;
  /** The line in pieces: words, and each date with its `datetime`, for `<time>`. */
  parts: (string | LoanStatusDate)[];
  /** A recall, also once it is overdue (kind `overdue`). */
  recalled: boolean;
  /** The deadline that decides the status (ms; the end of the day for a date alone), if any. */
  deadline?: number;
}

/**
 * The sort order, attention first: overdue (a recall past its date included), recalled, lost,
 * claims returned, due soon, ready for pickup, due later, a pickup that has ended, in transit,
 * waiting, and no date.
 */
export const LOAN_STATUS_RANK: Readonly<Record<LoanStatusKind, number>> = Object.freeze({
  overdue: 0,
  recalled: 1,
  lost: 2,
  'claims-returned': 3,
  'due-soon': 4,
  ready: 5,
  due: 6,
  'pickup-expired': 7,
  'in-transit': 8,
  waiting: 9,
  none: 10,
});

const TONE: Record<LoanStatusKind, LoanStatusTone> = {
  overdue: 'danger',
  recalled: 'danger',
  lost: 'danger',
  'claims-returned': 'warning',
  'due-soon': 'warning',
  ready: 'success',
  due: '',
  'pickup-expired': '',
  'in-transit': 'info',
  waiting: 'info',
  none: '',
};

const STATES = new Set<string>([
  'due',
  'overdue',
  'recalled',
  'lost',
  'claims-returned',
  'in-transit',
  'ready',
  'waiting',
]);

/** Due soon within 7 New York days unless `soonDays` says otherwise. */
export const LOAN_SOON_DAYS = 7;

// --- New York time ------------------------------------------------------------------------

const ZONE = 'America/New_York';
const DAY = 86400000;
const formats = new Map<string, Intl.DateTimeFormat>();
const format = (key: string, options: Intl.DateTimeFormatOptions) => {
  let f = formats.get(key);
  if (!f) formats.set(key, (f = new Intl.DateTimeFormat('en-US', options)));
  return f;
};

interface Wall {
  y: number;
  m: number;
  d: number;
  h: number;
  mi: number;
  s: number;
}

/** The New York wall clock at the instant. */
function wallAt(at: number): Wall {
  const parts = format('wall', {
    timeZone: ZONE,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(at);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return {
    y: get('year'),
    m: get('month'),
    d: get('day'),
    h: get('hour') % 24,
    mi: get('minute'),
    s: get('second'),
  };
}

const wallUtc = (w: Wall) => Date.UTC(w.y, w.m - 1, w.d, w.h, w.mi, w.s);

/** New York's offset from UTC at the instant, in minutes (-300 in winter, -240 in summer). */
function offsetAt(at: number): number {
  return Math.round((wallUtc(wallAt(at)) - Math.floor(at / 1000) * 1000) / 60000);
}

/**
 * The instant of a New York wall time, as slot-time.ts's parseInstant reads it: the hour
 * repeated in autumn is its first occurrence; the hour skipped in spring is the hour after.
 */
function instantOf(w: Wall): number {
  const utc = wallUtc(w);
  const half = 12 * 3600000;
  const before = offsetAt(utc - half);
  const fits = [before, offsetAt(utc + half)]
    .map((o) => utc - o * 60000)
    .filter((t) => (utc - t) / 60000 === offsetAt(t));
  return fits.length ? Math.min(...fits) : utc - before * 60000;
}

const pad = (n: number, len = 2) => String(Math.abs(n)).padStart(len, '0');
const dateKey = (w: Pick<Wall, 'y' | 'm' | 'd'>) => `${pad(w.y, 4)}-${pad(w.m)}-${pad(w.d)}`;
const dayNumber = (w: Pick<Wall, 'y' | 'm' | 'd'>) => Date.UTC(w.y, w.m - 1, w.d) / DAY;

/** A moment in a status: a New York date, with its time unless it stands for the whole day. */
interface Moment {
  wall: Wall;
  /** False for a date alone, or a time at 00:00 or 23:59 (the whole day). */
  timed: boolean;
  /** The last instant it counts as not yet past. */
  end: number;
  /** For `<time datetime>`. */
  datetime: string;
}

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;
const WALL_TIME = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?$/;
const ZONED = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/i;

/** A real calendar date (not February 30). */
const realDate = (y: number, m: number, d: number) => {
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
};

/** An instant (ms), or NaN: zoned ISO strings as written, zone-less ones as New York wall time. */
function instant(value: unknown): number {
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'number') return Number.isFinite(value) ? value : NaN;
  if (typeof value !== 'string') return NaN;
  const s = value.trim();
  // ms as text (an attribute: now="1766070000000").
  if (/^-?\d{10,}$/.test(s)) return Number(s);
  if (ZONED.test(s))
    return realDate(+s.slice(0, 4), +s.slice(5, 7), +s.slice(8, 10)) ? Date.parse(s) : NaN;
  const m = WALL_TIME.exec(s);
  if (!m) return NaN;
  const [y, mo, d, h, mi, sec] = m.slice(1).map((v) => Number(v ?? 0)) as number[];
  if (!realDate(y!, mo!, d!) || h! > 23 || mi! > 59 || sec! > 59) return NaN;
  return instantOf({ y: y!, m: mo!, d: d!, h: h!, mi: mi!, s: sec! });
}

/** The start of the New York day after `w`'s date. */
const nextMidnight = (w: Wall) => {
  const t = new Date(Date.UTC(w.y, w.m - 1, w.d + 1));
  return instantOf({
    y: t.getUTCFullYear(),
    m: t.getUTCMonth() + 1,
    d: t.getUTCDate(),
    h: 0,
    mi: 0,
    s: 0,
  });
};

/** A due, recall or pickup value as a moment, or null when it is missing or not a valid date. */
function moment(value: unknown): Moment | null {
  if (value == null || value === '') return null;
  const date = typeof value === 'string' ? DATE_ONLY.exec(value.trim()) : null;
  if (date) {
    const [y, m, d] = date.slice(1).map(Number) as [number, number, number];
    if (!realDate(y, m, d)) return null;
    const wall = { y, m, d, h: 0, mi: 0, s: 0 };
    return { wall, timed: false, end: nextMidnight(wall) - 1, datetime: dateKey(wall) };
  }
  const at = instant(value);
  if (Number.isNaN(at)) return null;
  const wall = wallAt(at);
  // Midnight and 23:59 on New York's clock stand for the day itself (a library's "end of day").
  if ((wall.h === 0 && wall.mi === 0) || (wall.h === 23 && wall.mi === 59))
    return { wall, timed: false, end: nextMidnight(wall) - 1, datetime: dateKey(wall) };
  const off = offsetAt(at);
  const datetime = `${dateKey(wall)}T${pad(wall.h)}:${pad(wall.mi)}${off < 0 ? '-' : '+'}${pad(Math.trunc(off / 60))}:${pad(off % 60)}`;
  return { wall, timed: true, end: at, datetime };
}

/** `now` as an instant: a date alone is the start of that New York day; anything invalid is the clock. */
export function loanStatusNow(now?: LoanDate | null): number {
  if (now == null || now === '') return Date.now();
  const date = typeof now === 'string' ? DATE_ONLY.exec(now.trim()) : null;
  if (date) {
    const [y, m, d] = date.slice(1).map(Number) as [number, number, number];
    return realDate(y, m, d) ? instantOf({ y, m, d, h: 0, mi: 0, s: 0 }) : Date.now();
  }
  const at = instant(now);
  return Number.isNaN(at) ? Date.now() : at;
}

/** Whether a value is a date this module reads (for warnings): missing values count as valid. */
export function isLoanDate(value: unknown): boolean {
  return value == null || value === '' || moment(value) !== null;
}

// --- words -------------------------------------------------------------------------------

const utcDate = (w: Wall) => Date.UTC(w.y, w.m - 1, w.d);
/** "Monday, December 21" (time-slots' and hours' longDate). */
const weekdayDate = (w: Wall) =>
  format('weekday', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' }).format(
    utcDate(w),
  );
/** "December 21", or "December 21, 2027" with the year. */
const monthDay = (w: Wall, year: boolean) =>
  format(year ? 'month-year' : 'month', {
    timeZone: 'UTC',
    month: 'long',
    day: 'numeric',
    ...(year ? { year: 'numeric' } : {}),
  }).format(utcDate(w));
/** "3pm", "9:30am", "12pm": the library's hours style (time-slots' clock). */
function clock(w: Wall): string {
  const h = w.h % 12 || 12;
  return `${h}${w.mi ? `:${pad(w.mi)}` : ''}${w.h < 12 ? 'am' : 'pm'}`;
}

interface Context {
  now: number;
  today: Wall;
  soon: number;
}

/** New York days from today to the moment's date (0 today, 1 tomorrow, -1 yesterday). */
const daysTo = (ctx: Context, m: Moment) => dayNumber(m.wall) - dayNumber(ctx.today);
const past = (ctx: Context, m: Moment) => ctx.now > m.end;
const at = (m: Moment) => (m.timed ? ` at ${clock(m.wall)}` : '');
const time = (m: Moment, text: string): LoanStatusDate => ({ text, datetime: m.datetime });

/** A past moment: "3pm today", "yesterday", "December 1", "December 20, 2025". */
function since(ctx: Context, m: Moment): LoanStatusDate {
  const days = daysTo(ctx, m);
  if (days === 0) return time(m, m.timed ? `${clock(m.wall)} today` : 'today');
  if (days === -1) return time(m, 'yesterday');
  return time(m, monthDay(m.wall, m.wall.y !== ctx.today.y));
}

/** A date to come: "tomorrow, Saturday, December 19", "Monday, December 21", "December 22, 2027" (with " at 3pm" when timed). */
function until(ctx: Context, m: Moment): LoanStatusDate {
  const days = daysTo(ctx, m);
  if (days === 1) return time(m, `tomorrow, ${weekdayDate(m.wall)}${at(m)}`);
  if (days <= ctx.soon) return time(m, `${weekdayDate(m.wall)}${at(m)}`);
  return time(m, `${monthDay(m.wall, m.wall.y !== ctx.today.y)}${at(m)}`);
}

function result(
  kind: LoanStatusKind,
  parts: (string | LoanStatusDate)[],
  extra: { recalled?: boolean; deadline?: number } = {},
): LoanStatus {
  return {
    kind,
    rank: LOAN_STATUS_RANK[kind],
    tone: TONE[kind],
    text: parts.map((p) => (typeof p === 'string' ? p : p.text)).join(''),
    parts,
    recalled: !!extra.recalled,
    ...(extra.deadline === undefined ? {} : { deadline: extra.deadline }),
  };
}

function soonDays(value: unknown): number {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.floor(n) : LOAN_SOON_DAYS;
}

function position(value: unknown): number | undefined {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  return typeof n === 'number' && Number.isInteger(n) && n >= 1 ? n : undefined;
}

/**
 * A loan's or hold's status in words, with its kind, rank and tone, at `now` (default the clock).
 *
 * ```js
 * loanStatus({ due: '2026-12-21' }, '2026-12-18T10:00-05:00').text; // "Due in 3 days, Monday, December 21"
 * ```
 */
export function loanStatus(
  input: LoanStatusInput | null | undefined,
  now?: LoanDate | null,
): LoanStatus {
  const item = input ?? {};
  const instantNow = loanStatusNow(now);
  const ctx: Context = {
    now: instantNow,
    today: wallAt(instantNow),
    soon: soonDays(item.soonDays),
  };
  const raw = typeof item.state === 'string' ? item.state.trim().toLowerCase() : '';
  const state = STATES.has(raw) ? (raw as LoanState) : undefined;
  const due = moment(item.due);
  const recallDue = moment(item.recallDue);

  switch (state) {
    case 'lost':
      return result('lost', ['Marked lost']);
    case 'claims-returned':
      return result('claims-returned', ['Reported as returned']);
    case 'in-transit':
      return result('in-transit', ['In transit to the pickup location']);
    case 'waiting': {
      const n = position(item.queuePosition);
      return result('waiting', [
        n === undefined
          ? 'Waiting'
          : n === 1
            ? 'Waiting, next in line'
            : `Waiting, number ${n} in line`,
      ]);
    }
    case 'ready': {
      const by = moment(item.pickupBy);
      if (!by) return result('ready', ['Ready for pickup']);
      if (past(ctx, by)) {
        const when = since(ctx, by);
        return result(
          'pickup-expired',
          [by.timed && daysTo(ctx, by) === 0 ? 'Pickup ended at ' : 'Pickup ended ', when],
          {
            deadline: by.end,
          },
        );
      }
      if (daysTo(ctx, by) === 0)
        return by.timed
          ? result('ready', ['Ready for pickup until ', time(by, `${clock(by.wall)} today`)], {
              deadline: by.end,
            })
          : result('ready', ['Ready for pickup, last day ', time(by, 'today')], {
              deadline: by.end,
            });
      return result('ready', ['Ready for pickup until ', until(ctx, by)], { deadline: by.end });
    }
    default:
      break;
  }

  // A recall: its own date, else the due date (which the library system shortens to it).
  if (state === 'recalled' || recallDue) {
    const by = recallDue ?? due;
    if (!by) return result('recalled', ['Recalled'], { recalled: true });
    const extra = { recalled: true, deadline: by.end };
    if (past(ctx, by))
      return result('overdue', ['Recalled: overdue since ', since(ctx, by)], extra);
    if (daysTo(ctx, by) === 0)
      return result(
        'recalled',
        ['Recalled: return ', time(by, by.timed ? `today by ${clock(by.wall)}` : 'today')],
        extra,
      );
    return result('recalled', ['Recalled: return by ', until(ctx, by)], extra);
  }

  if (!due)
    return result(state === 'overdue' ? 'overdue' : 'none', [
      state === 'overdue' ? 'Overdue' : 'No due date',
    ]);
  const extra = { deadline: due.end };
  if (past(ctx, due)) return result('overdue', ['Overdue since ', since(ctx, due)], extra);
  // The library system says overdue, the date does not (yet): the state, without a date.
  if (state === 'overdue') return result('overdue', ['Overdue'], extra);
  const days = daysTo(ctx, due);
  const soon = days <= ctx.soon ? 'due-soon' : 'due';
  if (days === 0) return result('due-soon', ['Due ', time(due, `today${at(due)}`)], extra);
  if (days === 1) return result(soon, ['Due ', until(ctx, due)], extra);
  if (soon === 'due-soon') return result(soon, [`Due in ${days} days, `, until(ctx, due)], extra);
  return result('due', ['Due ', until(ctx, due)], extra);
}

/** The status line alone: `loanStatus(input, now).text`. */
export function loanStatusText(
  input: LoanStatusInput | null | undefined,
  now?: LoanDate | null,
): string {
  return loanStatus(input, now).text;
}

/** The rank alone (lower first): `loanStatus(input, now).rank`. */
export function loanStatusRank(
  input: LoanStatusInput | null | undefined,
  now?: LoanDate | null,
): number {
  return loanStatus(input, now).rank;
}

/**
 * For `Array.prototype.sort`: attention first (the rank), then the earliest deadline (the most
 * overdue first), then the place in line; items with no date last within their rank. Pass the
 * same `now` to every call (`list.sort((a, b) => compareLoanStatus(a, b, now))`).
 */
export function compareLoanStatus(
  a: LoanStatusInput | null | undefined,
  b: LoanStatusInput | null | undefined,
  now?: LoanDate | null,
): number {
  const at = loanStatusNow(now);
  const x = loanStatus(a, at);
  const y = loanStatus(b, at);
  if (x.rank !== y.rank) return x.rank - y.rank;
  const dx = x.deadline ?? Infinity;
  const dy = y.deadline ?? Infinity;
  if (dx !== dy) return dx < dy ? -1 : 1;
  const px = position(a?.queuePosition) ?? Infinity;
  const py = position(b?.queuePosition) ?? Infinity;
  return px === py ? 0 : px < py ? -1 : 1;
}

/**
 * When a status shown at `now` next changes on its own: the next New York midnight, or the
 * moment a deadline passes if that is sooner (ms). For a page that keeps the line current.
 */
export function loanStatusChangesAt(
  input: LoanStatusInput | null | undefined,
  now?: LoanDate | null,
): number {
  const at = loanStatusNow(now);
  const item = input ?? {};
  let next = nextMidnight(wallAt(at));
  for (const v of [item.due, item.recallDue, item.pickupBy]) {
    const m = moment(v);
    if (m && m.end >= at && m.end + 1 < next) next = m.end + 1;
  }
  return next;
}
