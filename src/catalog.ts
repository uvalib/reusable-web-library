/**
 * Catalog display helpers for library records (Virgo and the catalog in MCP Apps): each person once,
 * MARC title punctuation tidied, and an item's availability as a status badge. Pure functions: no
 * DOM, no Lit, no requests. Their own entry (`@uvalib/web-components/catalog.js`, CDN
 * `…/web-components/v1/catalog.js`), not in the package root.
 *
 * Contributed by the UVA Library MCP server team (uvalib/mcp-server, the item-details App), with
 * their tests.
 */

const text = (v: unknown): string =>
  typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '';
const texts = (v: unknown): string[] =>
  Array.isArray(v) ? v.map(text).filter(Boolean) : text(v) ? [text(v)] : [];

/**
 * A MARC title tidied for display: single spaces, no space before a colon, semicolon or comma, and
 * no trailing separator after a space (" /", " :", " ;", " ,", " ="). A separator inside a word or a
 * URL is kept. Keep the record's own form for citations and searches; this is for showing it.
 *
 * `tidyTitle('George Orwell : 1984')` is `'George Orwell: 1984'`.
 */
export function tidyTitle(title: unknown): string {
  return text(title)
    .replace(/\s+/g, ' ')
    .replace(/\s+[/:;,=]+$/, '')
    .replace(/\s+([:;,])/g, '$1')
    .trim();
}

/** A record's name fields, as Virgo gives them. Any of them may be missing; other types are ignored. */
export interface CatalogNames {
  /** The author fields: the named list ("Lange, Bernd-Peter"). */
  authors?: string | readonly string[] | null;
  /** A joined field, "A; B", which may end with the statement of responsibility. */
  author?: string | null;
  /** The statement of responsibility ("edited by Ann Smith."). */
  responsibility?: string | null;
}

// a final period that belongs to the name: an initial ("J. K.") or an abbreviation ("Jr.", "Inc.")
const KEEPS_PERIOD =
  /(?:^|[\s,])(?:\p{L}|jr|sr|inc|ltd|co|corp|bros|dept|esq|st|ed|eds|comp|trans)\.$/iu;

/** The name as shown: no trailing separator, and no trailing period unless it ends an initial or abbreviation. */
function cleanName(raw: string): string {
  let name = raw.trim().replace(/[,;:\s]+$/, '');
  if (name.endsWith('.') && !KEEPS_PERIOD.test(name)) name = name.replace(/\.+$/, '');
  return name.trim();
}

const SUFFIX = /^(jr|sr|i{2,3}|iv|esq)$/;
// life dates: a year or a range ("1802-1870", "1950-", with a hyphen or a dash), not a number
// that is part of a word ("Blink-182")
const DATES = /(?<![\p{L}\p{N}\-–—])\d{3,4}(?:[-–—]\d{0,4})?(?=\D|$)/gu;
const wordsOf = (segment: string): string[] =>
  segment
    .split(/[^\p{L}\p{M}\p{N}'-]+/u)
    .map((w) => w.replace(/^[-']+|[-']+$/g, ''))
    .filter(Boolean);

interface NameParts {
  words: string;
  dates: string;
}

/**
 * A name in direct order without its life dates ("Lange, Bernd-Peter" and "Bernd-Peter Lange." are
 * both "bernd-peter lange"; "King, Martin Luther, Jr." and "Martin Luther King, Jr." both "martin
 * luther king jr"), and those dates ("1802-1870"). Only an inverted form is reordered: two inverted
 * names with the same words ("Li, Wei", "Wei, Li") stay different.
 */
function nameParts(name: string): NameParts {
  const lower = name.toLowerCase();
  const dates = (lower.match(DATES) || []).map((d) => d.replace(/[–—]/, '-')).join(' ');
  const segments = lower
    .replace(DATES, ' ')
    .split(',')
    .map(wordsOf)
    .filter((w) => w.length);
  let ordered: string[];
  if (segments.length >= 2 && !(segments[1].length === 1 && SUFFIX.test(segments[1][0]))) {
    ordered = [...segments[1], ...segments[0], ...segments.slice(2).flat()]; // "Last, First[, Jr.]"
  } else {
    ordered = segments.flat(); // direct order, or "Name, Jr."
  }
  return { words: ordered.join(' ') || lower.trim(), dates };
}

/** Same person: the same words, and the same dates unless one form has none. */
const samePerson = (a: NameParts, b: NameParts): boolean =>
  a.words === b.words && (!a.dates || !b.dates || a.dates === b.dates);

const escapeRegExp = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Spaces as one, and one space after each ";" (and none before), for comparing joined fields. */
const normalize = (s: string): string => s.replace(/\s+/g, ' ').replace(/ ?; ?/g, '; ');

/** The record's people, each once, with the parts they were compared by (see uniqueAuthors). */
function people(record: CatalogNames): { name: string; parts: NameParts }[] {
  const statement = normalize(text(record?.responsibility));
  let joined = normalize(text(record?.author));
  if (statement) {
    // the joined field ends with the statement (Virgo joins the author-display fields too); a
    // statement may itself contain "; ", so take it out whole before splitting
    const whole = new RegExp(`(^|;) ?${escapeRegExp(statement)} ?(?=;|$)`, 'g');
    joined = joined.replace(whole, '$1');
  }
  const all: { name: string; parts: NameParts }[] = [];
  for (const raw of [...texts(record?.authors), ...joined.split(/;\s*/)]) {
    const name = cleanName(raw.replace(/\s+/g, ' '));
    if (!name) continue;
    const parts = nameParts(name);
    if (parts.words) all.push({ name, parts });
  }
  // the life dates each name is seen with: a form without dates is one person only when there is
  // at most one set of dates for those words
  const datesOf = new Map<string, Set<string>>();
  for (const { parts } of all) {
    if (!parts.dates) continue;
    const set = datesOf.get(parts.words) ?? new Set<string>();
    set.add(parts.dates);
    datesOf.set(parts.words, set);
  }
  const out: { name: string; parts: NameParts }[] = [];
  for (const { name, parts } of all) {
    if (!parts.dates && (datesOf.get(parts.words)?.size ?? 0) > 1) continue; // which one? left out
    const same = out.find((p) => samePerson(p.parts, parts));
    if (same) {
      if (!same.parts.dates) same.parts.dates = parts.dates; // an undated first form takes the dates
      continue;
    }
    out.push({ name, parts: { ...parts } });
  }
  return out;
}

/**
 * The record's people, each once, in order, as display names: the named list (`authors`) first,
 * then any other name in the joined field (`author`, "A; B"). The statement of responsibility is a
 * phrase, not a name, so it is left out of the joined field whole (only where it stands as its own
 * part, never inside a longer name). Inverted and direct order, life dates and trailing
 * punctuation are the same person ("Jefferson, Thomas, 1743-1826" and "Thomas Jefferson"); a period
 * after an initial or abbreviation is kept ("Rowling, J. K.", "King, Martin Luther, Jr."). The same
 * name with different dates is two people (Dumas, 1802-1870 and 1824-1895); a form without dates
 * then names one of them, and is left out. The first form of each person is the one returned.
 */
export function uniqueAuthors(record: CatalogNames): string[] {
  return people(record).map((p) => p.name);
}

/**
 * The statement of responsibility when it says more than the names shown ("Ann Smith ; translated
 * by Jane Doe."), else `''`. One that only repeats a name `uniqueAuthors` shows ("Bernd-Peter
 * Lange.") is left out. Show it as, for example, "Credits".
 */
export function extraCredits(record: CatalogNames): string {
  const statement = text(record?.responsibility);
  if (!statement) return '';
  const parts = nameParts(cleanName(statement.replace(/\s+/g, ' ')));
  return people(record).some((p) => samePerson(p.parts, parts)) ? '' : statement;
}

/**
 * An item's availability: `on-shelf` (can be taken out now), `online`, `reading-room` (on the shelf
 * in Special Collections: used in the reading room, not checked out), `unavailable` (checked out,
 * missing, or to be requested) or `unknown`.
 */
export type AvailabilityState = 'on-shelf' | 'online' | 'reading-room' | 'unavailable' | 'unknown';

/** The base.css status badge tone for a state; `''` is the neutral badge. */
export type AvailabilityTone = 'success' | 'info' | 'warning' | '';

/** What a record says about availability. Any field may be missing; other types are ignored. */
export interface AvailabilityInput {
  /** Virgo's availability value: "On shelf", "Online", "Request", … */
  availability?: string | null;
  /** The availability in words, when there is a longer form ("Checked out", "On shelf (Special Collections — …)"). */
  status?: string | null;
  /** The holding library: "Special Collections" makes an item on the shelf `reading-room`. */
  library?: string | null;
  /** The shelf location: "Special Collections" as for `library`; "checked out" makes it `unavailable`, unless `availability` or `status` says the item is online. */
  location?: string | null;
}

/** An availability, ready to show as a badge. */
export interface AvailabilityStatus {
  state: AvailabilityState;
  /** The status badge tone (also usable as a `{ label, tone }` badge for `<uvalib-tree>`). */
  tone: AvailabilityTone;
  /** The words to show: `status`, else `availability`, unless `library` or `location` changed the state (then the state in words, such as "Checked out"). `''` when the record says nothing: show no badge. */
  label: string;
  /** The base.css classes: `uvalib-badge uvalib-badge--status uvalib-badge--<state>` (no state class for `unknown`). */
  className: string;
}

const TONE: Record<AvailabilityState, AvailabilityTone> = {
  'on-shelf': 'success',
  online: 'success',
  'reading-room': 'info',
  unavailable: 'warning',
  unknown: '',
};

// "checked out", but not "can be checked out" or "not checked out"
const CHECKED_OUT = /(?<!\b(?:be|been|not|can) )checked out/;
const UNAVAILABLE = /not currently|not available|\bmissing\b|\blost\b|\bunavailable\b/;
// "available online" or "online access", but not "no online access" or "not available online"
const ONLINE = /\bavailable online\b|\bonline access\b/;
const NOT_ONLINE = /\b(?:no|not|never)\b[^.;]*\bonline\b/;

/** What one field (availability or status) says on its own, lower case; '' when nothing. */
function said(value: string, field: 'availability' | 'status'): AvailabilityState | '' {
  if (value === 'request' || CHECKED_OUT.test(value) || UNAVAILABLE.test(value))
    return 'unavailable';
  const onShelf =
    value === 'on shelf' ||
    /available now/.test(value) ||
    (field === 'status' && /^on shelf\b/.test(value));
  // a status that says the reading room, or the shelf in Special Collections, says it alone
  if (
    field === 'status' &&
    (/reading room/.test(value) || (onShelf && /special collections/.test(value)))
  )
    return 'reading-room';
  if (onShelf) return 'on-shelf';
  if (value === 'online' || (ONLINE.test(value) && !NOT_ONLINE.test(value))) return 'online';
  return '';
}

/**
 * The state, in order: the record's unavailable words win, then a location that says "checked out"
 * (unavailable, or online when the record says online), then the reading room (an item on the shelf
 * in Special Collections), then on the shelf, then online. Each field is read on its own: words
 * split between availability and status say nothing.
 */
function availabilityState(input: AvailabilityInput): AvailabilityState {
  const a = text(input.availability).toLowerCase();
  const s = text(input.status).toLowerCase();
  const says = [said(a, 'availability'), said(s, 'status')];
  const location = text(input.location).toLowerCase();
  const where = `${text(input.library)} ${location}`.toLowerCase();
  if (says.includes('unavailable')) return 'unavailable';
  const onShelf = says.includes('on-shelf');
  const online = says.includes('online');
  // A location that says "checked out" is about a physical copy: it wins over the record's
  // physical availability ("On shelf", "Ask at desk"), but an item the record says is online is
  // still online (issue #82).
  if (CHECKED_OUT.test(location)) return online ? 'online' : 'unavailable';
  if (/reading room/.test(s) || (onShelf && /special collections/.test(`${s} ${where}`)))
    return 'reading-room';
  if (onShelf) return 'on-shelf';
  if (online) return 'online';
  return 'unknown';
}

/** The words for a state, when the record's own words say something else. */
const WORDS: Record<AvailabilityState, string> = {
  'on-shelf': 'On shelf',
  online: 'Available online',
  'reading-room': 'Special Collections, reading room use',
  unavailable: 'Not on shelf',
  unknown: '',
};

/**
 * An item's availability as a status badge, from Virgo's availability value and, when there is one,
 * the longer status text and the library and location. The badge always says the state in words
 * (`label`); its colour only repeats it.
 *
 * ```js
 * const { label, className } = availabilityStatus({ availability: 'On shelf', library: 'Clemons' });
 * badge.className = className; // uvalib-badge uvalib-badge--status uvalib-badge--on-shelf
 * badge.textContent = label; // On shelf
 * ```
 */
export function availabilityStatus(input: AvailabilityInput): AvailabilityStatus {
  const record = input ?? {};
  const state = availabilityState(record);
  // The record's own words (status first) when that field alone says the state, so the words
  // never contradict the badge; else the state in words ("Checked out" for a location that
  // says so). With no state, the record's words as they are ("Ask at desk").
  const fields = [
    [text(record.status), 'status'],
    [text(record.availability), 'availability'],
  ] as const;
  const own = fields.find(([v, f]) => v && (said(v.toLowerCase(), f) || 'unknown') === state);
  let label = own?.[0] ?? '';
  if (!own && state === 'unknown') label = text(record.status) || text(record.availability);
  else if (!own)
    label =
      state === 'unavailable' && CHECKED_OUT.test(text(record.location).toLowerCase())
        ? 'Checked out'
        : WORDS[state];
  return {
    state,
    tone: TONE[state],
    label,
    className: `uvalib-badge uvalib-badge--status${state === 'unknown' ? '' : ` uvalib-badge--${state}`}`,
  };
}
