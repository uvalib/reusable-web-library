// The availability badge states in base.css (issue #74), drawn from catalog.js's
// availabilityStatus, in an iframe that links only the built stylesheets (dist-cdn), as a host
// page or an MCP App would. Each state is the status badge of its tone, with its words.
import { expect } from '@open-wc/testing';
import { emulateMedia } from '@web/test-runner-commands';
import { availabilityStatus, type AvailabilityInput } from '../src/catalog.js';
import { expectNoAxeViolations } from './helpers/axe.js';

const RECORDS: [string, AvailabilityInput, string][] = [
  ['on-shelf', { availability: 'On shelf', status: 'On shelf — available now' }, 'success'],
  ['online', { availability: 'Online', status: 'Available online' }, 'success'],
  ['reading-room', { availability: 'On shelf', library: 'Special Collections' }, 'info'],
  ['unavailable', { availability: 'Request', status: 'Checked out' }, 'warning'],
  ['unknown', { availability: 'Ask at the desk' }, ''],
];

async function frame({ dark = false, width = 800, tokens = true } = {}) {
  const iframe = document.createElement('iframe');
  iframe.style.cssText = `width: ${width}px; height: 400px; border: 0`;
  const cdn = `${location.origin}/dist-cdn/`;
  iframe.srcdoc = `<!doctype html><html lang="en" data-uva-embedded ${dark ? 'data-uva-color-scheme="dark"' : ''}>
    <head><title>Availability</title>
    ${tokens ? `<link rel="stylesheet" href="${cdn}tokens.css" />` : ''}
    <link rel="stylesheet" href="${cdn}base.css" /></head>
    <body><main><h1>Item</h1><p id="row"></p><p id="tones">
      <span class="uvalib-badge uvalib-badge--status uvalib-badge--success" id="tone-success">Done</span>
      <span class="uvalib-badge uvalib-badge--status uvalib-badge--info" id="tone-info">Note</span>
      <span class="uvalib-badge uvalib-badge--status uvalib-badge--warning" id="tone-warning">Wait</span>
      <span class="uvalib-badge uvalib-badge--status" id="tone-">Plain</span>
    </p></main></body></html>`;
  document.body.append(iframe);
  await new Promise((r) => iframe.addEventListener('load', r, { once: true }));
  const doc = iframe.contentDocument!;
  for (const [id, record] of RECORDS) {
    const { label, className } = availabilityStatus(record);
    const badge = doc.createElement('span');
    badge.id = id;
    badge.className = className;
    badge.textContent = label;
    doc.getElementById('row')!.append(badge, ' ');
  }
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

describe('base.css availability badges (catalog.js)', function () {
  this.timeout(8000);
  let iframe: HTMLIFrameElement;
  const $ = (id: string) => iframe.contentDocument!.getElementById(id)!;
  const cs = (id: string) => iframe.contentWindow!.getComputedStyle($(id));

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
      beforeEach(async () => {
        iframe = await frame({ dark, tokens });
      });

      it('each state is the status badge of its tone, in words, at AAA', () => {
        for (const [id, , tone] of RECORDS) {
          const s = cs(id);
          const t = cs(`tone-${tone}`);
          expect([s.backgroundColor, s.borderTopColor, s.color, s.fontWeight], id).to.deep.equal([
            t.backgroundColor,
            t.borderTopColor,
            t.color,
            t.fontWeight,
          ]);
          expect($(id).textContent!.trim(), id).to.not.equal('');
          expect(contrast(s.color, s.backgroundColor), id).to.be.at.least(7);
        }
      });

      it('has no axe violations', async () => {
        await expectNoAxeViolations(iframe.contentDocument!.documentElement);
      });
    });
  }

  it('the two success states differ in words, not only colour', async () => {
    iframe = await frame();
    const words = RECORDS.map(([id]) => $(id).textContent!.trim());
    expect(new Set(words).size).to.equal(RECORDS.length);
  });

  it('forced colors: every state keeps a visible border', async () => {
    await emulateMedia({ forcedColors: 'active' });
    iframe = await frame();
    for (const [id] of RECORDS) {
      const s = cs(id);
      expect(s.borderTopStyle, id).to.equal('solid');
      expect(s.borderTopColor, id).to.not.equal('rgba(0, 0, 0, 0)');
      expect(s.borderTopColor, id).to.not.equal(s.backgroundColor);
    }
  });

  it('wraps in a 320px frame with no sideways scroll', async () => {
    iframe = await frame({ width: 320 });
    const doc = iframe.contentDocument!;
    const badge = $('reading-room');
    badge.textContent =
      'On shelf (Special Collections — request for Reading Room use; not standard checkout)';
    expect(badge.getBoundingClientRect().right).to.be.at.most(320);
    expect(badge.getBoundingClientRect().height).to.be.greaterThan(30);
    expect(doc.documentElement.scrollWidth).to.be.at.most(320);
  });
});
