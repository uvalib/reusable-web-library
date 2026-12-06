import { expect, fixture, html } from '@open-wc/testing';
import '../src/components/site-page/site-page.js';
import { fontFallback } from '../src/styles/font-fallback.js';

/**
 * Issue #32: "UVA Franklin Fallback" is the system's Arial (or Liberation Sans) scaled to
 * Franklin Gothic URW's widths, with its line metrics, so text wraps the same before and after
 * the Adobe Fonts kit arrives. The kit itself is never loaded in tests (no network); these check
 * the fallback against the values measured from the kit: 94.52% of Arial's width at 400,
 * 91.32% at 700, and a normal line of 1.205em (Franklin Gothic's ascent 0.954 + descent 0.251).
 */
const fallbackFaces = () =>
  [...document.fonts].filter((f) => f.family.replace(/["']/g, '') === 'UVA Franklin Fallback');

describe('<site-page> installs the Franklin Gothic fallback', () => {
  it('adds the four fallback faces to the document with its global styles', async () => {
    const before = fallbackFaces().length;
    await fixture(html`<site-page><h1>Title</h1></site-page>`);
    expect(before).to.equal(0);
    expect(fallbackFaces().length).to.equal(4);
    // The page's font stack names it right after Franklin Gothic. (Chromium quotes the name when
    // it serialises the computed value; Firefox and WebKit don't.)
    expect(getComputedStyle(document.body).fontFamily).to.match(
      /^franklin-gothic-urw, "?UVA Franklin Fallback"?, Arial/,
    );
    // Issue #35: every face is loaded up front, not when text first needs it. This page draws
    // only regular and bold text, so without that the medium and italic faces would stay
    // "unloaded", and the first italic text would be drawn in unscaled Arial and then redrawn.
    // ("error" where neither Arial nor Liberation Sans is installed: the load was still asked.)
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    expect(fallbackFaces().map((f) => `${f.style} ${f.weight} ${f.status}`)).to.satisfy(
      (s: string[]) => s.every((x) => !x.endsWith('unloaded')),
    );
  });
});

describe('the Franklin Gothic fallback face', () => {
  let sheet: CSSStyleSheet;
  // An unscaled twin: the same faces and src lists, without size-adjust and the overrides. The
  // system font each src resolves to differs by platform (Arial on macOS and Windows; on Linux,
  // whatever fontconfig gives for Liberation Sans), so the fallback is measured against its twin,
  // never against a separately named font, which may resolve to another face.
  const twin = new CSSStyleSheet();
  twin.replaceSync(
    fontFallback.cssText
      .replaceAll(/UVA Franklin Fallback/g, 'UVA Franklin Fallback Unscaled')
      .replaceAll(
        /\s*(size-adjust|ascent-override|descent-override|line-gap-override):[^;]+;/g,
        '',
      ),
  );
  before(() => {
    sheet = fontFallback.styleSheet!;
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet, twin];
  });
  after(() => {
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter(
      (s) => s !== sheet && s !== twin,
    );
  });

  const SAMPLE =
    'The University of Virginia Library supports research, teaching and learning with collections';
  const width = (font: string) => {
    const c = document.createElement('canvas').getContext('2d')!;
    c.font = font;
    return c.measureText(SAMPLE).width;
  };
  /** Whether the system has a font the fallback's src can use (Arial, or Liberation Sans). */
  const available = async (weight: number, style = 'normal') => {
    // WebKit rejects (NetworkError) when no local() font matches, where the others resolve empty.
    const has = (font: string) =>
      document.fonts.load(font).then(
        (loaded) => loaded.length > 0,
        () => false,
      );
    return (
      (await has(`${style} ${weight} 16px "UVA Franklin Fallback"`)) &&
      (await has(`${style} ${weight} 16px "UVA Franklin Fallback Unscaled"`))
    );
  };

  for (const [weight, style, ratio] of [
    [400, 'normal', 0.9452],
    [500, 'normal', 0.9599],
    [700, 'normal', 0.9132],
    [400, 'italic', 0.9506],
  ] as const) {
    it(`is ${(ratio * 100).toFixed(2)}% of its system font's width at ${style} ${weight}`, async function () {
      if (!(await available(weight, style))) this.skip();
      // At 1000px, and within 1%: Linux Chromium rounds each glyph's advance to a whole pixel,
      // so the measured ratio drifts by a few tenths of a percent from size-adjust (0.9487
      // for 0.9452 at 100px on CI); macOS measures it exactly. Unscaled would be 1.0, and the
      // weights differ by 1.5% or more, so 1% still shows the right face is scaled.
      const fallback = width(`${style} ${weight} 1000px "UVA Franklin Fallback"`);
      const unscaled = width(`${style} ${weight} 1000px "UVA Franklin Fallback Unscaled"`);
      expect(fallback / unscaled).to.be.closeTo(ratio, 0.01);
    });
  }

  it('has Franklin Gothic’s line height (1.205em) and no line gap', async function () {
    if (!(await available(400))) this.skip();
    const p = document.createElement('p');
    p.style.cssText =
      'position:absolute;margin:0;white-space:nowrap;font:400 100px/normal "UVA Franklin Fallback"';
    p.textContent = 'Hxg';
    document.body.append(p);
    try {
      expect(p.getBoundingClientRect().height / 100).to.be.closeTo(1.205, 0.01);
    } finally {
      p.remove();
    }
  });
});
