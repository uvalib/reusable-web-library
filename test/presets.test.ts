import { expect, waitUntil } from '@open-wc/testing';
import { countMain, mount, whenAllDefined } from './helpers/page-probe.js';
import { reportProgress } from './helpers/progress.js';
import { setClock } from './helpers/hours.js';
import { expectNoPageAxeViolations } from './helpers/axe.js';
import {
  COLOR_SCHEME_SNIPPET,
  examples,
  GROUPS,
  presets,
  SLIDES_VIEW_SNIPPET,
  withCdnBase,
  type Preset,
} from '../site/src/presets.js';

/**
 * axe on a preview page once its finite animations (a dialog's or lightbox's 0.15s fade-in)
 * are done: mid-fade the text is part transparent, and how far along it is when axe measures
 * contrast depends on the engine's speed.
 */
async function auditPage(doc: Document): Promise<void> {
  // Shadow roots' own too: not every engine lists them in the document's.
  const roots: (Document | ShadowRoot)[] = [doc];
  for (let i = 0; i < roots.length; i++)
    for (const el of roots[i]!.querySelectorAll('*')) if (el.shadowRoot) roots.push(el.shadowRoot);
  const finite = [...new Set(roots.flatMap((r) => r.getAnimations()))].filter(
    (a) => a.effect?.getComputedTiming().endTime !== Infinity,
  );
  await Promise.all(finite.map((a) => a.finished.catch(() => undefined)));
  await expectNoPageAxeViolations(doc);
}

const STYLES_LINK = /<link rel="stylesheet" href="\.\/styles\.css"\s*\/?>/;

/** The preview document: index.html with styles.css inlined in place of its link. */
function previewSource(p: Preset): string {
  let html = p.files['index.html']!.content;
  const css = p.files['styles.css']?.content;
  if (css !== undefined) {
    expect(html, `${p.id} links styles.css`).to.match(STYLES_LINK);
    html = html.replace(STYLES_LINK, `<style>${css}</style>`);
  }
  return html;
}

// WebKit has frozen in this file a few times on CI: say which test, if it does again.
reportProgress();

describe('playground presets', function () {
  this.timeout(5000); // each test mounts a full page from dist-cdn
  it('has the presets from the spec, in order', () => {
    expect(presets.map((p) => p.id)).to.deep.equal([
      'full-page',
      'pre-footer',
      'theming',
      'light-dom-host-css',
      'dark-mode',
      'buttons-forms',
      'back-to-top',
      'sidebar-layout',
      'vendor-header',
      'site-navigation',
      'site-name',
      'main-navigation',
      'alerts',
      'breadcrumbs',
      'breadcrumbs-standalone',
      'breadcrumbs-search',
      'collection-cards',
      'photo-card',
      'selectable-cards',
      'section-pager',
      'numbered-pager',
      'chip-groups',
      'css-only-tags',
      'tabs',
      'person-cards',
      'story-card',
      'load-more',
      'load-more-unknown-total',
      'contents-sidebar',
      'contents-headings',
      'contents-window',
      'finding-aid-tree',
      'record-metadata',
      'citation',
      'copy',
      'tables',
      'show-more',
      'show-more-server',
      'edition',
      'audiobook',
      'photo-grid',
      'photo-grid-badges',
      'page-images',
      'image-regions',
      'image-versions',
      'places-map',
      'floorplan',
      'floorplan-music',
      'floorplan-brown',
      'floorplan-libcal-shannon',
      'floorplan-libcal-clemons',
      'floorplan-app-answer',
      'search-facets',
      'search-results',
      'pagefind-search',
      'results-toolbar',
      'results-list',
      'selectable-results',
      'date-histogram',
      'date-histogram-decades',
      'combobox',
      'filter-drawer',
      'dialog',
      'confirm',
      'confirm-modal',
      'confirm-list',
      'list-filter',
      'todays-hours',
      'weekly-hours',
      'time-slots',
      'popular-times',
      'loan-status',
      'events',
      'event-qr',
      'slides',
      'slides-stage',
      'slides-layouts',
      'analytics',
    ]);
  });

  it('lists every example once, grouped by component in menu order', () => {
    expect(GROUPS).to.deep.equal([
      'Page',
      'Header',
      'Alerts',
      'Breadcrumbs',
      'Cards',
      'Chips',
      'Contents',
      'Metadata',
      'Tables',
      'Texts',
      'Images',
      'Maps',
      'Search',
      'Hours',
      'Account',
      'Events',
      'Slides',
      'Analytics',
    ]);
    expect(
      Object.fromEntries(
        GROUPS.map((g) => [g, examples.filter((p) => p.group === g).map((p) => p.id)]),
      ),
    ).to.deep.equal({
      Page: [
        'full-page',
        'pre-footer',
        'theming',
        'light-dom-host-css',
        'dark-mode',
        'buttons-forms',
        'back-to-top',
        'sidebar-layout',
      ],
      Header: [
        'vendor-header',
        'site-navigation',
        'site-name',
        'main-navigation',
        'header-full-shadow',
        'header-full-light',
        'header-vendor-shadow',
        'header-vendor-light',
      ],
      Alerts: ['alerts'],
      Breadcrumbs: ['breadcrumbs', 'breadcrumbs-standalone', 'breadcrumbs-search'],
      Cards: [
        'collection-cards',
        'photo-card',
        'selectable-cards',
        'section-pager',
        'numbered-pager',
        'tabs',
        'person-cards',
        'story-card',
        'load-more',
        'load-more-unknown-total',
      ],
      Chips: ['chip-groups', 'css-only-tags'],
      Contents: ['contents-sidebar', 'contents-headings', 'contents-window', 'finding-aid-tree'],
      Metadata: ['record-metadata', 'citation', 'copy'],
      Tables: ['tables', 'show-more', 'show-more-server'],
      Texts: ['edition', 'audiobook'],
      Images: ['photo-grid', 'photo-grid-badges', 'page-images', 'image-regions', 'image-versions'],
      Maps: [
        'places-map',
        'floorplan',
        'floorplan-music',
        'floorplan-brown',
        'floorplan-libcal-shannon',
        'floorplan-libcal-clemons',
        'floorplan-app-answer',
      ],
      Search: [
        'search-facets',
        'search-results',
        'pagefind-search',
        'results-toolbar',
        'results-list',
        'selectable-results',
        'date-histogram',
        'date-histogram-decades',
        'combobox',
        'filter-drawer',
        'dialog',
        'confirm',
        'confirm-modal',
        'confirm-list',
        'list-filter',
        'uvalib-filter-shadow',
        'uvalib-filter-light',
        'uvalib-date-range-shadow',
        'uvalib-date-range-light',
        'uvalib-date-histogram-shadow',
        'uvalib-date-histogram-light',
      ],
      Hours: ['todays-hours', 'weekly-hours', 'time-slots', 'popular-times'],
      Account: ['loan-status'],
      Events: ['events', 'event-qr'],
      Slides: ['slides', 'slides-stage', 'slides-layouts'],
      Analytics: ['analytics'],
    });
    // The menu order: each group's examples together, groups in GROUPS order.
    expect(examples.map((p) => GROUPS.indexOf(p.group))).to.deep.equal(
      examples.map((p) => GROUPS.indexOf(p.group)).sort((a, b) => a - b),
    );
    for (const p of presets) expect(examples, p.id).to.include(p);
  });

  it('example ids are URL fragments that cannot be read as a #files= share link', () => {
    const ids = examples.map((p) => p.id);
    expect(new Set(ids).size).to.equal(ids.length);
    for (const id of ids) {
      expect(id).to.match(/^[a-z][a-z0-9-]*$/);
      expect(`#${id}`.startsWith('#files=')).to.equal(false);
    }
  });

  it('examples cover each header variant in shadow and no-shadow-dom modes', () => {
    const pages = examples.map((p) => p.files['index.html']!.content);
    for (const variant of ['full', 'vendor']) {
      for (const light of [false, true]) {
        expect(
          pages.some(
            (html) =>
              html.includes(`header-variant="${variant}"`) &&
              html.includes('no-shadow-dom') === light,
          ),
          `${variant} ${light ? 'no-shadow-dom' : 'shadow'}`,
        ).to.equal(true);
      }
    }
  });

  it('main-navigation shows the default main nav and a slot="main-nav" override', async () => {
    const p = presets.find((x) => x.id === 'main-navigation')!;
    const html = p.files['index.html']!.content;
    expect(html).to.include('slot="main-nav"');
    expect(html).to.not.include('no-main-nav=');
    const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
    try {
      const win = iframe.contentWindow!;
      const doc = iframe.contentDocument!;
      await whenAllDefined(win, ['site-page', 'site-header', 'site-main-nav']);
      await new Promise((r) => setTimeout(r, 300));
      const header = doc.querySelector('site-page')!.shadowRoot!.querySelector('site-header')!;
      const bar = header.shadowRoot!.querySelector('header > site-main-nav')!;
      const labels = (n: Element) =>
        [...n.shadowRoot!.querySelectorAll('nav.main-nav > ul > li > :is(button, a)')].map((b) =>
          b.textContent!.trim(),
        );
      expect(labels(bar)).to.deep.equal([
        'About',
        'Using the Library',
        'Research & teaching support',
        'Get help',
      ]);
      const custom = doc.querySelector('main site-main-nav, site-page > site-main-nav')!;
      expect(labels(custom).length).to.be.greaterThan(0);
      expect(labels(custom)).to.not.include('About');
      expect(errors).to.deep.equal([]);
    } finally {
      iframe.remove();
    }
  });

  describe('dark-mode', () => {
    const p = () => presets.find((x) => x.id === 'dark-mode')!;
    afterEach(() => localStorage.removeItem('uvalib-color-scheme'));

    it('opts in, and runs the anti-flash snippet in <head> next to tokens.css and base.css', () => {
      const html = p().files['index.html']!.content;
      expect(html).to.include('<site-page color-scheme-switch>');
      const head = html.slice(0, html.indexOf('</head>'));
      expect(head).to.include(`<script>${COLOR_SCHEME_SNIPPET}</script>`);
      expect(head).to.include('<link rel="stylesheet" href="{{CDN}}tokens.css" />');
      expect(head).to.include('<link rel="stylesheet" href="{{CDN}}base.css" />');
      // Classic and inline, before the module scripts: it runs before the first paint.
      expect(head.indexOf(COLOR_SCHEME_SNIPPET)).to.be.below(head.indexOf('type="module"'));
      expect(COLOR_SCHEME_SNIPPET.length).to.be.below(220);
    });

    it('the README documents the same snippet', async () => {
      const readme = await (await fetch('/README.md')).text();
      expect(readme).to.include(`<script>${COLOR_SCHEME_SNIPPET}</script>`);
    });

    for (const [stored, expected] of [
      [null, 'system'],
      ['dark', 'dark'],
      ['light', 'light'],
      ['bogus', 'system'],
    ] as const) {
      it(`the snippet sets data-uva-color-scheme="${expected}" for a stored ${stored}`, () => {
        if (stored) localStorage.setItem('uvalib-color-scheme', stored);
        const doc = document.implementation.createHTMLDocument('');
        new Function('document', COLOR_SCHEME_SNIPPET)(doc);
        expect(doc.documentElement.dataset.uvaColorScheme).to.equal(expected);
      });
    }

    it('the snippet does nothing without light-dark() support', () => {
      const supports = CSS.supports;
      CSS.supports = () => false;
      try {
        const doc = document.implementation.createHTMLDocument('');
        new Function('document', COLOR_SCHEME_SNIPPET)(doc);
        expect(doc.documentElement.hasAttribute('data-uva-color-scheme')).to.equal(false);
      } finally {
        CSS.supports = supports;
      }
    });

    it('renders the Theme control and the dark palette for a stored Dark', async () => {
      localStorage.setItem('uvalib-color-scheme', 'dark');
      const { iframe, errors } = await mount(previewSource(withCdnBase(p(), '/dist-site/cdn/')));
      try {
        const doc = iframe.contentDocument!;
        await whenAllDefined(iframe.contentWindow!, ['site-page', 'site-header']);
        await new Promise((r) => setTimeout(r, 300));
        expect(doc.documentElement.dataset.uvaColorScheme).to.equal('dark');
        const header = doc.querySelector('site-page')!.shadowRoot!.querySelector('site-header')!;
        expect(header.shadowRoot!.querySelectorAll('fieldset.color-scheme')).to.have.length(2);
        expect(getComputedStyle(doc.body).backgroundColor).to.equal('rgb(16, 23, 43)');
        expect(errors).to.deep.equal([]);
      } finally {
        iframe.remove();
      }
    });
  });

  it('breadcrumbs sits between the header and main; the JS example re-renders from items', async function () {
    // Two full pages from dist-cdn, each audited by axe: about 4.5s in WebKit on its own, and
    // more with all three engines running at once.
    this.timeout(15000);
    for (const id of ['breadcrumbs', 'breadcrumbs-standalone']) {
      const p = presets.find((x) => x.id === id)!;
      const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
      try {
        const doc = iframe.contentDocument!;
        await whenAllDefined(iframe.contentWindow!, ['site-page', 'uvalib-breadcrumbs']);
        await new Promise((r) => setTimeout(r, 100));
        const el = doc.querySelector('uvalib-breadcrumbs')!;
        const page = doc.querySelector('site-page')!;
        const main = page.shadowRoot!.querySelector('main')!;
        const labels = () =>
          [...el.shadowRoot!.querySelectorAll('li > a, li > span:not(.separator)')].map((n) => [
            n.textContent,
            n.getAttribute('aria-current'),
          ]);
        if (id === 'breadcrumbs') {
          expect(el.assignedSlot!.nextElementSibling).to.equal(main);
          expect(labels().at(-1)).to.deep.equal(['Writing & publication', 'page']);
        } else {
          expect(el.assignedSlot!.closest('main')).to.equal(main);
          expect(labels()).to.deep.equal([
            ['Home', null],
            ['Search', 'page'],
          ]);
          doc.querySelector<HTMLButtonElement>('#open')!.click();
          await (el as HTMLElement & { updateComplete: Promise<unknown> }).updateComplete;
          expect(labels()).to.deep.equal([
            ['Home', null],
            ['Search', null],
            ['First result', 'page'],
          ]);
        }
        expect(countMain(doc)).to.equal(1);
        await auditPage(doc);
        expect(errors).to.deep.equal([]);
      } finally {
        iframe.remove();
      }
    }
  });

  it('date-histogram-decades: a decade sets the date range, Clear clears the chart, and the page passes axe', async () => {
    const p = presets.find((x) => x.id === 'date-histogram-decades')!;
    const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
    try {
      const doc = iframe.contentDocument!;
      await whenAllDefined(iframe.contentWindow!, [
        'site-page',
        'uvalib-date-range',
        'uvalib-date-histogram',
      ]);
      await new Promise((r) => setTimeout(r, 100));
      type Lit = HTMLElement & { updateComplete: Promise<unknown> };
      const hist = doc.querySelector('#decades') as Lit & { selected: string };
      const range = doc.querySelector('#meeting-dates') as Lit & { value: string[] };
      const buttons = () => [...hist.shadowRoot!.querySelectorAll<HTMLButtonElement>('button.bar')];
      expect(buttons()).to.have.length(22);
      expect(buttons()[0]!.getAttribute('aria-label')).to.match(/^1810s: \d+ meetings$/);
      expect(buttons()[5]!.classList.contains('is-empty')).to.equal(true);
      buttons()[1]!.click();
      await hist.updateComplete;
      await range.updateComplete;
      expect(range.value).to.deep.equal(['1820-01-01', '1829-12-31']);
      doc.querySelector<HTMLButtonElement>('#clear-dates')!.click();
      await range.updateComplete;
      await hist.updateComplete;
      expect(hist.selected).to.equal('');
      expect(buttons().some((b) => b.getAttribute('aria-pressed') === 'true')).to.equal(false);
      await auditPage(doc);
      expect(errors).to.deep.equal([]);
    } finally {
      iframe.remove();
    }
  });

  it('search-facets: the Subject group searches, sorts and clears; Format applies; axe passes', async () => {
    const p = presets.find((x) => x.id === 'search-facets')!;
    const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
    try {
      const doc = iframe.contentDocument!;
      await whenAllDefined(iframe.contentWindow!, ['site-page', 'uvalib-filter']);
      await new Promise((r) => setTimeout(r, 100));
      type Lit = HTMLElement & { updateComplete: Promise<unknown>; shadowRoot: ShadowRoot };
      const subjects = doc.querySelector('#subjects') as Lit;
      const formats = doc.querySelector('#formats') as Lit;
      await subjects.updateComplete;
      const s = subjects.shadowRoot;
      const boxes = (r: ShadowRoot) => [
        ...r.querySelectorAll<HTMLInputElement>('input[type=checkbox]'),
      ];
      expect(
        s.querySelector('legend h2 button[part=toggle]')!.getAttribute('aria-expanded'),
      ).to.equal('true');
      expect(s.querySelector('.match')!.textContent!.trim()).to.equal('Matches any selected value');
      expect(boxes(s)).to.have.length(5);
      const input = s.querySelector<HTMLInputElement>('[part=search]')!;
      input.value = 'ecolo';
      input.dispatchEvent(new Event('input'));
      await subjects.updateComplete;
      expect(boxes(s).map((b) => b.value)).to.have.length(5); // Écologie and its four subdivisions
      expect(s.querySelector('.search-status')!.textContent!.trim()).to.equal('5 of 150 subjects');
      expect(s.querySelector('label mark')!.textContent).to.equal('Écolo');
      boxes(s)[0]!.click();
      await subjects.updateComplete;
      input.value = '';
      input.dispatchEvent(new Event('input'));
      s.querySelectorAll<HTMLInputElement>('.sort input')[1]!.click();
      await subjects.updateComplete;
      expect(boxes(s)[0]!.value).to.equal('Agriculture');
      s.querySelector<HTMLButtonElement>('[part=clear]')!.click();
      await subjects.updateComplete;
      expect(boxes(s).some((b) => b.checked)).to.equal(false);
      await formats.updateComplete;
      const f = formats.shadowRoot;
      boxes(f)[0]!.click();
      boxes(f)[2]!.click();
      await formats.updateComplete;
      expect(doc.querySelector('#log')!.textContent).to.not.include('applied');
      const apply = f.querySelector<HTMLButtonElement>('[part=apply]')!;
      expect(apply.textContent!.replace(/\s+/g, ' ').trim()).to.equal('Apply 2 changes to Format');
      apply.click();
      await formats.updateComplete;
      expect(doc.querySelector('#log')!.textContent).to.include('filter-change (applied)');
      expect(doc.querySelector('#log')!.textContent).to.include('"Map"');
      await auditPage(doc);
      expect(errors).to.deep.equal([]);
    } finally {
      iframe.remove();
    }
  });

  it('combobox: choosing a person and a subject fills the form, and the page passes axe', async () => {
    const p = presets.find((x) => x.id === 'combobox')!;
    const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
    try {
      const doc = iframe.contentDocument!;
      await whenAllDefined(iframe.contentWindow!, ['site-page', 'uvalib-combobox']);
      await new Promise((r) => setTimeout(r, 100));
      type Box = HTMLElement & { updateComplete: Promise<unknown>; shadowRoot: ShadowRoot };
      const pick = async (id: string, text: string) => {
        const el = doc.querySelector(id) as Box;
        await el.updateComplete;
        const input = el.shadowRoot.querySelector<HTMLInputElement>('[role="combobox"]')!;
        input.focus();
        input.value = text;
        input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
        await el.updateComplete;
        const options = [...el.shadowRoot.querySelectorAll<HTMLElement>('[role="option"]')];
        expect(options.length, `${id} suggestions`).to.be.greaterThan(0);
        options[0]!.click();
        await el.updateComplete;
        return el;
      };
      await pick('#person', 'nunez');
      await pick('#subject', 'snow');
      doc.querySelector<HTMLButtonElement>('#find button[type="submit"]')!.click();
      expect(doc.querySelector('#sent')!.textContent).to.equal(
        'The form would send person=person-261 and subject=snow.',
      );
      expect(countMain(doc)).to.equal(1);
      await auditPage(doc);
      expect(errors).to.deep.equal([]);
    } finally {
      iframe.remove();
    }
  });

  for (const width of [1000, 400]) {
    it(`time-slots: a grid at 1000px, a list at 400px; choosing a time reports it, axe passes (${width}px)`, async () => {
      const p = presets.find((x) => x.id === 'time-slots')!;
      const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
      iframe.style.width = `${width}px`;
      iframe.style.height = '900px';
      try {
        const doc = iframe.contentDocument!;
        await whenAllDefined(iframe.contentWindow!, ['site-page', 'uvalib-time-slots']);
        type Slots = HTMLElement & { updateComplete: Promise<unknown>; shadowRoot: ShadowRoot };
        const el = doc.querySelector('#rooms') as Slots;
        await el.updateComplete;
        await new Promise((r) => setTimeout(r, 100));
        const cells = [...el.shadowRoot.querySelectorAll<HTMLElement>('[role="gridcell"]')];
        expect(cells.length).to.equal(3 * 24);
        const shown = cells.filter((c) => c.getClientRects().length > 0);
        if (width === 400) expect(shown.length).to.be.lessThan(cells.length);
        else expect(shown.length).to.equal(cells.length);
        const free = shown.find(
          (c, i) =>
            c.getAttribute('aria-selected') === 'false' &&
            shown[i + 1]?.getAttribute('aria-selected') === 'false' &&
            c.dataset.row === shown[i + 1]!.dataset.row &&
            Number(shown[i + 1]!.dataset.col) === Number(c.dataset.col) + 1,
        )!;
        free.click();
        await el.updateComplete;
        expect(doc.querySelector('#chosen')!.textContent).to.match(
          /^change: room-31\d from \d{4}-\d\d-\d\dT\d\d:\d\d:00-0[45]:00 to .* \(60 minutes\)$/,
        );
        const dialog = doc.querySelector<HTMLDialogElement>('#review')!;
        expect(dialog.open).to.equal(false);
        const review = [...el.shadowRoot.querySelectorAll('button')].find(
          (b) => b.textContent?.trim() === 'Review selection',
        )!;
        review.focus();
        review.click();
        await el.updateComplete;
        expect(dialog.open).to.equal(true);
        expect(dialog.textContent).to.include('Eastern Time');
        dialog.querySelector('button')!.click();
        expect(dialog.open).to.equal(false);
        expect(el.shadowRoot.activeElement).to.equal(review);
        expect(doc.documentElement.scrollWidth).to.be.at.most(width);
        await auditPage(doc);
        expect(errors).to.deep.equal([]);
      } finally {
        iframe.remove();
      }
    });
  }

  for (const width of [1000, 320]) {
    it(`loan-status: both lists in words, sorted attention first, axe passes (${width}px)`, async () => {
      const p = presets.find((x) => x.id === 'loan-status')!;
      const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
      iframe.style.width = `${width}px`;
      iframe.style.height = '900px';
      try {
        const doc = iframe.contentDocument!;
        await whenAllDefined(iframe.contentWindow!, ['site-page', 'uvalib-loan-status']);
        type Status = HTMLElement & {
          updateComplete: Promise<unknown>;
          text: string;
          rank: number;
        };
        const lists = [...doc.querySelectorAll('.loans')].map((l) => [
          ...l.querySelectorAll<Status>('uvalib-loan-status'),
        ]);
        await Promise.all(lists.flat().map((e) => e.updateComplete));
        expect(lists.map((l) => l.map((e) => e.text))).to.deep.equal([
          [
            'Overdue since December 1',
            'Recalled: overdue since December 15',
            'Recalled: return by Tuesday, December 22',
            'Marked lost',
            'Reported as returned',
            'Due today at 3pm',
            'Due tomorrow, Saturday, December 19',
            'Due in 3 days, Monday, December 21',
            'Due January 15, 2027',
            'Due December 22, 2027',
            'No due date',
          ],
          [
            'Ready for pickup, last day today',
            'Ready for pickup until December 28',
            'Pickup ended December 16',
            'In transit to the pickup location',
            'Waiting, next in line',
            'Waiting, number 4 in line',
          ],
        ]);
        for (const l of lists) {
          const ranks = l.map((e) => e.rank);
          expect(ranks).to.deep.equal([...ranks].sort((a, b) => a - b));
        }
        expect(doc.documentElement.scrollWidth).to.be.at.most(width);
        await auditPage(doc);
        expect(countMain(doc)).to.equal(1);
        expect(errors).to.deep.equal([]);
      } finally {
        iframe.remove();
      }
    });
  }

  for (const width of [1000, 320]) {
    it(`popular-times: today's chart, the live line, a day change and the table, axe passes (${width}px)`, async () => {
      const p = presets.find((x) => x.id === 'popular-times')!;
      const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
      iframe.style.width = `${width}px`;
      iframe.style.height = '900px';
      try {
        const doc = iframe.contentDocument!;
        await whenAllDefined(iframe.contentWindow!, ['site-page', 'uvalib-popular-times']);
        type Busy = HTMLElement & { updateComplete: Promise<unknown>; shadowRoot: ShadowRoot };
        const el = doc.querySelector('#busy') as Busy;
        await el.updateComplete;
        const sr = el.shadowRoot;
        const days = [...sr.querySelectorAll<HTMLButtonElement>('.pt-day')];
        expect(days.length).to.equal(7);
        expect(days.filter((d) => d.getAttribute('aria-pressed') === 'true').length).to.equal(1);
        // What a screen reader gets: the age in full (the short one on screen is aria-hidden).
        const said = (n: Element) => {
          const copy = n.cloneNode(true) as Element;
          copy.querySelectorAll('[aria-hidden="true"]').forEach((h) => h.remove());
          return copy.textContent!.replace(/\s+/g, ' ').trim();
        };
        expect(said(sr.querySelector('.pt-live')!)).to.equal(
          'Live: busier than usual, updated 5 minutes ago',
        );
        // The key (#112): on by default, in one row; "Today so far" whenever today's marks are
        // drawn (they depend on the time of day: none before opening). On closed Saturday (today
        // in New York) there is no chart, so no key.
        const keyOf = (root: ShadowRoot) =>
          [...root.querySelectorAll('.pt-key-item')].map((i) => i.textContent!.trim());
        const key = keyOf(sr);
        const charted = !!sr.querySelector('.pt-chart');
        expect(key.length > 0).to.equal(charted);
        if (charted) expect(key[0]).to.equal('Usually');
        const marks = sr.querySelectorAll('.pt-plot .pt-today-bar').length;
        expect(key.includes('Today so far')).to.equal(marks > 0);
        expect(key.includes('Now')).to.equal(!!sr.querySelector('.pt-plot .pt-live-bar'));
        // The narrow one (#111): the stepper, one 44px row, and the short age on screen.
        const narrow = doc.querySelector('#busy-narrow') as Busy;
        await narrow.updateComplete;
        const nsr = narrow.shadowRoot;
        expect(nsr.querySelector('.pt-stepper')!.getClientRects().length).to.equal(1);
        expect(nsr.querySelector('.pt-days')!.getClientRects().length).to.equal(0);
        expect(nsr.querySelector('.pt-stepper')!.getBoundingClientRect().height).to.be.closeTo(
          44,
          1,
        );
        expect(nsr.querySelector('.pt-age-short')!.textContent).to.equal('5 min ago');
        expect(said(nsr.querySelector('.pt-live')!)).to.equal(
          'Live: busier than usual, updated 5 minutes ago',
        );
        const narrowKey = [...nsr.querySelectorAll('.pt-key-item')];
        expect(keyOf(nsr)).to.deep.equal(key);
        expect(
          new Set(narrowKey.map((i) => Math.round(i.getBoundingClientRect().top))).size,
        ).to.equal(charted ? 1 : 0);
        await auditPage(doc);
        // A change event requires a different day, even when today is Saturday.
        if (days[5]!.getAttribute('aria-pressed') === 'true') {
          days[1]!.click();
          await el.updateComplete;
        }
        // Saturday: closed, in words.
        days[5]!.click();
        await el.updateComplete;
        expect(doc.querySelector('#chosen')!.textContent).to.equal(
          'uvalib-popular-times-day-change: sat',
        );
        expect(sr.querySelector('.pt-empty')!.textContent!.trim()).to.equal('Closed on Saturday.');
        days[1]!.click();
        await el.updateComplete;
        expect(sr.querySelector('[role="img"]')!.getAttribute('aria-label')).to.match(
          /^Usually busiest around \d+(am|pm) on Tuesday\./,
        );
        const tuesdayMarks = sr.querySelectorAll('.pt-plot .pt-today-bar').length;
        sr.querySelector<HTMLButtonElement>('.pt-toggle')!.click();
        await el.updateComplete;
        expect(sr.querySelectorAll('.pt-table tbody tr').length).to.equal(19);
        // A Today column when today's marks were on the chart (#112).
        expect(sr.querySelectorAll('.pt-table thead th').length).to.equal(tuesdayMarks ? 3 : 2);
        await auditPage(doc);
        expect(doc.documentElement.scrollWidth).to.be.at.most(width);
        expect(countMain(doc)).to.equal(1);
        expect(errors).to.deep.equal([]);
      } finally {
        iframe.remove();
      }
    });
  }

  for (const width of [1000, 400]) {
    it(`filter-drawer: a sidebar at 1000px, a modal panel at 400px; filters and the count work, axe passes (${width}px)`, async () => {
      const p = presets.find((x) => x.id === 'filter-drawer')!;
      const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
      iframe.style.width = `${width}px`;
      iframe.style.height = '900px';
      try {
        const doc = iframe.contentDocument!;
        const win = iframe.contentWindow!;
        await whenAllDefined(win, ['site-page', 'uvalib-filter-drawer', 'uvalib-filter']);
        await new Promise((r) => setTimeout(r, 200));
        type Lit = HTMLElement & { updateComplete: Promise<unknown>; shadowRoot: ShadowRoot };
        const drawer = doc.querySelector('uvalib-filter-drawer') as Lit;
        const filter = doc.querySelector('uvalib-filter') as Lit;
        await drawer.updateComplete;
        const toggle = drawer.shadowRoot.querySelector<HTMLButtonElement>('button.fd-toggle')!;
        const dialog = drawer.shadowRoot.querySelector<HTMLDialogElement>('dialog')!;
        expect(toggle.hidden).to.equal(width > 768);
        if (width < 768) {
          toggle.click();
          await drawer.updateComplete;
          expect(dialog.open).to.equal(true);
          expect(drawer.shadowRoot.activeElement?.classList.contains('fd-close')).to.equal(true);
        }
        await filter.updateComplete;
        filter.shadowRoot.querySelector<HTMLInputElement>('input[type=checkbox]')!.click();
        await drawer.updateComplete;
        const count = doc.querySelector('uvalib-results-count') as Lit;
        await count.updateComplete;
        expect(count.shadowRoot.querySelector('.text')!.textContent).to.equal(
          'Showing all 61 meetings',
        );
        if (width < 768) expect(toggle.textContent).to.include('1');
        expect(countMain(doc)).to.equal(1);
        await auditPage(doc);
        if (width < 768) {
          drawer.shadowRoot.querySelector<HTMLButtonElement>('button.fd-close')!.click();
          expect(dialog.open).to.equal(false);
        }
        expect(errors).to.deep.equal([]);
      } finally {
        iframe.remove();
      }
    }).timeout(10000);
  }

  it('dialog: search tips and the email form open, validate, close and return focus; axe passes', async () => {
    const p = presets.find((x) => x.id === 'dialog')!;
    const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
    iframe.style.width = '400px';
    iframe.style.height = '800px';
    try {
      const doc = iframe.contentDocument!;
      const win = iframe.contentWindow!;
      await whenAllDefined(win, ['site-page', 'uvalib-dialog']);
      type Dialog = HTMLElement & {
        updateComplete: Promise<unknown>;
        shadowRoot: ShadowRoot;
        open: boolean;
      };
      const tips = doc.querySelector('#search-tips') as Dialog;
      const cite = doc.querySelector('#email-cite') as Dialog;
      await tips.updateComplete;
      await cite.updateComplete;
      const tipsBtn = doc.querySelector<HTMLButtonElement>('[data-uvalib-dialog="search-tips"]')!;
      const citeBtn = doc.querySelector<HTMLButtonElement>('[data-uvalib-dialog="email-cite"]')!;
      tipsBtn.focus();
      tipsBtn.click();
      await tips.updateComplete;
      expect(tips.open).to.equal(true);
      expect(tips.shadowRoot.activeElement?.classList.contains('dlg-heading')).to.equal(true);
      await auditPage(doc);
      tips.shadowRoot.querySelector<HTMLButtonElement>('.dlg-close')!.click();
      expect(doc.activeElement === tipsBtn).to.equal(true);
      citeBtn.focus();
      citeBtn.click();
      await cite.updateComplete;
      const email = doc.querySelector<HTMLInputElement>('#cite-email')!;
      expect(doc.activeElement === email).to.equal(true);
      const send = doc.querySelector<HTMLButtonElement>('#cite-form button[value="send"]')!;
      send.click();
      expect(cite.open, 'an empty email keeps it open').to.equal(true);
      expect(doc.querySelector('#cite-errors')!.textContent).to.include('Error:');
      expect(email.getAttribute('aria-invalid')).to.equal('true');
      await auditPage(doc);
      email.value = 'ada@virginia.edu';
      send.click();
      await waitUntil(() => !cite.open, 'Send did not close');
      expect(doc.activeElement === citeBtn).to.equal(true);
      expect(doc.querySelector('#sent')!.textContent).to.include('would be sent');
      expect(countMain(doc)).to.equal(1);
      expect(errors).to.deep.equal([]);
    } finally {
      iframe.remove();
    }
  }).timeout(10000);

  it('confirm-list: remove, renew, mixed results, then Try again (retry="failed") renews only the failed one; axe passes', async () => {
    const p = presets.find((x) => x.id === 'confirm-list')!;
    const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
    iframe.style.width = '320px';
    iframe.style.height = '1200px';
    try {
      const doc = iframe.contentDocument!;
      await whenAllDefined(iframe.contentWindow!, ['site-page', 'uvalib-confirm']);
      type Confirm = HTMLElement & { updateComplete: Promise<unknown>; state: string };
      const el = doc.querySelector('#renew') as Confirm;
      await el.updateComplete;
      const sr = el.shadowRoot!;
      const words = (sel: string) =>
        [...sr.querySelectorAll(sel)].map((n) => n.textContent!.replace(/\s+/g, ' ').trim());
      expect(words('.heading')).to.deep.equal(['Renew 4 books']);
      await auditPage(doc);
      sr.querySelectorAll<HTMLButtonElement>('.remove')[3]!.click();
      await el.updateComplete;
      expect(words('.btn.primary')).to.deep.equal(['Renew 3 books']);
      const ids: string[][] = [];
      el.addEventListener('uvalib-confirm', (e) => ids.push((e as CustomEvent).detail.ids));
      sr.querySelector<HTMLButtonElement>('.btn.primary')!.click();
      await waitUntil(() => el.state === 'failed', 'no results', { timeout: 4000 });
      await el.updateComplete;
      expect(words('.result')).to.deep.equal([
        'Renewed. Now due 15 January.',
        'Not renewed. Recalled by another reader: return it by 5 January.',
        'No answer yet. Check before trying again.',
      ]);
      expect(words('.outcome-failed p')).to.deep.equal([
        '1 renewed, 1 could not be renewed, 1 not known.',
      ]);
      expect(words('.btn.primary')).to.deep.equal(['Try again']);
      await auditPage(doc);
      await new Promise((r) => setTimeout(r, 550)); // past the guard on Try again
      sr.querySelector<HTMLButtonElement>('.btn.primary')!.click();
      await waitUntil(() => el.state === 'unknown', 'no retry results', { timeout: 4000 });
      await el.updateComplete;
      expect(ids).to.deep.equal([['l1', 'l2', 'l3'], ['l2']]);
      expect(words('.btn.primary')).to.deep.equal(['Close']);
      expect(words('.outcome-unknown p')).to.deep.equal([
        '2 renewed, 1 not known. Check what went through before trying again.',
      ]);
      await auditPage(doc);
      expect(errors).to.deep.equal([]);
    } finally {
      iframe.remove();
    }
  }).timeout(15000);

  it('back-to-top: shown after scrolling, back to the h1, and axe passes', async () => {
    const p = presets.find((x) => x.id === 'back-to-top')!;
    const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
    iframe.style.width = '400px';
    iframe.style.height = '600px';
    try {
      const doc = iframe.contentDocument!;
      const win = iframe.contentWindow!;
      await whenAllDefined(win, ['site-page', 'uvalib-back-to-top']);
      type Lit = HTMLElement & { updateComplete: Promise<unknown>; shadowRoot: ShadowRoot };
      const el = doc.querySelector('uvalib-back-to-top') as Lit;
      await el.updateComplete;
      const button = el.shadowRoot.querySelector<HTMLButtonElement>('button')!;
      const shown = () => win.getComputedStyle(button).visibility === 'visible';
      await new Promise((r) => setTimeout(r, 300));
      expect(shown()).to.equal(false);
      win.scrollTo(0, 1500);
      const end = Date.now() + 2000;
      while (!shown() && Date.now() < end) await new Promise((r) => setTimeout(r, 20));
      expect(shown()).to.equal(true);
      await new Promise((r) => setTimeout(r, 300)); // the 0.2s fade in
      await auditPage(doc);
      button.click();
      expect(doc.activeElement === doc.querySelector('h1')).to.equal(true);
      expect(errors).to.deep.equal([]);
    } finally {
      iframe.remove();
    }
  });

  for (const width of [1200, 375]) {
    it(`sidebar-layout: contents ${width > 1000 ? 'beside' : 'above'} the text, nothing scrolls sideways, and axe passes at ${width}px`, async () => {
      const p = presets.find((x) => x.id === 'sidebar-layout')!;
      const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
      iframe.style.width = `${width}px`;
      iframe.style.height = '700px';
      try {
        const doc = iframe.contentDocument!;
        const win = iframe.contentWindow!;
        await whenAllDefined(win, ['site-page', 'uvalib-contents', 'uvalib-pager']);
        await new Promise((r) => setTimeout(r, 150));
        const side = doc.querySelector('.uvalib-sidebar-layout__sidebar')!;
        const main = doc.querySelector('.uvalib-sidebar-layout__main')!;
        const s = side.getBoundingClientRect();
        const m = main.getBoundingClientRect();
        if (width > 1000) {
          expect(m.top).to.equal(s.top);
          expect(m.left).to.be.greaterThan(s.right);
          expect(win.getComputedStyle(side).position).to.equal('sticky');
        } else {
          expect(m.top).to.be.greaterThan(s.bottom);
          expect(win.getComputedStyle(side).position).to.equal('static');
          // A closed Contents button on a phone, so the text comes first.
          expect(side.hasAttribute('data-narrow')).to.equal(true);
        }
        expect(doc.documentElement.scrollWidth).to.be.at.most(win.innerWidth);
        await auditPage(doc);
        expect(countMain(doc)).to.equal(1);
        expect(errors).to.deep.equal([]);
      } finally {
        iframe.remove();
      }
    }).timeout(15000);
  }

  for (const width of [1000, 400]) {
    it(`places-map: Leaflet from the (stubbed) CDN draws the markers, linked to the list, and the page passes axe at ${width}px`, async () => {
      const p = presets.find((x) => x.id === 'places-map')!;
      const html = p.files['index.html']!.content;
      // A pinned Leaflet with an integrity hash, before the components' module scripts.
      expect(html).to.include('https://unpkg.com/leaflet@1.9.4/dist/leaflet.js');
      expect(html.match(/integrity="sha256-/g)).to.have.length(1);
      expect(html.indexOf('leaflet.js')).to.be.lessThan(html.indexOf('uvalib-map.js'));
      const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
      iframe.style.width = `${width}px`;
      iframe.style.height = '1100px';
      try {
        const doc = iframe.contentDocument!;
        await whenAllDefined(iframe.contentWindow!, ['site-page', 'uvalib-map']);
        type Map = HTMLElement & { updateComplete: Promise<unknown>; shadowRoot: ShadowRoot };
        const map = doc.querySelector('#places') as Map;
        await map.updateComplete;
        await new Promise((r) => setTimeout(r, 300));
        const r = map.shadowRoot;
        expect(r.querySelector('[role="region"]')!.getAttribute('aria-label')).to.equal(
          'Places on Grounds, map',
        );
        const markers = [...r.querySelectorAll<HTMLElement>('.uvalib-map-marker .marker')];
        // The Rotunda, its Dome Room and the statue share a point: one group marker, with
        // whichever neighbours would come within 24px of it at the opening zoom.
        expect(markers[0]!.textContent).to.match(
          /^\d+The Rotunda and \d+ more places, [\d,]+ photos$/,
        );
        expect(markers.length).to.be.lessThan(12);
        const places = [...r.querySelectorAll<HTMLElement>('li.place')];
        expect(places).to.have.length(12);
        for (const i of [1, 4]) {
          places[i]!.querySelector('a')!.focus();
          await map.updateComplete;
          const lit = [...r.querySelectorAll('.uvalib-map-marker.is-active')];
          expect(lit).to.have.length(1);
          if (i === 1) expect(lit[0]!.classList.contains('is-group')).to.equal(true);
          places[i]!.querySelector('a')!.blur();
          await map.updateComplete;
        }
        // Every marker is inside the map at the opening view.
        const box = r.querySelector('.map')!.getBoundingClientRect();
        for (const m of markers) {
          const b = m.getBoundingClientRect();
          expect(b.left >= box.left && b.right <= box.right, m.textContent!).to.equal(true);
          expect(b.top >= box.top && b.bottom <= box.bottom, m.textContent!).to.equal(true);
        }
        doc.addEventListener('click', (e) => e.preventDefault());
        markers.find((m) => m.textContent!.startsWith('Scott Stadium'))!.click();
        expect(doc.querySelector('#chosen')!.textContent).to.equal('You chose Scott Stadium.');
        expect(countMain(doc)).to.equal(1);
        await auditPage(doc);
        expect(errors).to.deep.equal([]);
      } finally {
        iframe.remove();
      }
    }).timeout(15000);
  }

  it('floorplan-libcal-shannon: the CDN loads Shannon beside the component; the call number opens the fifth floor; axe passes', async () => {
    const p = presets.find((x) => x.id === 'floorplan-libcal-shannon')!;
    const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
    iframe.style.width = '400px';
    iframe.style.height = '1400px';
    try {
      const doc = iframe.contentDocument!;
      await whenAllDefined(iframe.contentWindow!, ['site-page', 'uvalib-floorplan']);
      const plan = doc.querySelector('#plan') as HTMLElement & { floor: string };
      await waitUntil(() => plan.shadowRoot?.querySelector('.fp-drawing'), 'drawn', {
        timeout: 8000,
      });
      expect(plan.floor).to.equal('fifth-floor');
      expect(plan.shadowRoot!.querySelector('.fp-callout')!.textContent).to.include(
        'Fifth Floor West Central South',
      );
      expect(doc.querySelector('#result')!.textContent).to.equal(
        'Result: not-mapped, Fifth Floor West Central South.',
      );
      // hide-floor-buttons: no row above the map; "All floors", then the library list in the stack.
      const r = plan.shadowRoot!;
      expect(r.querySelector('.fp-floors, .fp-libraries')).to.equal(null);
      r.querySelector<HTMLButtonElement>('.fp-all-floors')!.click();
      await waitUntil(() => r.querySelector('.fp-menu[data-menu="library"] > .fp-menu-toggle'));
      r.querySelector<HTMLButtonElement>(
        '.fp-menu[data-menu="library"] > .fp-menu-toggle',
      )!.click();
      await waitUntil(() => r.querySelectorAll('.fp-menu-item').length === 6);
      await auditPage(doc);
      expect(errors).to.deep.equal([]);
    } finally {
      iframe.remove();
    }
  }).timeout(20000);

  it('floorplan-libcal-clemons: availability in words and glyphs, a booking link; axe passes', async () => {
    const p = presets.find((x) => x.id === 'floorplan-libcal-clemons')!;
    const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
    iframe.style.width = '400px';
    iframe.style.height = '1400px';
    try {
      const doc = iframe.contentDocument!;
      await whenAllDefined(iframe.contentWindow!, ['site-page', 'uvalib-floorplan']);
      const plan = doc.querySelector('#plan') as HTMLElement & { locate(id: string): boolean };
      await waitUntil(() => plan.shadowRoot?.querySelector('.fp-legend'), 'key', {
        timeout: 8000,
      });
      const r = plan.shadowRoot!;
      expect(r.querySelectorAll('.fp-pin .fp-avail-badge').length).to.equal(6);
      plan.locate('space-15080');
      await waitUntil(() => r.querySelector('.fp-card a'));
      expect(r.querySelector('.fp-card a')!.getAttribute('href')).to.equal(
        'https://cal.lib.virginia.edu/space/15080',
      );
      // Its own busyness, apart from its availability; the toggles to find a quieter seat.
      expect(
        r.querySelector('.fp-card .fp-busy-line')!.textContent!.replace(/\s+/g, ' '),
      ).to.include('How busy: Very busy, busier than usual, updated 3 minutes ago.');
      expect(r.querySelector('.fp-card .fp-meta-row .fp-avail')!.textContent).to.include(
        'Available',
      );
      const chips = [...r.querySelectorAll('.fp-chip')].map((c) => c.textContent!.trim());
      expect(chips).to.include.members(['Not busy only', 'Quieter first']);
      await auditPage(doc);
      expect(errors).to.deep.equal([]);
    } finally {
      iframe.remove();
    }
  }).timeout(20000);

  it('floorplan-app-answer: the answers, each within 500px by the fit rule (the small ones 230px); Book this space goes to the App; axe passes', async () => {
    const p = presets.find((x) => x.id === 'floorplan-app-answer')!;
    const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
    iframe.style.width = '400px';
    iframe.style.height = '1400px';
    try {
      const doc = iframe.contentDocument!;
      await whenAllDefined(iframe.contentWindow!, ['site-page', 'uvalib-floorplan']);
      const plans = [...doc.querySelectorAll('uvalib-floorplan')] as HTMLElement[];
      expect(plans.length).to.equal(5);
      const [, , smallMap, sentenceOnly, busy] = plans;
      await waitUntil(
        () =>
          [...plans.slice(0, 3), busy!].every((el) =>
            el.shadowRoot?.querySelector('.fp-viewport'),
          ) && sentenceOnly!.shadowRoot?.querySelector('.fp-answer.is-empty'),
        'the answers drawn',
        { timeout: 8000 },
      );
      // The small answer: a strip and "Show the map"; the one the plans can't place, its desk.
      expect(smallMap!.shadowRoot!.querySelector('.fp-strip-btn')!.textContent!.trim()).to.equal(
        'Show the map',
      );
      expect(sentenceOnly!.shadowRoot!.querySelector('.fp-answer-text')!.textContent).to.include(
        'Ask at the service and information desk on the fourth floor of Shannon Library.',
      );
      // Fonts differ by platform: the rule is the fit (the strip at 6rem at least, in the page's
      // rem), so allow a little over 230px only when the text itself is taller.
      const sixRem = parseFloat(getComputedStyle(doc.documentElement).fontSize) * 6;
      for (const el of [smallMap!, sentenceOnly!]) {
        const strip = el.shadowRoot!.querySelector('.fp-stage');
        const rest =
          el.getBoundingClientRect().height - (strip?.getBoundingClientRect().height ?? 0);
        expect(el.getBoundingClientRect().height).to.be.at.most(Math.max(230, rest + sixRem) + 1);
      }
      const room = doc.querySelector('#room') as HTMLElement;
      await waitUntil(() => room.shadowRoot!.querySelector('.fp-answer-meta'), 'availability');
      // 500px at most; the room (its availability, free times and how busy it and the library
      // are under its sentence) by the fit rule: the map gives the text its room, down to 6rem.
      for (const el of plans) {
        const stage = el.shadowRoot!.querySelector('.fp-stage');
        const rest =
          el.getBoundingClientRect().height - (stage?.getBoundingClientRect().height ?? 0);
        expect(el.getBoundingClientRect().height).to.be.at.most(
          el.id === 'room' ? Math.max(500, rest + sixRem) + 1 : 500,
        );
      }
      expect(room.shadowRoot!.querySelector('.fp-answer-meta')!.textContent).to.include(
        'Free 2–4 pm',
      );
      // The busy-now plan: the library's level on one line, its details and the companion panel
      // in disclosures, the map at least 200px.
      await waitUntil(() => busy!.shadowRoot!.querySelector('.fp-busy-small'), 'how busy');
      const small = busy!.shadowRoot!;
      expect(
        small.querySelector('.fp-busy-line')!.textContent!.replace(/\s+/g, ' ').trim(),
      ).to.equal('Whole library: Busy. Updated 5 minutes ago.');
      expect(
        [...small.querySelectorAll('summary')].map((n) =>
          n
            .textContent!.replace(n.querySelector('.fp-busy-preview')?.textContent ?? '', '')
            .replace(/\s+/g, ' ')
            .trim(),
        ),
      ).to.deep.equal(['Estimate details', 'Details and directions']);
      expect(small.querySelector('.fp-viewport')!.getBoundingClientRect().height).to.be.at.least(
        200,
      );
      expect(
        room.shadowRoot!.querySelector('.fp-busy-line')!.textContent!.replace(/\s+/g, ' '),
      ).to.include(
        'This space: Busy, busier than usual. Whole library: A little busy, about 35% full. Updated 6 minutes ago.',
      );
      [...room.shadowRoot!.querySelectorAll<HTMLButtonElement>('.fp-answer-actions button')]
        .find((b) => b.textContent!.trim() === 'Book this space')!
        .click();
      expect(doc.querySelector('#result')!.textContent).to.equal(
        'The App would book LibCal space 15080.',
      );
      await auditPage(doc);
      expect(errors).to.deep.equal([]);
    } finally {
      iframe.remove();
    }
  }).timeout(20000);

  it('chip-groups: picking a year fires change, and the page passes axe', async () => {
    const p = presets.find((x) => x.id === 'chip-groups')!;
    const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
    try {
      const doc = iframe.contentDocument!;
      await whenAllDefined(iframe.contentWindow!, ['site-page', 'uvalib-chip-group']);
      await new Promise((r) => setTimeout(r, 100));
      const years = doc.querySelector('#years') as HTMLElement & {
        updateComplete: Promise<unknown>;
        shadowRoot: ShadowRoot;
      };
      const radios = [...years.shadowRoot.querySelectorAll<HTMLInputElement>('input')];
      expect(radios[0]!.checked).to.equal(true);
      radios[2]!.click();
      await years.updateComplete;
      expect(doc.querySelector('#status')!.textContent).to.equal('Showing 2005.');
      const groups = [...doc.querySelectorAll('uvalib-chip-group')].map((g) =>
        g.shadowRoot!.querySelector('.chips')!.getAttribute('role'),
      );
      expect(groups).to.deep.equal(['radiogroup', 'radiogroup', 'group', 'group', 'group']);
      // The colour key: a decorative square on each category chip.
      const key = doc.querySelectorAll('uvalib-chip-group')[3]!.shadowRoot!;
      const swatches = [...key.querySelectorAll<HTMLElement>('.swatch')];
      expect(swatches.map((s) => s.getAttribute('aria-hidden'))).to.deep.equal([
        'true',
        'true',
        'true',
        'true',
      ]);
      expect(getComputedStyle(swatches[0]!).backgroundColor).to.equal('rgb(229, 114, 0)');
      expect(countMain(doc)).to.equal(1);
      await auditPage(doc);
      expect(errors).to.deep.equal([]);
    } finally {
      iframe.remove();
    }
  });

  it('css-only-tags: base.css draws the pills, the element upgrades the same markup; axe passes', async () => {
    const p = presets.find((x) => x.id === 'css-only-tags')!;
    const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
    try {
      const doc = iframe.contentDocument!;
      const win = iframe.contentWindow!;
      await whenAllDefined(win, ['site-page', 'uvalib-tag-list']);
      const el = doc.querySelector('uvalib-tag-list') as HTMLElement & {
        updateComplete: Promise<unknown>;
      };
      await el.updateComplete;
      const css = [
        ...doc.querySelectorAll<HTMLElement>('ul.uvalib-tag-list[aria-labelledby] .uvalib-tag'),
      ];
      const drawn = [...el.shadowRoot!.querySelectorAll<HTMLElement>('li > .tag')];
      expect(css.map((t) => t.localName)).to.deep.equal(drawn.map((t) => t.localName));
      const look = (t: HTMLElement) => {
        const s = win.getComputedStyle(t);
        return [s.borderTopColor, s.backgroundColor, s.color, s.borderTopLeftRadius, s.minHeight];
      };
      for (const [i, t] of css.entries()) expect(look(t)).to.deep.equal(look(drawn[i]!));
      expect(el.querySelector('ul.uvalib-tag-list')!.getClientRects().length).to.equal(0);
      expect(el.shadowRoot!.querySelector('button.toggle')!.textContent).to.include('Show all 4');
      expect(countMain(doc)).to.equal(1);
      await auditPage(doc);
      expect(errors).to.deep.equal([]);
    } finally {
      iframe.remove();
    }
  });

  it('contents-sidebar and record-metadata render, follow the hash and pass axe', async function () {
    // Two full pages from dist-cdn, each audited by axe: about 4.5s in WebKit on its own, and
    // more with all three engines running at once.
    this.timeout(15000);
    for (const id of ['contents-sidebar', 'record-metadata']) {
      const p = presets.find((x) => x.id === id)!;
      const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
      iframe.style.width = '1200px';
      iframe.style.height = '800px';
      try {
        const win = iframe.contentWindow!;
        const doc = iframe.contentDocument!;
        const tag = id === 'contents-sidebar' ? 'uvalib-contents' : 'uvalib-metadata';
        await whenAllDefined(win, ['site-page', tag]);
        await new Promise((r) => setTimeout(r, 100));
        const el = doc.querySelector(tag)! as HTMLElement & { updateComplete: Promise<unknown> };
        if (id === 'contents-sidebar') {
          const links = [...el.shadowRoot!.querySelectorAll<HTMLAnchorElement>('nav a')];
          expect(links.map((a) => a.textContent)).to.include('Part II. The Crucifix');
          win.location.hash = 'part-2';
          await new Promise((r) => setTimeout(r, 100));
          await el.updateComplete;
          expect(
            [...el.shadowRoot!.querySelectorAll('a[aria-current]')].map((a) => [
              a.textContent,
              a.getAttribute('aria-current'),
            ]),
          ).to.deep.equal([['Part II. The Crucifix', 'location']]);
        } else {
          const labels = [...el.shadowRoot!.querySelectorAll('dt')].map((d) => d.textContent);
          expect(labels).to.deep.equal([
            'Creator',
            'Organization',
            'Collection',
            'Date',
            'Subjects',
            'Download',
            'Page images',
            'Participants',
            'Rights',
            'How to cite',
          ]);
        }
        expect(countMain(doc)).to.equal(1);
        await auditPage(doc);
        expect(errors).to.deep.equal([]);
      } finally {
        iframe.remove();
      }
    }
  });

  it('record-metadata: the long Participants list shows 8 and a Show all 34 button', async () => {
    const p = presets.find((x) => x.id === 'record-metadata')!;
    const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
    try {
      const win = iframe.contentWindow!;
      const doc = iframe.contentDocument!;
      await whenAllDefined(win, ['site-page', 'uvalib-metadata']);
      await new Promise((r) => setTimeout(r, 100));
      const el = doc.querySelector('uvalib-metadata')! as HTMLElement & {
        updateComplete: Promise<unknown>;
      };
      const dd = [...el.shadowRoot!.querySelectorAll('.row')]
        .find((r) => r.querySelector('dt')!.textContent === 'Participants')!
        .querySelector('dd')!;
      const shown = () => [...dd.querySelectorAll('li')].filter((li) => !li.hidden).length;
      expect(shown()).to.equal(8);
      const b = dd.querySelector('button')!;
      expect(b.textContent!.replace(/\s+/g, ' ').trim()).to.equal('Show all 34 participants');
      b.click();
      await el.updateComplete;
      expect(shown()).to.equal(34);
      expect(b.getAttribute('aria-expanded')).to.equal('true');
      await auditPage(doc);
      expect(errors).to.deep.equal([]);
    } finally {
      iframe.remove();
    }
  });

  it('citation: four formats, the arrow keys choose, Copy citation, and axe passes', async () => {
    const p = presets.find((x) => x.id === 'citation')!;
    const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
    iframe.style.width = '400px';
    try {
      const win = iframe.contentWindow!;
      const doc = iframe.contentDocument!;
      await whenAllDefined(win, ['site-page', 'uvalib-citation']);
      const el = doc.querySelector('uvalib-citation')! as HTMLElement & {
        updateComplete: Promise<unknown>;
      };
      await el.updateComplete;
      const r = el.shadowRoot!;
      const radios = [...r.querySelectorAll<HTMLInputElement>('input[type=radio]')];
      expect(radios.map((x) => x.closest('label')!.textContent!.trim())).to.deep.equal([
        'MLA',
        'APA',
        'Chicago',
        'Bluebook',
      ]);
      expect(r.querySelector('.citation')!.getAttribute('aria-label')).to.equal('MLA citation');
      radios[3]!.click();
      await el.updateComplete;
      expect(r.querySelector('.citation')!.textContent).to.contain('Thomas Jefferson,');
      expect(r.querySelector('.citation i')!.textContent).to.equal(
        'Notes on the State of Virginia',
      );
      const ris = r.querySelector<HTMLAnchorElement>('a[download]')!;
      expect(ris.textContent!.trim()).to.equal('Download RIS');
      expect(doc.documentElement.scrollWidth).to.be.at.most(400);
      expect(countMain(doc)).to.equal(1);
      await auditPage(doc);
      expect(errors).to.deep.equal([]);
    } finally {
      iframe.remove();
    }
  });

  it('copy: a call number, a link and a short-label copy, a metadata row copies, and axe passes', async () => {
    const p = presets.find((x) => x.id === 'copy')!;
    const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
    iframe.style.width = '320px';
    try {
      const win = iframe.contentWindow!;
      const doc = iframe.contentDocument!;
      await whenAllDefined(win, ['site-page', 'uvalib-copy', 'uvalib-metadata']);
      const copied: string[] = [];
      Object.defineProperty(win.navigator, 'clipboard', {
        value: { writeText: async (t: string) => void copied.push(t) },
        configurable: true,
      });
      const [call, link, short] = [...doc.querySelectorAll('uvalib-copy')] as (HTMLElement & {
        updateComplete: Promise<unknown>;
      })[];
      await call!.updateComplete;
      const said = (el: Element) =>
        el.shadowRoot!.querySelector('[role="status"]')!.textContent!.trim();
      call!.shadowRoot!.querySelector('button')!.click();
      await new Promise((r) => setTimeout(r, 50));
      expect(said(call!)).to.equal('Call number copied');
      link!.shadowRoot!.querySelector('button')!.click();
      await new Promise((r) => setTimeout(r, 50));
      // short-label (issue #83): "Copy" shown, the label is the name and names the status
      const shortButton = short!.shadowRoot!.querySelector('button')!;
      expect(shortButton.textContent!.trim()).to.equal('Copy');
      expect(shortButton.getAttribute('aria-label')).to.equal(
        'Copy Special Collections call number',
      );
      shortButton.click();
      await new Promise((r) => setTimeout(r, 50));
      expect(said(short!)).to.equal('Special Collections call number copied');
      const meta = doc.querySelector('uvalib-metadata')!;
      const buttons = [...meta.shadowRoot!.querySelectorAll<HTMLButtonElement>('.copy button')];
      expect(buttons.map((b) => b.textContent!.replace(/\s+/g, ' ').trim())).to.deep.equal([
        'Copy ISBN',
        'Copy permalink',
      ]);
      buttons[1]!.click();
      await new Promise((r) => setTimeout(r, 50));
      expect(copied).to.deep.equal([
        'PR6029.R8 N63 1982',
        'https://search.lib.virginia.edu/sources/uva_library/items/u4325362',
        'MSS 6251-a Box 12 Folder 3',
        'https://search.lib.virginia.edu/sources/uva_library/items/u4325362',
      ]);
      expect(doc.documentElement.scrollWidth).to.be.at.most(320);
      expect(countMain(doc)).to.equal(1);
      await auditPage(doc);
      expect(errors).to.deep.equal([]);
    } finally {
      delete (iframe.contentWindow!.navigator as { clipboard?: unknown }).clipboard;
      iframe.remove();
    }
  });

  it('list-filter: typing narrows the list, accents ignored, groups hide, and axe passes', async () => {
    const p = presets.find((x) => x.id === 'list-filter')!;
    const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
    iframe.style.width = '400px';
    try {
      const win = iframe.contentWindow!;
      const doc = iframe.contentDocument!;
      await whenAllDefined(win, ['site-page', 'uvalib-list-filter']);
      const [texts, letters] = [...doc.querySelectorAll('uvalib-list-filter')] as (HTMLElement & {
        updateComplete: Promise<unknown>;
      })[];
      await texts!.updateComplete;
      const type = async (el: typeof texts, q: string) => {
        const input = el!.shadowRoot!.querySelector('input')!;
        input.value = q;
        input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
        await el!.updateComplete;
      };
      const shown = () => [...doc.querySelectorAll('#doc-list > li:not([hidden])')].length;
      expect(texts!.shadowRoot!.querySelector('.count')!.textContent).to.equal(
        'Showing all 24 texts',
      );
      await type(texts, 'eneide');
      expect(shown()).to.equal(1);
      await type(texts, 'poe raven');
      expect(shown()).to.equal(1);
      await type(texts, 'zzz');
      expect(texts!.shadowRoot!.querySelector('[part="empty"]')!.textContent).to.contain(
        'No texts match',
      );
      await auditPage(doc);
      await type(texts, '');
      await type(letters, '1866');
      const groups = [...doc.querySelectorAll<HTMLElement>('#by-decade [data-filter-group]')];
      expect(groups.map((g) => g.hidden)).to.deep.equal([true, false, true]);
      expect(doc.documentElement.scrollWidth).to.be.at.most(400);
      expect(countMain(doc)).to.equal(1);
      expect(errors).to.deep.equal([]);
    } finally {
      iframe.remove();
    }
  });

  it('show-more: five items and Show all, the table, the link, and axe passes', async () => {
    const p = presets.find((x) => x.id === 'show-more')!;
    const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
    iframe.style.width = '400px';
    try {
      const win = iframe.contentWindow!;
      const doc = iframe.contentDocument!;
      await whenAllDefined(win, ['site-page', 'uvalib-show-more']);
      const [log, table, linked] = [...doc.querySelectorAll('uvalib-show-more')] as (HTMLElement & {
        updateComplete: Promise<unknown>;
      })[];
      await Promise.all([log, table, linked].map((e) => e!.updateComplete));
      const shown = (el: Element, sel: string) =>
        [...el.querySelectorAll(sel)].filter((e) => win.getComputedStyle(e).display !== 'none')
          .length;
      const button = (el: Element) => el.shadowRoot!.querySelector<HTMLElement>('[part="button"]')!;
      expect(shown(log!, 'li')).to.equal(5);
      expect(button(log!).textContent!.trim()).to.equal('Show all 24 sign-ins');
      expect(shown(table!, 'tbody tr')).to.equal(4);
      expect(button(linked!).getAttribute('href')).to.equal('?activity=all');
      expect(linked!.querySelector<HTMLElement>('[data-show-more-fallback]')!.hidden).to.equal(
        true,
      );
      await auditPage(doc);
      button(log!).click();
      await log!.updateComplete;
      expect(shown(log!, 'li')).to.equal(24);
      await auditPage(doc);
      expect(doc.documentElement.scrollWidth).to.be.at.most(400);
      expect(countMain(doc)).to.equal(1);
      expect(errors).to.deep.equal([]);
    } finally {
      iframe.remove();
    }
  });

  it('show-more-server: with JavaScript the link replaces the fallback; without, the fallback shows', async () => {
    const p = presets.find((x) => x.id === 'show-more-server')!;
    const html = p.files['index.html']!.content;
    expect(html).to.include('href="?activity=all" total="12"');
    expect(html).to.include('data-show-more-fallback');
    const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
    iframe.style.width = '400px';
    try {
      const win = iframe.contentWindow!;
      const doc = iframe.contentDocument!;
      await whenAllDefined(win, ['site-page', 'uvalib-show-more']);
      const el = doc.querySelector('uvalib-show-more') as HTMLElement & {
        updateComplete: Promise<unknown>;
      };
      await el.updateComplete;
      const visible = (e: Element) => (e as HTMLElement).getClientRects().length > 0;
      // With JavaScript: all ten entries, the element's link, the fallback hidden.
      expect([...el.querySelectorAll('li')].filter(visible).length).to.equal(10);
      const link = el.shadowRoot!.querySelector<HTMLAnchorElement>('[part="button"]')!;
      expect(link.getAttribute('href')).to.equal('?activity=all');
      expect(link.textContent!.trim()).to.equal('Show all 12 entries');
      const fallback = el.querySelector<HTMLElement>('[data-show-more-fallback]')!;
      expect(fallback.hidden).to.equal(true);
      expect(visible(fallback)).to.equal(false);
      // Without JavaScript (the sandboxed frame): undefined, the ten entries and the fallback.
      const frame = doc.querySelector<HTMLIFrameElement>('iframe.no-js')!;
      expect(frame.hasAttribute('sandbox')).to.equal(true);
      expect(frame.getAttribute('sandbox')).to.equal('');
      // An opaque origin: the frame's document can't be read from here, so check its markup.
      const srcdoc = frame.getAttribute('srcdoc')!;
      expect(srcdoc).to.not.include('<script');
      expect(srcdoc).to.include('data-show-more-fallback');
      expect(srcdoc.match(/<li>/g)!.length).to.equal(10);
      await auditPage(doc);
      expect(doc.documentElement.scrollWidth).to.be.at.most(400);
      expect(countMain(doc)).to.equal(1);
      expect(errors).to.deep.equal([]);
    } finally {
      iframe.remove();
    }
  });

  it('show-more-server: the markup without JavaScript shows every entry and the fallback link', async () => {
    // The frame's markup in this page, the element never defined (a name nothing registers).
    const p = presets.find((x) => x.id === 'show-more-server')!;
    const srcdoc = new DOMParser()
      .parseFromString(p.files['index.html']!.content, 'text/html')
      .querySelector('iframe.no-js')!
      .getAttribute('srcdoc')!;
    const host = document.createElement('div');
    host.innerHTML = new DOMParser()
      .parseFromString(srcdoc, 'text/html')
      .body.innerHTML.replaceAll('uvalib-show-more', 'uvalib-show-more-undefined');
    document.body.append(host);
    try {
      const visible = (e: Element) => (e as HTMLElement).getClientRects().length > 0;
      expect([...host.querySelectorAll('li')].filter(visible).length).to.equal(10);
      const fallback = host.querySelector<HTMLElement>('[data-show-more-fallback] a')!;
      expect(visible(fallback)).to.equal(true);
      expect(fallback.getAttribute('href')).to.equal('?activity=all');
      expect(fallback.textContent).to.equal('All 12 entries');
    } finally {
      host.remove();
    }
  });

  it('audiobook: generated chapters play by chapter, the broken one says so, and axe passes', async () => {
    const p = presets.find((x) => x.id === 'audiobook')!;
    const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
    iframe.style.width = '400px';
    try {
      const win = iframe.contentWindow!;
      const doc = iframe.contentDocument!;
      await whenAllDefined(win, ['site-page', 'uvalib-audio']);
      const el = doc.querySelector('uvalib-audio') as HTMLElement & {
        updateComplete: Promise<unknown>;
      };
      await el.updateComplete;
      const r = el.shadowRoot!;
      const rows = [...r.querySelectorAll('li.chapter')];
      expect(rows.length).to.equal(5);
      expect(rows[1]!.querySelector('a')!.textContent!.trim()).to.equal('Read the text');
      const dl = r.querySelector<HTMLAnchorElement>('.download a')!;
      expect(dl.href).to.match(/^blob:/);
      expect(dl.textContent!.replace(/\s+/g, ' ').trim()).to.equal(
        'Download the whole book · , 288 KB',
      );
      expect(r.querySelector('audio')!.getAttribute('src')).to.equal(null);
      await auditPage(doc);
      expect(doc.documentElement.scrollWidth).to.be.at.most(400);
      expect(countMain(doc)).to.equal(1);
      expect(errors).to.deep.equal([]);
    } finally {
      iframe.remove();
    }
  });

  it('event-qr: three named codes, real links under them, a download, and axe passes', async () => {
    const p = presets.find((x) => x.id === 'event-qr')!;
    const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
    for (const width of [900, 320]) {
      iframe.style.width = `${width}px`;
      try {
        const win = iframe.contentWindow!;
        const doc = iframe.contentDocument!;
        await whenAllDefined(win, ['site-page', 'uvalib-qr']);
        type Qr = HTMLElement & { updateComplete: Promise<unknown>; download(name?: string): void };
        const codes = [...doc.querySelectorAll<Qr>('uvalib-qr')];
        for (const q of codes) await q.updateComplete;
        expect(codes.length).to.equal(3);
        const names = codes.map((q) => q.shadowRoot!.querySelector('svg title')!.textContent);
        expect(names[0]).to.equal(
          'QR code for scholarslab.lib.virginia.edu/events/mapping-the-book-trade',
        );
        const links = codes.map((q) => q.shadowRoot!.querySelector('a')?.textContent?.trim());
        expect(links[1]).to.equal('Makerspace open hours');
        expect(links.every(Boolean)).to.equal(true);
        // The download button saves the first code (its click is stubbed: nothing is saved).
        const saved: string[] = [];
        codes[0]!.download = (name?: string) => void saved.push(name ?? '');
        doc.getElementById('download-qr')!.click();
        expect(saved).to.deep.equal(['mapping-the-book-trade.svg']);
        await auditPage(doc);
        expect(doc.documentElement.scrollWidth).to.be.at.most(width);
        expect(countMain(doc)).to.equal(1);
        expect(errors).to.deep.equal([]);
      } finally {
        if (width === 320) iframe.remove();
      }
    }
  });

  it('chip-groups: the sort toggle has a description that describes its radio group', async () => {
    const p = presets.find((x) => x.id === 'chip-groups')!;
    const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
    try {
      await whenAllDefined(iframe.contentWindow!, ['site-page', 'uvalib-chip-group']);
      const sort = iframe.contentDocument!.querySelector('uvalib-chip-group[label="Sort by"]')!;
      const g = sort.shadowRoot!.querySelector('[role="radiogroup"]')!;
      const id = g.getAttribute('aria-describedby')!;
      expect(sort.shadowRoot!.getElementById(id)!.textContent).to.contain('Most photos');
      expect(errors).to.deep.equal([]);
    } finally {
      iframe.remove();
    }
  });

  it('contents-headings builds the contents from the report headings; breadcrumbs-search renders', async function () {
    this.timeout(10000);
    for (const id of ['contents-headings', 'breadcrumbs-search']) {
      const p = presets.find((x) => x.id === id)!;
      const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
      iframe.style.width = '1200px';
      iframe.style.height = '800px';
      try {
        const win = iframe.contentWindow!;
        const doc = iframe.contentDocument!;
        const tag = id === 'contents-headings' ? 'uvalib-contents' : 'uvalib-breadcrumbs';
        await whenAllDefined(win, ['site-page', tag]);
        await new Promise((r) => setTimeout(r, 100));
        const el = doc.querySelector(tag)! as HTMLElement & { updateComplete: Promise<unknown> };
        if (id === 'contents-headings') {
          const top = [...el.shadowRoot!.querySelectorAll('.panel > ol > li > a')];
          expect(top.map((a) => a.getAttribute('href'))).to.deep.equal([
            '#letter-from-the-chair',
            '#the-year-in-numbers',
            '#gifts',
            '#events',
            '#volunteers',
            '#looking-ahead',
            '#appendix-financial-summary',
          ]);
          expect(el.shadowRoot!.querySelectorAll('.panel li li > a').length).to.equal(7);
          expect(doc.getElementById('digital-collections')!.localName).to.equal('h3');
        } else {
          const first = el.shadowRoot!.querySelector('li > a')!;
          expect(first.textContent).to.equal('Search');
          expect(first.getAttribute('href')).to.equal('./');
        }
        expect(countMain(doc)).to.equal(1);
        await auditPage(doc);
        expect(errors).to.deep.equal([]);
      } finally {
        iframe.remove();
      }
    }
  });

  it('contents-window shows a window that follows the hash, and the full-contents link', async function () {
    this.timeout(10000);
    const p = presets.find((x) => x.id === 'contents-window')!;
    const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
    iframe.style.width = '1200px';
    iframe.style.height = '800px';
    try {
      const win = iframe.contentWindow!;
      const doc = iframe.contentDocument!;
      await whenAllDefined(win, ['site-page', 'uvalib-contents']);
      await new Promise((r) => setTimeout(r, 100));
      const el = doc.querySelector('uvalib-contents')! as HTMLElement & {
        updateComplete: Promise<unknown>;
      };
      const shown = () =>
        [...el.shadowRoot!.querySelectorAll<HTMLElement>('.panel li > a')]
          .filter((a) => a.getClientRects().length > 0)
          .map((a) => a.textContent);
      expect(shown()).to.deep.equal([
        'Book 1',
        'Chapter 1',
        'Chapter 2',
        'Chapter 3',
        'Chapter 4',
        'Chapter 5',
        'Chapter 6',
      ]);
      const full = el.shadowRoot!.querySelector('.more a')!;
      expect(full.textContent).to.equal('Full contents (243 sections)');
      win.location.hash = 'chapter-15';
      await new Promise((r) => setTimeout(r, 100));
      await el.updateComplete;
      expect(shown()).to.deep.equal([
        'Book 2',
        'Chapter 12',
        'Chapter 13',
        'Chapter 14',
        'Chapter 15',
        'Chapter 16',
        'Chapter 17',
        'Chapter 18',
      ]);
      expect(el.shadowRoot!.querySelector('.visually-hidden')!.textContent).to.equal(
        'Showing 8 of 243 sections.',
      );
      expect(countMain(doc)).to.equal(1);
      await auditPage(doc);
      expect(errors).to.deep.equal([]);
    } finally {
      iframe.remove();
    }
  });

  it('finding-aid-tree: boxes load on demand, a failure retries, checked folders fill the request list; axe passes', async function () {
    this.timeout(15000);
    const p = presets.find((x) => x.id === 'finding-aid-tree')!;
    const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
    iframe.style.width = '400px';
    iframe.style.height = '900px';
    try {
      const win = iframe.contentWindow!;
      const doc = iframe.contentDocument!;
      await whenAllDefined(win, ['site-page', 'uvalib-tree']);
      type Tree = HTMLElement & { updateComplete: Promise<unknown>; selected: string[] };
      const el = doc.querySelector('uvalib-tree') as Tree;
      await el.updateComplete;
      const row = (label: string) =>
        [...el.shadowRoot!.querySelectorAll<HTMLElement>('[role="treeitem"]')].find(
          (r) => r.querySelector('.name')!.textContent!.trim() === label,
        )!;
      expect(row('Series I: Correspondence').getAttribute('aria-expanded')).to.equal('true');
      expect(row('Box 1').getAttribute('aria-expanded')).to.equal('false');
      await auditPage(doc);
      row('Box 2').querySelector<HTMLElement>('.caret')!.click();
      await waitUntil(() => row('Folder 5: Letters'), 'Box 2 did not load', { timeout: 4000 });
      row('Box 3').querySelector<HTMLElement>('.caret')!.click();
      await waitUntil(() => el.shadowRoot!.querySelector('.error'), 'no error', { timeout: 4000 });
      row('Box 3').querySelector<HTMLElement>('.caret')!.click();
      await waitUntil(() => row('Folder 9: Letters'), 'Box 3 did not retry', { timeout: 4000 });
      row('Folder 6: Letters').querySelector<HTMLElement>('.box')!.click();
      row('Folder 9: Letters').querySelector<HTMLElement>('.box')!.click();
      await el.updateComplete;
      expect(el.selected).to.deep.equal(['b2-f2', 'b3-f1']);
      expect([...doc.querySelectorAll('#request li')].map((li) => li.textContent)).to.deep.equal([
        'Folder 6: Letters (1801)',
        'Folder 9: Letters (1810)',
      ]);
      expect(doc.querySelector<HTMLElement>('#empty')!.hidden).to.equal(true);
      expect(el.shadowRoot!.querySelector('[part="count"]')!.textContent!.trim()).to.equal(
        '2 folders selected',
      );
      expect(doc.documentElement.scrollWidth).to.be.at.most(400);
      expect(countMain(doc)).to.equal(1);
      await auditPage(doc);
      expect(errors).to.deep.equal([]);
    } finally {
      iframe.remove();
    }
  });

  it('a photo grid inside a lightbox opens the viewer, and page links do too', async function () {
    this.timeout(20000); // about 4.4s in WebKit alone; mount() alone may wait up to 10s
    for (const id of ['photo-grid', 'page-images'] as const) {
      const p = presets.find((x) => x.id === id)!;
      const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
      try {
        const doc = iframe.contentDocument!;
        const tags =
          id === 'photo-grid'
            ? ['site-page', 'uvalib-lightbox', 'uvalib-photo-grid']
            : ['site-page', 'uvalib-lightbox'];
        await whenAllDefined(iframe.contentWindow!, tags);
        await new Promise((r) => setTimeout(r, 100));
        const box = doc.querySelector('uvalib-lightbox') as HTMLElement & {
          updateComplete: Promise<unknown>;
          shadowRoot: ShadowRoot;
        };
        (
          doc.querySelector(
            id === 'photo-grid' ? 'uvalib-photo-grid a' : 'a.page',
          ) as HTMLAnchorElement
        ).click();
        await box.updateComplete;
        const dialog = box.shadowRoot.querySelector('dialog')!;
        expect(dialog.open, id).to.equal(true);
        expect(dialog.querySelector('.caption')!.textContent).to.equal(
          id === 'photo-grid' ? 'Rotunda, north front in snow, 1914' : 'Page 2',
        );
        expect(countMain(doc)).to.equal(1);
        await auditPage(doc);
        expect(errors).to.deep.equal([]);
      } finally {
        iframe.remove();
      }
    }
  });

  it('image versions: the viewer compares the two versions over the photo', async function () {
    this.timeout(10000);
    const p = presets.find((x) => x.id === 'image-versions')!;
    const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
    try {
      const doc = iframe.contentDocument!;
      const win = iframe.contentWindow!;
      await whenAllDefined(win, ['site-page', 'uvalib-lightbox']);
      type Lit = HTMLElement & { updateComplete: Promise<unknown>; shadowRoot: ShadowRoot };
      const box = doc.querySelector('uvalib-lightbox') as Lit;
      const thumb = box.querySelector('img')!;
      expect([thumb.getAttribute('width'), thumb.getAttribute('height')]).to.deep.equal([
        '249',
        '200',
      ]);
      box.querySelector('a')!.addEventListener('click', (e) => e.preventDefault());
      box.querySelector('a')!.click();
      await box.updateComplete;
      const dialog = box.shadowRoot.querySelector('dialog')!;
      expect(dialog.open).to.equal(true);
      await waitUntil(() => dialog.querySelector('.compare'), 'comparison shown', {
        timeout: 5000,
      });
      const range = dialog.querySelector<HTMLInputElement>('.compare input[type="range"]')!;
      expect(dialog.querySelector(`label[for="${range.id}"]`)!.textContent!.trim()).to.equal(
        'Reveal Bitonal',
      );
      const top = dialog.querySelector<HTMLImageElement>('.stack img.top')!;
      expect(top.getAttribute('src')).to.include('/bitonal.jpg');
      await waitUntil(() => top.classList.contains('on'), 'other version drawn', { timeout: 5000 });
      await new Promise((r) => setTimeout(r, 300));
      await auditPage(doc);
      box.shadowRoot.querySelector<HTMLButtonElement>('button.close')!.click();
      await box.updateComplete;
      // The detail and its Full plate: a frame, so the plate is drawn around the detail.
      const detail = box.querySelectorAll('a')[1]!;
      expect(detail.querySelector('img')!.getAttribute('width')).to.equal('249');
      detail.addEventListener('click', (e) => e.preventDefault());
      detail.click();
      await box.updateComplete;
      await waitUntil(() => dialog.querySelector('.stack.framed'), 'framed', { timeout: 5000 });
      const stack = dialog.querySelector('.stack')!.getBoundingClientRect();
      const orig = dialog.querySelector('.stack > img:not(.top)')!.getBoundingClientRect();
      expect(Math.abs(stack.width * 0.7 - orig.width)).to.be.below(1.5);
      box.shadowRoot.querySelector<HTMLButtonElement>('button.close')!.click();
      await box.updateComplete;
      // The whole photo, opening on its cropped detail (data-version="1"): the crop at its
      // place inside the original's box.
      const cropped = box.querySelectorAll('a')[2]!;
      expect(cropped.querySelector('img')!.getAttribute('width')).to.equal('249');
      cropped.addEventListener('click', (e) => e.preventDefault());
      cropped.click();
      await box.updateComplete;
      await waitUntil(
        () => dialog.querySelector('.stack.framed:not(.starting) > img.top.on'),
        'opened on the crop',
        { timeout: 5000 },
      );
      expect(dialog.querySelector('.stack > img:not(.top)')!.getAttribute('alt')).to.equal(
        'Lawn games, the right side (Cropped detail)',
      );
      const box3 = dialog.querySelector('.stack')!.getBoundingClientRect();
      const crop = dialog.querySelector('.stack > img.top.on')!.getBoundingClientRect();
      const orig3 = dialog.querySelector('.stack > img:not(.top)')!.getBoundingClientRect();
      expect(Math.abs(box3.width - orig3.width)).to.be.below(1.5);
      expect(Math.abs(crop.width - orig3.width * 0.4)).to.be.below(1.5);
      expect(Math.abs(crop.left - (orig3.left + orig3.width * 0.5))).to.be.below(1.5);
      box.shadowRoot.querySelector<HTMLButtonElement>('button.close')!.click();
      await box.updateComplete;
      expect(errors).to.deep.equal([]);
    } finally {
      iframe.remove();
    }
  });

  it('image regions: outlines over the photo, the list beside it, the page’s buttons, and the viewer', async function () {
    this.timeout(10000);
    const p = presets.find((x) => x.id === 'image-regions')!;
    const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
    try {
      const doc = iframe.contentDocument!;
      const win = iframe.contentWindow!;
      await whenAllDefined(win, ['site-page', 'uvalib-image-regions', 'uvalib-lightbox']);
      await new Promise((r) => setTimeout(r, 100));
      type Lit = HTMLElement & { updateComplete: Promise<unknown>; shadowRoot: ShadowRoot };
      const el = doc.querySelector('uvalib-image-regions') as Lit;
      await el.updateComplete;
      const img = el.querySelector('img')!;
      // The space is reserved from width and height (the stand-in image has its own ratio).
      expect([img.getAttribute('width'), img.getAttribute('height')]).to.deep.equal(['746', '600']);
      expect(img.getBoundingClientRect().height).to.be.greaterThan(0);
      const outlines = [...el.shadowRoot.querySelectorAll<HTMLElement>('.overlay > .region')];
      expect(outlines.length).to.equal(4);
      expect(el.shadowRoot.querySelector('.overlay')!.getAttribute('aria-hidden')).to.equal('true');
      outlines[1]!.click();
      await el.updateComplete;
      expect(doc.activeElement === el.querySelectorAll('li')[1]).to.equal(true);
      expect(doc.querySelector('#said')!.textContent).to.include('Outline 2 chosen');
      el.querySelector<HTMLButtonElement>('button[data-name]')!.click();
      expect(doc.querySelector('#said')!.textContent).to.include('Naming Person 1');
      expect(countMain(doc)).to.equal(1);
      await auditPage(doc);
      // The viewer shows the same regions with a toggle.
      const box2 = doc.querySelector('uvalib-lightbox') as Lit;
      doc.querySelector<HTMLAnchorElement>('uvalib-lightbox a')!.click();
      await box2.updateComplete;
      const dialog = box2.shadowRoot.querySelector('dialog')!;
      expect(dialog.open).to.equal(true);
      await new Promise((r) => setTimeout(r, 300));
      const inner = dialog.querySelector('uvalib-image-regions') as Lit;
      await inner.updateComplete;
      expect(inner.shadowRoot.querySelectorAll('.overlay > .region').length).to.equal(4);
      expect(dialog.querySelector('button.regions-toggle')!.getAttribute('aria-pressed')).to.equal(
        'true',
      );
      // The region list is the page's hidden <ol>, lent to the viewer: its buttons are the page's.
      const people = doc.querySelector<HTMLOListElement>('#lawn-people')!;
      expect(people.hidden).to.equal(false);
      expect(people.assignedSlot !== null).to.equal(true);
      people.querySelector<HTMLButtonElement>('button[data-act="Not"]')!.click();
      // The status line is the viewer's details (slot="details"), shown inside the dialog.
      expect(dialog.querySelector('#viewer-said')!.textContent).to.include(
        'Marked as not Person 1',
      );
      await auditPage(doc);
      box2.shadowRoot.querySelector<HTMLButtonElement>('button.close')!.click();
      await box2.updateComplete;
      expect(people.hidden).to.equal(true);
      expect(people.parentElement!.localName).to.not.equal('uvalib-lightbox');
      expect(errors).to.deep.equal([]);
    } finally {
      iframe.remove();
    }
  });

  describe('events', () => {
    const p = () => presets.find((x) => x.id === 'events')!;
    before(() => setClock('2026-11-16T14:00:00Z'));

    /** The events-section's height in the preview at `width`, defined (loaded) or not. */
    async function height(width: number, define: boolean): Promise<number> {
      let src = previewSource(withCdnBase(p(), '/dist-site/cdn/'));
      if (!define)
        src = src.replace(/<script type="module" src="[^"]*events-section\.js"><\/script>/, '');
      const { iframe, errors } = await mount(src);
      iframe.style.width = `${width}px`;
      iframe.style.height = '600px';
      try {
        const win = iframe.contentWindow!;
        const el = iframe.contentDocument!.querySelector('events-section') as HTMLElement & {
          state?: string;
        };
        if (define) {
          await whenAllDefined(win, ['events-section']);
          const deadline = Date.now() + 4000;
          while (el.state !== 'ready' && Date.now() < deadline)
            await new Promise((r) => setTimeout(r, 50));
          expect(el.state).to.equal('ready');
          expect(el.shadowRoot!.querySelectorAll('.event:not(.event-placeholder)')).to.have.length(
            8,
          );
          // Lighthouse's accessibility audit runs axe on this page (heading-order included).
          await expectNoPageAxeViolations(iframe.contentDocument!);
        } else {
          expect(win.customElements.get('events-section')).to.equal(undefined);
        }
        await new Promise((r) => requestAnimationFrame(r));
        expect(errors).to.deep.equal([]);
        return el.getBoundingClientRect().height;
      } finally {
        iframe.remove();
      }
    }

    for (const width of [390, 900, 1400]) {
      it(`reserves the loaded cards' height before the script runs (${width}px)`, async () => {
        const reserved = await height(width, false);
        const loaded = await height(width, true);
        expect(Math.abs(loaded - reserved), `${reserved} reserved, ${loaded} loaded`).to.be.below(
          2,
        );
      });
    }
  });

  describe('search-results', () => {
    const p = () => presets.find((x) => x.id === 'search-results')!;

    /** The bento-box's height in the preview at `width`, defined (loaded) or not. */
    async function height(width: number, define: boolean): Promise<number> {
      let src = previewSource(withCdnBase(p(), '/dist-site/cdn/'));
      if (!define)
        src = src.replace(/<script type="module" src="[^"]*bento-box\.js"><\/script>/, '');
      const { iframe, errors } = await mount(src);
      iframe.style.width = `${width}px`;
      iframe.style.height = '600px';
      try {
        const win = iframe.contentWindow!;
        const box = iframe.contentDocument!.querySelector('bento-box')!;
        if (define) {
          await whenAllDefined(win, ['bento-box', 'catalog-section']);
          const sections = () => [
            ...box.shadowRoot!.querySelectorAll<HTMLElement & { state: string }>(
              '.bs-results--block',
            ),
          ];
          const deadline = Date.now() + 4000;
          while (
            !(sections().length === 3 && sections().every((s) => s.state === 'ready')) &&
            Date.now() < deadline
          )
            await new Promise((r) => setTimeout(r, 50));
          expect(sections().map((s) => s.localName)).to.deep.equal([
            'catalog-section',
            'articles-section',
            'libguides-section',
          ]);
          expect(sections().map((s) => s.state)).to.deep.equal(['ready', 'ready', 'ready']);
          for (const s of sections())
            expect(
              s.shadowRoot!.querySelectorAll(
                '.bs-results--list > li:not(.bs-results--placeholder)',
              ),
            ).to.have.length(3);
        } else {
          expect(win.customElements.get('bento-box')).to.equal(undefined);
        }
        await new Promise((r) => requestAnimationFrame(r));
        expect(errors).to.deep.equal([]);
        return box.getBoundingClientRect().height;
      } finally {
        iframe.remove();
      }
    }

    for (const width of [390, 1280]) {
      it(`reserves the loaded results' height before the script runs (${width}px)`, async () => {
        const reserved = await height(width, false);
        const loaded = await height(width, true);
        // At most 3px over some 2,300: the reserved placeholders and the loaded lists can round
        // to a 2px difference (subpixel line boxes; 2.2px in WebKit on Linux), which is no
        // visible shift. A missing reservation is a whole result list, far more; Lighthouse's
        // CLS <= 0.05 is the real gate.
        expect(Math.abs(loaded - reserved), `${reserved} reserved, ${loaded} loaded`).to.be.at.most(
          3,
        );
      });
    }
  });

  it('withCdnBase replaces every {{CDN}} token and leaves the original untouched', () => {
    const p = withCdnBase(presets[0]!, 'https://example.test/cdn/');
    const all = Object.values(p.files)
      .map((f) => f.content)
      .join('\n');
    expect(all).to.not.include('{{CDN}}');
    expect(all).to.include('https://example.test/cdn/site-page.js');
    expect(presets[0]!.files['index.html']!.content).to.include('{{CDN}}site-page.js');
  });

  it("analytics logs the components' events, with no analytics element and nothing sent", async () => {
    const p = presets.find((x) => x.id === 'analytics')!;
    const html = p.files['index.html']!.content;
    expect(html).to.not.match(/<(site|uvalib)-analytics[\s>]/);
    const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
    try {
      const win = iframe.contentWindow!;
      const doc = iframe.contentDocument!;
      await whenAllDefined(win, ['site-page', 'site-header', 'bento-box', 'catalog-section']);
      const log = doc.querySelector('#event-log')!;
      const lines = () => [...log.children].map((li) => li.textContent!);
      const deadline = Date.now() + 4000;
      while (lines().filter((l) => l.startsWith('uvalib-analytics-search')).length < 3) {
        if (Date.now() > deadline) break;
        await new Promise((r) => setTimeout(r, 50));
      }
      const searches = lines().filter((l) => l.startsWith('uvalib-analytics-search'));
      expect(searches, lines().join('\n')).to.have.length(3);
      for (const name of ['Virgo catalog', 'Virgo articles', 'Subject guides'])
        expect(searches.some((l) => l.includes(`"searchCategory":"${name}"`))).to.equal(true);
      expect(doc.querySelector('script[src*="matomo"]')).to.equal(null);
      expect((win as unknown as { _paq?: unknown })._paq).to.equal(undefined);
      expect(errors).to.deep.equal([]);
    } finally {
      iframe.remove();
    }
  });

  describe('slides', () => {
    it('decks are pages of their own: no site-page.js, and the QR code scales with the slide', () => {
      for (const id of ['slides', 'slides-stage']) {
        const html = presets.find((x) => x.id === id)!.files['index.html']!.content;
        expect(html, id).to.not.include('site-page.js');
        expect(html, id).to.include('uvalib-slides.js');
        expect(html, id).to.match(/<uvalib-qr[^>]*\ssize="[\d.]+em"/);
      }
    });

    it('presents the deck: one slide, keys move, the QR code on the last; axe passes', async function () {
      // A full deck from dist-cdn, keys and axe: about 3.2s in WebKit on its own, over 5s with
      // all three engines running at once.
      this.timeout(15000);
      const p = presets.find((x) => x.id === 'slides')!;
      const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
      try {
        const win = iframe.contentWindow!;
        const doc = iframe.contentDocument!;
        await whenAllDefined(win, ['uvalib-slides', 'uvalib-qr']);
        type Deck = HTMLElement & {
          index: number;
          slides: HTMLElement[];
          goTo(i: number): Promise<void>;
        };
        const deck = doc.querySelector('uvalib-slides') as Deck;
        const visible = () =>
          deck.slides.filter((s) => win.getComputedStyle(s).display !== 'none').map((s) => s.id);
        expect(visible()).to.deep.equal(['title']);
        expect(win.getComputedStyle(deck.slides[0]!).backgroundColor).to.equal('rgb(35, 45, 75)');
        await auditPage(doc);
        for (let i = 1; i < deck.slides.length; i++) {
          await deck.goTo(i);
          await auditPage(doc);
        }
        expect(visible()).to.deep.equal(['thanks']);
        expect(deck.slides.at(-1)!.querySelector('uvalib-qr')).to.not.equal(null);
        expect(errors).to.deep.equal([]);
      } finally {
        iframe.remove();
      }
    });

    it('fits every slide of the decks on the 1920×1080 stage (issue #47); axe passes on the layouts', async function () {
      this.timeout(30000);
      for (const id of ['slides', 'slides-layouts']) {
        const p = presets.find((x) => x.id === id)!;
        const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
        iframe.style.cssText = 'width: 1920px; height: 1080px; border: 0';
        try {
          const win = iframe.contentWindow!;
          const doc = iframe.contentDocument!;
          await whenAllDefined(win, ['uvalib-slides']);
          type Deck = HTMLElement & { slides: HTMLElement[]; goTo(i: number): Promise<void> };
          const deck = doc.querySelector('uvalib-slides') as Deck;
          for (let i = 0; i < deck.slides.length; i++) {
            await deck.goTo(i);
            const s = deck.slides[i]!;
            expect(s.getBoundingClientRect().width, `${id} ${s.id}`).to.equal(1920);
            expect(s.scrollHeight, `${id} ${s.id}`).to.be.at.most(s.clientHeight);
            expect(s.scrollWidth, `${id} ${s.id}`).to.be.at.most(s.clientWidth);
            if (id === 'slides-layouts') await auditPage(doc);
          }
          expect(errors).to.deep.equal([]);
        } finally {
          iframe.remove();
        }
      }
    });

    it('the README documents the reader-view snippet', async () => {
      const readme = await (await fetch('/README.md')).text();
      expect(readme).to.include(`<script>${SLIDES_VIEW_SNIPPET}</script>`);
    });
  });

  for (const p of examples) {
    describe(p.id, () => {
      it('loads components through {{CDN}} and never from the internal CDN', () => {
        const all = Object.values(p.files)
          .map((f) => f.content)
          .join('\n');
        expect(p.files['index.html']!.content).to.include('<script type="module" src="{{CDN}}');
        expect(all).to.not.include('unpkg.internal');
        expect(p.title).to.not.equal('');
        expect(p.description).to.not.equal('');
      });

      it('renders against dist-cdn with defined components, one main and no errors', async () => {
        const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
        try {
          const win = iframe.contentWindow!;
          const doc = iframe.contentDocument!;
          const tags = new Set(
            [...doc.querySelectorAll('*')].map((e) => e.localName).filter((n) => n.includes('-')),
          );
          expect(tags.size).to.be.greaterThan(0);
          await whenAllDefined(win, tags);
          for (const t of tags) {
            expect(doc.querySelector(`${t}:not(:defined)`), `${t} defined`).to.equal(null);
          }
          // A slide deck is a page of its own, with no <site-page> (no header or footer).
          await (
            doc.querySelector('site-page') as unknown as { updateComplete: Promise<unknown> } | null
          )?.updateComplete;
          await new Promise((r) => setTimeout(r, 300)); // header and footer render asynchronously
          expect(countMain(doc)).to.equal(1);
          expect(errors).to.deep.equal([]);
        } finally {
          iframe.remove();
        }
      });
    });
  }

  it('results-toolbar filters, counts, shows the empty state and loading, and passes axe', async () => {
    const p = presets.find((x) => x.id === 'results-toolbar')!;
    const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
    iframe.style.width = '1000px';
    iframe.style.height = '900px';
    try {
      const win = iframe.contentWindow!;
      const doc = iframe.contentDocument!;
      await whenAllDefined(win, ['site-page', 'uvalib-tag-list', 'uvalib-results-count']);
      await new Promise((r) => setTimeout(r, 100));
      const count = doc.querySelector('uvalib-results-count')!;
      const text = () => count.shadowRoot!.querySelector('.text')!.textContent;
      expect(text()).to.equal('Showing all 6 shoots');
      const filter = doc.querySelector<HTMLInputElement>('#filter')!;
      filter.value = 'snow';
      filter.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 50));
      expect(text()).to.equal('Showing 1 of 6 shoots');
      expect(doc.querySelector<HTMLElement>('#empty')!.hidden).to.equal(true);
      expect(win.getComputedStyle(doc.querySelector('#empty')!).display).to.equal('none');
      filter.value = 'nothing like this';
      filter.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 50));
      expect(doc.querySelector<HTMLElement>('#empty')!.hidden).to.equal(false);
      expect(win.getComputedStyle(doc.querySelector('#empty')!).display).to.equal('flex');
      expect(text()).to.equal('No shoots');
      await auditPage(doc);
      doc.querySelector<HTMLButtonElement>('#clear')!.click();
      await new Promise((r) => setTimeout(r, 50));
      expect(text()).to.equal('Showing all 6 shoots');
      expect(doc.activeElement === filter).to.equal(true);
      doc.querySelector<HTMLButtonElement>('#reload')!.click();
      expect(doc.querySelector('#results')!.getAttribute('aria-busy')).to.equal('true');
      expect(doc.querySelector<HTMLElement>('#loading')!.hidden).to.equal(false);
      await auditPage(doc);
      const tags = doc.querySelector('uvalib-tag-list')!;
      expect(tags.shadowRoot!.querySelector('button.toggle')!.textContent).to.include('Show all 8');
      expect(countMain(doc)).to.equal(1);
      expect(errors).to.deep.equal([]);
    } finally {
      iframe.remove();
    }
  }).timeout(15000);

  it('results-list hides rows that do not match, marks the word, and passes axe', async () => {
    const p = presets.find((x) => x.id === 'results-list')!;
    const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
    iframe.style.width = '1000px';
    iframe.style.height = '900px';
    try {
      const win = iframe.contentWindow!;
      const doc = iframe.contentDocument!;
      await whenAllDefined(win, ['site-page', 'uvalib-results-count']);
      await new Promise((r) => setTimeout(r, 100));
      const rows = [...doc.querySelectorAll<HTMLElement>('.uvalib-result')];
      expect(rows.length).to.equal(120);
      expect(doc.querySelectorAll('ul.uvalib-result-list').length).to.equal(10);
      expect(win.getComputedStyle(rows[0]!).contentVisibility).to.equal('auto');
      for (const r of rows.slice(0, 3))
        expect(r.querySelectorAll('.uvalib-result__title a').length).to.equal(1);
      const filter = doc.querySelector<HTMLInputElement>('#filter')!;
      filter.value = 'lights';
      filter.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 50));
      const shown = rows.filter((r) => win.getComputedStyle(r).display !== 'none');
      expect(shown.length).to.be.greaterThan(0);
      expect(shown.length).to.be.below(120);
      for (const r of shown) {
        const m = r.querySelector('.uvalib-result__snippet mark')!;
        expect(m.textContent!.toLowerCase()).to.equal('lights');
        expect(win.getComputedStyle(m).fontWeight).to.equal('700');
      }
      const count = doc.querySelector('uvalib-results-count')!;
      expect(count.shadowRoot!.querySelector('.text')!.textContent).to.equal(
        `Showing ${shown.length} of 120 reports`,
      );
      await auditPage(doc);
      filter.value = 'nothing like this';
      filter.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 50));
      expect(win.getComputedStyle(doc.querySelector('#empty')!).display).to.equal('flex');
      expect([...doc.querySelectorAll('.year')].every((y) => (y as HTMLElement).hidden)).to.equal(
        true,
      );
      expect(countMain(doc)).to.equal(1);
      expect(errors).to.deep.equal([]);
    } finally {
      iframe.remove();
    }
  }).timeout(15000);

  it('tables: holdings, a striped schedule and a scrolling wide table fit a phone and pass axe', async () => {
    const p = presets.find((x) => x.id === 'tables')!;
    const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
    iframe.style.width = '320px';
    iframe.style.height = '900px';
    try {
      const win = iframe.contentWindow!;
      const doc = iframe.contentDocument!;
      await whenAllDefined(win, ['site-page']);
      await new Promise((r) => setTimeout(r, 100));
      expect(doc.querySelectorAll('table.uvalib-table').length).to.equal(4);
      for (const t of doc.querySelectorAll('table'))
        expect(t.querySelector('caption')!.textContent!.trim()).to.not.equal('');
      // Nothing scrolls the page sideways: the long barcode wraps, the wide table scrolls inside.
      expect(doc.documentElement.scrollWidth).to.be.at.most(win.innerWidth);
      const scroller = doc.querySelector<HTMLElement>('.uvalib-table-scroll')!;
      expect(scroller.scrollWidth).to.be.greaterThan(scroller.clientWidth);
      expect(scroller.tabIndex).to.equal(0);
      await auditPage(doc);
      expect(countMain(doc)).to.equal(1);
      expect(errors).to.deep.equal([]);
    } finally {
      iframe.remove();
    }
  }).timeout(15000);

  it('edition: the text fits a phone, the line toggle works, a page image opens, and axe passes', async () => {
    const p = presets.find((x) => x.id === 'edition')!;
    const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
    iframe.style.width = '320px';
    iframe.style.height = '900px';
    try {
      const win = iframe.contentWindow!;
      const doc = iframe.contentDocument!;
      await whenAllDefined(win, ['site-page', 'uvalib-lightbox']);
      await new Promise((r) => setTimeout(r, 100));
      doc.addEventListener('click', (e) => {
        if ((e.target as Element).closest('a')) e.preventDefault();
      });
      expect(win.getComputedStyle(doc.querySelector('br.lb')!).display).to.equal('none');
      doc.querySelector<HTMLInputElement>('.uvalib-edition__lines input')!.click();
      expect(win.getComputedStyle(doc.querySelector('br.lb')!).display).to.equal('inline');
      expect(doc.documentElement.scrollWidth).to.be.at.most(win.innerWidth);
      await auditPage(doc);
      const box = doc.querySelector('uvalib-lightbox') as HTMLElement & {
        updateComplete: Promise<unknown>;
      };
      doc.querySelector<HTMLElement>('a.pb-image')!.click();
      await box.updateComplete;
      expect((box.shadowRoot ?? box).querySelector('dialog')!.open).to.equal(true);
      expect(countMain(doc)).to.equal(1);
      expect(errors).to.deep.equal([]);
    } finally {
      iframe.remove();
    }
  }).timeout(15000);

  it('pagefind-search searches the demo index and passes axe', async () => {
    const p = presets.find((x) => x.id === 'pagefind-search')!;
    const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
    try {
      const win = iframe.contentWindow!;
      const doc = iframe.contentDocument!;
      await whenAllDefined(win, ['site-page', 'uvalib-pagefind-search']);
      const el = doc.querySelector('uvalib-pagefind-search') as HTMLElement & {
        ready: Promise<unknown>;
      };
      await el.ready;
      const input = doc.querySelector<HTMLInputElement>('.pagefind-ui__search-input')!;
      expect(input.labels?.[0]?.textContent).to.equal('Search all texts');
      const settled = new Promise((r) => el.addEventListener('search-results', r, { once: true }));
      input.value = 'virginia';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await settled;
      expect(doc.querySelectorAll('.pagefind-ui__results > li').length).to.equal(3);
      expect(doc.querySelector('[role="status"]')!.textContent).to.equal('7 results for virginia');
      await auditPage(doc);
      expect(errors).to.deep.equal([]);
    } finally {
      iframe.remove();
    }
  }).timeout(15000);

  for (const [id, tag, rows] of [
    ['todays-hours', 'site-hours-section', 'dt.location'],
    ['weekly-hours', 'library-weekly-hours', 'tbody tr'],
  ] as const) {
    it(`${id} loads the published library-list snapshot and shows hours`, async () => {
      const p = presets.find((x) => x.id === id)!;
      const { iframe, errors } = await mount(previewSource(withCdnBase(p, '/dist-site/cdn/')));
      try {
        const win = iframe.contentWindow!;
        const doc = iframe.contentDocument!;
        await whenAllDefined(win, [tag]);
        const el = doc.querySelector(tag) as HTMLElement & { state: string };
        const deadline = Date.now() + 4000;
        while (el.state !== 'ready' && Date.now() < deadline) {
          await new Promise((r) => setTimeout(r, 50));
        }
        expect(el.state).to.equal('ready');
        expect((el.shadowRoot ?? el).querySelectorAll(rows).length).to.be.greaterThan(0);
        expect(errors).to.deep.equal([]);
      } finally {
        iframe.remove();
      }
    });
  }
});
