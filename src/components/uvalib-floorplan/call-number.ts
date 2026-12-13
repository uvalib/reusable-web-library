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
 * Heuristic check for whether a search box query looks like an LC call number
 * (contains digits/cutters or is an explicit 1–2 letter uppercase class prefix).
 */
export function isCallNumberQuery(input: string): boolean {
  const trimmed = input.trim();
  if (!trimmed) return false;
  const parsed = parseCallNumber(trimmed);
  if (!parsed) return false;
  if (parsed.classNumber !== null || parsed.cutters.length > 0) return true;
  if (/^[A-Za-z]$/.test(trimmed)) return true;
  return /^[A-Z]{1,2}$/.test(trimmed);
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

function rangeSpecificity(from: ParsedCallNumber, to: ParsedCallNumber): number {
  let score = 1;
  if (from.classLetters === to.classLetters) {
    score += 2;
    if (from.classLetters.length >= 2) score += 1;
  }
  if (from.classNumber !== null) {
    score += 3;
    if (to.classNumber !== null && from.classLetters === to.classLetters) {
      const span = Math.abs(to.classNumber - from.classNumber);
      if (span === 0) score += 5;
      else if (span <= 100) score += 4;
      else if (span <= 1000) score += 3;
      else score += 2;
    }
  }
  if (from.cutters.length > 0 || to.cutters.length > 0) score += 2;
  return score;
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
  } else if (compareCallNumbers(q, to) > 0) {
    return { matched: false, specificity: 0 };
  }

  return { matched: true, specificity: rangeSpecificity(from, to) };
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
    return a.location.name.localeCompare(b.location.name);
  });
  return matches;
}
