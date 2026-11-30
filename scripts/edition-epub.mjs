// edition-epub.css and edition-print.css (issue #42): edition.css rewritten, at build time, in
// CSS that EPUB reading systems and a PDF printer handle, so the downloads read like the web
// edition and the two can't drift. Used by scripts/emit-css.mjs and test/edition-epub.test.mjs.
//
// The web sheet (src/styles/edition.ts) scopes every rule as `:where(.uvalib-edition) :where(…)`
// and reads the dark-mode role tokens. Here:
//
// - Selectors are plain and unscoped (`.lg`, `h2`, `.sp > :not(.speaker):not(.stage)`): an EPUB
//   content document, or the HTML a PDF is printed from, holds only the text, and ETC's downloads
//   don't wrap it in `.uvalib-edition`. The wrapper's own rule goes to `body, .uvalib-edition`.
//   `:where()` and `:is()` are expanded into selector lists, `:not(a, b)` into `:not(a):not(b)`,
//   `::before` into `:before`. A rule this can't rewrite (`:has()`, `:not()` of a complex
//   selector) needs an entry in OVERRIDES, or the build fails: edition.ts can't gain a rule
//   that silently goes missing here.
// - Interactive rules are dropped: the line-break and readings toggles and their modifier
//   classes, `:hover`, `:focus-visible`, `:target`, `@media (forced-colors)`. A modifier that
//   is a choice made when publishing (MODIFIERS: `uvalib-edition--unclear-underline`) is kept
//   as an ancestor class, for `<body>` in a download. Readings (`title`
//   on .orig, .reg, .sic, .corr, abbr) keep no dotted underline in the EPUB (nothing there can
//   show a title); the print sheet shows them inline, as edition.css's print rules do.
// - Colours are fixed light values (each `var()` resolved to its light fallback); the body text
//   colour, the font family, the font size and the measure are left to the reading system and
//   the reader, and the inline note box loses its grey fill (a night mode that lightens the text
//   but not the fill would make it unreadable).
// - Logical properties become physical ones (left-to-right, horizontal text), `text-align:
//   start/end` and `float: inline-start/end` become left/right, `hyphens` gains
//   `-webkit-hyphens`, the visually hidden text gains `clip: rect(0 0 0 0)` beside
//   `clip-path`, and `content: x / 'alt'` (alternative text
//   for generated content) is dropped, keeping the plain `content: x` before it.
// - edition.css's `@media print` rules go to edition-print.css (inside `@media print`), after
//   the `@page` margins and page numbers (editionPage in edition.ts), for a PDF printed from the
//   same HTML with both sheets. Nothing in edition-epub.css is paged or print-only. On the web
//   those rules win by coming last (every rule has zero specificity); here they are
//   `!important`, since a plain `a` would lose to `a.note-n`.

/** Strip comments; parse into blocks `{ prelude, children }` and declarations `{ prop, value }`. */
export function parse(css) {
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '');
  let i = 0;
  function block() {
    const out = [];
    for (;;) {
      while (i < src.length && /[\s;]/.test(src[i])) i++;
      if (i >= src.length || src[i] === '}') {
        i++;
        return out;
      }
      const start = i;
      let depth = 0;
      let quote = '';
      for (; i < src.length; i++) {
        const c = src[i];
        if (quote) {
          if (c === '\\') i++;
          else if (c === quote) quote = '';
        } else if (c === '"' || c === "'") quote = c;
        else if (c === '(') depth++;
        else if (c === ')') depth--;
        else if (depth === 0 && (c === '{' || c === ';' || c === '}')) break;
      }
      const text = src.slice(start, i).trim();
      if (src[i] === '{') {
        i++;
        out.push({ prelude: text.replace(/\s+/g, ' '), children: block() });
      } else {
        if (src[i] === ';') i++;
        const colon = text.indexOf(':');
        if (colon < 0) throw new Error(`edition-epub: cannot parse "${text}"`);
        out.push({
          prop: text.slice(0, colon).trim(),
          value: text
            .slice(colon + 1)
            .trim()
            .replace(/\s+/g, ' '),
        });
      }
    }
  }
  return block();
}

/** Serialize parsed nodes back to CSS. */
export function serialize(nodes, indent = '') {
  return nodes
    .map((n) =>
      'prop' in n
        ? `${indent}${n.prop}: ${n.value};`
        : `${indent}${n.prelude} {\n${serialize(n.children, `${indent}  `)}\n${indent}}`,
    )
    .join('\n');
}

/** Split on `sep` outside parentheses, brackets and strings. */
export function splitTop(s, sep = ',') {
  const parts = [];
  let depth = 0;
  let quote = '';
  let start = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quote) {
      if (c === '\\') i++;
      else if (c === quote) quote = '';
    } else if (c === '"' || c === "'") quote = c;
    else if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if (depth === 0 && c === sep) {
      parts.push(s.slice(start, i).trim());
      start = i + 1;
    }
  }
  parts.push(s.slice(start).trim());
  return parts;
}

/** The index of the parenthesis closing the one at `open`. */
function closing(s, open) {
  let depth = 0;
  for (let i = open; i < s.length; i++) {
    if (s[i] === '(') depth++;
    else if (s[i] === ')' && --depth === 0) return i;
  }
  throw new Error(`edition-epub: unbalanced parentheses in "${s}"`);
}

/** `:where()` and `:is()` expanded into the plain selectors they stand for. */
export function expand(sel) {
  const m = /:(where|is)\(/.exec(sel);
  if (!m) return [sel.replace(/\s+/g, ' ').trim()];
  const open = m.index + m[0].length - 1;
  const end = closing(sel, open);
  return splitTop(sel.slice(open + 1, end)).flatMap((arg) =>
    expand(sel.slice(0, m.index) + arg + sel.slice(end + 1)),
  );
}

/** `:not(a, b)` as `:not(a):not(b)`; throws on a complex argument (`:not(.figure *)`). */
function splitNot(sel) {
  let out = sel;
  let from = 0;
  for (;;) {
    const at = out.indexOf(':not(', from);
    if (at < 0) return out;
    const end = closing(out, at + 4);
    const args = splitTop(out.slice(at + 5, end));
    for (const a of args)
      if (!/^[\w.#:[\]="'-]+$/.test(a) || a.includes(':not('))
        throw new Error(`edition-epub: :not(${a}) in "${sel}" is not a simple selector`);
    const chain = args.map((a) => `:not(${a})`).join('');
    out = out.slice(0, at) + chain + out.slice(end + 1);
    from = at + chain.length;
  }
}

/** What a reading system or a printed page cannot use: the toggles, hover, focus, targets. */
const INTERACTIVE = /uvalib-edition(__|--(?!unclear-underline\b))|:hover|:focus-visible|:target/;

/**
 * Modifiers that are not toggles (a choice made when the text is published), kept as an
 * ancestor class: on the edition or an ancestor on the web, on `<body>` in a download.
 */
const MODIFIERS = ['uvalib-edition--unclear-underline'];

/** A selector of edition.css as edition-epub.css's selectors (none when dropped). */
function plainSelectors(sel) {
  const out = [];
  for (const s of expand(sel)) {
    if (INTERACTIVE.test(s)) continue;
    let p;
    // `.m .uvalib-edition x` and `.uvalib-edition.m x` (the class on an ancestor, or on the
    // edition) are both `.m x`: on `<body>` in a download.
    const mod = MODIFIERS.map((m) => [`.${m} .uvalib-edition `, `.uvalib-edition.${m} `])
      .flat()
      .find((prefix) => s.startsWith(prefix));
    if (mod) p = [`.${MODIFIERS.find((m) => mod.includes(m))} ${s.slice(mod.length)}`];
    else if (s === '.uvalib-edition') p = ['body', '.uvalib-edition'];
    else if (s.startsWith('.uvalib-edition[')) p = [s];
    else if (s.startsWith('.uvalib-edition ')) p = [s.slice('.uvalib-edition '.length)];
    else throw new Error(`edition-epub: "${s}" is not inside .uvalib-edition`);
    for (const x of p) {
      if (x.includes(':has(')) throw new Error(`edition-epub: "${x}" needs :has()`);
      out.push(splitNot(x).replace(/::(before|after)/g, ':$1'));
    }
  }
  return [...new Set(out)];
}

/** Logical properties as physical ones, for left-to-right horizontal text. */
const PHYSICAL = {
  'margin-block-start': 'margin-top',
  'margin-block-end': 'margin-bottom',
  'margin-inline-start': 'margin-left',
  'margin-inline-end': 'margin-right',
  'padding-block-start': 'padding-top',
  'padding-block-end': 'padding-bottom',
  'padding-inline-start': 'padding-left',
  'padding-inline-end': 'padding-right',
  'border-block-start': 'border-top',
  'border-block-end': 'border-bottom',
  'border-inline-start': 'border-left',
  'border-inline-end': 'border-right',
  'inset-block-start': 'top',
  'inset-block-end': 'bottom',
  'inset-inline-start': 'left',
  'inset-inline-end': 'right',
  'inline-size': 'width',
  'block-size': 'height',
  'min-inline-size': 'min-width',
  'min-block-size': 'min-height',
  'max-inline-size': 'max-width',
  'max-block-size': 'max-height',
};

/** Properties that only matter in a browser (pointer, focus, scrolling, forced colours). */
const SCREEN_ONLY = new Set([
  'cursor',
  'accent-color',
  'forced-color-adjust',
  'scroll-margin-block-start',
  'text-wrap',
  'font-family',
]);

/** `var(--x, fallback)` resolved to its (light) fallback. */
function resolveVars(v) {
  const at = v.indexOf('var(');
  if (at < 0) return v;
  const end = closing(v, at + 3);
  const [, ...fallback] = splitTop(v.slice(at + 4, end));
  if (!fallback.length) throw new Error(`edition-epub: ${v} has no fallback value`);
  return resolveVars(v.slice(0, at) + fallback.join(', ') + v.slice(end + 1));
}

/** True for `content: x / 'alt'` (alternative text for generated content). */
const hasAlt = (v) => splitTop(v, '/').length > 1;

function declarations(decls, omit = []) {
  const out = [];
  for (const { prop, value } of decls) {
    if (SCREEN_ONLY.has(prop) || omit.includes(prop)) continue;
    if (prop === 'content' && hasAlt(value)) continue;
    const v = resolveVars(value);
    if (/\b(clamp|min|max|light-dark)\(|\d(r?lh)\b/.test(v))
      throw new Error(`edition-epub: ${prop}: ${v} uses a function or unit reading systems lack`);
    const p = PHYSICAL[prop] ?? prop;
    if (prop.startsWith('--') || /-(inline|block)\b|^inset\b/.test(p))
      throw new Error(`edition-epub: no physical property for ${prop}`);
    if (p === 'hyphens') out.push({ prop: '-webkit-hyphens', value: v });
    if (p === 'clip-path')
      out.push({ prop: 'clip', value: v === 'none' ? 'auto' : 'rect(0 0 0 0)' });
    const align =
      p === 'text-align'
        ? { start: 'left', end: 'right' }[v]
        : p === 'float'
          ? { 'inline-start': 'left', 'inline-end': 'right' }[v]
          : undefined;
    out.push({ prop: p, value: align ?? v });
  }
  return out;
}

const HEADS = ['.head', '.list-head'];
const NOT_H = ':not(h1):not(h2):not(h3):not(h4):not(h5):not(h6)';
const FIGURES = ['.figure', 'figure'];
const FIGURE_HEADS = FIGURES.flatMap((f) => HEADS.map((c) => `${f} ${c}`));

/**
 * The rules plain selectors can't express as edition.css does, keyed by edition.css's
 * selector: replacement `selectors`, declarations to `omit`, `extra` rules after it, `drop`
 * the rule, and `screenOnly` (not for the same selector in edition.css's print rules).
 */
const OVERRIDES = {
  // The wrapper: the reading system's font, size, colour and measure (on screen; print keeps
  // edition.css's 11pt black text).
  ':where(.uvalib-edition)': {
    screenOnly: true,
    selectors: ['body', '.uvalib-edition'],
    omit: ['display', 'max-inline-size', 'color', 'font-size'],
  },
  // Headings: .head that isn't a heading element (h2.head keeps the heading scale) or in a
  // figure (the figure caption rule styles those). The :not() chain outweighs `p`, which on
  // the web comes later and wins, so p.head (ETC's list and minor heads) gets its margin back.
  ':where(.uvalib-edition) :where(:is(.head, .list-head):not(h1, h2, h3, h4, h5, h6, .figure *, figure *))':
    {
      selectors: HEADS.map((c) => `${c}${NOT_H}`),
      extra: (_, find) => [
        {
          prelude: FIGURE_HEADS.join(', '),
          children: [{ prop: 'margin', value: '0' }],
        },
        {
          prelude: HEADS.flatMap((c) => [
            `p${c}${NOT_H}`,
            ...FIGURES.map((f) => `${f} p${c}`),
          ]).join(', '),
          children: declarations(find(':where(.uvalib-edition) :where(p, div.p, div.ab)')).filter(
            (d) => d.prop === 'margin',
          ),
        },
      ],
    },
  // Room for line numbers: numbered lines only (no :has() for "every line of a numbered lg"),
  // and a note inside a numbered line runs under the number as the web's does (issue #43).
  ':where(.uvalib-edition) :where(.lg:has(.l[data-n])) :where(.l)': { selectors: ['.l[data-n]'] },
  ':where(.uvalib-edition) :where(.lg:has(.l[data-n])) :where(.l) > :where(aside.note:not(.note-foot, .note-end))':
    { selectors: ['.l[data-n] > aside.note:not(.note-foot):not(.note-end)'] },
  // Notes: flex without gap (older reading systems); the same space as a margin on the number.
  ':where(.uvalib-edition) :where(aside.note, .note-foot, .note-end)': {
    omit: ['gap'],
    extra: (decls) => [
      {
        prelude: 'aside.note .note-n, .note-foot .note-n, .note-end .note-n',
        children: [{ prop: 'margin-right', value: decls.find((d) => d.prop === 'gap').value }],
      },
    ],
  },
  // The inline note box: its rule, without the grey fill.
  ':where(.uvalib-edition) :where(aside.note-inline, aside.note:not(.note-foot, .note-end))': {
    omit: ['background'],
  },
  // Lists: .list-simple after ul.list, which plain selectors would let win.
  ':where(.uvalib-edition) :where(.list-simple, .list-castlist)': {
    selectors: ['.list-simple', '.list-castlist', '.list.list-simple', '.list.list-castlist'],
  },
  // Readings: titles left alone (nothing in a reading system shows them); print shows them.
  ':where(.uvalib-edition) :where(.orig, .reg, .sic, .corr, abbr)[title]': { drop: true },
};

function rules(nodes, used, print = false) {
  const out = [];
  const find = (prelude) => {
    const n = nodes.find((x) => x.prelude === prelude);
    if (!n) throw new Error(`edition-epub: no rule "${prelude}"`);
    return n.children;
  };
  for (const n of nodes) {
    if ('prop' in n) throw new Error(`edition-epub: declaration ${n.prop} outside a rule`);
    if (n.prelude.startsWith('@')) {
      if (/^@media \(forced-colors: active\)$/.test(n.prelude) || n.prelude === '@media print')
        continue;
      throw new Error(`edition-epub: unexpected ${n.prelude}`);
    }
    const o = print && OVERRIDES[n.prelude]?.screenOnly ? undefined : OVERRIDES[n.prelude];
    if (o) used.add(n.prelude);
    if (o?.drop) continue;
    let selectors;
    try {
      selectors = o?.selectors ?? splitTop(n.prelude).flatMap(plainSelectors);
    } catch (e) {
      throw new Error(`${e.message}\n  (in rule "${n.prelude}": add it to OVERRIDES)`);
    }
    if (!selectors.length) continue;
    const decls = declarations(n.children, o?.omit).map((d) =>
      print && !d.value.endsWith('!important') ? { ...d, value: `${d.value} !important` } : d,
    );
    if (decls.length) out.push({ prelude: selectors.join(', '), children: decls });
    if (o?.extra) out.push(...o.extra(n.children, find));
  }
  return out;
}

const BANNER = (name) =>
  `/* ${name}: generated from @uvalib/web-components edition.css (src/styles/edition.ts) by scripts/emit-css.mjs. */`;

/**
 * edition-epub.css and edition-print.css from edition.css's rules (`cssText`) and the `@page`
 * rules (`pageCss`).
 */
export function editionEpub(cssText, pageCss) {
  const nodes = parse(cssText);
  const used = new Set();
  const epub = rules(nodes, used);
  const print = nodes.find((n) => n.prelude === '@media print');
  if (!print) throw new Error('edition-epub: edition.css has no @media print rules');
  const printRules = rules(print.children, used, true);
  for (const key of Object.keys(OVERRIDES))
    if (!used.has(key)) throw new Error(`edition-epub: override "${key}" matches no rule`);
  return {
    epub: `${BANNER('edition-epub.css')}\n${serialize(epub)}\n`,
    print: `${BANNER('edition-print.css')}\n${serialize(parse(pageCss))}\n${serialize([
      { prelude: '@media print', children: printRules },
    ])}\n`,
  };
}
