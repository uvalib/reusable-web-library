import { expect, fixture, nextFrame, waitUntil } from '@open-wc/testing';
import { emulateMedia, sendKeys, setViewport } from '@web/test-runner-commands';
import '../src/components/uvalib-slides/uvalib-slides.js';
import {
  UvalibSlides,
  readPositions,
  slugify,
  type StageModule,
} from '../src/components/uvalib-slides/UvalibSlides.js';
import type { Stage, StageOptions } from '../src/components/uvalib-slides/stage.js';
import {
  formatClock,
  paceStatus,
  parseDuration,
  slideTarget,
} from '../src/components/uvalib-slides/pacer.js';
import { slidesLook, slidesProperty } from '../src/styles/slides.js';
import { expectNoAxeViolations } from './helpers/axe.js';
import { recordAnalytics } from './helpers/analytics.js';
import { inDarkMode } from './helpers/dark.js';
import { isWebKit } from './helpers/keys.js';

const DECK = `
  <section id="title" class="uvalib-slide--title" data-x="0" data-y="0">
    <h1>Hoo Helper and the library</h1>
    <p class="uvalib-slide__lede">Asking the library's systems in plain words</p>
    <aside class="notes"><p>Welcome everyone.</p></aside>
  </section>
  <section class="uvalib-slide--section" data-x="2000" data-scale="2">
    <h2>Why now?</h2>
  </section>
  <section class="uvalib-slide--two-column">
    <h2>Two columns</h2>
    <div><p>Left <a href="#title">back to the start</a></p></div>
    <div><label>Try it <input id="field" /></label></div>
    <aside class="notes"><p>Point at the demo.</p></aside>
  </section>
  <section class="uvalib-slide--quote">
    <h2>A quote</h2>
    <blockquote><p>Ask the library.</p><footer>A librarian</footer></blockquote>
  </section>
  <section>
    <h2>The end</h2>
    <div data-slides-keys="ignore" tabindex="0" id="demo">Demo area</div>
  </section>`;

type Deck = UvalibSlides & { updateComplete: Promise<boolean> };
const root = (el: Element): ParentNode => el.shadowRoot ?? el;
const status = (el: Element) => root(el).querySelector('[role="status"]')!.textContent!.trim();
const shown = (el: UvalibSlides) =>
  el.slides.filter((s) => getComputedStyle(s).display !== 'none').map((s) => s.id);
const press = async (key: string) => {
  await sendKeys({ press: key });
  await nextFrame();
};
const cleanUrl = () => history.replaceState(null, '', location.pathname + location.search);

/** The look, as slides.css carries it, adopted by the test page. */
const look = new CSSStyleSheet();
look.replaceSync(`${slidesProperty.cssText}\n${slidesLook.cssText}`);

async function deck(attrs = '', body = DECK): Promise<Deck> {
  const el = await fixture<Deck>(`<uvalib-slides ${attrs}>${body}</uvalib-slides>`);
  await el.updateComplete;
  return el;
}

/** A stage stub that records its calls. */
function stubStage(opts: { reject?: boolean } = {}) {
  const calls: string[] = [];
  let options: StageOptions | undefined;
  const stage: Stage = {
    async goTo(i, o) {
      calls.push(`goTo ${i} ${o.direction}${o.instant ? ' instant' : ''}`);
    },
    async overview(on) {
      calls.push(`overview ${on}`);
    },
    resize() {
      calls.push('resize');
    },
    setTheme(t) {
      calls.push(`theme ${t}`);
    },
    destroy() {
      calls.push('destroy');
    },
  };
  const mod: StageModule = {
    createStage: async (o) => {
      options = o;
      calls.push('create');
      if (opts.reject) throw new Error('no WebGL');
      return stage;
    },
  };
  return { calls, mod, options: () => options };
}

describe('uvalib-slides helpers', () => {
  it('reads durations', () => {
    expect(parseDuration('30m')).to.equal(1800);
    expect(parseDuration('1h30m')).to.equal(5400);
    expect(parseDuration('90s')).to.equal(90);
    expect(parseDuration('45')).to.equal(2700);
    expect(parseDuration('25:00')).to.equal(1500);
    expect(parseDuration('1:05:00')).to.equal(3900);
    expect(parseDuration('soon')).to.equal(null);
    expect(parseDuration('0')).to.equal(null);
  });

  it('shares the time left over the slides left, never under 5 s, as the deck does', () => {
    expect(slideTarget(1800, 22)).to.equal(82);
    expect(slideTarget(60, 20)).to.equal(5);
    expect(slideTarget(-10, 3)).to.equal(5);
    expect(paceStatus(82, 1800, 22)).to.equal('on-track');
    expect(paceStatus(40, 1800, 22)).to.equal('hurry');
    expect(paceStatus(20, 1800, 22)).to.equal('behind');
    expect(formatClock(75)).to.equal('1:15');
    expect(formatClock(3725)).to.equal('1:02:05');
    expect(formatClock(-3)).to.equal('0:00');
  });

  it('reads positions; once any slide has one, missing values are 0 (issue #46)', () => {
    const a = document.createElement('section');
    a.dataset.x = '100';
    a.dataset.rotateY = '30';
    const b = document.createElement('section');
    expect(readPositions([a, b])).to.deep.equal([
      { x: 100, y: 0, z: 0, rotate: 0, rotateX: 0, rotateY: 30, scale: 1 },
      { x: 0, y: 0, z: 0, rotate: 0, rotateX: 0, rotateY: 0, scale: 1 },
    ]);
    expect(slugify('Hoo Helper: what’s new?')).to.equal('hoo-helper-whats-new');
  });

  it('places the issue #46 grid: only data-x, only data-y, both and neither', () => {
    const slide = (x?: string, y?: string) => {
      const s = document.createElement('section');
      if (x !== undefined) s.dataset.x = x;
      if (y !== undefined) s.dataset.y = y;
      return s;
    };
    const at = readPositions([
      slide(),
      slide('2317'),
      slide(undefined, '1425'),
      slide('2317', '1425'),
    ]).map((p) => [p.x, p.y]);
    expect(at).to.deep.equal([
      [0, 0],
      [2317, 0],
      [0, 1425],
      [2317, 1425],
    ]);
  });

  it('lays a deck with no positions at all out in a row', () => {
    const slides = [1, 2, 3].map(() => document.createElement('section'));
    expect(readPositions(slides).map((p) => [p.x, p.y])).to.deep.equal([
      [0, 0],
      [2200, 0],
      [4400, 0],
    ]);
  });
});

for (const mode of ['shadow', 'light'] as const) {
  const attrs = mode === 'light' ? 'no-shadow-dom' : '';
  describe(`uvalib-slides (${mode} DOM)`, function () {
    this.timeout(8000);
    let adopted: CSSStyleSheet[];
    before(() => {
      adopted = document.adoptedStyleSheets;
      document.adoptedStyleSheets = [...adopted, look];
      document.body.style.margin = '0'; // as base.css sets it
    });
    after(() => {
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== look);
      document.body.style.margin = '';
    });
    afterEach(async () => {
      cleanUrl();
      await setViewport({ width: 800, height: 600 });
      await emulateMedia({ reducedMotion: 'no-preference', forcedColors: 'none', media: 'screen' });
    });

    it('shows one slide, letterboxed at 16:9, with ids, roles and labels', async () => {
      const el = await deck(attrs);
      expect(el.dataset.view).to.equal('present');
      expect(shown(el)).to.deep.equal(['title']);
      expect(el.slides.map((s) => s.id)).to.deep.equal([
        'title',
        'why-now',
        'two-columns',
        'a-quote',
        'the-end',
      ]);
      expect(el.getAttribute('role')).to.equal('region');
      expect(el.getAttribute('aria-roledescription')).to.equal('slide deck');
      expect(document.getElementById(el.getAttribute('aria-labelledby')!)!.textContent).to.equal(
        'Hoo Helper and the library',
      );
      const s = el.slides[1]!;
      expect([s.getAttribute('role'), s.getAttribute('aria-roledescription')]).to.deep.equal([
        'group',
        'slide',
      ]);
      expect(s.getAttribute('aria-label')).to.equal('2 of 5');
      // 800×600: the slide is 800 wide, 450 tall, centred; font size 1/60 of the width.
      const r = el.slides[0]!.getBoundingClientRect();
      expect([Math.round(r.width), Math.round(r.height)]).to.deep.equal([800, 450]);
      expect(Math.round(r.top - el.getBoundingClientRect().top)).to.equal(75);
      expect(parseFloat(getComputedStyle(el.slides[0]!).fontSize)).to.be.closeTo(800 / 60, 0.1);
      // Notes are hidden on the slide.
      expect(getComputedStyle(el.slides[0]!.querySelector('aside.notes')!).display).to.equal(
        'none',
      );
    });

    it('stays 16:9 and letterboxed at 320px, without page scroll', async () => {
      await setViewport({ width: 320, height: 640 });
      const el = await deck(attrs);
      const r = el.slides[0]!.getBoundingClientRect();
      expect(Math.round(r.width)).to.equal(320);
      expect(Math.round(r.height)).to.equal(180);
      expect(document.documentElement.scrollWidth).to.be.at.most(320);
    });

    it('keys move, announce, focus the slide and update the hash; Back with history="push"', async () => {
      const el = await deck(`${attrs} history="push"`);
      const changes: unknown[] = [];
      const enters: string[] = [];
      el.addEventListener('uvalib-slides-change', (e) => changes.push(e.detail));
      el.addEventListener('slideenter', (e) => enters.push((e.target as Element).id));
      el.addEventListener('slideleave', (e) => enters.push(`-${(e.target as Element).id}`));
      await press('ArrowRight');
      await waitUntil(() => el.index === 1 && shown(el)[0] === 'why-now');
      expect(status(el)).to.equal('Slide 2 of 5: Why now?');
      expect(document.activeElement === el.slides[1]).to.equal(true);
      expect(location.hash).to.equal('#why-now');
      await press('Space');
      await waitUntil(() => el.index === 2);
      await press('Shift+Space');
      await waitUntil(() => el.index === 1);
      await press('End');
      await waitUntil(() => el.index === 4);
      await press('Home');
      await waitUntil(() => el.index === 0);
      await press('PageDown');
      await waitUntil(() => el.index === 1);
      expect(changes[0]).to.deep.equal({ index: 1, id: 'why-now', previous: 0 });
      expect(enters.slice(0, 2)).to.deep.equal(['-title', 'why-now']);
      history.back();
      await waitUntil(() => el.index === 0, 'Back returns to the title slide');
      expect(location.hash).to.equal('#title');
    });

    it('opens at the slide in the hash, and follows a later hash change', async () => {
      history.replaceState(null, '', '#a-quote');
      const el = await deck(attrs);
      expect(el.index).to.equal(3);
      expect(shown(el)).to.deep.equal(['a-quote']);
      location.hash = '#why-now';
      await waitUntil(() => el.index === 1);
      expect(await el.goTo('two-columns').then(() => el.index)).to.equal(2);
      await el.next();
      expect(el.index).to.equal(3);
      await el.prev();
      expect(el.index).to.equal(2);
    });

    it('leaves keys to fields, demos marked data-slides-keys="ignore", and buttons (Space)', async () => {
      const el = await deck(attrs);
      await el.goTo(2);
      const field = el.querySelector<HTMLInputElement>('#field')!;
      field.focus();
      await press('ArrowRight');
      await press('Space');
      expect(el.index).to.equal(2);
      await el.goTo(4);
      el.querySelector<HTMLElement>('#demo')!.focus();
      await press('ArrowLeft');
      expect(el.index).to.equal(4);
      // A modified key (a browser shortcut) is left alone too.
      el.slides[4]!.focus();
      await press('Alt+ArrowLeft');
      expect(el.index).to.equal(4);
    });

    it('the Previous and Next buttons move without taking focus away', async () => {
      const el = await deck(attrs);
      const next = root(el).querySelector<HTMLButtonElement>('button[aria-label="Next slide"]')!;
      const prev = root(el).querySelector<HTMLButtonElement>(
        'button[aria-label="Previous slide"]',
      )!;
      expect(prev.getAttribute('aria-disabled')).to.equal('true');
      next.focus();
      await press('Enter');
      await waitUntil(() => el.index === 1);
      expect((el.shadowRoot ?? document).activeElement === next).to.equal(true);
      expect(root(el).querySelector('.uvalib-slides__counter')!.textContent).to.equal('2 / 5');
      // At least 44px targets.
      const r = next.getBoundingClientRect();
      expect(Math.min(r.width, r.height)).to.be.at.least(44);
    });

    it('Esc opens All slides: one named button per slide with a picture; choosing one goes there', async () => {
      const el = await deck(attrs);
      el.focus();
      el.slides[0]!.focus();
      await press('Escape');
      const d = root(el).querySelector<HTMLDialogElement>('dialog[data-dialog="overview"]')!;
      expect(d.open).to.equal(true);
      const buttons = [...el.querySelectorAll<HTMLButtonElement>('.uvalib-slides__thumb')];
      expect(
        buttons.map((b) => b.querySelector('.uvalib-slides__thumb-label')!.textContent),
      ).to.deep.equal([
        '1. Hoo Helper and the library',
        '2. Why now?',
        '3. Two columns',
        '4. A quote',
        '5. The end',
      ]);
      expect(buttons[0]!.getAttribute('aria-current')).to.equal('true');
      expect(document.activeElement === buttons[0]).to.equal(true);
      // The pictures are inert copies with no ids and nothing focusable.
      const pic = buttons[2]!.querySelector('.uvalib-slides__preview > section')!;
      expect(pic.hasAttribute('id') || !!pic.querySelector('[id]')).to.equal(false);
      expect(pic.querySelector('a[href]')).to.equal(null);
      expect((pic.querySelector('input') as HTMLInputElement).disabled).to.equal(true);
      expect(Math.round(pic.getBoundingClientRect().width)).to.equal(
        Math.round(
          buttons[2]!.querySelector('.uvalib-slides__preview')!.getBoundingClientRect().width,
        ),
      );
      await expectNoAxeViolations(d);
      buttons[3]!.click();
      await waitUntil(() => el.index === 3);
      expect(d.open).to.equal(false);
      await waitUntil(() => document.activeElement === el.slides[3]);
      expect(el.querySelectorAll('.uvalib-slides__thumb')).to.have.length(0);
    });

    it('? lists the shortcuts, with Read as a page, the presenter view and print', async () => {
      const el = await deck(`${attrs} hosted-url="https://example.org/talk/"`);
      el.slides[0]!.focus();
      await press('Shift+Slash');
      const d = root(el).querySelector<HTMLDialogElement>('dialog[data-dialog="shortcuts"]')!;
      expect(d.open).to.equal(true);
      expect(d.querySelector('h2')!.textContent).to.equal('Keyboard shortcuts');
      const read = [...d.querySelectorAll('a')].find((a) => a.textContent === 'Read as a page')!;
      expect(new URL(read.href).searchParams.get('view')).to.equal('read');
      expect(d.textContent).to.include('These slides online');
      // While a dialog is open the deck's keys are off.
      await press('ArrowRight');
      expect(el.index).to.equal(0);
      await expectNoAxeViolations(d);
      await press('Escape');
      expect(d.open).to.equal(false);
    });

    it('passes axe on the deck, in light and dark mode', async () => {
      const el = await deck(attrs);
      await expectNoAxeViolations(el);
      await inDarkMode(async () => {
        await nextFrame();
        // No theme: navy slides in the opt-in dark mode.
        expect(getComputedStyle(el.slides[0]!).backgroundColor).to.equal('rgb(35, 45, 75)');
        await expectNoAxeViolations(el);
      });
    });

    it('themes: light, navy and the section divider meet 7:1 for text', async () => {
      const el = await deck(`${attrs} theme="navy"`);
      const cs = getComputedStyle(el.slides[0]!);
      expect([cs.backgroundColor, cs.color]).to.deep.equal([
        'rgb(35, 45, 75)',
        'rgb(255, 255, 255)',
      ]);
      el.theme = 'light';
      await el.updateComplete;
      expect(getComputedStyle(el.slides[0]!).backgroundColor).to.equal('rgb(255, 255, 255)');
      expect(getComputedStyle(el.slides[0]!).color).to.equal('rgb(35, 45, 75)');
      expect(getComputedStyle(el.slides[0]!).fontFamily).to.match(/^franklin-gothic-urw/);
      // The quote: the theme's blockquote with the orange rule, upright.
      const q = getComputedStyle(el.slides[3]!.querySelector('blockquote')!);
      expect([q.borderLeftColor, q.fontStyle]).to.deep.equal(['rgb(229, 114, 0)', 'normal']);
      // Two columns side by side.
      const cols = el.slides[2]!.querySelectorAll(':scope > div');
      await el.goTo(2);
      expect(cols[0]!.getBoundingClientRect().top).to.equal(cols[1]!.getBoundingClientRect().top);
    });

    it('forced colors: still one slide, controls outlined', async () => {
      await emulateMedia({ forcedColors: 'active' });
      const el = await deck(attrs);
      expect(shown(el)).to.deep.equal(['title']);
      const c = root(el).querySelector('.uvalib-slides__controls')!;
      expect(getComputedStyle(c).borderTopStyle).to.equal('solid');
      await expectNoAxeViolations(el);
    });

    it('works without the View Transitions API, and uses it when there', async () => {
      const el = await deck(attrs);
      const doc = document as unknown as { startViewTransition?: unknown };
      const original = doc.startViewTransition;
      let calls = 0;
      doc.startViewTransition = function (arg: unknown) {
        calls++;
        return (original as (a: unknown) => ViewTransition).call(document, arg);
      };
      await el.next();
      expect(calls).to.equal(1);
      expect(el.slides[1]!.style.viewTransitionName).to.equal('');
      doc.startViewTransition = undefined;
      try {
        await el.next();
        expect(shown(el)).to.deep.equal(['two-columns']);
      } finally {
        doc.startViewTransition = original;
      }
    });

    it('prints one slide a page, the notes under each with print="notes"', async () => {
      const el = await deck(`${attrs} print="notes"`);
      await emulateMedia({ media: 'print' });
      expect(shown(el)).to.have.length(5);
      const s = getComputedStyle(el.slides[1]!);
      expect(s.breakAfter).to.equal('auto');
      expect(getComputedStyle(el.slides[0]!).breakAfter).to.equal('auto');
      const notes = el.querySelectorAll<HTMLElement>(':scope > .uvalib-slides__print-notes');
      expect(notes).to.have.length(2);
      expect(getComputedStyle(notes[0]!).display).to.equal('block');
      expect(notes[0]!.previousElementSibling === el.slides[0]).to.equal(true);
      expect(getComputedStyle(notes[0]!).breakAfter).to.equal('page');
      expect(s.printColorAdjust).to.equal('exact');
      // Issue #52: no letterbox in print (it is screen-only, so the element's layered print
      // reset isn't beaten by slides.css's unlayered rule): a white page around the slides, the
      // notes dark on white; each slide keeps its own layout (the two-column grid).
      for (const theme of ['light', 'navy']) {
        el.setAttribute('theme', theme);
        expect(getComputedStyle(el).backgroundColor, theme).to.equal('rgba(0, 0, 0, 0)');
        const n = getComputedStyle(notes[0]!);
        expect(n.backgroundColor, theme).to.equal('rgb(255, 255, 255)');
        expect(n.color, theme).to.equal('rgb(43, 43, 43)'); // #2b2b2b on white: 14:1
        expect(getComputedStyle(el.slides[2]!).display, theme).to.equal('grid');
        expect(getComputedStyle(el.slides[0]!).display, theme).to.equal('flex');
      }
      el.removeAttribute('theme');
      await emulateMedia({ media: 'screen' });
      expect(getComputedStyle(el).backgroundColor).to.equal('rgb(11, 16, 32)');
      await emulateMedia({ media: 'print' });
      const chrome = root(el).querySelector('.uvalib-slides__chrome')!;
      expect(getComputedStyle(chrome).display).to.equal('none');
      el.print = '';
      await el.updateComplete;
      expect(el.querySelectorAll('.uvalib-slides__print-notes')).to.have.length(0);
      expect(getComputedStyle(el.slides[1]!).breakAfter).to.equal('page');
    });

    it('reader view: every slide as a page, a notes toggle and a Present link', async () => {
      const el = await deck(`${attrs} view="read"`);
      expect(el.dataset.view).to.equal('read');
      expect(shown(el)).to.have.length(5);
      expect(el.hasAttribute('role')).to.equal(false);
      expect(el.slides[0]!.hasAttribute('aria-roledescription')).to.equal(false);
      const r = el.slides[0]!.getBoundingClientRect();
      expect(r.height).to.be.lessThan(r.width * 0.5); // not a 16:9 box
      expect(parseFloat(getComputedStyle(el.slides[1]!.querySelector('h2')!).fontSize)).to.be.below(
        40,
      );
      const present = [...root(el).querySelectorAll('a')].find((a) => a.textContent === 'Present')!;
      expect(new URL(present.href).searchParams.has('view')).to.equal(false);
      const notes = el.slides[0]!.querySelector('aside.notes')!;
      expect(getComputedStyle(notes).display).to.equal('none');
      const box = root(el).querySelector<HTMLInputElement>('input[type="checkbox"]')!;
      const events = recordAnalytics();
      box.click();
      await el.updateComplete;
      expect(getComputedStyle(notes).display).to.equal('block');
      expect(events.events.map((e) => e.detail.event)).to.deep.include([
        'uvalib-slides',
        'notes-show',
      ]);
      events.restore();
      // Keys do nothing in the reader view.
      el.slides[0]!.querySelector('h1')!.setAttribute('tabindex', '-1');
      await press('ArrowRight');
      expect(el.index).to.equal(0);
      await expectNoAxeViolations(el);
      await setViewport({ width: 320, height: 640 });
      expect(document.documentElement.scrollWidth).to.be.at.most(320);
      const cols = el.slides[2]!.querySelectorAll(':scope > div');
      expect(cols[1]!.getBoundingClientRect().top).to.be.greaterThan(
        cols[0]!.getBoundingClientRect().top,
      );
    });

    it('S opens the presenter view; a blocked pop-up says so', async () => {
      const el = await deck(attrs);
      const open = window.open;
      const urls: string[] = [];
      window.open = ((url: string) => {
        urls.push(url);
        return null;
      }) as typeof window.open;
      try {
        el.slides[0]!.focus();
        await press('s');
        expect(new URL(urls[0]!).searchParams.get('view')).to.equal('presenter');
        expect(new URL(urls[0]!).hash).to.equal('#title');
        await el.updateComplete;
        const toast = root(el).querySelector<HTMLElement>('.uvalib-slides__toast')!;
        expect(toast.hidden).to.equal(false);
        expect(toast.textContent).to.include('blocked');
        expect(status(el)).to.include('blocked');
      } finally {
        window.open = open;
      }
    });

    it('stays in step with the other window over BroadcastChannel, both ways', async () => {
      const el = await deck(`${attrs} id="talk"`);
      const other = new BroadcastChannel(`uvalib-slides:${location.pathname}:talk`);
      const got: unknown[] = [];
      other.onmessage = (e) => got.push(e.data);
      try {
        await el.next();
        await waitUntil(() => got.length > 0);
        expect(got[0]).to.deep.equal({ type: 'go', index: 1 });
        other.postMessage({ type: 'go', index: 3 });
        await waitUntil(() => el.index === 3);
        // A move from the other window is not sent back.
        await new Promise((r) => setTimeout(r, 50));
        expect(got).to.have.length(1);
        other.postMessage({ type: 'hello' });
        await waitUntil(() => got.length === 2);
        expect(got[1]).to.deep.include({ type: 'state', index: 3 });
      } finally {
        other.close();
      }
    });

    it('presenter view: current and next slide, notes, times and the pacer, in step', async () => {
      const el = await deck(`${attrs} view="presenter" id="talk2" pacer="10m"`);
      const main = new BroadcastChannel(`uvalib-slides:${location.pathname}:talk2`);
      const got: { type: string }[] = [];
      main.onmessage = (e) => got.push(e.data);
      try {
        expect(shown(el)).to.deep.equal([]);
        const cur = el.querySelector('.uvalib-slides__preview > section')!;
        expect(cur.querySelector('h1')!.textContent).to.equal('Hoo Helper and the library');
        const previews = [...el.querySelectorAll('.uvalib-slides__preview > section')];
        expect(previews[1]!.querySelector('h2')!.textContent).to.equal('Why now?');
        expect(el.querySelector('.uvalib-slides__notes')!.textContent).to.include(
          'Welcome everyone.',
        );
        const r = root(el);
        expect(r.querySelector('h1')!.textContent).to.include('Presenter view');
        expect(r.querySelector('.uvalib-slides__pace')!.textContent).to.include('Pacer paused');
        main.postMessage({ type: 'go', index: 2 });
        await waitUntil(() => el.index === 2);
        await el.updateComplete;
        expect(el.querySelector('.uvalib-slides__notes')!.textContent).to.include(
          'Point at the demo.',
        );
        const next = [
          ...r.querySelectorAll<HTMLButtonElement>('.uvalib-slides__p-controls button'),
        ].at(-1)!;
        next.click();
        await waitUntil(() => got.some((m) => m.type === 'go'));
        expect(el.index).to.equal(3);
        await press('p');
        await el.updateComplete;
        expect(r.querySelector('.uvalib-slides__pace')!.textContent).to.match(/Talk \d+:\d\d left/);
        expect(got.some((m) => m.type === 'pacer')).to.equal(true);
        await expectNoAxeViolations(el, undefined, {
          disable: ['landmark-one-main', 'page-has-heading-one'],
        });
      } finally {
        main.close();
      }
    });

    it('the pacer: P starts it, the time is shared out, pacer-advance moves on', async () => {
      const el = await deck(`${attrs} pacer="1m" pacer-advance`);
      let now = 1_000_000;
      (el as unknown as { now: () => number }).now = () => now;
      const events = recordAnalytics();
      el.slides[0]!.focus();
      await press('p');
      expect(status(el)).to.match(/^Pacer on: 1 minute for 5 slides, 12 seconds for this slide/);
      await el.updateComplete;
      expect(root(el).querySelector('.uvalib-slides__pacer-time')!.textContent).to.equal(
        '1:00 left',
      );
      expect(root(el).querySelector('.uvalib-slides__pacer-bar')).to.not.equal(null);
      now += 13_000;
      (el as unknown as { onTick(): void }).onTick();
      await waitUntil(() => el.index === 1);
      expect(events.events.map((e) => e.detail.event)).to.deep.include([
        'uvalib-slides',
        'pacer-start',
      ]);
      events.restore();
      await press('p');
      expect(status(el)).to.equal('Pacer paused.');
    });

    it('effects="stage": a stub stage gets the slides, positions and colours, and the moves', async () => {
      const stub = stubStage();
      const load = UvalibSlides.loadStage;
      UvalibSlides.loadStage = async () => stub.mod;
      try {
        const el = await deck(`${attrs} effects="stage"`);
        await waitUntil(() => el.hasAttribute('data-stage'));
        const o = stub.options()!;
        expect(o.host === el).to.equal(true);
        expect(o.slides.length).to.equal(5);
        expect(o.positions[1]).to.deep.include({ x: 2000, scale: 2 });
        expect(o.theme).to.equal('light');
        expect(o.colors).to.deep.include({ navy: '#232d4b', orange: '#e57200' });
        expect(o.container.isConnected).to.equal(true);
        // Every slide stays laid out; the ones not shown are inert and hidden from AT.
        expect(shown(el)).to.have.length(5);
        expect(el.slides[1]!.inert).to.equal(true);
        expect(el.slides[1]!.getAttribute('aria-hidden')).to.equal('true');
        expect(el.slides[0]!.inert).to.equal(false);
        el.slides[0]!.focus();
        await press('ArrowRight');
        await waitUntil(() => stub.calls.includes('goTo 1 1'));
        expect(el.slides[0]!.inert).to.equal(true);
        expect(status(el)).to.equal('Slide 2 of 5: Why now?');
        await press('Escape');
        expect(stub.calls).to.include('overview true');
        await press('Escape');
        expect(stub.calls).to.include('overview false');
        window.dispatchEvent(new Event('resize'));
        expect(stub.calls).to.include('resize');
        el.theme = 'navy';
        await el.updateComplete;
        expect(stub.calls).to.include('theme navy');
        // Reduced motion, live: the stage goes, the slides return to one at a time.
        await emulateMedia({ reducedMotion: 'reduce' });
        await waitUntil(() => stub.calls.includes('destroy'));
        expect(el.hasAttribute('data-stage')).to.equal(false);
        expect(shown(el)).to.deep.equal(['why-now']);
        expect(el.slides[0]!.inert).to.equal(false);
        expect(el.slides[0]!.hasAttribute('aria-hidden')).to.equal(false);
      } finally {
        UvalibSlides.loadStage = load;
      }
    });

    it('effects="stage" falls back quietly when the stage rejects, and never loads under reduced motion', async () => {
      const load = UvalibSlides.loadStage;
      const info = console.info;
      const logged: unknown[] = [];
      console.info = (...a: unknown[]) => logged.push(a[0]);
      try {
        const failing = stubStage({ reject: true });
        UvalibSlides.loadStage = async () => failing.mod;
        const el = await deck(`${attrs} effects="stage"`);
        await waitUntil(() => failing.calls.includes('create'));
        await nextFrame();
        expect(el.hasAttribute('data-stage')).to.equal(false);
        expect(logged.some((m) => String(m).includes('3D stage'))).to.equal(true);
        expect(shown(el)).to.deep.equal(['title']);
        await el.next();
        expect(shown(el)).to.deep.equal(['why-now']);
        el.remove();
        let loads = 0;
        UvalibSlides.loadStage = async () => {
          loads++;
          return stubStage().mod;
        };
        await emulateMedia({ reducedMotion: 'reduce' });
        const calm = await deck(`${attrs} effects="stage"`);
        await new Promise((r) => setTimeout(r, 50));
        expect(loads).to.equal(0);
        expect(calm.hasAttribute('data-stage')).to.equal(false);
        // The reader view never loads it either.
        calm.remove();
        await emulateMedia({ reducedMotion: 'no-preference' });
        await deck(`${attrs} effects="stage" view="read"`);
        await new Promise((r) => setTimeout(r, 50));
        expect(loads).to.equal(0);
      } finally {
        UvalibSlides.loadStage = load;
        console.info = info;
      }
    });

    it('reports overview, shortcuts and full screen, with no titles or URLs', async () => {
      const el = await deck(attrs);
      const events = recordAnalytics();
      (root(el).querySelector('button[aria-label="All slides"]') as HTMLButtonElement).click();
      root(el).querySelector<HTMLDialogElement>('dialog[data-dialog="overview"]')!.close();
      (
        root(el).querySelector('button[aria-label="Keyboard shortcuts"]') as HTMLButtonElement
      ).click();
      root(el).querySelector<HTMLDialogElement>('dialog[data-dialog="shortcuts"]')!.close();
      await el.next(); // navigation is not reported
      expect(events.events.map((e) => e.detail.event)).to.deep.equal([
        ['uvalib-slides', 'overview-open'],
        ['uvalib-slides', 'shortcuts-open'],
      ]);
      events.restore();
    });

    it('no-style keeps the structure: one slide, the status visually hidden', async () => {
      const el = await deck(`${attrs} no-style`);
      expect(shown(el)).to.deep.equal(['title']);
      const st = root(el).querySelector('[role="status"]')!;
      expect(st.getBoundingClientRect().width).to.be.at.most(1);
      const c = root(el).querySelector('.uvalib-slides__controls')!;
      expect(getComputedStyle(c).position).to.equal('absolute');
    });
  });
}

/** slides.css (built) before the element is defined, in an iframe that links only it. */
describe('slides.css before <uvalib-slides> is defined', function () {
  this.timeout(10000);
  const page = (head = '', body = '') => `<!doctype html><html lang="en"><head>
    <meta name="viewport" content="width=device-width, initial-scale=1" />${head}
    <link rel="stylesheet" href="${location.origin}/dist-cdn/base.css" />
    <link rel="stylesheet" href="${location.origin}/dist-cdn/slides.css" /></head>
    <body><main><uvalib-slides>${DECK}</uvalib-slides></main>${body}</body></html>`;
  async function frame(html: string): Promise<HTMLIFrameElement> {
    const iframe = document.createElement('iframe');
    iframe.style.cssText = 'width: 800px; height: 600px; border: 0';
    iframe.srcdoc = html;
    document.body.append(iframe);
    await new Promise((r) => iframe.addEventListener('load', r, { once: true }));
    return iframe;
  }

  it('shows the first slide where it will be, so the upgrade moves nothing', async () => {
    const iframe = await frame(page());
    try {
      const win = iframe.contentWindow!;
      const doc = iframe.contentDocument!;
      const slides = [...doc.querySelectorAll<HTMLElement>('uvalib-slides > section')];
      const visible = () => slides.filter((s) => win.getComputedStyle(s).display !== 'none');
      expect(visible().map((s) => s.id)).to.deep.equal(['title']);
      const before = slides[0]!.getBoundingClientRect();
      expect([before.width, before.height, before.top]).to.deep.equal([800, 450, 75]);
      const h1Before = doc.querySelector('h1')!.getBoundingClientRect();
      let shift = 0;
      new (win as unknown as typeof window).PerformanceObserver((list) => {
        for (const e of list.getEntries()) shift += (e as unknown as { value: number }).value;
      }).observe({ type: 'layout-shift', buffered: true });
      const s = doc.createElement('script');
      s.type = 'module';
      s.src = `${location.origin}/dist-cdn/uvalib-slides.js`;
      doc.head.append(s);
      await waitUntil(() => win.customElements.get('uvalib-slides'), 'defined', { timeout: 5000 });
      await new Promise((r) => setTimeout(r, 200));
      expect(visible().map((x) => x.id)).to.deep.equal(['title']);
      const after = doc.querySelector('h1')!.getBoundingClientRect();
      expect([after.top, after.left, after.width]).to.deep.equal([
        h1Before.top,
        h1Before.left,
        h1Before.width,
      ]);
      expect(shift).to.be.at.most(0.05);
      // The built entry: the stage placeholder rejects in this build, so no stage.
      expect(doc.querySelector('uvalib-slides')!.hasAttribute('data-stage')).to.equal(false);
    } finally {
      iframe.remove();
    }
  });

  it('sizes base.css buttons and badges on a slide in em, so they scale with the stage', async () => {
    const iframe = await frame(page());
    try {
      const win = iframe.contentWindow!;
      const doc = iframe.contentDocument!;
      const slide = doc.querySelector<HTMLElement>('uvalib-slides > section')!;
      slide.insertAdjacentHTML(
        'beforeend',
        '<a class="uvalib-button" href="#x">Go</a> <a class="uvalib-button uvalib-button--large" href="#y">Big</a> <span class="uvalib-badge">New</span>',
      );
      const [button, large] = [...slide.querySelectorAll<HTMLElement>('.uvalib-button')];
      const badge = slide.querySelector<HTMLElement>('.uvalib-badge')!;
      const em = parseFloat(win.getComputedStyle(slide).fontSize);
      // 800px wide in this frame: a slide's em is 800 / 60.
      expect(em).to.be.closeTo(800 / 60, 0.01);
      expect(parseFloat(win.getComputedStyle(button!).fontSize)).to.be.closeTo(em, 0.01);
      expect(parseFloat(win.getComputedStyle(button!).paddingInlineStart)).to.be.closeTo(
        1.25 * em,
        0.01,
      );
      expect(parseFloat(win.getComputedStyle(large!).fontSize)).to.be.closeTo(1.33 * em, 0.05);
      expect(parseFloat(win.getComputedStyle(badge).fontSize)).to.be.closeTo(0.875 * em, 0.01);
      // Outside a deck the page sizes stay in rem.
      doc.body.insertAdjacentHTML(
        'beforeend',
        '<a class="uvalib-button" id="page-btn" href="#z">Page</a>',
      );
      expect(win.getComputedStyle(doc.getElementById('page-btn')!).fontSize).to.equal(
        win.getComputedStyle(doc.documentElement).fontSize,
      );
    } finally {
      iframe.remove();
    }
  });

  it('with the reader-view snippet, lays the slides out as a page before the script', async () => {
    const iframe = await frame(
      page("<script>document.documentElement.dataset.uvalibSlidesView='read'</script>"),
    );
    try {
      const win = iframe.contentWindow!;
      const slides = [
        ...iframe.contentDocument!.querySelectorAll<HTMLElement>('uvalib-slides > section'),
      ];
      expect(slides.filter((s) => win.getComputedStyle(s).display !== 'none')).to.have.length(5);
      const r = slides[0]!.getBoundingClientRect();
      expect(r.height).to.be.lessThan(r.width * 0.5);
    } finally {
      iframe.remove();
    }
  });

  it('prints the built deck one slide a page, landscape', async () => {
    const iframe = await frame(
      page(
        '',
        `<script type="module" src="${location.origin}/dist-cdn/uvalib-slides.js"></script>`,
      ),
    );
    try {
      const win = iframe.contentWindow!;
      await waitUntil(() => win.customElements.get('uvalib-slides'), 'defined', { timeout: 5000 });
      await emulateMedia({ media: 'print' });
      const slides = [
        ...iframe.contentDocument!.querySelectorAll<HTMLElement>('uvalib-slides > section'),
      ];
      expect(slides.every((s) => win.getComputedStyle(s).display !== 'none')).to.equal(true);
      expect(win.getComputedStyle(slides[0]!).breakAfter).to.equal('page');
      // The named page (landscape @page uvalib-slide). WebKit parses `page` but its computed
      // style is always '' (no named pages there), so the check is Chromium and Firefox only.
      if (!isWebKit)
        expect(
          (win.getComputedStyle(slides[0]!) as CSSStyleDeclaration & { page?: string }).page,
        ).to.equal('uvalib-slide');
    } finally {
      await emulateMedia({ media: 'screen' });
      iframe.remove();
    }
  });
});
