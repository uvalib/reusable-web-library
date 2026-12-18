// The loan-status wording (issue #113), shared by test/uvalib-loan-status.test.ts and its time-zone
// run (test/uvalib-loan-status-tz.test.ts, in New York and Tokyo browser zones): whatever the
// browser's zone, the words and dates are New York's.
import type { LoanStatusInput, LoanStatusKind } from '../../src/loans.js';

/** Friday, December 18, 2026, 10am in New York (EST). */
export const NOW = '2026-12-18T10:00:00-05:00';

/** [input, kind, text, the `<time datetime>` values] at `NOW`. */
export const CASES: [LoanStatusInput, LoanStatusKind, string, string[]][] = [
  // Due later: no year this year, the year otherwise.
  [{ due: '2027-12-22' }, 'due', 'Due December 22, 2027', ['2027-12-22']],
  [{ due: '2026-12-30' }, 'due', 'Due December 30', ['2026-12-30']],
  [{ due: '2027-01-05' }, 'due', 'Due January 5, 2027', ['2027-01-05']],
  [{ state: 'due', due: '2026-12-26' }, 'due', 'Due December 26', ['2026-12-26']],
  // Due soon: today, tomorrow, then "in N days" to 7 days (inclusive).
  [{ due: '2026-12-18' }, 'due-soon', 'Due today', ['2026-12-18']],
  [{ due: '2026-12-18T15:00' }, 'due-soon', 'Due today at 3pm', ['2026-12-18T15:00-05:00']],
  [{ due: '2026-12-19' }, 'due-soon', 'Due tomorrow, Saturday, December 19', ['2026-12-19']],
  [
    { due: '2026-12-19T15:30:00-05:00' },
    'due-soon',
    'Due tomorrow, Saturday, December 19 at 3:30pm',
    ['2026-12-19T15:30-05:00'],
  ],
  [{ due: '2026-12-21' }, 'due-soon', 'Due in 3 days, Monday, December 21', ['2026-12-21']],
  [{ due: '2026-12-24' }, 'due-soon', 'Due in 6 days, Thursday, December 24', ['2026-12-24']],
  [{ due: '2026-12-25' }, 'due-soon', 'Due in 7 days, Friday, December 25', ['2026-12-25']],
  [{ due: '2026-12-26' }, 'due', 'Due December 26', ['2026-12-26']],
  // End of day (23:59 and midnight on New York's clock) is the date alone.
  [
    { due: '2026-12-22T23:59:00-05:00' },
    'due-soon',
    'Due in 4 days, Tuesday, December 22',
    ['2026-12-22'],
  ],
  [
    { due: '2026-12-23T04:59:59Z' },
    'due-soon',
    'Due in 4 days, Tuesday, December 22',
    ['2026-12-22'],
  ],
  [{ due: '2026-12-22T00:00' }, 'due-soon', 'Due in 4 days, Tuesday, December 22', ['2026-12-22']],
  // A UTC midnight is 7pm the day before in New York (send a date alone for a date).
  [
    { due: '2026-12-22T00:00:00Z' },
    'due-soon',
    'Due in 3 days, Monday, December 21 at 7pm',
    ['2026-12-21T19:00-05:00'],
  ],
  // Overdue, from the date alone (no state needed).
  [{ due: '2026-12-01' }, 'overdue', 'Overdue since December 1', ['2026-12-01']],
  [{ due: '2026-12-17' }, 'overdue', 'Overdue since yesterday', ['2026-12-17']],
  [{ due: '2026-12-18T09:00' }, 'overdue', 'Overdue since 9am today', ['2026-12-18T09:00-05:00']],
  [{ due: '2025-12-20' }, 'overdue', 'Overdue since December 20, 2025', ['2025-12-20']],
  [{ state: 'due', due: '2026-12-01' }, 'overdue', 'Overdue since December 1', ['2026-12-01']],
  [{ state: 'overdue', due: '2026-12-01' }, 'overdue', 'Overdue since December 1', ['2026-12-01']],
  [{ state: 'overdue' }, 'overdue', 'Overdue', []],
  [{ state: 'overdue', due: '2027-01-04' }, 'overdue', 'Overdue', []],
  // Recalled: the recall date wins; past, it says overdue with the recall's date.
  [
    { state: 'recalled', due: '2027-02-01', recallDue: '2027-01-05' },
    'recalled',
    'Recalled: return by January 5, 2027',
    ['2027-01-05'],
  ],
  [
    { state: 'recalled', recallDue: '2026-12-21' },
    'recalled',
    'Recalled: return by Monday, December 21',
    ['2026-12-21'],
  ],
  [
    { recallDue: '2026-12-19' },
    'recalled',
    'Recalled: return by tomorrow, Saturday, December 19',
    ['2026-12-19'],
  ],
  [{ recallDue: '2026-12-18' }, 'recalled', 'Recalled: return today', ['2026-12-18']],
  [
    { recallDue: '2026-12-18T17:00' },
    'recalled',
    'Recalled: return today by 5pm',
    ['2026-12-18T17:00-05:00'],
  ],
  [
    { state: 'recalled', due: '2027-02-01', recallDue: '2026-12-15' },
    'overdue',
    'Recalled: overdue since December 15',
    ['2026-12-15'],
  ],
  [
    { state: 'recalled', due: '2026-12-28' },
    'recalled',
    'Recalled: return by December 28',
    ['2026-12-28'],
  ],
  [{ state: 'recalled' }, 'recalled', 'Recalled', []],
  // Lost and claims returned: no date.
  [{ state: 'lost', due: '2026-01-01' }, 'lost', 'Marked lost', []],
  [{ state: 'claims-returned', due: '2026-01-01' }, 'claims-returned', 'Reported as returned', []],
  // Holds.
  [
    { state: 'ready', pickupBy: '2026-12-28' },
    'ready',
    'Ready for pickup until December 28',
    ['2026-12-28'],
  ],
  [
    { state: 'ready', pickupBy: '2026-12-19' },
    'ready',
    'Ready for pickup until tomorrow, Saturday, December 19',
    ['2026-12-19'],
  ],
  [
    { state: 'ready', pickupBy: '2026-12-18' },
    'ready',
    'Ready for pickup, last day today',
    ['2026-12-18'],
  ],
  [
    { state: 'ready', pickupBy: '2026-12-18T17:00' },
    'ready',
    'Ready for pickup until 5pm today',
    ['2026-12-18T17:00-05:00'],
  ],
  [{ state: 'ready' }, 'ready', 'Ready for pickup', []],
  [
    { state: 'ready', pickupBy: '2026-12-17' },
    'pickup-expired',
    'Pickup ended yesterday',
    ['2026-12-17'],
  ],
  [
    { state: 'ready', pickupBy: '2026-12-18T08:00' },
    'pickup-expired',
    'Pickup ended at 8am today',
    ['2026-12-18T08:00-05:00'],
  ],
  [
    { state: 'ready', pickupBy: '2026-12-01' },
    'pickup-expired',
    'Pickup ended December 1',
    ['2026-12-01'],
  ],
  [
    { state: 'in-transit', due: '2026-12-01' },
    'in-transit',
    'In transit to the pickup location',
    [],
  ],
  [{ state: 'waiting', queuePosition: 2 }, 'waiting', 'Waiting, number 2 in line', []],
  [{ state: 'waiting', queuePosition: '3' }, 'waiting', 'Waiting, number 3 in line', []],
  [{ state: 'waiting', queuePosition: 1 }, 'waiting', 'Waiting, next in line', []],
  [{ state: 'waiting', queuePosition: 0 }, 'waiting', 'Waiting', []],
  [{ state: 'waiting', queuePosition: 2.5 }, 'waiting', 'Waiting', []],
  [{ state: 'waiting' }, 'waiting', 'Waiting', []],
  // No date, an invalid date, an unknown state.
  [{}, 'none', 'No due date', []],
  [{ state: 'due' }, 'none', 'No due date', []],
  [{ due: 'next Tuesday' }, 'none', 'No due date', []],
  [{ due: '2026-02-30' }, 'none', 'No due date', []],
  [{ due: '2026-12-18T25:00' }, 'none', 'No due date', []],
  [
    { state: 'renewed', due: '2026-12-21' },
    'due-soon',
    'Due in 3 days, Monday, December 21',
    ['2026-12-21'],
  ],
];

/** [now, input, text]: year boundaries, New York midnight, and daylight saving. */
export const EDGES: [string, LoanStatusInput, string][] = [
  // Across the new year.
  ['2026-12-30T12:00:00-05:00', { due: '2027-01-02' }, 'Due in 3 days, Saturday, January 2'],
  ['2026-12-31T12:00:00-05:00', { due: '2027-01-01' }, 'Due tomorrow, Friday, January 1'],
  ['2026-12-30T12:00:00-05:00', { due: '2027-01-08' }, 'Due January 8, 2027'],
  ['2027-01-03T12:00:00-05:00', { due: '2026-12-20' }, 'Overdue since December 20, 2026'],
  ['2027-01-01T00:30:00-05:00', { due: '2026-12-31' }, 'Overdue since yesterday'],
  // A second either side of New York midnight (5am UTC in winter).
  ['2026-12-19T04:59:59Z', { due: '2026-12-18' }, 'Due today'],
  ['2026-12-19T05:00:00Z', { due: '2026-12-18' }, 'Overdue since yesterday'],
  ['2026-12-19T04:59:59Z', { due: '2026-12-19' }, 'Due tomorrow, Saturday, December 19'],
  ['2026-12-19T05:00:00Z', { due: '2026-12-19' }, 'Due today'],
  ['2026-12-19T04:59:59Z', { due: '2026-12-26' }, 'Due December 26'],
  ['2026-12-19T05:00:00Z', { due: '2026-12-26' }, 'Due in 7 days, Saturday, December 26'],
  // Daylight saving: New York calendar days, never 24-hour periods.
  ['2026-10-31T12:00', { due: '2026-11-01T15:00' }, 'Due tomorrow, Sunday, November 1 at 3pm'],
  ['2026-10-31T23:30', { due: '2026-11-07' }, 'Due in 7 days, Saturday, November 7'],
  ['2026-10-31T23:30', { due: '2026-11-08' }, 'Due November 8'],
  ['2027-03-13T23:30', { due: '2027-03-14' }, 'Due tomorrow, Sunday, March 14'],
  ['2027-03-13T23:30', { due: '2027-03-20' }, 'Due in 7 days, Saturday, March 20'],
  ['2027-03-14T12:00', { due: '2027-03-14T15:00' }, 'Due today at 3pm'],
  // A date alone as `now` is the start of that New York day.
  ['2026-12-18', { due: '2026-12-17' }, 'Overdue since yesterday'],
];
