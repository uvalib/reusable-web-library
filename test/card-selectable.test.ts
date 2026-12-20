// Selectable cards and card grids (issue #69): a labelled checkbox per card, the title an
// ordinary link, the selected state not by colour alone, the grid's selection bar and events.
import { expect, fixture, nextFrame } from '@open-wc/testing';
import { emulateMedia, sendKeys, setViewport } from '@web/test-runner-commands';
import '../src/components/uvalib-card/uvalib-card.js';
import '../src/components/uvalib-card-grid/uvalib-card-grid.js';
import type { UvalibCard } from '../src/components/uvalib-card/UvalibCard.js';
import type {
  SelectionChangeDetail,
  UvalibCardGrid,
} from '../src/components/uvalib-card-grid/UvalibCardGrid.js';
import { expectNoAxeViolations } from './helpers/axe.js';
import { recordAnalytics } from './helpers/analytics.js';
import { inDarkMode } from './helpers/dark.js';
import { focusFromTop, TAB } from './helpers/keys.js';

const root = (el: Element): ParentNode => el.shadowRoot ?? el;
const boxOf = (el: Element) => root(el).querySelector<HTMLInputElement>('input.card-select-input');
const linkOf = (el: Element) => root(el).querySelector<HTMLAnchorElement>('a.title-link');
const cardBox = (el: Element) => root(el).querySelector<HTMLElement>('.card')!;

/** Deepest focused element, through shadow roots. */
function deepActive(): Element | null {
  let a = document.activeElement;
  while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement;
  return a;
}

/** The text an `aria-labelledby` list names, read in the element's own root (flattening slots). */
function labelledByText(input: HTMLInputElement): string {
  const r = input.getRootNode() as Document | ShadowRoot;
  const flat = (n: Node): string => {
    if (n instanceof HTMLSlotElement) return n.assignedNodes({ flatten: true }).map(flat).join('');
    if (n.nodeType === Node.TEXT_NODE) return n.textContent ?? '';
    return [...n.childNodes].map(flat).join('');
  };
  return (input.getAttribute('aria-labelledby') ?? '')
    .split(/\s+/)
    .map((id) => {
      const el = r.getElementById(id);
      return el ? flat(el).trim() : `#${id}?`;
    })
    .join(' ');
}

const cancelLinks = (e: Event) => {
  if (e.composedPath().some((n) => n instanceof HTMLAnchorElement)) e.preventDefault();
};

for (const mode of ['shadow', 'no-shadow-dom'] as const) {
  const attr = mode === 'no-shadow-dom' ? 'no-shadow-dom' : '';

  describe(`selectable uvalib-card (${mode})`, () => {
    beforeEach(() => document.addEventListener('click', cancelLinks));
    afterEach(() => document.removeEventListener('click', cancelLinks));

    const make = (attrs = '', inner = '<span slot="heading">Rotunda</span>An excerpt.') =>
      fixture<UvalibCard>(`<uvalib-card ${attr} ${attrs}>${inner}</uvalib-card>`);

    it('leaves a card without selectable exactly as it was: no checkbox, stretched link, arrow', async () => {
      const el = await make('href="#r"');
      expect(boxOf(el)).to.equal(null);
      expect(getComputedStyle(linkOf(el)!, '::after').content).to.not.equal('none');
      expect(!!root(el).querySelector('.arrow')).to.equal(true);
    });

    it('renders a real checkbox named “Select” and the title, and an ordinary title link', async () => {
      const el = await make('selectable item-id="b1" href="#r"');
      const box = boxOf(el)!;
      expect(box.type).to.equal('checkbox');
      expect(labelledByText(box)).to.equal('Select Rotunda');
      expect(box.closest('label')).to.not.equal(null);
      const link = linkOf(el)!;
      expect(getComputedStyle(link, '::after').content).to.equal('none');
      expect(!!root(el).querySelector('.arrow')).to.equal(false);
      // The label is the 44px target; the card itself is not.
      const label = box.closest('label')!.getBoundingClientRect();
      expect(label.height).to.be.at.least(44);
      expect(label.width).to.be.at.least(44);
      expect(cardBox(el).getBoundingClientRect().height).to.be.greaterThan(label.height);
    });

    it('announces a new tab only on the link, even with a selectable heading', async () => {
      const el = await make('selectable item-id="b1" new-tab href="#r"');
      expect(linkOf(el)!.textContent).to.include('(opens in a new tab)');
      expect(labelledByText(boxOf(el)!)).to.equal('Select Rotunda');
      el.href = undefined;
      await el.updateComplete;
      expect(linkOf(el)).to.equal(null);
      expect(root(el).querySelector('.link-hint')).to.equal(null);
    });

    it('a click on the card body does not select it; the checkbox does, with an event', async () => {
      const el = await make('selectable item-id="b1"');
      const seen: unknown[] = [];
      el.addEventListener('uvalib-card-select', (e) => seen.push((e as CustomEvent).detail));
      root(el).querySelector<HTMLElement>('.excerpt')!.click();
      expect(el.selected).to.equal(false);
      boxOf(el)!.click();
      await el.updateComplete;
      expect(el.selected).to.equal(true);
      expect(el.hasAttribute('selected')).to.equal(true);
      expect(seen).to.deep.equal([{ id: 'b1', selected: true }]);
    });

    it('the visible label toggles it too', async () => {
      const el = await make('selectable id="b2"');
      root(el).querySelector<HTMLElement>('.card-select-text')!.click();
      await el.updateComplete;
      expect(el.selected).to.equal(true);
      expect(el.selectionId).to.equal('b2');
    });

    it('a canceled select event undoes the change', async () => {
      const el = await make('selectable item-id="b1"');
      el.addEventListener('uvalib-card-select', (e) => e.preventDefault());
      boxOf(el)!.click();
      await el.updateComplete;
      expect(el.selected).to.equal(false);
      expect(boxOf(el)!.checked).to.equal(false);
    });

    it('setting selected from script ticks the box and fires nothing', async () => {
      const el = await make('selectable item-id="b1"');
      let fired = 0;
      el.addEventListener('uvalib-card-select', () => fired++);
      el.selected = true;
      await el.updateComplete;
      expect(boxOf(el)!.checked).to.equal(true);
      el.selected = false;
      await el.updateComplete;
      expect(boxOf(el)!.checked).to.equal(false);
      expect(fired).to.equal(0);
    });

    it('allows other links and buttons in a selectable card without a warning', async () => {
      const warns: string[] = [];
      const orig = console.warn;
      console.warn = (...a: unknown[]) => void warns.push(a.join(' '));
      try {
        const el = await make(
          'selectable item-id="b1" href="#r"',
          '<span slot="heading">Rotunda</span><a slot="actions" href="#pdf">PDF</a>',
        );
        await nextFrame();
        await el.updateComplete;
      } finally {
        console.warn = orig;
      }
      expect(warns.filter((w) => w.includes('must not contain'))).to.deep.equal([]);
    });

    it('warns once when a selectable card has no item-id or id', async () => {
      const warns: string[] = [];
      const orig = console.warn;
      console.warn = (...a: unknown[]) => void warns.push(a.join(' '));
      try {
        await make('selectable');
      } finally {
        console.warn = orig;
      }
      expect(warns.filter((w) => w.includes('item-id')).length).to.equal(1);
    });

    it('shows the selected state with a thicker edge as well as the tick', async () => {
      const el = await make('selectable item-id="b1"');
      const before = getComputedStyle(cardBox(el)).boxShadow;
      el.selected = true;
      await el.updateComplete;
      await Promise.all(
        cardBox(el)
          .getAnimations()
          .map((a) => a.finished),
      );
      const after = getComputedStyle(cardBox(el));
      expect(after.boxShadow).to.not.equal(before);
      expect(after.boxShadow).to.match(/2px/);
      expect(boxOf(el)!.checked).to.equal(true);
    });

    it('draws the selected edge in Highlight, 3px, in forced colors', async () => {
      const el = await make('selectable item-id="b1" selected');
      await emulateMedia({ forcedColors: 'active' });
      try {
        await nextFrame();
        expect(getComputedStyle(cardBox(el)).borderTopWidth).to.equal('3px');
      } finally {
        await emulateMedia({ forcedColors: 'none' });
      }
    });

    it('keyboard: Tab reaches the checkbox then the title link; Space toggles', async () => {
      const el = await make('selectable item-id="b1" href="#r"');
      focusFromTop();
      await sendKeys({ press: TAB });
      expect(deepActive() === boxOf(el)).to.equal(true);
      await sendKeys({ press: 'Space' });
      await el.updateComplete;
      expect(el.selected).to.equal(true);
      await sendKeys({ press: TAB });
      expect(deepActive() === linkOf(el)).to.equal(true);
    });

    it('reports select and unselect to analytics, never the id or title, and not on render', async () => {
      const rec = recordAnalytics();
      try {
        const el = await make('selectable item-id="secret-id"');
        await nextFrame();
        expect(rec.events).to.deep.equal([]);
        boxOf(el)!.click();
        boxOf(el)!.click();
        el.selected = true; // script: not reported
        expect(rec.of('uvalib-analytics-event').map((d) => d.event)).to.deep.equal([
          ['uvalib-card', 'card-select', 'single'],
          ['uvalib-card', 'card-unselect', 'single'],
        ]);
        expect(JSON.stringify(rec.events)).to.not.include('secret');
        expect(JSON.stringify(rec.events)).to.not.include('Rotunda');
      } finally {
        rec.restore();
      }
    });
  });

  describe(`selectable uvalib-card-grid (${mode})`, () => {
    beforeEach(() => document.addEventListener('click', cancelLinks));
    afterEach(async () => {
      document.removeEventListener('click', cancelLinks);
      await setViewport({ width: 800, height: 600 });
    });

    const card = (id: string, title: string) =>
      `<uvalib-card ${attr} item-id="${id}" href="#${id}"><span slot="heading">${title}</span>An excerpt about ${title}.</uvalib-card>`;
    const makeGrid = async (attrs = 'selectable') => {
      const grid = await fixture<UvalibCardGrid>(
        `<div><h2>Results</h2><uvalib-card-grid ${attr} ${attrs}>${card('a', 'Alpha')}${card('b', 'Beta')}${card('c', 'Gamma')}</uvalib-card-grid></div>`,
      ).then((d) => d.querySelector<UvalibCardGrid>('uvalib-card-grid')!);
      await grid.updateComplete;
      await nextFrame();
      const cards = [...grid.querySelectorAll<UvalibCard>('uvalib-card')];
      await Promise.all(cards.map((c) => c.updateComplete));
      await grid.updateComplete;
      return { grid, cards };
    };
    const bar = (g: Element) => root(g).querySelector<HTMLElement>('.selection-bar')!;
    const countText = (g: Element) =>
      root(g).querySelector('.selection-bar__count')!.textContent!.trim();
    const clearBtn = (g: Element) => root(g).querySelector<HTMLButtonElement>('.selection-clear')!;

    it('without selectable: no checkboxes and no bar', async () => {
      const { grid, cards } = await makeGrid('');
      expect(cards.every((c) => !boxOf(c))).to.equal(true);
      expect(bar(grid).hidden).to.equal(true);
    });

    it('makes its cards selectable and shows “None selected” in a status', async () => {
      const { grid, cards } = await makeGrid();
      expect(cards.every((c) => c.selectable && !!boxOf(c))).to.equal(true);
      expect(bar(grid).hidden).to.equal(false);
      expect(countText(grid)).to.equal('None selected');
      expect(root(grid).querySelector('.selection-bar__count')!.getAttribute('role')).to.equal(
        'status',
      );
      expect(clearBtn(grid).getAttribute('aria-disabled')).to.equal('true');
    });

    it('reports a visitor toggle with the selected ids, and counts', async () => {
      const { grid, cards } = await makeGrid();
      const seen: SelectionChangeDetail[] = [];
      grid.addEventListener('uvalib-selection-change', (e) =>
        seen.push((e as CustomEvent<SelectionChangeDetail>).detail),
      );
      boxOf(cards[2]!)!.click();
      await Promise.resolve();
      boxOf(cards[0]!)!.click();
      await Promise.resolve();
      await grid.updateComplete;
      expect(seen).to.deep.equal([
        { selected: ['c'], reason: 'toggle', id: 'c' },
        { selected: ['a', 'c'], reason: 'toggle', id: 'a' },
      ]);
      expect(grid.selectedIds).to.deep.equal(['a', 'c']);
      expect(countText(grid)).to.equal('2 selected');
      expect(clearBtn(grid).getAttribute('aria-disabled')).to.equal('false');
    });

    it('does not report a toggle the page canceled', async () => {
      const { grid, cards } = await makeGrid();
      let fired = 0;
      grid.addEventListener('uvalib-selection-change', () => fired++);
      document.addEventListener('uvalib-card-select', (e) => e.preventDefault(), { once: true });
      boxOf(cards[1]!)!.click();
      await Promise.resolve();
      await grid.updateComplete;
      expect(fired).to.equal(0);
      expect(grid.selectedIds).to.deep.equal([]);
      expect(countText(grid)).to.equal('None selected');
    });

    it('Clear clears them all, reports it, and keeps focus on Clear', async () => {
      const { grid, cards } = await makeGrid();
      boxOf(cards[0]!)!.click();
      boxOf(cards[1]!)!.click();
      await Promise.resolve();
      await grid.updateComplete;
      const seen: SelectionChangeDetail[] = [];
      grid.addEventListener('uvalib-selection-change', (e) =>
        seen.push((e as CustomEvent<SelectionChangeDetail>).detail),
      );
      clearBtn(grid).focus();
      clearBtn(grid).click();
      await grid.updateComplete;
      await Promise.all(cards.map((c) => c.updateComplete));
      expect(seen).to.deep.equal([{ selected: [], reason: 'clear' }]);
      expect(cards.every((c) => !c.selected && !boxOf(c)!.checked)).to.equal(true);
      expect(countText(grid)).to.equal('None selected');
      expect(deepActive() === clearBtn(grid)).to.equal(true);
      // Nothing to clear: no event.
      clearBtn(grid).click();
      expect(seen.length).to.equal(1);
    });

    it('selectedIds and clearSelection() set the selection without an event; the count follows', async () => {
      const { grid, cards } = await makeGrid();
      let fired = 0;
      grid.addEventListener('uvalib-selection-change', () => fired++);
      grid.selectedIds = ['b', 'c'];
      await grid.updateComplete;
      expect(cards.map((c) => c.selected)).to.deep.equal([false, true, true]);
      expect(countText(grid)).to.equal('2 selected');
      cards[1]!.selected = false; // a card set directly
      await new Promise((r) => setTimeout(r));
      await grid.updateComplete;
      expect(countText(grid)).to.equal('1 selected');
      grid.clearSelection();
      await grid.updateComplete;
      expect(countText(grid)).to.equal('None selected');
      expect(fired).to.equal(0);
    });

    it('turning selectable off undoes it on the cards it set; no-selection-bar hides the bar', async () => {
      const { grid, cards } = await makeGrid('selectable no-selection-bar');
      expect(bar(grid).hidden).to.equal(true);
      grid.selectable = false;
      await grid.updateComplete;
      await Promise.all(cards.map((c) => c.updateComplete));
      expect(cards.every((c) => !c.selectable && !boxOf(c))).to.equal(true);
    });

    it('a card moved out of the grid goes back to how it was; one appended joins', async () => {
      const { grid, cards } = await makeGrid();
      const out = document.createElement('div');
      grid.parentElement!.append(out);
      out.append(cards[0]!);
      await new Promise((r) => setTimeout(r));
      await cards[0]!.updateComplete;
      expect(cards[0]!.selectable).to.equal(false);
      const added = document.createElement('uvalib-card') as UvalibCard;
      if (attr) added.setAttribute('no-shadow-dom', '');
      added.setAttribute('item-id', 'd');
      added.innerHTML = '<span slot="heading">Delta</span>';
      grid.append(added);
      grid.selectedIds = ['b', 'd'];
      expect(grid.selectedIds).to.deep.equal(['b', 'd']);
      await new Promise((r) => setTimeout(r));
      await grid.updateComplete;
      expect(added.selectable).to.equal(true);
    });

    it('removing item-id falls back to the id without an error', async () => {
      const { cards } = await makeGrid();
      cards[0]!.id = 'fallback';
      cards[0]!.removeAttribute('item-id');
      await cards[0]!.updateComplete;
      expect(cards[0]!.selectionId).to.equal('fallback');
    });

    it('reports Clear to analytics without ids', async () => {
      const { grid, cards } = await makeGrid();
      boxOf(cards[0]!)!.click();
      await Promise.resolve();
      await grid.updateComplete;
      const rec = recordAnalytics();
      try {
        clearBtn(grid).click();
        expect(rec.of('uvalib-analytics-event').map((d) => d.event)).to.deep.equal([
          ['uvalib-card-grid', 'selection-clear'],
        ]);
      } finally {
        rec.restore();
      }
    });

    it('passes axe, light and dark, with a card selected', async () => {
      const { grid, cards } = await makeGrid();
      cards[1]!.selected = true;
      await cards[1]!.updateComplete;
      await expectNoAxeViolations(grid.parentElement!);
      await inDarkMode(async () => {
        await nextFrame();
        await expectNoAxeViolations(grid.parentElement!);
      });
    });

    it('fits 320px with no sideways scroll', async () => {
      await setViewport({ width: 320, height: 640 });
      const { grid } = await makeGrid();
      await nextFrame();
      expect(grid.scrollWidth).to.be.at.most(grid.clientWidth + 1);
      const b = bar(grid);
      expect(b.scrollWidth).to.be.at.most(b.clientWidth + 1);
    });
  });
}
