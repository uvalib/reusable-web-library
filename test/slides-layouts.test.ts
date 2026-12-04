// slides.css (built) layouts for text-heavy slides: nested margins (issue #47), the card grid,
// callout, steps, labelled list and dense variant (issue #49) and the chat mock-up (issue #50);
// and base.css's .uvalib-visually-hidden (issue #48). Each in an iframe that links only the
// built stylesheets (dist-cdn) and the element, as a deck would, 1920×1080 so a slide's em is
// 32px.
import { expect, waitUntil } from '@open-wc/testing';
import { emulateMedia } from '@web/test-runner-commands';
import { expectNoPageAxeViolations } from './helpers/axe.js';
import { slidesLayoutsDeck } from '../site/src/presets.js';

const CDN = `${location.origin}/dist-cdn/`;

type Deck = HTMLElement & { slides: HTMLElement[]; goTo(i: number | string): Promise<void> };

/** A custom slide holding nested blocks two levels down (issue #47). */
const NESTED = `<section id="nested" class="uvalib-slide--two-column">
    <h2>Nested</h2>
    <div id="col1">
      <h3 id="n-h3">Before</h3>
      <ul id="n-ul"><li>One</li><li>Two</li></ul>
      <p id="n-p1">First paragraph.</p>
      <p id="n-p2">Second paragraph.</p>
    </div>
    <div id="col2">
      <div id="inner">
        <p id="d-p">Deep</p><ol id="d-ol"><li>One</li></ol><dl id="d-dl"><dt>Term</dt><dd id="d-dd">Def</dd></dl>
        <h4 id="d-h4">Four</h4><figure id="d-figure"><figcaption>Cap</figcaption></figure>
        <blockquote id="d-bq"><p>Quote</p></blockquote><table id="d-table"><tr><td>1</td></tr></table>
        <pre id="d-pre">code</pre><hr id="d-hr" /><p id="d-own" class="own">Own margin</p>
      </div>
    </div>
  </section>`;

async function frame(
  body: string,
  { width = 1920, height = 1080, head = '', html = '' } = {},
): Promise<HTMLIFrameElement> {
  const iframe = document.createElement('iframe');
  iframe.style.cssText = `width: ${width}px; height: ${height}px; border: 0`;
  iframe.srcdoc = `<!doctype html><html lang="en" ${html}><head><title>Slide layouts</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <link rel="stylesheet" href="${CDN}base.css" />
    <link rel="stylesheet" href="${CDN}slides.css" />
    <style>body { margin: 0 } .own { margin-block-end: 10px }</style>${head}
    <script type="module" src="${CDN}uvalib-slides.js"></script></head>
    <body>${body}</body></html>`;
  document.body.append(iframe);
  await new Promise((r) => iframe.addEventListener('load', r, { once: true }));
  return iframe;
}

async function deckFrame(attrs: string, opts: Parameters<typeof frame>[1] = {}) {
  const iframe = await frame(
    `<main>${slidesLayoutsDeck(attrs).replace('</uvalib-slides>', `${NESTED}</uvalib-slides>`)}</main>`,
    opts,
  );
  const win = iframe.contentWindow!;
  await waitUntil(() => win.customElements.get('uvalib-slides'), 'defined', { timeout: 5000 });
  const deck = iframe.contentDocument!.querySelector('uvalib-slides') as Deck;
  await waitUntil(() => deck.slides?.length > 0, 'upgraded');
  return { iframe, win, doc: iframe.contentDocument!, deck };
}

const rgb = (c: string) =>
  c
    .match(/[\d.]+/g)!
    .slice(0, 3)
    .map(Number);
function luminance(c: string): number {
  const [r, g, b] = rgb(c).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
};
/** The first opaque background at or above `el`. */
function background(win: Window, el: Element): string {
  for (let e: Element | null = el; e; e = e.parentElement) {
    const bg = win.getComputedStyle(e).backgroundColor;
    if (bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') return bg;
  }
  return 'rgb(255, 255, 255)';
}
const px = (v: string) => parseFloat(v);
const TEXT_PARTS = [
  '.uvalib-slide__card h3',
  '.uvalib-slide__card p',
  '.uvalib-slide__callout p',
  '.uvalib-slide__steps li p',
  '.uvalib-slide__label',
  '.uvalib-slide__rules li',
  '.uvalib-slide__chat-header',
  '.uvalib-slide__chat-author',
  '.uvalib-slide__chat-time',
  '.uvalib-slide__chat-badge',
  '.uvalib-slide__chat-msg p:not([class])',
  '.uvalib-slide__chat-note',
];

describe('slides.css layouts (issues #47, #49, #50)', function () {
  this.timeout(20000);
  let iframe: HTMLIFrameElement | undefined;
  afterEach(async () => {
    iframe?.remove();
    iframe = undefined;
    await emulateMedia({ forcedColors: 'none', colorScheme: 'light' });
  });

  it('zeroes the margins of blocks nested in a slide, and stacks a column with the gap (#47)', async () => {
    const f = await deckFrame('theme="light"');
    iframe = f.iframe;
    const { win, doc, deck } = f;
    await deck.goTo('nested');
    const cs = (id: string) => win.getComputedStyle(doc.getElementById(id)!);
    for (const id of [
      'n-h3',
      'n-ul',
      'n-p1',
      'n-p2',
      'd-p',
      'd-ol',
      'd-dl',
      'd-h4',
      'd-figure',
      'd-bq',
      'd-table',
      'd-pre',
      'd-hr',
    ]) {
      const s = cs(id);
      expect([s.marginTop, s.marginBottom, s.marginLeft, s.marginRight], id).to.deep.equal([
        '0px',
        '0px',
        '0px',
        '0px',
      ]);
    }
    // A dd keeps its indent; the deck's own rule wins over the zero-specificity reset.
    expect(px(cs('d-dd').marginInlineStart)).to.be.greaterThan(0);
    expect(cs('d-own').marginBottom).to.equal('10px');
    // A column stacks its children with the slide's gap (0.6em of the slide: 19.2px).
    const slide = doc.getElementById('nested')!;
    expect(cs('col1').display).to.equal('flex');
    expect(cs('col1').rowGap).to.equal('19.2px');
    expect(
      win.getComputedStyle(slide.closest('uvalib-slides')!.querySelector('#steps')!).rowGap,
    ).to.equal('19.2px');
    const gap =
      doc.getElementById('n-p2')!.getBoundingClientRect().top -
      doc.getElementById('n-p1')!.getBoundingClientRect().bottom;
    expect(gap).to.be.closeTo(19.2, 0.5);
  });

  it('keeps every slide of the layouts deck inside the 1920×1080 stage, in both themes', async () => {
    for (const theme of ['light', 'navy']) {
      const f = await deckFrame(`theme="${theme}"`);
      iframe = f.iframe;
      for (const s of f.deck.slides) {
        if (s.id === 'nested') continue;
        await f.deck.goTo(s.id);
        expect(s.getBoundingClientRect().width, s.id).to.equal(1920);
        expect(s.scrollHeight, `${theme} ${s.id}`).to.be.at.most(s.clientHeight);
        expect(s.scrollWidth, `${theme} ${s.id}`).to.be.at.most(s.clientWidth);
      }
      iframe.remove();
    }
  });

  for (const theme of ['light', 'navy'] as const) {
    it(`draws cards, callout, steps, labels and the chat in the ${theme} theme, readable (#49, #50)`, async () => {
      const f = await deckFrame(`theme="${theme}"`);
      iframe = f.iframe;
      const { win, doc, deck } = f;
      const q = (sel: string) => doc.querySelector<HTMLElement>(sel)!;
      const cs = (sel: string) => win.getComputedStyle(q(sel));
      const accent = 'rgb(229, 114, 0)';
      await deck.goTo('sources');
      // A grid with no column count: one row, a column per card.
      expect(cs('#sources .uvalib-slide__grid').display).to.equal('grid');
      expect(cs('#sources .uvalib-slide__grid').gridTemplateColumns.split(' ')).to.have.length(3);
      const card = cs('#sources .uvalib-slide__card');
      expect(card.borderTopColor).to.equal(accent);
      expect(px(card.borderTopWidth)).to.be.closeTo(0.15 * 32, 0.5);
      expect(card.backgroundColor).to.equal(
        theme === 'navy' ? 'rgb(20, 30, 60)' : 'rgb(241, 241, 241)',
      );
      expect(card.fontSize).to.equal('35.2px'); // 1.1em of the slide
      expect(cs('#sources .uvalib-slide__card p').fontSize).to.equal('35.2px');
      expect(px(cs('#sources .uvalib-slide__card h3').fontSize)).to.be.closeTo(1.15 * 35.2, 0.1);
      await deck.goTo('servers');
      expect(cs('#servers .uvalib-slide__grid').gridTemplateColumns.split(' ')).to.have.length(3);
      // Dense: body text 1em of the slide, card text 0.9em (28.8px), never less.
      expect(cs('#servers .uvalib-slide__lede').fontSize).to.equal('40px');
      for (const p of doc.querySelectorAll<HTMLElement>('#servers :is(p, li, h3)'))
        expect(px(win.getComputedStyle(p).fontSize)).to.be.at.least(0.9 * 32 - 0.01);
      expect(cs('#servers .uvalib-slide__card p').fontSize).to.equal('28.8px');
      await deck.goTo('steps');
      const steps = cs('#steps .uvalib-slide__steps');
      expect(steps.display).to.equal('grid');
      expect(steps.gridTemplateColumns.split(' ')).to.have.length(4);
      const items = [...doc.querySelectorAll('#steps .uvalib-slide__steps > li')];
      expect(win.getComputedStyle(items[0]!, '::before').content).to.match(
        /^counter\(uvalib-step\)/,
      );
      expect(win.getComputedStyle(items[0]!, '::after').content).to.include('→');
      expect(win.getComputedStyle(items[3]!, '::after').content).to.equal('none');
      expect(cs('#steps .uvalib-slide__callout').borderLeftColor).to.equal(accent);
      expect(px(cs('#steps .uvalib-slide__callout').borderLeftWidth)).to.be.closeTo(
        0.2 * 35.2,
        0.5,
      );
      await deck.goTo('replies');
      const label = cs('.uvalib-slide__label');
      expect(label.borderTopStyle).to.equal('solid');
      expect(label.fontWeight).to.equal('700');
      // Wrapped lines hang under the text, not the label.
      const li = cs('.uvalib-slide__rules > li');
      expect(px(li.paddingInlineStart)).to.be.closeTo(-px(li.textIndent), 0.01);
      await deck.goTo('thread');
      expect(q('.uvalib-slide__chat-avatar').getAttribute('aria-hidden')).to.equal('true');
      expect(cs('.uvalib-slide__chat').backgroundColor).to.equal(card.backgroundColor);
      expect(cs('.uvalib-slide__chat-note').borderTopStyle).to.equal('dashed');
      // Contrast: every text part at least 4.5:1 against what it sits on.
      for (const id of ['sources', 'steps', 'replies', 'servers', 'thread']) {
        await deck.goTo(id);
        for (const sel of TEXT_PARTS)
          for (const el of doc.querySelectorAll(`#${id} ${sel}`)) {
            const ratio = contrast(win.getComputedStyle(el).color, background(win, el));
            expect(ratio, `${theme} ${id} ${sel}`).to.be.at.least(4.5);
          }
        await expectNoPageAxeViolations(doc);
      }
      // The bot's avatar letter too (decorative, but legible).
      const bot = q('.uvalib-slide__chat-msg--bot .uvalib-slide__chat-avatar');
      expect(contrast(win.getComputedStyle(bot).color, background(win, bot))).to.be.at.least(4.5);
    });
  }

  it('keeps the shapes in forced colors', async () => {
    const f = await deckFrame('theme="navy"');
    iframe = f.iframe;
    await emulateMedia({ forcedColors: 'active' });
    const { win, doc, deck } = f;
    await deck.goTo('steps');
    const sides = (sel: string) => {
      const s = win.getComputedStyle(doc.querySelector(sel)!);
      return [
        s.borderTopStyle,
        px(s.borderTopWidth) > 0,
        s.borderLeftStyle,
        px(s.borderLeftWidth) > 0,
      ];
    };
    expect(sides('.uvalib-slide__card')).to.deep.equal(['solid', true, 'solid', true]);
    expect(sides('.uvalib-slide__callout')).to.deep.equal(['solid', true, 'solid', true]);
    expect(sides('.uvalib-slide__steps > li')).to.deep.equal(['solid', true, 'solid', true]);
    expect(sides('.uvalib-slide__label')).to.deep.equal(['solid', true, 'solid', true]);
    expect(sides('.uvalib-slide__chat')).to.deep.equal(['solid', true, 'solid', true]);
    expect(sides('.uvalib-slide__chat-avatar')).to.deep.equal(['solid', true, 'solid', true]);
    expect(sides('.uvalib-slide__chat-badge')).to.deep.equal(['solid', true, 'solid', true]);
    // Text stays text: the label and the APP badge are words.
    expect(doc.querySelector('.uvalib-slide__label')!.textContent).to.equal('Replies');
    expect(doc.querySelector('.uvalib-slide__chat-badge')!.textContent).to.equal('APP');
  });

  it('in the reader view: one column on a narrow screen, no arrows, page-sized text, spacing back', async () => {
    const f = await deckFrame('theme="navy" view="read"', { width: 320, height: 700 });
    iframe = f.iframe;
    const { win, doc } = f;
    const cs = (sel: string, pseudo?: string) =>
      win.getComputedStyle(doc.querySelector(sel)!, pseudo);
    expect(cs('#sources .uvalib-slide__grid').gridTemplateColumns.split(' ')).to.have.length(1);
    expect(cs('#servers .uvalib-slide__grid').gridTemplateColumns.split(' ')).to.have.length(1);
    expect(cs('#steps .uvalib-slide__steps').gridTemplateColumns.split(' ')).to.have.length(1);
    expect(cs('#steps .uvalib-slide__steps > li', '::after').content).to.equal('none');
    expect(cs('#steps .uvalib-slide__steps > li', '::before').content).to.match(/^counter/);
    expect(cs('.uvalib-slide__rules > li').paddingInlineStart).to.equal('0px');
    // The chat and cards are the light reader palette, in the page's text size.
    expect(cs('.uvalib-slide__chat').backgroundColor).to.equal('rgb(241, 241, 241)');
    expect(cs('.uvalib-slide__card').fontSize).to.equal(cs('#sources').fontSize);
    // Paragraphs in a column are a page's distance apart (1em), not touching.
    const gap =
      doc.getElementById('n-p2')!.getBoundingClientRect().top -
      doc.getElementById('n-p1')!.getBoundingClientRect().bottom;
    expect(gap).to.be.at.least(16);
    expect(doc.documentElement.scrollWidth).to.be.at.most(320);
    await expectNoPageAxeViolations(doc);
  });

  it('a chat mock-up works on an ordinary page, light and in the opt-in dark mode (#50)', async () => {
    const chat = slidesLayoutsDeck('').match(
      /<div class="uvalib-slide__chat">[\s\S]*?\n {10}<\/div>/,
    )![0];
    for (const dark of [false, true]) {
      iframe = await frame(`<main><h1>Chat reference</h1>${chat}</main>`, {
        width: 800,
        height: 700,
        html: dark ? 'data-uva-color-scheme="dark"' : '',
      });
      const win = iframe.contentWindow!;
      const doc = iframe.contentDocument!;
      const q = (sel: string) => doc.querySelector<HTMLElement>(sel)!;
      const box = win.getComputedStyle(q('.uvalib-slide__chat'));
      expect(box.display).to.equal('flex');
      expect(box.backgroundColor).to.equal(dark ? 'rgb(20, 30, 60)' : 'rgb(241, 241, 241)');
      expect(box.color).to.equal(dark ? 'rgb(255, 255, 255)' : 'rgb(35, 45, 75)');
      expect(win.getComputedStyle(q('.uvalib-slide__chat p')).marginTop).to.equal('0px');
      // Page sizes: the chat's text is the page's, not a slide's.
      expect(win.getComputedStyle(q('.uvalib-slide__chat-msg p:not([class])')).fontSize).to.equal(
        win.getComputedStyle(doc.body).fontSize,
      );
      for (const sel of TEXT_PARTS.filter((s) => s.includes('chat')))
        for (const el of doc.querySelectorAll(sel))
          expect(
            contrast(win.getComputedStyle(el).color, background(win, el)),
            `${dark} ${sel}`,
          ).to.be.at.least(4.5);
      await expectNoPageAxeViolations(doc);
      iframe.remove();
    }
  });
});

describe('base.css .uvalib-visually-hidden (issue #48)', function () {
  this.timeout(10000);
  let iframe: HTMLIFrameElement | undefined;
  afterEach(() => iframe?.remove());

  it('clips the text to one pixel, out of the flow, but keeps it for screen readers', async () => {
    iframe = await frame(
      `<main><h1>Minutes</h1>
        <p id="before">Before</p>
        <p><a class="uvalib-button" href="#pdf">PDF<span class="uvalib-visually-hidden" id="vh"> of the March minutes</span></a></p>
        <button type="button" id="close"><svg aria-hidden="true" width="16" height="16"></svg><span class="uvalib-visually-hidden">Close</span></button>
        <p class="uvalib-visually-hidden" role="status" id="status">Copied</p>
        <p id="after">After</p>
        <span class="uvalib-visually-hidden" id="gone" hidden>Gone</span></main>`,
      { width: 800, height: 600 },
    );
    const win = iframe.contentWindow!;
    const doc = iframe.contentDocument!;
    const s = win.getComputedStyle(doc.getElementById('vh')!);
    expect([s.position, s.width, s.height, s.overflow, s.clipPath, s.whiteSpace]).to.deep.equal([
      'absolute',
      '1px',
      '1px',
      'hidden',
      'inset(50%)',
      'nowrap',
    ]);
    expect([s.marginTop, s.paddingTop, s.borderTopWidth]).to.deep.equal(['-1px', '0px', '0px']);
    const r = doc.getElementById('status')!.getBoundingClientRect();
    expect([r.width, r.height]).to.deep.equal([1, 1]);
    // Out of the flow: the paragraph after it sits where it would without it.
    expect(win.getComputedStyle(doc.getElementById('gone')!).display).to.equal('none');
    // axe reads the hidden text as the button's and the link's names (no button-name or
    // link-name violation), and the page passes.
    await expectNoPageAxeViolations(doc);
    const axe = (win as unknown as { axe: typeof import('axe-core') }).axe;
    axe.setup(doc.documentElement);
    try {
      expect(axe.commons.text.accessibleText(doc.getElementById('close')!)).to.equal('Close');
      expect(axe.commons.text.accessibleText(doc.querySelector('a')!)).to.equal(
        'PDF of the March minutes',
      );
    } finally {
      axe.teardown();
    }
  });

  it('hides a heading over a full-bleed image slide without moving the image', async () => {
    iframe = await frame(
      `<main><uvalib-slides theme="navy"><section id="img" class="uvalib-slide--image">
        <h2 class="uvalib-visually-hidden">The Lawn in 1910</h2>
        <figure><img alt="The Lawn" width="16" height="9" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" /></figure>
      </section></uvalib-slides></main>`,
    );
    const win = iframe.contentWindow!;
    const doc = iframe.contentDocument!;
    await waitUntil(() => win.customElements.get('uvalib-slides'), 'defined', { timeout: 5000 });
    const slide = doc.getElementById('img')!.getBoundingClientRect();
    const fig = doc.querySelector('figure')!.getBoundingClientRect();
    expect([fig.top, fig.height]).to.deep.equal([slide.top, slide.height]);
    expect(doc.querySelector('h2')!.getBoundingClientRect().width).to.equal(1);
  });
});
