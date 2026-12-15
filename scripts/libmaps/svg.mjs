// SVG handling for scripts/libmaps-sync.mjs: a small XML parser (no DTDs, no entities beyond
// XML's five and character references), an allowlist sanitiser that re-serialises only known-safe
// elements and attributes, and the geometry of a hotspot shape in the floor's own coordinates.
//
// The sanitised drawing has no <style> and no style="" (class rules and inline declarations are
// resolved into presentation attributes), no scripts, event handlers, links, images, foreign
// objects or external references, so it can be put inline in a page under a strict CSP
// (style-src without 'unsafe-inline') or used as a data: image.

const XML_ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
/** XML 1.0's Char production: what a well-formed document may hold. */
const isXmlChar = (c) =>
  c === 0x9 ||
  c === 0xa ||
  c === 0xd ||
  (c >= 0x20 && c <= 0xd7ff) ||
  (c >= 0xe000 && c <= 0xfffd) ||
  (c >= 0x10000 && c <= 0x10ffff);
/** Text without characters XML forbids (controls, lone surrogates), so the output always parses. */
const xmlChars = (s) => s.replace(/[^\t\n\r\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, '');
const decodeXml = (s) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const code = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) && isXmlChar(code) ? String.fromCodePoint(code) : '';
    }
    return XML_ENTITIES[e] ?? '';
  });
const escText = (s) =>
  xmlChars(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = (s) => escText(s).replace(/"/g, '&quot;').replace(/'/g, '&apos;');

const MAX_BYTES = 8 * 1024 * 1024;
const MAX_DEPTH = 200;

/**
 * Parses XML into `{ name, attrs: Map, children, parent }` elements and `{ text }` nodes. Comments,
 * processing instructions and the doctype are skipped (a doctype's internal subset is never read,
 * so no entity is ever expanded); CDATA becomes text. Throws on input that is not well formed
 * enough to trust (unclosed or mismatched tags, too large, too deep).
 */
export function parseXml(src) {
  if (src.length > MAX_BYTES) throw new Error(`SVG too large (${src.length} bytes)`);
  const root = { name: '#document', attrs: new Map(), children: [], parent: null };
  let cur = root;
  let depth = 0;
  let i = 0;
  const n = src.length;
  while (i < n) {
    const lt = src.indexOf('<', i);
    if (lt === -1) {
      cur.children.push({ text: decodeXml(src.slice(i)) });
      break;
    }
    if (lt > i) cur.children.push({ text: decodeXml(src.slice(i, lt)) });
    if (src.startsWith('<!--', lt)) {
      const end = src.indexOf('-->', lt + 4);
      if (end === -1) throw new Error('unclosed comment');
      i = end + 3;
    } else if (src.startsWith('<![CDATA[', lt)) {
      const end = src.indexOf(']]>', lt + 9);
      if (end === -1) throw new Error('unclosed CDATA');
      cur.children.push({ text: src.slice(lt + 9, end) });
      i = end + 3;
    } else if (src.startsWith('<?', lt)) {
      const end = src.indexOf('?>', lt + 2);
      if (end === -1) throw new Error('unclosed processing instruction');
      i = end + 2;
    } else if (src.startsWith('<!', lt)) {
      // A doctype, possibly with an internal subset in [...]: skipped, never interpreted.
      let j = lt + 2;
      let bracket = 0;
      for (; j < n; j++) {
        const c = src[j];
        if (c === '[') bracket++;
        else if (c === ']') bracket--;
        else if (c === '>' && bracket <= 0) break;
      }
      i = j + 1;
    } else if (src[lt + 1] === '/') {
      const end = src.indexOf('>', lt);
      if (end === -1) throw new Error('unclosed end tag');
      const name = src.slice(lt + 2, end).trim();
      if (name !== cur.name) throw new Error(`mismatched </${name}> (open: <${cur.name}>)`);
      cur = cur.parent;
      depth--;
      i = end + 1;
    } else {
      const m = /^<([A-Za-z_][\w:.-]*)/.exec(src.slice(lt, lt + 200));
      if (!m) throw new Error(`bad tag at ${lt}`);
      const el = { name: m[1], attrs: new Map(), children: [], parent: cur };
      let j = lt + m[0].length;
      const attrRe = /\s*([A-Za-z_][\w:.-]*)\s*=\s*("([^"]*)"|'([^']*)')|\s*(\/?)>/y;
      for (;;) {
        attrRe.lastIndex = j;
        const a = attrRe.exec(src);
        if (!a) throw new Error(`bad attribute in <${el.name}> at ${j}`);
        j = attrRe.lastIndex;
        if (a[1]) {
          el.attrs.set(a[1], decodeXml(a[3] ?? a[4]));
          continue;
        }
        cur.children.push(el);
        if (!a[5]) {
          cur = el;
          if (++depth > MAX_DEPTH) throw new Error('SVG nested too deeply');
        }
        break;
      }
      i = j;
    }
  }
  if (cur !== root) throw new Error(`unclosed <${cur.name}>`);
  return root;
}

/** Every element below `node`, depth first. */
export function* elements(node) {
  for (const c of node.children ?? []) {
    if (c.name) {
      yield c;
      yield* elements(c);
    }
  }
}

const localName = (name) => (name.includes(':') ? name.slice(name.indexOf(':') + 1) : name);
const nsPrefix = (name) => (name.includes(':') ? name.slice(0, name.indexOf(':')) : '');

// ---------------------------------------------------------------------------------------------
// CSS: the simple stylesheets Inkscape and Illustrator write (.st0{fill:#64A5CE;} etc.).

/** Declarations of a `style` attribute or rule body as [property, value, important] triples. */
export function parseDeclarations(text) {
  const out = [];
  for (const part of text.replace(/\/\*[\s\S]*?\*\//g, '').split(';')) {
    const c = part.indexOf(':');
    if (c === -1) continue;
    const prop = part.slice(0, c).trim().toLowerCase();
    let value = part.slice(c + 1).trim();
    const important = /!\s*important$/i.test(value);
    if (important) value = value.replace(/!\s*important$/i, '').trim();
    if (prop && value) out.push([prop, value, important]);
  }
  return out;
}

/**
 * Rules of a stylesheet whose selectors are simple: `.class`, `#id`, `tag`, or a `tag.class`
 * compound, in comma lists. Anything else (descendants, attribute selectors, @-rules) is listed
 * in `unsupported` and ignored.
 */
export function parseStylesheet(text) {
  const rules = [];
  const unsupported = [];
  const src = text.replace(/\/\*[\s\S]*?\*\//g, '');
  const re = /([^{}@]+)\{([^{}]*)\}/g;
  if (/@/.test(src)) unsupported.push('@-rules');
  let m;
  let order = 0;
  while ((m = re.exec(src))) {
    const decls = parseDeclarations(m[2]);
    for (const raw of m[1].split(',')) {
      const sel = raw.trim();
      const s = /^([a-zA-Z][\w-]*)?(?:\.([\w-]+))?(?:#([\w-]+))?$/.exec(sel);
      if (!sel || !s || (!s[1] && !s[2] && !s[3])) {
        if (sel) unsupported.push(sel);
        continue;
      }
      const specificity = (s[3] ? 100 : 0) + (s[2] ? 10 : 0) + (s[1] ? 1 : 0);
      rules.push({ tag: s[1], cls: s[2], id: s[3], specificity, order: order++, decls });
    }
  }
  return { rules, unsupported };
}

// ---------------------------------------------------------------------------------------------
// The allowlist.

const SHAPES = new Set(['path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon']);
/** Elements kept (with their allowed children). `a` and `switch` are unwrapped, not kept. */
const KEEP = new Set([
  'svg',
  'g',
  ...SHAPES,
  'text',
  'tspan',
  'defs',
  'linearGradient',
  'radialGradient',
  'stop',
  'clipPath',
]);
const UNWRAP = new Set(['a', 'switch']);

/** Geometry and structure attributes, per element (beside the presentation properties). */
const GEOMETRY = {
  svg: ['viewBox'],
  g: [],
  path: ['d'],
  rect: ['x', 'y', 'width', 'height', 'rx', 'ry'],
  circle: ['cx', 'cy', 'r'],
  ellipse: ['cx', 'cy', 'rx', 'ry'],
  line: ['x1', 'y1', 'x2', 'y2'],
  polyline: ['points'],
  polygon: ['points'],
  text: ['x', 'y', 'dx', 'dy', 'rotate', 'textLength', 'lengthAdjust'],
  tspan: ['x', 'y', 'dx', 'dy', 'rotate', 'textLength', 'lengthAdjust'],
  defs: [],
  linearGradient: ['x1', 'y1', 'x2', 'y2', 'gradientUnits', 'gradientTransform', 'spreadMethod'],
  radialGradient: [
    'cx',
    'cy',
    'r',
    'fx',
    'fy',
    'gradientUnits',
    'gradientTransform',
    'spreadMethod',
  ],
  stop: ['offset'],
  clipPath: ['clipPathUnits'],
};

/** Presentation properties kept (as attributes), each value checked by `safeValue`. */
const PRESENTATION = new Set([
  'fill',
  'fill-opacity',
  'fill-rule',
  'stroke',
  'stroke-width',
  'stroke-opacity',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-miterlimit',
  'stroke-dasharray',
  'stroke-dashoffset',
  'opacity',
  'clip-path',
  'clip-rule',
  'display',
  'visibility',
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'font-stretch',
  'letter-spacing',
  'word-spacing',
  'text-anchor',
  'dominant-baseline',
  'stop-color',
  'stop-opacity',
  'vector-effect',
]);
/**
 * The inherited presentation properties the component draws (drawing.ts's allowlist), and the
 * values it gives a drawing's outermost group, so a drawing never inherits from the page.
 */
export const DRAWING_DEFAULTS = {
  fill: '#000',
  'fill-opacity': '1',
  'fill-rule': 'nonzero',
  stroke: 'none',
  'stroke-width': '1',
  'stroke-opacity': '1',
  'stroke-linecap': 'butt',
  'stroke-linejoin': 'miter',
  'stroke-miterlimit': '4',
  'stroke-dasharray': 'none',
  'stroke-dashoffset': '0',
  'clip-rule': 'nonzero',
};
const INHERITED = new Set(Object.keys(DRAWING_DEFAULTS));
/** Shapes whose smaller side is under this (drawing units: outlined lettering, icons) keep half units. */
export const FINE_BELOW = 30;
const NAMED = { black: '#000', white: '#fff' };
/** A presentation value written one way: colours lower case and short, numbers without `px`. */
function presentationValue(k, v) {
  let out = v;
  if (/^#[0-9a-f]{6}$/i.test(out)) {
    out = out.toLowerCase();
    if (out[1] === out[2] && out[3] === out[4] && out[5] === out[6])
      out = `#${out[1]}${out[3]}${out[5]}`;
  } else if (/^#[0-9a-f]{3}$/i.test(out)) out = out.toLowerCase();
  else if (NAMED[out.toLowerCase()]) out = NAMED[out.toLowerCase()];
  if (/^[\d.]+(px)?$/.test(out) && k !== 'stroke-dasharray')
    out = fine(Number(out.replace(/px$/, '')));
  return out;
}
/** Properties that inherit, so a hidden parent's value still matters to its children. */
const URL_PROPS = new Set(['fill', 'stroke', 'clip-path']);

/** A presentation value without anything that could load or run something, or `null`. */
function safeValue(prop, value, localIds) {
  const v = value.trim();
  if (!v || v.length > 200) return null;
  // CSS escapes, comments, functions other than url(#…) and colours: refused outright.
  if (/[\\<>"{};]|\/\*/.test(v)) return null;
  if (/expression\s*\(|javascript:|data:|@import|image\s*\(|element\s*\(|var\s*\(/i.test(v))
    return null;
  const urls = [...v.matchAll(/url\s*\(\s*['"]?([^'")]*)['"]?\s*\)/gi)];
  if (urls.length) {
    if (!URL_PROPS.has(prop)) return null;
    for (const [, ref] of urls) {
      if (!/^#[\w.-]+$/.test(ref) || !localIds.has(ref.slice(1))) return null;
    }
    const out = v.replace(/url\s*\(\s*['"]?(#[\w.-]+)['"]?\s*\)/gi, 'url($1)');
    // Only one local reference, with at most a colour or keyword fallback: nothing else.
    return /^url\(#[\w.-]+\)(\s+(none|#[0-9a-f]{3,8}|[a-z]+))?$/i.test(out) ? out : null;
  }
  if (/\(/.test(v) && !/^(rgba?|hsla?)\(\s*[\d.%,\s/-]+\)$/i.test(v)) return null;
  return v;
}

const NUMBER = /[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g;
/** Rounds a number to 2 decimals, without a trailing zero or a "-0" (geometry in the data). */
export const round = (x) => {
  const r = Math.round(x * 100) / 100;
  return Object.is(r, -0) ? 0 : r;
};
/**
 * A drawing's number: 1 decimal (a tenth of a unit is 1/20000 of LibCal's 2000-unit-wide maps),
 * written short ("0.5" → ".5", "-0.5" → "-.5").
 */
const short = (x) => {
  let r = Math.round(x * 10) / 10;
  if (Object.is(r, -0)) r = 0;
  return String(r).replace(/^(-?)0\./, '$1.');
};
/** Small numbers (opacity, stroke widths, matrix scales) keep 3 decimals. */
const fine = (x) => {
  let r = Math.round(x * 1000) / 1000;
  if (Object.is(r, -0)) r = 0;
  return String(r).replace(/^(-?)0\./, '$1.');
};
/** A number to the nearest `step` (1, 0.5 or 0.1), written short (`numberAt(0.5, 0.1)` → ".5"). */
const snap = (x, step) => Number((Math.round(x / step) * step).toFixed(1));
const numberAt = (x, step) => {
  let r = snap(x, step);
  if (Object.is(r, -0)) r = 0;
  return String(r).replace(/^(-?)0\./, '$1.');
};
const roundList = (s, f = short) => s.replace(NUMBER, (m) => f(Number(m)));
/** Numbers joined the short way: no separator before a minus sign or a "." after a decimal. */
const joinNumbers = (strs) => {
  let out = '';
  for (const n of strs) {
    if (!out) out = n;
    else if (n[0] === '-' || (n[0] === '.' && /\.\d*$/.test(out.split(/[ ,-]/).pop() ?? '')))
      out += n;
    else out += ` ${n}`;
  }
  return out;
};

// ---------------------------------------------------------------------------------------------
// Transforms and geometry.

/** 2D affine matrix [a, b, c, d, e, f]. */
const IDENTITY = [1, 0, 0, 1, 0, 0];
const multiply = (m, n) => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];
const apply = (m, [x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

/** The matrix of an SVG `transform` attribute (a list of functions, applied left to right). */
export function parseTransform(text) {
  let m = IDENTITY;
  if (!text) return m;
  const re = /(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g;
  let f;
  while ((f = re.exec(text))) {
    const a = (f[2].match(NUMBER) ?? []).map(Number);
    let t = IDENTITY;
    const rad = ((a[0] ?? 0) * Math.PI) / 180;
    switch (f[1]) {
      case 'matrix':
        if (a.length === 6) t = a;
        break;
      case 'translate':
        t = [1, 0, 0, 1, a[0] ?? 0, a[1] ?? 0];
        break;
      case 'scale':
        t = [a[0] ?? 1, 0, 0, a[1] ?? a[0] ?? 1, 0, 0];
        break;
      case 'rotate': {
        const r = [Math.cos(rad), Math.sin(rad), -Math.sin(rad), Math.cos(rad), 0, 0];
        if (a.length >= 3) {
          t = multiply(multiply([1, 0, 0, 1, a[1], a[2]], r), [1, 0, 0, 1, -a[1], -a[2]]);
        } else t = r;
        break;
      }
      case 'skewX':
        t = [1, 0, Math.tan(rad), 1, 0, 0];
        break;
      case 'skewY':
        t = [1, Math.tan(rad), 0, 1, 0, 0];
        break;
    }
    m = multiply(m, t);
  }
  return m;
}

/**
 * A path's `d` as absolute commands: [{ cmd: 'M'|'L'|'C'|'Q'|'A'|'Z', pts: [[x,y],…], arc? }].
 * H/V become L, S/T become C/Q with their reflected control point. Throws on a malformed path.
 */
export function parsePath(d) {
  const tokens = [];
  const re = /([MmLlHhVvCcSsQqTtAaZz])|([-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)|([\s,]+)|(.)/g;
  let t;
  while ((t = re.exec(d))) {
    if (t[1]) tokens.push(t[1]);
    else if (t[2] !== undefined) tokens.push({ raw: t[2] });
    else if (t[4]) throw new Error(`bad path character "${t[4]}"`);
  }
  const out = [];
  let i = 0;
  let cmd = '';
  let x = 0;
  let y = 0;
  let sx = 0;
  let sy = 0;
  let lastCtrl = null;
  let lastCmd = '';
  const num = () => {
    const v = tokens[i++];
    if (typeof v !== 'object') throw new Error('path: number expected');
    return Number(v.raw);
  };
  // Arc flags may be written without separators ("a5 5 0 01 10 0"): read one digit.
  const flag = () => {
    const v = tokens[i];
    if (typeof v !== 'object' || (v.raw[0] !== '0' && v.raw[0] !== '1'))
      throw new Error('path: bad arc flag');
    if (v.raw.length === 1) i++;
    else tokens[i] = { raw: v.raw.slice(1) };
    return Number(v.raw[0]);
  };
  while (i < tokens.length) {
    if (typeof tokens[i] === 'string') cmd = tokens[i++];
    else if (!cmd) throw new Error('path: command expected');
    const rel = cmd === cmd.toLowerCase();
    const C = cmd.toUpperCase();
    const ox = rel ? x : 0;
    const oy = rel ? y : 0;
    switch (C) {
      case 'M':
        x = ox + num();
        y = oy + num();
        sx = x;
        sy = y;
        out.push({ cmd: 'M', pts: [[x, y]] });
        cmd = rel ? 'l' : 'L';
        lastCtrl = null;
        break;
      case 'L':
        x = ox + num();
        y = oy + num();
        out.push({ cmd: 'L', pts: [[x, y]] });
        lastCtrl = null;
        break;
      case 'H':
        x = ox + num();
        out.push({ cmd: 'L', pts: [[x, y]] });
        lastCtrl = null;
        break;
      case 'V':
        y = oy + num();
        out.push({ cmd: 'L', pts: [[x, y]] });
        lastCtrl = null;
        break;
      case 'C': {
        const p1 = [ox + num(), oy + num()];
        const p2 = [ox + num(), oy + num()];
        x = ox + num();
        y = oy + num();
        out.push({ cmd: 'C', pts: [p1, p2, [x, y]] });
        lastCtrl = p2;
        break;
      }
      case 'S': {
        const p1 =
          lastCtrl && /[CS]/.test(lastCmd) ? [2 * x - lastCtrl[0], 2 * y - lastCtrl[1]] : [x, y];
        const p2 = [ox + num(), oy + num()];
        x = ox + num();
        y = oy + num();
        out.push({ cmd: 'C', pts: [p1, p2, [x, y]] });
        lastCtrl = p2;
        break;
      }
      case 'Q': {
        const p1 = [ox + num(), oy + num()];
        x = ox + num();
        y = oy + num();
        out.push({ cmd: 'Q', pts: [p1, [x, y]] });
        lastCtrl = p1;
        break;
      }
      case 'T': {
        const p1 =
          lastCtrl && /[QT]/.test(lastCmd) ? [2 * x - lastCtrl[0], 2 * y - lastCtrl[1]] : [x, y];
        x = ox + num();
        y = oy + num();
        out.push({ cmd: 'Q', pts: [p1, [x, y]] });
        lastCtrl = p1;
        break;
      }
      case 'A': {
        const rx = Math.abs(num());
        const ry = Math.abs(num());
        const rot = num();
        const large = flag();
        const sweep = flag();
        const from = [x, y];
        x = ox + num();
        y = oy + num();
        out.push({ cmd: 'A', pts: [[x, y]], arc: { rx, ry, rot, large, sweep, from } });
        lastCtrl = null;
        break;
      }
      case 'Z':
        x = sx;
        y = sy;
        out.push({ cmd: 'Z', pts: [] });
        lastCtrl = null;
        break;
    }
    lastCmd = C;
  }
  return out;
}

/**
 * The path written short for the drawing: relative commands, numbers to the nearest `step` (a
 * tenth by default; 1 or 0.5 units), no needless separators, no zero-length line after a line.
 * Rounding is applied to absolute positions, so errors never accumulate.
 */
export function formatPathShort(cmds, step = 0.1) {
  let out = '';
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  let prev = '';
  let letter = '';
  const q = (v) => snap(v, step);
  const n = (v) => numberAt(v, step);
  // A command repeating the one before it needs no letter when its numbers cannot run into the
  // previous number ("c1 2 3 4 5 6c-1…" → "c1 2 3 4 5 6-1…"); never after a move (an m's extra
  // pairs are lines).
  const write = (cmdLetter, nums) => {
    const glued =
      cmdLetter === letter &&
      !/^[mM]$/.test(letter) &&
      (nums[0] === '-' || (nums[0] === '.' && /\.\d*$/.test(out.split(/[ a-zA-Z-]/).pop() ?? '')));
    return glued ? nums : cmdLetter + nums;
  };
  // Relative or absolute (`abs`, the same command in absolute numbers), whichever is shorter.
  const put = (cmdLetter, nums, abs) => {
    const r = write(cmdLetter, nums);
    const a = abs === undefined ? null : write(cmdLetter.toUpperCase(), abs);
    const [text, used] =
      a !== null && a.length < r.length ? [a, cmdLetter.toUpperCase()] : [r, cmdLetter];
    out += text;
    letter = used;
  };
  for (const c of cmds) {
    let { cmd, pts } = c;
    const { arc } = c;
    // A cubic whose control points lie on the chord, between its ends, is that straight line.
    if (cmd === 'C') {
      const [a, b, e] = pts.map(([px, py]) => [q(px), q(py)]);
      const onChord = ([px, py]) =>
        Math.abs((e[0] - cx) * (py - cy) - (e[1] - cy) * (px - cx)) < 1e-9 &&
        Math.min(cx, e[0]) - 1e-9 <= px &&
        px <= Math.max(cx, e[0]) + 1e-9 &&
        Math.min(cy, e[1]) - 1e-9 <= py &&
        py <= Math.max(cy, e[1]) + 1e-9;
      if (onChord(a) && onChord(b)) {
        cmd = 'L';
        pts = [pts[2]];
      }
    }
    if (cmd === 'Z') {
      out += 'z';
      letter = 'z';
      cx = sx;
      cy = sy;
      prev = cmd;
      continue;
    }
    const end = pts[pts.length - 1];
    const ex = q(end[0]);
    const ey = q(end[1]);
    const rel = pts.map(([px, py]) => [n(q(px) - cx), n(q(py) - cy)]).flat();
    const abs = pts.map(([px, py]) => [n(q(px)), n(q(py))]).flat();
    if (cmd === 'A') {
      const [dx, dy] = [n(ex - cx), n(ey - cy)];
      put(
        'a',
        `${joinNumbers([short(arc.rx), short(arc.ry), short(arc.rot)])} ${arc.large} ${arc.sweep} ${joinNumbers([dx, dy])}`,
      );
    } else if (cmd === 'L' && ex === cx && ey === cy && prev !== 'M') {
      // A zero-length line (after rounding) draws nothing but a cap after a move.
    } else if (cmd === 'L' && ex === cx) put('v', n(ey - cy), n(ey));
    else if (cmd === 'L' && ey === cy) put('h', n(ex - cx), n(ex));
    else put(cmd.toLowerCase(), joinNumbers(rel), joinNumbers(abs));
    cx = ex;
    cy = ey;
    prev = cmd;
    if (cmd === 'M') {
      sx = ex;
      sy = ey;
    }
  }
  // The first command is absolute (a relative m from 0,0 is the same point).
  return out.replace(/^m/, 'M');
}

/** The path written back with absolute commands and rounded numbers. */
export function formatPath(cmds) {
  return cmds
    .map(({ cmd, pts, arc }) => {
      const p = pts.map(([px, py]) => `${round(px)} ${round(py)}`).join(' ');
      if (cmd === 'Z') return 'Z';
      if (cmd === 'A')
        return `A${round(arc.rx)} ${round(arc.ry)} ${round(arc.rot)} ${arc.large} ${arc.sweep} ${p}`;
      return cmd + p;
    })
    .join('');
}

/** Points along an elliptical arc (endpoint parameterisation, SVG 1.1 F.6.5), end excluded. */
function arcPoints({ rx, ry, rot, large, sweep, from }, to, steps = 16) {
  const [x1, y1] = from;
  const [x2, y2] = to;
  if (!rx || !ry) return [];
  const phi = (rot * Math.PI) / 180;
  const cos = Math.cos(phi);
  const sin = Math.sin(phi);
  const dx = (x1 - x2) / 2;
  const dy = (y1 - y2) / 2;
  const xp = cos * dx + sin * dy;
  const yp = -sin * dx + cos * dy;
  let lambda = (xp * xp) / (rx * rx) + (yp * yp) / (ry * ry);
  if (lambda > 1) {
    lambda = Math.sqrt(lambda);
    rx *= lambda;
    ry *= lambda;
  }
  const num = rx * rx * ry * ry - rx * rx * yp * yp - ry * ry * xp * xp;
  const den = rx * rx * yp * yp + ry * ry * xp * xp;
  let coef = Math.sqrt(Math.max(0, num / den));
  if (large === sweep) coef = -coef;
  const cxp = (coef * rx * yp) / ry;
  const cyp = (-coef * ry * xp) / rx;
  const cx = cos * cxp - sin * cyp + (x1 + x2) / 2;
  const cy = sin * cxp + cos * cyp + (y1 + y2) / 2;
  const ang = (ux, uy, vx, vy) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  const t1 = ang(1, 0, (xp - cxp) / rx, (yp - cyp) / ry);
  let dt = ang((xp - cxp) / rx, (yp - cyp) / ry, (-xp - cxp) / rx, (-yp - cyp) / ry);
  if (!sweep && dt > 0) dt -= 2 * Math.PI;
  else if (sweep && dt < 0) dt += 2 * Math.PI;
  const pts = [];
  for (let k = 1; k < steps; k++) {
    const t = t1 + (dt * k) / steps;
    pts.push([
      cx + rx * Math.cos(t) * cos - ry * Math.sin(t) * sin,
      cy + rx * Math.cos(t) * sin + ry * Math.sin(t) * cos,
    ]);
  }
  return pts;
}

/**
 * A parsed path's subpaths, each starting with its move (a subpath after a close starts where the
 * last one did, so its first command is made a move there).
 */
function subpaths(cmds) {
  const out = [];
  let start = [0, 0];
  let closed = false;
  for (const c of cmds) {
    if (c.cmd === 'M') {
      out.push([c]);
      start = c.pts[0];
      closed = false;
    } else if (closed) {
      out.push([{ cmd: 'M', pts: [start] }, c]);
      closed = false;
    } else if (out.length) out[out.length - 1].push(c);
    if (c.cmd === 'Z') closed = true;
  }
  return out;
}

/** Points on a path, curves flattened (8 samples a curve, 16 an arc), in the path's own units. */
function pathPoints(cmds) {
  const pts = [];
  let cur = [0, 0];
  for (const { cmd, pts: p, arc } of cmds) {
    if (cmd === 'C') {
      for (let k = 1; k <= 8; k++) {
        const t = k / 8;
        const u = 1 - t;
        pts.push([
          u * u * u * cur[0] +
            3 * u * u * t * p[0][0] +
            3 * u * t * t * p[1][0] +
            t * t * t * p[2][0],
          u * u * u * cur[1] +
            3 * u * u * t * p[0][1] +
            3 * u * t * t * p[1][1] +
            t * t * t * p[2][1],
        ]);
      }
    } else if (cmd === 'Q') {
      for (let k = 1; k <= 8; k++) {
        const t = k / 8;
        const u = 1 - t;
        pts.push([
          u * u * cur[0] + 2 * u * t * p[0][0] + t * t * p[1][0],
          u * u * cur[1] + 2 * u * t * p[0][1] + t * t * p[1][1],
        ]);
      }
    } else if (cmd === 'A') {
      pts.push(...arcPoints(arc, p[0]), p[0]);
    } else if (p.length) pts.push(p[p.length - 1]);
    if (p.length) cur = p[p.length - 1];
  }
  return pts;
}

const num = (el, name, dflt = 0) => {
  const v = parseFloat(el.attrs.get(name) ?? '');
  return Number.isFinite(v) ? v : dflt;
};
const pointsOf = (s) => {
  const ns = (s.match(NUMBER) ?? []).map(Number);
  const out = [];
  for (let k = 0; k + 1 < ns.length; k += 2) out.push([ns[k], ns[k + 1]]);
  return out;
};

/**
 * The outline of one shape element in its own coordinates: `polygon` (rect, polygon, polyline,
 * line, and circle/ellipse as a 24-gon) or `path` (parsed commands), with `points` to bound it.
 */
function shapeOutline(el) {
  switch (localName(el.name)) {
    case 'rect': {
      const x = num(el, 'x');
      const y = num(el, 'y');
      const w = num(el, 'width');
      const h = num(el, 'height');
      const poly = [
        [x, y],
        [x + w, y],
        [x + w, y + h],
        [x, y + h],
      ];
      return { polygon: poly, points: poly };
    }
    case 'polygon':
    case 'polyline': {
      const poly = pointsOf(el.attrs.get('points') ?? '');
      return { polygon: poly, points: poly };
    }
    case 'line': {
      const poly = [
        [num(el, 'x1'), num(el, 'y1')],
        [num(el, 'x2'), num(el, 'y2')],
      ];
      return { polygon: poly, points: poly };
    }
    case 'circle':
    case 'ellipse': {
      const cx = num(el, 'cx');
      const cy = num(el, 'cy');
      const rx = localName(el.name) === 'circle' ? num(el, 'r') : num(el, 'rx');
      const ry = localName(el.name) === 'circle' ? num(el, 'r') : num(el, 'ry');
      const poly = Array.from({ length: 24 }, (_, k) => [
        cx + rx * Math.cos((k * Math.PI) / 12),
        cy + ry * Math.sin((k * Math.PI) / 12),
      ]);
      return { polygon: poly, points: poly, ellipse: true };
    }
    case 'path': {
      const cmds = parsePath(el.attrs.get('d') ?? '');
      return { path: cmds, points: pathPoints(cmds) };
    }
    default:
      return null;
  }
}

/** The transform from `el`'s own coordinates to the root svg's user space. */
function ctm(el) {
  let m = IDENTITY;
  for (let e = el; e && e.name !== '#document'; e = e.parent) {
    if (localName(e.name) === 'svg' && (!e.parent || e.parent.name === '#document')) break;
    m = multiply(parseTransform(e.attrs.get('transform')), m);
  }
  return m;
}

/** The root `<svg>`'s viewBox as [minX, minY, width, height] (from width/height without one). */
export function viewBoxOf(svg) {
  const vb = (svg.attrs.get('viewBox') ?? '').match(NUMBER)?.map(Number);
  if (vb && vb.length === 4 && vb[2] > 0 && vb[3] > 0) return vb;
  const w = parseFloat(svg.attrs.get('width') ?? '');
  const h = parseFloat(svg.attrs.get('height') ?? '');
  if (w > 0 && h > 0) return [0, 0, w, h];
  throw new Error('SVG has no viewBox and no width/height');
}

/** Whether an element or an ancestor below the root is hidden with display="none" (resolved). */
const isUnder = (el, name) => {
  for (let e = el.parent; e; e = e.parent) if (localName(e.name) === name) return true;
  return false;
};

/**
 * The geometry of the element with `id` (a shape, or a group of shapes) in floor coordinates
 * (the viewBox origin moved to 0,0), as one footprint: `polygon` (straight-edged shapes), `d`
 * (a curved path) or `box` (circles, ellipses, groups); and `x`/`y`, the centre of its bounds,
 * and `bounds` [x, y, width, height]. `null` when there is no such element or it has no area.
 */
export function hotspotGeometry(doc, id) {
  const svg = rootSvg(doc);
  const [minX, minY] = viewBoxOf(svg);
  const el = [...elements(svg)].find((e) => e.attrs.get('id') === id);
  if (!el) return null;
  const shapes = SHAPES.has(localName(el.name))
    ? [el]
    : [...elements(el)].filter((e) => SHAPES.has(localName(e.name)) && !isUnder(e, 'defs'));
  const shift = (m) => multiply([1, 0, 0, 1, -minX, -minY], m);
  const all = [];
  let single = null;
  for (const s of shapes) {
    const o = shapeOutline(s);
    if (!o) continue;
    const m = shift(ctm(s));
    const pts = o.points.map((p) => apply(m, p));
    all.push(...pts);
    if (shapes.length === 1) single = { o, m, pts };
  }
  if (!all.length) return null;
  const xs = all.map((p) => p[0]);
  const ys = all.map((p) => p[1]);
  const x0 = Math.min(...xs);
  const y0 = Math.min(...ys);
  const w = Math.max(...xs) - x0;
  const h = Math.max(...ys) - y0;
  if (!(w > 0 || h > 0)) return null;
  const bounds = [round(x0), round(y0), round(w), round(h)];
  const out = { x: round(x0 + w / 2), y: round(y0 + h / 2), bounds };
  if (single?.o.polygon && !single.o.ellipse && single.o.polygon.length >= 3) {
    const poly = single.o.polygon.map((p) => apply(single.m, p).map(round));
    const axisRect =
      localName(el.name) === 'rect' &&
      poly.every(
        ([px, py]) =>
          (px === bounds[0] || px === round(x0 + w)) && (py === bounds[1] || py === round(y0 + h)),
      );
    if (axisRect) out.box = bounds;
    else out.polygon = poly;
  } else if (single?.o.path) {
    const m = single.m;
    const straight = single.o.path.every((c) => /[MLZ]/.test(c.cmd));
    if (straight) {
      // A straight-edged path is a polygon (its first subpath).
      const poly = [];
      for (const c of single.o.path) {
        if (c.cmd === 'M' && poly.length) break;
        if (c.pts.length) poly.push(apply(m, c.pts[0]).map(round));
      }
      if (poly.length >= 3) out.polygon = poly;
      else out.box = bounds;
    } else if (m[1] === 0 && m[2] === 0 && m[0] === 1 && m[3] === 1) {
      out.d = formatPath(
        single.o.path.map((c) => ({
          ...c,
          pts: c.pts.map((p) => apply(m, p)),
          arc: c.arc && { ...c.arc },
        })),
      );
    } else out.box = bounds;
  } else out.box = bounds;
  return out;
}

const rootSvg = (doc) => {
  const svg = doc.children.find((c) => c.name && localName(c.name) === 'svg');
  if (!svg) throw new Error('no <svg> root element');
  return svg;
};

// ---------------------------------------------------------------------------------------------
// Sanitising.

/** A colour with no alpha of its own (`#rgb`, `#rrggbb`, a named colour but `transparent`). */
const solid = (v = '') =>
  /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(v) ||
  (/^[a-z]+$/i.test(v) && !/^(transparent|none|currentcolor)$/i.test(v));

/** Shapes `mergeShapes` writes as path data (circles and ellipses stay as they are). */
const MERGEABLE = new Set(['path', 'rect', 'line', 'polyline', 'polygon']);
const negate = (n) => (n.startsWith('-') ? n.slice(1) : `-${n}`);
/** Absolute path data, already rounded, written short (relative, h/v): the same points. */
const relative = (d) => formatPathShort(parsePath(d), 0.1);

/**
 * A kept shape's outline as the path SVG defines for it (SVG 2, "equivalent path"), written from
 * its already rounded geometry, and its bounds `[x0, y0, x1, y1]`; `null` for a shape that is not
 * a plain outline (a rounded rect, a rect with no area, an odd list of points).
 */
function plainOutline(nd) {
  const g = new Map(nd.geometry);
  switch (nd.tag) {
    case 'rect': {
      if (g.has('rx') || g.has('ry')) return null;
      const [x, y, w, h] = ['x', 'y', 'width', 'height'].map((k) => g.get(k) ?? '0');
      const [nx, ny, nw, nh] = [x, y, w, h].map(Number);
      if (!(nw > 0 && nh > 0)) return null;
      return {
        d: relative(`M${joinNumbers([x, y])}h${w}v${h}h${negate(w)}z`),
        box: [nx, ny, nx + nw, ny + nh],
        rect: true,
      };
    }
    case 'line': {
      const [x1, y1, x2, y2] = ['x1', 'y1', 'x2', 'y2'].map((k) => g.get(k) ?? '0');
      const [a, b, c, e] = [x1, y1, x2, y2].map(Number);
      return {
        d: relative(`M${joinNumbers([x1, y1])}L${joinNumbers([x2, y2])}`),
        box: [Math.min(a, c), Math.min(b, e), Math.max(a, c), Math.max(b, e)],
      };
    }
    case 'polyline':
    case 'polygon': {
      const raw = g.get('points')?.match(NUMBER) ?? [];
      if (raw.length < 4 || raw.length % 2) return null;
      const ns = raw.map(Number);
      const xs = ns.filter((_, k) => k % 2 === 0);
      const ys = ns.filter((_, k) => k % 2 === 1);
      return {
        d: relative(
          `M${joinNumbers(raw.slice(0, 2))}L${joinNumbers(raw.slice(2))}${nd.tag === 'polygon' ? 'z' : ''}`,
        ),
        box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
      };
    }
    case 'path': {
      const d = g.get('d');
      if (!d || !/^M/.test(d)) return null;
      const cmds = parsePath(d);
      // Control points bound a curve; an arc's own points are sampled.
      const pts = [...cmds.flatMap((c) => c.pts), ...pathPoints(cmds)];
      if (!pts.length) return null;
      const xs = pts.map((p) => p[0]);
      const ys = pts.map((p) => p[1]);
      // Sampled arcs can miss their extremes by about 2% of the radius: widen by that.
      const r = Math.max(0, ...cmds.filter((c) => c.arc).map((c) => Math.max(c.arc.rx, c.arc.ry)));
      const e = r * 0.03;
      return {
        d,
        box: [Math.min(...xs) - e, Math.min(...ys) - e, Math.max(...xs) + e, Math.max(...ys) + e],
      };
    }
    default:
      return null;
  }
}

/**
 * The drawing's last passes, lossless: the drawing looks the same, in fewer bytes.
 *
 * 4. A plain rect inside another plain rect of the same run (consecutive siblings with the same
 *    presentation, an opaque fill and no stroke) paints only what that one paints: left out.
 * 5. Runs of consecutive plain shapes (no id, no transform of their own, the same presentation,
 *    no gradient, clip or group opacity) are one `<path>`: each shape's equivalent path, one after
 *    another. Only shapes whose bounds (with their stroke) do not touch share a path, so no fill
 *    rule, overlap or paint order can differ; outlines with an opaque stroke and no fill may
 *    overlap (a stroke painted twice in one opaque colour is the same stroke). A group left with
 *    one child gives it its presentation.
 */
function mergeShapes(nodes, inherited, count) {
  const out = [];
  let run = [];
  let runKey = null;
  const own = (nd) => {
    const m = new Map(inherited);
    for (const [k, v] of nd.attrs) if (INHERITED.has(k)) m.set(k, v);
    return m;
  };
  const flush = () => {
    if (!run.length) return;
    const props = own(run[0]);
    const opaque =
      props.get('fill-opacity') === '1' &&
      solid(props.get('fill')) &&
      !run[0].attrs.some(([k]) => k === 'opacity');
    const stroked = props.get('stroke') !== 'none';
    // 4. Rects inside another rect of the run (opaque fill, no stroke) draw nothing new.
    let items = run.map((nd) => ({ nd, o: plainOutline(nd) }));
    if (opaque && !stroked && props.get('fill') !== 'none') {
      items = items.filter((it, k) => {
        if (!it.o?.rect) return true;
        const [a0, b0, a1, b1] = it.o.box;
        const covered = items.some(
          (other, j) =>
            j !== k &&
            other.o?.rect &&
            other.o.box[0] <= a0 &&
            other.o.box[1] <= b0 &&
            other.o.box[2] >= a1 &&
            other.o.box[3] >= b1 &&
            // Of two identical rects, the later one goes.
            (j < k || other.o.box.some((v, i) => v !== it.o.box[i])),
        );
        if (covered) count('rect inside another of the same colour');
        return !covered;
      });
    }
    // 5. Consecutive outlines whose painted areas cannot meet: one path.
    const sw = Number(props.get('stroke-width')) || 0;
    const miter = Math.max(Number(props.get('stroke-miterlimit')) || 4, 1.5);
    const pad = stroked ? (sw * miter) / 2 + 1 : 0;
    const strokeOnly =
      props.get('fill') === 'none' &&
      stroked &&
      props.get('stroke-opacity') === '1' &&
      solid(props.get('stroke')) &&
      !run[0].attrs.some(([k]) => k === 'opacity');
    // Rects are all wound the same way: under the nonzero rule, rects filled in one opaque
    // colour may overlap in one path.
    const rectsMayOverlap =
      opaque && !stroked && props.get('fill') !== 'none' && props.get('fill-rule') === 'nonzero';
    const meets = (a, b) =>
      !(rectsMayOverlap && a.rect && b.rect) &&
      a.box[0] - pad < b.box[2] + pad &&
      b.box[0] - pad < a.box[2] + pad &&
      a.box[1] - pad < b.box[3] + pad &&
      b.box[1] - pad < a.box[3] + pad;
    let chunk = [];
    // Bytes of a shape's own markup, to write a lone shape as a path only when that is shorter.
    const size = (nd) =>
      nd.tag.length + nd.geometry.reduce((n, [k, v]) => n + k.length + v.length + 4, 0);
    const emit = () => {
      if (chunk.length === 1) {
        const [{ nd, o }] = chunk;
        if (nd.tag !== 'path' && o.d.length + 8 < size(nd)) {
          count('shape written as a path');
          out.push({ ...nd, tag: 'path', geometry: [['d', o.d]] });
        } else out.push(nd);
      } else if (chunk.length) {
        count('shapes joined into one path');
        out.push({
          tag: 'path',
          id: undefined,
          geometry: [['d', relative(chunk.map((c) => c.o.d).join(''))]],
          attrs: chunk[0].nd.attrs,
          inner: [],
        });
      }
      chunk = [];
    };
    for (const it of items) {
      if (!it.o) {
        emit();
        out.push(it.nd);
        continue;
      }
      if (!strokeOnly && chunk.some((c) => meets(c.o, it.o))) emit();
      chunk.push(it);
    }
    emit();
    run = [];
    runKey = null;
  };
  for (const nd of nodes) {
    if (nd.text !== undefined) {
      flush();
      out.push(nd);
      continue;
    }
    if (nd.inner.length && nd.tag !== 'clipPath' && nd.tag !== 'text') {
      nd.inner = mergeShapes(nd.inner, own(nd), count);
      // A group with one child left: the child carries the group's presentation.
      if (
        nd.tag === 'g' &&
        !nd.geometry.length &&
        nd.inner.length === 1 &&
        nd.inner[0].text === undefined &&
        SHAPES.has(nd.inner[0].tag) &&
        nd.attrs.every(([k]) => INHERITED.has(k)) &&
        nd.inner[0].attrs.every(([k]) => !nd.attrs.some(([g]) => g === k))
      ) {
        const [child] = nd.inner;
        child.attrs = [...child.attrs, ...nd.attrs];
        flush();
        out.push(child);
        continue;
      }
    }
    const props = own(nd);
    const plain =
      MERGEABLE.has(nd.tag) &&
      nd.id === undefined &&
      !nd.inner.length &&
      !nd.geometry.some(([k]) => k === 'transform') &&
      !nd.attrs.some(([k]) => k === 'clip-path' || k === 'vector-effect') &&
      !/url\(/.test(`${props.get('fill')} ${props.get('stroke')}`);
    const key = plain ? nd.attrs.map(([k, v]) => `${k}=${v}`).join(';') : null;
    if (key === null || key !== runKey) flush();
    if (key === null) out.push(nd);
    else {
      run.push(nd);
      runKey = key;
    }
  }
  flush();
  return out;
}

/**
 * The drawing cleaned for use in a page: only allowlisted elements and attributes, styles resolved
 * into presentation attributes, hidden (display:none) parts and metadata dropped, numbers rounded
 * to 2 decimals, the viewBox moved to 0 0 w h. Ids are kept only on `keepIds` (the hotspots) and
 * on gradients/clip paths something refers to. Returns `{ svg, width, height, removed, warnings }`:
 * `removed` counts what was taken out, by reason.
 */
export function sanitizeSvg(
  src,
  { keepIds = new Set(), wholeUnits = true, fineBelow = FINE_BELOW } = {},
) {
  const doc = typeof src === 'string' ? parseXml(src) : src;
  const svg = rootSvg(doc);
  const [minX, minY, width, height] = viewBoxOf(svg);
  const removed = {};
  const count = (why) => (removed[why] = (removed[why] ?? 0) + 1);
  const warnings = [];

  const sheets = [];
  for (const e of elements(svg)) {
    if (localName(e.name) === 'style') {
      const css = e.children.map((c) => c.text ?? '').join('');
      // A bound on the regex scan's work (LibCal's sheets are a few kB).
      if (css.length > 256 * 1024) throw new Error(`<style> too large (${css.length} characters)`);
      const { rules, unsupported } = parseStylesheet(css);
      sheets.push(...rules);
      for (const u of unsupported) warnings.push(`unsupported CSS selector ignored: ${u}`);
    }
  }

  // Ids that exist on kept definition elements, for url(#…) and href="#…" checks.
  const defIds = new Set();
  for (const e of elements(svg)) {
    const ln = localName(e.name);
    if (['linearGradient', 'radialGradient', 'clipPath'].includes(ln) && e.attrs.get('id'))
      defIds.add(e.attrs.get('id'));
  }

  /** The element's resolved presentation properties (attribute < stylesheet < style=""). */
  const resolve = (e) => {
    const props = new Map();
    for (const [k, v] of e.attrs) if (PRESENTATION.has(k)) props.set(k, v);
    const classes = (e.attrs.get('class') ?? '').split(/\s+/).filter(Boolean);
    const id = e.attrs.get('id');
    const matched = sheets
      .filter(
        (r) =>
          (!r.tag || r.tag === localName(e.name)) &&
          (!r.cls || classes.includes(r.cls)) &&
          (!r.id || r.id === id),
      )
      .sort((a, b) => a.specificity - b.specificity || a.order - b.order);
    const important = new Set();
    for (const r of matched)
      for (const [k, v, imp] of r.decls) {
        if (!PRESENTATION.has(k)) continue;
        if (important.has(k) && !imp) continue;
        props.set(k, v);
        if (imp) important.add(k);
      }
    for (const [k, v] of parseDeclarations(e.attrs.get('style') ?? '')) {
      if (!PRESENTATION.has(k) || important.has(k)) continue;
      props.set(k, v);
    }
    return props;
  };

  const referenced = new Set();
  /**
   * The kept tree: `{ tag, attrs: [[name, value]], inner, id }` elements and `{ text }` nodes.
   * `geometry` holds the element's geometry attributes apart, so the post passes below only
   * ever touch presentation attributes.
   */
  const out = [];
  const write = (e, depth, inHotspot) => {
    const ln = localName(e.name);
    if (nsPrefix(e.name) && nsPrefix(e.name) !== 'svg') {
      count(`foreign element <${e.name}>`);
      return;
    }
    if (UNWRAP.has(ln)) {
      count(`<${ln}> unwrapped`);
      for (const c of e.children) if (c.name) write(c, depth, inHotspot);
      return;
    }
    if (!KEEP.has(ln)) {
      count(`<${ln}>`);
      return;
    }
    if (ln === 'svg' && depth > 0) {
      count('nested <svg>');
      return;
    }
    const props = resolve(e);
    const id = e.attrs.get('id');
    const hotspot = id !== undefined && keepIds.has(id);
    if (props.get('display') === 'none' && !hotspot) {
      count('hidden (display:none)');
      return;
    }
    const under = inHotspot || hotspot;
    const geometry = [];
    if (ln === 'svg') {
      geometry.push(['xmlns', 'http://www.w3.org/2000/svg']);
      geometry.push(['viewBox', `0 0 ${round(width)} ${round(height)}`]);
    }
    // Ids only on hotspots and on the definitions themselves (never another element sharing
    // a definition's id): no clobbering of page globals, nothing else to point at.
    const isDef = ['linearGradient', 'radialGradient', 'clipPath'].includes(ln);
    const keptId = id !== undefined && (hotspot || (isDef && defIds.has(id))) ? id : undefined;
    if (keptId !== undefined) geometry.push(['id', keptId]);
    // Whole units for the drawing's own shapes at the root's scale; half units for small ones
    // (outlined lettering, icons), a tenth for slivers under 2 units; a tenth for hotspots (the component outlines them from
    // LibCal's exact geometry) and anything scaled.
    let step = 0.1;
    if (SHAPES.has(ln) && !under && wholeUnits) {
      const m = ctm(e);
      const sx = Math.hypot(m[0], m[1]);
      const sy = Math.hypot(m[2], m[3]);
      if (Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01) {
        // A shape by its smaller side: lettering and icons (a line of small text is long but no
        // taller than its letters) and slivers keep finer units; lines are drawn by their stroke.
        let side = Infinity;
        if (ln !== 'line' && ln !== 'polyline') {
          try {
            const o = shapeOutline(e);
            // A path's smallest subpath decides (a path the sync joined from small shapes keeps
            // their units when slimmed again).
            const parts = o?.path ? subpaths(o.path).map(pathPoints) : [o?.points ?? []];
            for (const pts of parts.filter((p) => p.length)) {
              const xs = pts.map((p) => p[0]);
              const ys = pts.map((p) => p[1]);
              side = Math.min(
                side,
                Math.max(...xs) - Math.min(...xs),
                Math.max(...ys) - Math.min(...ys),
              );
            }
          } catch {
            // A malformed path is reported below.
          }
        }
        step = side < 2 ? 0.1 : side < fineBelow ? 0.5 : 1;
      }
    }
    const at = (v) => numberAt(Number(v), step);
    const g = (name) => e.attrs.get(name);
    const isNums = (v) => v !== undefined && /^[-+\d.eE\s,]+$/.test(v);
    if (
      ln === 'rect' &&
      step === 1 &&
      ['x', 'y', 'width', 'height'].every((k) => isNums(g(k) ?? '0'))
    ) {
      // Edges rounded, not sizes: shapes that meet in LibCal's drawing still meet.
      const [x, y, w, h] = ['x', 'y', 'width', 'height'].map((k) => Number(g(k) ?? 0));
      const [x0, y0, x1, y1] = [x, y, x + w, y + h].map((v) => Math.round(v));
      const tiny = x1 - x0 < 2 || y1 - y0 < 2;
      const f = (v) => (tiny ? short(v) : String(v));
      // 0 is the default.
      if (tiny ? short(x) !== '0' : x0) geometry.push(['x', tiny ? short(x) : String(x0)]);
      if (tiny ? short(y) !== '0' : y0) geometry.push(['y', tiny ? short(y) : String(y0)]);
      geometry.push(
        ['width', tiny ? short(w) : f(x1 - x0)],
        ['height', tiny ? short(h) : f(y1 - y0)],
      );
      for (const k of ['rx', 'ry']) if (isNums(g(k))) geometry.push([k, short(Number(g(k)))]);
    } else
      for (const name of GEOMETRY[ln] ?? []) {
        if (ln === 'svg') break;
        const v = g(name);
        if (v === undefined) continue;
        if (name === 'd') {
          try {
            geometry.push(['d', formatPathShort(parsePath(v), step)]);
          } catch (err) {
            warnings.push(`path dropped (${err.message})`);
            count('malformed path');
            return;
          }
        } else if (
          name === 'gradientUnits' ||
          name === 'spreadMethod' ||
          name === 'clipPathUnits' ||
          name === 'lengthAdjust'
        ) {
          if (/^[a-zA-Z]+$/.test(v)) geometry.push([name, v]);
        } else if (name === 'gradientTransform') {
          geometry.push([name, roundList(v, fine)]);
        } else if (name === 'points') {
          if (isNums(v)) {
            const ns = (v.match(NUMBER) ?? []).map((x) => at(x));
            // Consecutive points that rounding made the same are one point.
            const pts = [];
            for (let k = 0; k + 1 < ns.length; k += 2) {
              const last = pts[pts.length - 1];
              if (!last || last[0] !== ns[k] || last[1] !== ns[k + 1]) pts.push([ns[k], ns[k + 1]]);
            }
            geometry.push([name, joinNumbers(pts.flat())]);
          }
        } else if (name === 'offset') {
          if (/^[-+\d.eE\s%]+$/.test(v)) geometry.push([name, v.trim()]);
        } else if (['r', 'rx', 'ry'].includes(name)) {
          if (isNums(v)) geometry.push([name, roundList(v)]);
        } else if (/^[-+\d.eE\s,%]+$/.test(v))
          geometry.push([
            name,
            /%/.test(v) ? roundList(v) : roundList(v, (x) => numberAt(x, step)),
          ]);
      }
    const t = g('transform');
    if (t && /^[\s\w(),.+-]*$/.test(t)) geometry.push(['transform', roundList(t, fine)]);
    const attrs = [];
    // The root's own presentation is not drawn (the component copies the root's children only).
    if (ln !== 'svg')
      for (const [k, v] of props) {
        if (k === 'display' && v !== 'none') continue;
        const safe = safeValue(k, v, defIds);
        if (safe === null) {
          count(`unsafe or external value (${k})`);
          continue;
        }
        for (const ref of safe.matchAll(/url\(#([\w.-]+)\)/g)) referenced.add(ref[1]);
        attrs.push([k, presentationValue(k, safe)]);
      }
    else if (props.size) {
      count('presentation on the root <svg>');
      warnings.push('presentation on the root <svg> dropped (the component never drew it)');
    }
    for (const k of e.attrs.keys()) {
      if (/^on/i.test(k)) count('event handler attribute');
      else if (/(^|:)href$/.test(k)) count('href attribute');
    }
    const node = { tag: ln, id: keptId, geometry, attrs, inner: [] };
    out.push(node);
    const before = out.length;
    for (const c of e.children) {
      if (c.name) write(c, depth + 1, under);
      else if ((ln === 'text' || ln === 'tspan') && c.text.trim()) {
        out.push({ text: escText(c.text.replace(/\s+/g, ' ')) });
      }
    }
    node.inner = out.splice(before);
  };
  write(svg, 0, false);
  const [root] = out;

  // 1. Unreferenced definitions and empty containers removed, attribute-less groups unwrapped.
  const prune = (nodes) =>
    nodes.flatMap((nd) => {
      if (nd.text !== undefined) return [nd];
      if (nd.id !== undefined && !keepIds.has(nd.id) && !referenced.has(nd.id)) {
        if (['linearGradient', 'radialGradient', 'clipPath'].includes(nd.tag)) {
          count('unused definition');
          return [];
        }
      }
      nd.inner = prune(nd.inner);
      if (!nd.inner.length && ['g', 'defs', 'text', 'tspan', 'clipPath'].includes(nd.tag))
        return [];
      if (nd.tag === 'g' && !nd.geometry.length && !nd.attrs.length) return nd.inner;
      return [nd];
    });
  root.inner = prune(root.inner);

  // 2. What an element inherits anyway is not written again; stroke details of a shape with no
  // stroke say nothing. The component draws the drawing under these values (drawing.ts).
  const dropInherited = (nodes, inherited) => {
    for (const nd of nodes) {
      if (nd.text !== undefined) continue;
      nd.attrs = nd.attrs.filter(([k, v]) =>
        INHERITED.has(k) ? inherited.get(k) !== v : !(k === 'opacity' && v === '1'),
      );
      const own = new Map(inherited);
      for (const [k, v] of nd.attrs) if (INHERITED.has(k)) own.set(k, v);
      if (SHAPES.has(nd.tag) && !nd.inner.length && own.get('stroke') === 'none')
        nd.attrs = nd.attrs.filter(([k]) => !/^stroke-/.test(k));
      dropInherited(nd.inner, own);
    }
  };
  dropInherited(root.inner, new Map(Object.entries(DRAWING_DEFAULTS)));
  // Groups left with nothing of their own say nothing.
  const unwrap = (nodes) =>
    nodes.flatMap((nd) => {
      if (nd.text !== undefined) return [nd];
      nd.inner = unwrap(nd.inner);
      return nd.tag === 'g' && !nd.geometry.length && !nd.attrs.length ? nd.inner : [nd];
    });
  root.inner = unwrap(root.inner);

  // 3. Runs of shapes with the same inherited presentation share it on one group.
  const group = (nodes) => {
    const res = [];
    let run = [];
    let key = '';
    const keyOf = (nd) =>
      nd.text === undefined && SHAPES.has(nd.tag) && nd.id === undefined && !nd.inner.length
        ? nd.attrs
            .filter(([k]) => INHERITED.has(k))
            .map(([k, v]) => `${k}=${v}`)
            .join(';')
        : '';
    const flush = () => {
      if (run.length >= 2) {
        const shared = run[0].attrs.filter(([k]) => INHERITED.has(k));
        for (const nd of run) nd.attrs = nd.attrs.filter(([k]) => !INHERITED.has(k));
        res.push({ tag: 'g', geometry: [], attrs: shared, inner: run });
      } else res.push(...run);
      run = [];
    };
    for (const nd of nodes) {
      // (A clip path's children stay as they are: no group inside a <clipPath>.)
      if (nd.text === undefined && nd.inner.length && nd.tag !== 'clipPath')
        nd.inner = group(nd.inner);
      const k = keyOf(nd);
      if (k && k === key) run.push(nd);
      else {
        flush();
        if (k) run = [nd];
        else res.push(nd);
      }
      key = k;
    }
    flush();
    return res;
  };
  root.inner = group(root.inner);

  // 4. and 5. Shapes that cannot change one another's pixels drawn as one path (`mergeShapes`).
  root.inner = mergeShapes(root.inner, new Map(Object.entries(DRAWING_DEFAULTS)), count);

  // Attributes in single quotes: the drawing travels inside JSON and JS strings, where every
  // double quote would cost an escape.
  const serialise = (nodes) =>
    nodes
      .map((nd) => {
        if (nd.text !== undefined) return nd.text;
        const open = `<${nd.tag}${[...nd.geometry, ...nd.attrs].map(([k, v]) => ` ${k}='${escAttr(v)}'`).join('')}`;
        const inner = serialise(nd.inner);
        return inner ? `${open}>${inner}</${nd.tag}>` : `${open}/>`;
      })
      .join('');
  if (minX || minY) {
    // Move the drawing so its viewBox starts at 0,0 (the component's floor coordinates).
    root.inner = [
      {
        tag: 'g',
        geometry: [['transform', `translate(${round(-minX)} ${round(-minY)})`]],
        attrs: [],
        inner: root.inner,
      },
    ];
  }
  const body = serialise([root]);
  return { svg: body, width: round(width), height: round(height), removed, warnings };
}
