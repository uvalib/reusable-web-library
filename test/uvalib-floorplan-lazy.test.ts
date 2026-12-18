// <uvalib-floorplan>'s lazy routing (src/components/uvalib-floorplan/lazy.ts): Directions and
// tours load routing.ts on first use. Here the loader is held at a gate, so the chunk arrives
// late, and released by the test: what the element shows and fires meanwhile, and that it does
// the same as before once the code is here.
import { expect, fixture, nextFrame } from '@open-wc/testing';
import '../src/components/uvalib-floorplan/uvalib-floorplan.js';
import {
  floorplanRouting,
  resetFloorplanRouting,
} from '../src/components/uvalib-floorplan/lazy.js';
import type {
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
      level: 1,
      locations: [
        { id: 'entry', name: 'Main Entrance', kind: 'entrance', x: 500, y: 560, isEntrance: true },
        { id: 'printer', name: 'Printer', kind: 'resource', x: 760, y: 220 },
        { id: 'desk', name: 'Help Desk', kind: 'service', x: 900, y: 80 },
      ],
    },
    {
      id: 'second',
      label: 'Second Floor',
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

const original = floorplanRouting.import;
let calls = 0;
let release: () => void = () => {};

/** The loader waits for release(); calls counts the loads asked for. */
function holdLoader(): void {
  resetFloorplanRouting();
  calls = 0;
  const gate = new Promise<void>((r) => (release = r));
  floorplanRouting.import = () => {
    calls += 1;
    return gate.then(original);
  };
}

/** A connected element that has rendered, without waiting for the routing code. */
async function mount(setup: (el: UvalibFloorplan) => void): Promise<UvalibFloorplan> {
  const el = document.createElement('uvalib-floorplan') as UvalibFloorplan;
  setup(el);
  document.body.append(el);
  await nextFrame();
  await nextFrame();
  return el;
}

function record<T>(el: Element, type: string): T[] {
  const out: T[] = [];
  el.addEventListener(type, (e) => out.push((e as CustomEvent<T>).detail));
  return out;
}

describe('uvalib-floorplan lazy routing', () => {
  beforeEach(holdLoader);
  afterEach(() => {
    release();
    floorplanRouting.import = original;
    document.querySelectorAll('uvalib-floorplan').forEach((el) => el.remove());
  });

  it('is not loaded for a plan, a call number or the answer view; Directions loads it', async () => {
    const el = await fixture<UvalibFloorplan>(
      '<uvalib-floorplan call-number="HQ 796"></uvalib-floorplan>',
    );
    el.data = data();
    await el.updateComplete;
    el.answer = true;
    el.selected = 'room';
    await el.updateComplete;
    el.answer = false;
    await el.updateComplete;
    await nextFrame();
    expect(calls).to.equal(0);
    const tab = [...root(el).querySelectorAll<HTMLElement>('.fp-tab-btn')].find((t) =>
      /directions/i.test(t.textContent ?? ''),
    )!;
    tab.click();
    await nextFrame();
    expect(calls).to.equal(1);
  });

  it('a small summary in a compact App frame: loaded once its closed companion panel opens', async () => {
    const busyness = { library: { level: 'busy' as const, updated: new Date().toISOString() } };
    // This element's own loads (an element from another test may load the shared code too).
    const counted = (small: boolean) => {
      const loads = { n: 0 };
      const ready = mount((e) => {
        const x = e as unknown as { prefetchRouting: () => Promise<void> };
        const own = x.prefetchRouting.bind(e);
        x.prefetchRouting = () => {
          loads.n += 1;
          return own();
        };
        for (const a of ['compact', 'hide-directory', 'hide-search']) e.setAttribute(a, '');
        if (small) e.setAttribute('busyness-size', 'small');
        e.busyness = busyness;
        e.data = data();
      });
      return { loads, ready };
    };
    // Without busyness-size="small", hide-directory shows Directions at once: it loads.
    const plain = counted(false);
    await plain.ready;
    expect(plain.loads.n).to.be.above(0);
    const small = counted(true);
    const el = await small.ready;
    const panel = root(el).querySelector<HTMLDetailsElement>('.fp-compact-panel')!;
    expect(panel.open).to.equal(false);
    await nextFrame();
    expect(small.loads.n).to.equal(0);
    panel.querySelector<HTMLElement>('summary')!.click();
    await nextFrame();
    await nextFrame();
    expect(panel.open).to.equal(true);
    expect(small.loads.n).to.be.above(0);
  });

  it('a small summary in a compact App frame: a route opens the companion panel; clearing it keeps it open', async () => {
    release();
    const el = await mount((e) => {
      for (const a of ['compact', 'hide-directory', 'hide-search']) e.setAttribute(a, '');
      e.setAttribute('busyness-size', 'small');
      e.busyness = { library: { level: 'busy', updated: new Date().toISOString() } };
      e.data = data();
    });
    const panel = root(el).querySelector<HTMLDetailsElement>('.fp-compact-panel')!;
    expect(panel.open).to.equal(false);
    el.showDirections('entry', 'printer');
    await el.updateComplete;
    expect(root(el).querySelector('.fp-route-line')).to.not.equal(null);
    expect(panel.open).to.equal(true);
    // Focus in the panel, then the route cleared: the panel stays open, focus stays in it.
    panel.querySelector<HTMLElement>('.fp-tab-btn')!.focus();
    el.clearRoute();
    await el.updateComplete;
    await nextFrame();
    expect(panel.open).to.equal(true);
    const active = (root(el) as Document | ShadowRoot).activeElement ?? document.activeElement;
    expect(panel.contains(active)).to.equal(true);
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

  it('the route is computed from the endpoints as they are when the code lands', async () => {
    const el = await mount((e) => (e.data = data()));
    const routes = record<{ route: { fromId?: string; toId?: string } }>(
      el,
      'uvalib-floorplan-route',
    );
    el.showDirections('entry', 'printer');
    el.showDirections('desk', 'room');
    release();
    await el.updateComplete;
    expect(routes).to.have.length(1);
    expect(routes[0]!.route).to.include({ fromId: 'desk', toId: 'room' });
  });

  it('an unknown start asked for before the code: no route, as when it is here', async () => {
    const el = await mount(() => {});
    const routes = record<{ route: unknown }>(el, 'uvalib-floorplan-route');
    el.data = data();
    expect(el.showDirections('nope', 'printer')).to.equal(null);
    release();
    await el.updateComplete;
    expect(routes).to.deep.equal([{ route: null }]);
    expect(root(el).querySelector('.fp-route-line')).to.equal(null);
  });

  it('the destination cleared while a route waits: one empty route event, no route', async () => {
    const el = await mount((e) => (e.data = data()));
    const routes = record<{ route: unknown }>(el, 'uvalib-floorplan-route');
    el.showDirections('entry', 'printer');
    await nextFrame();
    await nextFrame();
    const to = root(el).querySelector<HTMLSelectElement>('select[id$="-to"]')!;
    to.value = '';
    to.dispatchEvent(new Event('change'));
    release();
    await el.updateComplete;
    expect(routes).to.deep.equal([{ route: null }]);
    expect(root(el).querySelector('.fp-route-line')).to.equal(null);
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

  it('a tour arriving late starts at its first stop, with one route event', async () => {
    const el = await mount((e) => (e.data = data()));
    const routes = record<{ route: unknown }>(el, 'uvalib-floorplan-route');
    el.showTour('tour');
    el.accessibleRoute = true;
    await nextFrame();
    release();
    await el.updateComplete;
    expect(routes).to.have.length(1);
    expect(el.selected).to.equal('entry');
    expect(root(el).querySelector('.fp-steps')).to.not.equal(null);
  });

  for (const how of ['rejects', 'throws'] as const)
    it(`a routing chunk that fails to load (${how}): logged, no route, a later request retries`, async () => {
      const errors: unknown[] = [];
      const error = console.error;
      console.error = (...args: unknown[]) => errors.push(args);
      try {
        let fail = true;
        floorplanRouting.import = () => {
          calls += 1;
          // (throws: as a one-file build that inlined the script too early, `__VITE_PRELOAD__`.)
          if (fail && how === 'throws') throw new ReferenceError('__VITE_PRELOAD__ is not defined');
          return fail ? Promise.reject(new Error('offline')) : original();
        };
        const el = await mount((e) => (e.data = data()));
        const routes = record<{ route: unknown }>(el, 'uvalib-floorplan-route');
        expect(el.showDirections('entry', 'printer')).to.equal(null);
        await el.updateComplete;
        for (let i = 0; i < 5; i++) await nextFrame();
        expect(calls).to.equal(1);
        expect(routes).to.have.length(0);
        expect(errors.length).to.be.greaterThan(0);
        fail = false;
        el.showDirections('entry', 'printer');
        await el.updateComplete;
        expect(calls).to.equal(2);
        expect(routes).to.have.length(1);
      } finally {
        console.error = error;
      }
    });
});
