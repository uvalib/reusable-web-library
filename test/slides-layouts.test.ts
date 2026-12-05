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
    `<main>${slidesLayoutsDeck(attrs).replace('</uvalib-slides>', `${NESTED}${ROUND2}</uvalib-slides>`)}</main>`,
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
  '.uvalib-slide__chat h3',
  '.uvalib-slide__stat',
  '.uvalib-slide__stat strong',
  '.uvalib-slide__count',
  '.uvalib-slide__labels .uvalib-slide__label',
  'table :is(th, td)',
  '.uvalib-slide--embed .uvalib-slide__lede a',
];

/** Slides for the issues of the second round (#52 to #61) that the preset deck doesn't hold. */
const LONG =
  'Run our 49 test questions on each candidate model and compare quality per dollar, then <a href="#layouts">write it up</a> for the team and the steering group before the spring term starts';
const ROUND2 = `<section id="rules-normal">
    <h2>Rules</h2>
    <ul class="uvalib-slide__rules" role="list"><li id="rule-normal"><strong class="uvalib-slide__label">Next</strong> ${LONG}</li></ul>
  </section>
  <section id="rules-dense" class="uvalib-slide--dense">
    <h2>Rules, dense</h2>
    <ul class="uvalib-slide__rules" role="list"><li id="rule-dense"><strong class="uvalib-slide__label">Next</strong> ${LONG}</li></ul>
  </section>
  <section id="boxes">
    <h2>Lists and tables in boxes</h2>
    <div class="uvalib-slide__grid">
      <div class="uvalib-slide__callout"><ul id="callout-ul"><li>One</li><li>Two</li></ul></div>
      <ol class="uvalib-slide__steps" role="list"><li><ul id="step-ul"><li>One</li></ul></li></ol>
      <div class="uvalib-slide__chat"><ul id="chat-ul"><li>One</li></ul>
        <table><tr><td id="chat-td">1</td></tr></table></div>
    </div>
    <ul><li>Top<ul id="plain-nested"><li>Nested</li></ul></li></ul>
  </section>`;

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
    // (closeTo: WebKit serializes some em lengths as 19.200001px.)
    expect(px(cs('col1').rowGap)).to.be.closeTo(19.2, 0.01);
    expect(
      px(win.getComputedStyle(slide.closest('uvalib-slides')!.querySelector('#steps')!).rowGap),
    ).to.be.closeTo(19.2, 0.01);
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
      expect(px(card.fontSize)).to.be.closeTo(35.2, 0.01); // 1.1em of the slide
      expect(px(cs('#sources .uvalib-slide__card p').fontSize)).to.be.closeTo(35.2, 0.01);
      expect(px(cs('#sources .uvalib-slide__card h3').fontSize)).to.be.closeTo(1.15 * 35.2, 0.1);
      await deck.goTo('servers');
      expect(cs('#servers .uvalib-slide__grid').gridTemplateColumns.split(' ')).to.have.length(3);
      // Dense: body text 1em of the slide, card text 0.9em (28.8px), never less.
      expect(cs('#servers .uvalib-slide__lede').fontSize).to.equal('40px');
      for (const p of doc.querySelectorAll<HTMLElement>('#servers :is(p, li, h3)'))
        expect(px(win.getComputedStyle(p).fontSize)).to.be.at.least(0.9 * 32 - 0.01);
      expect(px(cs('#servers .uvalib-slide__card p').fontSize)).to.be.closeTo(28.8, 0.01);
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
      const label = cs('.uvalib-slide__rules .uvalib-slide__label');
      expect(label.borderTopStyle).to.equal('solid');
      expect(label.fontWeight).to.equal('700');
      // Wrapped lines hang under the text, not the label: the label floats in the start padding
      // (issue #56; the line positions are tested below).
      expect(['left', 'inline-start']).to.include(label.float);
      expect(px(cs('.uvalib-slide__rules > li').paddingInlineStart)).to.be.closeTo(6.4 * 35.2, 0.1);
      await deck.goTo('thread');
      expect(q('.uvalib-slide__chat-avatar').getAttribute('aria-hidden')).to.equal('true');
      expect(cs('.uvalib-slide__chat').backgroundColor).to.equal(card.backgroundColor);
      expect(cs('.uvalib-slide__chat-note').borderTopStyle).to.equal('dashed');
      // Contrast: every text part at least 4.5:1 against what it sits on.
      for (const id of [
        'layouts',
        'sources',
        'exchange',
        'numbers',
        'steps',
        'replies',
        'servers',
        'thread',
        'busy',
        'occupancy',
      ]) {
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

  it('dense two columns keep the 2em column gap; chat headings, tables and nested lists (#53, #54, #55, #57)', async () => {
    const f = await deckFrame('theme="navy"');
    iframe = f.iframe;
    const { win, doc, deck } = f;
    const cs = (sel: string) => win.getComputedStyle(doc.querySelector(sel)!);
    await deck.goTo('busy');
    // #53: --dense sets only the row gap; --two-column's 2em (64px) column gap stays.
    expect(cs('#busy').columnGap).to.equal('64px');
    expect(px(cs('#busy').rowGap)).to.be.closeTo(0.45 * 32, 0.01);
    const [left, right] = [...doc.querySelectorAll('#busy > :is(table, div)')].map((e) =>
      e.getBoundingClientRect(),
    );
    expect(right!.left - left!.right).to.be.at.least(63.5);
    // #54: a heading in a chat message is 1.05em of the chat's text, bold, not the slide's 1.375em.
    const msg = px(cs('#busy .uvalib-slide__chat-msg p:not([class])').fontSize);
    expect(px(cs('#busy .uvalib-slide__chat h3').fontSize)).to.be.closeTo(1.05 * msg, 0.05);
    expect(cs('#busy .uvalib-slide__chat h3').fontWeight).to.equal('700');
    // #55: an 8-row table on a dense slide: cell text 0.9em of the slide (as card text), rows
    // padded 0.15em; with 1em text and 0.3em padding it was about 40% taller.
    const td = cs('#busy td');
    expect(px(td.fontSize)).to.be.closeTo(28.8, 0.01);
    expect(px(td.paddingTop)).to.be.closeTo(0.15 * 28.8, 0.05);
    expect(px(td.paddingLeft)).to.be.closeTo(0.6 * 28.8, 0.05);
    expect(td.borderBottomStyle).to.equal('solid');
    const table = doc.querySelector('#busy table')!;
    expect(table.querySelectorAll('tr')).to.have.length(8);
    const before = 8 * (32 * 1.35 + 0.6 * 32);
    expect(table.getBoundingClientRect().height).to.be.below(0.8 * before);
    // In a chat or a card: 0.9em of the box's text, never under 0.9em of the slide.
    await deck.goTo('boxes');
    const chatText = px(cs('#chat-ul li').fontSize);
    expect(px(cs('#chat-td').fontSize)).to.be.closeTo(0.9 * chatText, 0.05);
    expect(px(cs('#chat-td').fontSize)).to.be.at.least(28.8);
    // #57: lists in cards, callouts, steps and chats have the filled marker (the browser's
    // nested-list circle stays for a list nested in a list item elsewhere).
    for (const id of ['callout-ul', 'step-ul', 'chat-ul'])
      expect(cs(`#${id}`).listStyleType, id).to.equal('disc');
    expect(cs('#plain-nested').listStyleType).to.equal('circle');
    await deck.goTo('numbers');
    expect(cs('#numbers .uvalib-slide__card ul').listStyleType).to.equal('disc');
    expect(
      win.getComputedStyle(doc.querySelector('#numbers .uvalib-slide__card ul li')!, '::marker')
        .color,
    ).to.equal('rgb(229, 114, 0)');
  });

  it('labelled lists: wrapped lines start exactly under the first word, normal and dense (#56)', async () => {
    const f = await deckFrame('theme="light"');
    iframe = f.iframe;
    const { doc, deck } = f;
    for (const id of ['rule-normal', 'rule-dense']) {
      await deck.goTo(id.replace('rule', 'rules'));
      const li = doc.getElementById(id)!;
      const label = li.querySelector('.uvalib-slide__label')!;
      const range = doc.createRange();
      range.setStartAfter(label);
      range.setEnd(li, li.childNodes.length);
      // The start of each line: the leftmost fragment of each line. A fragment belongs to a
      // line whose top is within half its height (rounding tops into fixed buckets split a line
      // whose fragments' tops straddle a bucket edge, as in Firefox).
      const lines: { top: number; left: number }[] = [];
      for (const r of range.getClientRects()) {
        if (r.width < 1) continue;
        const line = lines.find((l) => Math.abs(l.top - r.top) < r.height / 2);
        if (line) line.left = Math.min(line.left, r.left);
        else lines.push({ top: r.top, left: r.left });
      }
      const starts = lines.map((l) => l.left);
      expect(starts.length, id).to.be.at.least(2);
      for (const x of starts) expect(x, id).to.be.closeTo(starts[0]!, 1);
      // The text starts after the label, never under it.
      expect(starts[0]!, id).to.be.at.least(label.getBoundingClientRect().right);
    }
  });

  for (const theme of ['light', 'navy'] as const)
    it(`flow steps, stats, counts, labels and an embedded site in the ${theme} theme (#58 to #61)`, async () => {
      const f = await deckFrame(`theme="${theme}"`);
      iframe = f.iframe;
      const { win, doc, deck } = f;
      const q = (sel: string) => doc.querySelector<HTMLElement>(sel)!;
      const cs = (sel: string) => win.getComputedStyle(q(sel));
      const accent = 'rgb(229, 114, 0)';
      const accentText = theme === 'navy' ? 'rgb(255, 179, 112)' : 'rgb(35, 45, 75)';
      // #60: a row of labels, no markers, still a list.
      const row = cs('#layouts .uvalib-slide__labels');
      expect([row.flexDirection, row.flexWrap, row.listStyleType]).to.deep.equal([
        'row',
        'wrap',
        'none',
      ]);
      const tops = [...doc.querySelectorAll('#layouts .uvalib-slide__labels > li')].map(
        (li) => li.getBoundingClientRect().top,
      );
      expect(new Set(tops).size).to.equal(1);
      // #58: no numbers, centred, a decorative two-way arrow between boxes.
      await deck.goTo('exchange');
      const boxes = [...doc.querySelectorAll('#exchange .uvalib-slide__steps > li')];
      expect(win.getComputedStyle(boxes[0]!, '::before').content).to.equal('none');
      expect(win.getComputedStyle(boxes[0]!, '::after').content).to.equal('"↔" / ""');
      expect(win.getComputedStyle(boxes[2]!, '::after').content).to.equal('none');
      expect(win.getComputedStyle(boxes[0]!).textAlign).to.equal('center');
      // The marked box: the accent border, thicker (an outline inside it), not colour alone.
      const focus = cs('.uvalib-slide__step--focus');
      const plain = win.getComputedStyle(boxes[0]!);
      expect(focus.borderTopColor).to.equal(accent);
      expect(focus.outlineStyle).to.equal('solid');
      expect(px(focus.outlineWidth) + px(focus.borderTopWidth)).to.be.at.least(
        3 * px(plain.borderTopWidth),
      );
      // The same size as the others: nothing moves when a demo marks another box.
      expect(boxes[1]!.getBoundingClientRect().height).to.equal(
        boxes[0]!.getBoundingClientRect().height,
      );
      // #59: a big tabular number in the accent text colour, its label after it; a count badge.
      await deck.goTo('numbers');
      const stat = cs('.uvalib-slide__stat strong');
      expect(stat.color).to.equal(accentText);
      expect(stat.fontVariantNumeric).to.equal('tabular-nums');
      expect(stat.display).to.equal('block');
      expect(px(stat.fontSize)).to.be.closeTo(1.75 * px(cs('.uvalib-slide__stat').fontSize), 0.1);
      const count = q('#numbers h3 .uvalib-slide__count');
      expect(q('#numbers h3').textContent).to.equal('Tools 39');
      const c = win.getComputedStyle(count);
      expect(c.backgroundColor).to.equal(accentText);
      expect(c.fontVariantNumeric).to.equal('tabular-nums');
      expect(contrast(c.color, c.backgroundColor)).to.be.at.least(7);
      // A script updating the count moves nothing (one or two digits, the same width).
      const w = count.getBoundingClientRect().width;
      for (const n of ['41', '7', '39']) {
        count.textContent = n;
        expect(count.getBoundingClientRect().width, n).to.be.closeTo(w, 0.1);
      }
      // #61: the frame fills the rest of the slide, inside it, with a rule-coloured border.
      await deck.goTo('occupancy');
      const slide = q('#occupancy');
      const s = slide.getBoundingClientRect();
      const ss = win.getComputedStyle(slide);
      const frameEl = q('#occupancy iframe');
      const r = frameEl.getBoundingClientRect();
      const fr = win.getComputedStyle(frameEl);
      expect(r.bottom).to.be.closeTo(s.bottom - px(ss.paddingBottom), 1);
      expect(r.width).to.be.closeTo(s.width - px(ss.paddingLeft) - px(ss.paddingRight), 1);
      expect(r.height).to.be.above(s.height / 2);
      expect(fr.borderTopColor).to.equal(
        theme === 'navy' ? 'rgb(79, 90, 122)' : 'rgb(218, 218, 218)',
      );
      expect(fr.backgroundColor).to.equal('rgb(255, 255, 255)');
      expect(frameEl.title).to.not.equal('');
      expect(frameEl.getAttribute('loading')).to.equal('lazy');
      const link = q('#occupancy .uvalib-slide__lede a') as HTMLAnchorElement;
      expect(link.target).to.equal('_blank');
      expect(link.textContent).to.include('(new tab)');
      expect(slide.scrollHeight).to.be.at.most(slide.clientHeight);
    });

  it('an embedded site in the reader view and in print: the link, no frame (#61)', async () => {
    const f = await deckFrame('theme="navy" view="read"', { width: 800, height: 700 });
    iframe = f.iframe;
    const { win, doc } = f;
    expect(win.getComputedStyle(doc.querySelector('#occupancy iframe')!).display).to.equal('none');
    const link = doc.querySelector('#occupancy .uvalib-slide__lede a')!;
    expect(link.getBoundingClientRect().width).to.be.above(0);
    // Labels stay a list (role="list", list items) in a wrapping row.
    const labels = doc.querySelector('#layouts .uvalib-slide__labels')!;
    expect(labels.getAttribute('role')).to.equal('list');
    expect(win.getComputedStyle(labels).flexWrap).to.equal('wrap');
    // Flow arrows go, as the steps' arrows do.
    const box = doc.querySelector('#exchange .uvalib-slide__steps > li')!;
    expect(win.getComputedStyle(box, '::after').content).to.equal('none');
    iframe.remove();
    const p = await deckFrame('theme="navy"');
    iframe = p.iframe;
    await emulateMedia({ media: 'print' });
    try {
      const frameStyle = p.win.getComputedStyle(p.doc.querySelector('#occupancy iframe')!);
      expect(frameStyle.display).to.equal('none');
      const a = p.doc.querySelector('#occupancy .uvalib-slide__lede a')!;
      expect(p.win.getComputedStyle(a, '::after').content).to.include(
        'https://www.library.virginia.edu/',
      );
      // Every slide keeps its own layout in print (flex, grid), not display: block (#52).
      expect(p.win.getComputedStyle(p.doc.getElementById('busy')!).display).to.equal('grid');
      expect(p.win.getComputedStyle(p.doc.getElementById('occupancy')!).display).to.equal('flex');
      // No letterbox around the slides: a white page (#52).
      const host = p.win.getComputedStyle(p.deck).backgroundColor;
      expect(host).to.equal('rgba(0, 0, 0, 0)');
    } finally {
      await emulateMedia({ media: 'screen' });
    }
  });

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
    expect(sides('.uvalib-slide__rules .uvalib-slide__label')).to.deep.equal([
      'solid',
      true,
      'solid',
      true,
    ]);
    expect(sides('.uvalib-slide__chat')).to.deep.equal(['solid', true, 'solid', true]);
    expect(sides('.uvalib-slide__chat-avatar')).to.deep.equal(['solid', true, 'solid', true]);
    expect(sides('.uvalib-slide__chat-badge')).to.deep.equal(['solid', true, 'solid', true]);
    expect(sides('.uvalib-slide__count')).to.deep.equal(['solid', true, 'solid', true]);
    await deck.goTo('exchange');
    const focus = win.getComputedStyle(doc.querySelector('.uvalib-slide__step--focus')!);
    expect(focus.outlineStyle).to.equal('solid');
    expect(px(focus.outlineWidth)).to.be.above(1);
    // Text stays text: the label and the APP badge are words.
    expect(doc.querySelector('.uvalib-slide__rules .uvalib-slide__label')!.textContent).to.equal(
      'Replies',
    );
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

  // Issue #62: in the reader view at 320px a slide's table stretched the whole page (343px).
  it('in the reader view at 320px, tables never make the page scroll sideways (#62)', async () => {
    const row = (cells: string[]) => `<tr>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`;
    const head = (cells: string[]) =>
      `<thead><tr>${cells.map((c) => `<th scope="col">${c}</th>`).join('')}</tr></thead>`;
    const issue = `<table id="t-issue"><caption>Models</caption>${head(['Job', 'Model', 'Why'])}
      <tbody>${row(['Search embeddings', 'Titan per-token', 'Embeddings are cheapest per-token'])}</tbody></table>`;
    const wide = (id: string) =>
      `<table id="${id}"><caption>Gate counts</caption>${head(['Library', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'])}
      <tbody>${row(['Clemons', '4120', '3988', '4210', '4011', '3502', '1203', '1588'])}</tbody></table>`;
    const deck = `<main><uvalib-slides theme="navy" view="read">
      <section id="s-title"><h1>Tables in the reader view</h1></section>
      <section id="s-issue"><h2>Which model does each job</h2>${issue}</section>
      <section id="s-wrapped"><h2 id="h-wrapped">Gate counts, wrapped</h2>
        <div class="uvalib-table-scroll" id="region" role="region" tabindex="0" aria-labelledby="h-wrapped">${wide('t-wrapped')}</div>
      </section>
      <section id="s-bare"><h2>Gate counts, not wrapped</h2>${wide('t-bare')}</section>
    </uvalib-slides></main>`;
    iframe = await frame(deck, { width: 320, height: 700 });
    const win = iframe.contentWindow!;
    const doc = iframe.contentDocument!;
    await waitUntil(() => win.customElements.get('uvalib-slides'), 'defined', { timeout: 5000 });
    await waitUntil(() => doc.querySelector('uvalib-slides')!.dataset.view === 'read', 'reader');
    const box = (id: string) => doc.getElementById(id)!.getBoundingClientRect();
    // The page never scrolls sideways.
    expect(doc.documentElement.scrollWidth).to.be.at.most(320);
    // The issue's three columns of long words now fit their slide: words break.
    expect(box('t-issue').right).to.be.at.most(box('s-issue').right + 0.5);
    expect(win.getComputedStyle(doc.querySelector('#t-issue td')!).overflowWrap).to.equal(
      'anywhere',
    );
    // Still a table, for screen readers.
    expect(win.getComputedStyle(doc.getElementById('t-bare')!).display).to.equal('table');
    // A wide table scrolls inside its region, which is no wider than the slide.
    const region = doc.getElementById('region')!;
    expect(region.scrollWidth).to.be.above(region.clientWidth);
    expect(box('region').right).to.be.at.most(box('s-wrapped').right + 0.5);
    // Without a region, its slide scrolls by itself (the page still doesn't).
    const bare = doc.getElementById('s-bare')!;
    expect(bare.scrollWidth).to.be.above(bare.clientWidth);
    await expectNoPageAxeViolations(doc);
  });

  it('a table scroll region on the stage takes the slide gaps, not its 1rem page margin (#62)', async () => {
    iframe = await frame(
      `<main><uvalib-slides theme="navy"><section id="a"><h2 id="h">Table</h2>
        <div class="uvalib-table-scroll" id="region" role="region" tabindex="0" aria-labelledby="h">
          <table><caption>T</caption><tr><th scope="col">A</th></tr><tr><td>1</td></tr></table></div>
      </section></uvalib-slides></main>`,
    );
    const win = iframe.contentWindow!;
    await waitUntil(() => win.customElements.get('uvalib-slides'), 'defined', { timeout: 5000 });
    expect(
      win.getComputedStyle(iframe.contentDocument!.getElementById('region')!).marginBlockEnd,
    ).to.equal('0px');
  });

  // Issue #63: <uvalib-qr show-link> on a navy slide had a navy link (about 1.2:1), in rem.
  it('a QR code’s visible address takes the slide’s link colour, scales and runs wider (#63)', async () => {
    const qr = (id: string) =>
      `<uvalib-qr id="${id}" value="https://dougchestnut.github.io/ai-project-pres/" size="6em" show-link></uvalib-qr>`;
    const body = `<main><uvalib-slides theme="navy">
      <section id="plain"><h1>Thank you</h1>${qr('q-plain')}</section>
      <section id="boxed"><h2>Get these slides</h2><div class="uvalib-slide__callout">${qr('q-boxed')}</div></section>
      <section id="light" class="uvalib-slide--light"><h2>On a light slide</h2>${qr('q-light')}</section>
    </uvalib-slides></main>`;
    for (const width of [960, 1920]) {
      iframe = await frame(body, {
        width,
        height: (width * 9) / 16,
        head: `<script type="module" src="${CDN}uvalib-qr.js"></script>`,
      });
      const win = iframe.contentWindow!;
      const doc = iframe.contentDocument!;
      await waitUntil(
        () => win.customElements.get('uvalib-slides') && win.customElements.get('uvalib-qr'),
        'defined',
        { timeout: 5000 },
      );
      const deck = doc.querySelector('uvalib-slides') as Deck;
      await waitUntil(() => deck.slides?.length === 3, 'upgraded');
      for (const id of ['plain', 'boxed', 'light']) {
        await deck.goTo(id);
        const host = doc.getElementById(`q-${id}`)!;
        await waitUntil(() => host.shadowRoot?.querySelector('.qr-link a'), 'link drawn');
        const a = host.shadowRoot!.querySelector<HTMLAnchorElement>('.qr-link a')!;
        const slide = doc.getElementById(id)!;
        const bg = background(
          win,
          id === 'boxed' ? slide.querySelector('.uvalib-slide__callout')! : slide,
        );
        const color = win.getComputedStyle(a).color;
        expect(contrast(color, bg), `${id} at ${width}px: ${color} on ${bg}`).to.be.at.least(4.5);
        // 0.75em of the slide's text, so it scales with the stage (a slide's em is width / 60).
        const slideEm = px(win.getComputedStyle(slide).fontSize);
        expect(slideEm).to.be.closeTo(width / 60, 0.5);
        expect(px(win.getComputedStyle(a).fontSize)).to.be.closeTo(
          0.75 * px(win.getComputedStyle(host).fontSize),
          0.5,
        );
        // Wider than the 6em tile, so the address doesn't break into a column, starting at the
        // tile's left edge (issue #64), never left of it.
        const tile = host.shadowRoot!.querySelector('.qr-tile')!.getBoundingClientRect();
        const link = host.shadowRoot!.querySelector('.qr-link')!.getBoundingClientRect();
        expect(link.width).to.be.above(tile.width);
        expect(Math.abs(link.left - tile.left)).to.be.below(1);
        // Inside its box: the slide's padding, or the callout's border.
        const box = (
          id === 'boxed' ? slide.querySelector('.uvalib-slide__callout')! : slide
        ).getBoundingClientRect();
        const pad = px(
          win.getComputedStyle(
            id === 'boxed' ? slide.querySelector('.uvalib-slide__callout')! : slide,
          ).paddingInlineStart,
        );
        expect(link.left).to.be.at.least(box.left + pad - 1);
      }
      // A code centred on its slide can centre the address under it.
      const centred = doc.getElementById('q-plain')!;
      centred.style.setProperty('--uvalib-qr-link-align', 'center');
      await deck.goTo('plain');
      const t = centred.shadowRoot!.querySelector('.qr-tile')!.getBoundingClientRect();
      const l = centred.shadowRoot!.querySelector('.qr-link')!.getBoundingClientRect();
      expect(Math.abs(l.left + l.width / 2 - (t.left + t.width / 2))).to.be.below(1);
      iframe.remove();
      iframe = undefined;
    }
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
