// Shared data and formatting for the library-hours components. Internal: not exported from
// the package entry (only the LibraryInfo and DayHours types are). No side effects on import.

import { fetchJson as fetchJsonWith } from '../../data/fetch-json.js';
import { TIME_ZONE, formatter, todayInNewYork } from '../../data/new-york.js';

/** One day's hours from LibCal: a status and, when open, one or more ranges. */
export interface DayHours {
  /** `open`, `closed`, `24hours`, or another LibCal status, shown as is. */
  status: string;
  /** Opening ranges, LibCal's own text (`9:00am` to `12:00am`); `to` may be past midnight. */
  hours?: { from: string; to: string }[];
  /** LibCal's free text for a day whose status is `text` (for example "Noon - 5pm"). */
  text?: string;
}

/** A library (or a space inside one) from the Drupal JSON:API, reduced to the fields used. */
export interface LibraryInfo {
  /** Drupal node UUID. */
  id: string;
  title: string;
  shortTitle?: string;
  slug?: string;
  /** LibCal calendar id. */
  calId?: number;
  /** `Library`, `space` or `other-professional`. */
  placeType?: string;
  priorityPlacement?: number;
  /** Site link, with Drupal's `internal:` prefix removed (other schemes are kept as is). */
  siteLink?: string;
  /** Drupal's processed `field_hours_information` HTML. Sanitise before display. */
  hoursInformation?: string;
  /** Parent library's node UUID. */
  parent?: string;
}

/** Hours per LibCal calendar id, each a map of `YYYY-MM-DD` to that day's hours. */
export type HoursByCalendar = Map<number, Record<string, DayHours>>;

/** The two data URLs. */
export interface HoursEndpoints {
  /** The Drupal JSON:API library list (relative by default: same origin, no CORS). */
  libraries: string;
  /** LibCal hours, with `{ids}` for the comma-separated calendar ids; `from` / `to` are appended. */
  hours: string;
}

/**
 * Where the data comes from, shared by every hours element (and exposed to pages as the
 * elements' static `endpoints`). The LibCal key is LibCal's public client widget key
 * (already public in the live bundles). A page can also set `window.uvalibHoursEndpoints`
 * (`{ libraries?, hours? }`) before the elements' script runs; it is merged in at the
 * first fetch. Requests are cached by URL, so a change applies to the next load.
 */
export const hoursEndpoints: HoursEndpoints = {
  libraries: '/jsonapi/index/default_index?filter[type]=library&page[limit]=100',
  hours:
    'https://cal.lib.virginia.edu/api/1.0/hours/{ids}?iid=863&key=e4b27d40b7099e8e392113da2f8bf30a',
};

/**
 * Fetch attempts, the delay between them (ms), each attempt's timeout (ms), how often
 * elements check the date (ms), and how long `<library-weekly-hours>` waits for host data it
 * asked for (`uvalib-data-request` `range`) before it shows its error state (ms): about as
 * long as a fetch's attempts take before they give up.
 */
export const hoursTiming = {
  retries: 3,
  retryDelay: 1000,
  timeout: 10_000,
  tick: 60_000,
  hostWait: 30_000,
};

declare global {
  interface Window {
    /** Optional endpoint overrides for the library-hours elements, read at their first fetch. */
    uvalibHoursEndpoints?: Partial<HoursEndpoints>;
  }
}

/** Copy the known endpoint keys (strings only) from `from` into the shared endpoints. */
export function setHoursEndpoints(from: Partial<HoursEndpoints> | null | undefined): void {
  for (const key of ['libraries', 'hours'] as const) {
    const value = from?.[key];
    if (typeof value === 'string' && value) hoursEndpoints[key] = value;
  }
}

let globalApplied = false;
/** The endpoints to use now: the page's `window.uvalibHoursEndpoints` is merged in once. */
function endpoints(): HoursEndpoints {
  if (!globalApplied) {
    globalApplied = true;
    setHoursEndpoints(globalThis.window?.uvalibHoursEndpoints);
  }
  return hoursEndpoints;
}

export { TIME_ZONE, todayInNewYork };

// --- fetching -------------------------------------------------------------------------

const fetchJson = (url: string) => fetchJsonWith(url, hoursTiming);

interface RawLibrary {
  id: string;
  attributes: {
    title: string;
    field_short_title?: string | null;
    field_slug?: string | null;
    field_libcal_id?: string | number | null;
    field_type_basic?: string | null;
    field_priority_placement?: number | null;
    field_library_site_link?: { uri?: string } | null;
    field_hours_information?: { processed?: string } | null;
  };
  relationships?: { field_parent?: { data?: { id?: string } | null } };
}

const orUndefined = <T>(v: T | null | undefined): T | undefined => v ?? undefined;

/** Reduce a JSON:API response to LibraryInfo, in response order. */
export function parseLibraries(json: unknown): LibraryInfo[] {
  const data = (json as { data?: RawLibrary[] } | null)?.data;
  if (!Array.isArray(data)) return [];
  return data
    .filter((n) => n?.id && n.attributes?.title)
    .map((n) => {
      const a = n.attributes;
      const calId = parseInt(String(a.field_libcal_id ?? ''), 10);
      const uri = a.field_library_site_link?.uri;
      return {
        id: n.id,
        title: a.title,
        shortTitle: orUndefined(a.field_short_title),
        slug: orUndefined(a.field_slug),
        calId: Number.isNaN(calId) ? undefined : calId,
        placeType: orUndefined(a.field_type_basic),
        priorityPlacement: orUndefined(a.field_priority_placement),
        siteLink: siteLink(uri),
        hoursInformation: orUndefined(a.field_hours_information?.processed),
        parent: orUndefined(n.relationships?.field_parent?.data?.id),
      };
    });
}

/**
 * A Drupal link field as an href: `internal:/rmc/` becomes `/rmc/` and `entity:node/807`
 * becomes `/node/807` (Drupal redirects it to the page's alias). Other `entity:` links have
 * no URL outside Drupal, so they are dropped.
 */
function siteLink(uri: string | undefined): string | undefined {
  if (!uri) return undefined;
  if (uri.startsWith('internal:')) return safeLink(uri.slice('internal:'.length));
  const node = /^entity:node\/(\d+)$/.exec(uri);
  if (node) return `/node/${node[1]}`;
  return uri.startsWith('entity:') ? undefined : safeLink(uri);
}

/** `href` if it is relative or http(s), mailto or tel (never `javascript:` and the like). */
function safeLink(href: string | undefined): string | undefined {
  if (!href) return undefined;
  try {
    const { protocol } = new URL(href, 'https://library.virginia.edu/');
    return ['http:', 'https:', 'mailto:', 'tel:'].includes(protocol) ? href : undefined;
  } catch {
    return undefined;
  }
}

/** LibCal's hours answer (`[{ lid, dates }]`) as hours per calendar id. */
export function parseHours(json: unknown): HoursByCalendar {
  const out: HoursByCalendar = new Map();
  if (Array.isArray(json)) {
    for (const c of json as { lid?: unknown; dates?: unknown }[]) {
      const lid = Number(c?.lid);
      if (Number.isFinite(lid) && c?.dates && typeof c.dates === 'object')
        out.set(lid, c.dates as Record<string, DayHours>);
    }
  }
  return out;
}

/**
 * Data a host gives the hours elements instead of their fetching it (an MCP App): the same
 * JSON they would have fetched, so a server can pass the upstream answers straight through,
 * or the simple shape (`SimpleHoursData`).
 */
export interface HoursData {
  /**
   * The library website's JSON:API answer (`{ data: [...] }`, from
   * `/jsonapi/index/default_index?filter[type]=library&page[limit]=100`), or `LibraryInfo[]`,
   * or the simple shape's `SimpleHoursLibrary[]`.
   */
  libraries?: unknown;
  /**
   * LibCal's `/api/1.0/hours/{ids}?from=…&to=…` answer: `[{ lid, dates: { 'YYYY-MM-DD': … } }]`.
   * Not read with the simple shape (each library carries its own `days`).
   */
  hours?: unknown;
}

/**
 * The simple hours shape: a small, stable alternative to the upstream JSON for a server that
 * returns its own records (`{ libraries: [...] }`).
 */
export interface SimpleHoursData {
  libraries: SimpleHoursLibrary[];
}

/** A library (or a space in one) in the simple hours shape. */
export interface SimpleHoursLibrary {
  /** The library's slug (`clemons`): what `<library-weekly-hours library-slug>` matches. */
  id: string;
  /** Its name, `Clemons Library`. */
  name: string;
  /** A shorter name, shown by `<site-hours-section>` when given. */
  shortName?: string;
  /** Its page (http(s), mailto, tel or relative; anything else is dropped). */
  url?: string;
  /** The `id` of the library this is a space in: `<library-weekly-hours>` shows it as a row. */
  parent?: string;
  /** Above 0 keeps it in `<site-hours-section limited>`; lower comes first (then by name). */
  priority?: number;
  /** `Library`, `space` or `other-professional`, for `<site-hours-section place-type>`. */
  type?: string;
  /**
   * Text about the hours of a library with no `days` (the website's hours information): HTML,
   * reduced to links, paragraphs, line breaks, bold and italic.
   */
  hoursInfo?: string;
  /** Its days. Leave it out for a library with no hours calendar. */
  days?: SimpleHoursDay[];
}

/** One day in the simple hours shape. */
export interface SimpleHoursDay {
  /** `YYYY-MM-DD`, in America/New_York. */
  date: string;
  /**
   * `open`, `closed`, `by appointment` or `24 hours` (any case; `-` or `_` for spaces).
   * Any other text is shown as given.
   */
  status: string;
  /** Opening time, `HH:MM` on a 24-hour clock (`07:00`), with `open`. */
  open?: string;
  /** Closing time, `HH:MM` (`02:00`); one at or before `open` is after midnight. */
  close?: string;
  /** Several spans in one day (`[{ open, close }, …]`), instead of `open` and `close`. */
  ranges?: { open: string; close: string }[];
  /** Accepted, not shown (as LibCal's own day notes are not). */
  note?: string;
}

const isLibraryInfo = (v: unknown): v is LibraryInfo =>
  !!v &&
  typeof v === 'object' &&
  typeof (v as LibraryInfo).id === 'string' &&
  typeof (v as LibraryInfo).title === 'string';

const isSimpleLibrary = (v: unknown): v is SimpleHoursLibrary =>
  !!v &&
  typeof v === 'object' &&
  typeof (v as SimpleHoursLibrary).id === 'string' &&
  !!(v as SimpleHoursLibrary).id.trim() &&
  typeof (v as SimpleHoursLibrary).name === 'string' &&
  !!(v as SimpleHoursLibrary).name.trim() &&
  typeof (v as Partial<LibraryInfo>).title !== 'string';

/** `07:00` → `7:00am`, `00:00` and `24:00` → `12:00am`, `13:30` → `1:30pm`; else undefined. */
function clockTime(time: unknown): string | undefined {
  const m = typeof time === 'string' ? /^(\d{1,2}):([0-5]\d)$/.exec(time.trim()) : null;
  if (!m) return undefined;
  const h = Number(m[1]);
  if (h > 24 || (h === 24 && m[2] !== '00')) return undefined;
  const ampm = h % 24 < 12 ? 'am' : 'pm';
  return `${h % 12 || 12}:${m[2]}${ampm}`;
}

/** A simple day's status as LibCal writes it (`24hours`, `ByApp`), anything else as given. */
function libcalStatus(status: unknown): string {
  const text = typeof status === 'string' ? status.trim() : '';
  const key = text.toLowerCase().replace(/[\s_-]+/g, ' ');
  if (key === 'open' || key === 'closed') return key;
  if (key === 'by appointment') return 'ByApp';
  if (key === '24 hours' || key === '24hours') return '24hours';
  return text;
}

/** A simple day as LibCal's day: spans only when it is open and every time is valid. */
function libcalDay(day: SimpleHoursDay): DayHours {
  const status = libcalStatus(day.status);
  if (status !== 'open') return { status };
  const spans =
    Array.isArray(day.ranges) && day.ranges.length
      ? day.ranges
      : [{ open: day.open, close: day.close }];
  const hours = spans.map((s) => ({ from: clockTime(s?.open), to: clockTime(s?.close) }));
  return hours.length && hours.every((h) => h.from && h.to)
    ? { status, hours: hours as { from: string; to: string }[] }
    : { status };
}

/**
 * The simple shape as the elements' own model: each library with `days` gets a calendar of its
 * own (a negative id, never a LibCal one), numbered in array order.
 */
function fromSimple(libs: unknown[]): { libraries: LibraryInfo[]; hours: HoursByCalendar } {
  const out = { libraries: [] as LibraryInfo[], hours: new Map() as HoursByCalendar };
  const simple = libs.filter(isSimpleLibrary);
  // A space names its parent by `id`, which is both the model's id and its slug.
  simple.forEach((l, i) => {
    const calId = Array.isArray(l.days) ? -(i + 1) : undefined;
    const priority = Number.isFinite(l.priority) && l.priority! > 0 ? l.priority : undefined;
    out.libraries.push({
      id: l.id,
      title: l.name,
      shortTitle: typeof l.shortName === 'string' && l.shortName ? l.shortName : undefined,
      slug: l.id,
      calId,
      placeType: typeof l.type === 'string' ? l.type : undefined,
      priorityPlacement: priority,
      siteLink: safeLink(typeof l.url === 'string' ? l.url : undefined),
      hoursInformation: typeof l.hoursInfo === 'string' ? l.hoursInfo : undefined,
      parent: typeof l.parent === 'string' ? l.parent : undefined,
    });
    if (calId === undefined) return;
    const dates: Record<string, DayHours> = Object.create(null);
    for (const day of l.days!) {
      const date = typeof day?.date === 'string' ? day.date.trim() : '';
      if (/^\d{4}-\d{2}-\d{2}$/.test(date)) dates[date] = libcalDay(day);
    }
    out.hours.set(calId, dates);
  });
  return out;
}

/** Whether host data is the simple shape: libraries with a `name` (and no `title`). */
function isSimpleData(libs: unknown): libs is unknown[] {
  return Array.isArray(libs) && libs.some(isSimpleLibrary);
}

/**
 * Host data's libraries: a JSON:API answer, an array of LibraryInfo, or the simple shape
 * (invalid entries dropped).
 */
export function hostLibraries(data: HoursData | null | undefined): LibraryInfo[] {
  const libs = data?.libraries;
  if (isSimpleData(libs)) return fromSimple(libs).libraries;
  if (Array.isArray(libs))
    return libs.filter(isLibraryInfo).map((l) => ({ ...l, siteLink: safeLink(l.siteLink) }));
  return parseLibraries(libs);
}

/** Host data's hours, per calendar id (from each library's `days` in the simple shape). */
export function hostHours(data: HoursData | null | undefined): HoursByCalendar {
  const libs = data?.libraries;
  return isSimpleData(libs) ? fromSimple(libs).hours : parseHours(data?.hours);
}

/**
 * Whether `hours` has, for any of the calendars `ids`, an entry for every day from `from` to
 * `to` (inclusive): LibCal answers every day of the range asked for, closed days included.
 */
export function coversDates(
  hours: HoursByCalendar,
  ids: readonly (number | undefined)[],
  from: string,
  to: string,
): boolean {
  // Nothing to cover (no calendar at all): the hours cannot be asked for.
  if (!ids.some((id) => id !== undefined)) return true;
  return ids.some((id) => {
    const dates = id === undefined ? undefined : hours.get(id);
    if (!dates) return false;
    for (let day = from; day <= to; day = addDays(day, 1)) if (!dates[day]) return false;
    return true;
  });
}

const librariesCache = new Map<string, Promise<LibraryInfo[]>>();

/** The library list, fetched once per page (per URL) and shared. A failure is not cached. */
export function loadLibraries(): Promise<LibraryInfo[]> {
  const url = endpoints().libraries;
  let p = librariesCache.get(url);
  if (!p) {
    const promise = fetchJson(url).then(parseLibraries);
    librariesCache.set(url, (p = promise));
    promise.catch(() => {
      if (librariesCache.get(url) === promise) librariesCache.delete(url);
    });
  }
  return p;
}

interface CacheEntry {
  at: number;
  promise: Promise<HoursByCalendar>;
}
const hoursCache = new Map<string, CacheEntry>();
const HOURS_CACHE_MAX = 50;

/**
 * Hours for LibCal calendars `ids` from `from` to `to` (inclusive, `YYYY-MM-DD`, at most
 * 100 days). Identical requests share one fetch; a cached result older than `maxAge` ms is
 * fetched again. A failure is not cached.
 */
export function loadHours(
  ids: number[],
  from: string,
  to: string,
  maxAge = Infinity,
): Promise<HoursByCalendar> {
  const sorted = [...new Set(ids)].sort((a, b) => a - b);
  if (!sorted.length) return Promise.resolve(new Map());
  const url =
    endpoints().hours.replace('{ids}', sorted.join(',')) +
    `&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
  const key = url;
  const hit = hoursCache.get(key);
  if (hit && performance.now() - hit.at <= maxAge) return hit.promise;
  const promise = fetchJson(url).then(parseHours);
  const entry = { at: performance.now(), promise };
  hoursCache.delete(key);
  hoursCache.set(key, entry);
  if (hoursCache.size > HOURS_CACHE_MAX) hoursCache.delete(hoursCache.keys().next().value!);
  promise.catch(() => {
    if (hoursCache.get(key) === entry) hoursCache.delete(key);
  });
  return promise;
}

/** Forget the cached library list and hours (for tests). */
export function resetHoursCache(): void {
  librariesCache.clear();
  hoursCache.clear();
  globalApplied = false;
}

/** Libraries by priority placement (missing last), then title. Returns a new array. */
export function sortLibraries(libs: readonly LibraryInfo[]): LibraryInfo[] {
  const rank = (l: LibraryInfo) => l.priorityPlacement || Infinity;
  return libs.toSorted((a, b) => rank(a) - rank(b) || a.title.localeCompare(b.title));
}

// --- dates: all arithmetic on YYYY-MM-DD strings, in UTC -------------------------------

const utc = (iso: string): Date => {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d));
};
const iso = (date: Date): string => date.toISOString().slice(0, 10);

export function addDays(date: string, days: number): string {
  const d = utc(date);
  d.setUTCDate(d.getUTCDate() + days);
  return iso(d);
}

/** The Sunday on or before `date`. */
export function weekStart(date: string): string {
  return addDays(date, -utc(date).getUTCDay());
}

const fmt = (key: string, options: Intl.DateTimeFormatOptions) => (date: string) =>
  formatter(key, { ...options, timeZone: 'UTC' }).format(utc(date));

/** "Monday, November 9" */
export const longDate = fmt('long', { weekday: 'long', month: 'long', day: 'numeric' });
/** "Nov 9" */
export const shortDate = fmt('short', { month: 'short', day: 'numeric' });
/** "Mon" */
export const shortWeekday = fmt('weekday', { weekday: 'short' });
/** "Saturday, November 14, 2026" */
export const fullDate = fmt('full', {
  weekday: 'long',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
});
const headingDate = fmt('heading', { year: 'numeric', month: 'short', day: '2-digit' });
/** "Nov 08. 2026": the live week heading's format, kept because Drupal's /hours shows it. */
export const weekHeadingDate = (date: string): string => headingDate(date).replace(',', '.');

// --- hours text ----------------------------------------------------------------------

/** `9:00am` → `9am`, `5:30pm` → `5:30pm`; anything else unchanged. */
export function formatTime(time: string): string {
  const m = /^(\d+):(\d+)\s*(am|pm)$/i.exec(time.trim());
  if (!m) return time;
  const ampm = m[3]!.toLowerCase();
  return m[2] === '00' ? `${m[1]}${ampm}` : `${m[1]}:${m[2]}${ampm}`;
}

/** A day's hours as text: `9am - 6pm` (ranges joined by commas), `24 Hours`, `closed`, or ''. */
export function formatDay(day: DayHours | undefined): string {
  if (!day) return '';
  if (Array.isArray(day.hours) && day.hours.length)
    return day.hours.map((h) => `${formatTime(h.from)} - ${formatTime(h.to)}`).join(', ');
  // LibCal's `text` days carry their words in `text`; the status itself is only the word "text".
  if (day.status === 'text') return typeof day.text === 'string' ? day.text.trim() : '';
  return (day.status ?? '').replace('24hours', '24 Hours').replace('ByApp', 'By Appt').trim();
}

// --- HTML from Drupal ----------------------------------------------------------------

const ALLOWED = new Set(['a', 'p', 'br', 'strong', 'em']);
/** Dropped with their content; any other element is unwrapped (its content kept). */
const DROPPED = new Set([
  'script',
  'style',
  'template',
  'iframe',
  'object',
  'embed',
  'noscript',
  'svg',
  'math',
  'title',
  'textarea',
  'select',
  'img',
  'video',
  'audio',
  'head',
]);
const SAFE_PROTOCOLS = new Set(['http:', 'https:', 'mailto:', 'tel:']);

function safeHref(href: string, base: string): boolean {
  try {
    return SAFE_PROTOCOLS.has(new URL(href, base).protocol);
  } catch {
    return false;
  }
}

function copyAllowed(from: Node, to: Node, doc: Document): void {
  for (const node of from.childNodes) {
    if (node.nodeType === Node.TEXT_NODE) {
      to.appendChild(doc.createTextNode((node as Text).data));
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      const name = (node as Element).localName;
      if (ALLOWED.has(name)) {
        const el = doc.createElement(name);
        const href = (node as Element).getAttribute('href');
        if (name === 'a' && href && safeHref(href, doc.baseURI)) el.setAttribute('href', href);
        copyAllowed(node, el, doc);
        to.appendChild(el);
      } else if (!DROPPED.has(name)) {
        copyAllowed(node, to, doc);
      }
    }
  }
}

/**
 * Drupal's hours HTML reduced to an allowlist (`a[href]` with an http(s), mailto, tel or
 * relative URL, `p`, `br`, `strong`, `em`), as new nodes owned by `doc`. It is parsed in an
 * inert document, so nothing in it runs or loads. The same walk is used in every browser
 * (rather than `setHTML` where available) so the output never differs between browsers.
 */
export function sanitizeHoursHtml(html: string, doc: Document = document): DocumentFragment {
  const out = doc.createDocumentFragment();
  let parsed: Document;
  try {
    parsed = new DOMParser().parseFromString(html, 'text/html');
  } catch {
    // For example a page enforcing Trusted Types: fall back to the text alone.
    out.append(doc.createTextNode(html.replace(/<[^>]*>/g, '')));
    return out;
  }
  copyAllowed(parsed.body, out, doc);
  return out;
}
