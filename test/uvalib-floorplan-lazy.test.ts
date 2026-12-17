// <uvalib-floorplan>'s lazy parts (src/components/uvalib-floorplan/lazy.ts): routing, the
// call-number lookups and the answer sentences load on first use. Here each loader is held at a
// gate, so its chunk arrives late, and released by the test: what the element shows and fires
// meanwhile, and that it does the same as before once the code is here.
import { expect, fixture, nextFrame } from '@open-wc/testing';
import '../src/components/uvalib-floorplan/uvalib-floorplan.js';
import {
  floorplanModules,
  resetFloorplanModules,
  type FloorplanModuleName,
} from '../src/components/uvalib-floorplan/lazy.js';
import { floorPhrase as componentFloorPhrase } from '../src/components/uvalib-floorplan/floor-phrase.js';
import { floorPhrase } from '../src/catalog.js';
import brown from '../src/floorplans/brown/directory.js';
import clemons from '../src/floorplans/clemons/directory.js';
import fineArts from '../src/floorplans/fine-arts/directory.js';
import harrisonSmall from '../src/floorplans/harrison-small/directory.js';
import music from '../src/floorplans/music/directory.js';
import shannon from '../src/floorplans/shannon/directory.js';
import { floorplanTiming } from '../src/components/uvalib-floorplan/UvalibFloorplan.js';
import type {
  FloorplanCallNumberDetail,
  FloorplanData,
  UvalibFloorplan,
} from '../src/components/uvalib-floorplan/UvalibFloorplan.js';

const root = (el: Element): ParentNode => el.shadowRoot ?? el;

const data = (): FloorplanData => ({
  building: 'Test Library',
  floors: [
    {
      id: 'first',
      label: 'First Floor',
      shortName: 'First floor',
      level: 1,
      locations: [
        { id: 'entry', name: 'Main Entrance', kind: 'entrance', x: 500, y: 560, isEntrance: true },
        {
          id: 'stacks',
          name: 'Social Sciences Stacks',
          kind: 'stacks',
          x: 200,
          y: 220,
          box: [120, 140, 160, 120],
          callNumbers: [{ from: 'HQ 1', to: 'HQ 2044', label: 'Family' }],
        },
        { id: 'printer', name: 'Printer', kind: 'resource', x: 760, y: 220 },
        { id: 'desk', name: 'Help Desk', kind: 'service', x: 900, y: 80 },
      ],
    },
    {
      id: 'second',
      label: 'Second Floor',
      shortName: 'Second floor',
      level: 2,
      locations: [
        {
          id: 'room',
          name: 'Group Study Room 214',
          kind: 'room',
          roomNumber: '214',
          x: 780,
          y: 220,
        },
      ],
    },
  ],
  routes: [
    {
      id: 'tour',
      label: 'Highlights',
      stops: [
        { floorId: 'first', locationId: 'entry', title: 'Lobby', instruction: 'Start.' },
        { floorId: 'second', locationId: 'room', title: 'Rooms', instruction: 'Upstairs.' },
      ],
    },
  ],
});

const NAMES: FloorplanModuleName[] = ['routing', 'callNumber', 'sentences'];
const original = { ...floorplanModules.import } as Record<string, () => Promise<unknown>>;
let calls: FloorplanModuleName[] = [];
let releases: Array<() => void> = [];

/** Every loader waits for release(); calls records which were asked for. */
function holdLoaders(): void {
  resetFloorplanModules();
  calls = [];
  releases = [];
  let open!: () => void;
  const gate = new Promise<void>((r) => (open = r));
  releases.push(open);
  for (const name of NAMES) {
    (floorplanModules.import as Record<string, () => Promise<unknown>>)[name] = () => {
      calls.push(name);
      return gate.then(() => original[name]!());
    };
  }
}
const release = () => releases.forEach((r) => r());

/** A connected element that has rendered, without waiting for its lazy code (fixture() would). */
async function mount(setup: (el: UvalibFloorplan) => void): Promise<UvalibFloorplan> {
  const el = document.createElement('uvalib-floorplan') as UvalibFloorplan;
  setup(el);
  document.body.append(el);
  await nextFrame();
  await nextFrame();
  return el;
}

/** Records the element's events of one type. */
function record<T>(el: Element, type: string): T[] {
  const out: T[] = [];
  el.addEventListener(type, (e) => out.push((e as CustomEvent<T>).detail));
  return out;
}

describe('uvalib-floorplan lazy parts', () => {
  beforeEach(holdLoaders);
  afterEach(() => {
    release();
    Object.assign(floorplanModules.import, original);
    document.querySelectorAll('uvalib-floorplan').forEach((el) => el.remove());
  });

  it('loads none of them for a plan, and each as it is about to be used', async () => {
    const el = await fixture<UvalibFloorplan>('<uvalib-floorplan></uvalib-floorplan>');
    el.data = data();
    await el.updateComplete;
    await nextFrame();
    expect(calls).to.deep.equal([]);
    // The search may take a call number: its code loads as the field gets focus.
    root(el).querySelector<HTMLInputElement>('.fp-search-input')!.focus();
    expect([...calls].sort()).to.deep.equal(['callNumber', 'sentences']);
    // The Directions tab: routing.
    const tab = [...root(el).querySelectorAll<HTMLElement>('.fp-tab-btn')].find((t) =>
      /directions/i.test(t.textContent ?? ''),
    )!;
    tab.click();
    await nextFrame();
    expect([...calls].sort()).to.deep.equal(['callNumber', 'routing', 'sentences']);
  });

  it('Directions arriving late: the route and its one event come when the code does', async () => {
    const el = await mount((e) => (e.data = data()));
    const routes = record<{ route: unknown }>(el, 'uvalib-floorplan-route');
    expect(el.showDirections('entry', 'printer')).to.equal(null);
    await nextFrame();
    expect(routes).to.have.length(0);
    expect(root(el).querySelector('.fp-route-line')).to.equal(null);
    release();
    await el.updateComplete;
    expect(routes).to.have.length(1);
    expect(routes[0]!.route).to.not.equal(null);
    expect(root(el).querySelector('.fp-route-line')).to.not.equal(null);
    // Now it is here: synchronous, as before.
    expect(el.showDirections('entry', 'desk')).to.not.equal(null);
    expect(routes).to.have.length(2);
  });

  it('a tour asked for before the code, then cleared, never starts', async () => {
    const el = await mount((e) => (e.data = data()));
    const routes = record<{ route: unknown }>(el, 'uvalib-floorplan-route');
    expect(el.showTour('tour')).to.equal(null);
    el.clearRoute();
    release();
    await el.updateComplete;
    expect(routes).to.deep.equal([{ route: null }]);
    expect(root(el).querySelector('.fp-steps')).to.equal(null);
  });

  it('call-number arriving late: the plan waits, then opens the shelf with the same event', async () => {
    const el = await mount((e) => {
      e.data = data();
      e.setAttribute('call-number', 'HQ 796 .S5');
    });
    const events = record<FloorplanCallNumberDetail>(el, 'uvalib-floorplan-call-number');
    // As while the library's data loads: the loading card, busy.
    const card = root(el).querySelector('.fp-card')!;
    expect(card.getAttribute('aria-busy')).to.equal('true');
    expect(root(el).querySelector('.fp-shell')).to.equal(null);
    expect(events).to.have.length(0);
    release();
    await el.updateComplete;
    expect(el.selected).to.equal('stacks');
    expect(el.floor).to.equal('first');
    expect(root(el).querySelector('.fp-shell')).to.not.equal(null);
    // Same detail as the lookup made with its code already here.
    const warm = await fixture<UvalibFloorplan>('<uvalib-floorplan></uvalib-floorplan>');
    warm.data = data();
    await warm.updateComplete;
    const again = record<FloorplanCallNumberDetail>(warm, 'uvalib-floorplan-call-number');
    warm.findCallNumber('HQ 796 .S5');
    expect(again).to.have.length(1);
    expect(events).to.deep.equal(again);
    expect(events[0]!.sentence).to.equal(
      'HQ 796 .S5 is on the first floor of Test Library, in Social Sciences Stacks.',
    );
  });

  it('findCallNumber() before the code: shown, with every event in order, when it arrives', async () => {
    const el = await mount((e) => (e.data = data()));
    const events = record<FloorplanCallNumberDetail>(el, 'uvalib-floorplan-call-number');
    const selects = record<{ location: { id: string }; matchedRange?: { from: string } }>(
      el,
      'uvalib-floorplan-select',
    );
    expect(el.findCallNumber('HQ 796')).to.deep.equal([]);
    expect(el.findCallNumber('ZZ 1')).to.deep.equal([]);
    expect(el.findCallNumber('HQ 800')).to.deep.equal([]);
    // The plan stays on screen meanwhile.
    expect(root(el).querySelector('.fp-shell')).to.not.equal(null);
    expect(events).to.have.length(0);
    release();
    await el.updateComplete;
    expect(events.map((d) => `${d.callNumber}:${d.status}`)).to.deep.equal([
      'HQ 796:found',
      'ZZ 1:not-found',
      'HQ 800:found',
    ]);
    expect(events.every((d) => d.sentence)).to.equal(true);
    expect(selects.map((d) => `${d.location.id}:${d.matchedRange?.from}`)).to.deep.equal([
      'stacks:HQ 1',
      'stacks:HQ 1',
    ]);
    expect(el.selected).to.equal('stacks');
    expect(el.findCallNumber('HQ 796')[0]!.location.id).to.equal('stacks');
  });

  it('a call number typed in the search before the code: its banner, and Enter, when it arrives', async () => {
    const el = await mount((e) => (e.data = data()));
    const selects = record<{ location: { id: string }; matchedRange?: { from: string } }>(
      el,
      'uvalib-floorplan-select',
    );
    const events = record<FloorplanCallNumberDetail>(el, 'uvalib-floorplan-call-number');
    const input = root(el).querySelector<HTMLInputElement>('.fp-search-input')!;
    input.value = 'hq 796';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await el.updateComplete; // (only the prefetch: updateComplete does not wait for it)
    expect(root(el).querySelector('.fp-callout')).to.equal(null);
    input.form!.requestSubmit();
    await nextFrame();
    expect(selects).to.have.length(0);
    release();
    await el.updateComplete;
    expect(root(el).querySelector('.fp-callout')!.textContent).to.contain('Social Sciences Stacks');
    expect(events.map((d) => d.status)).to.deep.equal(['found']);
    expect(selects.map((d) => `${d.location.id}:${d.matchedRange?.from}`)).to.deep.equal([
      'stacks:HQ 1',
    ]);
  });

  for (const how of ['rejects', 'throws'] as const)
    it(`a lookup chunk that fails to load (${how}): the plan stops waiting, and is not asked for in a loop`, async () => {
      const errors: unknown[] = [];
      const error = console.error;
      console.error = (...args: unknown[]) => errors.push(args);
      try {
        floorplanModules.import.callNumber = () => {
          calls.push('callNumber');
          // (throws: as a one-file build that inlined the script too early, `__VITE_PRELOAD__`.)
          if (how === 'throws') throw new ReferenceError('__VITE_PRELOAD__ is not defined');
          return Promise.reject(new Error('offline'));
        };
        const el = await mount((e) => {
          e.data = data();
          e.setAttribute('call-number', 'HQ 796');
        });
        release();
        await el.updateComplete;
        for (let i = 0; i < 5; i++) await nextFrame();
        expect(root(el).querySelector('.fp-shell')).to.not.equal(null);
        expect(calls.filter((c) => c === 'callNumber')).to.have.length(1);
        expect(errors.length).to.be.greaterThan(0);
      } finally {
        console.error = error;
      }
    });

  it('a cold findCallNumber() then a cleared search: the clear stays, no lookup fires', async () => {
    const el = await mount((e) => (e.data = data()));
    const events = record<FloorplanCallNumberDetail>(el, 'uvalib-floorplan-call-number');
    el.findCallNumber('HQ 796');
    await nextFrame();
    el.callNumber = '';
    el.query = '';
    await nextFrame();
    release();
    await el.updateComplete;
    expect(events).to.have.length(0);
    expect(el.callNumber).to.equal('');
    expect(el.selected).to.equal('');
  });

  it('after a failed chunk, a new call number tries it again', async () => {
    const error = console.error;
    console.error = () => {};
    try {
      let fail = true;
      const load = original.callNumber! as typeof floorplanModules.import.callNumber;
      floorplanModules.import.callNumber = () => {
        calls.push('callNumber');
        return fail ? Promise.reject(new Error('offline')) : load();
      };
      const el = await mount((e) => {
        e.data = data();
        e.answer = true;
        e.setAttribute('call-number', 'ZZ 1');
      });
      release();
      await el.updateComplete;
      fail = false;
      const events = record<FloorplanCallNumberDetail>(el, 'uvalib-floorplan-call-number');
      el.setAttribute('call-number', 'HQ 796');
      await el.updateComplete;
      expect(calls.filter((c) => c === 'callNumber')).to.have.length(2);
      expect(events.map((d) => d.status)).to.deep.equal(['found']);
      expect(root(el).querySelector('.fp-answer-text')!.textContent).to.contain('HQ 796');
    } finally {
      console.error = error;
    }
  });

  it('a call number typed before its code is said once the code arrives', async () => {
    floorplanTiming.analytics = 20;
    try {
      const el = await mount((e) => (e.data = data()));
      const input = root(el).querySelector<HTMLInputElement>('.fp-search-input')!;
      input.value = 'hq 796';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 60));
      const live = () => root(el).querySelector('[aria-live="polite"]')!.textContent!.trim();
      expect(live()).to.equal('');
      release();
      await el.updateComplete;
      // (The sentence says the call number as it was typed.)
      expect(live()).to.equal(
        'hq 796 is on the first floor of Test Library, in Social Sciences Stacks.',
      );
    } finally {
      floorplanTiming.analytics = 1000;
    }
  });

  for (const size of ['normal', 'small'] as const) {
    it(`the answer view (${size}) holds its room while its sentence loads, then draws once`, async () => {
      const shifts: number[] = [];
      const supported = PerformanceObserver.supportedEntryTypes?.includes('layout-shift');
      const po = supported
        ? new PerformanceObserver((list) => {
            for (const e of list.getEntries() as Array<PerformanceEntry & { value: number }>)
              shifts.push(e.value);
          })
        : null;
      po?.observe({ type: 'layout-shift' });
      const el = await mount((e) => {
        e.data = data();
        e.answer = true;
        e.answerSize = size;
        e.selected = 'room';
        e.style.display = 'block';
        e.style.width = '320px';
      });
      // Waiting: the loading card's reserve (as while a library loads), and no partial answer.
      const card = root(el).querySelector<HTMLElement>('.fp-card.is-answer-loading')!;
      expect(card).to.not.equal(null);
      expect(card.getAttribute('aria-busy')).to.equal('true');
      expect(card.getBoundingClientRect().height).to.be.greaterThan(100);
      expect(root(el).querySelector('.fp-answer-text')).to.equal(null);
      expect(calls).to.deep.equal(['sentences']);
      release();
      await el.updateComplete;
      await nextFrame();
      const text = root(el).querySelector<HTMLElement>('.fp-answer-text')!;
      expect(text.textContent).to.equal(
        'Group Study Room 214 (room 214) is on the second floor of Test Library.',
      );
      // Drawn once: nothing in it moves in the frames after.
      const where = () =>
        [...root(el).querySelectorAll<HTMLElement>('.fp-answer-text, .fp-viewport, .fp-btn')].map(
          (n) => JSON.stringify(n.getBoundingClientRect()),
        );
      const first = where();
      await nextFrame();
      await nextFrame();
      expect(where()).to.deep.equal(first);
      await new Promise((r) => setTimeout(r, 50));
      po?.disconnect();
      expect(shifts.reduce((a, b) => a + b, 0)).to.equal(0);
      expect(calls).to.not.include('routing');
    });
  }
});

describe("the component's floorPhrase", () => {
  it("says every synced floor as catalog.js's floorPhrase does", () => {
    const floors = [brown, clemons, fineArts, harrisonSmall, music, shannon].flatMap(
      (l) => (l as FloorplanData).floors,
    );
    expect(floors.length).to.be.greaterThan(10);
    const odd = [
      { label: 'First Floor', shortName: '' },
      { label: '  Mezzanine ', shortName: undefined },
      { label: 'Georges Student Center', shortName: 'second floor (Georges Student Center)' },
      { label: 'Level 3', shortName: 3 as unknown as string },
      { label: '', shortName: '  ground floor ' },
    ];
    for (const f of [...floors, ...odd])
      expect(componentFloorPhrase(f), f.label).to.equal(floorPhrase(f));
  });
});
