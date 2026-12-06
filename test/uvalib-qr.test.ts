import { expect, fixture } from '@open-wc/testing';
import { emulateMedia, setViewport } from '@web/test-runner-commands';
import { correction, generate } from 'lean-qr/nano';
import '../src/components/uvalib-qr/uvalib-qr.js';
import {
  shortUrl,
  type QrErrorCorrection,
  type UvalibQr,
} from '../src/components/uvalib-qr/UvalibQr.js';
import { expectNoAxeViolations } from './helpers/axe.js';
import { recordAnalytics } from './helpers/analytics.js';
import { inDarkMode } from './helpers/dark.js';

/** WebKit has no forced colors mode, so no `forced-color-adjust` to check. */
const hasForcedColorAdjust = CSS.supports('forced-color-adjust', 'none');

const SHORT = 'https://scholarslab.lib.virginia.edu/events/';
const LONG =
  'https://scholarslab.lib.virginia.edu/events/digital-humanities-speaker-series-mapping-the-early-modern-book-trade/?utm_source=slides&utm_medium=qr&utm_campaign=fall-2026';
const LEVELS: QrErrorCorrection[] = ['L', 'M', 'Q', 'H'];
/** A logo as a data: URL (SVG-as-image loads no other URL): a navy square with an orange dot. */
const LOGO =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#232d4b"/><circle cx="5" cy="5" r="3" fill="#e57200"/></svg>',
  );

const root = (el: Element): ParentNode => el.shadowRoot ?? el;
const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize);
const svgOf = (el: Element) => root(el).querySelector<SVGSVGElement>('svg.qr-svg');
const pathOf = (el: Element) => root(el).querySelector<SVGPathElement>('path.qr-modules')!;
const tileOf = (el: Element) => root(el).querySelector<HTMLElement>('.qr-tile')!;
const linkOf = (el: Element) => root(el).querySelector<HTMLAnchorElement>('.qr-link a');

type Detector = { detect(src: CanvasImageSource): Promise<{ rawValue: string }[]> };
const Barcode = (globalThis as { BarcodeDetector?: new (o: { formats: string[] }) => Detector })
  .BarcodeDetector;
let detector: Detector | null | undefined;
/** A QR decoder, if this browser has one (BarcodeDetector; headless Linux often lacks it). */
async function qrDetector(): Promise<Detector | null> {
  if (detector !== undefined) return detector;
  const formats: string[] =
    (await (
      Barcode as unknown as { getSupportedFormats?: () => Promise<string[]> }
    )?.getSupportedFormats?.()) ?? [];
  detector = Barcode && formats.includes('qr_code') ? new Barcode({ formats: ['qr_code'] }) : null;
  if (!detector)
    console.info('uvalib-qr: no BarcodeDetector with qr_code here; real decoding skipped.');
  return detector;
}

type JsQr = (
  data: Uint8ClampedArray,
  width: number,
  height: number,
  options?: { inversionAttempts?: string },
) => { data: string } | null;
let jsQrLoaded: Promise<JsQr> | undefined;
/**
 * jsQR (a port of ZXing's decoder, a dev dependency only), loaded as the classic script it is.
 * It runs everywhere, CI included, where BarcodeDetector is often missing, and it reads codes
 * the way Android and most apps do; BarcodeDetector on macOS is Apple's own reader (as iOS).
 */
function jsQr(): Promise<JsQr> {
  jsQrLoaded ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = '/node_modules/jsqr/dist/jsQR.js';
    s.onload = () => resolve((globalThis as unknown as { jsQR: JsQr }).jsQR);
    s.onerror = () => reject(new Error('jsQR did not load'));
    document.head.append(s);
  });
  return jsQrLoaded;
}

/** `el` drawn at `perModule` pixels per module; `paint` draws over it first (a logo at its worst). */
async function draw(
  el: UvalibQr,
  perModule: number,
  paint?: (ctx: CanvasRenderingContext2D, px: number) => void,
): Promise<HTMLCanvasElement> {
  const img = new Image();
  img.src = el.toDataURL();
  await img.decode();
  const side = el.code!.size + 2 * Number(el.quietZone);
  const c = document.createElement('canvas');
  c.width = c.height = side * perModule;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, c.width, c.height);
  paint?.(ctx, perModule);
  return c;
}

/**
 * Decode `el` with the browser's own QR reader (null when it has none), drawn at `perModule`
 * pixels per module.
 */
async function decode(
  el: UvalibQr,
  perModule = 8,
  paint?: (ctx: CanvasRenderingContext2D, px: number) => void,
): Promise<string[] | null> {
  const d = await qrDetector();
  if (!d) return null;
  return (await d.detect(await draw(el, perModule, paint))).map((b) => b.rawValue);
}

/** Decode `el` with jsQR: the value, or null when it can't read it. */
async function decodeJsQr(
  el: UvalibQr,
  perModule = 8,
  paint?: (ctx: CanvasRenderingContext2D, px: number) => void,
): Promise<string | null> {
  const read = await jsQr();
  const c = await draw(el, perModule, paint);
  const { data } = c
    .getContext('2d', { willReadFrequently: true })!
    .getImageData(0, 0, c.width, c.height);
  return read(data, c.width, c.height, { inversionAttempts: 'dontInvert' })?.data ?? null;
}

/**
 * Expect `el` to read back as its value: always with jsQR, and with the browser's own reader
 * where it has one. Both must agree (issue #63: a stricter decoder couldn't read the branded eyes).
 */
async function expectDecodes(el: UvalibQr, perModule = 8, paint?: Parameters<typeof decode>[2]) {
  expect(await decodeJsQr(el, perModule, paint), `jsQR decoded ${el.value.slice(0, 40)}`).to.equal(
    el.value,
  );
  const got = await decode(el, perModule, paint);
  if (got === null) return;
  expect(got, `decoded ${el.value.slice(0, 40)}`).to.deep.equal([el.value]);
}

const inEye = (n: number, x: number, y: number) =>
  (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);

/**
 * The decoder-free check: lean-qr's own matrix, made again here, against the drawn path
 * (each module's centre in or out of its fill). Eye modules are skipped for the branded look
 * (its rounded corners leave the corner centres out); the logo's cleared square is skipped.
 */
function expectModulesMatch(el: UvalibQr, level: QrErrorCorrection) {
  const want = generate(el.value, { minCorrectionLevel: correction[level] });
  const code = el.code!;
  expect(code.size).to.equal(want.size);
  const path = pathOf(el);
  const plain = el.variant === 'plain';
  const c = code.clear;
  let mismatches = 0;
  let checked = 0;
  for (let y = 0; y < code.size; y++)
    for (let x = 0; x < code.size; x++) {
      if (!plain && inEye(code.size, x, y)) continue;
      const cleared = !!c && x >= c.x && x < c.x + c.size && y >= c.y && y < c.y + c.size;
      const drawn = path.isPointInFill(new DOMPoint(x + 0.5, y + 0.5));
      checked++;
      if (cleared) {
        if (drawn) mismatches++;
      } else if (drawn !== want.get(x, y)) mismatches++;
    }
  expect(checked).to.be.greaterThan(300);
  expect(mismatches, 'modules that differ from lean-qr').to.equal(0);
  // The eyes: dark ring, light gap, dark centre, through the middle of each.
  for (const [ex, ey] of [
    [0, 0],
    [code.size - 7, 0],
    [0, code.size - 7],
  ])
    expect(
      [0, 1, 2, 3, 4, 5, 6].map((i) => path.isPointInFill(new DOMPoint(ex! + i + 0.5, ey! + 3.5))),
    ).to.deep.equal([true, false, true, true, true, false, true]);
}

describe('uvalib-qr helpers', () => {
  it('shortens a URL to host and path for its name and link', () => {
    expect(shortUrl('https://www.example.org/a/b/?q=1#h')).to.equal('example.org/a/b');
    expect(shortUrl('http://scholarslab.lib.virginia.edu/')).to.equal(
      'scholarslab.lib.virginia.edu',
    );
    expect(shortUrl('mailto:ask@virginia.edu')).to.equal('ask@virginia.edu');
    expect(shortUrl('javascript:alert(1)')).to.equal(null);
    expect(shortUrl('not a url')).to.equal(null);
  });
});

for (const mode of ['shadow', 'no-shadow-dom'] as const) {
  describe(`uvalib-qr (${mode})`, () => {
    const attr = mode === 'no-shadow-dom' ? 'no-shadow-dom' : '';
    const make = (attrs: string) => fixture<UvalibQr>(`<uvalib-qr ${attr} ${attrs}></uvalib-qr>`);
    afterEach(async () => {
      await emulateMedia({ media: 'screen', forcedColors: 'none' });
      await setViewport({ width: 800, height: 600 });
    });

    it('draws an svg role="img" named by its title, in one path', async () => {
      const el = await make(`value="${SHORT}"`);
      const svg = svgOf(el)!;
      expect(svg.getAttribute('role')).to.equal('img');
      expect(svg.querySelector('title')!.textContent).to.equal(
        'QR code for scholarslab.lib.virginia.edu/events',
      );
      expect(svg.querySelectorAll('path').length).to.equal(1);
      expect(el.code!.level).to.equal('M');
      // The quiet zone: 4 modules on each side.
      expect(svg.getAttribute('viewBox')).to.equal(
        `-4 -4 ${el.code!.size + 8} ${el.code!.size + 8}`,
      );
      // The image is not a link.
      expect(svg.closest('a')).to.equal(null);
      expect(root(el).querySelector('a')).to.equal(null);
    });

    it('uses label as the name; text that is not a URL is quoted, long text cut', async () => {
      const el = await make(`value="${SHORT}" label="Scholars’ Lab events"`);
      expect(svgOf(el)!.querySelector('title')!.textContent).to.equal('Scholars’ Lab events');
      const text = await make('value="Room 308, Alderman Library"');
      expect(text.accessibleName).to.equal('QR code for “Room 308, Alderman Library”');
      const long = await make(`value="${'x'.repeat(80)}"`);
      expect(long.accessibleName).to.equal(`QR code for “${'x'.repeat(57)}…”`);
    });

    for (const [name, value] of [
      ['short', SHORT],
      ['long', LONG],
    ] as const)
      for (const variant of ['', 'plain'])
        it(`matches lean-qr module for module and decodes: ${name} URL, ${variant || 'branded'}, L to H`, async function () {
          // Four codes drawn and decoded: up to 1.3s in WebKit, and the file's first run of it
          // (cold decoder) 2.5s in Chromium, over 5s with all three engines running at once.
          this.timeout(15000);
          for (const level of LEVELS) {
            const el = await make(
              `value="${value}" error-correction="${level}" variant="${variant}"`,
            );
            expect(el.code!.level).to.equal(level);
            expectModulesMatch(el, level);
            await expectDecodes(el);
          }
        });

    it('decodes the branded code small (3px per module) and large', async () => {
      for (const value of [SHORT, LONG]) {
        const el = await make(`value="${value}"`);
        await expectDecodes(el, 3);
        await expectDecodes(el, 12);
      }
    });

    it('with a logo: level H, the centre cleared within 10% of the area, and still decodes', async () => {
      const warn = console.warn;
      const warnings: string[] = [];
      console.warn = (m: string) => warnings.push(m);
      try {
        for (const value of [SHORT, LONG]) {
          for (const size of ['', 'logo-size="31"', 'logo-size="80"']) {
            const el = await make(
              `value="${value}" error-correction="L" logo-src="${LOGO}" logo-alt="Scholars’ Lab" ${size}`,
            );
            const code = el.code!;
            expect(code.level).to.equal('H');
            const c = code.clear!;
            expect(c.size % 2).to.equal(1);
            expect(c.x).to.equal((code.size - c.size) / 2);
            expect(c.size ** 2).to.be.at.most(0.1 * code.size ** 2);
            if (!size) expect(c.size / code.size).to.be.within(0.15, 0.27);
            expectModulesMatch(el, 'H');
            const image = svgOf(el)!.querySelector('image')!;
            expect(image.getAttribute('href')).to.equal(LOGO);
            expect(el.accessibleName).to.match(/ \(Scholars’ Lab\)$/);
            await expectDecodes(el);
            // At its worst the logo is solid: the code still reads.
            await expectDecodes(el, 8, (ctx, k) => {
              ctx.fillStyle = '#232d4b';
              ctx.fillRect((c.x + 4) * k, (c.y + 4) * k, c.size * k, c.size * k);
            });
          }
        }
        expect(warnings.some((w) => /logo-size="80" is too big/.test(w))).to.equal(true);
        expect(warnings.some((w) => /logo-size="31"/.test(w))).to.equal(false);
      } finally {
        console.warn = warn;
      }
    });

    it('decodes with a solid logo at the size limit, versions 4 to 20', async function () {
      this.timeout(20000);
      if (!(await qrDetector())) return;
      for (let len = 20; len <= 520; len += 50) {
        const value = `https://lib.virginia.edu/${'abcdefghij'.repeat(60).slice(0, len)}`;
        const el = await make(`value="${value}" logo-src="${LOGO}" logo-size="31"`);
        const c = el.code!.clear!;
        expect(c.size ** 2).to.be.at.most(0.1 * el.code!.size ** 2);
        await expectDecodes(el, 6, (ctx, k) => {
          ctx.fillStyle = '#232d4b';
          ctx.fillRect((c.x + 4) * k, (c.y + 4) * k, c.size * k, c.size * k);
        });
      }
    });

    it('stays dark on its white tile in dark mode, and decodes', async () => {
      await inDarkMode(async () => {
        const el = await make(`value="${SHORT}" show-link`);
        expect(getComputedStyle(tileOf(el)).backgroundColor).to.equal('rgb(255, 255, 255)');
        expect(getComputedStyle(pathOf(el)).fill).to.equal('rgb(35, 45, 75)');
        expect(el.toSvgString()).to.include('fill="rgb(35, 45, 75)"');
        await expectDecodes(el);
        // The link follows the dark role tokens.
        expect(getComputedStyle(linkOf(el)!).color).to.not.equal('rgb(35, 45, 75)');
      });
    });

    it('passes axe in light and dark, with the link, a logo and the fallback', async () => {
      const warn = console.warn;
      console.warn = () => {};
      const wrap = await fixture<HTMLDivElement>(`<div>
        <uvalib-qr ${attr} value="${SHORT}" show-link></uvalib-qr>
        <uvalib-qr ${attr} value="${LONG}" link-label="Speaker series" logo-src="${LOGO}" logo-alt="Scholars’ Lab"></uvalib-qr>
        <uvalib-qr ${attr} value="${SHORT}" variant="plain"></uvalib-qr>
        <uvalib-qr ${attr} value=""></uvalib-qr>
      </div>`);
      try {
        for (const q of wrap.querySelectorAll<UvalibQr>('uvalib-qr')) await q.updateComplete;
        await expectNoAxeViolations(wrap);
        await inDarkMode(() => expectNoAxeViolations(wrap));
      } finally {
        console.warn = warn;
      }
    });

    it('keeps its colours as an image in forced colors, outlined, and still decodes', async () => {
      const el = await make(`value="${SHORT}" show-link`);
      await emulateMedia({ forcedColors: 'active' });
      const tile = getComputedStyle(tileOf(el));
      if (hasForcedColorAdjust) expect(tile.forcedColorAdjust).to.equal('none');
      expect(tile.backgroundColor).to.equal('rgb(255, 255, 255)');
      expect(tile.outlineStyle).to.equal('solid');
      expect(getComputedStyle(pathOf(el)).fill).to.equal('rgb(35, 45, 75)');
      await expectDecodes(el);
    });

    it('prints without the orange frame, keeping the quiet zone', async () => {
      const el = await make(`value="${SHORT}"`);
      expect(getComputedStyle(tileOf(el)).borderTopColor).to.equal('rgb(229, 114, 0)');
      await emulateMedia({ media: 'print' });
      expect(getComputedStyle(tileOf(el)).borderTopColor).to.equal('rgba(0, 0, 0, 0)');
      expect(svgOf(el)!.getAttribute('viewBox')!.startsWith('-4 -4')).to.equal(true);
    });

    it('is a 10rem square by default; size takes pixels or a length; never wider than its container', async () => {
      const el = await make(`value="${SHORT}"`);
      const box = () => tileOf(el).getBoundingClientRect();
      expect(Math.round(box().width)).to.equal(10 * rem());
      expect(Math.round(box().height)).to.equal(10 * rem());
      el.size = '240';
      await el.updateComplete;
      expect(Math.round(box().width)).to.equal(240);
      expect(Math.round(box().height)).to.equal(240);
      el.size = '12rem';
      await el.updateComplete;
      expect(Math.round(box().width)).to.equal(12 * rem());
      await setViewport({ width: 320, height: 640 });
      el.size = '40rem';
      await el.updateComplete;
      expect(box().right).to.be.at.most(320);
      expect(Math.round(box().width)).to.equal(Math.round(box().height));
      expect(document.documentElement.scrollWidth).to.be.at.most(320);
    });

    it('keeps the page’s own --uvalib-qr-size, and puts it back when size goes', async () => {
      const el = await make(`value="${SHORT}" style="--uvalib-qr-size: 9rem"`);
      expect(Math.round(tileOf(el).getBoundingClientRect().width)).to.equal(9 * rem());
      el.size = '100';
      await el.updateComplete;
      expect(Math.round(tileOf(el).getBoundingClientRect().width)).to.equal(100);
      el.size = '';
      await el.updateComplete;
      expect(el.style.getPropertyValue('--uvalib-qr-size')).to.equal('9rem');
    });

    it('reflows at 320px with a long link under it', async () => {
      await setViewport({ width: 320, height: 640 });
      const el = await make(`value="${LONG}" show-link size="18rem"`);
      expect(el.getBoundingClientRect().right).to.be.at.most(320);
      expect(linkOf(el)!.getBoundingClientRect().right).to.be.at.most(320);
      expect(document.documentElement.scrollWidth).to.be.at.most(320);
    });

    it('shows the address as a real link under it, never for unsafe schemes', async () => {
      const el = await make(`value="${SHORT}" show-link`);
      const a = linkOf(el)!;
      expect(a.getAttribute('href')).to.equal(SHORT);
      expect(a.textContent!.trim()).to.equal('scholarslab.lib.virginia.edu/events');
      expect(a.hasAttribute('aria-label')).to.equal(false);
      expect(a.hasAttribute('target')).to.equal(false);
      a.focus();
      expect(document.activeElement === el || document.activeElement === a).to.equal(true);
      const labelled = await make(`value="${SHORT}" link-label="All events"`);
      expect(linkOf(labelled)!.textContent!.trim()).to.equal('All events');
      const unsafe = await make('value="javascript:alert(1)" show-link');
      expect(linkOf(unsafe)).to.equal(null);
      expect(svgOf(unsafe)).to.not.equal(null);
      const text = await make('value="Room 308" show-link');
      expect(linkOf(text)).to.equal(null);
    });

    it('reports a followed link as link-click, never the URL', async () => {
      const rec = recordAnalytics();
      const cancel = (e: Event) => e.preventDefault();
      document.addEventListener('click', cancel);
      try {
        const el = await make(`value="${SHORT}" show-link`);
        await el.updateComplete;
        expect(rec.events).to.deep.equal([]);
        linkOf(el)!.click();
        expect(rec.of('uvalib-analytics-event').map((d) => d.event)).to.deep.equal([
          ['uvalib-qr', 'link-click'],
        ]);
        expect(JSON.stringify(rec.events)).to.not.include('scholarslab');
      } finally {
        document.removeEventListener('click', cancel);
        rec.restore();
      }
    });

    it('shows short fallback text, with a warning, for an empty or too-long value', async () => {
      const warn = console.warn;
      const warnings: string[] = [];
      console.warn = (m: string) => warnings.push(m);
      try {
        const empty = await make('value=""');
        expect(svgOf(empty)).to.equal(null);
        expect(root(empty).querySelector('.qr-fallback')!.textContent).to.equal(
          'QR code unavailable',
        );
        expect(empty.code).to.equal(null);
        expect(empty.toSvgString()).to.equal('');
        expect(empty.toDataURL()).to.equal('');
        const tooLong = await make(`value="https://example.org/${'a'.repeat(3000)}" show-link`);
        expect(svgOf(tooLong)).to.equal(null);
        expect(root(tooLong).querySelector('.qr-fallback')).to.not.equal(null);
        // The link still lets people follow it.
        expect(linkOf(tooLong)).to.not.equal(null);
        // Square, so the page does not move when it is fixed.
        const r = tileOf(tooLong).getBoundingClientRect();
        expect(Math.round(r.width)).to.equal(Math.round(r.height));
        expect(warnings.some((w) => w.startsWith('uvalib-qr: no value'))).to.equal(true);
        expect(warnings.some((w) => /too long/.test(w))).to.equal(true);
        expect(warnings.some((w) => /3\d{3} characters/.test(w))).to.equal(true);
        const bad = await make(`value="${SHORT}" error-correction="X" size="huge"`);
        expect(bad.code!.level).to.equal('M');
        expect(warnings.some((w) => /error-correction="X"/.test(w))).to.equal(true);
        expect(warnings.some((w) => /size="huge"/.test(w))).to.equal(true);
      } finally {
        console.warn = warn;
      }
    });

    it('re-renders when its attributes change', async () => {
      const el = await make(`value="${SHORT}"`);
      const before = pathOf(el).getAttribute('d');
      el.setAttribute('value', LONG);
      await el.updateComplete;
      expect(pathOf(el).getAttribute('d')).to.not.equal(before);
      expect(svgOf(el)!.querySelector('title')!.textContent).to.include('digital-humanities');
      expectModulesMatch(el, 'M');
      el.setAttribute('error-correction', 'H');
      await el.updateComplete;
      expectModulesMatch(el, 'H');
      el.setAttribute('variant', 'plain');
      await el.updateComplete;
      expectModulesMatch(el, 'H');
      expect(getComputedStyle(pathOf(el)).fill).to.equal('rgb(0, 0, 0)');
      expect(getComputedStyle(tileOf(el)).borderTopWidth).to.equal('0px');
      el.setAttribute('quiet-zone', '2');
      await el.updateComplete;
      expect(svgOf(el)!.getAttribute('viewBox')!.startsWith('-2 -2')).to.equal(true);
      el.setAttribute('logo-src', LOGO);
      await el.updateComplete;
      expect(el.code!.clear).to.not.equal(null);
      el.removeAttribute('logo-src');
      await el.updateComplete;
      expect(el.code!.clear).to.equal(null);
      expect(svgOf(el)!.querySelector('image')).to.equal(null);
      el.setAttribute('value', '');
      const warn = console.warn;
      console.warn = () => {};
      try {
        await el.updateComplete;
      } finally {
        console.warn = warn;
      }
      expect(svgOf(el)).to.equal(null);
    });

    it('can be removed and added again', async () => {
      const el = await make(`value="${SHORT}"`);
      const parent = el.parentElement!;
      el.remove();
      parent.append(el);
      await el.updateComplete;
      expect(svgOf(el)).to.not.equal(null);
      expect(root(el).querySelectorAll('svg.qr-svg').length).to.equal(1);
    });

    it('exports a standalone SVG, a data URL and a download', async () => {
      const el = await make(`value="${SHORT}" logo-src="${LOGO}"`);
      const source = el.toSvgString({ scale: 4 });
      const doc = new DOMParser().parseFromString(source, 'image/svg+xml');
      const svg = doc.documentElement;
      expect(svg.namespaceURI).to.equal('http://www.w3.org/2000/svg');
      expect(svg.getAttribute('width')).to.equal(String((el.code!.size + 8) * 4));
      expect(svg.querySelector('title')!.textContent).to.equal(el.accessibleName);
      expect(svg.querySelector('path')!.getAttribute('d')).to.equal(pathOf(el).getAttribute('d'));
      expect(svg.querySelector('rect')!.getAttribute('fill')).to.equal('#ffffff');
      expect(svg.querySelector('image')!.getAttribute('href')).to.equal(LOGO);
      expect(el.toDataURL().startsWith('data:image/svg+xml;charset=utf-8,%3Csvg')).to.equal(true);
      const click = HTMLAnchorElement.prototype.click;
      const clicked: { download: string; href: string }[] = [];
      HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
        clicked.push({ download: this.download, href: this.href });
      };
      try {
        el.download('event.svg');
      } finally {
        HTMLAnchorElement.prototype.click = click;
      }
      expect(clicked.length).to.equal(1);
      expect(clicked[0]!.download).to.equal('event.svg');
      expect(clicked[0]!.href.startsWith('blob:')).to.equal(true);
    });

    it('no-style keeps a readable square: the colours are presentation attributes', async () => {
      const el = await make(`value="${SHORT}" no-style`);
      const tile = tileOf(el);
      const r = tile.getBoundingClientRect();
      expect(Math.round(r.width)).to.equal(10 * rem());
      expect(Math.round(r.height)).to.equal(10 * rem());
      expect(getComputedStyle(tile).backgroundColor).to.equal('rgb(255, 255, 255)');
      // In light DOM the tag's styles, once installed by another one, are the document's.
      if (mode === 'shadow') expect(getComputedStyle(tile).borderTopWidth).to.equal('0px');
      expect(pathOf(el).getAttribute('fill')).to.equal('#232d4b');
      expect(getComputedStyle(pathOf(el)).fill).to.equal('rgb(35, 45, 75)');
      expectModulesMatch(el, 'M');
      await expectDecodes(el);
    });

    it('hidden hides it', async () => {
      const el = await make(`value="${SHORT}" hidden`);
      expect(getComputedStyle(el).display).to.equal('none');
    });
  });
}
