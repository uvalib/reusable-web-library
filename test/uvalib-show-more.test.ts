// <uvalib-show-more> (issue #101): the first N items of the page's own list or table, then
// “Show all N <noun>”. Hidden with the `hidden` attribute only, so the list shows in full
// without the script and a strict CSP (no inline script or style) is fine.
import { expect, fixture, nextFrame, waitUntil } from '@open-wc/testing';
import { emulateMedia, sendKeys, setViewport } from '@web/test-runner-commands';
import '../src/components/uvalib-show-more/uvalib-show-more.js';
import {
  showMoreTiming,
  type UvalibShowMore,
} from '../src/components/uvalib-show-more/UvalibShowMore.js';
import { recordAnalytics } from './helpers/analytics.js';
import { expectNoAxeViolations } from './helpers/axe.js';
import { inDarkMode } from './helpers/dark.js';
import { focusFromTop, TAB } from './helpers/keys.js';

const root = (el: Element): ParentNode => el.shadowRoot ?? el;
const button = (el: Element) =>
  root(el).querySelector<HTMLElement>('.show-more-button') as HTMLButtonElement | null;
const status = (el: Element) => root(el).querySelector<HTMLElement>('[role="status"]')!;
const text = (n: Element | null) => (n?.textContent ?? '').replace(/\s+/g, ' ').trim();
const deepActive = () => {
  let a = document.activeElement;
  while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement;
  return a;
};
const visible = (els: Iterable<Element>) =>
  [...els].filter((e) => getComputedStyle(e).display !== 'none').length;
const lis = (n: number, link = false) =>
  Array.from(
    { length: n },
    (_, i) =>
      `<li>${link ? `<a href="#c${i + 1}">Connection ${i + 1}</a>` : `Connection ${i + 1}`}</li>`,
  ).join('');
const rows = (from: number, n: number) =>
  Array.from(
    { length: n },
    (_, i) =>
      `<tr><td>2026-12-${String(from + i).padStart(2, '0')}</td><td>Sign-in ${from + i}</td></tr>`,
  ).join('');
const settle = async (el: UvalibShowMore) => {
  await el.updateComplete;
  await nextFrame();
};

before(() => {
  showMoreTiming.announce = 10;
});

for (const mode of ['shadow', 'no-shadow-dom'] as const) {
  describe(`uvalib-show-more (${mode})`, () => {
    const attr = mode === 'no-shadow-dom' ? 'no-shadow-dom' : '';
    const make = async (attrs: string, inner: string) => {
      const el = await fixture<UvalibShowMore>(
        `<uvalib-show-more ${attr} ${attrs}>${inner}</uvalib-show-more>`,
      );
      await settle(el);
      return el;
    };

    it('shows the first `limit` items of a <ul> and a “Show all N <noun>” button', async () => {
      const el = await make('limit="5" noun="connections"', `<ul>${lis(24)}</ul>`);
      expect(el.shadowRoot === null).to.equal(mode === 'no-shadow-dom');
      const items = el.querySelectorAll('li');
      expect(visible(items)).to.equal(5);
      expect([...items].slice(5).every((li) => li.hidden)).to.equal(true);
      expect([...items].every((li) => !li.hasAttribute('style'))).to.equal(true);
      const b = button(el)!;
      expect(b.localName).to.equal('button');
      expect(b.type).to.equal('button');
      expect(text(b)).to.equal('Show all 24 connections');
      expect(b.getAttribute('aria-expanded')).to.equal('false');
      const list = el.querySelector('ul')!;
      expect(list.id).to.match(/^uvalib-show-more-\d+-list$/);
      if (mode === 'no-shadow-dom') expect(b.getAttribute('aria-controls')).to.equal(list.id);
      else if ('ariaControlsElements' in b)
        expect(
          (b as unknown as { ariaControlsElements: Element[] }).ariaControlsElements,
        ).to.deep.equal([list]);
      expect(el.count).to.equal(24);
      expect(el.shown).to.equal(5);
      // The button is a 44px target.
      const r = b.getBoundingClientRect();
      expect(r.height).to.be.at.least(44);
      expect(r.width).to.be.at.least(44);
      // In light DOM the controls come after the list.
      if (mode === 'no-shadow-dom')
        expect(list.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING).to.not.equal(0);
    });

    it('keeps the list’s own id', async () => {
      const el = await make('limit="2"', `<ol id="mine">${lis(5)}</ol>`);
      expect(el.querySelector('ol')!.id).to.equal('mine');
      expect(visible(el.querySelectorAll('li'))).to.equal(2);
      expect(text(button(el))).to.equal('Show all 5 items');
      el.remove();
      expect(document.getElementById('mine')).to.equal(null);
    });

    it('counts boundaries: at limit + 1 or fewer, nothing is hidden and there is no button', async () => {
      for (const [n, hasButton] of [
        [4, false],
        [5, false],
        [6, false],
        [7, true],
      ] as const) {
        const el = await make('limit="5"', `<ul>${lis(n)}</ul>`);
        expect(!!button(el), `${n} items`).to.equal(hasButton);
        expect(visible(el.querySelectorAll('li')), `${n} items`).to.equal(hasButton ? 5 : n);
        const controls = root(el).querySelector<HTMLElement>('[part="controls"]')!;
        expect(controls.hidden).to.equal(!hasButton);
      }
      // No limit: 0, negative or not a number.
      for (const limit of ['0', '-3', 'many']) {
        const el = await make(`limit="${limit}"`, `<ul>${lis(30)}</ul>`);
        expect(button(el), limit).to.equal(null);
        expect(visible(el.querySelectorAll('li'))).to.equal(30);
      }
    });

    it('a <table>: the rows of every body, header and footer always shown', async () => {
      const el = await make(
        'limit="3" noun="sign-ins"',
        `<table class="uvalib-table"><caption>Activity</caption>
          <thead><tr><th scope="col">Date</th><th scope="col">Event</th></tr></thead>
          <tbody>${rows(1, 2)}</tbody><tbody>${rows(3, 4)}</tbody>
          <tfoot><tr><td colspan="2">End</td></tr></tfoot></table>`,
      );
      const body = [...el.querySelectorAll('tbody tr')];
      expect(visible(body)).to.equal(3);
      expect(body.slice(3).every((tr) => (tr as HTMLElement).hidden)).to.equal(true);
      expect(visible(el.querySelectorAll('thead tr, tfoot tr'))).to.equal(2);
      expect(text(button(el))).to.equal('Show all 6 sign-ins');
    });

    it('a table in a scrolling wrapper is found', async () => {
      const el = await make(
        'limit="2"',
        `<div class="uvalib-table-scroll"><table><tbody>${rows(1, 5)}</tbody></table></div>`,
      );
      expect(visible(el.querySelectorAll('tr'))).to.equal(2);
    });

    it('keeps hidden items hidden whatever display the page gives them', async () => {
      const style = document.createElement('style');
      style.textContent = '.flexy > li { display: flex } .blocky tr { display: block }';
      document.head.append(style);
      try {
        const el = await make('limit="2"', `<ul class="flexy">${lis(6)}</ul>`);
        expect(visible(el.querySelectorAll('li'))).to.equal(2);
        const t = await make(
          'limit="2"',
          `<table class="blocky"><tbody>${rows(1, 6)}</tbody></table>`,
        );
        expect(visible(t.querySelectorAll('tr'))).to.equal(2);
      } finally {
        style.remove();
      }
    });

    it('Show all: reveals the rest, focuses the first new item’s link, then Show fewer returns focus', async () => {
      const el = await make('limit="5" noun="connections"', `<ul>${lis(24, true)}</ul>`);
      button(el)!.click();
      await settle(el);
      expect(el.expanded).to.equal(true);
      expect(el.hasAttribute('expanded')).to.equal(true);
      expect(visible(el.querySelectorAll('li'))).to.equal(24);
      expect(deepActive()).to.equal(el.querySelectorAll('a')[5]);
      const b = button(el)!;
      expect(b.getAttribute('aria-expanded')).to.equal('true');
      expect(text(b)).to.equal('Show fewer connections');
      // “Show fewer” is the visible text; the noun is for screen readers.
      const hiddenNoun = b.querySelector('.visually-hidden')!;
      expect(text(hiddenNoun)).to.equal('connections');
      b.click();
      await settle(el);
      expect(el.expanded).to.equal(false);
      expect(visible(el.querySelectorAll('li'))).to.equal(5);
      expect(deepActive()).to.equal(button(el));
      expect(text(button(el))).to.equal('Show all 24 connections');
    });

    it('focuses a plain item by tabindex="-1", removed when focus leaves it', async () => {
      const el = await make('limit="2"', `<ul>${lis(6)}</ul>`);
      button(el)!.click();
      await settle(el);
      const li = el.querySelectorAll('li')[2]!;
      expect(deepActive()).to.equal(li);
      expect(li.getAttribute('tabindex')).to.equal('-1');
      button(el)!.focus();
      expect(li.hasAttribute('tabindex')).to.equal(false);
      // An item that already had a tabindex keeps it.
      const kept = await make(
        'limit="2"',
        `<ul><li>a</li><li>b</li><li tabindex="-1">c</li><li>d</li></ul>`,
      );
      button(kept)!.click();
      await settle(kept);
      const c = kept.querySelectorAll('li')[2]!;
      expect(deepActive()).to.equal(c);
      button(kept)!.focus();
      expect(c.getAttribute('tabindex')).to.equal('-1');
    });

    it('focuses a new table row’s first cell, or its link', async () => {
      const el = await make('limit="2"', `<table><tbody>${rows(1, 5)}</tbody></table>`);
      button(el)!.click();
      await settle(el);
      expect(deepActive()).to.equal(el.querySelectorAll('tr')[2]!.cells[0]);
      const linked = await make(
        'limit="1"',
        `<table><tbody><tr><td>a</td></tr><tr><td>b <a href="#x">x</a></td></tr><tr><td>c</td></tr></tbody></table>`,
      );
      button(linked)!.click();
      await settle(linked);
      expect(deepActive()).to.equal(linked.querySelector('a'));
    });

    it('works by keyboard: Tab to the button, Enter, and the focus ring shows', async () => {
      const el = await make('limit="2" noun="sign-ins"', `<ul>${lis(6)}</ul>`);
      focusFromTop();
      await sendKeys({ press: TAB });
      expect(deepActive()).to.equal(button(el));
      expect(getComputedStyle(button(el)!).outlineWidth).to.equal('3px');
      await sendKeys({ press: 'Enter' });
      await settle(el);
      const li = el.querySelectorAll('li')[2]!;
      expect(deepActive()).to.equal(li);
      expect(getComputedStyle(li).outlineStyle).to.equal('solid');
    });

    it('collapsing keeps the button in view', async () => {
      await setViewport({ width: 800, height: 400 });
      try {
        const el = await make('limit="3"', `<ul>${lis(80)}</ul>`);
        button(el)!.click();
        await settle(el);
        button(el)!.scrollIntoView({ block: 'end' });
        button(el)!.click();
        await settle(el);
        const r = button(el)!.getBoundingClientRect();
        expect(r.top).to.be.at.least(0);
        expect(r.bottom).to.be.at.most(window.innerHeight);
      } finally {
        window.scrollTo(0, 0);
        await setViewport({ width: 800, height: 600 });
      }
    });

    it('announces the change politely, the same words again on a second round', async () => {
      const el = await make('limit="5" noun="connections"', `<ul>${lis(24)}</ul>`);
      const s = status(el);
      expect(s.getAttribute('aria-live')).to.equal('polite');
      expect(s.getAttribute('aria-atomic')).to.equal('true');
      expect(text(s)).to.equal('');
      button(el)!.click();
      await waitUntil(() => text(s) !== '', 'no announcement');
      expect(text(s)).to.equal('Showing all 24 connections');
      button(el)!.click();
      await waitUntil(() => text(s) === 'Showing 5 of 24 connections', 'no collapse announcement');
      const seen: string[] = [];
      const obs = new MutationObserver(() => seen.push(text(s)));
      obs.observe(s, { childList: true, subtree: true, characterData: true });
      button(el)!.click();
      await waitUntil(() => text(s) === 'Showing all 24 connections');
      button(el)!.click();
      await waitUntil(() => text(s) === 'Showing 5 of 24 connections');
      obs.disconnect();
      expect(seen).to.include('');
    });

    it('starts open with `expanded`, fires the toggle event on changes but not at load', async () => {
      const seen: boolean[] = [];
      const on = (e: Event) => seen.push((e as CustomEvent<{ expanded: boolean }>).detail.expanded);
      document.addEventListener('uvalib-show-more-toggle', on);
      try {
        const el = await make('limit="2" expanded', `<ul>${lis(6)}</ul>`);
        expect(visible(el.querySelectorAll('li'))).to.equal(6);
        expect(button(el)!.getAttribute('aria-expanded')).to.equal('true');
        expect(seen).to.deep.equal([]);
        el.expanded = false;
        await settle(el);
        expect(el.hasAttribute('expanded')).to.equal(false);
        expect(visible(el.querySelectorAll('li'))).to.equal(2);
        button(el)!.click();
        await settle(el);
        expect(seen).to.deep.equal([false, true]);
      } finally {
        document.removeEventListener('uvalib-show-more-toggle', on);
      }
    });

    it('event bubbles out of a shadow root (composed)', async () => {
      const host = document.createElement('div');
      const sr = host.attachShadow({ mode: 'open' });
      sr.innerHTML = `<uvalib-show-more ${attr} limit="1"><ul>${lis(4)}</ul></uvalib-show-more>`;
      document.body.append(host);
      try {
        const el = sr.querySelector<UvalibShowMore>('uvalib-show-more')!;
        await settle(el);
        expect(visible(el.querySelectorAll('li'))).to.equal(1);
        let got = false;
        document.addEventListener('uvalib-show-more-toggle', () => (got = true), { once: true });
        button(el)!.click();
        await settle(el);
        expect(got).to.equal(true);
      } finally {
        host.remove();
      }
    });

    it('recounts when items are added or removed', async () => {
      const el = await make('limit="3" noun="sign-ins"', `<ul>${lis(4)}</ul>`);
      expect(button(el)).to.equal(null);
      const ul = el.querySelector('ul')!;
      ul.insertAdjacentHTML('beforeend', lis(3));
      await waitUntil(() => el.count === 7, 'no recount');
      await settle(el);
      expect(text(button(el))).to.equal('Show all 7 sign-ins');
      expect(visible(ul.children)).to.equal(3);
      ul.lastElementChild!.remove();
      ul.lastElementChild!.remove();
      ul.lastElementChild!.remove();
      await waitUntil(() => el.count === 4);
      await settle(el);
      expect(button(el)).to.equal(null);
      expect(visible(ul.children)).to.equal(4);
      // Expanded, new items show; a nested list inside an item does not change the count.
      ul.insertAdjacentHTML('beforeend', lis(4));
      await waitUntil(() => el.count === 8);
      el.expanded = true;
      await settle(el);
      ul.insertAdjacentHTML('beforeend', lis(1));
      await waitUntil(() => el.count === 9);
      expect(visible(ul.children)).to.equal(9);
      ul.children[0]!.insertAdjacentHTML('beforeend', `<ul>${lis(5)}</ul>`);
      await nextFrame();
      expect(el.count).to.equal(9);
      // Table rows added to a body, and a new body.
      const t = await make('limit="2"', `<table><tbody>${rows(1, 3)}</tbody></table>`);
      expect(button(t)).to.equal(null);
      t.querySelector('tbody')!.insertAdjacentHTML('beforeend', rows(4, 1));
      await waitUntil(() => t.count === 4);
      const tb = document.createElement('tbody');
      tb.innerHTML = rows(5, 2);
      t.querySelector('table')!.append(tb);
      await waitUntil(() => t.count === 6);
      expect(visible(t.querySelectorAll('tr'))).to.equal(2);
    });

    it('follows a list that is replaced', async () => {
      const el = await make('limit="2"', `<ul>${lis(5)}</ul>`);
      const old = el.querySelector('ul')!;
      const fresh = document.createElement('ol');
      fresh.innerHTML = lis(8);
      old.replaceWith(fresh);
      await waitUntil(() => el.count === 8, 'no recount');
      await settle(el);
      expect(visible(fresh.children)).to.equal(2);
      expect(fresh.id).to.match(/-list$/);
      expect(old.id).to.equal('');
      expect([...old.children].every((li) => !(li as HTMLElement).hidden)).to.equal(true);
    });

    it('leaves items the page hid alone (not counted), and shows everything again when removed', async () => {
      const el = await make(
        'limit="2"',
        `<ul><li>a</li><li>b</li><li hidden>c</li><li>d</li><li>e</li><li>f</li></ul>`,
      );
      const ul = el.querySelector('ul')!;
      expect(el.count).to.equal(5);
      expect(text(button(el))).to.equal('Show all 5 items');
      expect(visible(ul.children)).to.equal(2);
      button(el)!.click();
      await settle(el);
      expect((ul.children[2] as HTMLElement).hidden).to.equal(true);
      // Focus goes to the first item it revealed, not the one the page hid.
      expect(deepActive()).to.equal(ul.children[3]);
      el.expanded = false;
      await settle(el);
      // Closed in script with focus in a now-hidden item: focus moves to the button.
      expect(deepActive()).to.equal(button(el));
      el.replaceWith(ul);
      expect([...ul.children].map((li) => (li as HTMLElement).hidden)).to.deep.equal([
        false,
        false,
        true,
        false,
        false,
        false,
      ]);
      expect(ul.hasAttribute('id')).to.equal(false);
      expect(ul.hasAttribute('data-uvalib-show-more')).to.equal(false);
      ul.remove();
    });

    it('an item taken out while hidden is shown again', async () => {
      const el = await make('limit="2"', `<ul>${lis(6)}</ul>`);
      const ul = el.querySelector('ul')!;
      const last = ul.lastElementChild as HTMLElement;
      expect(last.hidden).to.equal(true);
      last.remove();
      await waitUntil(() => el.count === 5);
      expect(last.hidden).to.equal(false);
      // Put back, it is counted and hidden by the element again (and shown on Show all).
      ul.append(last);
      await waitUntil(() => el.count === 6);
      expect(last.hidden).to.equal(true);
      el.expanded = true;
      await settle(el);
      expect(last.hidden).to.equal(false);
    });

    it('follows a table replaced inside its scrolling wrapper', async () => {
      const el = await make(
        'limit="2"',
        `<div class="uvalib-table-scroll"><table><tbody>${rows(1, 5)}</tbody></table></div>`,
      );
      const fresh = document.createElement('table');
      fresh.innerHTML = `<tbody>${rows(1, 7)}</tbody>`;
      el.querySelector('table')!.replaceWith(fresh);
      await waitUntil(() => el.count === 7, 'no recount');
      expect(visible(fresh.querySelectorAll('tr'))).to.equal(2);
    });

    it('keeps its button after the list when the content is swapped or added later', async () => {
      const el = await make('limit="2" noun="sign-ins"', '');
      expect(button(el)).to.equal(null);
      // A list a script adds after load.
      el.insertAdjacentHTML('afterbegin', `<ul>${lis(6)}</ul>`);
      await waitUntil(() => el.count === 6, 'no list');
      await settle(el);
      const after = (list: Element) =>
        (list.compareDocumentPosition(button(el)!) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
      expect(text(button(el))).to.equal('Show all 6 sign-ins');
      if (mode === 'no-shadow-dom') expect(after(el.querySelector('ul')!)).to.equal(true);
      // The host's content replaced wholesale (htmx, innerHTML).
      el.innerHTML = `<ol>${lis(9)}</ol>`;
      await waitUntil(() => el.count === 9, 'no recount');
      await settle(el);
      expect(text(button(el))).to.equal('Show all 9 sign-ins');
      expect(visible(el.querySelectorAll('li'))).to.equal(2);
      if (mode === 'no-shadow-dom') expect(after(el.querySelector('ol')!)).to.equal(true);
      button(el)!.click();
      await settle(el);
      expect(visible(el.querySelectorAll('li'))).to.equal(9);
    });

    it('href: a plain link styled as the button, nothing hidden', async () => {
      const el = await make(
        'href="?activity=all" total="24" noun="sign-ins"',
        `<ul>${lis(5)}</ul><a data-show-more-fallback href="?activity=all">All sign-ins</a>`,
      );
      expect(visible(el.querySelectorAll('li'))).to.equal(5);
      const a = button(el) as unknown as HTMLAnchorElement;
      expect(a.localName).to.equal('a');
      expect(a.getAttribute('href')).to.equal('?activity=all');
      expect(text(a)).to.equal('Show all 24 sign-ins');
      expect(a.hasAttribute('aria-expanded')).to.equal(false);
      expect(a.hasAttribute('aria-controls')).to.equal(false);
      expect(a.getBoundingClientRect().height).to.be.at.least(44);
      // The server's no-script link is hidden once the element runs, and back when it goes.
      const fallback = el.querySelector<HTMLAnchorElement>('[data-show-more-fallback]')!;
      expect(fallback.hidden).to.equal(true);
      const wrap = document.createElement('div');
      document.body.append(wrap);
      wrap.append(...el.childNodes);
      el.remove();
      expect(fallback.hidden).to.equal(false);
      wrap.remove();
      // Without total: no number. With total covered by the list: no link.
      const bare = await make('href="/activity"', `<ul>${lis(3)}</ul>`);
      expect(text(button(bare))).to.equal('Show all items');
      const covered = await make('href="/activity" total="3"', `<ul>${lis(3)}</ul>`);
      expect(button(covered)).to.equal(null);
    });

    it('href: no link for a javascript: URL', async () => {
      const warn = console.warn;
      const warnings: unknown[] = [];
      console.warn = (...a: unknown[]) => warnings.push(a);
      try {
        const el = await make('href="javascript:alert(1)"', `<ul>${lis(3)}</ul>`);
        expect(button(el)).to.equal(null);
        expect(warnings.length).to.equal(1);
      } finally {
        console.warn = warn;
      }
    });

    it('reports to analytics with numbers only', async () => {
      const rec = recordAnalytics();
      try {
        const el = await make('limit="2" noun="private notes"', `<ul>${lis(6)}</ul>`);
        expect(rec.events).to.deep.equal([]);
        button(el)!.click();
        await settle(el);
        el.expanded = false; // a script: not reported
        await settle(el);
        expect(rec.of('uvalib-analytics-event').map((d) => d.event)).to.deep.equal([
          ['uvalib-show-more', 'show-all', '', 6],
        ]);
        expect(JSON.stringify(rec.events)).to.not.match(/private|Connection/);
      } finally {
        rec.restore();
      }
    });

    it('no-style keeps the 44px target and the hidden status', async () => {
      const el = await make('limit="2" no-style', `<ul>${lis(6)}</ul>`);
      const b = button(el)!;
      expect(b.getBoundingClientRect().height).to.be.at.least(44);
      expect(status(el).getBoundingClientRect().width).to.be.at.most(1);
      // The decorative outline is gone (the browser's own button look). In light DOM the
      // look is installed once per page for the tag, so an earlier styled element brings it.
      if (mode === 'shadow')
        expect(getComputedStyle(b).borderTopColor).to.not.equal('rgb(35, 45, 75)');
    });

    it('passes axe collapsed and expanded, and in a table', async () => {
      // The page's own links get a 24px target, as a real page's list would.
      const el = await make(
        'limit="2" noun="connections"',
        `<ul style="line-height: 2">${lis(6, true).replaceAll('<a ', '<a style="display: inline-block; min-height: 24px" ')}</ul>`,
      );
      await expectNoAxeViolations(el);
      button(el)!.click();
      await settle(el);
      await expectNoAxeViolations(el);
      const t = await make(
        'limit="2" noun="sign-ins"',
        `<table class="uvalib-table"><caption>Activity</caption><thead><tr><th scope="col">Date</th><th scope="col">Event</th></tr></thead><tbody>${rows(1, 6)}</tbody></table>`,
      );
      await expectNoAxeViolations(t);
      const linked = await make('href="?all" total="9"', `<ul>${lis(3)}</ul>`);
      await expectNoAxeViolations(linked);
    });

    it('passes axe in dark mode, with AAA contrast on the button', async () => {
      await inDarkMode(async () => {
        const el = await make('limit="2" noun="connections"', `<ul>${lis(6)}</ul>`);
        await expectNoAxeViolations(el, undefined, { rules: ['color-contrast-enhanced'] });
        await expectNoAxeViolations(el);
        expect(getComputedStyle(button(el)!).color).to.equal('rgb(135, 185, 217)');
      });
    });

    it('AAA contrast in light mode', async () => {
      const el = await make('limit="2" noun="connections"', `<ul>${lis(6)}</ul>`);
      await expectNoAxeViolations(el, undefined, { rules: ['color-contrast-enhanced'] });
      expect(getComputedStyle(button(el)!).color).to.equal('rgb(35, 45, 75)');
    });

    it('keeps the button outlined in forced colors, and passes axe', async () => {
      const el = await make('limit="2"', `<ul>${lis(6)}</ul>`);
      await emulateMedia({ forcedColors: 'active' });
      try {
        const cs = getComputedStyle(button(el)!);
        expect(cs.borderTopStyle).to.equal('solid');
        expect(cs.borderTopWidth).to.equal('2px');
        await expectNoAxeViolations(el);
      } finally {
        await emulateMedia({ forcedColors: 'none' });
      }
    });

    it('reflows at 320px with no horizontal scroll', async () => {
      await setViewport({ width: 320, height: 640 });
      try {
        await make(
          'limit="2" noun="sign-ins to the Library connector from every device you have used"',
          `<ul>${lis(6)}</ul>`,
        );
        await nextFrame();
        expect(document.documentElement.scrollWidth).to.be.at.most(320);
      } finally {
        await setViewport({ width: 800, height: 600 });
      }
    });
  });
}

/** A same-origin frame with base.css and, unless `script` is false, the CDN build. */
async function frame(body: string, { csp = '', script = true } = {}) {
  const iframe = document.createElement('iframe');
  iframe.style.cssText = 'width: 600px; height: 400px';
  const o = location.origin;
  iframe.srcdoc = `<!doctype html><html lang="en"><head><title>Frame</title>
    ${csp ? `<meta http-equiv="Content-Security-Policy" content="${csp}" />` : ''}
    <link rel="stylesheet" href="${o}/dist-cdn/tokens.css" />
    <link rel="stylesheet" href="${o}/dist-cdn/base.css" />
    </head><body><main><h1>Connected agents</h1>${body}</main></body></html>`;
  const loaded = new Promise((r) => iframe.addEventListener('load', r, { once: true }));
  document.body.append(iframe);
  await loaded;
  const doc = iframe.contentDocument!;
  const win = iframe.contentWindow as Window & typeof globalThis;
  const violations: string[] = [];
  doc.addEventListener('securitypolicyviolation', (e) =>
    violations.push(`${e.violatedDirective} ${e.blockedURI}`),
  );
  if (script) {
    const s = doc.createElement('script');
    s.type = 'module';
    s.src = `${o}/dist-cdn/uvalib-show-more.js`;
    const ran = new Promise((r, j) => {
      s.addEventListener('load', r, { once: true });
      s.addEventListener(
        'error',
        () => j(new Error(`the script did not load; CSP violations: ${violations.join(', ')}`)),
        { once: true },
      );
    });
    doc.head.append(s);
    await ran;
    await win.customElements.whenDefined('uvalib-show-more');
  }
  return { iframe, doc, win, violations };
}

describe('uvalib-show-more in a page', function () {
  this.timeout(15000);
  const LIST = `<uvalib-show-more limit="3" noun="connections"><ul>${lis(9, true)}</ul></uvalib-show-more>
    <uvalib-show-more no-shadow-dom limit="2" noun="sign-ins"><table class="uvalib-table"><caption>Activity</caption>
      <thead><tr><th scope="col">Date</th><th scope="col">Event</th></tr></thead><tbody>${rows(1, 6)}</tbody></table></uvalib-show-more>`;

  it('without JavaScript (never defined), every item shows', async () => {
    const { iframe, doc, win } = await frame(LIST, { script: false });
    try {
      expect(win.customElements.get('uvalib-show-more')).to.equal(undefined);
      const shown = [...doc.querySelectorAll('li, tbody tr')].filter(
        (e) => win.getComputedStyle(e).display !== 'none',
      );
      expect(shown.length).to.equal(15);
    } finally {
      iframe.remove();
    }
  });

  it('works under a strict CSP (no inline script or style), in shadow and light DOM', async () => {
    // The test server's origin, not 'self': Firefox does not match 'self' to the parent's
    // origin in an about:srcdoc frame. No 'unsafe-inline' anywhere.
    const o = location.origin;
    const csp = `default-src 'none'; script-src ${o}; style-src ${o}; img-src ${o} data:; font-src ${o} data:; base-uri 'none'`;
    const { iframe, doc, win, violations } = await frame(LIST, { csp });
    try {
      const [shadow, light] = [...doc.querySelectorAll('uvalib-show-more')] as UvalibShowMore[];
      await shadow!.updateComplete;
      await light!.updateComplete;
      const shownOf = (el: Element, sel: string) =>
        [...el.querySelectorAll(sel)].filter((e) => win.getComputedStyle(e).display !== 'none')
          .length;
      expect(shownOf(shadow!, 'li')).to.equal(3);
      expect(shownOf(light!, 'tbody tr')).to.equal(2);
      // Styled: the 44px outlined button in both modes.
      for (const el of [shadow!, light!]) {
        const b = (el.shadowRoot ?? el).querySelector<HTMLButtonElement>('button')!;
        expect(win.getComputedStyle(b).borderTopWidth).to.equal('2px');
        expect(b.getBoundingClientRect().height).to.be.at.least(44);
        b.click();
        await el.updateComplete;
      }
      expect(shownOf(shadow!, 'li')).to.equal(9);
      expect(shownOf(light!, 'tbody tr')).to.equal(6);
      await new Promise((r) => setTimeout(r, 50));
      expect(violations).to.deep.equal([]);
      // The policy is enforced: an inline style attribute is reported.
      const probe = doc.createElement('div');
      probe.setAttribute('style', 'color: red');
      doc.body.append(probe);
      await waitUntil(() => violations.length > 0, 'the CSP is not enforced');
      expect(violations[0]).to.match(/^style-src/);
    } finally {
      iframe.remove();
    }
  });
});
