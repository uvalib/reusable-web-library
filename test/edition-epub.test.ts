// edition-epub.css and edition-print.css (issue #42): edition.css for EPUB and PDF downloads.
// The playground's sample text (site/src/presets.ts), plus the class combinations ETC's
// converted texts use most, rendered twice: inside .uvalib-edition with edition.css alone (the
// web edition), and as an EPUB content document holds it (the body, no wrapper) with
// edition-epub.css alone. Their computed styles must match, apart from the differences
// listed in EXPECTED; then print (edition-print.css on top), contrast and axe.
//
// Real reading systems (Apple Books, Kobo, Thorium, Adobe Digital Editions) and epubcheck
// can't run here: test/edition-epub.test.mjs checks the sheets avoid what they lack.
import { expect } from '@open-wc/testing';
import { emulateMedia } from '@web/test-runner-commands';
import { expectNoAxeViolations } from './helpers/axe.js';
import { EDITION_SAMPLE } from '../site/src/presets.js';
import {
  QUOTATIONS,
  UNCLEAR,
  VERSE_NOTES,
  checkQuotations,
  checkUnclear,
  checkVerseNotes,
} from './helpers/edition-cases.js';

const CDN = `${location.origin}/dist-cdn/`;

/** The class combinations ETC's 13,000 texts use most (counted in its converted fragments). */
const ETC_CASES = `<section class="div" id="etc">
  <h2 class="head rend-inline">An inline head</h2>
  <h3 class="head head-sub">A subheading</h3>
  <h4 class="head rend-left">A left head</h4>
  <p class="head">A minor head</p>
  <p class="head list-head">A list head</p>
  <ul class="list list-simple"><li>Simple list</li></ul>
  <ul class="list list-castlist"><li>Cast list</li></ul>
  <ol class="list"><li><span class="label">a.</span> Numbered</li></ol>
  <p class="p rend-no-indent">Not indented.</p>
  <p class="p rend-indent">Indented.</p>
  <p class="p rend-hang">Hanging.</p>
  <p class="p"><span class="hi rend-hang">hanging phrase</span> <span class="hi rend-indent">x</span>
    <span class="rend-smallcaps">small caps</span> <span class="rend-italic">italic
    <span class="rend-roman">roman</span></span> <span class="rend-sup">sup</span>
    <abbr title="instant">inst</abbr> <span class="reg" title="Original: tenn">ten</span>
    <span class="gap">illegible</span></p>
  <div class="lg"><div class="lg"><div class="l rend-indent2">A deep line</div></div></div>
  <div class="figure"><span class="head">Figure head</span><span class="figDesc">A description</span></div>
  <div class="figure"><p class="head">Figure head in a p</p></div>
  <aside class="note note-head" id="nh"><div class="note-body"><p class="p">A note on a head.</p></div></aside>
  <div class="titlePage"><span class="docTitle"><span class="titlePart">A Title</span></span>
    <span class="titlePart titlePart-sub">A subtitle</span><span class="docAuthor">An Author</span>
    <span class="docImprint">Richmond, 1859</span></div>
  <div class="argument"><p class="p">The argument.</p></div>
  <div class="trailer">The end.</div>
  <p class="stage rend-roman">A roman stage direction.</p>
  <div class="cit"><div class="quote"><p class="p">A quotation.</p></div><span class="bibl">A source</span></div>
  <div class="table-wrap"><table><tr><th>Head</th><td>Cell</td></tr></table></div>
  <p class="p">one <span class="lb"></span>two <br class="lb">three <del class="del">gone</del></p>
  <div class="textbreak"></div>
  <span class="pb" data-n="3"><span class="pb-n">p. 3</span></span>
  ${VERSE_NOTES}${QUOTATIONS}${UNCLEAR}
</section>`;

/** The sample's text without its .uvalib-edition wrapper, as an EPUB content document has it. */
const INNER = EDITION_SAMPLE.replace(/^<div class="uvalib-edition" lang="en">/, '').replace(
  /<\/div>\s*$/,
  '',
);

async function frame(head: string, body: string, bodyClass = ''): Promise<Document> {
  const iframe = document.createElement('iframe');
  iframe.style.cssText = 'width: 1000px; height: 900px; border: 0';
  iframe.srcdoc = `<!doctype html><html lang="en"><head><title>Edition</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />${head}</head>
    <body class="${bodyClass}">${body}</body></html>`;
  document.body.append(iframe);
  await new Promise((r) => iframe.addEventListener('load', r, { once: true }));
  iframe.contentDocument!.addEventListener('click', (e) => e.preventDefault()); // never navigate
  return iframe.contentDocument!;
}

const link = (name: string) => `<link rel="stylesheet" href="${CDN}${name}" />`;
/** The web edition: edition.css alone (its light fallbacks), the text in .uvalib-edition. */
const web = () =>
  frame(
    `<style>body { margin: 0 }</style>${link('edition.css')}`,
    `<div class="uvalib-edition" lang="en">${INNER}${ETC_CASES}</div>`,
  );
/**
 * The download: edition-epub.css (and edition-print.css), the text straight in the body. The
 * reader's text size stands in for the web edition's 1.125rem (18px); the sheets come after
 * it, so print's 11pt wins.
 */
const epub = (print = false, body = `${INNER}${ETC_CASES}`, bodyClass = '') =>
  frame(
    `<style>body { margin: 0; font-size: 18px }</style>${link('edition-epub.css')}${
      print ? link('edition-print.css') : ''
    }`,
    body,
    bodyClass,
  );
/** The cases for issues #43 to #45, as a download has them. */
const CASES = `${VERSE_NOTES}${QUOTATIONS}${UNCLEAR}`;

const PROPS = [
  'display',
  'position',
  'margin-top',
  'margin-right',
  'margin-bottom',
  'margin-left',
  'padding-top',
  'padding-right',
  'padding-bottom',
  'padding-left',
  'border-top-width',
  'border-top-style',
  'border-top-color',
  'border-bottom-width',
  'border-bottom-style',
  'border-bottom-color',
  'border-left-width',
  'border-left-style',
  'border-left-color',
  'text-indent',
  'text-align',
  'font-style',
  'font-weight',
  'font-variant-caps',
  'font-size',
  'line-height',
  'vertical-align',
  'letter-spacing',
  'white-space',
  'text-decoration-line',
  'text-decoration-style',
  'list-style-type',
  'color',
  'background-color',
  'content',
  'overflow',
  'break-inside',
  'break-after',
];

const TEXT = 'rgb(43, 43, 43)'; // the web edition's text colour; a download leaves it to the reader
const BLACK = 'rgb(0, 0, 0)';

/**
 * Differences by design: `${element} ${property}` (element as `name(tag.class)`, pseudo after).
 * - readings (title on .orig, .reg, .sic, .corr): no dotted underline in a download;
 * - room for line numbers only on numbered lines (no :has());
 * - the inline note box without its grey fill;
 * - the space after a note's number as its margin, not the flex gap;
 * - a note in an unnumbered line of a numbered stanza: no line-number room to cancel.
 */
const EXPECTED = [
  /^(span\.orig|span\.sic|span\.reg) text-decoration-(line|style)$/,
  /^div\.l(\.rend-indent\d?)? padding-right$/,
  /^aside\.note\.note-(inline|head|right) background-color$/,
  /^a\.note-n margin-right$/,
  /^aside\.note\.note-right margin-right$/,
];

const name = (el: Element) => `${el.localName}${[...el.classList].map((c) => `.${c}`).join('')}`;

/** Every computed difference between the two renderings, as `element[pseudo] prop: web | epub`. */
function differences(a: Document, b: Document, print = false): string[] {
  const xs = [...a.querySelectorAll('.uvalib-edition *')];
  const ys = [...b.body.querySelectorAll('*')];
  expect(ys.map(name)).to.deep.equal(xs.map(name));
  const out: string[] = [];
  xs.forEach((x, i) => {
    for (const pseudo of ['', '::before', '::after']) {
      const s = a.defaultView!.getComputedStyle(x, pseudo);
      const t = b.defaultView!.getComputedStyle(ys[i]!, pseudo);
      for (const p of PROPS) {
        const ltr = (c: string) => ({ start: 'left', end: 'right' })[c] ?? c;
        let v = s.getPropertyValue(p);
        let w = t.getPropertyValue(p);
        // Alternative text for generated content (`content: x / ''`) is web-only.
        if (p === 'content') v = v.replace(/ \/ .*$/, '');
        // start and end are left and right in left-to-right text.
        if (p === 'text-align') [v, w] = [ltr(v), ltr(w)];
        // Colours left to the reading system: the web's text colour is the reader's own.
        if (/color$/.test(p) && v === TEXT && w === BLACK && !print) continue;
        if (v === w) continue;
        const key = `${name(x)}${pseudo} ${p}`;
        if (EXPECTED.some((re) => re.test(key))) continue;
        out.push(`${key}: ${v} | ${w}`);
      }
    }
  });
  return out;
}

const lum = (c: string) => {
  const [r, g, b] = c
    .match(/[\d.]+/g)!
    .slice(0, 3)
    .map((v) => {
      const s = Number(v) / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
};

describe('edition-epub.css', function () {
  this.timeout(10000);
  afterEach(async () => {
    document.querySelectorAll('iframe').forEach((f) => f.remove());
    await emulateMedia({ media: 'screen' });
  });

  it('matches the web edition, element by element, with no .uvalib-edition wrapper', async () => {
    const [a, b] = await Promise.all([web(), epub()]);
    expect(differences(a, b)).to.deep.equal([]);
  });

  it('print: matches the web edition printed, with edition-print.css on top', async () => {
    await emulateMedia({ media: 'print' });
    const [a, b] = await Promise.all([web(), epub(true)]);
    expect(differences(a, b, true)).to.deep.equal([]);
    const cs = (sel: string, pseudo?: string) =>
      b.defaultView!.getComputedStyle(b.querySelector(sel)!, pseudo);
    expect(cs('body').color).to.equal(BLACK);
    expect(parseFloat(cs('body').fontSize)).to.be.closeTo((11 * 4) / 3, 0.01); // 11pt
    // Readings shown inline: a printed page can't be hovered.
    // Chromium joins the computed strings ('" [Regularized: weather]"'); Firefox and WebKit keep
    // them apart ('" [" "Regularized: weather" "]"'). What's drawn is their concatenation.
    const strings = (c: string) =>
      [...c.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1]).join('');
    expect(strings(cs('.orig[title]', '::after').content)).to.equal(' [Regularized: weather]');
    expect(cs('.lg').breakInside).to.equal('avoid');
    // The page: margins, and its number at the foot (none on the first, a title page).
    const pages = [...b.styleSheets]
      .flatMap((s) => [...s.cssRules])
      .filter((r): r is CSSPageRule => r.constructor.name === 'CSSPageRule'); // the frame's own
    expect(pages.map((p) => p.selectorText)).to.deep.equal(['', ':first']);
    expect(pages[0]!.style.marginTop).to.equal('2cm');
    // Page-margin boxes are drawn only by engines that parse them (Chromium; CSSMarginRule).
    // Firefox and WebKit drop the @bottom-center rules from the CSSOM (no page numbers there,
    // nothing else changes), so read the shipped sheet's own text instead.
    const [first, rest] =
      'CSSMarginRule' in window
        ? [pages[0]!.cssText, pages[1]!.cssText]
        : (await (await fetch(`${CDN}edition-print.css`)).text()).split(/@page\s*:first/);
    expect(first).to.match(/@bottom-center\s*\{[^}]*content:\s*counter\(page\)/);
    expect(rest).to.match(/@bottom-center\s*\{[^}]*content:\s*none/);
  });

  it('keeps the look: italics, small caps, note size, line numbers, ornaments', async () => {
    const b = await epub();
    const win = b.defaultView!;
    const $ = (sel: string) => b.querySelector<HTMLElement>(sel)!;
    const cs = (sel: string, pseudo?: string) => win.getComputedStyle($(sel), pseudo);
    expect(cs('.stage').fontStyle).to.equal('italic');
    expect(cs('.epigraph').fontStyle).to.equal('italic');
    expect(cs('.speaker').fontVariantCaps).to.equal('small-caps');
    expect(cs('#etc .rend-smallcaps').fontVariantCaps).to.equal('small-caps');
    expect(parseFloat(cs('.footnotes').fontSize)).to.be.closeTo(18 * 0.875, 0.1);
    expect(cs('#etc p.head').marginTop).to.equal('0px'); // p.head keeps the paragraph margin
    expect(cs('#letter').marginTop).to.equal('32px'); // h2.head keeps the heading's
    // The line number: absolutely placed at the line's end, level with its first line of text.
    const line = $('.l[data-n]').getBoundingClientRect();
    expect(cs('.l[data-n]', '::after').content).to.equal('"5"');
    expect(cs('.l[data-n]', '::after').position).to.equal('absolute');
    expect(cs('.l[data-n]', '::after').right).to.equal('0px');
    expect(parseFloat(cs('.l[data-n]').paddingRight)).to.equal(40);
    expect(line.right).to.equal(b.body.getBoundingClientRect().right);
    // Ornaments: a centred ⁂ (no alternative text: what a reading system reads, if anything,
    // is up to it).
    expect(cs('hr.ornament', '::before').content).to.equal('"⁂"');
    expect(cs('hr.ornament').textAlign).to.equal('center');
    // The notes: the number and the text side by side, 0.6em apart, without flex gap.
    const n = $('.note-foot .note-n').getBoundingClientRect();
    const body = $('.note-foot .note-body').getBoundingClientRect();
    expect(body.left - n.right).to.be.closeTo(18 * 0.875 * 0.6, 0.5);
    expect(body.top).to.be.closeTo(n.top, 1);
    // No web font, no font forced: the reader's own.
    expect(cs('body').fontFamily).to.equal(win.getComputedStyle(b.documentElement).fontFamily);
  });

  it('hides the screen-reader words with CSS 2 clip as well as clip-path', async () => {
    const b = await epub();
    for (const [sel, words] of [
      ['ins.add', '"added: "'],
      ['del.del:not(:empty)', '"deleted: "'],
      ['.noteref a', '"Note "'],
    ] as const) {
      const s = b.defaultView!.getComputedStyle(b.querySelector(sel)!, '::before');
      expect([s.content, s.position, s.width, s.clip, s.clipPath], sel).to.deep.equal([
        words,
        'absolute',
        '1px',
        'rect(0px, 0px, 0px, 0px)',
        'inset(50%)',
      ]);
    }
    const empty = b.defaultView!.getComputedStyle(b.querySelector('del.del:empty')!, '::before');
    expect([empty.content, empty.position, empty.clip]).to.deep.equal([
      '"[deletion]"',
      'static',
      'auto',
    ]);
  });

  // Issue #43: notes inside verse lines, every indent, with and without line numbers.
  for (const print of [false, true])
    it(`a note inside a verse line is flush with the stanza, its text inside the box (${print ? 'PDF' : 'EPUB'})`, async () => {
      if (print) await emulateMedia({ media: 'print' });
      const b = await epub(print, CASES);
      checkVerseNotes(b);
      // No calc() or var(): the line's indent in the note's em, from one table.
      expect(
        b.defaultView!.getComputedStyle(b.querySelector('#vn-plain aside.note')!).marginLeft,
      ).to.not.equal('0px');
    });

  // Issue #44: quotations upright, epigraphs italic with their italics upright.
  for (const print of [false, true])
    it(`quotations are upright and keep their italics; epigraphs italic (${print ? 'PDF' : 'EPUB'})`, async () => {
      if (print) await emulateMedia({ media: 'print' });
      checkQuotations(await epub(print, CASES));
    });

  // Issue #45: the modifier on <body> (no wrapper in a download); fixed grey, 3:1 and more.
  for (const print of [false, true])
    it(`unclear: [?] by default; uvalib-edition--unclear-underline on body underlines (${print ? 'PDF' : 'EPUB'})`, async () => {
      if (print) await emulateMedia({ media: 'print' });
      checkUnclear(await epub(print, CASES), false, false);
      const line = checkUnclear(
        await epub(print, CASES, 'uvalib-edition--unclear-underline'),
        true,
        false,
      );
      expect(line).to.equal('rgb(75, 85, 99)');
      expect(contrast(line, 'rgb(255, 255, 255)')).to.be.at.least(3);
      // On an element round the text (a .uvalib-edition kept in the download) as well.
      checkUnclear(
        await epub(
          print,
          `<div class="uvalib-edition uvalib-edition--unclear-underline">${CASES}</div>`,
        ),
        true,
        false,
      );
    });

  it('muted text and links reach 7:1 on white, and axe passes', async () => {
    const b = await epub();
    const cs = (sel: string, pseudo?: string) =>
      b.defaultView!.getComputedStyle(b.querySelector(sel)!, pseudo);
    const white = 'rgb(255, 255, 255)';
    for (const [what, fg] of [
      ['heading', cs('#letter').color],
      ['stage', cs('.stage').color],
      ['page label', cs('.pb').color],
      ['page link', cs('.pb-image').color],
      ['line number', cs('.l[data-n]', '::after').color],
      ['gap', cs('.gap').color],
      ['note reference', cs('.noteref a').color],
    ])
      expect(contrast(fg!, white), `${what} ${fg}`).to.be.at.least(7);
    // A chapter of an EPUB: no main landmark or h1 of its own (the reading system's).
    await expectNoAxeViolations(b.documentElement, undefined, {
      disable: ['region', 'landmark-one-main', 'page-has-heading-one'],
    });
  });
});
