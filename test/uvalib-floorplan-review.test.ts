// Review fixes for <uvalib-floorplan>: map targets and keyboard, headings and focus, forced
// colours, no-style, 320px, App frames (no fetches, images), events, data validation and the
// cost of panning a large plan. Each case failed before its fix.
import { expect, fixture, waitUntil } from '@open-wc/testing';
import { emulateMedia, sendKeys, sendMouse, setViewport } from '@web/test-runner-commands';
import '../src/components/uvalib-floorplan/uvalib-floorplan.js';
import { TAB } from './helpers/engine.js';
import type {
  FloorplanData,
  UvalibFloorplan,
} from '../src/components/uvalib-floorplan/UvalibFloorplan.js';

/** A 44px target, allowing the float rounding of a transformed box. */
const PIN_MIN = 44 - 0.01;

const MODES = ['shadow', 'light'] as const;
const attr = (mode: (typeof MODES)[number]) => (mode === 'light' ? 'no-shadow-dom' : '');
const root = (el: Element): ParentNode => el.shadowRoot ?? el;
const active = (el: Element): Element | null =>
  (el.shadowRoot ? el.shadowRoot.activeElement : document.activeElement) ?? null;

const PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAEUlEQVR4AWP4z8Dwn4Hh/38AD/kD/dtv74kAAAAASUVORK5CYII=';

const data = (): FloorplanData => ({
  building: 'Test Library',
  floors: [
    {
      id: 'first',
      label: 'First Floor',
      shortLabel: '1st',
      level: 1,
      image: PNG,
      imageAlt: 'Ground plan with the lobby at the south',
      locations: [
        { id: 'entry', name: 'Main Entrance', kind: 'entrance', x: 500, y: 560, isEntrance: true },
        {
          id: 'stacks',
          name: 'Social Sciences Stacks',
          kind: 'stacks',
          x: 200,
          y: 220,
          box: [120, 140, 160, 120],
          mapLabel: 'Stacks H–J',
          callNumbers: [{ from: 'HQ 1', to: 'HQ 2044', label: 'Family' }],
        },
        { id: 'printer', name: 'Printer', kind: 'resource', x: 760, y: 220 },
        { id: 'desk', name: 'Help Desk', kind: 'service', x: 900, y: 80 },
        { id: 'elev1', name: 'Elevator', kind: 'elevator', x: 420, y: 340, accessible: true },
      ],
    },
    {
      id: 'second',
      label: 'Second Floor',
      shortLabel: '2nd',
      level: 2,
      locations: [
        {
          id: 'room',
          name: 'Group Study Room 214',
          kind: 'room',
          roomNumber: '214',
          x: 780,
          y: 220,
          href: 'https://cal.lib.virginia.edu/spaces',
        },
        { id: 'elev2', name: 'Elevator', kind: 'elevator', x: 420, y: 340, accessible: true },
        { id: 'stairs2', name: 'Stairs', kind: 'stairs', x: 580, y: 340 },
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

async function make(html = '<uvalib-floorplan label="Test Library"></uvalib-floorplan>') {
  const el = await fixture<UvalibFloorplan>(html);
  el.data = data();
  await el.updateComplete;
  await new Promise((r) => requestAnimationFrame(r));
  return el;
}

const pins = (el: Element) => [...root(el).querySelectorAll<HTMLElement>('.fp-pin')];

describe('uvalib-floorplan review: map targets and keyboard', function () {
  this.timeout(10000);
  afterEach(async () => {
    await setViewport({ width: 900, height: 700 });
    await emulateMedia({ forcedColors: 'none' });
  });

  for (const mode of MODES) {
    it(`place buttons are 44px at 320px, one tab stop, arrow keys between them (${mode})`, async () => {
      await setViewport({ width: 320, height: 700 });
      const el = await make(
        `<uvalib-floorplan ${attr(mode)} label="Test Library"></uvalib-floorplan>`,
      );
      const all = pins(el);
      expect(all.length).to.equal(5);
      for (const p of all) {
        const r = p.getBoundingClientRect();
        // 44px, less float rounding: positioned by transform, WebKit measured 43.99997.
        expect(r.width, p.getAttribute('aria-label')!).to.be.at.least(PIN_MIN);
        expect(r.height).to.be.at.least(PIN_MIN);
      }
      // The pins are HTML buttons over the SVG, which is one image (named with its description).
      const svgEl = root(el).querySelector('.fp-viewport svg')!;
      expect(svgEl.getAttribute('role')).to.equal('img');
      expect(svgEl.getAttribute('aria-label')).to.include('Ground plan with the lobby');
      expect(all.every((p) => p.localName === 'button' && !p.closest('svg'))).to.equal(true);

      expect(all.filter((p) => p.tabIndex === 0).length).to.equal(1);
      const first = all.find((p) => p.tabIndex === 0)!;
      first.focus();
      await sendKeys({ press: 'ArrowRight' });
      const now = active(el) as HTMLElement;
      expect(now.classList.contains('fp-pin')).to.equal(true);
      expect(now === first).to.equal(false);
      expect(now.tabIndex).to.equal(0);
      expect(first.tabIndex).to.equal(-1);
    });
  }

  it('a real click on a footprint selects it', async () => {
    const el = await make();
    const rect = root(el).querySelector('.fp-zone rect')!.getBoundingClientRect();
    // A corner of the footprint, away from its place button.
    await sendMouse({
      type: 'click',
      position: [Math.round(rect.left + 6), Math.round(rect.top + 6)],
    });
    await el.updateComplete;
    expect(el.selected).to.equal('stacks');
  });

  it('takes dimmed and zoomed-out-of-view places out of the tab order', async () => {
    const el = await make();
    el.query = 'printer';
    await el.updateComplete;
    await new Promise((r) => requestAnimationFrame(r));
    const dimmed = pins(el).filter((p) => p.dataset.loc !== 'printer');
    expect(dimmed.every((p) => (p as HTMLButtonElement).disabled && p.tabIndex === -1)).to.equal(
      true,
    );
    el.query = '';
    await el.updateComplete;
    // Zoomed in on the centre: the help desk in the far corner is out of view.
    el.zoomIn();
    el.zoomIn();
    el.zoomIn();
    await el.updateComplete;
    const desk = pins(el).find((p) => p.dataset.loc === 'desk')!;
    expect(desk.hidden).to.equal(true);
  });

  it('draws focus rings inside the stage and its control groups', async () => {
    const el = await make();
    const zoomIn = root(el).querySelector<HTMLButtonElement>('button[aria-label="Zoom in"]')!;
    const zoomOut = root(el).querySelector<HTMLButtonElement>('button[aria-label="Zoom out"]')!;
    zoomIn.click();
    zoomIn.focus();
    await sendKeys({ press: TAB });
    expect(active(el) === zoomOut).to.equal(true);
    expect(getComputedStyle(zoomOut).outlineOffset).to.equal('-3px');
    // Arrow keys move between place buttons: keyboard focus, drawn inside the button.
    const pin = pins(el).find((p) => p.tabIndex === 0)!;
    pin.focus();
    await sendKeys({ press: 'ArrowRight' });
    const next = active(el) as HTMLElement;
    expect(next.classList.contains('fp-pin')).to.equal(true);
    expect(getComputedStyle(next).outlineOffset).to.equal('-3px');
  });

  it('moves focus to the Details heading, one level below its own', async () => {
    const el = await make(
      '<uvalib-floorplan label="Test Library" heading-level="4"></uvalib-floorplan>',
    );
    root(el).querySelector<HTMLButtonElement>('.fp-dir-btn')!.click();
    await el.updateComplete;
    await el.updateComplete;
    const heading = active(el)!;
    expect(heading.classList.contains('fp-card-title')).to.equal(true);
    expect(heading.getAttribute('role')).to.equal('heading');
    expect(heading.getAttribute('aria-level')).to.equal('5');
  });

  it('shows the pressed floor by more than colour, and the tour badge in forced colours', async () => {
    const el = await make();
    const pressed = root(el).querySelector('.fp-floor-btn[aria-pressed="true"]')!;
    expect(getComputedStyle(pressed).textDecorationLine).to.include('underline');

    await emulateMedia({ forcedColors: 'active' });
    if (!matchMedia('(forced-colors: active)').matches) return; // not emulated in this engine
    el.showTour('tour');
    await el.updateComplete;
    const probe = document.createElement('div');
    probe.style.color = 'Highlight';
    document.body.append(probe);
    const highlight = getComputedStyle(probe).color;
    probe.style.color = 'HighlightText';
    const highlightText = getComputedStyle(probe).color;
    probe.remove();
    const badge = root(el).querySelector('.fp-stop-badge')!;
    const text = root(el).querySelector('.fp-stop-text')!;
    expect(getComputedStyle(badge).fill).to.equal(highlight);
    expect(getComputedStyle(text).fill).to.equal(highlightText);
  });

  for (const mode of MODES) {
    it(`no-style keeps the route line and the pins (${mode})`, async () => {
      const el = await make(
        `<uvalib-floorplan ${attr(mode)} no-style label="Test Library"></uvalib-floorplan>`,
      );
      el.showDirections('entry', 'printer');
      await el.updateComplete;
      const line = root(el).querySelector('.fp-route-line')!;
      const cs = getComputedStyle(line);
      expect(cs.fill).to.equal('none');
      expect(cs.strokeWidth).to.equal('4.5px');
      expect(cs.stroke).to.not.equal('none');
      const dot = root(el).querySelector('.fp-pin-dot')!;
      expect(getComputedStyle(dot).borderRadius).to.equal('50%');
    });
  }

  it('wraps long labels at 320px', async () => {
    await setViewport({ width: 320, height: 700 });
    const el = await fixture<UvalibFloorplan>(
      '<uvalib-floorplan label="Test Library"></uvalib-floorplan>',
    );
    const d = data();
    d.floors[0]!.shortLabel = 'Lowerlevelmezzaninenorthwestreadingroomwing';
    d.floors[1]!.locations[0]!.actionLabel = 'Reservethisgroupstudyroomforyourwholeclass';
    d.floors[1]!.locations[0]!.name = 'Thegroupstudyroomwithaverylongunbrokenname';
    el.data = d;
    el.locate('room');
    await el.updateComplete;
    const host = el.getBoundingClientRect();
    for (const sel of ['.fp-floor-btn', '.fp-action-link', '.fp-card-title']) {
      for (const node of root(el).querySelectorAll(sel)) {
        expect(node.getBoundingClientRect().right, sel).to.be.at.most(host.right + 0.5);
      }
    }
  });
});

describe('uvalib-floorplan review: App frames', function () {
  this.timeout(10000);
  const realFetch = window.fetch;
  afterEach(() => {
    window.fetch = realFetch;
    document.documentElement.removeAttribute('data-uva-embedded');
  });

  it('fetches no src in an embedded view', async () => {
    let calls = 0;
    window.fetch = (() => {
      calls += 1;
      return new Promise(() => {});
    }) as typeof fetch;
    document.documentElement.setAttribute('data-uva-embedded', '');
    const el = await fixture<UvalibFloorplan>(
      '<uvalib-floorplan src="/floorplan.json" label="Embedded"></uvalib-floorplan>',
    );
    await el.updateComplete;
    expect(calls).to.equal(0);
  });

  it('aborts a load in flight when no-fetch is set', async () => {
    let signal: AbortSignal | undefined;
    window.fetch = ((_url: string, init?: RequestInit) => {
      signal = init?.signal ?? undefined;
      return new Promise(() => {});
    }) as typeof fetch;
    const el = await fixture<UvalibFloorplan>(
      '<uvalib-floorplan src="/floorplan.json" label="Loading"></uvalib-floorplan>',
    );
    await waitUntil(() => signal);
    el.noFetch = true;
    await el.updateComplete;
    expect(signal!.aborted).to.equal(true);
  });

  it('shows a load error for nested entries that are not objects', async () => {
    const el = await fixture<UvalibFloorplan>('<uvalib-floorplan label="Bad"></uvalib-floorplan>');
    el.data = {
      floors: [{ id: 'f', label: 'F', nodes: [null as never], locations: [] }],
    };
    await el.updateComplete;
    expect(root(el).querySelector('.fp-error')!.textContent).to.include('must be objects');
  });

  it('shows a load error for src data that is not a floorplan', async () => {
    window.fetch = (() =>
      Promise.resolve(new Response('{"rooms": []}', { status: 200 }))) as typeof fetch;
    const el = await fixture<UvalibFloorplan>(
      '<uvalib-floorplan src="/floorplan.json" label="Broken"></uvalib-floorplan>',
    );
    await waitUntil(() => root(el).querySelector('.fp-error'));
    expect(root(el).querySelector('.fp-error')!.textContent).to.include('no floors list');
  });

  it('draws only data: raster or same-origin backdrops, and only data: ones when fetching is off', async () => {
    const image = async (src: string, html = '<uvalib-floorplan label="I"></uvalib-floorplan>') => {
      const el = await fixture<UvalibFloorplan>(html);
      const d = data();
      d.floors[0]!.image = src;
      el.data = d;
      await el.updateComplete;
      return root(el).querySelector('.fp-viewport svg image')?.getAttribute('href') ?? null;
    };
    expect(await image(PNG)).to.equal(PNG);
    expect(
      await image('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg"/>'),
    ).to.equal(null);
    expect(await image('https://example.org/plan.png')).to.equal(null);
    expect(await image('/plans/first.svg')).to.equal(null);
    expect(await image('/plans/first.png')).to.equal(`${location.origin}/plans/first.png`);
    expect(
      await image('/plans/first.png', '<uvalib-floorplan no-fetch label="I"></uvalib-floorplan>'),
    ).to.equal(null);
    document.documentElement.setAttribute('data-uva-embedded', '');
    expect(await image('/plans/first.png')).to.equal(null);
    expect(await image(PNG)).to.equal(PNG);
  });
});

describe('uvalib-floorplan review: events', function () {
  this.timeout(10000);

  it('fires floor-change and select from search, locate, directions and tours', async () => {
    const el = await make();
    const log: string[] = [];
    el.addEventListener('uvalib-floorplan-floor-change', (e) =>
      log.push(`floor:${(e as CustomEvent).detail.floorId}`),
    );
    el.addEventListener('uvalib-floorplan-select', (e) => {
      const d = (e as CustomEvent).detail;
      log.push(`select:${d.location.id}${d.matchedRange ? `:${d.matchedRange.from}` : ''}`);
    });

    el.locate('room');
    await el.updateComplete;
    expect(log.splice(0)).to.deep.equal(['floor:second', 'select:room']);

    el.findCallNumber('HQ 2044 .S55');
    await el.updateComplete;
    expect(log.splice(0)).to.deep.equal(['floor:first', 'select:stacks:HQ 1']);

    el.showDirections('room', 'printer');
    await el.updateComplete;
    expect(log.splice(0)).to.deep.equal(['floor:second']);

    el.showTour('tour');
    await el.updateComplete;
    expect(log.splice(0)).to.deep.equal(['floor:first', 'select:entry']);
    // The tour's first stop is selected, and its steps stay on screen.
    expect(root(el).querySelector('.fp-steps')).to.not.equal(null);

    // Enter in the search box commits a call number: its shelf is chosen.
    el.selectFloor('second');
    await el.updateComplete;
    log.length = 0;
    const input = root(el).querySelector<HTMLInputElement>('.fp-search-input')!;
    input.value = 'hq 796';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await el.updateComplete;
    input.form!.requestSubmit();
    await el.updateComplete;
    expect(log.splice(0)).to.deep.equal(['floor:first', 'select:stacks:HQ 1']);
  });

  it('sends one route event when showDirections() changes the step-free setting', async () => {
    const el = await make();
    let n = 0;
    el.addEventListener('uvalib-floorplan-route', () => (n += 1));
    el.showDirections('entry', 'printer', { accessibleOnly: true });
    await el.updateComplete;
    expect(n).to.equal(1);
  });

  it('routes tours step-free with accessible-route, and recomputes when it changes', async () => {
    const el = await make();
    const routes: { accessible: boolean }[] = [];
    el.addEventListener('uvalib-floorplan-route', (e) =>
      routes.push((e as CustomEvent).detail.route),
    );
    el.showTour('tour');
    await el.updateComplete;
    expect(routes.at(-1)!.accessible).to.equal(false);
    el.accessibleRoute = true;
    await el.updateComplete;
    expect(routes.at(-1)!.accessible).to.equal(true);
  });
});

describe('uvalib-floorplan review: a large plan', function () {
  this.timeout(20000);

  it('pans, zooms and hovers without re-rendering the floor', async () => {
    const locations = Array.from({ length: 1200 }, (_, i) => ({
      id: `l${i}`,
      name: `Carrel ${i}`,
      kind: 'space' as const,
      x: 20 + (i % 40) * 24,
      y: 20 + Math.floor(i / 40) * 20,
    }));
    const architecture = Array.from({ length: 1200 }, (_, i) => ({
      box: [10 + (i % 40) * 24, 10 + Math.floor(i / 40) * 20, 20, 16] as [
        number,
        number,
        number,
        number,
      ],
      role: 'block' as const,
    }));
    const el = await fixture<UvalibFloorplan>('<uvalib-floorplan label="Big"></uvalib-floorplan>');
    el.data = {
      floors: [{ id: 'f', label: 'Floor', width: 1000, height: 640, architecture, locations }],
    };
    await el.updateComplete;

    const spy = el as unknown as { renderSvg: (...a: unknown[]) => unknown };
    const original = spy.renderSvg;
    let calls = 0;
    spy.renderSvg = function (this: unknown, ...a: unknown[]) {
      calls += 1;
      return original.apply(this, a);
    };
    const svgEl = root(el).querySelector('.fp-viewport svg')!;
    const viewport = root(el).querySelector<HTMLElement>('.fp-viewport')!;
    const before = svgEl.getAttribute('viewBox');
    const t0 = performance.now();
    root(el).querySelector<HTMLButtonElement>('button[aria-label="Zoom in"]')!.click();
    await el.updateComplete;
    for (let i = 0; i < 20; i++) {
      viewport.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      await el.updateComplete;
    }
    pins(el)[5]!.dispatchEvent(new PointerEvent('pointerenter'));
    await el.updateComplete;
    const elapsed = performance.now() - t0;
    expect(calls, 'floor re-rendered').to.equal(0);
    expect(svgEl.getAttribute('viewBox')).to.not.equal(before);
    expect(pins(el)[5]!.classList.contains('is-hover')).to.equal(true);
    // 22 view changes on a 2,400-shape floor: a few ms each, not a full render each.
    expect(elapsed).to.be.below(1500);
  });
});
