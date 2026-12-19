// <uvalib-floorplan library="…"> while its library loads: the full view holds the room the plan
// will take (renderLoadingPlan(): a hidden copy of the plan's boxes sized from the library's
// shape), so nothing below it moves when the data arrives after the first paint; the
// --uvalib-floorplan-min-height property; and the loading state's accessibility.
import { expect, fixture, fixtureCleanup, html, waitUntil } from '@open-wc/testing';
import { emulateMedia, setViewport } from '@web/test-runner-commands';
import '../src/components/uvalib-floorplan/uvalib-floorplan.js';
import {
  floorplanLoader,
  type UvalibFloorplan,
} from '../src/components/uvalib-floorplan/UvalibFloorplan.js';
import { LIBRARY_SHAPES } from '../src/components/uvalib-floorplan/shapes.js';
import { expectNoAxeViolations } from './helpers/axe.js';
import { inDarkMode } from './helpers/dark.js';

const MODES = ['shadow', 'light'] as const;
const root = (el: Element): ParentNode => el.shadowRoot ?? el;
const frames = () =>
  new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null))));
const height = (el: Element) => el.getBoundingClientRect().height;

/**
 * The package's own modules, each held back until release(): the plan arrives after the
 * first paint, as on a slow page. (A blob: module shares the page's origin, so it can wait on a
 * promise of the page and then re-export the source module.)
 */
let release: () => void = () => {};
const saved = floorplanLoader.resolve;
function holdLoads(): void {
  const w = window as unknown as { __fpHold?: Promise<void> };
  w.__fpHold = new Promise<void>((r) => (release = r));
  floorplanLoader.resolve = (name) =>
    URL.createObjectURL(
      new Blob(
        [
          // The index (libraries="all") has named exports; a library and a floor, a default.
          `await window.__fpHold;\nexport ${name === 'index' ? '*' : '{ default }'} from '${location.origin}/src/floorplans/${name}.ts';`,
        ],
        { type: 'text/javascript' },
      ),
    );
}

async function loading(markup: string, set: Partial<UvalibFloorplan> = {}) {
  holdLoads();
  const el = await fixture<UvalibFloorplan>(markup);
  Object.assign(el, set);
  await el.updateComplete;
  await frames();
  return el;
}

async function arrive(el: UvalibFloorplan) {
  release();
  await waitUntil(() => !root(el).querySelector('.fp-shell.is-loading'), 'the plan arrived', {
    timeout: 10000,
  });
  await el.updateComplete;
  await frames();
}

/** Within 1% or 2px, whichever is more. */
const near = (a: number, b: number) => Math.abs(a - b) <= Math.max(2, b * 0.01);

const ago = (minutes: number) => new Date(Date.now() - minutes * 60000).toISOString();
/** The playground's floorplan-libcal-clemons example: availability and busyness as it sets them. */
const PRESET = {
  availability: { 15080: 'available', 15082: 'busy', 15084: 'closed', 19357: 'available' },
  busyness: {
    library: { level: 'busy', percent: 68, updated: ago(4), source: 'the entrance counters' },
    floors: {
      'first-floor': { level: 'a-little-busy', updated: ago(4) },
      'georges-student-center': { level: 'very-busy', percent: 90, updated: ago(4) },
    },
    spaces: { 15080: { level: 'very-busy', updated: ago(3), comparison: 'busier' } },
  },
} as unknown as Partial<UvalibFloorplan>;

const CASES: [string, Partial<UvalibFloorplan>?][] = [
  ['library="clemons"'],
  ['library="clemons" hide-search'],
  ['library="clemons" hide-directory'],
  ['library="clemons" compact'],
  ['library="clemons" view="overview"'],
  ['library="clemons" view="floor"'],
  ['library="clemons" floor="georges-student-center" view="floor"', PRESET],
  ['library="clemons" view="overview"', PRESET],
  ['library="shannon" view="floor" hide-floor-buttons'],
  ['library="shannon" libraries="all" call-number="PS3545 .I345" hide-floor-buttons'],
  // A busy-now App (the floorplan-app-answer example's last plan): the library's reading only.
  [
    'library="shannon" view="floor" compact hide-directory hide-search busyness-size="small"',
    {
      busyness: PRESET.busyness && { library: PRESET.busyness.library },
    } as Partial<UvalibFloorplan>,
  ],
  ...Object.keys(LIBRARY_SHAPES).map((slug): [string] => [`library="${slug}"`]),
  // The Directions panel's "On this floor" list (desks, entrances, exhibitions).
  ['library="fine-arts" hide-directory'],
  ['library="harrison-small" hide-directory compact'],
  ['library="shannon" view="floor" floor="second-floor" hide-directory'],
  // A long name in the busyness box, and in the map's library list.
  ['library="brown"', { busyness: PRESET.busyness && { library: PRESET.busyness.library } }],
  ['library="brown" libraries="all" hide-floor-buttons'],
  ['library="brown" libraries="all" view="floor" hide-floor-buttons'],
];

describe('uvalib-floorplan while its library loads', function () {
  this.timeout(60000);
  afterEach(async () => {
    release();
    floorplanLoader.resolve = saved;
    await setViewport({ width: 900, height: 700 });
    await emulateMedia({ forcedColors: 'none' });
  });

  for (const width of [1280, 412]) {
    it(`holds the plan's height at ${width}px (each case, before and after the data arrives)`, async () => {
      await setViewport({ width, height: 900 });
      const off: string[] = [];
      for (const [attrs, set] of CASES) {
        const el = await loading(`<uvalib-floorplan ${attrs}></uvalib-floorplan>`, set);
        expect(root(el).querySelector('.fp-shell.is-loading'), attrs).to.not.equal(null);
        const before = height(el);
        await arrive(el);
        const after = height(el);
        if (!near(before, after)) off.push(`${attrs}: ${before} loading, ${after} loaded`);
      }
      expect(off).to.deep.equal([]);
    });
  }

  it('--uvalib-floorplan-min-height: held while loading (when more than the plan), not after', async () => {
    await setViewport({ width: 1280, height: 900 });
    const el = await loading(
      '<uvalib-floorplan library="clemons" style="--uvalib-floorplan-min-height: 1500px"></uvalib-floorplan>',
    );
    expect(height(el)).to.equal(1500);
    await arrive(el);
    expect(near(height(el), 992.5)).to.equal(true, `${height(el)}`);
    // Less than the plan: the plan's own room is held.
    const small = await loading(
      '<uvalib-floorplan library="clemons" style="--uvalib-floorplan-min-height: 200px"></uvalib-floorplan>',
    );
    const before = height(small);
    await arrive(small);
    expect(near(before, height(small))).to.equal(true, `${before} / ${height(small)}`);
  });

  it('moves nothing after it (layout-shift entries, Chromium)', async function () {
    if (!PerformanceObserver.supportedEntryTypes.includes('layout-shift')) this.skip();
    for (const [width, attrs] of [
      [1280, 'library="clemons" floor="georges-student-center" view="floor"'],
      [412, 'library="clemons" view="floor"'],
    ] as const) {
      // Tall enough that what follows the plan is on screen (a shift off screen scores nothing).
      fixtureCleanup();
      await setViewport({ width, height: 2400 });
      holdLoads();
      const wrap = await fixture<HTMLElement>(html`<div></div>`);
      wrap.innerHTML = `<uvalib-floorplan ${attrs}></uvalib-floorplan><p id="after">After the plan.</p>`;
      const el = wrap.querySelector<UvalibFloorplan>('uvalib-floorplan')!;
      Object.assign(el, PRESET);
      await el.updateComplete;
      await frames();
      const after = wrap.querySelector('#after')!;
      const top = after.getBoundingClientRect().top;
      expect(top, 'on screen').to.be.below(2400);
      let cls = 0;
      const po = new PerformanceObserver((list) => {
        for (const e of list.getEntries()) cls += (e as unknown as { value: number }).value;
      });
      po.observe({ type: 'layout-shift' });
      await arrive(el);
      await new Promise((r) => setTimeout(r, 300));
      await frames();
      po.disconnect();
      expect(cls, `${width}px: ${attrs}`).to.be.below(0.01);
      expect(Math.abs(after.getBoundingClientRect().top - top), `${width}px`).to.be.at.most(2);
    }
  });

  for (const mode of MODES) {
    describe(`${mode} DOM`, () => {
      const attr = mode === 'light' ? 'no-shadow-dom' : '';

      it('is busy, says it is loading, and nothing in its copy of the plan is focusable', async () => {
        await setViewport({ width: 1280, height: 900 });
        const el = await loading(
          `<uvalib-floorplan ${attr} library="clemons"></uvalib-floorplan>`,
          PRESET,
        );
        const shell = root(el).querySelector<HTMLElement>('.fp-shell.is-loading')!;
        expect(shell.getAttribute('aria-busy')).to.equal('true');
        const note = shell.querySelector<HTMLElement>('.fp-loading-note')!;
        expect(note.textContent!.trim()).to.equal('Loading the floor plans…');
        expect(note.closest('[aria-hidden], [inert]')).to.equal(null);
        expect(getComputedStyle(note).visibility).to.equal('visible');
        const copy = shell.querySelector<HTMLElement>('.fp-skeleton')!;
        expect(copy.getAttribute('aria-hidden')).to.equal('true');
        expect(copy.inert).to.equal(true);
        // No words of the plan in its text (they are drawn from attributes): the status, and
        // only the busyness given (the library's box, the floors' badges, the key).
        const said = shell.textContent!.replace(/\s+/g, ' ');
        for (const words of [
          'First Floor - Clemons',
          'Georges Student Center',
          'Study spaces',
          '3D Stack',
        ])
          expect(said).to.not.include(words);
        // Nothing takes focus, by script or Tab order.
        const outside = document.createElement('button');
        outside.textContent = 'Before';
        el.before(outside);
        for (const n of copy.querySelectorAll<HTMLElement>('*')) {
          outside.focus();
          n.focus?.();
          const active = (el.shadowRoot ?? document).activeElement;
          expect(active === n || copy.contains(active), n.outerHTML.slice(0, 80)).to.equal(false);
        }
        outside.remove();
        // Nor scrolls: the directory's room is a plain fill.
        for (const n of copy.querySelectorAll<HTMLElement>('*')) {
          expect(
            n.scrollHeight > n.clientHeight + 1 &&
              /auto|scroll/.test(getComputedStyle(n).overflowY),
          ).to.equal(false);
        }
        await expectNoAxeViolations(el);
        await inDarkMode(() => expectNoAxeViolations(el));
        await emulateMedia({ forcedColors: 'active' });
        await expectNoAxeViolations(el);
        await emulateMedia({ forcedColors: 'none' });
        await arrive(el);
        expect(root(el).querySelector('.fp-skeleton')).to.equal(null);
        expect(root(el).querySelector('.fp-shell')!.getAttribute('aria-busy')).to.equal('false');
        expect(root(el).textContent).to.not.include('Loading the floor plans');
      });

      it('with hide-floor-buttons, no library picker while loading either (the map bar has it)', async () => {
        const el = await loading(
          `<uvalib-floorplan ${attr} library="shannon" libraries="clemons shannon" view="floor" hide-floor-buttons></uvalib-floorplan>`,
        );
        expect(root(el).querySelector('.fp-libraries')).to.equal(null);
        await arrive(el);
        expect(root(el).querySelector('.fp-libraries')).to.equal(null);
      });

      it('the answer views keep their own room, not the full plan’s', async () => {
        await setViewport({ width: 320, height: 900 });
        const el = await loading(
          `<uvalib-floorplan ${attr} library="shannon" answer call-number="PR6029.R8 N63 1982"></uvalib-floorplan>`,
        );
        expect(root(el).querySelector('.fp-card.is-answer-loading')).to.not.equal(null);
        expect(root(el).querySelector('.fp-skeleton')).to.equal(null);
        const small = await loading(
          `<uvalib-floorplan ${attr} library="shannon" answer answer-size="small" call-number="B105 .A1"></uvalib-floorplan>`,
        );
        expect(root(small).querySelector('.fp-card.is-answer-loading.is-small')).to.not.equal(null);
      });
    });
  }
});
