import { expect, fixture } from '@open-wc/testing';
import '../src/components/uvalib-time-slots/uvalib-time-slots.js';
import type {
  TimeSlot,
  UvalibTimeSlots,
} from '../src/components/uvalib-time-slots/UvalibTimeSlots.js';
import {
  isoInNewYork,
  newYorkOffset,
  parseInstant,
  wallMinutes,
} from '../src/components/uvalib-time-slots/slot-time.js';

// Runs twice, in wtr groups whose browser contexts use America/New_York and Asia/Tokyo (see
// web-test-runner.config.mjs). Whatever the browser's zone, slots are grouped by their New York
// date, shown in New York time, and a time without an offset is a New York time.

const words = (n: Element | null | undefined) => (n?.textContent ?? '').replace(/\s+/g, ' ').trim();
const root = (el: Element): ParentNode => el.shadowRoot ?? el;
const heads = (el: Element) =>
  [...root(el).querySelectorAll('thead [role="columnheader"] .visually-hidden')].map(words);

async function make(slots: TimeSlot[]) {
  const el = await fixture<UvalibTimeSlots>(
    '<uvalib-time-slots view="grid" style="inline-size: 700px"></uvalib-time-slots>',
  );
  el.items = [{ id: 'r', name: 'Room 1', slots }];
  await el.updateComplete;
  return el;
}

describe(`uvalib-time-slots time zone (${Intl.DateTimeFormat().resolvedOptions().timeZone})`, () => {
  it('reads instants with an offset, and times without one as New York times', () => {
    expect(parseInstant('2026-12-14T14:00:00Z')).to.equal(Date.UTC(2026, 11, 14, 14));
    expect(parseInstant('2026-12-14T09:00:00-05:00')).to.equal(Date.UTC(2026, 11, 14, 14));
    expect(parseInstant('2026-12-14T09:00')).to.equal(Date.UTC(2026, 11, 14, 14));
    expect(parseInstant('2027-06-14T09:00')).to.equal(Date.UTC(2027, 5, 14, 13));
    // Clocks go back on 1 November 2026: 1:30am happens twice; the first (EDT) is meant.
    expect(parseInstant('2026-11-01T01:30')).to.equal(Date.UTC(2026, 10, 1, 5, 30));
    // Clocks go forward on 14 March 2027: 2:30am does not exist; it is read as 3:30am EDT.
    expect(parseInstant('2027-03-14T02:30')).to.equal(Date.UTC(2027, 2, 14, 7, 30));
    expect(Number.isNaN(parseInstant('not a time'))).to.equal(true);
    // The clock's minutes, not elapsed time: 9:30am is 570 on the day clocks go forward too.
    expect(wallMinutes(parseInstant('2027-03-14T09:30'))).to.equal(570);
    expect(wallMinutes(parseInstant('2026-11-01T09:30'))).to.equal(570);
    expect(newYorkOffset(Date.UTC(2026, 11, 14))).to.equal(-300);
    expect(newYorkOffset(Date.UTC(2027, 5, 14))).to.equal(-240);
    expect(isoInNewYork(Date.UTC(2026, 11, 14, 14))).to.equal('2026-12-14T09:00:00-05:00');
    expect(isoInNewYork(Date.UTC(2027, 5, 14, 13, 30))).to.equal('2027-06-14T09:30:00-04:00');
    expect(isoInNewYork(Date.UTC(2026, 10, 1, 6, 30))).to.equal('2026-11-01T01:30:00-05:00');
  });

  it('groups slots by their New York date, even when it is already the next day in UTC', async () => {
    // 10pm to midnight on Monday 14 December in New York: 03:00Z to 05:00Z on the 15th.
    const slots: TimeSlot[] = ['03:00', '03:30', '04:00', '04:30'].map((t) => ({
      start: `2026-12-15T${t}:00Z`,
      status: 'free',
    }));
    const el = await make(slots);
    expect(words(root(el).querySelector('[role="heading"]'))).to.equal('Monday, December 14, 2026');
    expect(heads(el)).to.deep.equal(['10pm', '10:30pm', '11pm', '11:30pm']);
    expect(words(root(el).querySelector('.ts-note'))).to.equal('Times are Eastern Time (EST).');
    root(el).querySelector<HTMLElement>('[role="gridcell"]')!.click();
    await el.updateComplete;
    expect(el.selection).to.deep.equal({
      itemId: 'r',
      start: '2026-12-14T22:00:00-05:00',
      end: '2026-12-14T22:30:00-05:00',
      minutes: 30,
    });
  });

  it('summer times are EDT, and the selection carries -04:00', async () => {
    const el = await make([
      { start: '2027-06-14T09:00', status: 'free' },
      { start: '2027-06-14T09:30', status: 'free' },
    ]);
    expect(words(root(el).querySelector('.ts-note'))).to.equal('Times are Eastern Time (EDT).');
    expect(heads(el)).to.deep.equal(['9am', '9:30am']);
    el.selection = { itemId: 'r', start: '2027-06-14T13:00:00Z', end: '2027-06-14T10:00' };
    expect(el.selection).to.deep.equal({
      itemId: 'r',
      start: '2027-06-14T09:00:00-04:00',
      end: '2027-06-14T10:00:00-04:00',
      minutes: 60,
    });
  });

  it('the night clocks go back: 1am and 1:30am twice, each its own column, the hour counted once', async () => {
    const slots: TimeSlot[] = [4, 4.5, 5, 5.5, 6, 6.5].map((h) => ({
      start: new Date(Date.UTC(2026, 10, 1, Math.floor(h), (h % 1) * 60)).toISOString(),
      status: 'free',
    }));
    const el = await make(slots);
    expect(words(root(el).querySelector('[role="heading"]'))).to.equal('Sunday, November 1, 2026');
    // The repeated hour says which is which.
    expect(heads(el)).to.deep.equal([
      '12am EDT',
      '12:30am EDT',
      '1am EDT',
      '1:30am EDT',
      '1am EST',
      '1:30am EST',
    ]);
    expect(words(root(el).querySelector('.ts-note'))).to.equal(
      'Times are Eastern Time (EDT, then EST).',
    );
    // 12:30am EDT to 1:30am EST is two hours of elapsed time.
    el.selection = {
      itemId: 'r',
      start: '2026-11-01T00:30:00-04:00',
      end: '2026-11-01T01:30:00-05:00',
    };
    expect(el.selection!.minutes).to.equal(120);
  });
});
