// edition-epub.css and edition-print.css (issue #42): edition.css rewritten for EPUB 3 reading
// systems and PDFs (scripts/edition-epub.mjs). Checks the built files use none of the CSS that
// reading systems lack, and that every class edition.css styles is styled here too, or is
// deliberately left out. test/edition-epub.test.ts compares the rendering with the web edition.
// Real reading systems and epubcheck can't run here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { editionEpub, parse, splitTop } from '../scripts/edition-epub.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => readFileSync(join(root, 'dist', name), 'utf8');
const web = read('edition.css');
const epub = read('edition-epub.css');
const print = read('edition-print.css');

/**
 * What EPUB reading systems handle unevenly or not at all (older WebKit in Apple Books and
 * Kobo, Adobe's RMSDK, e-ink readers), and what a download has no use for. A selector or
 * declaration a reader can't parse is dropped whole, which is how `:where()` left ETC's
 * downloads unstyled.
 */
const UNSUPPORTED = [
  [':where()', /:where\(/],
  [':is()', /:is\(/],
  [':has()', /:has\(/],
  ['light-dark()', /light-dark\(/],
  ['@layer', /@layer\b/],
  ['@container', /@container\b/],
  ['@supports', /@supports\b/],
  ['@import', /@import\b/],
  ['@font-face (a web font)', /@font-face\b/],
  ['font-family (the reader chooses)', /font-family\s*:/],
  ['var()', /\bvar\(/],
  ['a custom property', /(^|[\s;{])--[\w-]+\s*:/],
  ['clamp()', /\bclamp\(/],
  ['min()', /\bmin\(/],
  ['max()', /\bmax\(/],
  ['calc()', /\bcalc\(/],
  ['lh or rlh units', /\d(r?lh)\b/],
  ['ch units', /\dch\b/],
  [
    'a logical property',
    /(^|[\s;{])[\w-]*-(inline|block)(-start|-end)?\s*:|(^|[\s;{])inset[\w-]*\s*:/,
  ],
  ['text-align: start or end', /text-align\s*:\s*(start|end)\b/],
  ['::before or ::after (CSS 2 readers know only one colon)', /::(before|after)/],
  ['alternative text for generated content', /content\s*:[^;]*['")]\s*\/\s*['"]/],
  ['flex gap', /(^|[\s;{])gap\s*:/],
  ['forced colours', /forced-colors/],
  ['prefers-color-scheme', /prefers-color-scheme/],
  [':hover, :focus-visible, :target (nothing to point at)', /:(hover|focus-visible|target)\b/],
  ['the toggles', /uvalib-edition(__|--(?!unclear-underline\b))/],
];

for (const [name, css] of [
  ['edition-epub.css', epub],
  ['edition-print.css', print],
])
  test(`${name} uses none of the CSS reading systems lack`, () => {
    for (const [what, re] of UNSUPPORTED) assert.doesNotMatch(css, re, `${name}: ${what}`);
  });

test('edition-epub.css has nothing paged: no @page, no @media; edition-print.css has the page', () => {
  assert.doesNotMatch(epub, /@page|@media/);
  assert.match(
    print,
    /@page \{\n {2}margin: 2cm 2\.2cm 2\.4cm;\n {2}@bottom-center \{\n {4}content: counter\(page\);/,
  );
  assert.match(print, /@page :first \{\n {2}@bottom-center \{\n {4}content: none;/);
  // Every rule but the pages is for print only, and wins as edition.css's print rules do.
  const nodes = parse(print);
  assert.deepEqual(
    nodes.map((n) => n.prelude),
    ['@page', '@page :first', '@media print'],
  );
  for (const rule of nodes[2].children)
    for (const d of rule.children)
      assert.match(d.value, /!important$/, `${rule.prelude} ${d.prop}`);
});

/** The classes a sheet's selectors name. */
function classes(css) {
  const out = new Set();
  const walk = (nodes) => {
    for (const n of nodes) {
      if (!('children' in n)) continue;
      if (n.prelude.startsWith('@')) walk(n.children);
      else
        for (const s of splitTop(n.prelude))
          for (const m of s.matchAll(/\.([A-Za-z][\w-]*)/g)) out.add(m[1]);
    }
  };
  walk(parse(css));
  return out;
}

/** Left out of the downloads on purpose: the toggles and their switches (nothing interactive). */
const INTERACTIVE = [
  'uvalib-edition__lines',
  'uvalib-edition__readings',
  'uvalib-edition--lines',
  'uvalib-edition--readings',
];
/** Readings: titles left alone in the EPUB (nothing shows a title there); shown in print. */
const READINGS = ['orig', 'reg', 'sic', 'corr'];

test('every class edition.css styles is styled for the downloads, or deliberately not', () => {
  const ours = classes(epub);
  const printed = classes(print);
  const missing = [...classes(web)].filter((c) => !ours.has(c)).sort();
  assert.deepEqual(missing, [...INTERACTIVE, ...READINGS].sort());
  for (const c of READINGS) assert.ok(printed.has(c), `${c} in edition-print.css`);
  for (const c of [...ours, ...printed]) assert.ok(!INTERACTIVE.includes(c), c);
});

test('the colours are fixed light values; muted text at least 7:1 on white', () => {
  const lum = (hex) => {
    const [r, g, b] = hex.match(/[\da-f]{2}/gi).map((v) => {
      const s = parseInt(v, 16) / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  // Text colours (not borders): each at least 7:1 on white.
  const text = [...`${epub}${print}`.matchAll(/(?:^|[\s;{])color:\s*(#[\da-f]{6})/gi)].map(
    (m) => m[1],
  );
  assert.ok(text.length > 5);
  for (const c of new Set(text)) assert.ok(1.05 / (lum(c) + 0.05) >= 7, `${c} on white`);
  // The body text colour is the reader's: no colour on body.
  assert.doesNotMatch(epub, /^body, \.uvalib-edition \{[^}]*\bcolor:/m);
});

test('notes in verse lines, quotations and the unclear modifier reach both files (issues #43-#45)', () => {
  // The line's indent cancelled in the note's em, one rule per indent, no calc() or var().
  for (const [c, em] of [
    ['', '2.2222'],
    ['.rend-indent', '4.4444'],
    ['.rend-indent2', '6.6667'],
    ['.rend-indent3', '8.8889'],
    ['.rend-indent4', '11.1111'],
  ])
    assert.match(
      epub,
      new RegExp(
        `^\\.l${c.replace('.', '\\.')} > aside\\.note:not\\(\\.note-foot\\):not\\(\\.note-end\\) \\{\\n  margin-left: -${em}em;`,
        'm',
      ),
    );
  assert.match(
    epub,
    /^\.l\[data-n\] > aside\.note:not\(\.note-foot\):not\(\.note-end\) \{\n {2}margin-right: -2\.5rem;/m,
  );
  // Quotations upright: italic only on the epigraph (and .stage, .argument, .dedication, .gap).
  assert.doesNotMatch(epub, /^blockquote, [^{]*\{[^}]*font-style: italic/m);
  assert.match(epub, /^\.epigraph \{\n {2}font-style: italic;/m);
  assert.match(
    epub,
    /^\.epigraph i, \.epigraph em, \.epigraph cite, [^{]*\{\n {2}font-style: normal;/m,
  );
  // The modifier as an ancestor class (body in a download), the toggles' rules still dropped.
  assert.match(
    epub,
    /^\.uvalib-edition--unclear-underline \.unclear:not\(:empty\) \{\n {2}text-decoration: underline dotted #4b5563;/m,
  );
  assert.match(
    epub,
    /^\.uvalib-edition--unclear-underline \.unclear:not\(:empty\):after \{\n {2}content: ' \(unclear\)';\n {2}position: absolute;/m,
  );
  assert.doesNotMatch(
    epub,
    /unclear-underline \.uvalib-edition|\.uvalib-edition\.uvalib-edition--/,
  );
});

test('a rule the rewrite cannot express fails the build instead of going missing', () => {
  const page = '@page { margin: 1cm; }';
  const run = (css) => () =>
    editionEpub(`${css} @media print { :where(.uvalib-edition) { color: #000; } }`, page);
  assert.throws(
    run(':where(.uvalib-edition) :where(.lg:has(.x)) { color: red; }'),
    /needs :has\(\)/,
  );
  assert.throws(
    run(':where(.uvalib-edition) :where(p:not(.a *)) { color: red; }'),
    /not a simple selector/,
  );
  assert.throws(run(':where(.uvalib-edition) :where(p) { color: var(--x); }'), /no fallback/);
  assert.throws(run(':where(.uvalib-edition) :where(p) { width: min(1em, 2px); }'), /lack/);
  assert.throws(run('@layer x { p { color: red; } }'), /unexpected @layer/);
  assert.throws(run('.elsewhere { color: red; }'), /not inside \.uvalib-edition/);
});

test('the built files are the rewrite of edition.ts as it is', async () => {
  const { edition, editionPage } = await import('../dist/styles/edition.js');
  const out = editionEpub(edition.cssText, editionPage.cssText);
  assert.equal(out.epub, epub);
  assert.equal(out.print, print);
});
