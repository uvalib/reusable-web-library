// Times for <uvalib-time-slots> (shared with <uvalib-floorplan> and <uvalib-popular-times>), in the library's time zone (America/New_York) whatever the
// visitor's own zone. Internal: not exported from the package entry. No side effects on import.

import { TIME_ZONE, formatter, todayInNewYork } from '../../data/new-york.js';

const ny = (key: string, options: Intl.DateTimeFormatOptions) =>
  formatter(`time-slots-${key}`, { ...options, timeZone: TIME_ZONE });

const WALL = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?$/;
const ZONED = /(?:Z|[+-]\d{2}:?\d{2})$/i;

/** New York's offset from UTC at the instant `at`, in minutes (-300 in winter, -240 in summer). */
export function newYorkOffset(at: number): number {
  const parts = ny('offset', {
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(at);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const wall = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour'),
    get('minute'),
    get('second'),
  );
  return Math.round((wall - Math.floor(at / 1000) * 1000) / 60000);
}

/**
 * An ISO 8601 date-time as an instant (ms), or NaN. With `Z` or an offset it is that instant;
 * without one it is a New York wall time (the gap's missing hour when clocks go forward is
 * read as the hour after; the repeated hour when they go back is its first occurrence).
 */
export function parseInstant(value: unknown): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : NaN;
  if (typeof value !== 'string') return NaN;
  const s = value.trim();
  if (ZONED.test(s)) return Date.parse(s);
  const m = WALL.exec(s);
  if (!m) return NaN;
  const [, y, mo, d, h, mi, sec] = m.map(Number) as number[];
  const wall = Date.UTC(y!, mo! - 1, d!, h!, mi!, sec || 0);
  const DAY = 12 * 3600000;
  const before = newYorkOffset(wall - DAY);
  const after = newYorkOffset(wall + DAY);
  const fits = [before, after]
    .map((o) => wall - o * 60000)
    .filter((t) => (wall - t) / 60000 === newYorkOffset(t));
  // A repeated hour fits both: the first. A skipped hour fits neither: the offset before it.
  return fits.length ? Math.min(...fits) : wall - before * 60000;
}

const pad = (n: number) => String(Math.abs(n)).padStart(2, '0');

/** The instant as ISO 8601 with New York's offset: `2026-12-14T14:00:00-05:00`. */
export function isoInNewYork(at: number): string {
  const off = newYorkOffset(at);
  const wall = new Date(at + off * 60000).toISOString().slice(0, 19);
  return `${wall}${off < 0 ? '-' : '+'}${pad(Math.trunc(off / 60))}:${pad(off % 60)}`;
}

// --- dates: YYYY-MM-DD strings, as in library-hours/hours-data.ts (which brings its fetching
// with it, so the few helpers needed are repeated here) ----------------------------------

const utc = (date: string): Date => {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d));
};

/** `date` plus `days` days. */
export function addDays(date: string, days: number): string {
  const d = utc(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const dateFormat = (key: string, options: Intl.DateTimeFormatOptions) => (date: string) =>
  formatter(`time-slots-${key}`, { ...options, timeZone: 'UTC' }).format(utc(date));

/** "Monday, December 14" */
export const longDate = dateFormat('long', { weekday: 'long', month: 'long', day: 'numeric' });
/** "Monday, December 14, 2026" */
export const fullDate = dateFormat('full', {
  weekday: 'long',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
});

/** The New York date (`YYYY-MM-DD`) of the instant. */
export const dateInNewYork = (at: number): string => todayInNewYork(at);

/** Intl's narrow and plain no-break spaces as plain spaces. */
const plain = (s: string) => s.replace(/[  ]/g, ' ');

/** Minutes since midnight on New York's clock (9:30am is 570, on any day, DST or not). */
export function wallMinutes(at: number): number {
  const parts = ny('wall', { hourCycle: 'h23', hour: 'numeric', minute: 'numeric' }).formatToParts(
    at,
  );
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return get('hour') * 60 + get('minute');
}

/** `9am`, `9:30am`, `12pm`: the library's hours style. */
export function clock(at: number): string {
  const parts = ny('clock', { hour: 'numeric', minute: '2-digit', hour12: true }).formatToParts(at);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const minute = get('minute');
  return `${get('hour')}${minute === '00' ? '' : `:${minute}`}${get('dayPeriod').toLowerCase()}`;
}

/** A column header: `9am` on the hour, else `9:30`. */
export function shortClock(at: number): string {
  const text = clock(at);
  return /:/.test(text) ? text.replace(/[ap]m$/, '') : text;
}

/** `EST` or `EDT` at the instant. */
export function zoneName(at: number): string {
  const parts = ny('zone', { timeZoneName: 'short' }).formatToParts(at);
  return plain(parts.find((p) => p.type === 'timeZoneName')?.value ?? '');
}

/** `30 minutes`, `1 hour`, `1 hour 30 minutes`. */
export function duration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  const hours = h ? `${h} hour${h === 1 ? '' : 's'}` : '';
  const mins = m ? `${m} minute${m === 1 ? '' : 's'}` : '';
  return [hours, mins].filter(Boolean).join(' ') || '0 minutes';
}

let relative: Intl.RelativeTimeFormat | undefined;
/** "just now", "5 minutes ago", "2 hours ago", "3 days ago". */
export function ageText(ms: number): string {
  const m = Math.floor(ms / 60000);
  if (m < 1) return 'just now';
  relative ??= new Intl.RelativeTimeFormat('en');
  return m < 60
    ? relative.format(-m, 'minute')
    : m < 2880
      ? relative.format(-Math.floor(m / 60), 'hour')
      : relative.format(-Math.floor(m / 1440), 'day');
}
