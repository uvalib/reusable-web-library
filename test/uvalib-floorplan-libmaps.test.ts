// <uvalib-floorplan> with the Library's floor plans synced from LibCal LibMaps (floorplans/*.js):
// the library picker and `library`, LibCal's drawings drawn inline (and refused when unsafe),
// availability, booking links, call numbers on the real Shannon data, and no guessed routes.
import { expect, fixture, waitUntil } from '@open-wc/testing';
import { emulateMedia, sendKeys, setViewport } from '@web/test-runner-commands';
import '../src/components/uvalib-floorplan/uvalib-floorplan.js';
import {
  buildDrawing,
  floorplanLoader,
  type UvalibFloorplan,
} from '../src/components/uvalib-floorplan/UvalibFloorplan.js';
import { locateCallNumber } from '../src/components/uvalib-floorplan/call-number.js';
import type { LibmapsLibrary } from '../src/components/uvalib-floorplan/types.js';
import clemons from '../src/floorplans/clemons.js';
import shannon from '../src/floorplans/shannon.js';
import shannonDirectory from '../src/floorplans/shannon/directory.js';
import shannonFourth from '../src/floorplans/shannon/fourth-floor.js';
import musicFirst from '../src/floorplans/music/first-floor.js';
import { withDrawings } from '../src/floorplans/index.js';
import { expectNoAxeViolations } from './helpers/axe.js';
import { inDarkMode } from './helpers/dark.js';
import { recordAnalytics } from './helpers/analytics.js';
import { loadFloorplanCode } from './helpers/floorplan-code.js';

// The element with its lazy code here, as findCallNumber()'s matches are read at once.
before(loadFloorplanCode);

/** A 44px target, allowing the float rounding of a transformed box. */
const PIN_MIN = 44 - 0.01;

const MODES = ['shadow', 'light'] as const;
const attr = (mode: (typeof MODES)[number]) => (mode === 'light' ? 'no-shadow-dom' : '');
const root = (el: Element): ParentNode => el.shadowRoot ?? el;
const text = (n: ParentNode | Element | null | undefined) =>
  (n?.textContent ?? '').replace(/\s+/g, ' ').trim();
const tracked = (rec: ReturnType<typeof recordAnalytics>) =>
  rec.of('uvalib-analytics-event').map((d) => d.event as unknown[]);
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
const tab = (el: Element, name: string) =>
  [...root(el).querySelectorAll<HTMLButtonElement>('.fp-tab-btn')].find((b) =>
    text(b).startsWith(name),
  )!;

describe('uvalib-floorplan with LibCal LibMaps data', function () {
  this.timeout(20000);
  afterEach(async () => {
    await setViewport({ width: 900, height: 700 });
    await emulateMedia({ forcedColors: 'none' });
    document.documentElement.removeAttribute('data-uva-embedded');
  });

  for (const mode of MODES) {
    describe(mode, () => {
      it('draws the floor from LibCal’s drawing, with every hotspot a 44px place button', async () => {
        await setViewport({ width: 320, height: 700 });
        const el = await make(`<uvalib-floorplan ${attr(mode)}></uvalib-floorplan>`, {
          data: shannon,
          floor: 'fourth-floor',
        });
        const drawing = root(el).querySelector('.fp-viewport svg .fp-drawing')!;
        expect(drawing, 'drawing').to.not.equal(null);
        expect(drawing.getAttribute('aria-hidden')).to.equal('true');
        // (Shapes that cannot touch are one path since issue #96: 88 on this floor.)
        expect(drawing.querySelectorAll('path, rect, line').length).to.be.above(50);
        // Hotspot shapes are kept by name, never as ids (they repeat on every floor).
        expect(drawing.querySelector('[data-shape="e-col4b-04-shannon"]')).to.not.equal(null);
        expect(drawing.querySelectorAll('[id]').length).to.equal(0);
        const floor = shannon.floors.find((f) => f.id === 'fourth-floor')!;
        const pins = [...root(el).querySelectorAll<HTMLButtonElement>('.fp-pin')];
        expect(pins.length).to.equal(floor.locations.length);
        for (const p of pins.filter((b) => !b.hidden)) {
          const r = p.getBoundingClientRect();
          // 44px, less float rounding: positioned by transform, WebKit measured 43.99997.
          expect(r.width).to.be.at.least(PIN_MIN);
          expect(r.height).to.be.at.least(PIN_MIN);
        }
        expect(pins.filter((p) => p.tabIndex === 0).length).to.equal(1);
        // Nothing sideways at 320px.
        expect(el.scrollWidth).to.be.at.most(el.clientWidth + 1);
        await expectNoAxeViolations(el);
        await inDarkMode(() => expectNoAxeViolations(el));
      });

      it('the 3D overview and the floor view draw every floor with no clashing ids', async () => {
        const el = await make(
          `<uvalib-floorplan ${attr(mode)} view="overview"></uvalib-floorplan>`,
          {
            data: shannon,
          },
        );
        expect(root(el).querySelectorAll('.fp-stack-row .fp-drawing').length).to.equal(5);
        const ids = [...root(el).querySelectorAll('[id]')].map((n) => n.id);
        expect(new Set(ids).size).to.equal(ids.length);
        await expectNoAxeViolations(el);
      });

      it('details: name, kind, category, description and links; never LibCal’s ids', async () => {
        const space = spaces(clemons)[0]!;
        const el = await make(
          `<uvalib-floorplan ${attr(mode)} book-href="https://cal.lib.virginia.edu/space/{id}"></uvalib-floorplan>`,
          { data: clemons },
        );
        el.locate(space.id);
        await el.updateComplete;
        const card = root(el).querySelector('.fp-card')!;
        expect(text(card)).to.include(space.name);
        expect(text(card)).to.include('Study space');
        expect(text(card)).to.include(space.libcal!.category!);
        expect(text(card)).to.not.include(String(space.libcal!.id));
        expect(text(card)).to.not.match(/Step-free accessible|Stairs only/);
        // One link to the booking page (the space's own link goes to the same address).
        const links = [...card.querySelectorAll('a')];
        expect(links.map((a) => text(a))).to.deep.equal(['Book this space']);
        expect(links[0]!.getAttribute('href')).to.equal(
          `https://cal.lib.virginia.edu/space/${space.libcal!.id}`,
        );
        const nav = new Promise<CustomEvent>((r) =>
          el.addEventListener(
            'uvalib-floorplan-navigate',
            (e) => {
              e.preventDefault();
              r(e as CustomEvent);
            },
            { once: true },
          ),
        );
        links[0]!.click();
        expect((await nav).detail.href).to.include(String(space.libcal!.id));
        // No guessed route: no Directions to here.
        expect(text(card)).to.not.include('Directions to here');
      });

      it('availability: words, a glyph and a pattern per state, a key, and Available now only', async () => {
        // Five rooms on Clemons' second floor (the Georges Student Center).
        const [a, b, c, d, e] = spaces(clemons).filter((l) => l.id.startsWith('space-15'));
        const availability = {
          [a!.libcal!.id]: 'available',
          [b!.libcal!.id]: 'busy',
          [c!.libcal!.id]: 'closed',
          [d!.libcal!.id]: 'unknown',
          [e!.libcal!.id]: 'nonsense',
        } as Record<string, 'available'>;
        const el = await make(`<uvalib-floorplan ${attr(mode)}></uvalib-floorplan>`, {
          data: clemons,
          availability,
          floor: 'georges-student-center',
        });
        const pin = (id: string) =>
          root(el).querySelector<HTMLButtonElement>(`.fp-pin[data-loc="${id}"]`)!;
        expect(pin(a!.id).getAttribute('aria-label')).to.include('Available');
        expect(pin(b!.id).getAttribute('aria-label')).to.include('Booked');
        expect(pin(a!.id).querySelector('.fp-avail-badge.avail-available svg')).to.not.equal(null);
        expect(pin(c!.id).querySelector('.fp-avail-badge.avail-closed svg')).to.not.equal(null);
        // A pattern on the map for each state but available (whose map is left clear).
        for (const st of ['busy', 'closed', 'unknown'])
          expect(root(el).querySelector(`.fp-avail-fill.avail-${st}`), st).to.not.equal(null);
        expect(root(el).querySelector('.fp-avail-fill.avail-available')).to.equal(null);
        // The key says what each glyph means.
        const key = root(el).querySelector('.fp-legend')!;
        expect([...key.querySelectorAll('li')].map((li) => text(li))).to.deep.equal([
          'Available',
          'Booked',
          'Closed',
          'Availability unknown',
        ]);
        expect(key.querySelectorAll('li svg').length).to.equal(4);
        // The directory and details say it in words, with the glyph.
        const dir = text(root(el).querySelector('.fp-directory'));
        for (const word of ['Available', 'Booked', 'Closed', 'Availability unknown'])
          expect(dir).to.include(word);
        el.locate(b!.id);
        await el.updateComplete;
        expect(text(root(el).querySelector('.fp-card .fp-avail'))).to.equal('Booked');
        // An invalid value is no availability.
        el.locate(e!.id);
        await el.updateComplete;
        expect(root(el).querySelector('.fp-card .fp-avail')).to.equal(null);
        await expectNoAxeViolations(el);
        await inDarkMode(() => expectNoAxeViolations(el));

        // Available now only: only the available space is listed.
        const chip = [...root(el).querySelectorAll<HTMLButtonElement>('.fp-chip')].find((x) =>
          text(x).includes('Available now only'),
        )!;
        chip.click();
        await el.updateComplete;
        expect(el.availableOnly).to.equal(true);
        expect(chip.getAttribute('aria-pressed')).to.equal('true');
        tab(el, 'Spaces').click();
        await el.updateComplete;
        const names = [...root(el).querySelectorAll('.fp-dir-name')].map((n) => text(n));
        expect(names).to.deep.equal([a!.name]);

        // A function works too; requestUpdate('availability') re-reads it.
        let state: 'busy' | 'available' = 'busy';
        el.availableOnly = false;
        el.availability = (id) => (id === a!.libcal!.id ? state : undefined);
        el.locate(a!.id);
        await el.updateComplete;
        expect(text(root(el).querySelector('.fp-card .fp-avail'))).to.equal('Booked');
        state = 'available';
        el.requestUpdate('availability');
        await el.updateComplete;
        expect(text(root(el).querySelector('.fp-card .fp-avail'))).to.equal('Available');
      });

      it('availability stays in words and glyphs in forced colours', async () => {
        const [a] = spaces(clemons);
        const floor = clemons.floors.find((f) => f.locations.includes(a!))!;
        const el = await make(`<uvalib-floorplan ${attr(mode)}></uvalib-floorplan>`, {
          data: clemons,
          floor: floor.id,
          availability: { [a!.libcal!.id]: 'closed' },
        });
        await emulateMedia({ forcedColors: 'active' });
        if (!matchMedia('(forced-colors: active)').matches) return; // not emulated here
        const badge = root(el).querySelector<HTMLElement>(
          `.fp-pin[data-loc="${a!.id}"] .fp-avail-badge`,
        )!;
        const cs = getComputedStyle(badge);
        expect(cs.borderTopStyle).to.equal('solid');
        expect(cs.color).to.not.equal(cs.backgroundColor);
        expect(badge.querySelector('svg path')).to.not.equal(null);
      });

      it('call numbers on Shannon: found, on a floor whose stack is not mapped, not found', async () => {
        const el = await make(`<uvalib-floorplan ${attr(mode)}></uvalib-floorplan>`, {
          data: shannon,
        });
        const results: Record<string, unknown>[] = [];
        el.addEventListener('uvalib-floorplan-call-number', (e) =>
          results.push((e as CustomEvent).detail),
        );
        const live = () => text(root(el).querySelector('[aria-live="polite"]'));

        el.findCallNumber('PR6071 .N8 Q40 2015');
        await el.updateComplete;
        expect(el.floor).to.equal('fourth-floor');
        expect(el.selected).to.equal('stack-15816');
        // One sentence for the visitor, the same in the event (#98).
        const found =
          'PR6071 .N8 Q40 2015 is on the fourth floor of Shannon Library, in Fourth Floor East Center.';
        expect(live()).to.equal(found);
        expect(root(el).querySelector('.fp-footprint.is-selected')).to.not.equal(null);
        expect(results.at(-1)).to.include({
          status: 'found',
          libcalId: 15816,
          floorId: 'fourth-floor',
          sentence: found,
        });

        el.findCallNumber('PS3545 .I345');
        await el.updateComplete;
        expect(el.floor).to.equal('fifth-floor');
        expect(el.selected).to.equal('');
        const notMapped =
          "PS3545 .I345 is on the fifth floor of Shannon Library, in Fifth Floor West Central South. The floor plan doesn't mark that shelf.";
        expect(live()).to.equal(notMapped);
        expect(text(root(el).querySelector('.fp-callout'))).to.include("doesn't mark that shelf");
        expect(results.at(-1)).to.include({
          status: 'not-mapped',
          floorId: 'fifth-floor',
          sentence: notMapped,
        });

        el.findCallNumber('B 105');
        await el.updateComplete;
        // Not found: the desk the data names (Shannon's main desk, on the fourth floor).
        const notFound =
          "The floor plans don't show where B 105 is shelved. Ask at the service and information desk on the fourth floor of Shannon Library.";
        expect(live()).to.equal(notFound);
        expect(text(root(el).querySelector('.fp-callout'))).to.include(notFound);
        expect(results.at(-1)).to.include({ status: 'not-found', sentence: notFound });

        el.findCallNumber('Ask at desk');
        await el.updateComplete;
        expect(results.at(-1)).to.include({
          status: 'invalid',
          sentence:
            "“Ask at desk” isn't a call number the floor plans can look up. Ask at the service and information desk on the fourth floor of Shannon Library.",
        });
        await expectNoAxeViolations(el);
      });

      it('the call-number attribute opens the floor before any visitor action', async () => {
        const el = await make(
          `<uvalib-floorplan ${attr(mode)} call-number="PS3545 .I345"></uvalib-floorplan>`,
          { data: shannon },
        );
        expect(el.floor).to.equal('fifth-floor');
        expect(text(root(el).querySelector('.fp-callout'))).to.include(
          'Fifth Floor West Central South',
        );
      });

      it('describes the floor instead of drawing a guessed route', async () => {
        const el = await make(`<uvalib-floorplan ${attr(mode)}></uvalib-floorplan>`, {
          data: shannon,
        });
        el.locate('stack-15816');
        await el.updateComplete;
        tab(el, 'Directions').click();
        await el.updateComplete;
        const panel = text(root(el).querySelector('.fp-panel'));
        expect(panel).to.include(
          'Fourth Floor East Center is on the fourth floor of Shannon Library: 4 of 5 floors, counting from the lowest.',
        );
        expect(panel).to.include("step-free routes can't be shown here");
        expect(root(el).querySelector('.fp-panel select')).to.equal(null);
        expect(root(el).querySelector('.fp-route-line')).to.equal(null);
        await expectNoAxeViolations(el);
      });

      it('a picker of the libraries given, then the 3D stack, then a floor', async () => {
        await setViewport({ width: 320, height: 700 });
        const el = await make(
          `<uvalib-floorplan ${attr(mode)} library="shannon"></uvalib-floorplan>`,
          {
            libraries: [clemons, shannon],
          },
        );
        const rec = recordAnalytics();
        const picker = () => [...root(el).querySelectorAll<HTMLButtonElement>('.fp-library-btn')];
        expect(picker().map((b) => text(b))).to.deep.equal([clemons.building, shannon.building]);
        expect(picker().map((b) => b.getAttribute('aria-pressed'))).to.deep.equal([
          'false',
          'true',
        ]);
        expect(root(el).querySelector('.fp-libraries')!.getAttribute('aria-label')).to.equal(
          'Libraries',
        );
        for (const b of picker()) expect(b.getBoundingClientRect().height).to.be.at.least(44);
        expect(el.view).to.equal('overview');
        const changed = new Promise<CustomEvent>((r) =>
          el.addEventListener('uvalib-floorplan-library-change', (e) => r(e as CustomEvent), {
            once: true,
          }),
        );
        picker()[0]!.focus();
        await sendKeys({ press: 'Enter' });
        expect((await changed).detail.slug).to.equal('clemons');
        await el.updateComplete;
        expect(el.library).to.equal('clemons');
        expect(el.view).to.equal('overview');
        expect(text(root(el).querySelector('.fp-stage-3d'))).to.include(clemons.floors[0]!.label);
        expect(tracked(rec).at(-1)).to.deep.equal(['uvalib-floorplan', 'library', 'picker', 1]);
        rec.restore();
        await expectNoAxeViolations(el);
      });
    });
  }

  it('in an embedded view, a library that is not in the page is named, never imported', async () => {
    document.documentElement.setAttribute('data-uva-embedded', '');
    const saved = floorplanLoader.resolve;
    let asked = 0;
    floorplanLoader.resolve = (name) => {
      asked += 1;
      return `/src/floorplans/${name}.ts`;
    };
    try {
      const el = await make('<uvalib-floorplan library="music"></uvalib-floorplan>');
      expect(text(root(el).querySelector('[role="alert"]'))).to.include(
        'are not in this page: give them as data (import @uvalib/web-components/floorplans/music.js)',
      );
      expect(asked).to.equal(0);
      // Given as data, it is used with no import.
      el.libraries = [shannon];
      el.library = 'shannon';
      await el.updateComplete;
      expect(root(el).querySelector('[role="alert"]')).to.equal(null);
      expect(asked).to.equal(0);
    } finally {
      floorplanLoader.resolve = saved;
    }
  });

  it('on a page, library="…" imports the package’s own module (and refuses a bad name)', async () => {
    const saved = floorplanLoader.resolve;
    // A module that is not a library stands for one that fails (no request leaves the page).
    floorplanLoader.resolve = (name) =>
      name === 'nowhere/directory'
        ? 'data:text/javascript,export default 1'
        : `/src/floorplans/${name}.ts`;
    try {
      const el = await make('<uvalib-floorplan library="music"></uvalib-floorplan>');
      await waitUntil(() => text(root(el)).includes('Music'), 'music loaded', { timeout: 5000 });
      expect(el.view).to.equal('overview');
      expect(el.floor).to.equal('lower-level');
      // A call number with a library still loading is looked up once it arrives.
      const later = await make(
        '<uvalib-floorplan library="shannon" call-number="PR6071 .N8 Q40 2015"></uvalib-floorplan>',
      );
      await waitUntil(() => later.selected === 'stack-15816', 'found', { timeout: 5000 });
      expect(later.floor).to.equal('fourth-floor');
      el.library = '../../evil';
      await el.updateComplete;
      expect(text(root(el).querySelector('[role="alert"]'))).to.include('no library by that name');
      el.library = 'nowhere';
      await el.updateComplete;
      await waitUntil(() => text(root(el)).includes('could not be loaded'), '', { timeout: 5000 });
      // With no-fetch, nothing is imported.
      const quiet = await make('<uvalib-floorplan no-fetch library="clemons"></uvalib-floorplan>');
      expect(text(root(quiet).querySelector('[role="alert"]'))).to.include('not in this page');
    } finally {
      floorplanLoader.resolve = saved;
    }
  });

  it('on a page, a floor’s drawing is imported only when the floor is shown (issue #93)', async () => {
    const saved = floorplanLoader.resolve;
    const asked: string[] = [];
    floorplanLoader.resolve = (name) => {
      asked.push(name);
      return `/src/floorplans/${name}.ts`;
    };
    try {
      const el = await make(
        '<uvalib-floorplan library="shannon" view="floor" floor="fourth-floor"></uvalib-floorplan>',
      );
      await waitUntil(() => root(el).querySelector('.fp-viewport .fp-drawing'), 'drawn', {
        timeout: 5000,
      });
      expect(asked).to.deep.equal(['shannon/directory', 'shannon/fourth-floor']);
      expect(root(el).querySelector('.fp-drawing [data-shape="e-col4b-04-shannon"]')).to.not.equal(
        null,
      );
      // Another floor: its drawing, once; back again: nothing more.
      el.floor = 'third-floor';
      await waitUntil(() => asked.includes('shannon/third-floor'), 'third', { timeout: 5000 });
      el.floor = 'fourth-floor';
      await el.updateComplete;
      expect(asked.filter((n) => n === 'shannon/fourth-floor').length).to.equal(1);
      // The 3D overview shows every floor: each drawing is imported for it.
      el.view = 'overview';
      await waitUntil(() => asked.length === 6, 'all floors', { timeout: 5000 });
      expect([...asked].sort()).to.deep.equal(
        ['shannon/directory', ...shannonDirectory.floors.map((f) => `shannon/${f.id}`)].sort(),
      );
    } finally {
      floorplanLoader.resolve = saved;
    }
  });

  it('the all-in-one library draws every floor with no import and no warning', async () => {
    const saved = floorplanLoader.resolve;
    const warn = console.warn;
    const said: string[] = [];
    console.warn = (m: string) => said.push(m);
    let asked = 0;
    floorplanLoader.resolve = (name) => {
      asked += 1;
      return `/src/floorplans/${name}.ts`;
    };
    try {
      const el = await make('<uvalib-floorplan view="overview"></uvalib-floorplan>', {
        data: shannon,
      });
      expect(root(el).querySelectorAll('.fp-stack-row .fp-drawing').length).to.equal(5);
      el.view = 'floor';
      el.floor = 'third-floor';
      await el.updateComplete;
      expect(root(el).querySelector('.fp-viewport .fp-drawing')).to.not.equal(null);
      expect(asked).to.equal(0);
      expect(said).to.deep.equal([]);
    } finally {
      floorplanLoader.resolve = saved;
      console.warn = warn;
    }
  });

  it('in an embedded view, a floor without its drawing is drawn from its places, never imported', async () => {
    document.documentElement.setAttribute('data-uva-embedded', '');
    const saved = floorplanLoader.resolve;
    const warn = console.warn;
    const said: string[] = [];
    console.warn = (m: string) => said.push(m);
    let asked = 0;
    floorplanLoader.resolve = (name) => {
      asked += 1;
      return `/src/floorplans/${name}.ts`;
    };
    try {
      const el = await make('<uvalib-floorplan view="floor"></uvalib-floorplan>', {
        data: shannonDirectory,
        floor: 'third-floor',
      });
      expect(root(el).querySelector('.fp-drawing')).to.equal(null);
      const third = shannonDirectory.floors.find((f) => f.id === 'third-floor')!;
      expect(root(el).querySelectorAll('.fp-pin').length).to.equal(third.locations.length);
      expect(asked).to.equal(0);
      expect(said.join()).to.include(
        'import @uvalib/web-components/floorplans/shannon/third-floor.js and give withDrawings',
      );
      // The App gives the floors it shows: drawn, still with no import.
      el.data = withDrawings(shannonDirectory, shannonFourth);
      el.floor = 'fourth-floor';
      await el.updateComplete;
      expect(root(el).querySelector('.fp-viewport .fp-drawing')).to.not.equal(null);
      expect(asked).to.equal(0);
    } finally {
      floorplanLoader.resolve = saved;
      console.warn = warn;
    }
  });

  it('withDrawings returns a new library with those floors drawn, leaving others out', () => {
    const warn = console.warn;
    const said: string[] = [];
    console.warn = (m: string) => said.push(m);
    try {
      const lib = withDrawings(shannonDirectory, shannonFourth, musicFirst);
      expect(lib).to.not.equal(shannonDirectory);
      expect(lib.floors.find((f) => f.id === 'fourth-floor')!.svg).to.equal(shannonFourth.svg);
      expect(lib.floors.filter((f) => f.svg).length).to.equal(1);
      expect(shannonDirectory.floors.some((f) => f.svg)).to.equal(false);
      expect(said).to.deep.equal([
        'withDrawings: music/first-floor is not a floor of shannon: its drawing was left out.',
      ]);
    } finally {
      console.warn = warn;
    }
  });

  it('the picker keeps focus while the next library loads from the CDN, and says so', async () => {
    const saved = floorplanLoader.resolve;
    floorplanLoader.resolve = (name) => `/src/floorplans/${name}.ts`;
    try {
      const el = await make(
        '<uvalib-floorplan libraries="all" library="music"></uvalib-floorplan>',
      );
      await waitUntil(() => root(el).querySelectorAll('.fp-library-btn').length === 6, 'index', {
        timeout: 5000,
      });
      await waitUntil(() => el.view === 'overview', 'music', { timeout: 5000 });
      const btn = [...root(el).querySelectorAll<HTMLButtonElement>('.fp-library-btn')].find((b) =>
        text(b).startsWith('Brown'),
      )!;
      btn.focus();
      btn.click();
      await el.updateComplete;
      const focused = () =>
        (el.shadowRoot ? el.shadowRoot.activeElement : document.activeElement) === btn;
      expect(focused(), 'focus while loading').to.equal(true);
      expect(root(el).querySelector('.fp-shell')!.getAttribute('aria-busy')).to.equal('true');
      await waitUntil(() => text(root(el)).includes('Ground Floor'), 'brown', { timeout: 5000 });
      expect(focused(), 'focus once loaded').to.equal(true);
      expect(btn.getAttribute('aria-pressed')).to.equal('true');
      expect(text(root(el).querySelector('[aria-live="polite"]'))).to.match(/^Showing Brown/);
    } finally {
      floorplanLoader.resolve = saved;
    }
  });

  it('a collection is for its own call number; available-only needs availability', async () => {
    const el = await make('<uvalib-floorplan available-only></uvalib-floorplan>', {
      data: shannon,
    });
    // No availability given: nothing is hidden (and nothing on screen could undo it).
    expect(root(el).querySelectorAll('.fp-dir-btn').length).to.be.above(10);
    expect(
      el.findCallNumber('PN6728 .B3', { collection: 'Graphic Novels' })[0]!.location.name,
    ).to.equal('Graphic Novels West');
    expect(el.findCallNumber('PN6728 .B3')[0]!.location.name).to.equal(
      'Third Floor Southeast Stacks',
    );
    // Re-assigning the same library (a refresh) does not repeat the lookup.
    let fired = 0;
    el.addEventListener('uvalib-floorplan-call-number', () => (fired += 1));
    el.floor = 'first-floor';
    el.data = structuredClone(shannon);
    await el.updateComplete;
    expect(fired).to.equal(0);
    expect(el.floor).to.equal('first-floor');
  });

  it('the select event names the place’s kind and LibCal id', async () => {
    const el = await make('<uvalib-floorplan></uvalib-floorplan>', {
      data: clemons,
      availability: { [spaces(clemons)[0]!.libcal!.id]: 'busy' },
    });
    const space = spaces(clemons)[0]!;
    const got = new Promise<CustomEvent>((r) =>
      el.addEventListener('uvalib-floorplan-select', (e) => r(e as CustomEvent), { once: true }),
    );
    el.locate(space.id);
    const { detail } = await got;
    expect(detail.kind).to.equal('space');
    expect(detail.libcalId).to.equal(space.libcal!.id);
    expect(detail.libcalType).to.equal('space');
    expect(detail.availability).to.equal('busy');
  });

  it('analytics: available-only and a searched call number, numbers and fixed names only', async () => {
    const [a] = spaces(clemons);
    const el = await make('<uvalib-floorplan></uvalib-floorplan>', {
      data: shannon,
    });
    const rec = recordAnalytics();
    const input = root(el).querySelector<HTMLInputElement>('.fp-search-input')!;
    input.value = 'PS3545 .I345';
    input.dispatchEvent(new Event('input'));
    await el.updateComplete;
    const statuses: string[] = [];
    el.addEventListener('uvalib-floorplan-call-number', (e) =>
      statuses.push((e as CustomEvent).detail.status),
    );
    root(el).querySelector('form')!.requestSubmit();
    await el.updateComplete;
    expect(el.floor).to.equal('fifth-floor');
    expect(statuses).to.deep.equal(['not-mapped']);
    el.data = clemons;
    el.query = '';
    el.availability = { [a!.libcal!.id]: 'available' };
    await el.updateComplete;
    [...root(el).querySelectorAll<HTMLButtonElement>('.fp-chip')]
      .find((x) => text(x).includes('Available now only'))!
      .click();
    await el.updateComplete;
    const events = tracked(rec).filter((e) => e[1] !== 'filter' || e[2] !== 'search');
    expect(events).to.deep.equal([
      ['uvalib-floorplan', 'call-number', 'not-mapped', 0],
      ['uvalib-floorplan', 'filter', 'available', 1],
    ]);
    expect(JSON.stringify(rec.events)).to.not.match(/PS3545|Shannon|Clemons/);
    rec.restore();
  });
});

describe('floor drawings: the run-time check', () => {
  const ok =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect id="a" x="1" y="1" width="2" height="2" fill="#fff"/></svg>';

  it('rebuilds a clean drawing from the allowlist, ids as data-shape', () => {
    const g = buildDrawing(ok, document)!;
    expect(g.querySelector('rect')!.getAttribute('data-shape')).to.equal('a');
    expect(g.querySelector('rect')!.hasAttribute('id')).to.equal(false);
    const odd = buildDrawing(
      '<svg xmlns="http://www.w3.org/2000/svg"><text>Hi</text><rect tabindex="0" role="button" aria-label="x" fill="red;x" width="2"/></svg>',
      document,
    )!;
    expect(odd.querySelector('text')).to.equal(null);
    const rect = odd.querySelector('rect')!;
    expect([...rect.attributes].map((a) => a.name)).to.deep.equal(['width']);
  });

  const bad: [string, string][] = [
    ['a script', '<svg xmlns="http://www.w3.org/2000/svg"><script>window.__pwned=1</script></svg>'],
    [
      'a handler',
      '<svg xmlns="http://www.w3.org/2000/svg"><rect onload="window.__pwned=1"/></svg>',
    ],
    [
      'a foreign object',
      '<svg xmlns="http://www.w3.org/2000/svg"><foreignObject><div xmlns="http://www.w3.org/1999/xhtml">x</div></foreignObject></svg>',
    ],
    [
      'an image',
      '<svg xmlns="http://www.w3.org/2000/svg"><image href="https://example.org/x.png"/></svg>',
    ],
    [
      'a link',
      '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><a xlink:href="javascript:alert(1)"><rect/></a></svg>',
    ],
    ['a use', '<svg xmlns="http://www.w3.org/2000/svg"><use href="#x"/></svg>'],
    [
      'an outside url()',
      '<svg xmlns="http://www.w3.org/2000/svg"><rect fill="url(https://example.org/p.svg#a)"/></svg>',
    ],
    ['a local url()', '<svg xmlns="http://www.w3.org/2000/svg"><rect fill="url(#a)"/></svg>'],
    ['a style attribute', '<svg xmlns="http://www.w3.org/2000/svg"><rect style="fill:red"/></svg>'],
    [
      'a style sheet',
      '<svg xmlns="http://www.w3.org/2000/svg"><style>rect{fill:red}</style></svg>',
    ],
    [
      'an animation',
      '<svg xmlns="http://www.w3.org/2000/svg"><rect><set attributeName="fill" to="red"/></rect></svg>',
    ],
    [
      'an entity',
      '<!DOCTYPE svg [<!ENTITY a "aaaa">]><svg xmlns="http://www.w3.org/2000/svg"><rect/></svg>',
    ],
    ['broken markup', '<svg xmlns="http://www.w3.org/2000/svg"><rect></svg>'],
    ['HTML', '<div>not svg</div>'],
  ];
  for (const [what, markup] of bad) {
    it(`refuses a drawing with ${what}`, async () => {
      const warn = console.warn;
      const said: string[] = [];
      console.warn = (m: string) => said.push(m);
      try {
        expect(buildDrawing(markup, document)).to.equal(null);
      } finally {
        console.warn = warn;
      }
      expect(said[0]).to.match(/^uvalib-floorplan: a floor drawing was not drawn: /);
      expect((window as { __pwned?: number }).__pwned).to.equal(undefined);
    });
  }

  it('checks long, malformed values quickly (no backtracking blow-up)', () => {
    const t0 = performance.now();
    const g = buildDrawing(
      `<svg xmlns="http://www.w3.org/2000/svg"><rect x="${'1'.repeat(300)}a" transform="${'scale(1)  '.repeat(40)}x" width="${'9'.repeat(100000)}"/></svg>`,
      document,
    )!;
    expect(performance.now() - t0).to.be.below(500);
    expect([...g.querySelector('rect')!.attributes].map((a) => a.name)).to.deep.equal([]);
  });

  it('a refused drawing leaves the floor’s places usable', async () => {
    const warn = console.warn;
    console.warn = () => {};
    try {
      const lib = structuredClone(shannon);
      lib.floors[0]!.svg = bad[0]![1];
      const el = await make('<uvalib-floorplan></uvalib-floorplan>', { data: lib });
      expect(root(el).querySelector('.fp-drawing')).to.equal(null);
      expect(root(el).querySelectorAll('.fp-pin').length).to.equal(lib.floors[0]!.locations.length);
    } finally {
      console.warn = warn;
    }
  });
});

describe('call numbers on the synced data (locateCallNumber)', () => {
  it('skips special collections and A–Z ranges unless the collection is named', () => {
    expect(locateCallNumber(shannon, 'PN6728 .B3').match!.location.name).to.equal(
      'Third Floor Southeast Stacks',
    );
    expect(
      locateCallNumber(shannon, 'PN6728 .B3', { collection: 'graphic novels' }).match!.location
        .name,
    ).to.equal('Graphic Novels West');
    expect(
      locateCallNumber(shannon, 'PN6728 .B3', { collection: 'Staff Picks' }).match!.location.name,
    ).to.equal('Staff Picks');
    expect(locateCallNumber(shannon, 'hello there').status).to.equal('invalid');
  });

  it('matches SuDoc numbers on SuDoc ranges only', () => {
    const r = locateCallNumber(shannon, 'Y 4.2:F 76/2');
    expect(r.status).to.equal('found');
    expect(r.match!.location.name).to.equal('Government Documents');
    expect(locateCallNumber(shannon, 'A 1.1').match?.location.name).to.not.equal(
      'Government Documents',
    );
  });
});

describe('a large LibCal floor', function () {
  this.timeout(20000);
  it('pans, zooms and hovers Shannon’s largest drawing without re-rendering it', async () => {
    const largest = [...shannon.floors].sort((a, b) => b.svg!.length - a.svg!.length)[0]!;
    const el = await make('<uvalib-floorplan></uvalib-floorplan>', {
      data: shannon,
      floor: largest.id,
    });
    const spy = el as unknown as { renderSvg: (...a: unknown[]) => unknown };
    const original = spy.renderSvg;
    let calls = 0;
    spy.renderSvg = function (this: unknown, ...a: unknown[]) {
      calls += 1;
      return original.apply(this, a);
    };
    const drawing = root(el).querySelector('.fp-drawing');
    const viewport = root(el).querySelector<HTMLElement>('.fp-viewport')!;
    const t0 = performance.now();
    root(el).querySelector<HTMLButtonElement>('button[aria-label="Zoom in"]')!.click();
    for (let i = 0; i < 20; i++) {
      viewport.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      await el.updateComplete;
    }
    root(el).querySelector('.fp-pin')!.dispatchEvent(new PointerEvent('pointerenter'));
    await el.updateComplete;
    expect(calls, 'floor re-rendered').to.equal(0);
    expect(performance.now() - t0).to.be.below(1500);
    expect(root(el).querySelector('.fp-drawing') === drawing).to.equal(true);
  });
});
