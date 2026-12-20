import type { TimeSlotItem } from './components/uvalib-time-slots/UvalibTimeSlots.js';
import { addDays, isoInNewYork, parseInstant } from './components/uvalib-time-slots/slot-time.js';

export interface FreeWindowRow extends Omit<TimeSlotItem, 'slots'> {
  windows: readonly { start: string; end: string }[];
}

// Require explicit offsets for source windows so a repeated hour is unambiguous.
// Date.parse alone normalizes invalid calendar dates into the next month.
function instant(value: string): number {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-]\d\d:?\d\d)$/.test(
      value,
    )
  )
    return NaN;
  const date = value.slice(0, 10);
  return addDays(date, 0) === date ? parseInstant(value) : NaN;
}

/** Build a shared New York day grid from explicitly free intervals. Only complete
 * cells inside a reported window are free. Unreported time remains unknown.
 * The caller decides which rooms and partial results to include. */
export function slotsFromFreeWindows(
  date: string,
  slotMinutes: number,
  rows: readonly FreeWindowRow[],
): TimeSlotItem[] {
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || addDays(date, 0) !== date)
    throw new RangeError('Expected a valid YYYY-MM-DD date');
  if (!Number.isInteger(slotMinutes) || slotMinutes < 1 || slotMinutes > 1440)
    throw new RangeError('Expected 1 to 1440 whole minutes');
  const start = parseInstant(date + 'T00:00');
  const end = parseInstant(addDays(date, 1) + 'T00:00');
  const step = slotMinutes * 60000;
  // Step in elapsed time between local midnights, including both autumn hours.
  const columns: { start: string; end: string }[] = [];
  for (let t = start; t + step <= end; t += step)
    columns.push({ start: isoInNewYork(t), end: isoInNewYork(t + step) });
  return rows.map(({ windows, ...item }) => {
    const intervals = windows.map((w) => [instant(w.start), instant(w.end)] as const);
    return {
      ...item,
      slots: columns.map((cell, i) => {
        const t = start + i * step;
        return {
          ...cell,
          status: intervals.some(([a, b]) => a <= t && t + step <= b) ? 'free' : 'unknown',
        };
      }),
    };
  });
}
