import { expect, fixture, nextFrame, waitUntil } from '@open-wc/testing';
import { emulateMedia, sendKeys, setViewport } from '@web/test-runner-commands';
import '../src/components/uvalib-time-slots/uvalib-time-slots.js';
import {
  timeSlotsTiming,
  type TimeSlot,
  type TimeSlotItem,
  type TimeSlotsChangeDetail,
  type TimeSlotsReviewDetail,
  type TimeSlotsDayDetail,
  type UvalibTimeSlots,
} from '../src/components/uvalib-time-slots/UvalibTimeSlots.js';
import { expectNoAxeViolations } from './helpers/axe.js';
import { recordAnalytics } from './helpers/analytics.js';
import { contrast } from './helpers/scheme-colors.js';
import { inDarkMode } from './helpers/dark.js';
import { focusFromTop, TAB } from './helpers/keys.js';

const root = (el: Element): ParentNode => el.shadowRoot ?? el;
const grid = (el: Element) => root(el).querySelector<HTMLElement>('[role="grid"]')!;
const rows = (el: Element) => [...root(el).querySelectorAll<HTMLElement>('tbody [role="row"]')];
const cells = (el: Element, r: number) => [
  ...rows(el)[r]!.querySelectorAll<HTMLElement>('[role="gridcell"]'),
];
const cell = (el: Element, r: number, c: number) => cells(el, r)[c]!;
const words = (n: Element | null | undefined) => (n?.textContent ?? '').replace(/\s+/g, ' ').trim();
const status = (el: Element) => words(root(el).querySelector('.ts-summary'));
const live = (el: Element) => words(root(el).querySelector('[role="status"]'));
const heading = (el: Element) => root(el).querySelector<HTMLElement>('[role="heading"]')!;
const button = (el: Element, name: string) =>
  [...root(el).querySelectorAll<HTMLButtonElement>('button')].find((b) => words(b) === name);
const active = () => {
  let a = document.activeElement;
  while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement;
  return a;
};
const at = () => {
  const a = active() as HTMLElement | null;
  return a?.dataset.row === undefined ? null : [Number(a.dataset.row), Number(a.dataset.col)];
};
const visible = (n: Element) => n.getClientRects().length > 0;
/** A cell's text as assistive technology gets it: without display: none parts. */
const spoken = (n: Element): string => {
  const parts: string[] = [];
  const walk = (node: Node) => {
    for (const c of node.childNodes) {
      if (c.nodeType === Node.TEXT_NODE) parts.push(c.textContent ?? '');
      else if (c instanceof Element && getComputedStyle(c).display !== 'none') walk(c);
    }
  };
  walk(n);
  return parts.join('').replace(/\s+/g, ' ').trim();
};
/** The text a sighted visitor sees: leaves wider than the 1px visually hidden ones. */
const shown = (n: Element): string =>
  [...n.querySelectorAll('span')]
    .filter((s) => !s.querySelector('span') && s.getBoundingClientRect().width > 1)
    .map(words)
    .join(' ');
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 30-minute slots from 9am to 5pm, New York wall times; `special` maps 'HH:MM' to a status. */
function day(date: string, special: Record<string, Partial<TimeSlot>> = {}): TimeSlot[] {
  const out: TimeSlot[] = [];
  for (let m = 9 * 60; m < 17 * 60; m += 30) {
    const hhmm = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    out.push({ start: `${date}T${hhmm}`, status: 'free', ...special[hhmm] });
  }
  return out;
}
const taken = { status: 'taken' } as const;
const closed = { status: 'not-allowed', reason: 'outside opening hours' } as const;

/** Monday 14 and Tuesday 15 December 2026 (EST). Columns: 0 = 9am, 2 = 10am, … 15 = 4:30pm. */
const ITEMS: TimeSlotItem[] = [
  {
    id: 'room-314',
    name: 'Room 314',
    details: 'Seats 6',
    slots: [
      ...day('2026-12-14', {
        '09:00': taken,
        '09:30': taken,
        '11:30': taken,
        '16:00': closed,
        '16:30': closed,
      }),
      ...day('2026-12-15'),
    ],
  },
  {
    id: 'room-316',
    name: 'Room 316',
    slots: [...day('2026-12-14', { '13:00': taken, '13:30': taken }), ...day('2026-12-15')],
  },
];
const RULES = { slotMinutes: 30, minMinutes: 60, maxMinutes: 120 };

for (const mode of ['shadow', 'no-shadow-dom'] as const) {
  describe(`uvalib-time-slots (${mode})`, () => {
    const attr = mode === 'no-shadow-dom' ? 'no-shadow-dom' : '';
    let savedDelay = 0;
    before(() => {
      savedDelay = timeSlotsTiming.analytics;
    });
    afterEach(async () => {
      timeSlotsTiming.analytics = savedDelay;
      await setViewport({ width: 800, height: 600 });
    });

    async function make(attrs = 'view="grid"', items = ITEMS, width = '760px') {
      const wrap = await fixture<HTMLDivElement>(`<div style="inline-size: ${width}">
        <h2>Book a room</h2>
        <uvalib-time-slots ${attr} ${attrs}></uvalib-time-slots>
      </div>`);
      const el = wrap.querySelector<UvalibTimeSlots>('uvalib-time-slots')!;
      el.rules = RULES;
      el.items = items;
      await el.updateComplete;
      await nextFrame();
      await el.updateComplete;
      return el;
    }
    function changes(el: UvalibTimeSlots) {
      const seen: TimeSlotsChangeDetail[] = [];
      el.addEventListener('change', (e) =>
        seen.push((e as CustomEvent<TimeSlotsChangeDetail>).detail),
      );
      return seen;
    }
    async function key(el: UvalibTimeSlots, k: string) {
      await sendKeys({ press: k });
      await el.updateComplete;
    }
    async function focusCell(el: UvalibTimeSlots, r: number, c: number) {
      cell(el, r, c).focus();
      cell(el, r, c).click();
      await el.updateComplete;
      if (el.selection) {
        el.clearSelection();
        await el.updateComplete;
      }
    }

    it('groups free runs in readonly lists and never selects them', async () => {
      const el = await make('readonly compact review-action', ITEMS, '320px');
      const seen = changes(el);
      expect(grid(el).getAttribute('aria-readonly')).to.equal('true');
      for (const sel of ['.ts-note', '.ts-hint', '.ts-status-line'])
        expect(visible(root(el).querySelector(sel)!)).to.equal(false);
      expect(cells(el, 1).filter(visible).map(spoken)).to.deep.equal([
        '9am to 1pm: free',
        '1pm to 2pm: taken',
        '2pm to 5pm: free',
      ]);
      await focusCell(el, 1, 0);
      await key(el, 'ArrowRight');
      expect(at()).to.deep.equal([1, 8]);
      await key(el, 'End');
      expect(at()).to.deep.equal([1, 10]);
      await key(el, 'Enter');
      expect(seen).to.deep.equal([]);
      expect(el.selection).to.equal(null);
      expect(words(root(el).querySelector('.ts-legend'))).not.to.include('Selected');
      await expectNoAxeViolations(el.parentElement!);
    });

    it('marks free cells with a contrasting ring and only shows relevant states', async () => {
      const el = await make('readonly view="grid" date="2026-12-15"');
      expect([...root(el).querySelectorAll('.ts-legend li')].map(words)).to.deep.equal(['Free']);
      const free = cell(el, 0, 0);
      const check = () => {
        const ring = free.querySelector('circle')!;
        expect(
          contrast(getComputedStyle(ring).stroke, getComputedStyle(free).backgroundColor),
        ).to.be.at.least(3);
      };
      check();
      await inDarkMode(async () => {
        check();
      });
      await emulateMedia({ forcedColors: 'active' });
      try {
        check();
      } finally {
        await emulateMedia({ forcedColors: 'none' });
      }
      await focusCell(el, 0, 0);
      await key(el, 'ArrowRight');
      expect(at()).to.deep.equal([0, 1]);
      await key(el, 'Enter');
      expect(el.selection).to.equal(null);
    });

    it('compares days, preserves gaps and distinguishes unavailable, missing and unknown dates', async () => {
      const el = await make('view="summary"', [
        ...ITEMS,
        {
          id: 'extra',
          name: 'Extra',
          slots: [
            { start: '2026-12-14T10:00', status: 'unknown' },
            { start: '2026-12-16T10:00', status: 'not-allowed' },
          ],
        },
      ]);
      el.summaryDates = ['2026-12-17'];
      await el.updateComplete;
      const table = root(el).querySelector('table')!;
      expect(visible(table)).to.equal(true);
      expect(words(table.querySelector('caption'))).to.include('Eastern Time');
      expect(table.querySelectorAll('th[scope=col]')).to.have.length(3);
      expect(table.querySelectorAll('th[scope=row]')).to.have.length(3);
      expect(words(root(el).querySelector('.ts-overview p')))
        .to.include('December 16')
        .and.include('December 17');
      expect(words(table.rows[2]!.cells[1])).to.equal('9am–1pm, 2pm–5pm');
      expect(words(table.rows[3]!.cells[1])).to.equal('Unknown');
      expect(words(table.rows[3]!.cells[2])).to.equal('No data');
      await expectNoAxeViolations(el.parentElement!);
    });

    it('uses roving day tabs and dispatches a cancelable request at 320px', async () => {
      const el = await make('view="summary"', ITEMS, '320px');
      expect(visible(root(el).querySelector('table')!)).to.equal(false);
      const tabs = [...root(el).querySelectorAll<HTMLButtonElement>('[role=tab]')];
      tabs[0]!.focus();
      for (const [press, index] of [
        ['ArrowLeft', 1],
        ['ArrowRight', 0],
        ['End', 1],
        ['Home', 0],
        ['ArrowRight', 1],
      ] as const) {
        await key(el, press);
        expect(active() === tabs[index]).to.equal(true);
        expect(tabs[index]!.getAttribute('aria-selected')).to.equal('true');
        expect(tabs[1 - index]!.tabIndex).to.equal(-1);
      }
      const first = root(el).querySelector<HTMLButtonElement>('[role=tabpanel] button')!;
      expect(words(first)).to.equal('9am–5pm');
      for (const b of [...tabs, first]) {
        expect(b.offsetHeight).to.be.at.least(44);
        expect(b.offsetWidth).to.be.at.least(44);
      }
      expect(el.scrollWidth).to.be.at.most(320);
      const seen: unknown[] = [];
      el.parentElement!.addEventListener('uvalib-availability-select', (e) => {
        e.preventDefault();
        seen.push([(e as CustomEvent).detail, e.defaultPrevented, e.composed]);
      });
      first.click();
      expect(seen).to.deep.equal([[{ itemId: ITEMS[0]!.id, date: '2026-12-15' }, true, true]]);
      expect(el.selection).to.equal(null);
      await expectNoAxeViolations(el.parentElement!);
      await inDarkMode(async () => expectNoAxeViolations(el.parentElement!));
    });

    it('renders a data grid: day heading, time columns, item rows and each slot in words', async () => {
      const el = await make();
      expect(heading(el).textContent!.trim()).to.equal('Monday, December 14, 2026');
      expect(heading(el).getAttribute('aria-level')).to.equal('3');
      expect(words(root(el).querySelector('.ts-note'))).to.equal('Times are Eastern Time (EST).');
      expect(words(root(el).querySelector('.ts-hint'))).to.equal(
        'Choose a start time, then an end time: 1 hour to 2 hours.',
      );
      const g = grid(el);
      expect(g.localName).to.equal('table');
      const named = g
        .getAttribute('aria-labelledby')!
        .split(' ')
        .map((id) => words(root(el).querySelector(`#${id}`)));
      expect(named).to.deep.equal(['Availability', 'Monday, December 14, 2026']);
      expect(g.getAttribute('aria-multiselectable')).to.equal('true');
      expect(g.getAttribute('aria-colcount')).to.equal('17');
      const heads = [...g.querySelectorAll('thead [role="columnheader"]')];
      expect(heads.length).to.equal(17);
      expect(words(heads[0])).to.equal('Space');
      expect(words(heads[1]!.querySelector('[aria-hidden]'))).to.equal('9am');
      expect(words(heads[2]!.querySelector('[aria-hidden]'))).to.equal('9:30');
      expect(words(heads[2]!.querySelector('.visually-hidden'))).to.equal('9:30am');
      expect(rows(el).length).to.equal(2);
      expect(words(rows(el)[0]!.querySelector('[role="rowheader"]'))).to.equal('Room 314 Seats 6');
      expect(cells(el, 0).length).to.equal(16);
      expect(spoken(cell(el, 0, 0))).to.equal('9am to 9:30am, taken');
      expect(cell(el, 0, 0).getAttribute('aria-disabled')).to.equal('true');
      expect(cell(el, 0, 0).hasAttribute('aria-selected')).to.equal(false);
      expect(spoken(cell(el, 0, 2))).to.equal('10am to 10:30am, free');
      expect(cell(el, 0, 2).getAttribute('aria-selected')).to.equal('false');
      expect(spoken(cell(el, 0, 14))).to.equal(
        '4pm to 4:30pm, not available, outside opening hours',
      );
      // One tab stop.
      const stops = [...root(el).querySelectorAll('[role="gridcell"][tabindex="0"]')];
      expect(stops.length).to.equal(1);
      expect(stops[0] === cell(el, 0, 0)).to.equal(true);
      // Two days in the data: the day buttons.
      expect(button(el, 'Previous day')!.getAttribute('aria-disabled')).to.equal('true');
      expect(button(el, 'Next day')!.hasAttribute('aria-disabled')).to.equal(false);
      // One day: none.
      el.items = ITEMS.map((i) => ({ ...i, slots: i.slots.slice(0, 16) }));
      await el.updateComplete;
      expect(button(el, 'Next day')).to.equal(undefined);
    });

    it('does not review a range after the host revokes availability', async () => {
      const el = await make('review-action');
      cell(el, 0, 2).click();
      await el.updateComplete;
      const review = button(el, 'Review selection')!;
      let count = 0;
      el.addEventListener('uvalib-time-slots-review', () => count++);
      el.items = [];
      review.click();
      await el.updateComplete;
      expect(el.selection).to.equal(null);
      expect(button(el, 'Review selection')).to.equal(undefined);
      expect(count).to.equal(0);
    });

    for (const width of ['760px', '320px']) {
      it(`keeps unknown time distinct and blocks selection across it at ${width}`, async () => {
        const slots = day('2026-12-14', {
          '09:30': { status: 'unknown', reason: 'No report' },
          '10:30': { end: 'broken' },
        }).slice(0, 4);
        const el = await make('', [{ id: 'a', name: 'Room A', slots }], width);
        el.rules = { slotMinutes: 30 };
        await el.updateComplete;
        const gap = cell(el, 0, 1);
        expect(words(root(el).querySelector('.ts-legend'))).to.include('Availability unknown');
        expect(spoken(gap)).to.include('availability unknown, No report');
        if (width === '320px') expect(shown(gap)).to.include('availability unknown');
        expect(gap.getAttribute('aria-disabled')).to.equal('true');
        expect(cell(el, 0, 3).getAttribute('aria-disabled')).to.equal('true');
        cell(el, 0, 0).focus();
        await key(el, 'Enter');
        await key(el, 'Shift+ArrowRight');
        expect(el.selection?.minutes).to.equal(30);
        gap.click();
        await el.updateComplete;
        expect(el.selection?.minutes).to.equal(30);
        cell(el, 0, 2).click();
        await el.updateComplete;
        expect(el.selection?.minutes).to.equal(30);
        expect(button(el, 'Review selection')).to.equal(undefined);
      });

      it(`reviews only on request and returns from Cancel at ${width}`, async () => {
        const slots: TimeSlot[] = ['14', '15'].flatMap((d) =>
          ['00', '15', '30', '45'].map((m) => ({
            start: `2026-12-${d}T10:${m}`,
            status: 'free' as const,
          })),
        );
        const el = await make('review-action', [{ id: 'a', name: 'Room A', slots }], width);
        el.rules = { slotMinutes: 15 };
        await el.updateComplete;
        const seen = changes(el);
        const reviews: TimeSlotsReviewDetail[] = [];
        const dialog = document.createElement('dialog');
        const cancel = document.createElement('button');
        cancel.textContent = 'Cancel';
        cancel.onclick = () => dialog.close();
        dialog.append(cancel);
        el.parentElement!.append(dialog);
        el.addEventListener('uvalib-time-slots-review', (e) => {
          reviews.push((e as CustomEvent<TimeSlotsReviewDetail>).detail);
          dialog.showModal();
        });
        const review = () => button(el, 'Review selection');
        expect(review()).to.equal(undefined);
        cell(el, 0, 0).focus();
        await key(el, 'Enter');
        for (let i = 0; i < 3; i++) await key(el, 'Shift+ArrowRight');
        expect(seen.map((d) => d.selection?.minutes)).to.deep.equal([15, 30, 45, 60]);
        expect(reviews).to.have.length(0);
        const selected = el.selection;
        review()!.focus();
        await key(el, 'Enter');
        await waitUntil(() => dialog.open);
        expect(reviews).to.deep.equal([{ selection: selected }]);
        cancel.click();
        expect(active()).to.equal(review());
        expect(el.selection).to.deep.equal(selected);
        button(el, 'Next day')!.click();
        await el.updateComplete;
        expect(review()).to.equal(undefined);
        button(el, 'Previous day')!.click();
        await el.updateComplete;
        button(el, 'Clear selection')!.click();
        await el.updateComplete;
        expect(review()).to.equal(undefined);
        expect(reviews).to.have.length(1);
      });
    }

    it('lets an async host decline a day and retry without moving focus, date or selection', async () => {
      const el = await make('request-days', [{ ...ITEMS[0]!, slots: day('2097-01-12') }]);
      el.date = '2097-01-12';
      await el.updateComplete;
      const slot = cell(el, 0, 0);
      slot.focus();
      slot.click();
      await el.updateComplete;
      const selection = el.selection;
      const attempts: TimeSlotsDayDetail[] = [];
      const committed: string[] = [];
      el.addEventListener('uvalib-time-slots-day', () => committed.push(el.date));
      el.addEventListener('uvalib-time-slots-before-day', (e) => {
        expect(el.date).to.equal('2097-01-12');
        attempts.push((e as CustomEvent<TimeSlotsDayDetail>).detail);
        e.preventDefault();
      });
      await key(el, 'PageDown');
      expect(active()).to.equal(slot);
      const next = button(el, 'Next day')!;
      next.focus();
      next.click();
      await el.updateComplete;
      expect(active()).to.equal(next);
      expect(el.selection).to.deep.equal(selection);
      expect(el.date).to.equal('2097-01-12');
      const request = { date: '2097-01-13', direction: 'next', available: false };
      expect(attempts).to.deep.equal([request, request]);
      expect(committed).to.deep.equal([]);
      el.items = [{ ...ITEMS[0]!, slots: day(request.date) }];
      el.date = request.date;
      await el.updateComplete;
      expect(heading(el).textContent).to.include('January 13');
    });

    it('a layout change keeps focus on a control and remaps only a focused time (#147)', async () => {
      const el = await make('review-action', ITEMS, '320px');
      const wrap = el.parentElement as HTMLElement;
      // A name, not the element: chai stalls formatting a mismatched element.
      const focusName = () => {
        const a = active() as HTMLElement | null;
        return a?.matches('.ts-slot') ? `cell ${a.dataset.row},${a.dataset.col}` : words(a);
      };
      const listed = () => !visible(cell(el, 0, 1));
      await waitUntil(listed, 'not list at 320px');
      cell(el, 0, 2).focus();
      await key(el, 'Enter');
      const selected = el.selection;
      expect(selected?.minutes).to.equal(60);
      const review = button(el, 'Review selection')!;
      const resized = async (width: string, list: boolean) => {
        wrap.style.inlineSize = width;
        await waitUntil(() => listed() === list, `layout at ${width}`);
        await el.updateComplete;
        await nextFrame();
      };
      // Review selection keeps focus through both resize directions.
      review.focus();
      await resized('760px', false);
      expect(focusName(), 'grid').to.equal(words(review));
      await resized('320px', true);
      expect(focusName(), 'list').to.equal(words(review));
      // Hidden and shown again (the detected view flips while hidden), then focus returns.
      wrap.hidden = true;
      await wait(150);
      wrap.hidden = false;
      review.focus();
      await waitUntil(listed, 'list again');
      await el.updateComplete;
      await nextFrame();
      await nextFrame();
      expect(focusName(), 'after hide and show').to.equal(words(review));
      expect(el.selection).to.deep.equal(selected);
      // The day controls keep focus too.
      const next = button(el, 'Next day')!;
      next.focus();
      await resized('760px', false);
      expect(focusName(), 'day control').to.equal(words(next));
      // A focused time the list hides still moves to the time that stands for it.
      cell(el, 0, 1).focus();
      await resized('320px', true);
      expect(at()).to.deep.equal([0, 0]);
      // Hiding the whole component drops focus; showing it again does not take focus back.
      wrap.hidden = true;
      await wait(150);
      wrap.hidden = false;
      await waitUntil(listed, 'list after showing');
      await el.updateComplete;
      await nextFrame();
      await nextFrame();
      expect(focusName(), 'shown again').to.not.match(/^cell /);
    });

    it('44px targets, and state is never colour alone (a mark per state)', async () => {
      const el = await make();
      el.selection = { itemId: 'room-314', start: '2026-12-14T10:00', end: '2026-12-14T11:00' };
      await el.updateComplete;
      for (const c of [0, 2, 3, 14]) {
        const box = cell(el, 0, c).getBoundingClientRect();
        expect(box.height, `cell ${c}`).to.be.at.least(44);
        expect(box.width, `cell ${c}`).to.be.at.least(44);
      }
      const mark = (c: number) => cell(el, 0, c).querySelector('svg path')?.getAttribute('d') ?? '';
      expect(mark(2)).to.not.equal('');
      expect(mark(0)).to.not.equal('');
      expect(mark(14)).to.not.equal('');
      expect(new Set([mark(0), mark(2), mark(14)]).size).to.equal(3);
      expect(spoken(cell(el, 0, 2))).to.equal('10am to 10:30am, selected');
      expect(cell(el, 0, 2).getAttribute('aria-selected')).to.equal('true');
      expect([...root(el).querySelectorAll('.ts-legend li')].map(words)).to.deep.equal([
        'Free',
        'Selected',
        'Taken',
        'Not available',
      ]);
    });

    it('keyboard: one tab stop, arrows, Home/End, Ctrl+Home/End, Up/Down', async () => {
      const el = await make();
      focusFromTop();
      await sendKeys({ press: TAB });
      expect(words(active())).to.equal('Previous day');
      await sendKeys({ press: TAB });
      expect(words(active())).to.equal('Next day');
      await sendKeys({ press: TAB });
      expect(at()).to.deep.equal([0, 0]);
      await key(el, 'ArrowRight');
      expect(at()).to.deep.equal([0, 1]);
      await key(el, 'ArrowDown');
      expect(at()).to.deep.equal([1, 1]);
      await key(el, 'ArrowDown'); // no wrap
      expect(at()).to.deep.equal([1, 1]);
      await key(el, 'End');
      expect(at()).to.deep.equal([1, 15]);
      await key(el, 'ArrowRight');
      expect(at()).to.deep.equal([1, 15]);
      await key(el, 'Home');
      expect(at()).to.deep.equal([1, 0]);
      await key(el, 'ArrowLeft');
      expect(at()).to.deep.equal([1, 0]);
      await key(el, 'Control+End');
      expect(at()).to.deep.equal([1, 15]);
      await key(el, 'Control+Home');
      expect(at()).to.deep.equal([0, 0]);
      // The roving tabindex follows focus: Tab leaves the grid, Shift+Tab comes back to it.
      await key(el, 'ArrowUp');
      expect(at()).to.deep.equal([0, 0]);
      expect(root(el).querySelectorAll('[role="gridcell"][tabindex="0"]').length).to.equal(1);
    });

    it('chooses a start (the minimum length), then an end; another slot starts again', async () => {
      const el = await make();
      const seen = changes(el);
      await focusCell(el, 0, 2);
      seen.length = 0;
      await key(el, 'Enter');
      expect(el.selection).to.deep.equal({
        itemId: 'room-314',
        start: '2026-12-14T10:00:00-05:00',
        end: '2026-12-14T11:00:00-05:00',
        minutes: 60,
      });
      expect(seen).to.deep.equal([{ selection: el.selection }]);
      expect(status(el)).to.equal(
        'Selected: Room 314, Monday, December 14, 10am to 11am (1 hour). To end later, choose a later time on this row (or press Shift and Right arrow).',
      );
      expect(cells(el, 0).map((c) => c.getAttribute('aria-selected'))).to.deep.equal([
        null,
        null,
        'true',
        'true',
        'false',
        null,
        'false',
        'false',
        'false',
        'false',
        'false',
        'false',
        'false',
        'false',
        null,
        null,
      ]);
      // The end: 11am (to 11:30am).
      await key(el, 'ArrowRight');
      await key(el, 'ArrowRight');
      await key(el, ' ');
      expect(el.selection!.end).to.equal('2026-12-14T11:30:00-05:00');
      expect(el.selection!.minutes).to.equal(90);
      expect(status(el)).to.equal(
        'Selected: Room 314, Monday, December 14, 10am to 11:30am (1 hour 30 minutes).',
      );
      // Done: the next activation starts again, here at 12pm.
      await key(el, 'ArrowRight');
      await key(el, 'ArrowRight');
      await key(el, 'Enter');
      expect(el.selection!.start).to.equal('2026-12-14T12:00:00-05:00');
      expect(el.selection!.end).to.equal('2026-12-14T13:00:00-05:00');
      // Shift+Right moves the end within the maximum (2 hours).
      await key(el, 'Shift+ArrowRight');
      await key(el, 'Shift+ArrowRight');
      expect(el.selection!.end).to.equal('2026-12-14T14:00:00-05:00');
      expect(at()).to.deep.equal([0, 9]);
      await key(el, 'Shift+ArrowRight');
      expect(el.selection!.end).to.equal('2026-12-14T14:00:00-05:00');
      expect(status(el)).to.match(/^At most 2 hours can be booked\. Selected:/);
      await key(el, 'Shift+ArrowLeft');
      await key(el, 'Shift+ArrowLeft');
      expect(el.selection!.end).to.equal('2026-12-14T13:00:00-05:00');
      await key(el, 'Shift+ArrowLeft');
      expect(el.selection!.end).to.equal('2026-12-14T13:00:00-05:00');
      expect(status(el)).to.match(/^At least 1 hour is needed\./);
      // Escape clears and says so.
      seen.length = 0;
      await key(el, 'Escape');
      expect(el.selection).to.equal(null);
      expect(seen).to.deep.equal([{ selection: null }]);
      expect(status(el)).to.equal('Selection cleared. No time selected.');
    });

    it('a second activation past a taken slot or the maximum starts again there', async () => {
      const el = await make();
      cell(el, 1, 2).click(); // Room 316, 10am
      await el.updateComplete;
      expect(el.selection!.start).to.equal('2026-12-14T10:00:00-05:00');
      cell(el, 1, 8).click(); // 1pm is taken: says so, keeps the selection
      await el.updateComplete;
      expect(status(el)).to.match(/^Room 316, 1pm to 1:30pm: taken\. Selected: Room 316/);
      cell(el, 1, 6).click(); // 12pm: 10am to 12:30pm is over 2 hours, so a new start
      await el.updateComplete;
      expect(el.selection!.start).to.equal('2026-12-14T12:00:00-05:00');
      expect(el.selection!.end).to.equal('2026-12-14T13:00:00-05:00');
      cell(el, 1, 2).click(); // 10am, a new start (before the start)
      await el.updateComplete;
      cell(el, 1, 4).click(); // the end: 10am to 11:30am
      await el.updateComplete;
      expect(el.selection!.end).to.equal('2026-12-14T11:30:00-05:00');
      // Shift+click moves the end even after it was set.
      cell(el, 1, 5).dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }));
      await el.updateComplete;
      expect(el.selection!.start).to.equal('2026-12-14T10:00:00-05:00');
      expect(el.selection!.end).to.equal('2026-12-14T12:00:00-05:00');
      // Shift+click past the maximum says so and keeps the selection.
      cell(el, 1, 6).dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }));
      await el.updateComplete;
      expect(el.selection!.end).to.equal('2026-12-14T12:00:00-05:00');
      expect(status(el)).to.match(/^At most 2 hours can be booked\./);
    });

    it('says why a slot cannot be chosen: taken, not available, too little free time', async () => {
      const el = await make();
      cell(el, 0, 14).click();
      await el.updateComplete;
      expect(status(el)).to.equal(
        'Room 314, 4pm to 4:30pm: not available, outside opening hours. No time selected.',
      );
      cell(el, 0, 4).click(); // 11am: only 30 minutes before the 11:30 booking
      await el.updateComplete;
      expect(el.selection).to.equal(null);
      expect(status(el)).to.equal(
        'Not enough free time from 11am on Room 314: at least 1 hour is needed. No time selected.',
      );
      // The Clear button clears with the mouse.
      cell(el, 0, 2).click();
      await el.updateComplete;
      button(el, 'Clear selection')!.click();
      await el.updateComplete;
      expect(el.selection).to.equal(null);
      expect(button(el, 'Clear selection')).to.equal(undefined);
    });

    it('the live region speaks only for the visitor: quiet on render, on data and on selection set by the app', async () => {
      const el = await make();
      expect(live(el)).to.equal('');
      el.selection = { itemId: 'room-314', start: '2026-12-14T10:00', end: '2026-12-14T11:00' };
      el.items = structuredClone(ITEMS);
      await el.updateComplete;
      expect(live(el)).to.equal('');
      expect(status(el)).to.match(/^Selected: Room 314/);
      cell(el, 1, 0).click();
      await el.updateComplete;
      expect(live(el)).to.equal(
        'Selected: Room 316, Monday, December 14, 9am to 10am (1 hour). To end later, choose a later time on this row (or press Shift and Right arrow).',
      );
      cell(el, 0, 0).click();
      await el.updateComplete;
      const first = root(el).querySelector('[role="status"]')!.textContent;
      expect(live(el)).to.match(/^Room 314, 9am to 9:30am: taken\. Selected: Room 316/);
      // The same refusal again still changes the region's text, so it is read again.
      cell(el, 0, 0).click();
      await el.updateComplete;
      expect(root(el).querySelector('[role="status"]')!.textContent).to.not.equal(first);
      const second = root(el).querySelector('[role="status"]')!.textContent;
      cell(el, 0, 0).click(); // and a third time
      await el.updateComplete;
      expect(root(el).querySelector('[role="status"]')!.textContent).to.not.equal(second);
      // The live region is not visible; the summary is.
      expect(
        root(el).querySelector('[role="status"]')!.getBoundingClientRect().width,
      ).to.be.at.most(1);
      expect(visible(root(el).querySelector('.ts-summary')!)).to.equal(true);
    });

    it('selection set by the app: no change event; data that takes it away drops it', async () => {
      const el = await make();
      const seen = changes(el);
      el.selection = {
        itemId: 'room-316',
        start: '2026-12-14T15:30:00Z',
        end: '2026-12-14T09:30:00-05:00',
      };
      expect(el.selection).to.equal(null); // end before start
      el.selection = {
        itemId: 'room-316',
        start: '2026-12-14T15:00:00Z',
        end: '2026-12-14T11:00:00-05:00',
      };
      await el.updateComplete;
      expect(el.selection!.start).to.equal('2026-12-14T10:00:00-05:00');
      expect(cell(el, 1, 2).getAttribute('aria-selected')).to.equal('true');
      const next = structuredClone(ITEMS);
      next[1]!.slots[2]!.status = 'taken';
      el.items = next;
      await el.updateComplete;
      expect(el.selection).to.equal(null);
      expect(seen).to.deep.equal([]);
    });

    it('days: Previous/Next day and Page Up/Down, with an event; focus stays in the grid', async () => {
      const el = await make('view="grid"', [...ITEMS]);
      // Two days in the data: the buttons appear.
      const two = await make(
        'view="grid"',
        ITEMS.map((i) => ({ ...i })),
      );
      void el;
      const days: TimeSlotsDayDetail[] = [];
      two.addEventListener('uvalib-time-slots-day', (e) =>
        days.push((e as CustomEvent<TimeSlotsDayDetail>).detail),
      );
      expect(button(two, 'Previous day')!.getAttribute('aria-disabled')).to.equal('true');
      button(two, 'Next day')!.click();
      await two.updateComplete;
      expect(two.date).to.equal('2026-12-15');
      expect(heading(two).textContent!.trim()).to.equal('Tuesday, December 15, 2026');
      expect(days).to.deep.equal([{ date: '2026-12-15', direction: 'next', available: true }]);
      expect(button(two, 'Next day')!.getAttribute('aria-disabled')).to.equal('true');
      button(two, 'Next day')!.click();
      await two.updateComplete;
      expect(days.length).to.equal(1);
      cell(two, 1, 4).focus();
      await sendKeys({ press: 'PageUp' });
      await two.updateComplete;
      expect(two.date).to.equal('2026-12-14');
      expect(at()).to.deep.equal([1, 4]);
      expect(status(two)).to.match(/^Showing Monday, December 14, 2026\./);
      expect(days.at(-1)).to.deep.equal({
        date: '2026-12-14',
        direction: 'previous',
        available: true,
      });
      // No earlier day: says so, nothing fires.
      await sendKeys({ press: 'PageUp' });
      await two.updateComplete;
      expect(two.date).to.equal('2026-12-14');
      expect(days.length).to.equal(2);
      expect(status(two)).to.match(/^No earlier day\./);
    });

    it('request-days: a day not in the data asks the app, which sets loading, then items', async () => {
      const el = await make('view="grid" request-days', [
        { ...ITEMS[0]!, slots: ITEMS[0]!.slots.slice(0, 16) },
      ]);
      const days: TimeSlotsDayDetail[] = [];
      el.addEventListener('uvalib-time-slots-day', (e) => {
        days.push((e as CustomEvent<TimeSlotsDayDetail>).detail);
        el.loading = true;
      });
      cell(el, 0, 3).focus();
      await sendKeys({ press: 'PageDown' });
      await el.updateComplete;
      await el.updateComplete;
      expect(days).to.deep.equal([{ date: '2026-12-15', direction: 'next', available: false }]);
      expect(words(root(el).querySelector('.ts-empty'))).to.equal('Loading times…');
      // Focus is not lost: it goes to the day heading.
      expect(active() === heading(el)).to.equal(true);
      el.items = ITEMS;
      el.loading = false;
      await el.updateComplete;
      expect(cells(el, 0).length).to.equal(16);
      expect(spoken(cell(el, 0, 0))).to.equal('9am to 9:30am, free');
      // Previous day goes back to the 14th, which is in the data.
      button(el, 'Previous day')!.click();
      await el.updateComplete;
      expect(el.date).to.equal('2026-12-14');
      expect(days.at(-1)!.available).to.equal(true);
    });

    it('list view: free times as buttons, unavailable runs in words; the keyboard skips hidden slots', async () => {
      const el = await make('view="list"');
      await waitUntil(() => !visible(cell(el, 0, 1)), 'not list view');
      expect(visible(root(el).querySelector('thead')!)).to.equal(false);
      expect(words(rows(el)[0]!.querySelector('[role="rowheader"]'))).to.equal('Room 314 Seats 6');
      // 9am to 10am taken: one line, the first cell.
      expect(visible(cell(el, 0, 0))).to.equal(true);
      expect(shown(cell(el, 0, 0))).to.equal('9am to 10am: taken');
      expect(shown(cell(el, 0, 2))).to.equal('10am');
      expect(spoken(cell(el, 0, 2))).to.equal('10am to 10:30am, free');
      expect(shown(cell(el, 0, 14))).to.equal('4pm to 5pm: not available, outside opening hours');
      expect(visible(cell(el, 0, 15))).to.equal(false);
      for (const c of [0, 2, 14]) {
        const box = cell(el, 0, c).getBoundingClientRect();
        expect(box.height).to.be.at.least(44);
        expect(box.width).to.be.at.least(44);
      }
      // Keyboard: Right from the taken run goes to 10am; Right from 11am skips 11:30 (taken).
      cell(el, 0, 0).focus();
      await key(el, 'ArrowRight');
      expect(at()).to.deep.equal([0, 2]);
      await key(el, 'ArrowRight');
      await key(el, 'ArrowRight');
      await key(el, 'ArrowRight');
      expect(at()).to.deep.equal([0, 5]);
      await key(el, 'ArrowDown');
      expect(at()).to.deep.equal([1, 5]);
      await key(el, 'End');
      expect(at()).to.deep.equal([1, 15]);
      await key(el, 'ArrowUp'); // 4:30pm on Room 314 is in the closed run: its first cell
      expect(at()).to.deep.equal([0, 14]);
      await key(el, 'Enter');
      expect(status(el)).to.match(/^Room 314, 4pm to 5pm: not available, outside opening hours\./);
      await key(el, 'Home');
      expect(at()).to.deep.equal([0, 0]);
      cell(el, 0, 2).click();
      await el.updateComplete;
      expect(shown(cell(el, 0, 2))).to.equal('10am');
      expect(cell(el, 0, 2).getAttribute('aria-selected')).to.equal('true');
      expect(spoken(cell(el, 0, 2))).to.equal('10am to 10:30am, selected');
    });

    it('view auto: a list under 36rem of its own width, the grid above (container query)', async () => {
      const el = await make('', ITEMS, '320px');
      await waitUntil(() => !visible(cell(el, 0, 1)), 'not list at 320px');
      (el.parentElement as HTMLElement).style.inlineSize = '700px';
      await waitUntil(() => visible(cell(el, 0, 1)), 'not grid at 700px');
      el.view = 'list';
      await el.updateComplete;
      await waitUntil(() => !visible(cell(el, 0, 1)), 'view="list" ignored');
      (el.parentElement as HTMLElement).style.inlineSize = '320px';
      el.view = 'grid';
      await el.updateComplete;
      await waitUntil(() => visible(cell(el, 0, 1)), 'view="grid" ignored');
    });

    it('reflows at 320px: no page scroll, the list fits', async () => {
      await setViewport({ width: 320, height: 640 });
      const el = await make('', ITEMS, 'auto');
      await waitUntil(() => !visible(cell(el, 0, 1)), 'not list at 320px');
      expect(document.documentElement.scrollWidth).to.be.at.most(320);
      for (const c of cells(el, 1).filter(visible)) {
        const box = c.getBoundingClientRect();
        expect(box.right).to.be.at.most(320);
      }
      // The grid view at 320px scrolls inside its own box, not the page.
      el.view = 'grid';
      await el.updateComplete;
      await nextFrame();
      expect(document.documentElement.scrollWidth).to.be.at.most(320);
      cell(el, 0, 15).focus();
      // WebKit on Linux scrolls the focused slot into view a frame or two later.
      await waitUntil(
        () => cell(el, 0, 15).getBoundingClientRect().right <= 321,
        'focus never scrolled the last slot into view',
      );
      const box = cell(el, 0, 15).getBoundingClientRect();
      expect(box.right).to.be.at.most(321);
      // Not hidden under the sticky item column.
      const item = rows(el)[0]!.querySelector('[role="rowheader"]')!.getBoundingClientRect();
      expect(box.left).to.be.at.least(item.right - 1);
    });

    it('reports select (debounced, the view and minutes only), clear and day-change; nothing on render', async () => {
      timeSlotsTiming.analytics = 30;
      const rec = recordAnalytics();
      try {
        const el = await make();
        el.selection = { itemId: 'room-314', start: '2026-12-14T10:00', end: '2026-12-14T11:00' };
        await el.updateComplete;
        await wait(60);
        expect(rec.events).to.deep.equal([]);
        cell(el, 1, 2).click();
        await el.updateComplete;
        cell(el, 1, 4).click();
        await el.updateComplete;
        await wait(80);
        expect(rec.of('uvalib-analytics-event')).to.deep.equal([
          { event: ['uvalib-time-slots', 'select', 'grid', 90] },
        ]);
        cell(el, 1, 4).focus();
        await key(el, 'Escape');
        expect(rec.of('uvalib-analytics-event').at(-1)).to.deep.equal({
          event: ['uvalib-time-slots', 'clear'],
        });
        expect(JSON.stringify(rec.events)).to.not.match(/Room|room-31|opening|2026/);
        el.setAttribute('no-analytics', '');
        cell(el, 1, 2).click();
        await wait(80);
        expect(rec.events.length).to.equal(2);
      } finally {
        rec.restore();
      }
      const rec2 = recordAnalytics();
      try {
        const two = await make('view="grid" request-days');
        button(two, 'Next day')!.click();
        await two.updateComplete;
        expect(rec2.of('uvalib-analytics-event')).to.deep.equal([
          { event: ['uvalib-time-slots', 'day-change', 'next'] },
        ]);
      } finally {
        rec2.restore();
      }
    });

    it('no items: says so; loading: busy', async () => {
      const el = await make('view="grid"', []);
      expect(words(root(el).querySelector('.ts-empty'))).to.equal('No times to show.');
      expect(grid(el)).to.equal(null);
      el.loading = true;
      await el.updateComplete;
      expect(words(root(el).querySelector('.ts-empty'))).to.equal('Loading times…');
      el.items = ITEMS;
      await el.updateComplete;
      expect(grid(el).getAttribute('aria-busy')).to.equal('true');
    });

    for (const view of ['grid', 'list'] as const) {
      it(`passes axe in the ${view} view, light and dark, with a selection`, async () => {
        const el = await make(
          `view="${view}"`,
          ITEMS.map((i) => ({ ...i })),
        );
        cell(el, 0, 2).click();
        cell(el, 0, 14).click();
        await el.updateComplete;
        await expectNoAxeViolations(el.parentElement!);
        await inDarkMode(async () => {
          await el.updateComplete;
          await expectNoAxeViolations(el.parentElement!);
        });
      });
    }

    it('forced colors: selected slots are Highlight; cells keep their borders', async () => {
      await emulateMedia({ forcedColors: 'active' });
      try {
        const el = await make();
        cell(el, 0, 2).click();
        await el.updateComplete;
        const on = getComputedStyle(cell(el, 0, 2));
        const off = getComputedStyle(cell(el, 0, 4));
        expect(on.backgroundColor).to.not.equal(off.backgroundColor);
        expect(off.borderTopStyle).to.equal('solid');
      } finally {
        await emulateMedia({ forcedColors: 'none' });
      }
    });

    it('no-style keeps the structure: 44px cells, the list view, hidden text', async () => {
      const el = await make('view="list" no-style');
      await waitUntil(() => !visible(cell(el, 0, 1)), 'no list view');
      expect(cell(el, 0, 2).getBoundingClientRect().height).to.be.at.least(44);
      el.view = 'grid';
      await el.updateComplete;
      await waitUntil(() => visible(cell(el, 0, 1)), 'no grid view');
      const hiddenText = cell(el, 0, 2).querySelector('.ts-time')!.getBoundingClientRect();
      expect(hiddenText.width).to.be.at.most(1);
    });
  });
}
