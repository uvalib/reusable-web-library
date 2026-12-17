// <uvalib-floorplan> busyness for places (issue #106): `busyness.spaces`, by location id or
// LibCal space id, in a place's details, its directory row and its button's name (never on the
// map's pins), alongside its availability; "Not busy only" and "Quieter first"; the answer line.
import { expect, fixture } from '@open-wc/testing';
import { emulateMedia, sendKeys, setViewport } from '@web/test-runner-commands';
import '../src/components/uvalib-floorplan/uvalib-floorplan.js';
import {
  floorplanTiming,
  type FloorplanBusyness,
  type FloorplanBusynessSummary,
  type UvalibFloorplan,
} from '../src/components/uvalib-floorplan/UvalibFloorplan.js';
import clemons from '../src/floorplans/clemons.js';
import { expectNoAxeViolations } from './helpers/axe.js';
import { inDarkMode } from './helpers/dark.js';
import { recordAnalytics } from './helpers/analytics.js';
import { forcedHighlightIsContrastTheme } from './helpers/platform.js';

const MODES = ['shadow', 'light'] as const;
const attr = (mode: (typeof MODES)[number]) => (mode === 'light' ? 'no-shadow-dom' : '');
const root = (el: Element): ParentNode => el.shadowRoot ?? el;
const text = (n: ParentNode | Element | null | undefined) =>
  (n?.textContent ?? '').replace(/\s+/g, ' ').trim();
const frame = () => new Promise((r) => requestAnimationFrame(r));
const active = (el: Element): Element | null =>
  (el.shadowRoot ? el.shadowRoot.activeElement : document.activeElement) ?? null;

const NOW = Date.parse('2026-12-16T15:00:00Z');
const clock = { now: NOW };
const realNow = Date.now;
const ago = (minutes: number) => new Date(clock.now - minutes * 60000).toISOString();
const reading = (
  level: FloorplanBusynessSummary['level'],
  more: Partial<FloorplanBusynessSummary> = {},
): FloorplanBusynessSummary => ({ level, updated: ago(5), ...more });

const FLOOR = 'georges-student-center';

async function settle(el: UvalibFloorplan) {
  for (let i = 0; i < 3; i++) {
    await el.updateComplete;
    await frame();
  }
}

async function make(markup: string, set: Partial<UvalibFloorplan> = {}) {
  const el = await fixture<UvalibFloorplan>(markup);
  Object.assign(el, { data: clemons, floor: FLOOR, view: 'floor', ...set });
  await settle(el);
  return el;
}

const pin = (el: Element, id: string) =>
  root(el).querySelector<HTMLButtonElement>(`.fp-pin[data-loc="${id}"]`)!;
const row = (el: Element, id: string) =>
  root(el).querySelector<HTMLButtonElement>(`.fp-dir-btn[data-loc="${id}"]`);
const rowIds = (el: Element) =>
  [...root(el).querySelectorAll<HTMLElement>('.fp-dir-btn')].map((b) => b.dataset.loc!);
const chip = (el: Element, name: string) =>
  [...root(el).querySelectorAll<HTMLButtonElement>('.fp-chip')].find((c) => text(c).includes(name));
const tab = (el: Element, name: string) =>
  [...root(el).querySelectorAll<HTMLButtonElement>('.fp-tab-btn')].find((b) =>
    text(b).startsWith(name),
  )!;
async function details(el: UvalibFloorplan, id: string) {
  el.locate(id);
  await settle(el);
  return root(el).querySelector('.fp-card')!;
}
async function spacesTab(el: UvalibFloorplan) {
  tab(el, 'Spaces').click();
  await settle(el);
}

/** The answer view's fit rule, as in uvalib-floorplan-busyness.test.ts (fonts differ). */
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

const axeForced = (el: Element) =>
  expectNoAxeViolations(el, undefined, {
    disable: forcedHighlightIsContrastTheme() ? [] : ['color-contrast'],
  });

/** Five readings on the Georges Student Center floor, one per level. */
const five = (): FloorplanBusyness => ({
  spaces: {
    15080: reading('not-busy'),
    15082: reading('a-little-busy'),
    15084: reading('busy'),
    19357: reading('very-busy'),
    15065: reading('unknown'),
  },
});

describe('uvalib-floorplan: busyness for places (#106)', function () {
  this.timeout(40000);
  beforeEach(() => {
    clock.now = NOW;
    Date.now = () => clock.now;
  });
  afterEach(async () => {
    Date.now = realNow;
    floorplanTiming.busyTick = 60000;
    await setViewport({ width: 900, height: 700 });
    await emulateMedia({ forcedColors: 'none' });
  });

  for (const mode of MODES) {
    describe(mode, () => {
      it('keys: the LibCal space id or the location id; the location id wins; own keys only', async () => {
        const el = await make(`<uvalib-floorplan ${attr(mode)}></uvalib-floorplan>`, {
          busyness: {
            spaces: {
              15080: reading('very-busy'),
              'space-15082': reading('not-busy'),
              15084: reading('very-busy'),
              'space-15084': reading('a-little-busy'),
              // A LibCal "other" hotspot: by its location id only, never its LibCal id.
              62858: reading('busy'),
              ['__proto__']: reading('busy'),
            } as Record<string, FloorplanBusynessSummary>,
          },
        });
        await spacesTab(el);
        const tag = (id: string) => text(row(el, id)?.querySelector('.fp-busy'));
        expect(tag('space-15080')).to.equal('How busy: Very busy');
        expect(tag('space-15082')).to.equal('How busy: Not busy');
        expect(tag('space-15084')).to.equal('How busy: A little busy');
        expect(row(el, 'hotspot-62858')!.querySelector('.fp-busy')).to.equal(null);
        expect(row(el, 'space-19357')!.querySelector('.fp-busy')).to.equal(null);
        el.busyness = { spaces: { 'hotspot-62858': reading('busy') } };
        await settle(el);
        expect(tag('hotspot-62858')).to.equal('How busy: Busy');
      });

      it('details: its own line, apart from the availability badge, with glyph, comparison and age', async () => {
        const el = await make(`<uvalib-floorplan ${attr(mode)}></uvalib-floorplan>`, {
          availability: { 15080: 'available' },
          busyness: {
            spaces: { 15080: reading('very-busy', { comparison: 'busier' }) },
          },
        });
        const card = await details(el, 'space-15080');
        const line = card.querySelector('.fp-busy-line')!;
        expect(text(line)).to.equal(
          'How busy: Very busy, busier than usual, updated 5 minutes ago.',
        );
        // Availability stays in its badge in the meta row; busyness is a line of its own.
        const avail = card.querySelector('.fp-meta-row .fp-avail')!;
        expect(text(avail)).to.equal('Available');
        expect(line.closest('.fp-meta-row')).to.equal(null);
        expect(avail.contains(line) || line.contains(avail)).to.equal(false);
        const badge = line.querySelector('.fp-busy.lvl-very-busy')!;
        expect(badge.querySelector('svg[aria-hidden="true"] circle')).to.not.equal(null);
        expect(line.querySelector('time')!.getAttribute('datetime')).to.equal(ago(5));
        // Not a live region.
        expect(line.closest('[aria-live], [role="status"]')).to.equal(null);
        for (const [summary, words] of [
          [
            reading('busy', { comparison: 'usual' }),
            'How busy: Busy, as busy as usual, updated 5 minutes ago.',
          ],
          [
            reading('not-busy', { comparison: 'quieter', percent: 12.4, updated: ago(0) }),
            'How busy: Not busy, about 12% full, quieter than usual, updated just now.',
          ],
          [
            reading('a-little-busy', { comparison: 'louder' as 'usual' }),
            'How busy: A little busy, updated 5 minutes ago.',
          ],
          [reading('unknown'), 'How busy: Unknown, updated 5 minutes ago.'],
          [
            reading('busy', { updated: ago(150) }),
            'How busy: Busy, updated 2 hours ago, may be out of date.',
          ],
          [reading('busy', { updated: 'soon' }), 'How busy: Busy.'],
          [
            reading('busy', { note: 'Group work welcome.', source: 'the wifi counts' }),
            'How busy: Busy, updated 5 minutes ago. Group work welcome. Estimate from the wifi counts.',
          ],
        ] as const) {
          el.busyness = { spaces: { 15080: summary } };
          await settle(el);
          expect(text(root(el).querySelector('.fp-card .fp-busy-line')), words).to.equal(words);
        }
        // The page's own limit.
        el.busyness = { spaces: { 15080: reading('busy', { updated: ago(45) }) } };
        el.busynessStaleAfter = 30;
        await settle(el);
        expect(text(root(el).querySelector('.fp-card .fp-busy-line'))).to.equal(
          'How busy: Busy, updated 45 minutes ago, may be out of date.',
        );
        // A place without a reading: no line.
        await details(el, 'space-15082');
        expect(root(el).querySelector('.fp-card .fp-busy-line')).to.equal(null);
      });

      it('the directory badge (level and staleness only) and the place button’s name, with availability', async () => {
        await setViewport({ width: 320, height: 800 });
        const el = await make(`<uvalib-floorplan ${attr(mode)}></uvalib-floorplan>`, {
          availability: { 15080: 'available', 15082: 'busy' },
          busyness: {
            spaces: {
              15080: reading('very-busy', { percent: 90, comparison: 'busier' }),
              15084: reading('not-busy', { updated: ago(200) }),
              19357: reading('unknown'),
            },
          },
        });
        await spacesTab(el);
        const r = row(el, 'space-15080')!;
        // Available and Very busy at once, each its own badge, the button's name saying both.
        expect(text(r.querySelector('.fp-avail'))).to.equal('Available');
        expect(text(r.querySelector('.fp-busy'))).to.equal('How busy: Very busy');
        expect(text(r)).to.include('Available. How busy: Very busy');
        expect(text(row(el, 'space-15084')!.querySelector('.fp-busy'))).to.equal(
          'How busy: Not busy, may be out of date',
        );
        expect(text(row(el, 'space-19357')!.querySelector('.fp-busy'))).to.equal(
          'Busyness unknown',
        );
        // A booked place without a reading: as before, no wrapper.
        expect(row(el, 'space-15082')!.querySelector('.fp-dir-badges')).to.equal(null);
        // The pins: no busyness drawn, only in the name, after availability, without the age.
        expect(pin(el, 'space-15080').getAttribute('aria-label')).to.equal(
          'Clemons 202, Study space, Available, How busy: Very busy',
        );
        expect(pin(el, 'space-15084').getAttribute('aria-label')).to.equal(
          'Clemons 204, Study space, How busy: Not busy',
        );
        expect(pin(el, 'space-19357').getAttribute('aria-label')).to.equal(
          'Clemons 220, Study space, Busyness unknown',
        );
        expect(pin(el, 'space-15082').getAttribute('aria-label')).to.equal(
          'Clemons 203, Study space, Booked',
        );
        expect(root(el).querySelector('.fp-pins .fp-busy, .fp-pins .fp-busy-line')).to.equal(null);
        // A new object: the pins' names follow.
        el.busyness = { spaces: { 15080: reading('busy') } };
        await settle(el);
        expect(pin(el, 'space-15080').getAttribute('aria-label')).to.equal(
          'Clemons 202, Study space, Available, How busy: Busy',
        );
        expect(el.scrollWidth).to.be.at.most(el.clientWidth + 1);
        await expectNoAxeViolations(el);
        await inDarkMode(() => expectNoAxeViolations(el));
        await emulateMedia({ forcedColors: 'active' });
        await axeForced(el);
      });

      it('Not busy only: keeps Not busy and A little busy, with available-only, search and the keys', async () => {
        const el = await make(`<uvalib-floorplan ${attr(mode)}></uvalib-floorplan>`, {
          busyness: five(),
        });
        await spacesTab(el);
        const all = rowIds(el).length;
        const quiet = chip(el, 'Not busy only')!;
        expect(quiet.closest('[role="group"]')!.getAttribute('aria-label')).to.equal('How busy');
        expect(quiet.getAttribute('aria-pressed')).to.equal('false');
        expect(quiet.querySelector('svg[aria-hidden="true"]')).to.not.equal(null);
        quiet.click();
        await settle(el);
        expect(el.quietOnly).to.equal(true);
        expect(el.hasAttribute('quiet-only')).to.equal(true);
        expect(quiet.getAttribute('aria-pressed')).to.equal('true');
        expect(rowIds(el).sort()).to.deep.equal(['space-15080', 'space-15082']);
        expect(text(root(el).querySelector('[aria-live]'))).to.equal('Showing 2 not busy places.');
        // The map's places it leaves out are disabled; arrows move among the rest.
        const enabled = [...root(el).querySelectorAll<HTMLButtonElement>('.fp-pin')].filter(
          (p) => !p.disabled,
        );
        expect(enabled.map((p) => p.dataset.loc).sort()).to.deep.equal([
          'space-15080',
          'space-15082',
        ]);
        const first = [...root(el).querySelectorAll<HTMLButtonElement>('.fp-pin')].find(
          (p) => p.tabIndex === 0,
        )!;
        expect(first.disabled).to.equal(false);
        first.focus();
        // Arrows from the tab stop never land on a disabled place.
        const seen = new Set<string>([first.dataset.loc!]);
        for (let i = 0; i < 4; i++) {
          await sendKeys({ press: 'ArrowRight' });
          const now = active(el) as HTMLButtonElement;
          expect(now.classList.contains('fp-pin')).to.equal(true);
          expect(now.disabled).to.equal(false);
          seen.add(now.dataset.loc!);
        }
        expect([...seen].sort()).to.deep.equal(['space-15080', 'space-15082']);
        // With available-only: both apply.
        el.availability = { 15080: 'busy', 15082: 'available', 15084: 'available' };
        el.availableOnly = true;
        await settle(el);
        expect(rowIds(el)).to.deep.equal(['space-15082']);
        el.availableOnly = false;
        // With a search; turned off while it still filters, it says so.
        el.query = 'Clemons 202';
        await settle(el);
        expect(rowIds(el)).to.deep.equal(['space-15080']);
        chip(el, 'Not busy only')!.click();
        await settle(el);
        expect(text(root(el).querySelector('[aria-live]'))).to.equal('Showing 1 place.');
        chip(el, 'Not busy only')!.click();
        el.query = '';
        await settle(el);
        // In place: requestUpdate('busyness') re-reads it.
        el.busyness!.spaces![15084] = reading('not-busy');
        el.requestUpdate('busyness');
        await settle(el);
        expect(rowIds(el).sort()).to.deep.equal(['space-15080', 'space-15082', 'space-15084']);
        chip(el, 'Not busy only')!.click();
        await settle(el);
        expect(rowIds(el).length).to.equal(all);
        expect(text(root(el).querySelector('[aria-live]'))).to.equal(`Showing all places, ${all}.`);
      });

      it('Quieter first: quietest first, unknown and no reading last, stable; the map unchanged', async () => {
        await setViewport({ width: 320, height: 800 });
        const el = await make(`<uvalib-floorplan ${attr(mode)}></uvalib-floorplan>`, {
          busyness: {
            spaces: {
              15065: reading('unknown'),
              19357: reading('very-busy'),
              15084: reading('busy'),
              15082: reading('a-little-busy'),
              15080: reading('busy'),
              15066: reading('not-busy'),
            },
          },
        });
        await spacesTab(el);
        const before = rowIds(el);
        // Count the map's redraws (its guard() re-runs renderPins).
        const spy = el as unknown as { renderPins: (...a: unknown[]) => unknown };
        const real = spy.renderPins;
        let draws = 0;
        spy.renderPins = function (...a: unknown[]) {
          draws++;
          return real.apply(this, a);
        };
        const sort = chip(el, 'Quieter first')!;
        expect(sort.getAttribute('aria-pressed')).to.equal('false');
        sort.click();
        await settle(el);
        expect(el.quieterFirst).to.equal(true);
        expect(el.hasAttribute('quieter-first')).to.equal(true);
        expect(sort.getAttribute('aria-pressed')).to.equal('true');
        expect(text(root(el).querySelector('[aria-live]'))).to.equal('Quieter places first.');
        const after = rowIds(el);
        expect(after.slice(0, 5)).to.deep.equal([
          'space-15066',
          'space-15082',
          // Two at Busy: in their usual order.
          ...before.filter((id) => id === 'space-15080' || id === 'space-15084'),
          'space-19357',
        ]);
        // Unknown and no reading last, in their usual order.
        const rest = before.filter((id) => !after.slice(0, 5).includes(id));
        expect(after.slice(5)).to.deep.equal(rest);
        // The map is not redrawn for a sort, nor for a library's reading without places'.
        expect(draws).to.equal(0);
        const spaces = el.busyness!.spaces;
        el.busyness = { library: reading('busy') };
        await settle(el);
        expect(draws).to.equal(1);
        el.busyness = { library: reading('very-busy') };
        await settle(el);
        expect(draws).to.equal(1);
        el.busyness = { spaces };
        await settle(el);
        expect(draws).to.equal(2);
        delete (spy as { renderPins?: unknown }).renderPins;
        // The two toggles fit the toolbar at 320px, nothing sideways.
        const group = sort.closest('[role="group"]')!.getBoundingClientRect();
        const host = el.getBoundingClientRect();
        expect(group.right).to.be.at.most(host.right + 1);
        expect(el.scrollWidth).to.be.at.most(el.clientWidth + 1);
        // With search: sorted among the matches.
        el.query = 'Clemons 2';
        await settle(el);
        const ids = rowIds(el);
        expect(ids.indexOf('space-15066')).to.equal(0);
        el.query = '';
        sort.click();
        await settle(el);
        expect(rowIds(el)).to.deep.equal(before);
        expect(text(root(el).querySelector('[aria-live]'))).to.equal(
          'Places in their usual order.',
        );
        await expectNoAxeViolations(el);
        await inDarkMode(() => expectNoAxeViolations(el));
        await emulateMedia({ forcedColors: 'active' });
        await axeForced(el);
      });

      it('quiet-only and quieter-first start on; no toggles and no filtering without a known reading', async () => {
        const el = await make(
          `<uvalib-floorplan ${attr(mode)} quiet-only quieter-first></uvalib-floorplan>`,
          { busyness: five() },
        );
        await spacesTab(el);
        expect(chip(el, 'Not busy only')!.getAttribute('aria-pressed')).to.equal('true');
        expect(chip(el, 'Quieter first')!.getAttribute('aria-pressed')).to.equal('true');
        expect(rowIds(el)).to.deep.equal(['space-15080', 'space-15082']);
        for (const busyness of [
          null,
          { library: reading('busy') },
          { spaces: {} },
          { spaces: { 'no-such-place': reading('not-busy') } },
          // Readings, but none of a known level: no quieter seat to find.
          { spaces: { 15080: reading('unknown'), 15082: reading('packed' as 'unknown') } },
          { spaces: { 15080: 'busy' } } as unknown as FloorplanBusyness,
        ]) {
          el.busyness = busyness;
          await settle(el);
          expect(chip(el, 'Not busy only'), JSON.stringify(busyness)).to.equal(undefined);
          expect(chip(el, 'Quieter first')).to.equal(undefined);
          // Nothing hidden that nothing on screen could bring back.
          expect(rowIds(el).length).to.be.above(10);
          expect(root(el).querySelectorAll('.fp-pin[disabled]').length).to.equal(0);
        }
      });

      it('spaces removed or added in place (requestUpdate): names, filter and toggles follow', async () => {
        const el = await make(`<uvalib-floorplan ${attr(mode)} quiet-only></uvalib-floorplan>`, {
          busyness: five(),
        });
        await spacesTab(el);
        expect(rowIds(el).sort()).to.deep.equal(['space-15080', 'space-15082']);
        expect(pin(el, 'space-15080').getAttribute('aria-label')).to.include('How busy: Not busy');
        const all = el.busyness!;
        const spaces = all.spaces;
        delete all.spaces;
        el.requestUpdate('busyness');
        await settle(el);
        expect(pin(el, 'space-15080').getAttribute('aria-label')).to.equal(
          'Clemons 202, Study space',
        );
        expect(chip(el, 'Not busy only')).to.equal(undefined);
        expect(rowIds(el).length).to.be.above(10);
        expect(root(el).querySelectorAll('.fp-pin[disabled]').length).to.equal(0);
        // And back, in place: quiet-only (still on) applies again.
        all.spaces = spaces;
        el.requestUpdate('busyness');
        await settle(el);
        expect(pin(el, 'space-15080').getAttribute('aria-label')).to.include('How busy: Not busy');
        expect(chip(el, 'Not busy only')!.getAttribute('aria-pressed')).to.equal('true');
        expect(rowIds(el).sort()).to.deep.equal(['space-15080', 'space-15082']);
        // Nulled in place: the same as removed.
        (all as { spaces: unknown }).spaces = null;
        el.requestUpdate('busyness');
        await settle(el);
        expect(rowIds(el).length).to.be.above(10);
      });

      it('focus on a How busy toggle that goes stays in the filters', async () => {
        const el = await make(`<uvalib-floorplan ${attr(mode)}></uvalib-floorplan>`, {
          availability: { 15080: 'available' },
          busyness: five(),
        });
        chip(el, 'Not busy only')!.focus();
        expect(active(el) === chip(el, 'Not busy only'), 'focus').to.equal(true);
        el.busyness = { library: reading('busy') };
        await settle(el);
        expect(chip(el, 'Not busy only')).to.equal(undefined);
        expect(active(el) === chip(el, 'Available now only'), 'focus').to.equal(true);
        // Without availability: the search field.
        el.availability = null;
        el.busyness = five();
        await settle(el);
        chip(el, 'Quieter first')!.focus();
        el.busyness = { spaces: { 15080: reading('unknown') } };
        await settle(el);
        expect(active(el) === root(el).querySelector('.fp-search-input'), 'focus').to.equal(true);
        // Focus elsewhere is left alone.
        el.busyness = five();
        await settle(el);
        const search = root(el).querySelector<HTMLInputElement>('.fp-search-input')!;
        search.focus();
        el.busyness = null;
        await settle(el);
        expect(active(el) === search, 'focus').to.equal(true);
      });

      it('analytics: the toggles report fixed names and counts only', async () => {
        const el = await make(`<uvalib-floorplan ${attr(mode)}></uvalib-floorplan>`, {
          busyness: five(),
        });
        const rec = recordAnalytics();
        chip(el, 'Not busy only')!.click();
        await settle(el);
        chip(el, 'Quieter first')!.click();
        await settle(el);
        chip(el, 'Not busy only')!.click();
        await settle(el);
        const events = rec
          .of('uvalib-analytics-event')
          .map((d) => d.event as unknown[])
          .filter((e) => e[1] === 'filter' || e[1] === 'sort');
        const total = clemons.floors.reduce((n, f) => n + f.locations.length, 0);
        expect(events).to.deep.equal([
          ['uvalib-floorplan', 'filter', 'quiet', 2],
          ['uvalib-floorplan', 'sort', 'quieter', 2],
          ['uvalib-floorplan', 'filter', 'quiet', total],
        ]);
        expect(JSON.stringify(rec.events)).to.not.match(/Clemons|15080|busy/i);
        rec.restore();
      });

      it('the answer view: the place’s reading with the library’s, within the budget at 320px', async () => {
        await setViewport({ width: 320, height: 800 });
        const busyness: FloorplanBusyness = {
          library: reading('a-little-busy', { updated: ago(6) }),
          spaces: { 15080: reading('very-busy', { updated: ago(2), comparison: 'busier' }) },
        };
        const el = await fixture<UvalibFloorplan>(
          `<uvalib-floorplan ${attr(mode)} answer selected="space-15080"></uvalib-floorplan>`,
        );
        Object.assign(el, { data: clemons, availability: { 15080: 'available' }, busyness });
        await settle(el);
        const line = root(el).querySelector('.fp-callout .fp-busy-line')!;
        expect(text(line)).to.equal(
          'This space: Very busy, busier than usual, updated 2 minutes ago. Whole library: A little busy, updated 6 minutes ago.',
        );
        expect(root(el).querySelectorAll('.fp-callout .fp-busy-line').length).to.equal(1);
        // Availability is still its own badge.
        expect(text(root(el).querySelector('.fp-answer-meta .fp-avail'))).to.equal('Available');
        expect(line.getBoundingClientRect().top).to.be.at.least(
          root(el).querySelector('.fp-answer-text')!.getBoundingClientRect().bottom - 1,
        );
        expectFits(el, 500);
        await expectNoAxeViolations(el);
        await inDarkMode(() => expectNoAxeViolations(el));
        // Read at the same time: one age, at the end.
        el.busyness = {
          library: reading('a-little-busy', { updated: ago(2) }),
          spaces: busyness.spaces,
        };
        await settle(el);
        expect(text(root(el).querySelector('.fp-busy-line'))).to.equal(
          'This space: Very busy, busier than usual. Whole library: A little busy. Updated 2 minutes ago.',
        );
        expect(root(el).querySelector('.fp-busy-line time')!.getAttribute('datetime')).to.equal(
          ago(2),
        );
        // Without the library's: the place's alone.
        el.busyness = { spaces: busyness.spaces };
        await settle(el);
        expect(text(root(el).querySelector('.fp-busy-line'))).to.equal(
          'This space: Very busy, busier than usual, updated 2 minutes ago.',
        );
        el.busyness = busyness;
        el.answerSize = 'small';
        await settle(el);
        expect(text(root(el).querySelector('.fp-busy-line'))).to.include('This space: Very busy');
        expectFits(el, 230, 144, 96);
        await emulateMedia({ forcedColors: 'active' });
        await axeForced(el);
        await emulateMedia({ forcedColors: 'none' });
        // A place without a reading: the library's line as before.
        el.answerSize = 'normal';
        el.selected = 'space-15082';
        await settle(el);
        expect(text(root(el).querySelector('.fp-busy-line'))).to.equal(
          'Whole library: A little busy. Updated 6 minutes ago.',
        );
      });

      it('the comparison on the library and a floor too', async () => {
        const el = await make(`<uvalib-floorplan ${attr(mode)}></uvalib-floorplan>`, {
          busyness: {
            library: reading('busy', { comparison: 'quieter' }),
            floors: { [FLOOR]: reading('busy', { comparison: 'busier' }) },
          },
        });
        expect(text(root(el).querySelector('.fp-busy-box p:nth-child(2)'))).to.equal(
          'Busy, quieter than usual',
        );
        // The floor's pill on its map stays short; its badge in the 3D stack says it.
        expect(text(root(el).querySelector('.fp-stage-top .fp-busy'))).to.equal('How busy: Busy');
        el.view = 'overview';
        await settle(el);
        const badges = [...root(el).querySelectorAll('.fp-stack-list .fp-busy')].map(text);
        expect(badges).to.deep.equal(['How busy: Busy, busier than usual']);
      });

      it('ticks each minute with places’ readings alone: the age and the staleness follow', async () => {
        floorplanTiming.busyTick = 60;
        const el = await make(`<uvalib-floorplan ${attr(mode)}></uvalib-floorplan>`, {
          busyness: { spaces: { 15080: reading('busy', { updated: ago(119) }) } },
        });
        const card = await details(el, 'space-15080');
        const line = () => text(root(el).querySelector('.fp-card .fp-busy-line'));
        expect(card).to.not.equal(null);
        expect(line()).to.equal('How busy: Busy, updated 1 hour ago.');
        clock.now += 60000 * 2;
        await new Promise((r) => setTimeout(r, 200));
        await settle(el);
        expect(line()).to.equal('How busy: Busy, updated 2 hours ago, may be out of date.');
        await spacesTab(el);
        expect(text(row(el, 'space-15080')!.querySelector('.fp-busy'))).to.equal(
          'How busy: Busy, may be out of date',
        );
      });

      it('without spaces readings: the markup is as before', async () => {
        const strip = (el: Element) =>
          (el.shadowRoot ?? el).innerHTML
            .replace(/uvalib-floorplan-\d+/g, 'ID')
            .replace(/<!--[^>]*-->/g, '');
        const library = { library: reading('busy'), floors: { [FLOOR]: reading('busy') } };
        for (const markup of [
          '<uvalib-floorplan view="floor" selected="space-15080"></uvalib-floorplan>',
          '<uvalib-floorplan view="floor" quiet-only></uvalib-floorplan>',
          '<uvalib-floorplan answer selected="space-15080"></uvalib-floorplan>',
          '<uvalib-floorplan answer answer-size="small" selected="space-15080"></uvalib-floorplan>',
        ]) {
          const m = markup.replace('<uvalib-floorplan', `<uvalib-floorplan ${attr(mode)}`);
          for (const [base, other] of [
            [null, { spaces: {} }],
            [null, { spaces: { 'no-such-place': reading('busy') } }],
            [library, { ...library, spaces: {} }],
          ] as [FloorplanBusyness | null, FloorplanBusyness][]) {
            const a = await make(m, { busyness: base, availability: { 15080: 'available' } });
            const b = await make(m, { busyness: other, availability: { 15080: 'available' } });
            for (const el of [a, b]) {
              if (!el.answer) {
                tab(el, 'Spaces').click();
                await settle(el);
              }
            }
            expect(strip(b), `${m} ${JSON.stringify(other)}`).to.equal(strip(a));
          }
        }
      });
    });
  }
});
