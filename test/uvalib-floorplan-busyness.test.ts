// <uvalib-floorplan> busyness (issue #103): a library's occupancy estimate, and each floor's when
// a source has them, in words with a glyph, its age kept current each minute, never announced.
import { expect, fixture } from '@open-wc/testing';
import { emulateMedia, sendKeys, setViewport } from '@web/test-runner-commands';
import '../src/components/uvalib-floorplan/uvalib-floorplan.js';
import {
  floorplanTiming,
  type FloorplanBusyness,
  type UvalibFloorplan,
} from '../src/components/uvalib-floorplan/UvalibFloorplan.js';
import shannon from '../src/floorplans/shannon.js';
import { base } from '../src/styles/base.js';
import { expectNoAxeViolations } from './helpers/axe.js';
import { inDarkMode } from './helpers/dark.js';
import { forcedHighlightIsContrastTheme } from './helpers/platform.js';

const MODES = ['shadow', 'light'] as const;
const attr = (mode: (typeof MODES)[number]) => (mode === 'light' ? 'no-shadow-dom' : '');
const root = (el: Element): ParentNode => el.shadowRoot ?? el;
const text = (n: ParentNode | Element | null | undefined) =>
  (n?.textContent ?? '').replace(/\s+/g, ' ').trim();
const frame = () => new Promise((r) => requestAnimationFrame(r));
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// A controllable clock: Date.now() reads `clock.now` while a test runs.
const NOW = Date.parse('2026-12-16T15:00:00Z');
const clock = { now: NOW };
const realNow = Date.now;
const ago = (minutes: number) => new Date(clock.now - minutes * 60000).toISOString();

async function settle(el: UvalibFloorplan) {
  for (let i = 0; i < 3; i++) {
    await el.updateComplete;
    await frame();
  }
}

async function make(markup: string, set: Partial<UvalibFloorplan> = {}) {
  const el = await fixture<UvalibFloorplan>(markup);
  Object.assign(el, set);
  await settle(el);
  return el;
}

const box = (el: Element) => root(el).querySelector<HTMLElement>('.fp-busy-box');

/** The answer view's fit rule, as in uvalib-floorplan-app.test.ts (fonts differ by platform). */
function expectFits(el: HTMLElement, budget: number, preferred = 176, min = 96): void {
  const stage = root(el).querySelector<HTMLElement>('.fp-stage')!;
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

/**
 * axe in forced colours: the pressed controls are drawn in Highlight and HighlightText, so where
 * the emulated palette is no contrast theme (Firefox's), its contrast check is left out (see
 * forcedHighlightIsContrastTheme).
 */
const axeForced = (el: Element) =>
  expectNoAxeViolations(el, undefined, {
    disable: forcedHighlightIsContrastTheme() ? [] : ['color-contrast'],
  });

const LONG_NOTE =
  'The entrance counters include everyone entering the library. ' +
  'Some readers use the side entrance, so the estimate may miss them. ' +
  'Staff check the calibration of these counters each morning, before opening.';

/**
 * Issue #107's fit, as a rule rather than flat pixels (fonts differ by engine and platform): the
 * small summary is its line (two for the longest level and age with a 17px root) and the
 * one-line "Estimate details"; the map keeps its 204px (at
 * least 200px); and the App fits 500px, with the measured heights in the message.
 */
function expectSmallFits(app: HTMLElement, el: HTMLElement, mode: string, label = 'fresh'): void {
  const r = root(el);
  const h = (n: Element) => n.getBoundingClientRect().height;
  const summary = r.querySelector<HTMLElement>('.fp-busy-small')!;
  const line = summary.querySelector<HTMLElement>('.fp-busy-line')!;
  const toggle = summary.querySelector<HTMLElement>('summary')!;
  const map = r.querySelector('.fp-viewport')!;
  const lh = (n: HTMLElement) => parseFloat(getComputedStyle(n).lineHeight);
  const heights = `summary ${h(summary)}px (line ${h(line)}px, toggle ${h(toggle)}px), map ${h(map)}px, plan ${h(el)}px, App ${h(app)}px`;
  console.log(`Small busyness (${mode}, ${label}): ${heights}`);
  // The longest level and age may take a second line with a 17px root.
  const lines = label === 'longest' ? 2.5 : 1.5;
  expect(h(line), `lines: ${heights}`).to.be.below(lh(line) * lines);
  expect(h(toggle), `one line: ${heights}`).to.be.below(lh(toggle) * 1.5);
  expect(h(map), heights).to.be.at.least(200);
  // The default, max(204px, 12rem), less the viewport's border: not the 16rem of the normal mode.
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  expect(h(map), heights).to.be.closeTo(Math.max(204, 12 * rem) - 2, 1.5);
  expect(h(app), heights).to.be.at.most(500);
}

/** No live region holds any busyness text (the ticking age is never announced). */
function expectNotLive(el: Element): void {
  for (const n of root(el).querySelectorAll('.fp-busy-box, .fp-busy-line, .fp-busy')) {
    expect(n.closest('[aria-live], [role="status"], [role="alert"], [role="log"]')).to.equal(null);
    expect(n.querySelector('[aria-live], [role="status"], [role="alert"]')).to.equal(null);
  }
}

describe('uvalib-floorplan: busyness (#103)', function () {
  this.timeout(30000);
  const tick = floorplanTiming.busyTick;
  beforeEach(() => {
    clock.now = NOW;
    Date.now = () => clock.now;
  });
  afterEach(async () => {
    Date.now = realNow;
    floorplanTiming.busyTick = tick;
    await setViewport({ width: 900, height: 700 });
    await emulateMedia({ forcedColors: 'none' });
  });

  for (const mode of MODES) {
    describe(mode, () => {
      it('the library box: labelled, for the whole library, words, glyph, percent, note, source', async () => {
        const el = await make(`<uvalib-floorplan ${attr(mode)} view="floor"></uvalib-floorplan>`, {
          data: shannon,
          busyness: {
            library: {
              level: 'busy',
              percent: 70.4,
              updated: ago(5),
              note: 'Counted at the entrances.',
              source: 'the door counters',
            },
          },
        });
        const b = box(el)!;
        expect(b.getAttribute('role')).to.equal('group');
        const label = root(el).querySelector(`#${b.getAttribute('aria-labelledby')}`);
        expect(text(label)).to.equal('Shannon Library: how busy');
        // Under the title, in the header, never on a floor or a place.
        expect(b.closest('.fp-header')).to.not.equal(null);
        expect(b.closest('.fp-stage, .fp-panel')).to.equal(null);
        expect(b.getBoundingClientRect().top).to.be.above(
          root(el).querySelector('.fp-heading')!.getBoundingClientRect().bottom - 1,
        );
        expect(text(b)).to.equal(
          'Shannon Library: how busy Busy, about 70% full For the whole library, updated 5 minutes ago. Counted at the entrances. Estimate from the door counters.',
        );
        const badge = b.querySelector('.fp-busy')!;
        expect(badge.classList.contains('lvl-busy')).to.equal(true);
        // A glyph: a ring half filled.
        const glyph = badge.querySelector('svg[aria-hidden="true"]')!;
        expect(glyph.querySelector('circle')).to.not.equal(null);
        expect(glyph.querySelector('path')!.getAttribute('d')).to.include('A5.5');
        const time = b.querySelector('time')!;
        expect(time.getAttribute('datetime')).to.equal(ago(5));
        expect(text(time)).to.equal('5 minutes ago');
        // Visually distinct from the floor and its places: a box with its own border.
        const cs = getComputedStyle(b);
        expect(parseFloat(cs.borderInlineStartWidth)).to.be.at.least(1);
        expectNotLive(el);
        await expectNoAxeViolations(el);
        await inDarkMode(() => expectNoAxeViolations(el));
        await emulateMedia({ forcedColors: 'active' });
        await axeForced(el);
      });

      it('each level in words with its own glyph; percent only with a known level', async () => {
        const el = await make(`<uvalib-floorplan ${attr(mode)}></uvalib-floorplan>`, {
          data: shannon,
        });
        const seen = new Set<string>();
        for (const [level, words] of [
          ['not-busy', 'Not busy'],
          ['a-little-busy', 'A little busy'],
          ['busy', 'Busy'],
          ['very-busy', 'Very busy'],
          ['unknown', 'Unknown'],
          ['packed', 'Unknown'],
        ] as const) {
          el.busyness = { library: { level: level as 'busy', updated: ago(0) } };
          await settle(el);
          const badge = box(el)!.querySelector('.fp-busy')!;
          expect(text(badge), level).to.equal(words);
          expect(
            badge.classList.contains(`lvl-${level === 'packed' ? 'unknown' : level}`),
          ).to.equal(true);
          seen.add(badge.querySelector('svg')!.innerHTML.replace(/<!--[^>]*-->/g, ''));
        }
        expect(seen.size, 'one glyph per level').to.equal(5);
        for (const [percent, words] of [
          [0, 'Not busy, about 0% full'],
          [33.6, 'Not busy, about 34% full'],
          [140, 'Not busy, about 100% full'],
          [-5, 'Not busy, about 0% full'],
          [Number.NaN, 'Not busy'],
        ] as const) {
          el.busyness = { library: { level: 'not-busy', percent, updated: ago(1) } };
          await settle(el);
          expect(text(box(el)!.querySelector('.fp-busy'))).to.equal(words);
        }
        el.busyness = { library: { level: 'unknown', percent: 50, updated: ago(1) } };
        await settle(el);
        expect(text(box(el)!.querySelector('.fp-busy'))).to.equal('Unknown');
      });

      it('its age: just now, minutes, hours, days; past the limit it may be out of date', async () => {
        const el = await make(`<uvalib-floorplan ${attr(mode)}></uvalib-floorplan>`, {
          data: shannon,
        });
        const meta = () => text(box(el)!.querySelector('.fp-busy-meta'));
        for (const [minutes, words] of [
          [0.5, 'For the whole library, updated just now.'],
          [-2, 'For the whole library, updated just now.'],
          [1, 'For the whole library, updated 1 minute ago.'],
          [59, 'For the whole library, updated 59 minutes ago.'],
          [61, 'For the whole library, updated 1 hour ago.'],
          [120, 'For the whole library, updated 2 hours ago.'],
          [121, 'For the whole library, updated 2 hours ago. This estimate may be out of date.'],
          [60 * 50, 'For the whole library, updated 2 days ago. This estimate may be out of date.'],
        ] as const) {
          el.busyness = { library: { level: 'busy', updated: ago(minutes) } };
          await settle(el);
          expect(meta(), `${minutes} minutes`).to.equal(words);
        }
        // The limit is the page's.
        el.setAttribute('busyness-stale-after', '30');
        el.busyness = { library: { level: 'busy', updated: ago(45) } };
        await settle(el);
        expect(meta()).to.equal(
          'For the whole library, updated 45 minutes ago. This estimate may be out of date.',
        );
        el.busynessStaleAfter = 0; // not a limit: the default, two hours
        await settle(el);
        expect(meta()).to.equal('For the whole library, updated 45 minutes ago.');
      });

      it('ticks each minute, without announcing it; stops when hidden, removed or disconnected', async () => {
        floorplanTiming.busyTick = 60;
        const el = await make(`<uvalib-floorplan ${attr(mode)}></uvalib-floorplan>`, {
          data: shannon,
          busyness: { library: { level: 'busy', updated: ago(5) } },
        });
        const age = () => text(box(el)!.querySelector('time'));
        expect(age()).to.equal('5 minutes ago');
        const before = box(el)!.querySelector('time');
        clock.now += 60000 * 3;
        await wait(200);
        await settle(el);
        expect(age()).to.equal('8 minutes ago');
        // The same node, its text changed: nothing redrawn around it, nothing announced.
        expect(box(el)!.querySelector('time')).to.equal(before);
        expectNotLive(el);
        const timer = () => (el as unknown as { busyTimer?: unknown }).busyTimer;
        expect(timer()).to.not.equal(undefined);
        // Hidden: no timer; visible again: the age is brought up to date.
        const hidden = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden')!;
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
        try {
          document.dispatchEvent(new Event('visibilitychange'));
          await settle(el);
          expect(timer()).to.equal(undefined);
          clock.now += 60000 * 10;
          await wait(200);
          expect(age()).to.equal('8 minutes ago');
        } finally {
          Object.defineProperty(document, 'hidden', hidden);
          delete (document as { hidden?: boolean }).hidden;
        }
        document.dispatchEvent(new Event('visibilitychange'));
        await settle(el);
        expect(age()).to.equal('18 minutes ago');
        expect(timer()).to.not.equal(undefined);
        el.remove();
        expect(timer()).to.equal(undefined);
        document.body.append(el);
        await settle(el);
        expect(timer()).to.not.equal(undefined);
        // The tick follows the library's age (the one shown), not an older floor's.
        el.busyness = {
          library: { level: 'busy', updated: new Date(clock.now - 30000).toISOString() },
          floors: { 'first-floor': { level: 'busy', updated: ago(400) } },
        };
        await settle(el);
        expect((el as unknown as { busyAt: number }).busyAt).to.equal(clock.now - 30000);
        el.busyness = null;
        await settle(el);
        expect(timer()).to.equal(undefined);
        expect(box(el)).to.equal(null);
        el.remove();
      });

      it('unreadable data: no age for a bad date, nothing for a bad summary', async () => {
        const el = await make(
          `<uvalib-floorplan ${attr(mode)} view="overview"></uvalib-floorplan>`,
          {
            data: shannon,
            busyness: {
              library: {
                level: 'busy',
                updated: 'yesterday',
                percent: 'lots' as unknown as number,
              },
              // An own "__proto__" key: no floor's, and never the prototype's.
              floors: { ['__proto__']: { level: 'busy', updated: ago(1) } } as unknown as Record<
                string,
                never
              >,
            },
          },
        );
        expect(text(box(el))).to.equal('Shannon Library: how busy Busy For the whole library.');
        expect(box(el)!.querySelector('time')).to.equal(null);
        expect(root(el).querySelectorAll('.fp-stack-list .fp-busy').length).to.equal(0);
        expect((el as unknown as { busyTimer?: unknown }).busyTimer).to.equal(undefined);
        el.busyness = { library: 'busy' } as unknown as FloorplanBusyness;
        await settle(el);
        expect(box(el)).to.equal(null);
      });

      it('no busyness: the same markup as before', async () => {
        const strip = (el: Element) =>
          (el.shadowRoot ?? el).innerHTML
            .replace(/uvalib-floorplan-\d+/g, 'ID')
            .replace(/<!--[^>]*-->/g, '');
        for (const view of ['overview', 'floor']) {
          const a = await make(`<uvalib-floorplan ${attr(mode)} view=${view}></uvalib-floorplan>`, {
            data: shannon,
          });
          const b = await make(`<uvalib-floorplan ${attr(mode)} view=${view}></uvalib-floorplan>`, {
            data: shannon,
            busyness: {},
          });
          expect(strip(b)).to.equal(strip(a));
        }
      });

      it('floors: a badge in the 3D stack (its title button’s description) and a pill on its map', async () => {
        await setViewport({ width: 320, height: 800 });
        const el = await make(
          `<uvalib-floorplan ${attr(mode)} view="overview"></uvalib-floorplan>`,
          {
            data: shannon,
            busyness: {
              library: { level: 'a-little-busy', updated: ago(2) },
              floors: {
                'fourth-floor': {
                  level: 'very-busy',
                  percent: 92,
                  updated: ago(3),
                  note: 'Quiet floor',
                },
                'second-floor': { level: 'not-busy', updated: ago(200) },
                'third-floor': { level: 'unknown', updated: ago(4) },
              },
            },
          },
        );
        const row = (id: string) => {
          const label = shannon.floors.find((f) => f.id === id)!.label;
          return [...root(el).querySelectorAll('.fp-stack-row')].find(
            (r) => text(r.querySelector('.fp-slab-title')) === label,
          );
        };
        const fourth = row('fourth-floor')!;
        const badge = fourth.querySelector('.fp-slab-badges .fp-busy')!;
        expect(text(badge)).to.equal('How busy: Very busy, about 92% full');
        const button = fourth.querySelector('.fp-slab-title')!;
        const described = button
          .getAttribute('aria-describedby')!
          .split(' ')
          .map((id) => text(root(el).querySelector(`#${id}`)))
          .join(' ');
        expect(described).to.include('How busy: Very busy, about 92% full. Quiet floor');
        expect(text(row('second-floor')!.querySelector('.fp-busy'))).to.equal(
          'How busy: Not busy, may be out of date',
        );
        // Unknown says what is unknown, on its own.
        expect(text(row('third-floor')!.querySelector('.fp-busy'))).to.equal('Busyness unknown');
        // A floor without a summary: no badge.
        expect(row('first-floor')!.querySelector('.fp-busy')).to.equal(null);
        // Reflows at 320px.
        expect(el.scrollWidth).to.be.at.most(el.clientWidth + 1);
        expectNotLive(el);
        await expectNoAxeViolations(el);
        await inDarkMode(() => expectNoAxeViolations(el));
        await emulateMedia({ forcedColors: 'active' });
        await axeForced(el);
        await emulateMedia({ forcedColors: 'none' });
        // The floor's map: a pill in its top area.
        el.view = 'floor';
        el.floor = 'fourth-floor';
        await settle(el);
        const pill = root(el).querySelector('.fp-stage-top .fp-busy')!;
        expect(text(pill)).to.equal('How busy: Very busy, about 92% full');
        expect(el.scrollWidth).to.be.at.most(el.clientWidth + 1);
        await expectNoAxeViolations(el);
        await inDarkMode(() => expectNoAxeViolations(el));
        el.floor = 'first-floor';
        await settle(el);
        expect(root(el).querySelector('.fp-stage-top .fp-busy')).to.equal(null);
      });

      it('the answer view: the library line under the sentence, within the budget at 320px', async () => {
        await setViewport({ width: 320, height: 800 });
        const busyness = {
          library: { level: 'very-busy', percent: 100, updated: ago(150) },
          floors: { 'fourth-floor': { level: 'busy', updated: ago(1) } },
        } as FloorplanBusyness;
        const el = await make(
          `<uvalib-floorplan ${attr(mode)} answer call-number="PR6029.R8 N63 1982"></uvalib-floorplan>`,
          { data: shannon, busyness },
        );
        const line = root(el).querySelector('.fp-callout .fp-busy-line')!;
        expect(text(line)).to.equal(
          'Whole library: Very busy, about 100% full. Updated 2 hours ago. This estimate may be out of date.',
        );
        expect(line.getBoundingClientRect().top).to.be.at.least(
          root(el).querySelector('.fp-answer-text')!.getBoundingClientRect().bottom - 1,
        );
        // No box and no floor pill over the answer's small map.
        expect(box(el)).to.equal(null);
        expect(root(el).querySelector('.fp-stage-top .fp-busy')).to.equal(null);
        expectFits(el, 500);
        expectNotLive(el);
        await expectNoAxeViolations(el);
        await inDarkMode(() => expectNoAxeViolations(el));
        // The small answer counts it too.
        el.answerSize = 'small';
        await settle(el);
        expect(text(root(el).querySelector('.fp-busy-line'))).to.include('Whole library');
        expectFits(el, 230, 144, 96);
        await emulateMedia({ forcedColors: 'active' });
        await axeForced(el);
      });

      for (const page of ['bare', 'base.css'] as const) {
        it(`small busyness fits a 320px App with room for its controls and map (${page})`, async () => {
          // An App links base.css: its 17px root makes rem-sized parts taller than a bare page's.
          const sheets = [...document.adoptedStyleSheets];
          if (page === 'base.css') document.adoptedStyleSheets = [...sheets, base.styleSheet!];
          try {
            await setViewport({ width: 320, height: 800 });
            const app = await fixture<HTMLElement>(`
              <main style="width: 320px">
                <nav aria-label="App" style="display: flex; gap: 6px">
                  <button style="min-height: 44px">Back</button>
                  <button style="min-height: 44px">Overview</button>
                </nav>
                <uvalib-floorplan
                  ${attr(mode)} compact hide-directory hide-search view="floor" floor="first-floor"
                  busyness-size="small"
                ></uvalib-floorplan>
              </main>
            `);
            const el = app.querySelector<UvalibFloorplan>('uvalib-floorplan')!;
            el.data = shannon;
            el.busyness = {
              library: {
                level: 'busy',
                percent: 70,
                comparison: 'busier',
                updated: ago(5),
                note: LONG_NOTE,
                source: 'the door counters',
              },
              floors: {
                'first-floor': {
                  level: 'very-busy',
                  percent: 91,
                  comparison: 'usual',
                  updated: ago(130),
                  note: LONG_NOTE,
                },
              },
            };
            await settle(el);

            const r = root(el);
            const summary = r.querySelector<HTMLElement>('.fp-busy-small')!;
            const line = summary.querySelector<HTMLElement>('.fp-busy-line')!;
            const time = line.querySelector('time')!;
            const details = summary.querySelector('details')!;
            const toggle = details.querySelector('summary')!;
            const panel = r.querySelector<HTMLDetailsElement>('.fp-compact-panel')!;
            const buttons = r.querySelectorAll('.fp-floors button');
            expect(buttons).to.have.length(6);
            expect(el.getBoundingClientRect().width).to.equal(320);
            expect(el.scrollWidth).to.be.at.most(el.clientWidth);
            expectSmallFits(app, el, `${mode}, ${page}`);

            expect(summary.getAttribute('role')).to.equal('group');
            expect(text(r.querySelector(`#${summary.getAttribute('aria-labelledby')}`))).to.equal(
              'Shannon Library: how busy',
            );
            expect(text(line)).to.equal('Whole library: Busy. Updated 5 minutes ago.');
            expect(line.querySelector('svg[aria-hidden="true"] path')).to.not.equal(null);
            expect(time.getAttribute('datetime')).to.equal(ago(5));
            expectNotLive(el);
            expect(details.open).to.equal(false);
            expect(panel.open).to.equal(false);
            // The summary is named "Estimate details"; the note's preview is for the eye only.
            const preview = toggle.querySelector('.fp-busy-preview')!;
            expect(preview.getAttribute('aria-hidden')).to.equal('true');
            expect(text(toggle).replace(text(preview), '')).to.equal('Estimate details');
            expect(getComputedStyle(toggle).textOverflow).to.equal('ellipsis');
            expect(toggle.scrollWidth).to.be.above(toggle.clientWidth);
            // A floor's pill shows its level; its percent is still said (a pill has no comparison).
            const pill = r.querySelector('.fp-stage-top .fp-busy')!;
            expect(text(pill)).to.equal('How busy: Very busy, about 91% full, may be out of date');
            expect(pill.querySelector('.visually-hidden:last-of-type')?.textContent).to.equal(
              ', about 91% full',
            );

            toggle.focus();
            await sendKeys({ press: 'Enter' });
            expect(details.open).to.equal(true);
            expect([...details.querySelectorAll('p')].map(text)).to.deep.equal([
              'About 70% full, busier than usual.',
              LONG_NOTE.slice(0, 159).trimEnd() + '…',
              'Estimate from the door counters.',
            ]);
            await sendKeys({ press: 'Enter' });
            expect(details.open).to.equal(false);

            // Stale: the warning is in the details' name, so the two rows (and the height) hold.
            el.busyness = {
              ...el.busyness,
              library: { ...el.busyness.library!, updated: ago(130) },
            };
            await settle(el);
            expect(text(line)).to.equal('Whole library: Busy. Updated 2 hours ago.');
            expect(text(toggle).replace(text(preview), '')).to.equal(
              'Estimate details (may be out of date)',
            );
            expect(time.getAttribute('datetime')).to.equal(ago(130));
            expectSmallFits(app, el, `${mode}, ${page}`, 'stale');
            // The longest line: the longest level and age.
            el.busyness = {
              ...el.busyness,
              library: { ...el.busyness.library!, level: 'a-little-busy', updated: ago(59) },
            };
            await settle(el);
            expect(text(line)).to.equal('Whole library: A little busy. Updated 59 minutes ago.');
            expectSmallFits(app, el, `${mode}, ${page}`, 'longest');
            await expectNoAxeViolations(el);
            await inDarkMode(() => expectNoAxeViolations(el));

            el.selected = shannon.floors[0]!.locations[0]!.id;
            await settle(el);
            expect(panel.open).to.equal(true);

            el.view = 'overview';
            await settle(el);
            const badge = r.querySelector('.fp-slab-badges .fp-busy')!;
            expect(text(badge)).to.equal(
              'How busy: Very busy, about 91% full, as busy as usual, may be out of date',
            );
            expect(badge.nextElementSibling?.classList.contains('visually-hidden')).to.equal(true);

            el.removeAttribute('busyness-size');
            await settle(el);
            expect(box(el)).to.not.equal(null);
            expect(r.querySelector('.fp-busy-small, .fp-compact-panel')).to.equal(null);
            expect(r.querySelector('.has-compact-busyness')).to.equal(null);
          } finally {
            document.adoptedStyleSheets = sheets;
          }
        });
      }

      it('small busyness: the companion disclosure opens for a place or route and never closes by itself', async () => {
        await setViewport({ width: 320, height: 800 });
        const el = await make(
          `<uvalib-floorplan ${attr(mode)} compact hide-directory hide-search busyness-size="small"></uvalib-floorplan>`,
          { data: shannon, busyness: { library: { level: 'busy', updated: ago(5) } } },
        );
        const r = root(el);
        const panel = r.querySelector<HTMLDetailsElement>('.fp-compact-panel')!;
        const name = panel.querySelector('summary')!;
        expect(text(name)).to.equal('Details and directions');
        expect(panel.open).to.equal(false);
        // No busyness-size="small" summary without a library reading: the panel is as before.
        const [a, b] = shannon.floors[0]!.locations;
        el.selected = a!.id;
        await settle(el);
        expect(panel.open).to.equal(true);
        // Closed by the visitor, then another place chosen: it opens again.
        name.click();
        await settle(el);
        expect(panel.open).to.equal(false);
        el.selected = b!.id;
        await settle(el);
        expect(panel.open).to.equal(true);
        // Focus inside, then the place cleared: it stays open, focus stays put.
        const tab = [...panel.querySelectorAll<HTMLElement>('.fp-tab-btn')].find(
          (t) => text(t) === 'Details',
        )!;
        tab.focus();
        el.selected = '';
        await settle(el);
        expect(panel.open).to.equal(true);
        expect(
          panel.contains((r as Document | ShadowRoot).activeElement ?? document.activeElement),
        ).to.equal(true);
        // The skip button opens it and moves focus into it.
        name.click();
        await settle(el);
        expect(panel.open).to.equal(false);
        r.querySelector<HTMLElement>('.fp-skip')!.click();
        await settle(el);
        expect(panel.open).to.equal(true);
        const focused = (r as Document | ShadowRoot).activeElement ?? document.activeElement;
        expect(focused?.classList.contains('fp-panel')).to.equal(true);
        expect(text(r.querySelector('.fp-skip'))).to.equal(
          'Skip floorplan map, go to details and directions',
        );
        await expectNoAxeViolations(el);
        await inDarkMode(() => expectNoAxeViolations(el));
      });

      it('small busyness applies only with the attribute and a library reading', async () => {
        await setViewport({ width: 320, height: 800 });
        const el = await make(
          `<uvalib-floorplan ${attr(mode)} compact hide-directory hide-search busyness-size="Small"></uvalib-floorplan>`,
          { data: shannon, busyness: { library: { level: 'busy', updated: ago(5) } } },
        );
        const r = root(el);
        // Not "small": the full box.
        expect(box(el)).to.not.equal(null);
        expect(r.querySelector('.fp-compact-panel')).to.equal(null);
        el.busynessSize = 'small';
        el.busyness = { floors: { 'first-floor': { level: 'busy', updated: '' } } };
        await settle(el);
        // Small, but no library reading: nothing under the title, the panel as before.
        expect(r.querySelector('.fp-busy-small, .fp-busy-box, .fp-compact-panel')).to.equal(null);
        expect(r.querySelector('.has-compact-busyness')).to.equal(null);
        // Small without compact: the small summary, the panel as before.
        el.busyness = { library: { level: 'busy', comparison: 'quieter', updated: '' } };
        el.compact = false;
        await settle(el);
        expect(text(r.querySelector('.fp-busy-small .fp-busy-line'))).to.equal(
          'Whole library: Busy.',
        );
        expect(text(r.querySelector('.fp-busy-small details p'))).to.equal('Quieter than usual.');
        expect(r.querySelector('.fp-compact-panel')).to.equal(null);
        expect(r.querySelector('.has-compact-busyness')).to.equal(null);
      });
    });
  }
});
