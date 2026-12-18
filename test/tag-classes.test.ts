// base.css's CSS-only tags (.uvalib-tag-list, .uvalib-tag, issue #109), the no-JavaScript form
// of <uvalib-tag-list>: checked in an iframe that links only the built stylesheets (dist-cdn),
// as a CMS preview frame would, beside the element from the same build.
import { expect } from '@open-wc/testing';
import { emulateMedia, sendKeys } from '@web/test-runner-commands';
import { expectNoAxeViolations } from './helpers/axe.js';
import { SHIFT_TAB, TAB } from './helpers/keys.js';

const ITEMS = `<li><a class="uvalib-tag" href="#rotunda">Rotunda</a></li>
      <li><span class="uvalib-tag">Lawn</span></li>
      <li><a class="uvalib-tag" href="#snow">Snow</a></li>`;

const SAMPLE = `<main><h1>Tags</h1>
  <h2 id="tools">Tools</h2>
  <ul class="uvalib-tag-list" role="list" aria-labelledby="tools" id="css">
      ${ITEMS}
  </ul>
  <uvalib-tag-list label="Tools" id="el">
    <ul class="uvalib-tag-list" role="list">
      ${ITEMS}
    </ul>
  </uvalib-tag-list>
  <ul id="other"><li id="other-li">A plain list</li></ul>
  <p><a href="#x" id="other-a">A plain link</a> and <span id="other-span">a span</span>.</p>
</main>`;

async function frame(
  { dark = false, tokens = true, element = true } = {},
  body = SAMPLE,
): Promise<HTMLIFrameElement> {
  const iframe = document.createElement('iframe');
  iframe.style.cssText = 'width: 800px; height: 700px; border: 0';
  const cdn = `${location.origin}/dist-cdn/`;
  iframe.srcdoc = `<!doctype html><html lang="en" ${dark ? 'data-uva-color-scheme="dark"' : ''}>
    <head><title>Tags</title>
    ${tokens ? `<link rel="stylesheet" href="${cdn}tokens.css" />` : ''}
    <link rel="stylesheet" href="${cdn}base.css" />
    ${element ? `<script type="module" src="${cdn}uvalib-tag-list.js"></script>` : ''}</head>
    <body>${body}</body></html>`;
  document.body.append(iframe);
  await new Promise((r) => iframe.addEventListener('load', r, { once: true }));
  const win = iframe.contentWindow!;
  if (element) {
    await win.customElements.whenDefined('uvalib-tag-list');
    const el = iframe.contentDocument!.querySelector('uvalib-tag-list') as unknown as {
      updateComplete: Promise<unknown>;
    };
    await el.updateComplete;
  }
  iframe.contentDocument!.addEventListener('click', (e) => e.preventDefault(), true);
  return iframe;
}

const channels = (c: string) => c.match(/[\d.]+/g)!.map(Number);
const lum = (c: string) => {
  const [r, g, b] = channels(c)
    .slice(0, 3)
    .map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
};

/** The properties that make the look, compared between the CSS-only tag and the element's. */
const LOOK = [
  'display',
  'alignItems',
  'justifyContent',
  'boxSizing',
  'minHeight',
  'minWidth',
  'paddingTop',
  'paddingRight',
  'paddingBottom',
  'paddingLeft',
  'borderTopWidth',
  'borderTopStyle',
  'borderTopColor',
  'borderLeftColor',
  'borderTopLeftRadius',
  'fontSize',
  'lineHeight',
  'color',
  'backgroundColor',
  'textDecorationLine',
  'overflowWrap',
] as const;
const LIST_LOOK = [
  'display',
  'flexWrap',
  'rowGap',
  'columnGap',
  'listStyleType',
  'marginTop',
  'paddingLeft',
] as const;

describe('base.css .uvalib-tag-list and .uvalib-tag', function () {
  this.timeout(10000);
  let iframe: HTMLIFrameElement;
  let doc: Document;
  let win: Window;
  const open = async (opts?: Parameters<typeof frame>[0], body?: string) => {
    iframe = await frame(opts, body);
    doc = iframe.contentDocument!;
    win = iframe.contentWindow!;
  };
  const cssTags = () => [...doc.querySelectorAll<HTMLElement>('#css .uvalib-tag')];
  const elTags = () => [
    ...doc.querySelector('#el')!.shadowRoot!.querySelectorAll<HTMLElement>('li > .tag'),
  ];
  const pick = (el: Element, props: readonly string[]) => {
    const s = win.getComputedStyle(el) as unknown as Record<string, string>;
    return Object.fromEntries(props.map((p) => [p, s[p]]));
  };

  afterEach(async () => {
    iframe?.remove();
    await emulateMedia({ forcedColors: 'none', colorScheme: 'light' });
  });

  for (const [dark, tokens] of [
    [false, true],
    [true, true],
    [false, false],
    [true, false],
  ] as const) {
    describe(`${dark ? 'dark' : 'light'}${tokens ? '' : ', base.css alone'}`, () => {
      // The element reads the scheme from tokens.css (--uva-color-scheme); base.css alone
      // carries the role tokens the CSS-only tags read, so they are checked on their own.
      beforeEach(() => open({ dark, tokens, element: tokens }));

      if (tokens)
        it('links and plain tags look as the element draws them', () => {
          const css = cssTags();
          const el = elTags();
          expect(el.map((t) => t.localName)).to.deep.equal(['a', 'span', 'a']);
          for (const [i, t] of css.entries())
            expect(pick(t, LOOK), t.textContent!).to.deep.equal(pick(el[i]!, LOOK));
          const elList = doc.querySelector('#el')!.shadowRoot!.querySelector('ul')!;
          expect(pick(doc.querySelector('#css')!, LIST_LOOK)).to.deep.equal(
            pick(elList, LIST_LOOK),
          );
          for (const [i, t] of css.entries()) {
            const a = t.getBoundingClientRect();
            const b = el[i]!.getBoundingClientRect();
            expect(a.height, t.textContent!).to.be.closeTo(b.height, 0.5);
            expect(a.width, t.textContent!).to.be.closeTo(b.width, 0.5);
          }
        });

      it('links are outlined pills, plain tags filled chips, readable (AA, and AAA for links)', () => {
        const [link, plain] = cssTags().map((t) => win.getComputedStyle(t));
        const surface = win.getComputedStyle(doc.body).backgroundColor;
        const page = surface === 'rgba(0, 0, 0, 0)' ? 'rgb(255, 255, 255)' : surface;
        expect(link!.backgroundColor).to.equal('rgba(0, 0, 0, 0)');
        expect(link!.borderTopColor).to.not.equal('rgba(0, 0, 0, 0)');
        expect(contrast(link!.color, page)).to.be.at.least(7);
        expect(contrast(link!.borderTopColor, page)).to.be.at.least(3);
        expect(plain!.backgroundColor).to.equal('rgb(191, 231, 247)');
        expect(plain!.borderTopColor).to.equal('rgba(0, 0, 0, 0)');
        expect(contrast(plain!.color, plain!.backgroundColor)).to.be.at.least(4.5);
        if (dark) expect(link!.color).to.equal('rgb(135, 185, 217)');
        else expect(link!.color).to.equal('rgb(35, 45, 75)');
      });

      it('has no axe violations', async () => {
        await expectNoAxeViolations(doc.documentElement);
      });
    });
  }

  it('is at least 2rem (34px) square, 0.5rem apart, and wraps at 320px without scrolling', async () => {
    await open({ element: false });
    const [a, b] = cssTags().map((t) => t.getBoundingClientRect());
    for (const r of [a!, b!]) {
      expect(r.height).to.be.at.least(32);
      expect(r.width).to.be.at.least(32);
    }
    expect(b!.left - a!.right).to.be.closeTo(8.5, 1);
    iframe.style.width = '320px';
    doc
      .querySelector('#css')!
      .insertAdjacentHTML(
        'beforeend',
        '<li><span class="uvalib-tag">A very long subject heading that has to wrap onto more than one line somewhere</span></li>',
      );
    await new Promise((r) => win.requestAnimationFrame(r));
    for (const t of cssTags()) expect(t.getBoundingClientRect().right).to.be.at.most(320);
    expect(doc.documentElement.scrollWidth).to.be.at.most(320);
  });

  it('a link shows the library focus ring from the keyboard, as the element', async () => {
    await open();
    const [link] = cssTags();
    link!.focus();
    await sendKeys({ press: SHIFT_TAB });
    await sendKeys({ press: TAB });
    expect(doc.activeElement).to.equal(link);
    expect(link!.matches(':focus-visible')).to.equal(true);
    const s = win.getComputedStyle(link!);
    expect(s.outlineStyle).to.equal('solid');
    expect(s.outlineWidth).to.equal('3px');
    expect(s.outlineOffset).to.equal('2px');
    expect(s.outlineColor).to.equal('rgb(229, 114, 0)');
    link!.blur();
  });

  it('forced colors: plain tags and links keep outlines in system colours, as the element', async () => {
    await emulateMedia({ forcedColors: 'active' });
    await open();
    const css = cssTags();
    const el = elTags();
    for (const [i, t] of css.entries()) {
      const s = win.getComputedStyle(t);
      expect(s.borderTopStyle, t.textContent!).to.equal('solid');
      expect(s.borderTopColor, t.textContent!).to.not.equal('rgba(0, 0, 0, 0)');
      expect(s.borderTopColor, t.textContent!).to.equal(
        win.getComputedStyle(el[i]!).borderTopColor,
      );
      expect(s.color, t.textContent!).to.equal(win.getComputedStyle(el[i]!).color);
    }
  });

  it('styles nothing but its own classes: other lists, links and spans are untouched', async () => {
    const bare = `<ul id="other"><li id="other-li">A plain list</li></ul>
      <p><a href="#x" id="other-a">A plain link</a> and <span id="other-span">a span</span>.</p>`;
    await open({ element: false }, `<main>${bare}</main>`);
    const before = ['other', 'other-li', 'other-a', 'other-span'].map((id) =>
      pick(doc.getElementById(id)!, [...LOOK, ...LIST_LOOK, 'marginLeft']),
    );
    iframe.remove();
    await open({ element: false });
    const after = ['other', 'other-li', 'other-a', 'other-span'].map((id) =>
      pick(doc.getElementById(id)!, [...LOOK, ...LIST_LOOK, 'marginLeft']),
    );
    expect(after).to.deep.equal(before);
    expect(win.getComputedStyle(doc.getElementById('other')!).listStyleType).to.equal('disc');
  });

  it('hidden hides a list, an item and a tag, though each sets display', async () => {
    await open(
      { element: false },
      `<ul class="uvalib-tag-list" role="list" aria-label="A" id="list" hidden><li><span class="uvalib-tag">x</span></li></ul>
      <ul class="uvalib-tag-list" role="list" aria-label="B">
        <li id="item" hidden><a class="uvalib-tag" href="#s">Secret</a></li>
        <li><span class="uvalib-tag" id="tag" hidden>Draft</span></li>
      </ul>`,
    );
    for (const id of ['list', 'item', 'tag'])
      expect(win.getComputedStyle(doc.getElementById(id)!).display, id).to.equal('none');
  });

  it('<uvalib-tag-list> upgrades the same markup: its own tags, the list not shown', async () => {
    await open();
    const el = doc.querySelector('#el')!;
    expect(elTags().map((t) => [t.localName, t.textContent, t.getAttribute('href')])).to.deep.equal(
      [
        ['a', 'Rotunda', '#rotunda'],
        ['span', 'Lawn', null],
        ['a', 'Snow', '#snow'],
      ],
    );
    const source = el.querySelector('ul.uvalib-tag-list')!;
    expect(source.getClientRects().length).to.equal(0);
    expect(el.shadowRoot!.querySelector('.label')!.textContent!.trim()).to.equal('Tools');
  });
});
