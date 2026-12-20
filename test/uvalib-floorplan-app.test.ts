// <uvalib-floorplan> in an MCP App (issues #90, #91, #92): availability for a chosen time with
// free times, a booking action the App handles, and the App-sized answer view.
import { expect, fixture } from '@open-wc/testing';
import { emulateMedia, sendKeys, setViewport } from '@web/test-runner-commands';
import '../src/components/uvalib-floorplan/uvalib-floorplan.js';
import type { UvalibFloorplan } from '../src/components/uvalib-floorplan/UvalibFloorplan.js';
import type { LibmapsLibrary } from '../src/components/uvalib-floorplan/types.js';
import clemons from '../src/floorplans/clemons.js';
import shannon from '../src/floorplans/shannon.js';
import shannonDirectory from '../src/floorplans/shannon/directory.js';
import { expectNoAxeViolations } from './helpers/axe.js';
import { inDarkMode } from './helpers/dark.js';
import { recordAnalytics } from './helpers/analytics.js';

const MODES = ['shadow', 'light'] as const;
const attr = (mode: (typeof MODES)[number]) => (mode === 'light' ? 'no-shadow-dom' : '');
const root = (el: Element): ParentNode => el.shadowRoot ?? el;
const text = (n: ParentNode | Element | null | undefined) =>
  (n?.textContent ?? '').replace(/\s+/g, ' ').trim();
const frame = () => new Promise((r) => requestAnimationFrame(r));

async function make(markup: string, set: Partial<UvalibFloorplan> = {}) {
  const el = await fixture<UvalibFloorplan>(markup);
  Object.assign(el, set);
  await el.updateComplete;
  await frame();
  await el.updateComplete;
  return el;
}

const spaces = (lib: LibmapsLibrary) =>
  lib.floors.flatMap((f) => f.locations.filter((l) => l.libcal?.type === 'space'));
// Five rooms on Clemons' second floor (the Georges Student Center).
const gsc = () => spaces(clemons).filter((l) => l.id.startsWith('space-15'));

/**
 * The answer view's fit rule (issue #90): the map is as tall as the budget leaves, between 6rem
 * and its preferred height, so the view is within the budget unless the text alone (with the
 * smallest map) is taller; then the view grows rather than scroll. Checked as a rule, not as fixed
 * pixels, because fallback fonts differ by platform (Linux CI's wrap about 75px more).
 */
function expectFits(el: HTMLElement, budget: number, preferred = 176, min = 96): void {
  const stage = (el.shadowRoot ?? el).querySelector<HTMLElement>('.fp-stage')!;
  const height = el.getBoundingClientRect().height;
  const map = stage.getBoundingClientRect().height;
  const rest = height - map;
  const want = Math.min(preferred, Math.max(Math.min(min, preferred), budget - rest));
  expect(map, `map height (rest ${rest.toFixed(1)}px, budget ${budget}px)`).to.be.closeTo(
    want,
    1.5,
  );
  expect(height, 'height').to.be.at.most(Math.max(budget, rest + min) + 1);
}

describe('uvalib-floorplan: availability for a chosen time (#92)', function () {
  this.timeout(20000);
  afterEach(async () => {
    await setViewport({ width: 900, height: 700 });
    await emulateMedia({ forcedColors: 'none' });
  });

  for (const mode of MODES) {
    describe(mode, () => {
      it('takes { status, label, freeTimes }: badges, names, key, filter and free times', async () => {
        const [a, b, c] = gsc();
        const el = await make(
          `<uvalib-floorplan ${attr(mode)} availability-label="Free 2–3 pm Sunday"></uvalib-floorplan>`,
          {
            data: clemons,
            floor: 'georges-student-center',
            availability: {
              [a!.libcal!.id]: {
                status: 'available',
                label: 'Free until 5pm',
                freeTimes: [
                  // Out of order, a wall time without an offset, and one that is no window.
                  { start: '2025-12-21T16:00', end: '2025-12-21T17:00' },
                  { start: '2025-12-21T14:00:00-05:00', end: '2025-12-21T15:30:00-05:00' },
                  { start: '2025-12-21T18:00', end: '2025-12-21T17:00' },
                  { start: 'soon', end: 'later' },
                ],
              },
              [b!.libcal!.id]: { status: 'busy', freeTimes: [] },
              // The old form keeps working beside the new one.
              [c!.libcal!.id]: 'closed',
            },
          },
        );
        const pin = (id: string) =>
          root(el).querySelector<HTMLButtonElement>(`.fp-pin[data-loc="${id}"]`)!;
        expect(pin(a!.id).getAttribute('aria-label')).to.include('Available, Free until 5pm');
        expect(pin(b!.id).getAttribute('aria-label')).to.include('Booked');
        expect(pin(c!.id).getAttribute('aria-label')).to.include('Closed');
        // The key and the filter say which time it is.
        expect(text(root(el).querySelector('.fp-legend-caption'))).to.equal('Free 2–3 pm Sunday:');
        expect(root(el).querySelector('.fp-legend')!.getAttribute('aria-label')).to.equal(
          'Availability key, Free 2–3 pm Sunday',
        );
        const chip = [...root(el).querySelectorAll<HTMLButtonElement>('.fp-chip')].find((x) =>
          text(x).includes('only'),
        )!;
        expect(text(chip)).to.equal('Free 2–3 pm Sunday only');

        // Details: the space's label (the state in words for screen readers), its free times in
        // New York time, in order, the bad ones left out.
        el.locate(a!.id);
        await el.updateComplete;
        const card = root(el).querySelector('.fp-card')!;
        const badge = card.querySelector('.fp-avail')!;
        expect(text(badge)).to.equal('Available: Free until 5pm');
        expect(text(badge.querySelector('.visually-hidden'))).to.equal('Available:');
        expect(text(card.querySelector('.fp-free-times strong'))).to.equal(
          'Free times Sunday, December 21',
        );
        expect([...card.querySelectorAll('.fp-free-list li')].map((li) => text(li))).to.deep.equal([
          '2pm–3:30pm',
          '4pm–5pm',
        ]);
        el.locate(b!.id);
        await el.updateComplete;
        expect(text(root(el).querySelector('.fp-card .fp-free-times'))).to.equal('No free times.');
        await expectNoAxeViolations(el);
        await inDarkMode(() => expectNoAxeViolations(el));

        // The filter goes by the state.
        chip.click();
        await el.updateComplete;
        el.locate(a!.id);
        await el.updateComplete;
        const pinsOn = [...root(el).querySelectorAll<HTMLButtonElement>('.fp-pin:not(:disabled)')];
        expect(pinsOn.map((p) => p.dataset.loc)).to.include(a!.id);
        expect(pinsOn.map((p) => p.dataset.loc)).to.not.include(b!.id);
      });

      it('free times today say today; the select event keeps availability a state', async () => {
        const [a] = gsc();
        const now = new Date();
        const start = new Date(now.getTime() + 3600000).toISOString();
        const end = new Date(now.getTime() + 7200000).toISOString();
        const el = await make(`<uvalib-floorplan ${attr(mode)}></uvalib-floorplan>`, {
          data: clemons,
          availability: (id) =>
            id === a!.libcal!.id
              ? { status: 'available', label: 'x'.repeat(200), freeTimes: [{ start, end }] }
              : undefined,
        });
        const got = new Promise<CustomEvent>((r) =>
          el.addEventListener('uvalib-floorplan-select', (e) => r(e as CustomEvent), {
            once: true,
          }),
        );
        el.locate(a!.id);
        const { detail } = await got;
        expect(detail.availability).to.equal('available');
        expect(detail.freeTimes).to.deep.equal([{ start, end }]);
        // A label is one line's worth.
        expect(detail.availabilityLabel.length).to.equal(60);
        await el.updateComplete;
        const strong = text(root(el).querySelector('.fp-card .fp-free-times strong'));
        // Today in New York (the run may straddle New York's midnight: either is right).
        expect(strong).to.match(/^Free times (today|\w+day, \w+ \d+)$/);
      });

      it('unreadable free times say nothing; several days name each day', async () => {
        const [a, b] = gsc();
        const el = await make(`<uvalib-floorplan ${attr(mode)} answer></uvalib-floorplan>`, {
          data: clemons,
          availability: {
            [a!.libcal!.id]: { status: 'available', freeTimes: [{ start: 'x', end: 'y' }] },
            [b!.libcal!.id]: {
              status: 'available',
              freeTimes: [
                { start: '2025-12-22T09:00', end: '2025-12-22T10:00' },
                { start: '2025-12-21T14:00', end: '2025-12-21T15:00' },
              ],
            },
          },
        });
        el.locate(a!.id);
        await el.updateComplete;
        expect(text(root(el).querySelector('.fp-answer-meta'))).to.equal('Available');
        el.locate(b!.id);
        await el.updateComplete;
        expect(text(root(el).querySelector('.fp-answer-meta'))).to.include(
          'Free times: 2pm–3pm Sunday, December 21, 9am–10am Monday, December 22.',
        );
        el.answer = false;
        await el.updateComplete;
        expect(
          [...root(el).querySelectorAll('.fp-card .fp-free-times strong')].map((n) => text(n)),
        ).to.deep.equal(['Free times Sunday, December 21', 'Free times Monday, December 22']);
        el.locate(a!.id);
        await el.updateComplete;
        expect(root(el).querySelector('.fp-card .fp-free-times')).to.equal(null);
      });

      it('free times keep their look in forced colours', async () => {
        const [a] = gsc();
        const el = await make(`<uvalib-floorplan ${attr(mode)}></uvalib-floorplan>`, {
          data: clemons,
          availability: {
            [a!.libcal!.id]: {
              status: 'available',
              freeTimes: [{ start: '2025-12-21T14:00', end: '2025-12-21T15:00' }],
            },
          },
        });
        el.locate(a!.id);
        await el.updateComplete;
        await emulateMedia({ forcedColors: 'active' });
        if (!matchMedia('(forced-colors: active)').matches) return;
        const li = root(el).querySelector<HTMLElement>('.fp-free-list li')!;
        expect(getComputedStyle(li).borderTopStyle).to.equal('solid');
      });
    });
  }
});

describe('uvalib-floorplan: a booking action the App handles (#91)', function () {
  this.timeout(20000);

  for (const mode of MODES) {
    describe(mode, () => {
      for (const answer of [true, false]) {
        it(`limits booking to eligible locations while details are open (answer=${answer})`, async () => {
          const [a, b] = gsc();
          const el = await make(`<uvalib-floorplan ${attr(mode)} book-action></uvalib-floorplan>`, {
            data: clemons,
            answer,
            bookableIds: [a!.id],
            availability: { [b!.libcal!.id]: { status: 'available' } },
          });
          const control = () =>
            [...root(el).querySelectorAll<HTMLElement>('button,a')].find(
              (n) => text(n) === 'Book this space',
            );
          const ids: string[] = [];
          el.addEventListener('uvalib-floorplan-book', (e) => {
            e.preventDefault();
            ids.push((e as CustomEvent).detail.id);
          });
          el.locate(b!.id);
          await settle(el);
          expect(control()).to.equal(undefined);
          el.locate(a!.id);
          await settle(el);
          const btn = control()!;
          btn.focus();
          await sendKeys({ press: 'Enter' });
          expect(ids).to.deep.equal([a!.id]);
          el.bookableIds = [];
          btn.click();
          await el.updateComplete;
          expect(control()).to.equal(undefined);
          el.bookHref = 'https://cal.lib.virginia.edu/space/{id}';
          await el.updateComplete;
          expect(control()).to.equal(undefined);
          el.bookableIds = [a!.id];
          await el.updateComplete;
          expect(control()?.localName).to.equal('a');
          expect(ids).to.deep.equal([a!.id]);
        });
      }
      it('book-action: a button that fires uvalib-floorplan-book for the App', async () => {
        const [a, b] = gsc();
        const rec = recordAnalytics();
        const el = await make(`<uvalib-floorplan ${attr(mode)} book-action></uvalib-floorplan>`, {
          data: clemons,
          availability: {
            [a!.libcal!.id]: {
              status: 'available',
              freeTimes: [{ start: '2025-12-21T14:00', end: '2025-12-21T15:00' }],
            },
          },
        });
        el.locate(a!.id);
        await el.updateComplete;
        const card = root(el).querySelector('.fp-card')!;
        expect(card.querySelectorAll('a').length, 'no link leaves the App').to.equal(0);
        const btn = [...card.querySelectorAll('button')].find(
          (x) => text(x) === 'Book this space',
        )!;
        expect(btn.getBoundingClientRect().height).to.be.at.least(44);
        const events: CustomEvent[] = [];
        const take = (e: Event) => {
          e.preventDefault();
          events.push(e as CustomEvent);
        };
        document.addEventListener('uvalib-floorplan-book', take);
        btn.click();
        document.removeEventListener('uvalib-floorplan-book', take);
        expect(events.length).to.equal(1);
        const d = events[0]!.detail;
        expect(d.libcalId).to.equal(a!.libcal!.id);
        expect(d.id).to.equal(a!.id);
        expect(d.location).to.equal(a);
        expect(d.floor.id).to.equal('georges-student-center');
        expect(d.availability).to.equal('available');
        expect(d.freeTimes).to.have.length(1);
        expect(events[0]!.composed && events[0]!.bubbles).to.equal(true);
        await el.updateComplete;
        const live = () => text(root(el).querySelector('[aria-live="polite"]'));
        expect(live()).to.not.include("isn't available");
        // Nobody takes it: it says so, never silently nothing.
        btn.click();
        await el.updateComplete;
        expect(live()).to.equal(`Booking ${a!.name} isn't available here.`);
        // Seen as well as heard, and said again on another try.
        expect(text(root(el).querySelector('.fp-book-note'))).to.equal(
          "Booking isn't available here.",
        );
        btn.click();
        await el.updateComplete;
        const raw = root(el).querySelector('[aria-live="polite"]')!.textContent!;
        expect(raw).to.include('\u00a0');
        expect(live()).to.equal(`Booking ${a!.name} isn't available here.`);
        const books = rec
          .of('uvalib-analytics-event')
          .map((x) => x.event as unknown[])
          .filter((x) => x[1] === 'book');
        expect(books.map((x) => x.slice(0, 3))).to.deep.equal([
          ['uvalib-floorplan', 'book', 'button'],
          ['uvalib-floorplan', 'book', 'button'],
          ['uvalib-floorplan', 'book', 'button'],
        ]);
        expect(typeof books[0]![3]).to.equal('number');
        rec.restore();
        await expectNoAxeViolations(el);
        await inDarkMode(() => expectNoAxeViolations(el));
        // A stack is not booked.
        const stack = clemons.floors.flatMap((f) => f.locations).find((l) => l.kind === 'stacks');
        if (stack) {
          el.locate(stack.id);
          await el.updateComplete;
          expect(text(root(el).querySelector('.fp-card'))).to.not.include('Book this space');
        }
        void b;
      });

      it('book-action on hand-written data books reservable places, by their id', async () => {
        const el = await make(`<uvalib-floorplan ${attr(mode)} book-action></uvalib-floorplan>`, {
          data: {
            floors: [
              {
                id: 'one',
                label: 'First Floor',
                locations: [
                  { id: 'r1', name: 'Room 101', kind: 'room', x: 100, y: 100, reservable: true },
                  { id: 'r2', name: 'Lobby', kind: 'amenity', x: 300, y: 100 },
                ],
              },
            ],
          },
        });
        el.locate('r1');
        await el.updateComplete;
        const got = new Promise<CustomEvent>((r) =>
          el.addEventListener('uvalib-floorplan-book', (e) => r(e as CustomEvent), { once: true }),
        );
        [...root(el).querySelectorAll<HTMLButtonElement>('.fp-card button')]
          .find((x) => text(x) === 'Book this space')!
          .click();
        const { detail } = await got;
        expect(detail.id).to.equal('r1');
        expect(detail.libcalId).to.equal(undefined);
        el.locate('r2');
        await el.updateComplete;
        expect(text(root(el).querySelector('.fp-card'))).to.not.include('Book this space');
      });

      it('book-href stays a link; canceling the book event stops it', async () => {
        const [a] = gsc();
        const el = await make(
          `<uvalib-floorplan ${attr(mode)} book-action book-href="https://cal.lib.virginia.edu/space/{id}"></uvalib-floorplan>`,
          { data: clemons },
        );
        el.locate(a!.id);
        await el.updateComplete;
        const link = root(el).querySelector<HTMLAnchorElement>('.fp-card a.fp-action-link')!;
        expect(text(link)).to.equal('Book this space');
        let navigated = 0;
        el.addEventListener('uvalib-floorplan-navigate', () => navigated++);
        el.addEventListener('uvalib-floorplan-book', (e) => e.preventDefault(), { once: true });
        const click = new MouseEvent('click', { bubbles: true, cancelable: true, composed: true });
        link.dispatchEvent(click);
        expect(click.defaultPrevented, 'the link is not followed').to.equal(true);
        expect(navigated).to.equal(0);
        // Not canceled: the link's own navigate event, as before (canceled here: no navigation).
        el.addEventListener('uvalib-floorplan-navigate', (e) => e.preventDefault(), { once: true });
        link.click();
        expect(navigated).to.equal(1);
      });

      it('the actions slot holds the App’s own buttons in the details', async () => {
        const [a, b] = gsc();
        const el = await make(
          `<uvalib-floorplan ${attr(mode)}><button type="button" slot="actions" class="app-btn">Check times</button></uvalib-floorplan>`,
          { data: clemons },
        );
        const appBtn = el.querySelector<HTMLButtonElement>('.app-btn')!;
        // No place: not shown.
        expect(appBtn.getClientRects().length).to.equal(0);
        el.locate(a!.id);
        await el.updateComplete;
        await frame();
        expect(appBtn.getClientRects().length, 'shown with the details').to.be.above(0);
        if (mode === 'light') {
          expect(appBtn.closest('.fp-card .fp-actions')).to.not.equal(null);
        } else {
          const slot = root(el).querySelector<HTMLSlotElement>('.fp-card slot[name="actions"]')!;
          expect(slot.assignedElements()).to.deep.equal([appBtn]);
        }
        // It keeps focus across a re-render that keeps the details.
        appBtn.focus();
        el.availability = { [a!.libcal!.id]: 'busy' };
        await el.updateComplete;
        await frame();
        expect(appBtn.matches(':focus')).to.equal(true);
        // Another place, and back to the directory: it follows, then hides.
        el.locate(b!.id);
        await el.updateComplete;
        await frame();
        expect(appBtn.getClientRects().length).to.be.above(0);
        [...root(el).querySelectorAll<HTMLButtonElement>('.fp-tab-btn')]
          .find((x) => text(x).startsWith('Spaces'))!
          .click();
        await el.updateComplete;
        await frame();
        expect(appBtn.getClientRects().length).to.equal(0);
        expect(appBtn.isConnected).to.equal(true);
        // The directory still reads the data, never the button.
        expect(text(root(el).querySelector('.fp-directory'))).to.not.include('Check times');
        // Removed by the App: it stays gone.
        appBtn.remove();
        el.locate(a!.id);
        await el.updateComplete;
        await frame();
        expect(appBtn.isConnected).to.equal(false);
      });
    });
  }
});

/** The tab stops in the element, in order (shadow or light), slotted content included. */
function tabStops(el: Element): HTMLElement[] {
  const out: HTMLElement[] = [];
  const walk = (n: ParentNode) => {
    for (const c of n.children) {
      if (c instanceof HTMLSlotElement) {
        for (const a of c.assignedElements()) walk({ children: [a] } as unknown as ParentNode);
        continue;
      }
      const h = c as HTMLElement;
      if (h.inert) continue;
      if (
        h.tabIndex >= 0 &&
        !(h as HTMLButtonElement).disabled &&
        h.getClientRects().length &&
        (h.matches('button, a[href], input, select, [tabindex]') || h.isContentEditable)
      )
        out.push(h);
      walk(c);
    }
  };
  walk(root(el));
  return out;
}

/** Elements that scroll on their own (nested scrolling). */
const scrollers = (el: Element) =>
  [...root(el).querySelectorAll<HTMLElement>('*')].filter((n) => {
    const oy = getComputedStyle(n).overflowY;
    return (oy === 'auto' || oy === 'scroll') && n.scrollHeight > n.clientHeight + 1;
  });

/** A study room's answer view: free times, Book and the App's own button (the tallest case). */
async function spaceAnswer(mode: (typeof MODES)[number], extra = '') {
  const [a] = gsc();
  const day = '2025-12-21';
  const freeTimes = [9, 10, 11, 13, 14, 15, 16, 18].map((h) => ({
    start: `${day}T${String(h).padStart(2, '0')}:00`,
    end: `${day}T${String(h).padStart(2, '0')}:30`,
  }));
  const el = await make(
    `<uvalib-floorplan ${attr(mode)} ${extra} answer book-action availability-label="Free 2–3 pm Sunday"><button type="button" slot="actions" class="app-btn">Other times</button></uvalib-floorplan>`,
    {
      data: clemons,
      availability: {
        [a!.libcal!.id]: { status: 'available', label: 'Free until 5pm', freeTimes },
      },
    },
  );
  el.locate(a!.id);
  await settle(el);
  return el;
}

/** Lets the component re-render and its observers re-fit the map. */
async function settle(el: UvalibFloorplan) {
  for (let i = 0; i < 3; i++) {
    await el.updateComplete;
    await frame();
  }
}

/** The answer's sentence, availability and actions: what the map makes room for. */
const answerTextHeight = (el: Element) =>
  ['.fp-callout.fp-answer', '.fp-answer-actions']
    .map((s) => root(el).querySelector(s)!.getBoundingClientRect().height)
    .reduce((a, b) => a + b, 0);

/** A test-only style inside the element's styles (its shadow root, or the page); returns undo. */
function injectStyle(el: Element, css: string): () => void {
  const style = document.createElement('style');
  style.textContent = css;
  (el.shadowRoot ?? document.head).append(style);
  return () => style.remove();
}

/** The selected place's button is shown, its centre inside the map. */
function expectPlaceInView(el: Element) {
  const vp = root(el).querySelector<HTMLElement>('.fp-viewport')!;
  const pin = root(el).querySelector<HTMLButtonElement>('.fp-pin.is-selected')!;
  expect(pin.hidden, 'the place is shown').to.equal(false);
  const pr = pin.getBoundingClientRect();
  const vr = vp.getBoundingClientRect();
  expect(pr.left + pr.width / 2).to.be.within(vr.left, vr.right);
  expect(pr.top + pr.height / 2).to.be.within(vr.top, vr.bottom);
}

describe('uvalib-floorplan: the answer view (#90)', function () {
  this.timeout(30000);
  afterEach(async () => {
    await setViewport({ width: 900, height: 700 });
  });

  for (const mode of MODES) {
    describe(mode, () => {
      it('a call number: the sentence, its floor centred on the stack, ≤ 500px at 320px', async () => {
        await setViewport({ width: 320, height: 800 });
        const el = await make(
          `<uvalib-floorplan ${attr(mode)} answer call-number="PR6029.R8 N63 1982"></uvalib-floorplan>`,
          { data: shannon, libraries: [shannon, clemons] },
        );
        await frame();
        const sentence = text(root(el).querySelector('.fp-answer-text'));
        expect(sentence).to.equal(
          'PR6029.R8 N63 1982 is on the fourth floor of Shannon Library, in Fourth Floor East Central North.',
        );
        expect(sentence).to.include('Fourth Floor');
        expect(el.getBoundingClientRect().height, 'height').to.be.at.most(500);
        expect(el.scrollWidth).to.be.at.most(el.clientWidth + 1);
        expect(scrollers(el), 'no nested scrolling').to.deep.equal([]);
        // Nothing else is drawn: no picker, floor buttons, search, filters, tabs or directory.
        for (const sel of [
          '.fp-libraries',
          '.fp-floors',
          '.fp-search-row',
          '.fp-chips',
          '.fp-tabs',
          '.fp-directory',
          '.fp-skip',
        ])
          expect(root(el).querySelector(sel), sel).to.equal(null);
        // Zoomed in, the stack's button in view and near the middle, selected.
        const vp = root(el).querySelector<HTMLElement>('.fp-viewport')!;
        const floor = shannon.floors.find((f) => f.id === el.floor)!;
        const vb = vp.querySelector('svg')!.getAttribute('viewBox')!.split(' ').map(Number);
        expect(vb[2]).to.be.below((floor.width ?? 1000) / 1.4);
        const pin = root(el).querySelector<HTMLButtonElement>('.fp-pin.is-selected')!;
        expect(pin.hidden).to.equal(false);
        const pr = pin.getBoundingClientRect();
        const vr = vp.getBoundingClientRect();
        expect(pr.left + pr.width / 2).to.be.within(vr.left, vr.right);
        expect(pr.top + pr.height / 2).to.be.within(vr.top, vr.bottom);
        expect(vp.getAttribute('aria-describedby')).to.equal(
          root(el).querySelector('.fp-answer-text')!.id,
        );
        // Few tab stops: the map, its one place stop, the zoom buttons, Directions, Show the whole floor.
        const stops = tabStops(el);
        expect(
          stops.length,
          stops.map((s) => s.className || s.textContent).join(' | '),
        ).to.be.at.most(8);
        expect(stops[0]).to.equal(vp);
        await expectNoAxeViolations(el);
        await inDarkMode(() => expectNoAxeViolations(el));
      });

      it('before its plan arrives, an answer keeps about its room, so what follows does not jump', async () => {
        await setViewport({ width: 320, height: 800 });
        const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
        const empty = async (style = '') => {
          const el = await make(
            `<uvalib-floorplan ${attr(mode)} answer style="${style}"></uvalib-floorplan>`,
          );
          return el;
        };
        // 11rem of text and actions plus the map's preferred height (11rem narrow, 16rem wide),
        // within the 500px budget.
        const narrow = await empty();
        expect(narrow.getBoundingClientRect().height).to.be.closeTo(22 * rem, 1);
        await setViewport({ width: 900, height: 800 });
        const wide = await empty('display:block;width:40rem');
        expect(wide.getBoundingClientRect().height).to.be.closeTo(Math.min(27 * rem, 500), 1);
        await setViewport({ width: 320, height: 800 });
        const set = await empty(
          '--uvalib-floorplan-answer-height: 20rem; --uvalib-floorplan-answer-max-height: 400px',
        );
        expect(set.getBoundingClientRect().height).to.be.closeTo(400, 1);
        // The answer that arrives is near that height (fonts vary: within 6rem).
        narrow.data = shannon;
        narrow.callNumber = 'PR6029.R8 N63 1982';
        await narrow.updateComplete;
        await frame();
        expect(narrow.getBoundingClientRect().height).to.be.closeTo(22 * rem, 6 * rem);
        // Without answer, the loading card stays a line.
        const plain = await make(`<uvalib-floorplan ${attr(mode)}></uvalib-floorplan>`);
        expect(plain.getBoundingClientRect().height).to.be.below(8 * rem);
      });

      it('a space with free times, Book and the App’s button: fits the 500px budget at 320px', async () => {
        await setViewport({ width: 320, height: 800 });
        const [a] = gsc();
        const day = '2025-12-21';
        const freeTimes = [9, 10, 11, 13, 14, 15, 16, 18].map((h) => ({
          start: `${day}T${String(h).padStart(2, '0')}:00`,
          end: `${day}T${String(h).padStart(2, '0')}:30`,
        }));
        const el = await make(
          `<uvalib-floorplan ${attr(mode)} answer book-action availability-label="Free 2–3 pm Sunday"><button type="button" slot="actions" class="app-btn">Other times</button></uvalib-floorplan>`,
          {
            data: clemons,
            availability: {
              [a!.libcal!.id]: { status: 'available', label: 'Free until 5pm', freeTimes },
            },
            // The library's busyness line under the sentence (#103): the fit rule counts it.
            busyness: {
              library: { level: 'very-busy', percent: 95, updated: '2020-01-01T00:00:00Z' },
            },
          },
        );
        el.locate(a!.id);
        await el.updateComplete;
        await frame();
        const sentence = text(root(el).querySelector('.fp-answer-text'));
        expect(sentence).to.equal(
          `${a!.name}${a!.roomNumber ? ` (room ${a!.roomNumber})` : ''} is on the second floor (Georges Student Center) of Clemons Library.`,
        );
        const meta = text(root(el).querySelector('.fp-answer-meta'));
        // Its state is said once, in the badge beside the sentence.
        expect(meta.startsWith('Available: Free until 5pm')).to.equal(true);
        expect(meta).to.include(
          'Free times Sunday, December 21: 9am–9:30am, 10am–10:30am, 11am–11:30am, 1pm–1:30pm and 4 more.',
        );
        const actions = [
          ...root(el).querySelectorAll('.fp-answer-actions > button, .fp-answer-actions > a'),
        ].map(text);
        expect(actions).to.include('Book this space');
        expect(el.querySelector('.app-btn')!.getClientRects().length).to.be.above(0);
        expect(text(root(el).querySelector('.fp-callout .fp-busy-line'))).to.include(
          'Whole library: Very busy, about 95% full. Updated',
        );
        // The fit rule, not a fixed 500px: with Linux CI's fonts the sentence, free times and
        // actions can leave less than the smallest map, and then the view grows (never scrolls).
        expectFits(el, 500);
        expect(scrollers(el)).to.deep.equal([]);
        for (const b of root(el).querySelectorAll<HTMLElement>(
          '.fp-answer-actions button, .fp-answer-actions a',
        ))
          expect(b.getBoundingClientRect().height).to.be.at.least(44);
        await expectNoAxeViolations(el);
        await inDarkMode(() => expectNoAxeViolations(el));
      });

      it('wider fonts: the map shrinks to what the text leaves, the place in view, ≤ 500px', async () => {
        await setViewport({ width: 320, height: 800 });
        const el = await spaceAnswer(mode);
        const stage = root(el).querySelector<HTMLElement>('.fp-stage')!;
        const before = stage.getBoundingClientRect().height;
        const t0 = answerTextHeight(el);
        // Another platform's fallback fonts: the same words, wider and taller (Linux CI wraps
        // ~75px more). Taller lines, a step at a time, until the text has grown by 80px.
        const style = document.createElement('style');
        (el.shadowRoot ?? document.head).append(style);
        let grew = 0;
        for (let lh = 1.5; lh < 4 && grew < 80; lh += 0.05) {
          style.textContent = `.fp-answer-text, .fp-answer-meta { letter-spacing: 0.05em; line-height: ${lh}; }`;
          await settle(el);
          grew = answerTextHeight(el) - t0;
        }
        expect(grew, 'the text grew').to.be.at.least(80);
        expectFits(el, 500);
        const after = stage.getBoundingClientRect().height;
        // Smaller, or already at its 6rem minimum (GitHub's Linux fonts start it shrunk); the
        // exact height is the fit rule's, checked above.
        expect(after, 'the map shrank').to.be.at.most(Math.max(before - 40, 96.5));
        expect(after, 'not below 6rem').to.be.at.least(95.5);
        expect(scrollers(el), 'no nested scrolling').to.deep.equal([]);
        expectPlaceInView(el);
        // The zoom buttons stay inside the map.
        const sr = stage.getBoundingClientRect();
        for (const b of root(el).querySelectorAll<HTMLElement>('.fp-zoom button')) {
          const r = b.getBoundingClientRect();
          expect(r.top).to.be.at.least(sr.top);
          expect(r.bottom).to.be.at.most(sr.bottom);
        }
        // The text back as it was: the map grows back to its preferred height.
        style.remove();
        await settle(el);
        expect(stage.getBoundingClientRect().height).to.be.closeTo(before, 1);
        expectFits(el, 500);
        await expectNoAxeViolations(el);
      });

      it('--uvalib-floorplan-answer-max-height sets the budget; -answer-height the largest map', async () => {
        await setViewport({ width: 320, height: 800 });
        const el = await spaceAnswer(mode, 'style="--uvalib-floorplan-answer-max-height: 26rem"');
        const stage = root(el).querySelector<HTMLElement>('.fp-stage')!;
        expectFits(el, 416);
        expect(stage.getBoundingClientRect().height).to.be.below(176);
        expect(stage.getBoundingClientRect().height).to.be.at.least(95.5);
        expect(scrollers(el)).to.deep.equal([]);
        expectPlaceInView(el);
        // A larger budget: the map stops at its preferred height.
        el.style.setProperty('--uvalib-floorplan-answer-max-height', '900px');
        await settle(el);
        expect(stage.getBoundingClientRect().height).to.be.closeTo(176, 1);
        el.style.setProperty('--uvalib-floorplan-answer-height', '8rem');
        await settle(el);
        expect(stage.getBoundingClientRect().height).to.be.closeTo(128, 1);
        // Moved elsewhere in the page: still watched (a style change alone re-fits it).
        const box = document.createElement('div');
        el.parentElement!.append(box);
        box.append(el);
        await settle(el);
        el.style.removeProperty('--uvalib-floorplan-answer-height');
        el.style.setProperty('--uvalib-floorplan-answer-max-height', '26rem');
        await settle(el);
        expectFits(el, 416);
        const moved = root(el).querySelector<HTMLElement>('.fp-stage')!;
        expect(moved.getBoundingClientRect().height).to.be.below(176);
      });

      it('text too long for even the smallest map: 6rem, no nested scrolling', async () => {
        await setViewport({ width: 320, height: 800 });
        const el = await spaceAnswer(mode);
        const undo = injectStyle(el, '.fp-answer-text, .fp-answer-meta { letter-spacing: 1.5em; }');
        await settle(el);
        const stage = root(el).querySelector<HTMLElement>('.fp-stage')!;
        expect(stage.getBoundingClientRect().height).to.be.closeTo(96, 1);
        expect(scrollers(el), 'no nested scrolling').to.deep.equal([]);
        expect(el.scrollWidth).to.be.at.most(el.clientWidth + 1);
        expectPlaceInView(el);
        undo();
      });

      it('Directions opens in place; Show the whole floor brings back the rest', async () => {
        const rec = recordAnalytics();
        const el = await make(
          `<uvalib-floorplan ${attr(mode)} answer call-number="PR6029.R8 N63 1982"></uvalib-floorplan>`,
          { data: shannon },
        );
        const btn = (name: string) =>
          [...root(el).querySelectorAll<HTMLButtonElement>('.fp-answer-actions button')].find(
            (b) => text(b) === name,
          )!;
        const dir = btn('Directions');
        expect(dir.getAttribute('aria-expanded')).to.equal('false');
        const panel = root(el).querySelector<HTMLElement>(`#${dir.getAttribute('aria-controls')}`)!;
        expect(panel.hidden).to.equal(true);
        dir.click();
        await el.updateComplete;
        expect(dir.getAttribute('aria-expanded')).to.equal('true');
        expect(panel.hidden).to.equal(false);
        expect(text(panel)).to.include('is on the fourth floor of Shannon Library');
        // Canceled: the App asks its host first; nothing changes.
        el.addEventListener('uvalib-floorplan-expand', (e) => e.preventDefault(), { once: true });
        const whole = btn('Show the whole floor');
        whole.focus();
        whole.click();
        await el.updateComplete;
        expect(el.answer).to.equal(true);
        // Not canceled: the rest comes back, the place's details open, focus on the map.
        const got = new Promise<CustomEvent>((r) =>
          el.addEventListener('uvalib-floorplan-expand', (e) => r(e as CustomEvent), {
            once: true,
          }),
        );
        whole.focus();
        whole.click();
        expect((await got).detail).to.deep.equal({ reason: 'whole-floor' });
        await el.updateComplete;
        await frame();
        expect(el.answer).to.equal(false);
        expect(el.hasAttribute('answer')).to.equal(false);
        expect(root(el).querySelector('.fp-floors')).to.not.equal(null);
        expect(root(el).querySelector('.fp-search-row')).to.not.equal(null);
        const active = (el.shadowRoot ?? document).activeElement;
        expect(active?.classList.contains('fp-viewport'), 'focus on the map').to.equal(true);
        const vb = root(el).querySelector('.fp-viewport svg')!.getAttribute('viewBox')!;
        expect(vb.startsWith('0.0 0.0')).to.equal(true);
        expect(text(root(el).querySelector('.fp-card'))).to.include('East Central North');
        const ev = rec
          .of('uvalib-analytics-event')
          .map((x) => x.event as unknown[])
          .filter((x) => x[1] === 'answer');
        expect(ev).to.deep.equal([
          ['uvalib-floorplan', 'answer', 'directions', 1],
          ['uvalib-floorplan', 'answer', 'whole-floor', 1],
          ['uvalib-floorplan', 'answer', 'whole-floor', 1],
        ]);
        rec.restore();
        // And back: the answer view again, centred again.
        el.answer = true;
        await el.updateComplete;
        expect(root(el).querySelector('.fp-floors')).to.equal(null);
        const vb2 = root(el).querySelector('.fp-viewport svg')!.getAttribute('viewBox')!;
        expect(vb2).to.not.equal(vb);
      });

      it('Directions on mapped data keeps the answer’s floor and zoom until asked', async () => {
        const el = await make(`<uvalib-floorplan ${attr(mode)} answer></uvalib-floorplan>`, {
          data: {
            floors: [
              {
                id: 'one',
                label: 'First Floor',
                level: 1,
                locations: [
                  {
                    id: 'door',
                    name: 'Entrance',
                    kind: 'entrance',
                    x: 100,
                    y: 300,
                    isEntrance: true,
                  },
                  { id: 'lift1', name: 'Elevator', kind: 'elevator', x: 500, y: 300 },
                ],
              },
              {
                id: 'two',
                label: 'Second Floor',
                level: 2,
                locations: [
                  { id: 'lift2', name: 'Elevator', kind: 'elevator', x: 500, y: 300 },
                  {
                    id: 'r214',
                    name: 'Room 214',
                    kind: 'room',
                    x: 800,
                    y: 200,
                    box: [760, 170, 80, 60],
                  },
                ],
              },
            ],
          },
        });
        el.locate('r214');
        await el.updateComplete;
        await frame();
        const viewBox = () => root(el).querySelector('.fp-viewport svg')!.getAttribute('viewBox');
        const before = viewBox();
        expect(el.floor).to.equal('two');
        [...root(el).querySelectorAll<HTMLButtonElement>('.fp-answer-actions button')]
          .find((b) => text(b) === 'Directions')!
          .click();
        await el.updateComplete;
        await frame();
        expect(el.floor).to.equal('two');
        expect(viewBox()).to.equal(before);
        expect(root(el).querySelector('.fp-answer-directions select')).to.not.equal(null);
      });

      it('not on these plans: the sentence, no map; no place: the floor and a prompt', async () => {
        const el = await make(
          `<uvalib-floorplan ${attr(mode)} answer call-number="ZZ9999 .Q1"></uvalib-floorplan>`,
          { data: shannon },
        );
        expect(text(root(el).querySelector('.fp-answer-text'))).to.include(
          "The floor plans don't show where ZZ9999 .Q1 is shelved. Ask at the service",
        );
        expect(root(el).querySelector('.fp-viewport')).to.equal(null);
        expect(root(el).querySelector('.fp-answer.is-empty')).to.not.equal(null);
        // A shelf the map does not mark: the sentence names the floor, no map (#98).
        el.callNumber = 'PS3545 .I345';
        await el.updateComplete;
        expect(text(root(el).querySelector('.fp-answer-text'))).to.equal(
          "PS3545 .I345 is on the fifth floor of Shannon Library, in Fifth Floor West Central South. The floor plan doesn't mark that shelf.",
        );
        expect(root(el).querySelector('.fp-stage')).to.equal(null);
        expect(root(el).querySelector('.fp-answer.is-empty')).to.not.equal(null);
        const buttons = [...root(el).querySelectorAll('.fp-answer-actions button')].map(text);
        expect(buttons).to.deep.equal(['Show the floor plans']);
        await expectNoAxeViolations(el);
        await inDarkMode(() => expectNoAxeViolations(el));
        const plain = await make(`<uvalib-floorplan ${attr(mode)} answer></uvalib-floorplan>`, {
          data: clemons,
        });
        expect(text(root(plain).querySelector('.fp-answer-text'))).to.equal(
          'Choose a place on the map for its details.',
        );
        expect(root(plain).querySelector('.fp-viewport')).to.not.equal(null);
        // Choosing a place on the map answers it.
        const pin = [...root(plain).querySelectorAll<HTMLButtonElement>('.fp-pin')].find(
          (p) => !p.hidden && !p.disabled,
        )!;
        pin.click();
        await plain.updateComplete;
        expect(text(root(plain).querySelector('.fp-answer-text'))).to.include(' is on ');
        await expectNoAxeViolations(plain);
      });

      it('no drawing (the App’s floor call failed): the sentence, the floor drawn from its places (#96)', async () => {
        const html = document.documentElement;
        const wasEmbedded = html.hasAttribute('data-uva-embedded');
        html.setAttribute('data-uva-embedded', '');
        const warn = console.warn;
        const said: string[] = [];
        console.warn = (m: unknown) => said.push(String(m));
        try {
          await setViewport({ width: 320, height: 800 });
          // The directory alone, as an App has it when its helper tool could not return the floor.
          const el = await make(
            `<uvalib-floorplan ${attr(mode)} answer call-number="PR6029.R8 N63 1982"></uvalib-floorplan>`,
            { data: shannonDirectory },
          );
          await frame();
          expect(text(root(el).querySelector('.fp-answer-text'))).to.include(
            'is on the fourth floor of Shannon Library, in Fourth Floor East Central North.',
          );
          expect(el.floor).to.equal('fourth-floor');
          // No drawing, nothing imported: the floor's places, the stack selected and in view.
          expect(root(el).querySelector('.fp-drawing')).to.equal(null);
          const vp = root(el).querySelector<HTMLElement>('.fp-viewport')!;
          expect(vp).to.not.equal(null);
          const pin = root(el).querySelector<HTMLButtonElement>('.fp-pin.is-selected')!;
          expect(pin.hidden).to.equal(false);
          const pr = pin.getBoundingClientRect();
          const vr = vp.getBoundingClientRect();
          expect(pr.left + pr.width / 2).to.be.within(vr.left, vr.right);
          expect(pr.top + pr.height / 2).to.be.within(vr.top, vr.bottom);
          expect(said.join(' ')).to.include('floorplans/shannon/fourth-floor.js');
          expect(el.getBoundingClientRect().height, 'height').to.be.at.most(500);
          expect(scrollers(el), 'no nested scrolling').to.deep.equal([]);
          await expectNoAxeViolations(el);
        } finally {
          if (!wasEmbedded) html.removeAttribute('data-uva-embedded');
          console.warn = warn;
        }
      });
    });
  }
});

describe('uvalib-floorplan: the skip link stays in its own box (#97)', function () {
  this.timeout(30000);
  afterEach(async () => {
    await setViewport({ width: 900, height: 700 });
    await emulateMedia({ forcedColors: 'none' });
  });
  const overlaps = (a: DOMRect, b: DOMRect) =>
    a.width > 0 &&
    a.height > 0 &&
    a.left < b.right - 0.5 &&
    b.left < a.right - 0.5 &&
    a.top < b.bottom - 0.5 &&
    b.top < a.bottom - 0.5;

  for (const mode of MODES)
    for (const width of [320, 900])
      for (const picker of [false, true])
        it(`${mode}, ${width}px${picker ? ', with the library picker' : ''}: never over the control above, nor its own`, async () => {
          await setViewport({ width, height: 900 });
          const box = await fixture<HTMLDivElement>(
            `<div><button type="button" class="above" style="min-block-size:44px">Tab above</button><uvalib-floorplan ${attr(mode)} answer></uvalib-floorplan></div>`,
          );
          const el = box.querySelector<UvalibFloorplan>('uvalib-floorplan')!;
          Object.assign(el, picker ? { libraries: [shannon, clemons] } : {}, { data: shannon });
          // The whole-floor view (after "Show the whole floor"), where the skip link is.
          el.answer = false;
          await el.updateComplete;
          await frame();
          const above = box.querySelector<HTMLButtonElement>('.above')!.getBoundingClientRect();
          const skip = root(el).querySelector<HTMLButtonElement>('.fp-skip')!;
          // Unfocused it draws nothing anywhere.
          const hidden = skip.getBoundingClientRect();
          expect(hidden.width * hidden.height, 'hidden').to.be.at.most(1);
          expect(overlaps(hidden, above)).to.equal(false);
          skip.focus();
          await frame();
          const r = skip.getBoundingClientRect();
          const host = el.getBoundingClientRect();
          expect(r.height).to.be.at.least(44);
          expect(r.top, 'inside the box').to.be.at.least(host.top - 0.5);
          expect(r.left).to.be.at.least(host.left - 0.5);
          expect(r.right).to.be.at.most(host.right + 0.5);
          expect(overlaps(r, above), 'over the control above').to.equal(false);
          for (const b of root(el).querySelectorAll<HTMLElement>(
            'button, a, input, [tabindex="0"]',
          ))
            if (b !== skip)
              expect(overlaps(r, b.getBoundingClientRect()), `over ${b.className}`).to.equal(false);
          await expectNoAxeViolations(box);
          await inDarkMode(() => expectNoAxeViolations(box));
          // Forced colours: still over nothing (contrast there is the system palette's: Firefox's
          // emulated Highlight fails it on every pressed button, so target size only).
          await emulateMedia({ forcedColors: 'active' });
          await frame();
          expect(overlaps(skip.getBoundingClientRect(), above)).to.equal(false);
          await expectNoAxeViolations(box, undefined, { rules: ['target-size'] });
          // Activated: focus goes to the directory panel.
          skip.click();
          await el.updateComplete;
          const active = (el.shadowRoot ?? document).activeElement;
          expect(active?.classList.contains('fp-panel')).to.equal(true);
        });
});

describe('uvalib-floorplan: the small answer (#100)', function () {
  this.timeout(30000);
  afterEach(async () => {
    await setViewport({ width: 900, height: 700 });
    await emulateMedia({ forcedColors: 'none' });
  });
  const SMALL = 230;
  const STRIP = 144;
  const small = async (
    mode: (typeof MODES)[number],
    cn = 'PR6029.R8 N63 1982',
    extra = '',
    set: Partial<UvalibFloorplan> = {},
  ) => {
    const el = await make(
      `<uvalib-floorplan ${attr(mode)} ${extra} answer answer-size="small" call-number="${cn}"></uvalib-floorplan>`,
      { data: shannon, ...set },
    );
    await settle(el);
    return el;
  };
  const strip = (el: Element) =>
    root(el).querySelector<HTMLElement>('.fp-shell.is-small > .fp-stage');

  for (const mode of MODES) {
    describe(mode, () => {
      it('the sentence over a short strip centred on the place, one tab stop, within its budget at 320px', async () => {
        await setViewport({ width: 320, height: 800 });
        const el = await small(mode);
        expect(text(root(el).querySelector('.fp-answer-text'))).to.equal(
          'PR6029.R8 N63 1982 is on the fourth floor of Shannon Library, in Fourth Floor East Central North.',
        );
        // The fit rule, as the answer's own (fonts differ by platform): the strip takes what the
        // budget leaves, between 6rem and 9rem; the whole within 230px unless the text alone
        // (with the smallest strip) is taller.
        expectFits(el, SMALL, STRIP, 96);
        const h = strip(el)!.getBoundingClientRect().height;
        expect(h).to.be.within(95.5, STRIP + 0.5);
        expect(scrollers(el), 'no nested scrolling').to.deep.equal([]);
        expect(el.scrollWidth).to.be.at.most(el.clientWidth + 1);
        // With the library's busyness line (#103) the strip takes what is left, by the same rule.
        const busy = await small(mode, undefined, '', {
          busyness: { library: { level: 'busy', percent: 70, updated: new Date().toISOString() } },
        });
        expect(text(root(busy).querySelector('.fp-busy-line'))).to.equal(
          'Whole library: Busy, about 70% full. Updated just now.',
        );
        expectFits(busy, SMALL, STRIP, 96);
        busy.remove();
        // Centred on the stack: its outline in the middle of the strip.
        const ring = root(el).querySelector('.fp-footprint.is-selected')!.getBoundingClientRect();
        const sr = strip(el)!.getBoundingClientRect();
        expect(ring.left + ring.width / 2).to.be.closeTo(sr.left + sr.width / 2, 8);
        expect(ring.top + ring.height / 2).to.be.closeTo(sr.top + sr.height / 2, 8);
        // The map is a picture here: no zoom buttons, no place buttons, one tab stop.
        expect(root(el).querySelector<HTMLElement>('.fp-strip')!.inert).to.equal(true);
        const stops = tabStops(el);
        expect(stops.map(text)).to.deep.equal(['Show the map']);
        expect(stops[0]!.getBoundingClientRect().height).to.be.at.least(44);
        // The button sits inside the strip.
        const br = stops[0]!.getBoundingClientRect();
        expect(br.bottom).to.be.at.most(sr.bottom + 0.5);
        expect(br.right).to.be.at.most(sr.right + 0.5);
        // A heading for the structure, not drawn.
        const heading = root(el).querySelector('[role="heading"]')!;
        expect(text(heading)).to.equal('Library floorplan');
        expect(heading.getBoundingClientRect().height).to.be.at.most(1);
        await expectNoAxeViolations(el);
        await inDarkMode(() => expectNoAxeViolations(el));
        await emulateMedia({ forcedColors: 'active' });
        await expectNoAxeViolations(el);
      });

      it('wider fonts: the strip shrinks, never below 6rem, and the whole stays within 230px', async () => {
        await setViewport({ width: 320, height: 800 });
        const el = await small(mode);
        const before = strip(el)!.getBoundingClientRect().height;
        const box = () =>
          root(el).querySelector('.fp-callout.fp-answer')!.getBoundingClientRect().height;
        const t0 = box();
        // Another platform's fonts: the same words, wider and taller, until 48px taller.
        const style = document.createElement('style');
        (el.shadowRoot ?? document.head).append(style);
        let grew = 0;
        for (let lh = 1.5; lh < 4 && grew < 48; lh += 0.05) {
          style.textContent = `.fp-answer-text { letter-spacing: 0.05em; line-height: ${lh}; }`;
          await settle(el);
          grew = box() - t0;
        }
        expect(grew, 'the text grew').to.be.at.least(48);
        expectFits(el, SMALL, STRIP, 96);
        const after = strip(el)!.getBoundingClientRect().height;
        expect(after, 'the strip shrank').to.be.at.most(Math.max(before - 30, 96.5));
        expect(after, 'not below 6rem').to.be.at.least(95.5);
        expect(scrollers(el)).to.deep.equal([]);
        style.remove();
        await settle(el);
        expect(strip(el)!.getBoundingClientRect().height).to.be.closeTo(before, 1);
      });

      it('Show the map fires the cancelable expand, then opens the full answer, focus on its map', async () => {
        await setViewport({ width: 320, height: 800 });
        const rec = recordAnalytics();
        const el = await small(mode);
        const reasons: string[] = [];
        el.addEventListener('uvalib-floorplan-expand', (e) =>
          reasons.push((e as CustomEvent).detail.reason),
        );
        const show = () => root(el).querySelector<HTMLButtonElement>('.fp-strip-btn')!;
        el.addEventListener('uvalib-floorplan-expand', (e) => e.preventDefault(), { once: true });
        show().click();
        await settle(el);
        expect(show(), 'canceled: still small').to.not.equal(null);
        show().focus();
        show().click();
        await settle(el);
        expect(reasons).to.deep.equal(['show-map', 'show-map']);
        expect(root(el).querySelector('.fp-shell.is-small')).to.equal(null);
        expect(root(el).querySelector('.fp-zoom')).to.not.equal(null);
        expect(el.answer).to.equal(true);
        const active = (el.shadowRoot ?? document).activeElement;
        expect(active?.classList.contains('fp-viewport'), 'focus on the map').to.equal(true);
        expect(el.getBoundingClientRect().height).to.be.at.most(500);
        expect(
          rec
            .of('uvalib-analytics-event')
            .map((x) => x.event as unknown[])
            .filter((x) => x[1] === 'answer'),
        ).to.deep.equal([
          ['uvalib-floorplan', 'answer', 'show-map', 1],
          ['uvalib-floorplan', 'answer', 'show-map', 1],
        ]);
        rec.restore();
        // Canceled, then the host makes room itself (answer-size="normal"): focus to the map.
        el.callNumber = 'PR6071 .N8 Q40 2015';
        await settle(el);
        el.addEventListener('uvalib-floorplan-expand', (e) => e.preventDefault(), { once: true });
        show().focus();
        show().click();
        el.answerSize = 'normal';
        await settle(el);
        expect(root(el).querySelector('.fp-shell.is-small')).to.equal(null);
        expect(
          (el.shadowRoot ?? document).activeElement?.classList.contains('fp-viewport'),
          'focus on the map after the host made room',
        ).to.equal(true);
        el.answerSize = 'small';
        await settle(el);
        expect(root(el).querySelector('.fp-shell.is-small')).to.not.equal(null);
        show().click();
        await settle(el);
        // Another call number: small again.
        el.callNumber = 'PR6029.R8 N63 1982';
        await settle(el);
        expect(root(el).querySelector('.fp-shell.is-small')).to.not.equal(null);
      });

      it('a call number the plans can’t place: the sentence alone, as in the full view', async () => {
        await setViewport({ width: 320, height: 800 });
        for (const cn of ['ZZ9999 .Q1', 'PS3545 .I345']) {
          const el = await small(mode, cn);
          expect(root(el).querySelector('.fp-stage')).to.equal(null);
          expect(root(el).querySelector('.fp-answer.is-empty')).to.not.equal(null);
          expect(tabStops(el).map(text)).to.deep.equal(['Show the floor plans']);
          expect(el.getBoundingClientRect().height).to.be.at.most(SMALL);
          await expectNoAxeViolations(el);
          await inDarkMode(() => expectNoAxeViolations(el));
        }
      });

      it('before its plan arrives, it keeps the small answer’s room', async () => {
        await setViewport({ width: 320, height: 800 });
        const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
        const el = await make(
          `<uvalib-floorplan ${attr(mode)} answer answer-size="small"></uvalib-floorplan>`,
        );
        expect(el.getBoundingClientRect().height).to.be.closeTo(Math.min(14 * rem, SMALL), 1);
        el.data = shannon;
        el.callNumber = 'PR6029.R8 N63 1982';
        await settle(el);
        // Near that height (fonts vary: within 3rem), and never past the budget's rule.
        expect(el.getBoundingClientRect().height).to.be.closeTo(14 * rem, 3 * rem);
        expectFits(el, SMALL, STRIP, 96);
      });
    });
  }
});
