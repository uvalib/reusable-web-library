import { expect, fixture, nextFrame, waitUntil } from '@open-wc/testing';
import { emulateMedia, sendKeys, setViewport } from '@web/test-runner-commands';
import '../src/components/uvalib-chip-group/uvalib-chip-group.js';
import {
  chipGroupTiming,
  type UvalibChipGroup,
} from '../src/components/uvalib-chip-group/UvalibChipGroup.js';
import { expectNoAxeViolations } from './helpers/axe.js';
import { recordAnalytics } from './helpers/analytics.js';
import { inDarkMode } from './helpers/dark.js';
import { isWebKit, TAB } from './helpers/keys.js';

/** WebKit has no forced colors mode, so no `forced-color-adjust` to check. */
const hasForcedColorAdjust = CSS.supports('forced-color-adjust', 'none');

/**
 * Safari's Tab skips buttons, links, radios and sliders unless full keyboard access is on;
 * Option+Tab reaches them, as a Safari keyboard user does. Plain Tab elsewhere.
 */

const root = (el: Element): ParentNode => el.shadowRoot ?? el;
const group = (el: Element) => root(el).querySelector<HTMLElement>('.chips')!;
const chips = (el: Element) => [...group(el).querySelectorAll<HTMLElement>(':scope > .chip')];
const radios = (el: Element) => [...group(el).querySelectorAll<HTMLInputElement>('input')];
/** Each chip's text, as its accessible name reads (visually hidden parts included). */
const names = (el: Element) => chips(el).map((c) => c.textContent!.replace(/\s+/g, ' ').trim());
const face = (c: Element) => c.querySelector<HTMLElement>('.face')!;

/** A link click would navigate the test page: cancel it once it reaches `document`. */
const cancel = (e: Event) => {
  if (e.composedPath().some((n) => n instanceof HTMLAnchorElement)) e.preventDefault();
};

async function warnings(fn: () => Promise<void>): Promise<string[]> {
  const orig = console.warn;
  const warns: string[] = [];
  console.warn = (...a: unknown[]) => void warns.push(a.join(' '));
  try {
    await fn();
  } finally {
    console.warn = orig;
  }
  return warns;
}

const YEARS = `<button value="">All Years</button>
  <button value="2004" data-count="3694">2004</button>
  <button value="2005" data-count="213">2005</button>
  <button value="2006" data-count="12" disabled>2006</button>`;

const KEY = `<button value="ath" data-count="4203" data-swatch="#e57200">Athletics</button>
  <button value="arch" data-count="1180" data-swatch="rgb(35 45 75)">Architecture</button>
  <button value="trad" data-swatch="red; background: url(x)">Traditions</button>
  <button value="none">Other</button>`;
const KEY_LINKS = `<a href="#a" data-swatch="#e57200">Athletics</a><a href="#b" data-swatch="teal">Lawn</a>`;
const swatch = (c: Element) => c.querySelector<HTMLElement>('.swatch');

/** WCAG contrast of two computed `rgb()` colours (opaque). */
function contrast(a: string, b: string): number {
  const lum = (c: string) => {
    const [r, g, bl] = c
      .match(/[\d.]+/g)!
      .slice(0, 3)
      .map((x) => {
        const v = Number(x) / 255;
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!;
  };
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x! + 0.05) / (y! + 0.05);
}

/**
 * Back to the bare address, only when it is not already: WebKit allows 100 history writes per
 * 10 seconds, so a reset before and after every test would use them up.
 */
const clean = () => {
  if (location.search || location.hash || history.state !== null)
    history.replaceState(null, '', location.pathname);
};
/** Longer than the shortened settle time. */
const settle = () => new Promise((r) => setTimeout(r, 150));
async function back(): Promise<void> {
  const popped = new Promise((r) => window.addEventListener('popstate', r, { once: true }));
  history.back();
  await popped;
  await new Promise((r) => setTimeout(r, 0));
}

for (const mode of ['shadow', 'no-shadow-dom'] as const) {
  describe(`uvalib-chip-group (${mode})`, () => {
    const attr = mode === 'no-shadow-dom' ? 'no-shadow-dom' : '';
    const make = (attrs: string, children = YEARS) =>
      fixture<UvalibChipGroup>(
        `<uvalib-chip-group ${attr} ${attrs}>${children}</uvalib-chip-group>`,
      );
    const saved = chipGroupTiming.settle;

    beforeEach(() => {
      chipGroupTiming.settle = 60;
      clean();
      document.addEventListener('click', cancel);
    });
    afterEach(() => {
      chipGroupTiming.settle = saved;
      clean();
      document.removeEventListener('click', cancel);
    });

    it('single: a named radio group of chips, with counts read as part of the name', async () => {
      const el = await make('label="Year" count-label="shoots" value="2005"');
      expect(group(el).getAttribute('role')).to.equal('radiogroup');
      expect(group(el).getAttribute('aria-label')).to.equal('Year');
      expect(names(el)).to.deep.equal([
        'All Years',
        '2004, 3,694 shoots',
        '2005, 213 shoots',
        '2006, 12 shoots',
      ]);
      const r = radios(el);
      expect(r.map((i) => i.type)).to.deep.equal(['radio', 'radio', 'radio', 'radio']);
      expect(new Set(r.map((i) => i.name)).size).to.equal(1);
      expect(r.map((i) => i.checked)).to.deep.equal([false, false, true, false]);
      expect(r[3]!.disabled).to.equal(true);
      // The count is the muted span; the tick shows only on the selected chip.
      const count = chips(el)[2]!.querySelector('.count')!;
      expect(count.textContent).to.equal('213');
      expect(chips(el).map((c) => !!c.querySelector('svg.check'))).to.deep.equal([
        false,
        false,
        true,
        false,
      ]);
      // The author's buttons are not shown (shadow: unslotted; light: in a hidden holder).
      const author = el.querySelector('button[value="2004"]') as HTMLElement;
      expect(author.getClientRects().length).to.equal(0);
    });

    it('single: a click selects and fires one change with the value', async () => {
      const el = await make('label="Year"');
      const seen: unknown[] = [];
      el.addEventListener('change', (e) =>
        seen.push(e instanceof CustomEvent ? e.detail : 'native'),
      );
      chips(el)[2]!.click();
      await el.updateComplete;
      expect(el.value).to.equal('2005');
      expect(seen).to.deep.equal([{ value: '2005' }]);
      chips(el)[0]!.click();
      await el.updateComplete;
      expect(seen).to.deep.equal([{ value: '2005' }, { value: '' }]);
      // Setting the value from the app fires nothing.
      el.value = '2004';
      await el.updateComplete;
      expect(radios(el)[1]!.checked).to.equal(true);
      expect(seen).to.have.length(2);
    });

    it('single: Tab enters at the selected chip and the arrow keys move and select', async () => {
      const el = await make('label="Year" value="2004"');
      const before = document.createElement('button');
      before.textContent = 'before';
      el.before(before);
      const after = document.createElement('button');
      after.textContent = 'after';
      el.after(after);
      before.focus();
      await sendKeys({ press: TAB });
      const r = radios(el);
      const active = () => (el.shadowRoot ? el.shadowRoot.activeElement : document.activeElement);
      expect(active() === r[1]).to.equal(true);
      expect(getComputedStyle(face(chips(el)[1]!)).outlineWidth).to.equal('3px');
      await sendKeys({ press: 'ArrowRight' });
      await el.updateComplete;
      expect(el.value).to.equal('2005');
      // The disabled chip is skipped, wrapping to the first. Safari's native radios stop at
      // the last enabled one instead (every radio group there does).
      await sendKeys({ press: 'ArrowRight' });
      await el.updateComplete;
      expect(el.value).to.equal(isWebKit ? '2005' : '');
      // Tab leaves the group: no trap.
      await sendKeys({ press: TAB });
      expect(document.activeElement === after).to.equal(true);
      before.remove();
      after.remove();
    });

    it('multi: toggle buttons with aria-pressed and an array value', async () => {
      const el = await make('mode="multi" label="Category" value="2004, 2005"');
      expect(group(el).getAttribute('role')).to.equal('group');
      const pressed = () => chips(el).map((c) => c.getAttribute('aria-pressed'));
      expect(pressed()).to.deep.equal(['false', 'true', 'true', 'false']);
      const seen: unknown[] = [];
      el.addEventListener('change', (e) => seen.push((e as CustomEvent).detail));
      chips(el)[1]!.click();
      await el.updateComplete;
      chips(el)[0]!.focus();
      await sendKeys({ press: 'Space' });
      await el.updateComplete;
      expect(el.value).to.deep.equal(['2005', '']);
      expect(pressed()).to.deep.equal(['true', 'false', 'true', 'false']);
      expect(seen).to.deep.equal([{ value: ['2005'] }, { value: ['2005', ''] }]);
      expect((chips(el)[3] as HTMLButtonElement).disabled).to.equal(true);
    });

    it('links: links and buttons fire select; a canceled link click is routed in the app', async () => {
      let el!: UvalibChipGroup;
      const warns = await warnings(async () => {
        el = await make(
          'mode="links" label="Try"',
          '<a href="#snow">snow on the Lawn</a><button value="rotunda">the Rotunda</button><a href="javascript:alert(1)">bad</a>',
        );
      });
      expect(warns).to.have.length(1);
      const [a, b, bad] = chips(el);
      expect(a!.localName).to.equal('a');
      expect(a!.getAttribute('href')).to.equal('#snow');
      expect(b!.localName).to.equal('button');
      expect(bad!.localName).to.equal('span');
      expect(chips(el).some((c) => c.hasAttribute('aria-pressed'))).to.equal(false);
      const seen: { detail: unknown; cancelable: boolean }[] = [];
      const route = (e: Event) => {
        seen.push({ detail: (e as CustomEvent).detail, cancelable: e.cancelable });
        e.preventDefault();
      };
      el.addEventListener('select', route);
      const click = new MouseEvent('click', { bubbles: true, cancelable: true, composed: true });
      a!.dispatchEvent(click);
      expect(click.defaultPrevented).to.equal(true);
      b!.click();
      expect(seen).to.deep.equal([
        { detail: { value: 'snow on the Lawn', href: '#snow' }, cancelable: true },
        { detail: { value: 'rotunda' }, cancelable: false },
      ]);
      // A modified click is left to the browser.
      const mod = new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        composed: true,
        ctrlKey: true,
      });
      a!.dispatchEvent(mod);
      expect(seen).to.have.length(2);
    });

    it('items win over the children; entries with no label are skipped with a warning', async () => {
      const warns = await warnings(async () => {
        const el = await make('label="Sort"', '<button>Ignored</button>');
        el.items = [
          { value: 'photos', label: 'Most photos' },
          { value: 'date', label: 'Date' },
          { value: 'title', label: 'Title A–Z' },
          { value: 'x', label: '  ' },
        ];
        el.value = 'date';
        await el.updateComplete;
        expect(names(el)).to.deep.equal(['Most photos', 'Date', 'Title A–Z']);
        expect(radios(el)[1]!.checked).to.equal(true);
        el.items = undefined;
        await el.updateComplete;
        expect(names(el)).to.deep.equal(['Ignored']);
      });
      expect(warns).to.deep.equal([]);
    });

    it('follows changes to the children', async () => {
      const el = await make('label="Year"', '<button value="1">One</button>');
      const b = document.createElement('button');
      b.value = '2';
      b.textContent = 'Two';
      el.append(b);
      await waitUntil(() => names(el).length === 2, 'new child not read');
      expect(names(el)).to.deep.equal(['One', 'Two']);
    });

    it('warns once without a label', async () => {
      const warns = await warnings(async () => {
        const el = await make('');
        el.requestUpdate();
        await el.updateComplete;
      });
      expect(warns.filter((w) => w.includes('label'))).to.have.length(1);
    });

    it('reports changes: single once settled, multi each toggle, links without the chip', async () => {
      const rec = recordAnalytics();
      try {
        const single = await make('label="Year" value="2004"');
        await nextFrame();
        expect(rec.events, 'reported on render').to.deep.equal([]);
        chips(single)[2]!.click();
        chips(single)[0]!.click();
        await waitUntil(() => rec.events.length === 1, 'no settled change');
        // Out and back again within the settle time: nothing.
        chips(single)[2]!.click();
        chips(single)[0]!.click();
        await new Promise((r) => setTimeout(r, 150));
        const multi = await make('mode="multi" label="Category"');
        chips(multi)[1]!.click();
        chips(multi)[1]!.click();
        const links = await make('mode="links" label="Try"', '<a href="#snow">snow</a>');
        chips(links)[0]!.click();
        expect(rec.of('uvalib-analytics-event').map((d) => d.event)).to.deep.equal([
          ['uvalib-chip-group', 'change', 'Year: All Years'],
          ['uvalib-chip-group', 'change', 'Category: 2004', 3694],
          ['uvalib-chip-group', 'change', 'Category: 2004', 3694],
          ['uvalib-chip-group', 'select', 'Try'],
        ]);
      } finally {
        rec.restore();
      }
    });

    it('url-param: read on connect, one push once settled, followed on Back', async () => {
      history.replaceState(null, '', `${location.pathname}?year=2005`);
      const el = await make('label="Year" url-param="year"');
      expect(el.value).to.equal('2005');
      const length = history.length;
      // Arrowing through: one entry for where the visitor stops, after they settle.
      chips(el)[0]!.click();
      chips(el)[1]!.click();
      await el.updateComplete;
      expect(location.search).to.equal('?year=2005');
      await waitUntil(() => location.search === '?year=2004', 'not written once settled');
      expect(history.length).to.equal(length + 1);
      // Out and back within the settle time: no entry.
      chips(el)[2]!.click();
      chips(el)[1]!.click();
      await settle();
      expect(history.length).to.equal(length + 1);
      const seen: unknown[] = [];
      el.addEventListener('change', (e) => seen.push((e as CustomEvent).detail));
      await back();
      await el.updateComplete;
      expect(el.value).to.equal('2005');
      expect(radios(el)[2]!.checked).to.equal(true);
      expect(seen).to.deep.equal([{ value: '2005', restored: true }]);
    });

    it('url-param: the markup value is the bare address; any other value is written, empty too', async () => {
      const el = await make('label="Year" url-param="year" value="2004"');
      chips(el)[0]!.click(); // All Years: value ""
      await waitUntil(() => location.search === '?year=', 'empty value not written');
      // A reload at that address keeps All Years.
      const again = await make('label="Year" url-param="year" value="2004"');
      expect(again.value).to.equal('');
      again.remove();
      chips(el)[1]!.click(); // back to the markup's 2004: the parameter goes
      await waitUntil(() => location.search === '', 'default not removed');
      // Back to ?year= selects All Years, and Back again to the bare address the markup's 2004.
      await back();
      expect(el.value).to.equal('');
      await back();
      expect(el.value).to.equal('2004');
      const multi = await make('mode="multi" label="Category" url-param="cat" value="2004"');
      chips(multi)[1]!.click(); // unpress the markup's only chip
      expect(location.search).to.equal('?cat=');
    });

    it('url-param: set as a property before the first render', async () => {
      history.replaceState(null, '', `${location.pathname}?year=2005`);
      const el = document.createElement('uvalib-chip-group') as UvalibChipGroup;
      if (attr) el.setAttribute(attr, '');
      el.label = 'Year';
      el.urlParam = 'year';
      el.innerHTML = YEARS;
      document.body.append(el);
      try {
        await el.updateComplete;
        expect(el.value).to.equal('2005');
        expect(radios(el)[2]!.checked).to.equal(true);
      } finally {
        el.remove();
      }
    });

    it('url-param: a hash with a query keeps the parameter in the hash', async () => {
      history.replaceState(null, '', `${location.pathname}#chapter?year=2005`);
      const el = await make('label="Year" url-param="year" value=""');
      expect(el.value).to.equal('2005');
      chips(el)[0]!.click();
      await waitUntil(() => location.hash === '#chapter', 'not cleared in the hash');
      chips(el)[1]!.click();
      await waitUntil(() => location.hash === '#chapter?year=2004', 'not written in the hash');
      expect(location.search).to.equal('');
    });

    it('a pending change is dropped on removal, on Back, and when the app sets the value', async function () {
      this.timeout(10000);
      const rec = recordAnalytics();
      const saved = chipGroupTiming.settle;
      try {
        const removed = await make('label="Year"');
        chips(removed)[1]!.click();
        removed.remove();
        history.pushState(null, '', `${location.pathname}?year=2006`);
        // Back's popstate can take longer than the tests' short settle (Firefox under load): give
        // this change 2s to be dropped, and wait past that below, so only a missed drop reports.
        chipGroupTiming.settle = 2000;
        const popped = await make('label="Year" url-param="year"');
        chips(popped)[1]!.click();
        await back();
        chipGroupTiming.settle = saved;
        const set = await make('label="Year"');
        chips(set)[1]!.click();
        set.value = '';
        await settle();
        await new Promise((r) => setTimeout(r, 2100));
        expect(rec.of('uvalib-analytics-event')).to.deep.equal([]);
      } finally {
        chipGroupTiming.settle = saved;
        rec.restore();
      }
    });

    it('url-param: multi values comma-separated, inside the hash on a hash route', async () => {
      history.replaceState(null, '', `${location.pathname}#/series?cat=2004`);
      const el = await make('mode="multi" label="Category" url-param="cat"');
      expect(el.value).to.deep.equal(['2004']);
      chips(el)[2]!.click();
      await el.updateComplete;
      expect(location.hash).to.equal('#/series?cat=2004%2C2005');
      expect(location.search).to.equal('');
    });

    it('targets of at least 44px, a tick and fill for the selected chip, and axe', async () => {
      const el = await make('label="Year" value="2005"');
      for (const c of chips(el)) {
        const box = c.getBoundingClientRect();
        expect(box.height).to.be.at.least(44);
        expect(box.width).to.be.at.least(44);
      }
      const on = getComputedStyle(face(chips(el)[2]!));
      const off = getComputedStyle(face(chips(el)[1]!));
      expect(on.backgroundColor).to.not.equal(off.backgroundColor);
      expect(on.borderTopStyle).to.equal('solid');
      await expectNoAxeViolations(el);
      const multi = await make('mode="multi" label="Category" value="2004"');
      await expectNoAxeViolations(multi);
      const links = await make(
        'mode="links" label="Try"',
        '<a href="#a">snow</a><a href="#b">Lawn</a>',
      );
      await expectNoAxeViolations(links);
    });

    it('passes axe in dark mode', async () => {
      await inDarkMode(async () => {
        const el = await make('label="Year" value="2005" segmented');
        const on = getComputedStyle(face(chips(el)[2]!));
        expect(on.color).to.not.equal(getComputedStyle(face(chips(el)[1]!)).color);
        await expectNoAxeViolations(el);
        await expectNoAxeViolations(await make('mode="multi" label="Category" value="2004"'));
      });
    });

    it('forced colors: the selected chip is Highlight and keeps its tick', async () => {
      await emulateMedia({ forcedColors: 'active' });
      try {
        const el = await make('label="Year" value="2005"');
        const on = getComputedStyle(face(chips(el)[2]!));
        const off = getComputedStyle(face(chips(el)[1]!));
        expect(on.backgroundColor).to.not.equal(off.backgroundColor);
        expect(off.borderTopStyle).to.equal('solid');
        expect(off.borderTopColor).to.not.equal('rgba(0, 0, 0, 0)');
        expect(chips(el)[2]!.querySelector('svg.check')).to.not.equal(null);
      } finally {
        await emulateMedia({ forcedColors: 'none' });
      }
    });

    it('wraps at 320px; scroll keeps one row that scrolls, with no trap', async () => {
      await setViewport({ width: 320, height: 640 });
      const many = Array.from(
        { length: 12 },
        (_, i) => `<button value="${1990 + i}" data-count="${i * 7}">${1990 + i}</button>`,
      ).join('');
      try {
        const el = await make('label="Year"', many);
        expect(document.documentElement.scrollWidth).to.be.at.most(320);
        const tops = new Set(chips(el).map((c) => Math.round(c.getBoundingClientRect().top)));
        expect(tops.size).to.be.greaterThan(1);
        el.remove();
        const row = await make('label="Year" scroll', many);
        const g = group(row);
        expect(document.documentElement.scrollWidth).to.be.at.most(320);
        expect(getComputedStyle(g).overflowX).to.equal('auto');
        // Room inside the scroll box for the 3px ring 2px out, so it is never clipped.
        expect(parseFloat(getComputedStyle(g).paddingTop)).to.be.at.least(5);
        expect(g.scrollWidth).to.be.greaterThan(g.clientWidth);
        const tops2 = new Set(chips(row).map((c) => Math.round(c.getBoundingClientRect().top)));
        expect(tops2.size).to.equal(1);
        const rail = root(row).querySelector('.rail')!;
        await waitUntil(() => rail.hasAttribute('data-more-right'), 'no fade on the right');
        expect(rail.hasAttribute('data-more-left')).to.equal(false);
        expect(getComputedStyle(rail, '::after').opacity).to.equal('1');
        // Focus scrolls the last chip into view.
        const last = radios(row).at(-1)!;
        last.focus();
        // WebKit on Linux scrolls it into view a frame or two later.
        await waitUntil(() => g.scrollLeft > 0, 'focus never scrolled the last chip into view');
        await waitUntil(() => rail.hasAttribute('data-more-left'), 'no fade on the left');
        await waitUntil(() => !rail.hasAttribute('data-more-right'), 'fade still on the right');
        await expectNoAxeViolations(row);
      } finally {
        await setViewport({ width: 800, height: 600 });
      }
    });

    it('keeps the layout and the hidden radios with no-style', async () => {
      const el = await make('no-style label="Year" scroll segmented value="2005"');
      expect(getComputedStyle(group(el)).display).to.equal('flex');
      expect(getComputedStyle(group(el)).overflowX).to.equal('auto');
      expect(getComputedStyle(radios(el)[0]!).opacity).to.equal('0');
      expect(chips(el)[0]!.getBoundingClientRect().height).to.be.at.least(44);
      const hidden = chips(el)[1]!.querySelector('.visually-hidden')!;
      expect(getComputedStyle(hidden).position).to.equal('absolute');
    });

    it('keeps a visible focus ring on a radio chip with no-style', async () => {
      const el = await make('no-style label="Year" value="2004"');
      const before = document.createElement('button');
      before.textContent = 'before';
      el.before(before);
      before.focus();
      await sendKeys({ press: TAB });
      const f = getComputedStyle(face(chips(el)[1]!));
      expect([f.outlineStyle, f.outlineWidth]).to.deep.equal(['solid', '3px']);
      before.remove();
    });

    it('a selected disabled chip keeps the selected text colour on its fill', async () => {
      const el = await make('label="Year" value="2006"');
      const f = getComputedStyle(face(chips(el)[3]!));
      expect(f.color).to.equal('rgb(255, 255, 255)');
      expect(f.backgroundColor).to.equal('rgb(35, 45, 75)');
      const multi = await make('mode="multi" label="Category" value="2006"');
      expect(getComputedStyle(face(chips(multi)[3]!)).color).to.equal('rgb(255, 255, 255)');
    });

    it('links: a disabled chip is a disabled link, an unsafe href is text, an empty href a button', async () => {
      let el!: UvalibChipGroup;
      await warnings(async () => {
        el = await make(
          'mode="links" label="Try"',
          '<a href="#a" aria-disabled="true">off</a><a href="javascript:alert(1)">bad</a><a href="">empty</a>',
        );
      });
      const [off, bad, empty] = chips(el);
      expect([
        off!.localName,
        off!.getAttribute('role'),
        off!.getAttribute('aria-disabled'),
      ]).to.deep.equal(['span', 'link', 'true']);
      expect([
        bad!.localName,
        bad!.hasAttribute('role'),
        bad!.hasAttribute('tabindex'),
      ]).to.deep.equal(['span', false, false]);
      expect(empty!.localName).to.equal('button');
      const rec = recordAnalytics();
      try {
        bad!.click();
        expect(rec.events).to.deep.equal([]);
      } finally {
        rec.restore();
      }
      await expectNoAxeViolations(el);
    });

    it('counts that are not numbers send no value; a multi value attribute becomes an array', async () => {
      const rec = recordAnalytics();
      try {
        const el = await make(
          'mode="multi" label="Category" value="a, b"',
          '<button value="a" data-count=",">A</button><button value="b">B</button>',
        );
        expect(el.value).to.deep.equal(['a', 'b']);
        chips(el)[0]!.click();
        expect(rec.of('uvalib-analytics-event').map((d) => d.event)).to.deep.equal([
          ['uvalib-chip-group', 'change', 'Category: A'],
        ]);
      } finally {
        rec.restore();
      }
    });

    it('segmented does not overflow 320px, and wrapped rows keep a gap', async () => {
      await setViewport({ width: 320, height: 640 });
      try {
        const segs = ['Most photos', 'Date taken', 'Title A–Z', 'Photographer', 'Location']
          .map((t, i) => `<button value="${i}">${t}</button>`)
          .join('');
        const el = await make('label="Sort by" segmented value="0"', segs);
        expect(document.documentElement.scrollWidth).to.be.at.most(320);
        expect(group(el).getBoundingClientRect().right).to.be.at.most(320);
        await expectNoAxeViolations(el);
        const wrap = await make('label="Year"');
        expect(parseFloat(getComputedStyle(group(wrap)).rowGap)).to.be.greaterThan(0);
      } finally {
        await setViewport({ width: 800, height: 600 });
      }
    });

    it('swatch: a decorative colour square before the label; names unchanged', async () => {
      let el!: UvalibChipGroup;
      const warns = await warnings(async () => {
        el = await make('label="Category" count-label="photos" value="ath"', KEY);
      });
      // The invalid colour is ignored with one warning, never written as CSS text.
      expect(warns.filter((w) => w.includes('swatch'))).to.have.length(1);
      expect(names(el)).to.deep.equal([
        'Athletics, 4,203 photos',
        'Architecture, 1,180 photos',
        'Traditions',
        'Other',
      ]);
      const [ath, arch, trad, other] = chips(el);
      expect(getComputedStyle(swatch(ath!)!).backgroundColor).to.equal('rgb(229, 114, 0)');
      expect(getComputedStyle(swatch(arch!)!).backgroundColor).to.equal('rgb(35, 45, 75)');
      expect(swatch(trad!)).to.equal(null);
      expect(swatch(other!)).to.equal(null);
      const s = swatch(ath!)!;
      expect([s.getAttribute('aria-hidden'), s.getAttribute('part')]).to.deep.equal([
        'true',
        'swatch',
      ]);
      // Before the label (after the tick on the selected chip).
      expect(s.nextElementSibling!.classList.contains('text')).to.equal(true);
      expect(getComputedStyle(s).borderTopStyle).to.equal('solid');
      expect(getComputedStyle(s).borderTopWidth).to.equal('1px');
      // The same height as a chip without one.
      const h = (c: Element) => face(c).getBoundingClientRect().height;
      expect(h(arch!)).to.equal(h(other!));
      await expectNoAxeViolations(el);
    });

    it('swatch: from items, in multi, links, segmented and scroll', async () => {
      const el = await make('mode="multi" label="Category" value="a"', '');
      el.items = [
        { value: 'a', label: 'Athletics', count: 3, swatch: '#e57200' },
        { value: 'b', label: 'Lawn', swatch: 'not a colour' },
        { value: 'c', label: 'Rotunda', swatch: 'hsl(200 60% 40%)' },
      ];
      const warns = await warnings(async () => {
        await el.updateComplete;
      });
      expect(warns.filter((w) => w.includes('swatch'))).to.have.length(1);
      expect(chips(el).map((c) => !!swatch(c))).to.deep.equal([true, false, true]);
      expect(names(el)).to.deep.equal(['Athletics, 3 items', 'Lawn', 'Rotunda']);
      await expectNoAxeViolations(el);
      const links = await make('mode="links" label="Try"', KEY_LINKS);
      expect(chips(links).map((c) => getComputedStyle(swatch(c)!).backgroundColor)).to.deep.equal([
        'rgb(229, 114, 0)',
        'rgb(0, 128, 128)',
      ]);
      expect(names(links)).to.deep.equal(['Athletics', 'Lawn']);
      await expectNoAxeViolations(links);
      for (const attrs of ['segmented', 'scroll']) {
        const g = await warnings(async () => {
          const x = await make(`label="Category" value="arch" ${attrs}`, KEY);
          expect(chips(x).map((c) => !!swatch(c))).to.deep.equal([true, true, false, false]);
          await expectNoAxeViolations(x);
        });
        expect(g.length).to.equal(1);
      }
    });

    it('swatch: its border contrasts 3:1 with the chip, selected or not, light and dark', async () => {
      const valid = KEY.replace(/<button value="trad".*?<\/button>/, '');
      const check = async () => {
        for (const m of ['single', 'multi']) {
          const el = await make(`mode="${m}" label="Category" value="ath"`, valid);
          // The first chip selected, the second not.
          for (const c of chips(el).slice(0, 2)) {
            const border = getComputedStyle(swatch(c)!).borderTopColor;
            const bg = getComputedStyle(face(c)).backgroundColor;
            expect(contrast(border, bg)).to.be.at.least(3);
          }
          await expectNoAxeViolations(el);
        }
      };
      await check();
      await inDarkMode(check);
    });

    it('swatch: forced colors keep its colour and a system-colour border', async () => {
      await emulateMedia({ forcedColors: 'active' });
      try {
        let el!: UvalibChipGroup;
        await warnings(async () => {
          el = await make('label="Category" value="ath"', KEY);
        });
        for (const c of chips(el).slice(0, 2)) {
          const s = getComputedStyle(swatch(c)!);
          if (hasForcedColorAdjust) expect(s.forcedColorAdjust).to.equal('none');
          expect(s.borderTopStyle).to.equal('solid');
          expect(s.borderTopColor).to.equal(getComputedStyle(face(c)).color);
          expect(s.borderTopColor).to.not.equal(getComputedStyle(face(c)).backgroundColor);
        }
        expect(getComputedStyle(swatch(chips(el)[0]!)!).backgroundColor).to.equal(
          'rgb(229, 114, 0)',
        );
      } finally {
        await emulateMedia({ forcedColors: 'none' });
      }
    });

    it('swatch: kept with no-style', async () => {
      let el!: UvalibChipGroup;
      await warnings(async () => {
        el = await make('no-style label="Category"', KEY);
      });
      const s = getComputedStyle(swatch(chips(el)[0]!)!);
      expect(s.backgroundColor).to.equal('rgb(229, 114, 0)');
      expect([s.width, s.borderTopStyle]).to.deep.equal([s.height, 'solid']);
      expect(parseFloat(s.width)).to.be.greaterThan(0);
    });

    it('description: shown under the chips and describes the group, in every mode', async () => {
      const hint = 'Keyword matches your words. Meaning finds meetings about your topic.';
      const cases: [string, string, string][] = [
        ['', YEARS, 'radiogroup'],
        ['segmented', YEARS, 'radiogroup'],
        ['scroll', YEARS, 'radiogroup'],
        ['no-style', YEARS, 'radiogroup'],
        ['mode="multi"', YEARS, 'group'],
        ['mode="links"', '<a href="#a">Rotunda</a><button>Lawn</button>', 'group'],
      ];
      for (const [extra, children, role] of cases) {
        const el = await make(`label="Search by" description="${hint}" ${extra}`, children);
        const g = group(el);
        expect(g.getAttribute('role'), extra).to.equal(role);
        const ids = g.getAttribute('aria-describedby')!.split(/\s+/);
        expect(ids, extra).to.have.length(1);
        // Resolves in the same root as the group (aria-describedby cannot cross a shadow root).
        const target = (g.getRootNode() as Document | ShadowRoot).getElementById(ids[0]!)!;
        expect(target, extra).to.not.equal(null);
        expect(target.textContent!.trim(), extra).to.equal(hint);
        expect(target.getRootNode() === g.getRootNode(), extra).to.equal(true);
        // Visible, below the chips.
        expect(target.getBoundingClientRect().height, extra).to.be.greaterThan(0);
        const bottom = Math.max(...chips(el).map((c) => c.getBoundingClientRect().bottom));
        expect(target.getBoundingClientRect().top, extra).to.be.at.least(bottom - 1);
        el.remove();
      }
    });

    it('description: unique ids, follows the attribute, none without it', async () => {
      const a = await make('label="A" description="First"');
      const b = await make('label="B" description="Second"');
      const id = (el: Element) => group(el).getAttribute('aria-describedby');
      expect(id(a) === id(b)).to.equal(false);
      expect(document.querySelectorAll(`[id="${id(a)}"]`).length).to.be.at.most(1);
      a.setAttribute('description', 'Changed');
      await a.updateComplete;
      expect(root(a).querySelector('.description')!.textContent!.trim()).to.equal('Changed');
      a.removeAttribute('description');
      await a.updateComplete;
      expect(group(a).hasAttribute('aria-describedby')).to.equal(false);
      expect(root(a).querySelector('.description')).to.equal(null);
      const plain = await make('label="C" description="   "');
      expect(group(plain).hasAttribute('aria-describedby')).to.equal(false);
    });

    it('description: read when focus enters the group (Tab), axe light and dark, 320px', async () => {
      const hint = 'Keyword matches your words.';
      const el = await make(`label="Search by" value="2004" description="${hint}"`);
      (document.activeElement as HTMLElement | null)?.blur();
      await sendKeys({ press: TAB });
      const focused = (el.shadowRoot ?? document).activeElement as HTMLElement;
      expect(focused.closest('[role="radiogroup"]')?.getAttribute('aria-describedby')).to.equal(
        group(el).getAttribute('aria-describedby'),
      );
      await expectNoAxeViolations(el);
      await inDarkMode(async () => {
        const d = await make(`label="Search by" description="${hint}" segmented`);
        await expectNoAxeViolations(d);
      });
      await setViewport({ width: 320, height: 640 });
      try {
        await make(`label="Search by" description="${hint} ${hint} ${hint}" scroll`);
        expect(document.documentElement.scrollWidth).to.be.at.most(320);
      } finally {
        await setViewport({ width: 800, height: 600 });
      }
    });

    it('description: hidden with the group when there are no chips', async () => {
      const el = await make('label="Year" description="Hint"', '');
      const d = root(el).querySelector<HTMLElement>('.description')!;
      expect(d.getBoundingClientRect().height).to.equal(0);
    });

    it('forced colors: no light fade over the scrolling row', async () => {
      await emulateMedia({ forcedColors: 'active' });
      try {
        const el = await make('label="Year" scroll');
        const rail = root(el).querySelector('.rail')!;
        expect(getComputedStyle(rail, '::after').display).to.equal('none');
      } finally {
        await emulateMedia({ forcedColors: 'none' });
      }
    });
  });
}
