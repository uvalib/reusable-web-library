// Cases shared by test/edition.test.ts (edition.css, in .uvalib-edition) and
// test/edition-epub.test.ts (edition-epub.css and edition-print.css, straight in the body):
// notes inside verse lines (issue #43), italics in quotations and epigraphs (issue #44) and
// the unclear-underline modifier (issue #45). Each check takes the rendered document.
import { expect } from '@open-wc/testing';

const INDENTS = ['', 'rend-indent', 'rend-indent2', 'rend-indent3', 'rend-indent4'];

/** A note as ETC's converter writes a TEI `<note place="right">` inside an `<l>`. */
const note = (id: string) =>
  `<sup class="noteref"><a href="#${id}">1</a></sup>
  <aside class="note note-right" role="note" id="${id}"><a class="note-n" href="#r-${id}">1</a> <div class="note-body"><span class="p">Eccles. xii. A note long enough to wrap onto a second line in the box, so the hanging indent would show.</span></div></aside>`;

/** One stanza without line numbers and one with (numbers on every other line). */
export const VERSE_NOTES = ['plain', 'numbered']
  .map(
    (kind) =>
      `<div class="lg" id="vn-${kind}">${INDENTS.map(
        (c, i) =>
          `<div class="l ${c}"${kind === 'numbered' && i % 2 === 0 ? ` data-n="${i + 1}"` : ''}>The wisdom of thy God, line ${i + 1}${note(`vn-${kind}-${i}`)}</div>`,
      ).join('')}</div>`,
  )
  .join('');

/** Every note inside a line: flush with its stanza, one width, number beside text, inside the border. */
export function checkVerseNotes(doc: Document) {
  const win = doc.defaultView!;
  for (const kind of ['plain', 'numbered']) {
    const lg = doc.getElementById(`vn-${kind}`)!.getBoundingClientRect();
    const notes = [...doc.querySelectorAll<HTMLElement>(`#vn-${kind} aside.note`)];
    expect(notes.length).to.equal(INDENTS.length);
    for (const el of notes) {
      const s = win.getComputedStyle(el);
      const box = el.getBoundingClientRect();
      const what = `${kind} ${el.parentElement!.className}`;
      expect(s.textIndent, what).to.equal('0px');
      expect(box.left, `${what} left`).to.be.closeTo(lg.left, 0.5);
      expect(box.right, `${what} right`).to.be.closeTo(lg.right, 0.5);
      // The number inside the box, beside the first line of the text.
      const n = el.querySelector('.note-n')!.getBoundingClientRect();
      const border = parseFloat(s.borderLeftWidth);
      expect(n.left, `${what} number`).to.be.at.least(box.left + border - 0.5);
      const range = doc.createRange();
      range.selectNodeContents(el.querySelector('.note-body .p')!.firstChild!);
      const first = range.getClientRects()[0]!;
      expect(first.left, `${what} text beside the number`).to.be.at.least(n.right);
      expect(first.top, `${what} text on the number's line`).to.be.closeTo(n.top, n.height);
      // The first line's text inside the border (in print, the border is drawn round it).
      expect(first.left, `${what} text inside the border`).to.be.at.least(box.left + border);
    }
    // All one width, within a pixel's rounding (Firefox lays out to 1/60px).
    const widths = notes.map((el) => el.getBoundingClientRect().width);
    expect(Math.max(...widths) - Math.min(...widths), `${kind} widths ${widths}`).to.be.below(1);
  }
  // With line numbers or without, the same width.
  const w = (kind: string) =>
    doc.querySelector(`#vn-${kind} aside.note`)!.getBoundingClientRect().width;
  expect(w('numbered')).to.be.closeTo(w('plain'), 0.5);
}

/** Quotations with italics inside them, and an epigraph with a blockquote and a source. */
export const QUOTATIONS = `<section id="quotes">
  <blockquote id="q-bq"><p class="p">Upright, with <i>a title</i> and <em>emphasis</em>.</p></blockquote>
  <div class="quote" id="q-quote"><p class="p">A <span class="rend-italic">Monthly Magazine</span> list.</p></div>
  <div class="q" id="q-q">A <cite>British Critic</cite> passage.</div>
  <div class="cit" id="q-cit"><div class="quote"><p class="p">Quoted <i>Miscellanies</i>.</p></div><span class="bibl">Source, <i>A Book</i></span></div>
  <div class="epigraph" id="q-ep"><blockquote><p class="p">Short, with <i>a title</i>, <span class="rend-it">it</span> and <em>em</em>.</p></blockquote>
    <div class="cit"><div class="quote">Nested <cite>Work</cite></div><span class="bibl">Pope, <i>An Essay on Man</i></span></div></div>
</section>`;

export function checkQuotations(doc: Document) {
  const win = doc.defaultView!;
  const style = (sel: string) => win.getComputedStyle(doc.querySelector(sel)!).fontStyle;
  // Quotations upright, their italics italic.
  for (const q of ['#q-bq', '#q-quote', '#q-q', '#q-cit', '#q-cit .quote'])
    expect(style(q), q).to.equal('normal');
  // Still set apart by the theme's orange rule.
  const bq = win.getComputedStyle(doc.querySelector('#q-bq')!);
  expect([bq.borderLeftStyle, bq.borderLeftColor]).to.deep.equal(['solid', 'rgb(229, 114, 0)']);
  for (const i of [
    '#q-bq i',
    '#q-bq em',
    '#q-quote .rend-italic',
    '#q-q cite',
    '#q-cit i',
    '#q-cit .bibl i',
  ])
    expect(style(i), i).to.equal('italic');
  expect(style('#q-cit .bibl')).to.equal('normal');
  // The epigraph italic, a blockquote and a quotation inside it too; italics inside it upright,
  // its source upright with its italics italic.
  for (const e of ['#q-ep', '#q-ep blockquote', '#q-ep .quote'])
    expect(style(e), e).to.equal('italic');
  for (const i of ['#q-ep blockquote i', '#q-ep .rend-it', '#q-ep em', '#q-ep .quote cite'])
    expect(style(i), i).to.equal('normal');
  expect(style('#q-ep .bibl')).to.equal('normal');
  expect(style('#q-ep .bibl i')).to.equal('italic');
}

/** Unclear readings: one with text, one empty (an illegible word left out). */
export const UNCLEAR = `<p class="p" id="unclear">De <span class="unclear" id="u-word">Venere</span> and <span class="unclear" id="u-empty"></span>.</p>`;

/**
 * The unclear readings with the modifier on (`on`) or off: a muted dotted underline and hidden
 * "(unclear)", or the default [?]; an empty one keeps its [?] either way. Returns the
 * underline's colour.
 */
export function checkUnclear(doc: Document, on: boolean, web: boolean): string {
  const win = doc.defaultView!;
  const word = win.getComputedStyle(doc.getElementById('u-word')!);
  const after = win.getComputedStyle(doc.getElementById('u-word')!, '::after');
  const empty = win.getComputedStyle(doc.getElementById('u-empty')!, '::after');
  const mark = web ? '"[?]" / "(unclear)"' : '"[?]"';
  expect(empty.content).to.equal(mark);
  expect(empty.position).to.equal('static');
  if (!on) {
    expect(after.content).to.equal(mark);
    expect(word.textDecorationLine).to.equal('none');
    return '';
  }
  expect([word.textDecorationLine, word.textDecorationStyle]).to.deep.equal([
    'underline',
    'dotted',
  ]);
  expect(parseFloat(word.textUnderlineOffset)).to.be.greaterThan(0);
  expect([
    after.content,
    after.position,
    after.width,
    after.clipPath,
    after.display,
    after.visibility,
  ]).to.deep.equal(['" (unclear)"', 'absolute', '1px', 'inset(50%)', 'block', 'visible']);
  if (!web) expect(after.clip).to.equal('rect(0px, 0px, 0px, 0px)');
  return word.textDecorationColor;
}
