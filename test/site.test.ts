import { expect } from '@open-wc/testing';
import { emulateMedia } from '@web/test-runner-commands';
import { expectNoPageAxeViolations } from './helpers/axe.js';
import { contrast, rgb, type Colors } from './helpers/scheme-colors.js';
import { editor, siteColors } from './helpers/site-colors.js';
import {
  COLOR_SCHEME_SNIPPET,
  examples,
  GROUPS,
  withCdnBase,
  type Preset,
} from '../site/src/presets.js';
import { decode, encode } from '../site/src/share.js';
import { bombHash, deflateToBase64Url, toBase64Url } from './helpers/share-payloads.js';

// Runs against the built site (`pnpm build:site --base /dist-site/`, part of `pnpm test`).
// Previews run on the unpkg.com sandbox origin, so nothing here waits on them: the
// assertions read the IDE's config and the site's own chrome only.
const SITE = '/dist-site/';

type Ide = HTMLElement & {
  config?: { files?: Record<string, { content?: string }> };
  sandboxBaseUrl?: string;
};

async function until(check: () => boolean, what: string, ms = 5000): Promise<void> {
  const end = Date.now() + ms;
  while (!check()) {
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 25));
  }
}

const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

// Each describe shares one loaded page where it can: the page starts playground-elements'
// TypeScript worker, which is heavy enough to slow test files running alongside.
let iframe: HTMLIFrameElement | undefined;

/**
 * Load `page` (relative to the site, with any hash) and wait until the document at
 * `landing` (a pathname; by default the page's own) has parsed and the catalog is ready.
 */
async function open(
  page: string,
  landing = new URL(SITE + page, location.href).pathname,
): Promise<{ win: Window; doc: Document }> {
  iframe?.remove();
  iframe = document.createElement('iframe');
  iframe.style.cssText = 'width:1200px;height:900px;border:0';
  document.body.append(iframe);
  iframe.src = new URL(SITE + page, location.href).href;
  // Not the iframe's load event: that also waits for the IDE's unpkg.com sandbox frame,
  // and these tests must not depend on unpkg being reachable.
  await until(() => {
    const doc = iframe!.contentDocument;
    return (
      doc !== null &&
      doc.URL !== 'about:blank' &&
      new URL(doc.URL).pathname === landing &&
      doc.readyState !== 'loading'
    );
  }, `${landing} parsed`);
  const win = iframe.contentWindow!;
  await until(() => !!win.document.querySelector('#catalog[data-ready]'), 'catalog ready');
  return { win, doc: iframe.contentDocument! };
}

/**
 * Resize the page's frame and wait for the page itself to lay out at the new width (its own
 * animation frames: WebKit updates a frame's media queries a frame or more after the parent).
 */
async function resizeFrame(width: number): Promise<void> {
  iframe!.style.width = `${width}px`;
  await frame();
  const win = iframe!.contentWindow!;
  await until(() => win.innerWidth === width, `the frame at ${width}px`);
  await new Promise((r) => win.requestAnimationFrame(() => win.requestAnimationFrame(r)));
}

async function atWidth(width: number, run: () => Promise<void>) {
  await resizeFrame(width);
  try {
    await run();
  } finally {
    await resizeFrame(1200);
  }
}

// axe flags two rules inside playground-elements' own CodeMirror editor, which offers no
// hook for them: aria-input-field-name (.cm-content) and scrollable-region-focusable
// (.cm-scroller). Only that third-party subtree is excluded; the site chrome is audited.
const AXE_SCOPE = { exclude: [['playground-ide']] };

/** Choose Light, Dark or System with the header's Theme control, and wait for it to apply. */
async function chooseScheme(doc: Document, scheme: 'light' | 'dark' | 'system') {
  const header = doc.querySelector('site-page')!.shadowRoot!.querySelector('site-header')!;
  header
    .shadowRoot!.querySelector<HTMLInputElement>(`fieldset.color-scheme input[value="${scheme}"]`)!
    .click();
  await until(
    () => doc.documentElement.dataset.uvaColorScheme === scheme,
    `data-uva-color-scheme="${scheme}"`,
  );
  await frame();
}

// The page's colours before dark mode (measured on the site without it). Light keeps them;
// only the body background is now the surface token's white instead of transparent (over the
// white canvas, the same on screen).
const LIGHT: Colors = {
  'body color': 'rgb(43, 43, 43)',
  'body background-color': 'rgb(255, 255, 255)',
  'heading color': 'rgb(43, 43, 43)',
  'description color': 'rgb(79, 87, 97)',
  'status color': 'rgb(79, 87, 97)',
  'button color': 'rgb(43, 43, 43)',
  'button background-color': 'rgb(255, 255, 255)',
  'button border-top-color': 'rgb(208, 212, 218)',
  'site link color': 'rgb(0, 86, 121)',
  'ide border-top-color': 'rgb(208, 212, 218)',
  'tab bar background-color': 'rgb(234, 234, 234)',
  'tab color': 'rgb(0, 0, 0)',
  'active tab color': 'rgb(11, 92, 173)',
  'active tab background-color': 'rgba(0, 0, 0, 0)',
  'editor color': 'rgb(0, 0, 0)',
  'editor background-color': 'rgb(255, 255, 255)',
  'gutter background-color': 'rgb(255, 255, 255)',
  'line number color': 'rgb(118, 118, 118)',
  'preview toolbar color': 'rgb(68, 68, 68)',
  'preview toolbar background-color': 'rgb(255, 255, 255)',
};

// Dark: the role tokens' dark values (README "Dark mode") and the site's editor theme.
const DARK: Colors = {
  'body color': rgb('#e8e8e8'),
  'body background-color': rgb('#10172b'),
  'heading color': rgb('#e8e8e8'),
  'description color': rgb('#adadad'),
  'status color': rgb('#adadad'),
  'button color': rgb('#e8e8e8'),
  'button background-color': rgb('#232d4b'),
  'button border-top-color': rgb('#7a84a0'),
  'site link color': rgb('#91d8f2'),
  'ide border-top-color': rgb('#7a84a0'),
  'tab bar background-color': rgb('#232d4b'),
  'tab color': rgb('#e8e8e8'),
  'active tab color': rgb('#87b9d9'),
  'active tab background-color': rgb('#131a2f'),
  'editor color': rgb('#e8e8e8'),
  'editor background-color': rgb('#131a2f'),
  'gutter background-color': rgb('#131a2f'),
  'line number color': rgb('#8e98b0'),
  'preview toolbar color': rgb('#e8e8e8'),
  'preview toolbar background-color': rgb('#232d4b'),
};

/** The editor's text colours (`--playground-code-<name>`) the dark theme sets. */
const CODE_COLORS = [
  'default-color',
  'variable-color',
  'keyword-color',
  'atom-color',
  'number-color',
  'property-color',
  'type-color',
  'def-color',
  'operator-color',
  'variable-2-color',
  'variable-3-color',
  'comment-color',
  'string-color',
  'string-2-color',
  'meta-color',
  'qualifier-color',
  'builtin-color',
  'tag-color',
  'attribute-color',
  'linenumber-color',
];

const indexHtml = (ide: Ide) => ide.config?.files?.['index.html']?.content;
const expected = (win: Window, p: Preset) =>
  withCdnBase(p, new URL('cdn/', win.location.href).href).files['index.html']!.content;
const byId = (id: string) => examples.find((p) => p.id === id)!;

/** Every element matching `selector` in `root` and its open shadow roots. */
function deepAll(root: Document | ShadowRoot, selector: string): Element[] {
  const found = [...root.querySelectorAll(selector)];
  for (const el of root.querySelectorAll('*')) {
    if (el.shadowRoot) found.push(...deepAll(el.shadowRoot, selector));
  }
  return found;
}

/** The rendered <site-header> inside the page's <site-page> (shadow mode). */
function siteHeader(doc: Document): ShadowRoot | null | undefined {
  return doc.querySelector('site-page')?.shadowRoot?.querySelector('site-header')?.shadowRoot;
}

const click = (doc: Document, selector: string) =>
  doc.querySelector<HTMLElement>(selector)!.click();
const browse = (doc: Document, id = 'all') => click(doc, `.example a[href="#${id}"]`);
const linkTo = (doc: Document, id: string) =>
  doc.querySelector<HTMLAnchorElement>(`#catalog a[href="#${id}"]`)!;

async function chromeReady(doc: Document): Promise<void> {
  await until(
    () => siteHeader(doc)?.querySelector('nav[aria-label="Web components"] a') != null,
    'site links',
  );
}

type Nav = { currentEntry: { index: number }; entries(): { url: string | null }[] };
/**
 * The page's own session history (the Navigation API): history.length is the joint history,
 * which also counts entries the cross-origin preview iframe adds. The current entry's index
 * is used, not the entry count, since a new entry drops forward entries.
 */
const navigationOf = (win: Window) => (win as Window & { navigation: Nav }).navigation;

function choose(doc: Document, p: Preset) {
  if (doc.querySelector<HTMLElement>('#catalog')!.hidden) browse(doc);
  linkTo(doc, p.id).click();
}

async function expectShowing(win: Window, doc: Document, p: Preset) {
  const ide = doc.querySelector<Ide>('playground-ide')!;
  await until(() => indexHtml(ide) === expected(win, p), `${p.id} files`);
  expect(doc.querySelector('#example-title')!.textContent!.trim()).to.equal(p.title);
  expect(doc.querySelector('#example-description')!.textContent!.trim()).to.equal(p.description);
  expect(doc.querySelector<HTMLElement>('#catalog')!.hidden).to.equal(true);
  expect(doc.querySelector<HTMLElement>('.example')!.hidden).to.equal(false);
  expect(doc.title).to.include(p.title);
  // Only ever one IDE: switching examples reuses it.
  expect(deepAll(doc, 'playground-ide').length).to.equal(1);
}

describe('examples page', function () {
  this.timeout(20000); // the full site page: the playground-elements bundle and its IDE
  let win: Window;
  let doc: Document;
  let ide: Ide;
  before(async () => {
    ({ win, doc } = await open('index.html'));
    ide = doc.querySelector<Ide>('playground-ide')!;
    await chromeReady(doc);
  });
  after(() => iframe?.remove());

  it('has the site chrome, with Examples current, Test results and README, and no footer', () => {
    // One <main>, the one site-page renders; the page has no chrome of its own.
    expect(deepAll(doc, 'main').length).to.equal(1);
    expect(doc.querySelectorAll('main, header, .skip-link').length).to.equal(0);
    const header = siteHeader(doc)!;
    for (const selector of ['nav.inline', '[popover] nav.menu']) {
      const links = [...header.querySelectorAll<HTMLAnchorElement>(`${selector} a`)];
      expect(
        links.map((a) => a.textContent!.trim()),
        selector,
      ).to.deep.equal(['Examples', 'Test results', 'README']);
      expect(links[0]!.getAttribute('aria-current')).to.equal('page');
      expect(links[1]!.getAttribute('href')).to.equal('./report/');
      expect(links[2]!.href).to.equal('https://github.com/uvalib/reusable-web-library#readme');
    }
    expect(header.querySelector('nav[aria-label="Utility"]')).to.equal(null);
    // The example's heading lands in that single <main>.
    let top: Element = doc.querySelector('h1')!;
    while (top.parentElement?.localName !== 'site-page') top = top.parentElement!;
    expect(top.assignedSlot?.closest('main')).to.not.equal(null);
    // A tool page: site-page no-footer.
    const footer = doc.querySelector('site-page')!.shadowRoot!.querySelector('site-footer')!;
    expect(getComputedStyle(footer).display).to.equal('none');
  });

  it('starts with a searchable catalog and loads the IDE on demand', async () => {
    expect(win.customElements.get('playground-ide')).to.equal(undefined);
    expect(siteHeader(doc)!.querySelector('site-main-nav')).to.equal(null);
    expect(win.location.hash).to.equal('');
    const search = doc.querySelector('input')!;
    const category = doc.querySelector('select')!;
    const find = (value: string) => {
      search.value = value;
      search.dispatchEvent(new Event('input'));
    };
    find('UVALIB-FLOORPLAN Shannon');
    expect(linkTo(doc, 'floorplan-libcal-shannon').checkVisibility()).to.equal(true);
    category.value = 'Alerts';
    category.dispatchEvent(new Event('change'));
    expect(doc.querySelector('#catalog [role=status]')!.textContent).to.include('No matches');
    click(doc, '#catalog button');
    expect(doc.activeElement).to.equal(search);
    expect(doc.querySelectorAll('#catalog li:not([hidden])').length).to.equal(examples.length);
    choose(doc, examples[0]!);
    await expectShowing(win, doc, examples[0]!);
  });

  it('keeps one full-width editor, Reset and Copy link', () => {
    expect(deepAll(doc, 'playground-ide').length).to.equal(1);
    const main = doc.querySelector('site-page')!.shadowRoot!.querySelector('main')!;
    const cs = getComputedStyle(main);
    const content = main.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    expect(ide.getBoundingClientRect().width).to.be.closeTo(content, 1);
    for (const attr of ['resizable', 'line-numbers', 'editable-file-system']) {
      expect(ide.hasAttribute(attr), attr).to.equal(true);
    }
    expect(ide.hasAttribute('sandbox-base-url')).to.equal(false);
    expect(ide.sandboxBaseUrl).to.match(/^https:\/\/unpkg\.com\/playground-elements@/);
    expect(doc.querySelector('button#copy-link')?.textContent).to.match(/copy link/i);
    expect(doc.querySelector('button#reset')?.textContent).to.match(/reset/i);
  });

  it('sizes the IDE from its measured top (--ide-top)', async () => {
    const top = () => Math.round(ide.getBoundingClientRect().top + win.scrollY);
    await until(
      () => doc.documentElement.style.getPropertyValue('--ide-top') === `${top()}px`,
      '--ide-top set to the IDE top',
    );
    const rem = parseFloat(getComputedStyle(doc.documentElement).fontSize);
    const height = ide.getBoundingClientRect().height;
    expect(height).to.be.closeTo(Math.max(28 * rem, win.innerHeight - top() - 1.5 * rem), 1);
  });

  it('every catalog link opens the correct files and moves focus to the title', async () => {
    // Follow every href, using native hash changes for the bulk of the fixtures.
    // WebKit rate-limits pushState calls across all frames in the test runner.
    browse(doc);
    const nav = navigationOf(win);
    const before = nav.currentEntry.index;
    for (const [index, p] of [...examples].reverse().entries()) {
      const link = linkTo(doc, p.id);
      if (index === 0) link.click();
      else win.location.hash = link.hash;
      await expectShowing(win, doc, p);
      if (index === 0) expect(nav.currentEntry.index).to.equal(before + 1);
      expect(win.location.hash).to.equal(`#${p.id}`);
      const deck = p.files['index.html']!.content.includes('uvalib-slides.js');
      const entry = deck ? 'cdn/uvalib-slides.js' : 'cdn/site-page.js';
      expect(indexHtml(ide)).to.include(new URL(entry, win.location.href).href);
      if (deck) expect(indexHtml(ide)).to.not.include('site-page.js');
      expect(doc.activeElement).to.equal(doc.querySelector('#example-title'));
    }
    expect(doc.querySelector('playground-ide')).to.equal(ide);
  });

  it('a modified click (new tab) is left to the browser', async () => {
    const p = byId('alerts');
    const link = linkTo(doc, p.id);
    let prevented: boolean | undefined;
    const spy = (e: Event) => (prevented = e.defaultPrevented);
    win.addEventListener('click', spy);
    // Stop the browser from opening a tab: a capturing listener on the target's window would
    // also run first, so cancel it after the page's own listeners, on the window, last.
    const stop = (e: Event) => e.preventDefault();
    try {
      const before = win.location.hash;
      win.addEventListener('click', stop);
      link.dispatchEvent(
        new MouseEvent('click', { bubbles: true, composed: true, cancelable: true, ctrlKey: true }),
      );
      expect(prevented).to.equal(false);
      expect(win.location.hash).to.equal(before);
    } finally {
      win.removeEventListener('click', spy);
      win.removeEventListener('click', stop);
    }
  });

  it('back and forward move between the chosen examples', async () => {
    ({ win, doc } = await open('index.html'));
    ide = doc.querySelector<Ide>('playground-ide')!;
    await chromeReady(doc);
    const [a, b] = [byId('weekly-hours'), byId('alerts')];
    for (const p of [a, b]) {
      choose(doc, p);
      await expectShowing(win, doc, p);
    }
    win.history.back();
    await until(() => win.location.hash === '#all', 'back to catalog');
    win.history.back();
    await until(() => win.location.hash === `#${a.id}`, 'back');
    await expectShowing(win, doc, a);
    win.history.forward();
    await until(() => win.location.hash === '#all', 'forward to catalog');
    win.history.forward();
    await until(() => win.location.hash === `#${b.id}`, 'forward');
    await expectShowing(win, doc, b);
  });

  it('"Copy link" writes the current files into the URL hash', async () => {
    const current = indexHtml(ide);
    doc.querySelector<HTMLButtonElement>('#copy-link')!.click();
    await until(() => win.location.hash.startsWith('#files='), 'hash');
    const files = await decode(win.location.hash.slice('#files='.length));
    expect(files['index.html']!.content).to.equal(current);
    await until(
      () => doc.querySelector('.copy [role="status"]')!.textContent!.trim() !== '',
      'status',
    );
  });

  it('"Reset" restores the current example and its #id', async () => {
    choose(doc, byId('theming'));
    await expectShowing(win, doc, byId('theming'));
    ide.config = { files: { 'index.html': { content: '<p>edited</p>' } } };
    await until(() => indexHtml(ide) === '<p>edited</p>', 'edited files');
    doc.querySelector<HTMLButtonElement>('#copy-link')!.click();
    await until(() => win.location.hash.startsWith('#files='), 'share hash');
    doc.querySelector<HTMLButtonElement>('#reset')!.click();
    await expectShowing(win, doc, byId('theming'));
    expect(win.location.hash).to.equal('#theming');
  });

  for (const width of [1280, 390]) {
    for (const scheme of ['light', 'dark'] as const) {
      it(`has no axe violations at ${width}px in ${scheme}, catalog and editor`, async () => {
        await atWidth(width, async () => {
          await chooseScheme(doc, scheme);
          try {
            await expectNoPageAxeViolations(doc, AXE_SCOPE);
            browse(doc);
            await expectNoPageAxeViolations(doc, AXE_SCOPE);
            linkTo(doc, 'mcp').click();
            await expectNoPageAxeViolations(doc, AXE_SCOPE);
            linkTo(doc, 'tabs').click();
            await expectShowing(win, doc, byId('tabs'));
          } finally {
            await chooseScheme(doc, 'system');
          }
        });
      });
    }
  }

  describe('at 390px', () => {
    it('opens the MCP collection directly and restores a filtered list', async () => {
      ({ win, doc } = await open('index.html#mcp'));
      ide = doc.querySelector<Ide>('playground-ide')!;
      await chromeReady(doc);
      await resizeFrame(390);
      expect(doc.querySelectorAll('#catalog li:not([hidden])').length).to.equal(9);
      expect(doc.documentElement.scrollWidth).to.be.at.most(390);
      const search = doc.querySelector('input')!;
      const app = doc.querySelector<HTMLSelectElement>('select[aria-label="MCP App"]')!;
      app.value = 'Busy Now';
      app.dispatchEvent(new Event('change'));
      expect(doc.querySelectorAll('.apps li:not([hidden])').length).to.equal(3);
      click(doc, '#catalog button');
      search.value = 'My Account';
      search.dispatchEvent(new Event('input'));
      expect(doc.querySelectorAll('#catalog li:not([hidden])').length).to.equal(4);
      linkTo(doc, 'confirm-list').click();
      await expectShowing(win, doc, byId('confirm-list'));
      browse(doc, 'mcp');
      expect(search.value).to.equal('My Account');
      expect(doc.activeElement).to.equal(search);
      linkTo(doc, 'all').click();
      expect(search.value).to.equal('');
      await resizeFrame(1200);
    });

    it('fits a 390px viewport without horizontal scrolling', async () => {
      await atWidth(390, async () => {
        expect(doc.documentElement.scrollWidth).to.be.at.most(390);
      });
    });
  });

  describe('dark mode', () => {
    // An example with two files, so the IDE shows an active and an inactive tab.
    before(async () => {
      choose(doc, byId('dark-mode'));
      await expectShowing(win, doc, byId('dark-mode'));
    });
    afterEach(async () => {
      await chooseScheme(doc, 'system');
      await emulateMedia({ colorScheme: 'light' });
    });

    it('has the Light / Dark / System control on the utility row', () => {
      const control = siteHeader(doc)!.querySelector('.utility-row > fieldset.color-scheme')!;
      expect(control).to.not.equal(null);
      expect(control.checkVisibility()).to.equal(true);
      expect(
        [...control.querySelectorAll<HTMLInputElement>('input[type="radio"]')].map((i) => i.value),
      ).to.deep.equal(['light', 'dark', 'system']);
    });

    it('Light keeps the colours the page had before dark mode', async () => {
      await chooseScheme(doc, 'light');
      expect(siteColors(doc)).to.deep.equal(LIGHT);
    });

    it('Dark makes the page, its controls and the editor dark, with the palette values', async () => {
      await chooseScheme(doc, 'dark');
      expect(siteColors(doc)).to.deep.equal(DARK);
    });

    it('System follows the OS setting', async () => {
      await chooseScheme(doc, 'system');
      await emulateMedia({ colorScheme: 'dark' });
      await until(
        () => siteColors(doc)['body background-color'] === DARK['body background-color'],
        'dark',
      );
      expect(siteColors(doc)).to.deep.equal(DARK);
      await emulateMedia({ colorScheme: 'light' });
      await until(
        () => siteColors(doc)['body background-color'] === LIGHT['body background-color'],
        'light',
      );
      expect(siteColors(doc)).to.deep.equal(LIGHT);
    });

    it('the dark editor theme gives every code colour 4.5:1 on the code background', async () => {
      await chooseScheme(doc, 'dark');
      const cs = getComputedStyle(ide);
      const background = rgb(cs.getPropertyValue('--playground-code-background').trim());
      const names = [...CODE_COLORS];
      for (const name of names) {
        const value = cs.getPropertyValue(`--playground-code-${name}`).trim();
        expect(value, name).to.match(/^#[0-9a-f]{6}$/);
        expect(contrast(rgb(value), background), name).to.be.at.least(4.5);
      }
      // What CodeMirror paints: the editor and its line numbers.
      const cm = editor(doc);
      expect(getComputedStyle(cm).backgroundColor).to.equal(background);
      const lineNumber = cm.querySelector('.cm-gutterElement:not(:empty)')!;
      expect(
        contrast(getComputedStyle(lineNumber).color, background),
        'line numbers',
      ).to.be.at.least(4.5);
    });
  });
});

describe('example links', function () {
  this.timeout(10000);
  after(() => iframe?.remove());

  it('#weekly-hours opens that example', async () => {
    const { win, doc } = await open('index.html#weekly-hours');
    await chromeReady(doc);
    await expectShowing(win, doc, byId('weekly-hours'));
    expect(win.location.hash).to.equal('#weekly-hours');
  });

  it('an unknown id falls back to the first example', async () => {
    const { win, doc } = await open('index.html#no-such-example');
    await chromeReady(doc);
    await expectShowing(win, doc, examples[0]!);
  });

  it('a #files= share link opens with its files and hides the catalog', async () => {
    const hash = await encode({ 'index.html': { content: '<p>hi</p>' } });
    const { win, doc } = await open(`index.html#files=${hash}`);
    const ide = doc.querySelector<Ide>('playground-ide')!;
    await until(() => indexHtml(ide) === '<p>hi</p>', 'shared files');
    await chromeReady(doc);
    expect(doc.querySelector<HTMLElement>('#catalog')!.hidden).to.equal(true);
    expect(win.location.hash).to.equal(`#files=${hash}`);
  });

  const badLinks: Record<string, () => Promise<string>> = {
    'is too long': async () => 'a'.repeat(256 * 1024 + 1),
    'inflates past the size limit': bombHash,
    'is not deflate data': async () => toBase64Url(new TextEncoder().encode('plain bytes')),
    'has the wrong shape': () => deflateToBase64Url(new Blob(['{"styles.css":{"content":""}}'])),
  };
  for (const [name, hash] of Object.entries(badLinks)) {
    it(`a share link that ${name} shows the error status and the first example`, async () => {
      const { win, doc } = await open(`index.html#files=${await hash()}`);
      await chromeReady(doc);
      const status = doc.querySelector('.copy [role="status"]')!;
      await until(() => /could not be read/.test(status.textContent!), 'error status');
      await expectShowing(win, doc, examples[0]!);
      expect(win.location.hash).to.equal(`#${examples[0]!.id}`);
    });
  }
});

describe('playground.html', function () {
  this.timeout(10000);
  after(() => iframe?.remove());

  it('redirects to the examples page, keeping the hash', async () => {
    const { win, doc } = await open('playground.html#weekly-hours', SITE);
    await chromeReady(doc);
    expect(win.location.hash).to.equal('#weekly-hours');
    await expectShowing(win, doc, byId('weekly-hours'));
  });

  it('redirects a share link with its query and files intact', async () => {
    const hash = await encode({ 'index.html': { content: '<p>shared</p>' } });
    const { win, doc } = await open(`playground.html?from=old#files=${hash}`, SITE);
    expect(win.location.search).to.equal('?from=old');
    expect(win.location.hash).to.equal(`#files=${hash}`);
    const ide = doc.querySelector<Ide>('playground-ide')!;
    await until(() => indexHtml(ide) === '<p>shared</p>', 'shared files');
  });

  it('has a canonical link and a no-script refresh to the examples page', async () => {
    const html = await (await fetch(`${SITE}playground.html`)).text();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    expect(doc.querySelector('link[rel="canonical"]')?.getAttribute('href')).to.equal('./');
    const refresh = doc.querySelector('noscript')?.innerHTML ?? '';
    expect(refresh).to.match(/http-equiv="refresh"[^>]*url=\.\//);
  });
});

// playground.html redirects to ./, so the site's directory URL must serve the page.
/**
 * An inline script as dist-site has it. The test server's esbuild plugin transpiles inline
 * scripts for engines it does not count as current (WebKit, here), keeping the original in
 * the inline source map's sourcesContent.
 */
function asServed(text: string): string {
  const map = /sourceMappingURL=data:application\/json;base64,(\S+)/.exec(text);
  return map
    ? (JSON.parse(atob(map[1]!)) as { sourcesContent: string[] }).sourcesContent[0]!
    : text;
}

it('the site root serves the examples page, its catalog and dark mode written in', async () => {
  const res = await fetch(SITE);
  expect(res.ok).to.equal(true);
  const html = await res.text();
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const page = doc.querySelector('site-page')!;
  expect(page.hasAttribute('color-scheme-switch')).to.equal(true);
  expect(page.hasAttribute('no-main-nav')).to.equal(true);
  const source = page.querySelector('#catalog')!;
  expect([...source.querySelectorAll('h2')].map((h) => h.textContent)).to.deep.equal([...GROUPS]);
  expect([...source.querySelectorAll('li a')].map((a) => a.getAttribute('href'))).to.deep.equal(
    examples.map((p) => `#${p.id}`),
  );
  // Dark mode's anti-flash snippet, the README's, after the linked tokens.css and base.css and
  // before any module script.
  const head = doc.head.innerHTML;
  const links = [...doc.head.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].map((l) =>
    l.getAttribute('href'),
  );
  expect(links.slice(0, 2)).to.deep.equal(['./cdn/tokens.css', './cdn/base.css']);
  const inline = [...doc.head.querySelectorAll('script:not([src])')];
  expect(inline.map((s) => asServed(s.textContent!))).to.deep.equal([COLOR_SCHEME_SNIPPET]);
  const module = doc.head.querySelector('script[type="module"]')!;
  expect(head.indexOf(inline[0]!.outerHTML)).to.be.below(head.indexOf(module.outerHTML));
  for (const file of ['tokens.css', 'base.css']) {
    expect((await fetch(`${SITE}cdn/${file}`)).ok, file).to.equal(true);
  }
});
