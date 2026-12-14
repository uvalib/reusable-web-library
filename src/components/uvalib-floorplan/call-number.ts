import type { CallNumberMatch, CallNumberRange, FloorplanData } from './types.js';

/** Structured representation of a Library of Congress call number. */
export interface ParsedCallNumber {
  raw: string;
  normalized: string;
  classLetters: string;
  classNumber: number | null;
  cutters: { letter: string; digits: string }[];
  suffix: string;
}

const LC_PATTERN =
  /^([A-Za-z]{1,3})(?:\s*(\d+(?:\.\d+)?))?(?:((?:(?:\s*\.\s*|\s+)[A-Za-z]\d+[A-Za-z0-9]*)+))?(?:\s+(.+))?$/;

/**
 * Parses a Library of Congress call number (for example `"HQ 796 .S55 2020"`,
 * `"PR6029.R8 N63 1982"`, `"ML 410"`, or `"H"`). Returns `null` when the input does
 * not begin with a 1–3 letter LC class prefix.
 */
export function parseCallNumber(input: string): ParsedCallNumber | null {
  const raw = input.trim().replace(/\s+/g, ' ');
  if (!raw) return null;
  const m = LC_PATTERN.exec(raw);
  if (!m) return null;

  const classLetters = m[1]!.toUpperCase();
  const classNumber = m[2] !== undefined ? Number(m[2]) : null;
  if (classNumber !== null && !Number.isFinite(classNumber)) return null;

  const cutterRaw = (m[3] ?? '').trim();
  const suffix = (m[4] ?? '').trim();

  // Reject plain words like "desk", "room", "map" only when they carry trailing prose that
  // isn't a year/volume/copy suffix, or when someone passes a phrase like "study room".
  if (classNumber === null && !cutterRaw && suffix) {
    return null;
  }

  const cutters: { letter: string; digits: string }[] = [];
  if (cutterRaw) {
    const cutterRe = /(?:\.|\s|^)\s*([A-Za-z])(\d+)/g;
    let cm: RegExpExecArray | null;
    while ((cm = cutterRe.exec(cutterRaw)) !== null) {
      cutters.push({ letter: cm[1]!.toUpperCase(), digits: cm[2]! });
    }
  }

  const parts: string[] = [classLetters];
  if (m[2] !== undefined) parts.push(m[2]);
  if (cutters.length) {
    parts.push(cutters.map((c) => `.${c.letter}${c.digits}`).join(' '));
  }
  if (suffix) parts.push(suffix);

  return {
    raw: input,
    normalized: parts.join(' '),
    classLetters,
    classNumber,
    cutters,
    suffix,
  };
}

/**
 * Heuristic check for whether a search box query looks like an LC call number: it has a class
 * number or a Cutter, or it is a bare 1–2 letter class (`H`, `HQ`, `hq`: case is ignored).
 */
export function isCallNumberQuery(input: string): boolean {
  const trimmed = input.trim();
  if (!trimmed) return false;
  const parsed = parseCallNumber(trimmed);
  if (!parsed) return false;
  if (parsed.classNumber !== null || parsed.cutters.length > 0) return true;
  return /^[A-Za-z]{1,2}$/.test(trimmed);
}

/**
 * Compares two parsed LC call numbers according to standard LC shelf-filing rules:
 * class letters lexicographically, class number numerically, then Cutters with
 * decimal-fraction digit ordering (so `.C65` sorts before `.C7`).
 */
export function compareCallNumbers(a: ParsedCallNumber, b: ParsedCallNumber): number {
  if (a.classLetters !== b.classLetters) {
    return a.classLetters < b.classLetters ? -1 : 1;
  }
  const numA = a.classNumber ?? -Infinity;
  const numB = b.classNumber ?? -Infinity;
  if (numA !== numB) {
    return numA < numB ? -1 : 1;
  }

  const len = Math.max(a.cutters.length, b.cutters.length);
  for (let i = 0; i < len; i++) {
    const ca = a.cutters[i];
    const cb = b.cutters[i];
    if (!ca && !cb) break;
    if (!ca) return -1;
    if (!cb) return 1;
    if (ca.letter !== cb.letter) {
      return ca.letter < cb.letter ? -1 : 1;
    }
    // LC Cutter digits are decimal fractions (e.g. .C65 < .C7), so lexicographical comparison works.
    if (ca.digits !== cb.digits) {
      return ca.digits < cb.digits ? -1 : 1;
    }
  }

  if (a.suffix !== b.suffix) {
    if (!a.suffix) return -1;
    if (!b.suffix) return 1;
    return a.suffix.localeCompare(b.suffix);
  }
  return 0;
}

function matchesUpperLetterBound(queryLetters: string, toLetters: string): boolean {
  if (toLetters.length === 1) {
    return queryLetters <= toLetters || queryLetters.startsWith(toLetters);
  }
  return queryLetters <= toLetters;
}

function matchesLowerLetterBound(queryLetters: string, fromLetters: string): boolean {
  return queryLetters >= fromLetters;
}

/**
 * How narrow a range is, so a shelf range ranks ahead of a floor's class span: ranges across
 * class letters score 1–2, a whole class 3–4, and numbered ranges in one class 10–16, higher
 * the fewer class numbers they span (so of two overlapping ranges the narrower wins).
 */
function rangeSpecificity(from: ParsedCallNumber, to: ParsedCallNumber): number {
  if (from.classLetters !== to.classLetters) {
    return from.classNumber !== null || to.classNumber !== null ? 2 : 1;
  }
  if (from.classNumber === null || to.classNumber === null) {
    return from.classLetters.length >= 2 ? 4 : 3;
  }
  const span = Math.abs(to.classNumber - from.classNumber);
  const cutters = from.cutters.length > 0 || to.cutters.length > 0 ? 1 : 0;
  return 10 + Math.max(0, 5 - Math.log10(span + 1)) + cutters;
}

/**
 * Whether `q` files at or before the range's end `to`, which also holds everything filed under
 * it: `HQ 2044` ends a range that holds `HQ 2044 .S55 2020`, and `HQ 2044 .S5` one that holds
 * `HQ 2044 .S5 2020` (but not `.S55`, which files after `.S5`).
 */
function withinUpperBound(q: ParsedCallNumber, to: ParsedCallNumber): boolean {
  if (compareCallNumbers(q, to) <= 0) return true;
  if (to.suffix || q.classLetters !== to.classLetters || q.classNumber !== to.classNumber) {
    return false;
  }
  return to.cutters.every(
    (c, i) => q.cutters[i]?.letter === c.letter && q.cutters[i]?.digits === c.digits,
  );
}

/**
 * Tests whether `query` falls inside `range` and computes a specificity score so
 * narrow shelf ranges rank ahead of broad floor-level ranges.
 */
export function matchCallNumberRange(
  query: string,
  range: CallNumberRange,
): { matched: boolean; specificity: number } {
  const q = parseCallNumber(query);
  const from = parseCallNumber(range.from);
  const to = parseCallNumber(range.to ?? range.from);
  if (!q || !from || !to) return { matched: false, specificity: 0 };

  // When the query is a letter-only prefix (e.g. "HQ" or "H"), match any overlapping range.
  if (q.classNumber === null && q.cutters.length === 0) {
    const afterFrom =
      matchesLowerLetterBound(q.classLetters, from.classLetters) ||
      (q.classLetters.length === 1 && from.classLetters.startsWith(q.classLetters));
    const beforeTo =
      matchesUpperLetterBound(q.classLetters, to.classLetters) ||
      (q.classLetters.length === 1 && to.classLetters.startsWith(q.classLetters));
    if (!afterFrom || !beforeTo) return { matched: false, specificity: 0 };
    const exactClass = q.classLetters === from.classLetters && q.classLetters === to.classLetters;
    return { matched: true, specificity: rangeSpecificity(from, to) + (exactClass ? 4 : 0) };
  }

  // Lower bound check
  if (from.classNumber === null && from.cutters.length === 0) {
    if (!matchesLowerLetterBound(q.classLetters, from.classLetters)) {
      return { matched: false, specificity: 0 };
    }
  } else if (compareCallNumbers(q, from) < 0) {
    return { matched: false, specificity: 0 };
  }

  // Upper bound check
  if (to.classNumber === null && to.cutters.length === 0) {
    if (!matchesUpperLetterBound(q.classLetters, to.classLetters)) {
      return { matched: false, specificity: 0 };
    }
  } else if (!withinUpperBound(q, to)) {
    return { matched: false, specificity: 0 };
  }

  return { matched: true, specificity: rangeSpecificity(from, to) };
}

/** Whether `outer` spans all of `inner` (and is not the same span). */
function contains(outer: CallNumberRange, inner: CallNumberRange): boolean {
  const [of, ot, inf, it] = [
    outer.from,
    outer.to ?? outer.from,
    inner.from,
    inner.to ?? inner.from,
  ].map(parseCallNumber);
  if (!of || !ot || !inf || !it) return false;
  const lo = compareCallNumbers(of, inf);
  const hi = compareCallNumbers(it, ot);
  return lo <= 0 && hi <= 0 && (lo < 0 || hi < 0);
}

/**
 * Finds every floorplan location whose indexed `callNumbers` spans contain `query`,
 * ordered from the most specific shelf/range match to the broadest class match.
 */
export function findCallNumberLocations(data: FloorplanData, query: string): CallNumberMatch[] {
  const parsed = parseCallNumber(query);
  if (!parsed) return [];
  const matches: CallNumberMatch[] = [];

  for (const floor of data.floors) {
    for (const location of floor.locations) {
      if (!location.callNumbers?.length) continue;
      for (const range of location.callNumbers) {
        // SuDoc and alphabetical ranges are listed, never matched as LC call numbers.
        if (range.scheme && range.scheme !== 'LC') continue;
        const res = matchCallNumberRange(query, range);
        if (res.matched) {
          matches.push({
            query,
            normalized: parsed.normalized,
            floor,
            location,
            range,
            specificity: res.specificity,
          });
        }
      }
    }
  }

  matches.sort((a, b) => {
    if (b.specificity !== a.specificity) return b.specificity - a.specificity;
    // Equally specific: a range inside the other ranks first (.A4–.A6 inside .A1–.Z9).
    if (contains(b.range, a.range)) return -1;
    if (contains(a.range, b.range)) return 1;
    return a.location.name.localeCompare(b.location.name);
  });
  return matches;
}
