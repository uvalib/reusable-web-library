/**
 * Catalog display helpers for library records (Virgo and the catalog in MCP Apps): each person once,
 * MARC title punctuation tidied, an item's availability as a status badge, and where an item is on
 * the library floor plans. Pure functions: no DOM, no Lit, no requests, no floor-plan data. Their own entry (`@uvalib/web-components/catalog.js`, CDN
 * `…/web-components/v1/catalog.js`), not in the package root.
 *
 * Contributed by the UVA Library MCP server team (uvalib/mcp-server, the item-details App), with
 * their tests.
 */
import type {
  FloorplanCallNumberDetail,
  FloorplanData,
  FloorplanFloor,
  FloorplanLocation,
} from './components/uvalib-floorplan/types.js';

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
  /** The words to show: `status`, else `availability`, unless `library` or `location` changed the state (then the state in words, such as "Checked out"). Virgo's bare "Request" shows as "By Request", or "Checked out" when the location says so. `''` when the record says nothing: show no badge. */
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
  if (
    value === 'request' ||
    value === 'by request' ||
    CHECKED_OUT.test(value) ||
    UNAVAILABLE.test(value)
  )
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
  // Virgo's bare "Request" is not words to show: patrons read it as missing (issue #159).
  const own = fields.find(
    ([v, f]) =>
      v && v.toLowerCase() !== 'request' && (said(v.toLowerCase(), f) || 'unknown') === state,
  );
  const checkedOut = CHECKED_OUT.test(text(record.location).toLowerCase());
  const request = fields.some(([v]) => v.toLowerCase() === 'request');
  let label = own?.[0] ?? '';
  if (!own && state === 'unknown') label = text(record.status) || text(record.availability);
  else if (!own)
    label =
      state === 'unavailable' && checkedOut
        ? 'Checked out'
        : state === 'unavailable' && request
          ? 'By Request'
          : WORDS[state];
  return {
    state,
    tone: TONE[state],
    label,
    className: `uvalib-badge uvalib-badge--status${state === 'unknown' ? '' : ` uvalib-badge--${state}`}`,
  };
}

/** One holding of a catalog record: an item's library, shelf location and call number, as Virgo gives them. */
export interface CatalogHolding {
  /** Virgo's library: "Shannon", "Clemons", "Brown Science and Engineering", "Fine Arts", "Music", "Special Collections", "Law"… */
  library?: string | null;
  /** Virgo's shelf location: "4th Floor Stacks", "3rd Floor Graphic Novels", "Music Stacks"… */
  location?: string | null;
  /** The call number: "PR6029.R8 N63 1982". */
  callNumber?: string | null;
}

/** Where a holding is on the library floor plans: the values for `<uvalib-floorplan>`. */
export interface FloorplanPlace {
  /** The plan: `library="…"`, and the module `floorplans/<slug>.js`. */
  slug: string;
  /** `call-number-collection`: a LibCal collection name ("Graphic Novels"), or `''` for the general stacks. */
  collection: string;
  /** `call-number`: `''` when the plan's shelf ranges can't hold this location (a room, a desk, a library without ranges). */
  callNumber: string;
  /** `floor`: the floor id when the location names it ("2nd Floor Weinstein Room" is `second-floor`), else `''`. */
  floor: string;
}

// Virgo's libraries (and old names) with a floor plan; any other library has none
const PLANS: [RegExp, string][] = [
  [/^(shannon|alderman)\b/, 'shannon'],
  [/^clemons\b/, 'clemons'],
  [/^(brown|science and engineering)\b/, 'brown'],
  [/^fine arts\b/, 'fine-arts'],
  [/^music\b/, 'music'],
  [/^(special collections|harrison|small special)\b/, 'harrison-small'],
];
const planOf = (name: string): string | undefined => PLANS.find(([re]) => re.test(name))?.[1];

// Shannon's shelf locations (after "Nth Floor - ") whose call numbers LibCal's ranges hold, with
// the LibCal collection. '' is the general stacks: the floorplan's default rule, which skips
// special collections and A–Z ranges (an explicit "Stacks" would match LibCal's A–Z "Stacks" range
// on the UVA Reference hotspot for every call number).
const SHELVES: [RegExp, string][] = [
  [/^(shannon |alderman )?stacks$/, ''],
  [/^(government )?documents\b/, 'Government Documents'],
  [/^graphic novels - oversize/, 'Graphic Novels Oversize'],
  [/^graphic novels/, 'Graphic Novels'],
  [/^(reference room - )?periodicals$/, 'Current Periodicals'],
  [/^reference room - uva and local history$/, 'UVA, Local, and Virginia History Reference'],
  [/^reference room - reference$/, 'Reference'],
  [/^tibetan collection/, 'Tibetan Stacks'],
  [/^staff picks/, 'Staff Picks'],
  [/^(shannon )?new books/, 'New Books'],
];

/**
 * Where a catalog holding is on the library floor plans, or `null` when no plan shows it: a library
 * without a plan (Law, Health Sciences, Darden, Ivy…), a location that is not a shelf in the
 * building ("By Request", "Request from Ivy", "Internet materials", "Item is on order"…), or a
 * location in another library. Pass one item's library and location, not a record's lists.
 *
 * | Virgo library | Plan (`slug`) |
 * | --- | --- |
 * | Shannon (Alderman) | `shannon` |
 * | Clemons | `clemons` |
 * | Brown Science and Engineering | `brown` |
 * | Fine Arts | `fine-arts` |
 * | Music | `music` |
 * | Special Collections | `harrison-small` |
 *
 * Only Shannon's stacks have call-number ranges in LibCal, so only there is the call number kept:
 * "1st/3rd/4th/5th Floor Stacks" (general stacks, `collection` `''`), "1st Floor (Government)
 * Documents…" (Government Documents), "3rd Floor Graphic Novels" (Graphic Novels; "- Oversize":
 * Graphic Novels Oversize), "4th Floor Reference Room - Periodicals" (Current Periodicals), "-
 * Reference" (Reference), "- UVA and Local History" (UVA, Local, and Virginia History Reference),
 * "Tibetan Collection…" (Tibetan Stacks), "Staff Picks Shelf" (Staff Picks), "New Books Shelf" (New
 * Books). Any other location, or none, opens the building (and Shannon's floor, when it names one) with no
 * call number, so the plan never finds the item on the wrong shelf.
 *
 * ```js
 * const place = floorplanFor({ library: 'Shannon', location: '4th Floor Stacks', callNumber: 'PR6029.R8 N63 1982' });
 * // { slug: 'shannon', collection: '', callNumber: 'PR6029.R8 N63 1982', floor: 'fourth-floor' }
 * ```
 */
export function floorplanFor(holding: CatalogHolding): FloorplanPlace | null {
  const key = (v: unknown) =>
    text(v)
      .toLowerCase()
      .replace(/&/g, 'and')
      .replace(/\(.*?\)/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  const location = key(holding?.location);
  const slug = planOf(key(holding?.library));
  if (
    !slug ||
    // not on a shelf in the building: "By Request", "Request from Ivy", "Item is on order"…
    /request|ivy|internet|online|missing|process|\bon order|catalog|transit|bindery|repair|annex|\blost\b|interlibrary|technical services|on hold|delivery/.test(
      location,
    ) ||
    // in another library: "Law Stacks", "Clemons Stacks" under Shannon
    (planOf(location) ?? (/^(law|darden|health|jag)\b/.test(location) ? '' : slug)) !== slug
  )
    return null;
  const nth = slug === 'shannon' ? /^([1-5])(st|nd|rd|th) floor (- )?/.exec(location) : null;
  const rest = location.slice(nth?.[0].length);
  const shelf = slug === 'shannon' ? SHELVES.find(([re]) => re.test(rest)) : undefined;
  return {
    slug,
    collection: shelf?.[1] ?? '',
    callNumber: shelf ? text(holding.callNumber) : '',
    floor: nth ? `${['first', 'second', 'third', 'fourth', 'fifth'][+nth[1] - 1]}-floor` : '',
  };
}

/** Floor names that read as a common phrase: "the fourth floor", "the mezzanine". */
const FLOOR_WORDS =
  /^(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|ground|lower|street|upper|main|intermediate|mezzanine|basement)\b/i;

/**
 * A floor in a sentence (issue #99): its short name as a common phrase ("the fourth floor", "the
 * second floor (Georges Student Center)"), else its name as it is ("Georges Student Center",
 * "First Floor"). `<uvalib-floorplan>`'s own sentences use it.
 */
export function floorPhrase(floor: Pick<FloorplanFloor, 'label' | 'shortName'>): string {
  const name = text(floor?.shortName);
  if (name && FLOOR_WORDS.test(name)) return `the ${name[0]!.toLowerCase()}${name.slice(1)}`;
  return name || text(floor?.label);
}

/**
 * A desk's name after "the": a common noun phrase is lower-cased ("Service and information desk" →
 * "service and information desk"); a name ("Clemons Service Desk", "Special Collections") is kept.
 */
const commonName = (name: string): string =>
  /^(service|information|info|circulation|reference|help|front|main)\b(\s+\p{Ll}|$)/iu.test(name) &&
  !/\s\p{Lu}/u.test(name)
    ? `${name[0]!.toLowerCase()}${name.slice(1)}`
    : name;

/**
 * Where to send people when the plans can't place a call number: the library's `askAt`, else the
 * `service` location on the entrance floor (the floor of `defaultStartId`, or of an entrance),
 * else any `service` location.
 */
function askAtDesk(
  data: FloorplanData,
): { floor: FloorplanFloor; location: FloorplanLocation } | null {
  const all = (data?.floors ?? []).flatMap((floor) =>
    (floor.locations ?? []).map((location) => ({ floor, location })),
  );
  const set = data?.askAt ? all.find((x) => x.location.id === data.askAt) : undefined;
  if (set) return set;
  const desks = all.filter((x) => x.location.kind === 'service');
  const entrance =
    all.find((x) => x.location.id === data?.defaultStartId) ??
    all.find((x) => x.location.isEntrance) ??
    all.find((x) => x.location.kind === 'entrance');
  return desks.find((x) => x.floor === entrance?.floor) ?? desks[0] ?? null;
}

/**
 * The answer in a sentence, in the Library's own words: where a call number is, for every
 * `uvalib-floorplan-call-number` status, from the event's `detail` (or `{ callNumber, status,
 * floorId, stack }` from `locateCallNumber()`), or where a place is (`{ locationId }`). Give it
 * the library the detail came from (its directory, `floorplans/<slug>/directory.js`, is enough).
 * It is the sentence `<uvalib-floorplan>` shows, so an App without the component says the same:
 *
 * - found: "PR6029.R8 N63 1982 is on the fourth floor of Shannon Library, in Fourth Floor East
 *   Central North."
 * - not-mapped: "PS3545 .I345 is on the fifth floor of Shannon Library, in Fifth Floor West
 *   Central South. The floor plan doesn't mark that shelf."
 * - not-found: "The floor plans don't show where B105 .A1 is shelved. Ask at the service and
 *   information desk on the fourth floor of Shannon Library."
 * - invalid: "“Ask at desk” isn't a call number the floor plans can look up. Ask at the …"
 * - a place: "Clemons 202 is on the second floor (Georges Student Center) of Clemons Library."
 *
 * The desk is the library's `askAt` (synced data: its main service desk), else the service desk
 * on the entrance floor, else any; with none, "Ask library staff for help."
 *
 * ```js
 * import shannon from '@uvalib/web-components/floorplans/shannon/directory.js';
 * plan.addEventListener('uvalib-floorplan-call-number', (e) => (p.textContent = e.detail.sentence));
 * answerSentence(shannon, { callNumber: 'B105 .A1', status: 'not-found' });
 * ```
 */
export function answerSentence(
  directory: FloorplanData,
  detail: Partial<
    Pick<FloorplanCallNumberDetail, 'callNumber' | 'status' | 'floorId' | 'stack' | 'locationId'>
  >,
): string {
  const floors = directory?.floors ?? [];
  const of = text(directory?.building) ? ` of ${text(directory.building)}` : '';
  const where = (floor: FloorplanFloor | undefined) =>
    floor && floorPhrase(floor)
      ? ` on ${floorPhrase(floor)}${of}`
      : of
        ? ` in ${text(directory.building)}`
        : '';
  const cn = text(detail?.callNumber);
  const floor = floors.find((f) => f.id === detail?.floorId);
  const stack = text(detail?.stack);
  const ask = () => {
    const desk = askAtDesk(directory);
    return desk
      ? `Ask at the ${commonName(text(desk.location.name))}${where(desk.floor)}.`
      : 'Ask library staff for help.';
  };
  switch (detail?.status) {
    case 'found':
    case 'not-mapped': {
      const w = where(floor);
      const at = w
        ? `${cn} is${w}${stack ? `, in ${stack}` : ''}.`
        : stack
          ? `${cn} is in ${stack}.`
          : `${cn} is on these floor plans.`;
      return detail.status === 'found' ? at : `${at} The floor plan doesn't mark that shelf.`;
    }
    case 'not-found':
      return `The floor plans don't show where ${cn} is shelved. ${ask()}`;
    case 'invalid':
      return cn
        ? `“${cn}” isn't a call number the floor plans can look up. ${ask()}`
        : 'There is no call number to look up.';
  }
  const found = floors
    .flatMap((f) => (f.locations ?? []).map((location) => ({ f, location })))
    .find((x) => x.location.id === detail?.locationId);
  if (!found) return '';
  const room = text(found.location.roomNumber);
  return `${text(found.location.name)}${room ? ` (room ${room})` : ''} is${where(found.f)}.`;
}
