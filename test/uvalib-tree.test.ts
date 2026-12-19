import { expect, fixture, nextFrame, waitUntil } from '@open-wc/testing';
import { emulateMedia, sendKeys, sendMouse, setViewport } from '@web/test-runner-commands';
import '../src/components/uvalib-tree/uvalib-tree.js';
import type {
  TreeActivateDetail,
  TreeLoadDetail,
  TreeNode,
  TreeSelectionDetail,
  TreeToggleDetail,
  UvalibTree,
} from '../src/components/uvalib-tree/UvalibTree.js';
import { expectNoAxeViolations } from './helpers/axe.js';
import { recordAnalytics } from './helpers/analytics.js';
import { inDarkMode } from './helpers/dark.js';
import { focusFromTop, TAB } from './helpers/keys.js';

const root = (el: Element): ParentNode => el.shadowRoot ?? el;
const items = (el: Element) => [...root(el).querySelectorAll<HTMLElement>('[role="treeitem"]')];
/** A tree item by its label's text. */
const item = (el: Element, label: string) => {
  const found = items(el).find((r) => r.querySelector('.name')!.textContent!.trim() === label);
  if (!found) throw new Error(`no item "${label}"`);
  return found;
};
const labels = (el: Element) => items(el).map((r) => r.querySelector('.name')!.textContent!.trim());
const active = () => {
  let a = document.activeElement;
  while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement;
  return a;
};
const focusedLabel = () =>
  active()?.getAttribute('role') === 'treeitem'
    ? active()!.querySelector('.name')!.textContent!.trim()
    : null;
const status = (el: Element) =>
  root(el).querySelector<HTMLElement>('.visually-hidden[role="status"]')!.textContent!.trim();
/** The text an id list points at (aria-labelledby / aria-describedby), in the element's root. */
const refText = (el: Element, ids: string | null) =>
  (ids ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .map((id) => {
      const r = el.shadowRoot ?? document;
      return r.getElementById(id)!.textContent!.replace(/\s+/g, ' ').trim();
    })
    .filter(Boolean)
    .join(' | ');

const data = (): TreeNode[] => [
  {
    id: 'mss-1',
    label: 'Papers of the Carr family',
    dates: '1780–1920',
    href: '#collection',
    expanded: true,
    children: [
      {
        id: 's1',
        label: 'Series I: Correspondence',
        dates: '1780–1860',
        detail: '4 boxes',
        badges: ['Digitized'],
        children: [
          {
            id: 'b1',
            label: 'Box 1',
            children: [
              { id: 'f1', label: 'Folder 1: Letters to Dabney Carr', dates: '1780–1790' },
              { id: 'f2', label: 'Folder 2: Letters from Peter Carr', href: '#f2' },
            ],
          },
          { id: 'b2', label: 'Box 2', hasChildren: true },
        ],
      },
      {
        id: 's2',
        label: 'Series II: Account books',
        badges: [{ label: 'Restricted', tone: 'danger' }],
        children: [{ id: 'b3', label: 'Box 3' }],
      },
      { id: 's3', label: 'Series III: Photographs', detail: '1 box' },
    ],
  },
];

/** Cancel every link click that reaches the document, so no test navigates. */
function noNavigation() {
  const stop = (e: Event) => {
    if (e.composedPath().some((n) => n instanceof HTMLAnchorElement)) e.preventDefault();
  };
  document.addEventListener('click', stop);
  return () => document.removeEventListener('click', stop);
}

for (const mode of ['shadow', 'no-shadow-dom'] as const) {
  describe(`uvalib-tree (${mode})`, () => {
    const attr = mode === 'no-shadow-dom' ? 'no-shadow-dom' : '';
    let restore: () => void;
    beforeEach(() => {
      restore = noNavigation();
    });
    afterEach(async () => {
      restore();
      await setViewport({ width: 800, height: 600 });
    });

    async function make(attrs = '', nodes: TreeNode[] = data()) {
      const el = await fixture<UvalibTree>(
        `<uvalib-tree ${attr} label="Carr family papers" ${attrs}></uvalib-tree>`,
      );
      el.nodes = nodes;
      await el.updateComplete;
      return el;
    }

    it('is a named tree of the open branches only, levels and positions given, one tab stop', async () => {
      const el = await make();
      const tree = root(el).querySelector('[role="tree"]')!;
      expect(tree.getAttribute('aria-label')).to.equal('Carr family papers');
      expect(tree.hasAttribute('aria-multiselectable')).to.equal(false);
      // The collection is open (expanded: true); its series are drawn, nothing below them.
      expect(labels(el)).to.deep.equal([
        'Papers of the Carr family',
        'Series I: Correspondence',
        'Series II: Account books',
        'Series III: Photographs',
      ]);
      const coll = item(el, 'Papers of the Carr family');
      expect(coll.localName).to.equal('a');
      expect(coll.getAttribute('aria-expanded')).to.equal('true');
      expect(coll.getAttribute('aria-level')).to.equal('1');
      const s2 = item(el, 'Series II: Account books');
      expect(s2.localName).to.equal('div');
      expect(s2.getAttribute('aria-expanded')).to.equal('false');
      expect(s2.getAttribute('aria-level')).to.equal('2');
      expect(s2.getAttribute('aria-posinset')).to.equal('2');
      expect(s2.getAttribute('aria-setsize')).to.equal('3');
      const s3 = item(el, 'Series III: Photographs');
      expect(s3.hasAttribute('aria-expanded'), 'a leaf has no aria-expanded').to.equal(false);
      // The group belongs to its parent item.
      const group = root(el).querySelector('[role="group"]')!;
      expect(coll.getAttribute('aria-owns')).to.equal(group.id);
      // One tab stop, the first node.
      expect(
        items(el)
          .filter((r) => r.tabIndex === 0)
          .map((r) => r === coll),
      ).to.deep.equal([true]);
      // The name is the visible text (the label and dates, the detail and badges); "Link" describes it.
      const s1 = item(el, 'Series I: Correspondence');
      expect(refText(el, s1.getAttribute('aria-labelledby'))).to.equal(
        'Series I: Correspondence 1780–1860 | 4 boxes Digitized',
      );
      expect(s1.hasAttribute('aria-describedby')).to.equal(false);
      expect(refText(el, coll.getAttribute('aria-describedby'))).to.equal('Link');
      expect(coll.getAttribute('href')).to.equal('#collection');
      expect(s2.querySelector('.badge--danger')!.textContent!.trim()).to.equal('Restricted');
    });

    it('keys: Up, Down, Home, End, Right opens then enters, Left closes then goes up', async () => {
      const el = await make();
      focusFromTop();
      await sendKeys({ press: TAB });
      expect(focusedLabel()).to.equal('Papers of the Carr family');
      await sendKeys({ press: 'ArrowDown' });
      expect(focusedLabel()).to.equal('Series I: Correspondence');
      await sendKeys({ press: 'ArrowRight' });
      await el.updateComplete;
      expect(item(el, 'Series I: Correspondence').getAttribute('aria-expanded')).to.equal('true');
      expect(focusedLabel(), 'Right opens, focus stays').to.equal('Series I: Correspondence');
      await sendKeys({ press: 'ArrowRight' });
      expect(focusedLabel()).to.equal('Box 1');
      await sendKeys({ press: 'End' });
      expect(focusedLabel()).to.equal('Series III: Photographs');
      await sendKeys({ press: 'Home' });
      expect(focusedLabel()).to.equal('Papers of the Carr family');
      await sendKeys({ press: 'ArrowDown' });
      await sendKeys({ press: 'ArrowDown' });
      expect(focusedLabel()).to.equal('Box 1');
      await sendKeys({ press: 'ArrowLeft' });
      expect(focusedLabel(), 'Left on a closed node goes to the parent').to.equal(
        'Series I: Correspondence',
      );
      await sendKeys({ press: 'ArrowLeft' });
      await el.updateComplete;
      expect(item(el, 'Series I: Correspondence').getAttribute('aria-expanded')).to.equal('false');
      expect(labels(el)).to.not.include('Box 1');
      await sendKeys({ press: 'ArrowUp' });
      expect(focusedLabel()).to.equal('Papers of the Carr family');
      await sendKeys({ press: 'ArrowUp' });
      expect(focusedLabel(), 'stays at the top').to.equal('Papers of the Carr family');
      // Only one tab stop, wherever focus went.
      expect(items(el).filter((r) => r.tabIndex === 0).length).to.equal(1);
    });

    it('type-ahead moves to the next label starting with the letters; * opens the siblings', async () => {
      const el = await make();
      item(el, 'Papers of the Carr family').focus();
      await sendKeys({ press: 's' });
      expect(focusedLabel()).to.equal('Series I: Correspondence');
      await sendKeys({ press: 's' });
      expect(focusedLabel(), 'the same letter again: the next match').to.equal(
        'Series II: Account books',
      );
      await new Promise((r) => setTimeout(r, 600));
      await sendKeys({ type: 'pa' });
      expect(focusedLabel()).to.equal('Papers of the Carr family');
      await sendKeys({ press: 'ArrowDown' });
      await sendKeys({ press: '*' });
      await el.updateComplete;
      expect(item(el, 'Series I: Correspondence').getAttribute('aria-expanded')).to.equal('true');
      expect(item(el, 'Series II: Account books').getAttribute('aria-expanded')).to.equal('true');
      expect(labels(el)).to.include('Box 3');
      // Box 2 is lazy: * leaves it closed (no load storm).
      expect(item(el, 'Box 2').getAttribute('aria-expanded')).to.equal('false');
    });

    it('Enter follows a link (cancelable activate); on a parent without one it opens and closes', async () => {
      const el = await make();
      const acts: TreeActivateDetail[] = [];
      const clicks: string[] = [];
      el.addEventListener('uvalib-tree-activate', (e) => {
        const ev = e as CustomEvent<TreeActivateDetail>;
        acts.push(ev.detail);
        if (ev.detail.id === 'mss-1') ev.preventDefault(); // the app routes it
      });
      const link = item(el, 'Papers of the Carr family');
      link.addEventListener('click', (e) => clicks.push(String(e.defaultPrevented)));
      link.focus();
      await sendKeys({ press: 'Enter' });
      expect(acts.map((a) => [a.id, a.href])).to.deep.equal([['mss-1', '#collection']]);
      // Enter is the link's own click, which the cancel prevented.
      await waitUntil(() => clicks.length === 1);
      expect(item(el, 'Papers of the Carr family').getAttribute('aria-expanded')).to.equal('true');
      await sendKeys({ press: 'ArrowDown' });
      const toggles: TreeToggleDetail[] = [];
      el.addEventListener('uvalib-tree-toggle', (e) =>
        toggles.push((e as CustomEvent<TreeToggleDetail>).detail),
      );
      await sendKeys({ press: 'Enter' });
      await el.updateComplete;
      expect(item(el, 'Series I: Correspondence').getAttribute('aria-expanded')).to.equal('true');
      await sendKeys({ press: ' ' });
      await el.updateComplete;
      expect(item(el, 'Series I: Correspondence').getAttribute('aria-expanded')).to.equal('false');
      expect(toggles.map((t) => [t.id, t.expanded])).to.deep.equal([
        ['s1', true],
        ['s1', false],
      ]);
      // A cancelled activate on a parent without a link keeps it as it was.
      el.addEventListener('uvalib-tree-activate', (e) => e.preventDefault());
      await sendKeys({ press: 'Enter' });
      await el.updateComplete;
      expect(item(el, 'Series I: Correspondence').getAttribute('aria-expanded')).to.equal('false');
    });

    it('mouse: the caret opens and closes (never following the link); a row click focuses and toggles', async () => {
      const el = await make();
      const acts: string[] = [];
      el.addEventListener('uvalib-tree-activate', (e) =>
        acts.push((e as CustomEvent<TreeActivateDetail>).detail.id),
      );
      const coll = item(el, 'Papers of the Carr family');
      const caret = coll.querySelector<HTMLElement>('.caret')!;
      let prevented = false;
      el.addEventListener('click', (e) => (prevented = e.defaultPrevented));
      const r = caret.getBoundingClientRect();
      expect(r.width).to.be.at.least(44);
      expect(r.height).to.be.at.least(44);
      await sendMouse({
        type: 'click',
        position: [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)],
      });
      await el.updateComplete;
      expect(item(el, 'Papers of the Carr family').getAttribute('aria-expanded')).to.equal('false');
      expect(prevented, 'the caret click is not a link click').to.equal(true);
      expect(acts).to.deep.equal([]);
      expect(focusedLabel()).to.equal('Papers of the Carr family');
      caret.click();
      await el.updateComplete;
      const s2 = item(el, 'Series II: Account books');
      const b = s2.querySelector('.name')!.getBoundingClientRect();
      await sendMouse({
        type: 'click',
        position: [Math.round(b.x + 4), Math.round(b.y + b.height / 2)],
      });
      await el.updateComplete;
      expect(focusedLabel()).to.equal('Series II: Account books');
      expect(s2.getAttribute('aria-expanded')).to.equal('true');
      expect(acts).to.deep.equal(['s2']);
      expect(items(el).filter((x) => x.tabIndex === 0).length).to.equal(1);
    });

    it('loads children on demand: loading line, busy, announced; then the children, announced', async () => {
      const el = await make();
      const loads: TreeLoadDetail[] = [];
      let resolve!: (n: TreeNode[]) => void;
      el.addEventListener('uvalib-tree-load', (e) => {
        const d = (e as CustomEvent<TreeLoadDetail>).detail;
        loads.push(d);
        d.supply(new Promise<TreeNode[]>((r) => (resolve = r)));
      });
      item(el, 'Series I: Correspondence').focus();
      await sendKeys({ press: 'ArrowRight' });
      await el.updateComplete;
      await sendKeys({ press: 'ArrowDown' });
      await sendKeys({ press: 'ArrowDown' });
      expect(focusedLabel()).to.equal('Box 2');
      await sendKeys({ press: 'ArrowRight' });
      await el.updateComplete;
      expect(loads.map((l) => l.id)).to.deep.equal(['b2']);
      const box2 = item(el, 'Box 2');
      expect(box2.getAttribute('aria-expanded')).to.equal('true');
      expect(box2.getAttribute('aria-busy')).to.equal('true');
      const msg = root(el).querySelector<HTMLElement>('.msg')!;
      expect(msg.textContent!.trim()).to.equal('Loading…');
      expect(msg.getAttribute('aria-hidden')).to.equal('true');
      expect(status(el)).to.equal('Box 2: Loading…');
      // Opening again while it loads asks no second time.
      await sendKeys({ press: 'ArrowLeft' });
      await sendKeys({ press: 'ArrowRight' });
      expect(loads.length).to.equal(1);
      resolve([
        { id: 'f3', label: 'Folder 3' },
        { id: 'f4', label: 'Folder 4' },
      ]);
      await waitUntil(() => labels(el).includes('Folder 4'));
      expect(item(el, 'Box 2').hasAttribute('aria-busy')).to.equal(false);
      expect(status(el)).to.equal('Box 2: Loaded');
      expect(item(el, 'Folder 3').getAttribute('aria-level')).to.equal('4');
      expect(item(el, 'Folder 4').getAttribute('aria-setsize')).to.equal('2');
      expect(focusedLabel(), 'focus stays on the parent').to.equal('Box 2');
      await sendKeys({ press: 'ArrowRight' });
      expect(focusedLabel()).to.equal('Folder 3');
    });

    it('a failed load closes the node, shows and announces the error; opening again retries', async () => {
      const el = await make('', [{ id: 'c', label: 'Collection', hasChildren: true }]);
      let n = 0;
      el.addEventListener('uvalib-tree-load', (e) => {
        const d = (e as CustomEvent<TreeLoadDetail>).detail;
        n++;
        if (n === 1) d.supply(Promise.reject(new Error('Server busy.')));
        else d.supply([{ id: 'x', label: 'Series 1' }]); // an array: shown at once
      });
      const rec = recordAnalytics();
      try {
        item(el, 'Collection').focus();
        await sendKeys({ press: 'ArrowRight' });
        await waitUntil(() => root(el).querySelector('.error'), 'no error shown');
        const c = item(el, 'Collection');
        expect(c.getAttribute('aria-expanded')).to.equal('false');
        const err = root(el).querySelector('.error')!;
        expect(err.textContent!.replace(/\s+/g, ' ').trim()).to.equal(
          'Couldn’t load the contents. Open it again to retry. Server busy.',
        );
        expect(refText(el, c.getAttribute('aria-describedby'))).to.include('Server busy.');
        expect(status(el)).to.equal(
          'Collection: Couldn’t load the contents. Open it again to retry. Server busy.',
        );
        await sendKeys({ press: 'ArrowRight' });
        await el.updateComplete;
        expect(labels(el)).to.deep.equal(['Collection', 'Series 1']);
        expect(root(el).querySelector('.error')).to.equal(null);
        const errors = rec
          .of('uvalib-analytics-event')
          .filter((d) => (d.event as string[])[1] === 'error');
        expect(errors.map((d) => d.event)).to.deep.equal([
          ['uvalib-tree', 'error', 'children-load'],
        ]);
      } finally {
        rec.restore();
      }
    });

    it('a cancelled load keeps the node closed; setChildren() fills it later; [] makes a leaf', async () => {
      const el = await make('', [
        { id: 'a', label: 'Alpha', hasChildren: true },
        { id: 'b', label: 'Beta', hasChildren: true },
      ]);
      let cancel = true;
      el.addEventListener('uvalib-tree-load', (e) => {
        if (cancel) e.preventDefault();
      });
      item(el, 'Alpha').focus();
      await sendKeys({ press: 'ArrowRight' });
      await el.updateComplete;
      expect(item(el, 'Alpha').getAttribute('aria-expanded')).to.equal('false');
      cancel = false;
      await sendKeys({ press: 'ArrowRight' });
      await el.updateComplete;
      expect(item(el, 'Alpha').getAttribute('aria-busy')).to.equal('true');
      el.setChildren('a', [{ id: 'a1', label: 'Alpha one' }]);
      await el.updateComplete;
      expect(labels(el)).to.deep.equal(['Alpha', 'Alpha one', 'Beta']);
      el.addEventListener('uvalib-tree-load', (e) =>
        (e as CustomEvent<TreeLoadDetail>).detail.supply([]),
      );
      el.expand('b');
      await el.updateComplete;
      const beta = item(el, 'Beta');
      expect(beta.hasAttribute('aria-expanded'), 'no children: a leaf').to.equal(false);
      expect(beta.querySelector('.caret')).to.equal(null);
      expect(el.expanded).to.include('a');
    });

    it('checkbox mode: aria-checked, Space and the box check, a polite count, Clear, no cascading', async () => {
      const nodes = data();
      nodes[0]!.checkable = false;
      const el = await make('checkboxes noun="folders" singular="folder"', nodes);
      const tree = root(el).querySelector('[role="tree"]')!;
      expect(tree.getAttribute('aria-multiselectable')).to.equal('true');
      const coll = item(el, 'Papers of the Carr family');
      expect(coll.hasAttribute('aria-checked'), 'checkable: false').to.equal(false);
      expect(coll.querySelector('.box')).to.equal(null);
      const s1 = item(el, 'Series I: Correspondence');
      expect(s1.getAttribute('aria-checked')).to.equal('false');
      const count = root(el).querySelector<HTMLElement>('[part="count"]')!;
      expect(count.getAttribute('role')).to.equal('status');
      expect(count.textContent!.trim()).to.equal('0 folders selected');
      const clear = root(el).querySelector<HTMLButtonElement>('[part="clear"]')!;
      expect(clear.hidden).to.equal(true);
      const changes: TreeSelectionDetail[] = [];
      el.addEventListener('uvalib-tree-selection-change', (e) =>
        changes.push((e as CustomEvent<TreeSelectionDetail>).detail),
      );
      s1.focus();
      await sendKeys({ press: ' ' });
      await el.updateComplete;
      expect(s1.getAttribute('aria-checked')).to.equal('true');
      expect(s1.getAttribute('aria-expanded'), 'Space checks, it does not open').to.equal('false');
      expect(count.textContent!.trim()).to.equal('1 folder selected');
      const box = item(el, 'Series III: Photographs').querySelector<HTMLElement>('.box')!;
      const r = box.getBoundingClientRect();
      expect(r.width).to.be.at.least(44);
      await sendMouse({
        type: 'click',
        position: [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)],
      });
      await el.updateComplete;
      expect(el.selected).to.deep.equal(['s1', 's3']);
      expect(el.selectedNodes.map((n) => n.label)).to.deep.equal([
        'Series I: Correspondence',
        'Series III: Photographs',
      ]);
      // A click on a leaf's text checks it too (as a label); on a parent's, it opens it.
      item(el, 'Series III: Photographs').querySelector<HTMLElement>('.name')!.click();
      await el.updateComplete;
      expect(el.selected).to.deep.equal(['s1']);
      expect(changes.map((c) => [c.id, c.checked, c.selected.length])).to.deep.equal([
        ['s1', true, 1],
        ['s3', true, 2],
        ['s3', false, 1],
      ]);
      // No cascading: the series' children are not checked when it opens.
      item(el, 'Series I: Correspondence').querySelector<HTMLElement>('.caret')!.click();
      await el.updateComplete;
      expect(item(el, 'Box 1').getAttribute('aria-checked')).to.equal('false');
      expect(root(el).querySelector('[aria-checked="mixed"]')).to.equal(null);
      // A closed parent says how many are checked inside.
      el.selected = ['f1', 'f2'];
      await el.updateComplete;
      const s1b = item(el, 'Series I: Correspondence');
      expect(refText(el, s1b.getAttribute('aria-labelledby'))).to.equal(
        'Series I: Correspondence 1780–1860 | 4 boxes Digitized',
      );
      s1b.querySelector<HTMLElement>('.caret')!.click();
      await el.updateComplete;
      expect(
        refText(el, item(el, 'Series I: Correspondence').getAttribute('aria-labelledby')),
      ).to.equal('Series I: Correspondence 1780–1860 | 4 boxes Digitized 2 selected');
      expect(count.textContent!.trim()).to.equal('2 folders selected');
      clear.focus();
      expect(clear.hidden).to.equal(false);
      clear.click();
      await el.updateComplete;
      expect(el.selected).to.deep.equal([]);
      expect(clear.hidden).to.equal(true);
      expect(focusedLabel(), 'focus goes back to the tree').to.not.equal(null);
      expect(changes.at(-1)).to.deep.equal({ selected: [], checked: false });
    });

    it('current: its parents open, aria-current, and Tab enters the tree there', async () => {
      const el = await make('current="f2"');
      const f2 = item(el, 'Folder 2: Letters from Peter Carr');
      expect(f2.getAttribute('aria-current')).to.equal('true');
      expect(f2.tabIndex).to.equal(0);
      expect(item(el, 'Box 1').getAttribute('aria-expanded')).to.equal('true');
      expect(getComputedStyle(f2.querySelector('.name')!).fontWeight).to.equal('700');
      focusFromTop();
      await sendKeys({ press: TAB });
      expect(focusedLabel()).to.equal('Folder 2: Letters from Peter Carr');
    });

    it('focus stays in the tree when the branch holding it closes', async () => {
      const el = await make();
      el.focusNode('f1');
      await el.updateComplete;
      expect(focusedLabel()).to.equal('Folder 1: Letters to Dabney Carr');
      el.collapse('s1');
      await el.updateComplete;
      expect(focusedLabel()).to.equal('Series I: Correspondence');
      expect(items(el).filter((r) => r.tabIndex === 0).length).to.equal(1);
    });

    it('replacing nodes keeps what is open, checked and focused for ids still there', async () => {
      const el = await make('checkboxes');
      el.expand('s1');
      el.selected = ['b1'];
      await el.updateComplete;
      item(el, 'Box 1').focus();
      const next = data();
      next[0]!.children![0]!.label = 'Series I: Letters';
      el.nodes = next;
      await el.updateComplete;
      expect(labels(el)).to.include('Series I: Letters');
      expect(item(el, 'Box 1').getAttribute('aria-checked')).to.equal('true');
      expect(item(el, 'Box 1').tabIndex).to.equal(0);
    });

    it('edge cases: repeated ids left out, the tab stop after new nodes, a late current, a removed focus', async () => {
      const warn = console.warn;
      const warned: unknown[] = [];
      console.warn = (...a: unknown[]) => warned.push(a[0]);
      try {
        const el = await make('', [
          { id: 'a', label: 'Alpha' },
          { id: 'a', label: 'Alpha again' },
          { id: 'b', label: 'Beta', hasChildren: true },
        ]);
        expect(labels(el)).to.deep.equal(['Alpha', 'Beta']);
        expect(item(el, 'Beta').getAttribute('aria-setsize')).to.equal('2');
        expect(warned.length).to.equal(1);
        // The tab stop moved without a render; new nodes put it first: still one tab stop.
        item(el, 'Alpha').focus();
        await sendKeys({ press: 'ArrowDown' });
        el.nodes = [
          { id: 'b', label: 'Beta', hasChildren: true },
          { id: 'c', label: 'Gamma' },
        ];
        await el.updateComplete;
        expect(items(el).map((r) => r.tabIndex)).to.deep.equal([0, -1]);
        expect(focusedLabel()).to.equal('Beta');
        // The focused node goes: focus stays in the tree, on the first node.
        await sendKeys({ press: 'ArrowDown' });
        el.nodes = [{ id: 'b', label: 'Beta', hasChildren: true }];
        await el.updateComplete;
        expect(focusedLabel()).to.equal('Beta');
        // current inside children supplied later: its parents open once it arrives.
        el.current = 'x';
        await el.updateComplete;
        el.setChildren('b', [{ id: 'x', label: 'Xi' }]);
        await el.updateComplete;
        expect(item(el, 'Beta').getAttribute('aria-expanded')).to.equal('true');
        expect(item(el, 'Xi').getAttribute('aria-current')).to.equal('true');
        // An empty list of children: a leaf, no longer listed as open.
        el.setChildren('b', []);
        await el.updateComplete;
        expect(el.expanded).to.not.include('b');
        // collapse() before the node is known undoes expand().
        el.expand('later');
        el.collapse('later');
        expect(el.expanded).to.not.include('later');
      } finally {
        console.warn = warn;
      }
    });

    it('reports visitor actions with the level only, never on render or from script; honours no-analytics', async () => {
      const rec = recordAnalytics();
      try {
        const el = await make('checkboxes');
        await nextFrame();
        el.expand('s1');
        el.expand('b1');
        el.selected = ['f1'];
        await el.updateComplete;
        expect(rec.events, 'nothing on render or from script').to.deep.equal([]);
        item(el, 'Series II: Account books').focus();
        await sendKeys({ press: 'ArrowRight' });
        await sendKeys({ press: 'ArrowLeft' });
        await sendKeys({ press: ' ' });
        item(el, 'Folder 2: Letters from Peter Carr').click();
        item(el, 'Series II: Account books').focus();
        await sendKeys({ press: '*' });
        await el.updateComplete;
        root(el).querySelector<HTMLButtonElement>('[part="clear"]')!.click();
        el.setAttribute('no-analytics', '');
        item(el, 'Series I: Correspondence').focus();
        await sendKeys({ press: 'ArrowLeft' });
        expect(rec.of('uvalib-analytics-event').map((d) => d.event)).to.deep.equal([
          ['uvalib-tree', 'expand', 'level 2', 2],
          ['uvalib-tree', 'collapse', 'level 2', 2],
          ['uvalib-tree', 'check', 'level 2', 2],
          ['uvalib-tree', 'link-click', 'level 4', 4],
          ['uvalib-tree', 'expand-all', 'level 2', 2],
          ['uvalib-tree', 'clear'],
        ]);
        const sent = JSON.stringify(rec.events);
        for (const text of ['Carr', 'Series', '#f2', 's2', 'Folder'])
          expect(sent).to.not.include(text);
      } finally {
        rec.restore();
      }
    });

    it('passes axe (checkboxes, an error, loading, current) in light and dark mode', async () => {
      const el = await make('checkboxes current="f1"');
      el.addEventListener('uvalib-tree-load', () => {}); // never supplied: stays loading
      el.selected = ['f1'];
      el.expand('b2');
      await el.updateComplete;
      expect(item(el, 'Box 2').getAttribute('aria-busy')).to.equal('true');
      el.nodes = [...data(), { id: 'z', label: 'Unprocessed additions', hasChildren: true }];
      el.setLoadError('z', 'Try later.');
      await el.updateComplete;
      await expectNoAxeViolations(el);
      await inDarkMode(async () => {
        await el.updateComplete;
        const color = getComputedStyle(item(el, 'Box 1').querySelector('.name')!).color;
        expect(color).to.not.equal('rgb(43, 43, 43)');
        await expectNoAxeViolations(el);
      });
    });

    it('reflows at 320px: rows at least 44px, nothing wider than the element, five levels deep', async () => {
      await setViewport({ width: 320, height: 640 });
      const deep: TreeNode[] = [
        {
          id: '1',
          label: 'Papers of the Carr family and their correspondents in Albemarle County',
          dates: '1780–1920',
          children: [
            {
              id: '2',
              label: 'Series I: Correspondence with merchants',
              children: [
                {
                  id: '3',
                  label: 'Subseries A: Outgoing',
                  children: [
                    {
                      id: '4',
                      label: 'Box 12',
                      children: [
                        {
                          id: '5',
                          label:
                            'Folder 3: Letters to Wilson Cary Nicholas about the Rivanna navigation',
                          dates: '1801–1803',
                          detail: 'Box 12, Folder 3',
                          badges: ['Digitized', { label: 'Restricted', tone: 'danger' }],
                          href: '#f5',
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ];
      const el = await make('checkboxes', deep);
      el.focusNode('5');
      await el.updateComplete;
      expect(document.documentElement.scrollWidth).to.be.at.most(320);
      const box = el.getBoundingClientRect();
      for (const r of items(el)) {
        const b = r.getBoundingClientRect();
        expect(b.height).to.be.at.least(44);
        expect(b.right).to.be.at.most(box.right + 0.5);
        for (const c of r.querySelectorAll('.name, .dates, .detail, .badge'))
          expect(c.getBoundingClientRect().right).to.be.at.most(box.right + 0.5);
      }
      const f5 = item(el, 'Folder 3: Letters to Wilson Cary Nicholas about the Rivanna navigation');
      expect(f5.querySelector('.name')!.getBoundingClientRect().width).to.be.at.least(100);
    });

    it('forced colors: checkboxes and badges keep visible edges', async () => {
      await emulateMedia({ forcedColors: 'active' });
      try {
        const el = await make('checkboxes');
        el.selected = ['s1'];
        await el.updateComplete;
        const s1 = item(el, 'Series I: Correspondence');
        const before = getComputedStyle(s1.querySelector('.box')!, '::before');
        expect(before.borderTopStyle).to.equal('solid');
        expect(before.borderTopWidth).to.equal('2px');
        const mark = getComputedStyle(s1.querySelector('.box')!, '::after');
        expect(mark.borderRightStyle).to.equal('solid');
        const badge = getComputedStyle(s1.querySelector('.badge')!);
        expect(badge.borderTopStyle).to.equal('solid');
      } finally {
        await emulateMedia({ forcedColors: 'none' });
      }
    });
  });
}

describe('uvalib-tree from a nested list', () => {
  it('reads a nested <ul> child (links, data-* attributes), follows changes', async () => {
    const el = await fixture<UvalibTree>(`<uvalib-tree label="Finding aid">
      <ul>
        <li data-id="c" data-expanded data-dates="1780–1920"><a href="#c">Carr family papers</a>
          <ul>
            <li data-id="s1" data-detail="4 boxes" data-badges="Digitized; Restricted">Series I
              <ul><li>Box 1</li></ul>
            </li>
            <li data-has-children data-checkable="false">Series II</li>
          </ul>
        </li>
      </ul>
    </uvalib-tree>`);
    await el.updateComplete;
    expect(labels(el)).to.deep.equal(['Carr family papers', 'Series I', 'Series II']);
    const c = item(el, 'Carr family papers');
    expect(c.getAttribute('href')).to.equal('#c');
    expect(refText(el, c.getAttribute('aria-labelledby'))).to.equal('Carr family papers 1780–1920');
    const s1 = item(el, 'Series I');
    expect(refText(el, s1.getAttribute('aria-labelledby'))).to.equal(
      'Series I | 4 boxes Digitized Restricted',
    );
    expect(s1.getAttribute('aria-expanded')).to.equal('false');
    const s2 = item(el, 'Series II');
    expect(s2.getAttribute('aria-expanded'), 'data-has-children: lazy').to.equal('false');
    // The source list is not shown in shadow DOM (no slot).
    expect(el.querySelector('ul')!.getClientRects().length).to.equal(0);
    el.querySelector('li li')!.firstChild!.textContent = 'Series I: Letters ';
    await waitUntil(() => labels(el).includes('Series I: Letters'));
    // Generated ids follow the path.
    const ids: string[] = [];
    el.addEventListener('uvalib-tree-toggle', (e) =>
      ids.push((e as CustomEvent<TreeToggleDetail>).detail.id),
    );
    item(el, 'Series I: Letters').querySelector<HTMLElement>('.caret')!.click();
    expect(ids).to.deep.equal(['s1']);
    await el.updateComplete;
    el.addEventListener('uvalib-tree-toggle', (e) =>
      ids.push((e as CustomEvent<TreeToggleDetail>).detail.id),
    );
  });

  it('no-shadow-dom: the source list is moved into a hidden holder; ids are unique per tree', async () => {
    const wrap = await fixture<HTMLDivElement>(`<div>
      <uvalib-tree no-shadow-dom><ul><li data-id="a">A<ul><li>A1</li></ul></li></ul></uvalib-tree>
      <uvalib-tree no-shadow-dom><ul><li data-id="a">A<ul><li>A1</li></ul></li></ul></uvalib-tree>
    </div>`);
    const [t1, t2] = [...wrap.querySelectorAll<UvalibTree>('uvalib-tree')];
    await t1!.updateComplete;
    await t2!.updateComplete;
    expect(labels(t1!)).to.deep.equal(['A']);
    expect(t1!.querySelector('.uvalib-tree-source')!.getClientRects().length).to.equal(0);
    expect(items(t1!)[0]!.id).to.not.equal(items(t2!)[0]!.id);
    await expectNoAxeViolations(wrap);
  });

  it('with no nodes: a short message, no empty tree', async () => {
    const el = await fixture<UvalibTree>('<uvalib-tree></uvalib-tree>');
    await el.updateComplete;
    expect(root(el).querySelector('[role="tree"]')).to.equal(null);
    expect(root(el).querySelector('.empty')!.textContent).to.equal('Nothing to show.');
  });

  it('no-shadow-dom no-style: the structure rules apply (announcements stay visually hidden)', async () => {
    const el = await fixture<UvalibTree>('<uvalib-tree no-shadow-dom no-style></uvalib-tree>');
    el.nodes = data();
    await el.updateComplete;
    const status = el.querySelector<HTMLElement>('.visually-hidden[role="status"]')!;
    expect(status.getBoundingClientRect().width).to.be.at.most(1);
    expect(getComputedStyle(el.querySelector('.tree')!).listStyleType).to.equal('none');
  });

  it('a relative link stays a link where the base cannot resolve it (about:srcdoc)', async () => {
    Object.defineProperty(document, 'baseURI', { configurable: true, get: () => 'about:srcdoc' });
    const el = document.createElement('uvalib-tree') as UvalibTree;
    try {
      el.nodes = [
        { id: 'a', label: 'Relative', href: 'records/a' },
        { id: 'b', label: 'Script', href: 'javascript:alert(1)' },
      ];
      document.body.append(el);
      await el.updateComplete;
      expect(item(el, 'Relative').getAttribute('href')).to.equal('records/a');
      expect(item(el, 'Script').localName).to.equal('div');
    } finally {
      delete (document as unknown as Record<string, unknown>).baseURI;
      el.remove();
    }
  });

  it('a scheme hidden by control characters, tabs or line breaks is never a link (#118)', async () => {
    const payloads = [
      '\u0001javascript:alert(1)',
      '\u0000javascript:alert(1)',
      ' \u001fjavascript:alert(1)',
      'java\tscript:alert(1)',
      'java\nscript:alert(1)',
      'jav\rascript:alert(1)',
      'javascript\t:alert(1)',
      '\u0001data:text/html,x',
    ];
    for (const base of [null, 'about:srcdoc']) {
      if (base) Object.defineProperty(document, 'baseURI', { configurable: true, get: () => base });
      const el = document.createElement('uvalib-tree') as UvalibTree;
      try {
        el.nodes = [
          ...payloads.map((href, i) => ({ id: `p${i}`, label: `Payload ${i}`, href })),
          { id: 'ok', label: 'Relative', href: 'records/a' },
        ];
        document.body.append(el);
        await el.updateComplete;
        payloads.forEach((p, i) =>
          expect(item(el, `Payload ${i}`).localName, `${base} ${JSON.stringify(p)}`).to.equal(
            'div',
          ),
        );
        expect(item(el, 'Relative').getAttribute('href')).to.equal('records/a');
      } finally {
        if (base) delete (document as unknown as Record<string, unknown>).baseURI;
        el.remove();
      }
    }
  });

  it('no-style: only the structure (unmarked lists, nested indent)', async () => {
    const el = await fixture<UvalibTree>('<uvalib-tree no-style></uvalib-tree>');
    el.nodes = data();
    await el.updateComplete;
    const tree = el.shadowRoot!.querySelector('.tree')!;
    expect(getComputedStyle(tree).listStyleType).to.equal('none');
    expect(getComputedStyle(tree).borderTopStyle).to.equal('none');
  });

  it('right-to-left: Left opens and Right closes', async () => {
    const el = await fixture<UvalibTree>('<uvalib-tree dir="rtl"></uvalib-tree>');
    el.nodes = data();
    await el.updateComplete;
    item(el, 'Series I: Correspondence').focus();
    await sendKeys({ press: 'ArrowLeft' });
    await el.updateComplete;
    expect(item(el, 'Series I: Correspondence').getAttribute('aria-expanded')).to.equal('true');
    await sendKeys({ press: 'ArrowRight' });
    await el.updateComplete;
    expect(item(el, 'Series I: Correspondence').getAttribute('aria-expanded')).to.equal('false');
  });

  it('stays fast with thousands of nodes: only open branches are drawn', async () => {
    const boxes: TreeNode[] = Array.from({ length: 60 }, (_, b) => ({
      id: `b${b}`,
      label: `Box ${b + 1}`,
      children: Array.from({ length: 50 }, (_, f) => ({
        id: `b${b}f${f}`,
        label: `Folder ${f + 1}`,
        dates: '1900',
      })),
    }));
    const el = await fixture<UvalibTree>('<uvalib-tree checkboxes></uvalib-tree>');
    let t = performance.now();
    el.nodes = [{ id: 'c', label: 'Collection', expanded: true, children: boxes }];
    await el.updateComplete;
    const first = performance.now() - t;
    expect(items(el).length).to.equal(61); // of 3,061
    t = performance.now();
    el.expanded = boxes.map((b) => b.id).concat('c'); // everything open: 3,061 rows
    await el.updateComplete;
    const all = performance.now() - t;
    expect(items(el).length).to.equal(3061);
    items(el)[0]!.focus();
    t = performance.now();
    await sendKeys({ press: 'End' });
    await sendKeys({ press: 'Home' });
    await sendKeys({ press: 'ArrowDown' });
    const keys = performance.now() - t;
    expect(focusedLabel()).to.equal('Box 1');
    // Generous limits for slow CI engines; typical runs are far under them.
    expect(first, 'first render').to.be.below(500);
    expect(all, 'all open').to.be.below(3000);
    expect(keys, 'keys').to.be.below(1500);
  });
});
