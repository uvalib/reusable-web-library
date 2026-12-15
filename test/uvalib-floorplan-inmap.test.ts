// <uvalib-floorplan>: choosing the library and the floor in the map itself. Each floor's title in
// the 3D stack is its button (and a click on its slab opens it too), the stack's corner has a
// library list when there are several, and `hide-floor-buttons` removes the row of buttons above
// the map and gives a floor's map "All floors" and a floor list in a bar of its own instead.
import { expect, fixture } from '@open-wc/testing';
import { emulateMedia, sendKeys, sendMouse, setViewport } from '@web/test-runner-commands';
import '../src/components/uvalib-floorplan/uvalib-floorplan.js';
import type { UvalibFloorplan } from '../src/components/uvalib-floorplan/UvalibFloorplan.js';
import clemons from '../src/floorplans/clemons.js';
import shannon from '../src/floorplans/shannon.js';
import { expectNoAxeViolations } from './helpers/axe.js';
import { inDarkMode } from './helpers/dark.js';
import { recordAnalytics } from './helpers/analytics.js';
import { TAB } from './helpers/engine.js';

const MODES = ['shadow', 'light'] as const;
const attr = (mode: (typeof MODES)[number]) => (mode === 'light' ? 'no-shadow-dom' : '');
const root = (el: Element): ParentNode => el.shadowRoot ?? el;
const text = (n: ParentNode | Element | null | undefined) =>
  (n?.textContent ?? '').replace(/\s+/g, ' ').trim();
const tracked = (rec: ReturnType<typeof recordAnalytics>) =>
  rec.of('uvalib-analytics-event').map((d) => d.event as unknown[]);
const frame = () => new Promise((r) => requestAnimationFrame(r));
/** A 44px target, allowing for float rounding. */
const MIN = 44 - 0.01;

/** The element focus is on, inside the component's shadow root when it has one. */
const focused = (el: Element) =>
  el.shadowRoot ? el.shadowRoot.activeElement : document.activeElement;

async function make(markup: string, set: Partial<UvalibFloorplan> = {}) {
  const el = await fixture<UvalibFloorplan>(markup);
  Object.assign(el, set);
  await el.updateComplete;
  await frame();
  await el.updateComplete;
  return el;
}

/** A real mouse click in the middle of `node` (Safari and Firefox do not focus a clicked button). */
async function mouseClick(node: Element) {
  node.scrollIntoView({ block: 'center' });
  const r = node.getBoundingClientRect();
  await sendMouse({
    type: 'click',
    position: [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)],
  });
}

const titles = (el: Element) => [
  ...root(el).querySelectorAll<HTMLButtonElement>('.fp-stack-row .fp-slab-title'),
];
const toggle = (el: Element, which: 'library' | 'floor') =>
  root(el).querySelector<HTMLButtonElement>(`.fp-menu[data-menu="${which}"] > .fp-menu-toggle`);
const items = (el: Element) => [
  ...root(el).querySelectorAll<HTMLButtonElement>('.fp-menu-list .fp-menu-item'),
];

/** The visible name of a button (its text, with the visually hidden prefix). */
const nameOf = (b: Element | null) => text(b);

describe('uvalib-floorplan: choosing in the map', function () {
  this.timeout(30000);
  afterEach(async () => {
    await setViewport({ width: 900, height: 700 });
    await emulateMedia({ forcedColors: 'none' });
    await sendMouse({ type: 'move', position: [0, 0] });
  });

  for (const mode of MODES) {
    describe(mode, () => {
      it('each floor is one button, its title: 44px, the current one marked, one tab stop each', async () => {
        const el = await make(
          `<uvalib-floorplan ${attr(mode)} hide-search view="overview"></uvalib-floorplan>`,
          { data: shannon, floor: 'second-floor' },
        );
        const t = titles(el);
        expect(t.length).to.equal(shannon.floors.length);
        // Top floor first, each named by its label alone.
        expect(text(t[0])).to.equal(shannon.floors.at(-1)!.label);
        for (const b of t) {
          const r = b.getBoundingClientRect();
          expect(r.height, text(b)).to.be.at.least(MIN);
          expect(r.width, text(b)).to.be.at.least(MIN);
        }
        const current = t.filter((b) => b.getAttribute('aria-current') === 'true');
        expect(current.map((b) => text(b))).to.deep.equal(['Second floor - Shannon']);
        // The slab is a picture for the pointer: hidden from assistive technology, no tab stop.
        for (const row of root(el).querySelectorAll('.fp-stack-row')) {
          expect(row.querySelector('.fp-slab-perspective')!.getAttribute('aria-hidden')).to.equal(
            'true',
          );
          expect(row.querySelectorAll('button, a, [tabindex]').length).to.equal(1);
        }
        // Its summary describes it.
        const described = t.find((b) => b.hasAttribute('aria-describedby'));
        if (described) {
          for (const id of described.getAttribute('aria-describedby')!.split(' ')) {
            const scope = el.shadowRoot ?? document;
            expect(scope.querySelector(`#${CSS.escape(id)}`), id).to.not.equal(null);
          }
        }
        // Tab: from one floor's title to the next.
        t[0]!.focus();
        await sendKeys({ press: TAB });
        expect(focused(el)).to.equal(t[1]);
        await sendKeys({ press: TAB });
        expect(focused(el)).to.equal(t[2]);
        await expectNoAxeViolations(el);
        await inDarkMode(async () => {
          await el.updateComplete;
          await expectNoAxeViolations(el);
        });
      });

      it('a floor opens from its title button (keyboard) and from its slab (mouse)', async () => {
        const el = await make(
          `<uvalib-floorplan ${attr(mode)} hide-search hide-floor-buttons view="overview"></uvalib-floorplan>`,
          { data: shannon, floor: 'first-floor' },
        );
        const rec = recordAnalytics();
        const changes: unknown[] = [];
        el.addEventListener('uvalib-floorplan-floor-change', (e) =>
          changes.push((e as CustomEvent<{ floorId: string }>).detail.floorId),
        );
        const views: unknown[] = [];
        el.addEventListener('uvalib-floorplan-view-change', (e) =>
          views.push((e as CustomEvent<{ view: string }>).detail.view),
        );
        // The title, by keyboard: Enter.
        const third = titles(el).find((b) => text(b) === 'Third floor - Shannon')!;
        third.focus();
        await sendKeys({ press: 'Enter' });
        await el.updateComplete;
        await frame();
        expect(el.view).to.equal('floor');
        expect(el.floor).to.equal('third-floor');
        expect(changes).to.deep.equal(['third-floor']);
        expect(views).to.deep.equal(['floor']);
        expect(tracked(rec).at(-1)).to.deep.equal(['uvalib-floorplan', 'floor', 'overview', 3]);
        expect((focused(el) as Element | null)?.classList.contains('fp-viewport')).to.equal(true);

        // Back with the map's "All floors": focus on the current floor's title.
        root(el).querySelector<HTMLButtonElement>('.fp-all-floors')!.click();
        await el.updateComplete;
        await frame();
        expect(el.view).to.equal('overview');
        expect(views).to.deep.equal(['floor', 'overview']);
        expect(focused(el)).to.equal(
          titles(el).find((b) => b.getAttribute('aria-current') === 'true'),
        );

        // The slab, by mouse.
        const row = [...root(el).querySelectorAll('.fp-stack-row')].find((r) =>
          text(r).includes('Fifth floor'),
        )!;
        await mouseClick(row.querySelector('.fp-slab-3d')!);
        await el.updateComplete;
        expect(el.view).to.equal('floor');
        expect(el.floor).to.equal('fifth-floor');
        expect(tracked(rec).at(-1)).to.deep.equal(['uvalib-floorplan', 'floor', 'overview', 5]);
        rec.restore();
      });

      it('a drag on the stage still turns the 3D view and opens nothing', async () => {
        const el = await make(
          `<uvalib-floorplan ${attr(mode)} hide-search view="overview"></uvalib-floorplan>`,
          { data: shannon },
        );
        const stage = root(el).querySelector<HTMLElement>('.fp-stage-3d')!;
        const slab = root(el).querySelector<HTMLElement>('.fp-slab-3d')!;
        const before = slab.getAttribute('style');
        stage.scrollIntoView({ block: 'start' });
        const r = stage.getBoundingClientRect();
        const x = Math.round(r.right - 6);
        const y = Math.round(r.top + 6);
        await sendMouse({ type: 'move', position: [x, y] });
        await sendMouse({ type: 'down' });
        await sendMouse({ type: 'move', position: [x - 80, y + 60] });
        await sendMouse({ type: 'up' });
        await el.updateComplete;
        expect(slab.getAttribute('style')).to.not.equal(before);
        expect(el.view).to.equal('overview');
      });

      it('the library list in the 3D stack: same event and analytics as the picker, focus kept', async () => {
        await setViewport({ width: 320, height: 800 });
        const el = await make(
          `<uvalib-floorplan ${attr(mode)} hide-search hide-floor-buttons library="shannon"></uvalib-floorplan>`,
          { libraries: [clemons, shannon] },
        );
        expect(el.view).to.equal('overview');
        // hide-floor-buttons: no picker, no floor row.
        expect(root(el).querySelector('.fp-libraries')).to.equal(null);
        expect(root(el).querySelector('.fp-floors')).to.equal(null);
        const tg = toggle(el, 'library')!;
        expect(nameOf(tg)).to.equal('Shannon Library, choose library');
        expect(tg.getAttribute('aria-expanded')).to.equal('false');
        expect(tg.getBoundingClientRect().height).to.be.at.least(MIN);
        // The hint stays as text beside it.
        expect(text(root(el).querySelector('.fp-overview-hint'))).to.equal(
          'Choose a floor to open its map.',
        );
        const rec = recordAnalytics();
        const changed: string[] = [];
        el.addEventListener('uvalib-floorplan-library-change', (e) =>
          changed.push((e as CustomEvent<{ slug: string }>).detail.slug),
        );
        await mouseClick(tg);
        await el.updateComplete;
        expect(tg.getAttribute('aria-expanded')).to.equal('true');
        const list = root(el).querySelector('.fp-menu-list')!;
        expect(tg.getAttribute('aria-controls')).to.equal(list.id);
        expect(items(el).map((b) => text(b))).to.deep.equal(['Clemons Library', 'Shannon Library']);
        expect(items(el).map((b) => b.getAttribute('aria-current'))).to.deep.equal([null, 'true']);
        for (const b of items(el)) expect(b.getBoundingClientRect().height).to.be.at.least(MIN);
        // Open, at 320px: nothing wider than the frame.
        expect(document.documentElement.scrollWidth).to.be.at.most(320);
        await expectNoAxeViolations(el);
        await inDarkMode(async () => {
          await el.updateComplete;
          await expectNoAxeViolations(el);
        });
        // A real mouse click on an item (it must land in Safari and Firefox too).
        await mouseClick(items(el)[0]!);
        await el.updateComplete;
        await frame();
        await el.updateComplete;
        expect(changed).to.deep.equal(['clemons']);
        expect(el.library).to.equal('clemons');
        expect(tracked(rec).at(-1)).to.deep.equal(['uvalib-floorplan', 'library', 'picker', 1]);
        rec.restore();
        expect(root(el).querySelector('.fp-menu-list')).to.equal(null);
        expect(nameOf(toggle(el, 'library'))).to.equal('Clemons Library, choose library');
        expect(focused(el)).to.equal(toggle(el, 'library'));
        expect(text(root(el).querySelector('.fp-stage-3d'))).to.include(clemons.floors[0]!.label);
      });

      it('Escape closes the open list (and goes no further); a press outside closes it', async () => {
        const el = await make(
          `<uvalib-floorplan ${attr(mode)} hide-search library="shannon"></uvalib-floorplan>`,
          { libraries: [clemons, shannon] },
        );
        const escapes: KeyboardEvent[] = [];
        const listen = (e: Event) => escapes.push(e as KeyboardEvent);
        document.addEventListener('keydown', listen);
        try {
          toggle(el, 'library')!.focus();
          await sendKeys({ press: 'Enter' });
          await el.updateComplete;
          expect(items(el).length).to.equal(2);
          items(el)[1]!.focus();
          await sendKeys({ press: 'Escape' });
          await el.updateComplete;
          await frame();
          expect(root(el).querySelector('.fp-menu-list')).to.equal(null);
          expect(focused(el)).to.equal(toggle(el, 'library'));
          expect(escapes.filter((e) => e.key === 'Escape').length).to.equal(0);
          // Closed: Escape is the page's again.
          await sendKeys({ press: 'Escape' });
          expect(escapes.filter((e) => e.key === 'Escape').length).to.equal(1);
          // Tab past the list closes it.
          await sendKeys({ press: 'Enter' });
          await el.updateComplete;
          items(el)[1]!.focus();
          await sendKeys({ press: TAB });
          await el.updateComplete;
          expect(root(el).querySelector('.fp-menu-list')).to.equal(null);
          // A press outside closes it.
          toggle(el, 'library')!.click();
          await el.updateComplete;
          expect(items(el).length).to.equal(2);
          await sendMouse({ type: 'click', position: [2, 2] });
          await el.updateComplete;
          expect(root(el).querySelector('.fp-menu-list')).to.equal(null);
        } finally {
          document.removeEventListener('keydown', listen);
        }
      });

      it('a floor’s map: "All floors" and the floor list in a bar above the map, never over it', async () => {
        await setViewport({ width: 320, height: 800 });
        const el = await make(
          `<uvalib-floorplan ${attr(mode)} hide-search hide-floor-buttons view="floor" floor="fourth-floor"></uvalib-floorplan>`,
          { data: shannon },
        );
        expect(root(el).querySelector('.fp-floors')).to.equal(null);
        const bar = root(el).querySelector<HTMLElement>('.fp-stage-top.is-bar')!;
        const vp = root(el).querySelector<HTMLElement>('.fp-viewport')!;
        const all = root(el).querySelector<HTMLButtonElement>('.fp-all-floors')!;
        const tg = toggle(el, 'floor')!;
        expect(text(all)).to.equal('All floors');
        expect(nameOf(tg)).to.equal('Fourth floor - Shannon, choose floor');
        for (const b of [all, tg]) {
          const r = b.getBoundingClientRect();
          expect(r.height).to.be.at.least(MIN);
          expect(r.width).to.be.at.least(MIN);
        }
        // The bar is above the map: nothing of it covers a place button.
        expect(bar.getBoundingClientRect().bottom).to.be.at.most(
          vp.getBoundingClientRect().top + 0.5,
        );
        // The map keeps its own height (16rem at this width).
        const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
        expect(Math.round(vp.getBoundingClientRect().height)).to.equal(Math.round(16 * rem));
        expect(el.scrollWidth).to.be.at.most(el.clientWidth);
        expect(document.documentElement.scrollWidth).to.be.at.most(320);

        const rec = recordAnalytics();
        const changes: string[] = [];
        el.addEventListener('uvalib-floorplan-floor-change', (e) =>
          changes.push((e as CustomEvent<{ floorId: string }>).detail.floorId),
        );
        await mouseClick(tg);
        await el.updateComplete;
        expect(items(el).map((b) => text(b))).to.deep.equal(shannon.floors.map((f) => f.label));
        expect(items(el).filter((b) => b.getAttribute('aria-current') === 'true').length).to.equal(
          1,
        );
        expect(document.documentElement.scrollWidth).to.be.at.most(320);
        await expectNoAxeViolations(el);
        await inDarkMode(async () => {
          await el.updateComplete;
          await expectNoAxeViolations(el);
        });
        await mouseClick(items(el)[1]!);
        await el.updateComplete;
        await frame();
        await el.updateComplete;
        expect(el.floor).to.equal('second-floor');
        expect(el.view).to.equal('floor');
        expect(changes).to.deep.equal(['second-floor']);
        expect(tracked(rec).at(-1)).to.deep.equal(['uvalib-floorplan', 'floor', 'floors', 2]);
        rec.restore();
        expect(nameOf(toggle(el, 'floor'))).to.equal('Second floor - Shannon, choose floor');
        expect(focused(el)).to.equal(toggle(el, 'floor'));
        // The current floor again: the list closes, nothing changes.
        toggle(el, 'floor')!.click();
        await el.updateComplete;
        items(el)[1]!.click();
        await el.updateComplete;
        expect(root(el).querySelector('.fp-menu-list')).to.equal(null);
        expect(changes.length).to.equal(1);
      });

      it('by default the row above stays and a floor’s map has no bar; answer has neither', async () => {
        const el = await make(
          `<uvalib-floorplan ${attr(mode)} hide-search library="shannon" view="floor"></uvalib-floorplan>`,
          { libraries: [clemons, shannon] },
        );
        expect(root(el).querySelector('.fp-floors')).to.not.equal(null);
        expect(root(el).querySelector('.fp-libraries')).to.not.equal(null);
        expect(root(el).querySelector('.fp-all-floors')).to.equal(null);
        expect(toggle(el, 'floor')).to.equal(null);
        expect(root(el).querySelector('.fp-stage-top.is-bar, .fp-stage.has-bar')).to.equal(null);
        const answer = await make(`<uvalib-floorplan ${attr(mode)} answer></uvalib-floorplan>`, {
          data: shannon,
        });
        answer.locate(shannon.floors[1]!.locations[0]!.id);
        await answer.updateComplete;
        expect(root(answer).querySelector('.fp-stage')).to.not.equal(null);
        expect(
          root(answer).querySelector('.fp-menu, .fp-all-floors, .fp-stage-top.is-bar'),
        ).to.equal(null);
      });

      it('the map keeps its height under the bar: 26rem wide, 21rem compact or 30rem, the custom height', async () => {
        await setViewport({ width: 1100, height: 900 });
        const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
        const vpHeight = async (extra: string, width = '') => {
          const el = await make(
            `<uvalib-floorplan ${attr(mode)} hide-search hide-floor-buttons ${extra} view="floor" style="${width}"></uvalib-floorplan>`,
            { data: shannon },
          );
          const stage = root(el).querySelector('.fp-stage.has-bar')!;
          expect(stage, extra).to.not.equal(null);
          return Math.round(root(el).querySelector('.fp-viewport')!.getBoundingClientRect().height);
        };
        expect(await vpHeight('')).to.equal(Math.round(26 * rem));
        expect(await vpHeight('compact')).to.equal(Math.round(21 * rem));
        expect(await vpHeight('', 'display:block;width:31rem')).to.equal(Math.round(21 * rem));
        expect(await vpHeight('', '--uvalib-floorplan-height: 12rem')).to.equal(
          Math.round(12 * rem),
        );
      });

      it('inside another component’s shadow root, focus returns to the control after a choice', async () => {
        const outer = await fixture<HTMLDivElement>('<div></div>');
        const sr = outer.attachShadow({ mode: 'open' });
        const el = document.createElement('uvalib-floorplan') as UvalibFloorplan;
        if (mode === 'light') el.setAttribute('no-shadow-dom', '');
        el.setAttribute('hide-search', '');
        el.setAttribute('hide-floor-buttons', '');
        el.setAttribute('view', 'floor');
        sr.append(el);
        el.data = shannon;
        await el.updateComplete;
        await frame();
        toggle(el, 'floor')!.click();
        await el.updateComplete;
        items(el)[2]!.focus();
        await sendKeys({ press: 'Enter' });
        await el.updateComplete;
        await frame();
        expect(el.floor).to.equal('third-floor');
        const active = el.shadowRoot ? el.shadowRoot.activeElement : sr.activeElement;
        expect(active).to.equal(toggle(el, 'floor'));
      });

      it('one library: the hint is text, not a control', async () => {
        const el = await make(
          `<uvalib-floorplan ${attr(mode)} hide-search hide-floor-buttons view="overview"></uvalib-floorplan>`,
          { data: shannon },
        );
        expect(root(el).querySelector('.fp-menu')).to.equal(null);
        const hint = root(el).querySelector('.fp-overview-hint')!;
        expect(hint.tagName).to.equal('P');
        expect(text(hint)).to.equal('Choose a floor to open its map.');
      });

      it('forced colours: the floor titles and the map’s controls keep a border, the current one marked', async () => {
        await emulateMedia({ forcedColors: 'active' });
        if (!matchMedia('(forced-colors: active)').matches) return;
        const el = await make(
          `<uvalib-floorplan ${attr(mode)} hide-search library="shannon"></uvalib-floorplan>`,
          { libraries: [clemons, shannon], floor: 'first-floor' },
        );
        const current = titles(el).find((b) => b.getAttribute('aria-current') === 'true')!;
        const other = titles(el).find((b) => !b.hasAttribute('aria-current'))!;
        for (const b of [current, other, toggle(el, 'library')!]) {
          expect(getComputedStyle(b).borderTopStyle).to.equal('solid');
          expect(parseFloat(getComputedStyle(b).borderTopWidth)).to.be.at.least(1);
        }
        // Not by colour alone: underlined as well.
        expect(getComputedStyle(current).textDecorationLine).to.include('underline');
        expect(getComputedStyle(current).backgroundColor).to.not.equal(
          getComputedStyle(other).backgroundColor,
        );
      });
    });
  }
});
