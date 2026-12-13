// Issue #71: copying inside an MCP App frame. A sandboxed iframe 320px wide, with base.css and
// tokens.css and `data-uva-embedded`, holding <uvalib-copy>, a <uvalib-metadata> copy row and
// <uvalib-citation>; once with `allow="clipboard-write"` and once with the clipboard denied
// (`allow="clipboard-write 'none'"`, as a host frame without the permission). Where the
// engine exposes the permissions policy (Chromium), a denied frame's clipboard is never
// called (Chromium would log a violation even for a caught call); in every engine the value
// is selected and the status says how to copy it. axe-clean in light and dark.
import { expect, waitUntil } from '@open-wc/testing';
import { sendKeys } from '@web/test-runner-commands';
import { expectNoAxeViolations } from './helpers/axe.js';
import { isFirefox, isWebKit } from './helpers/engine.js';

const MODULES = ['uvalib-copy', 'uvalib-metadata', 'uvalib-citation'];
const CALL = 'PR6029.R8 N63 1982';
const BODY = `<h1>Nineteen eighty-four</h1>
  <p><uvalib-copy id="copy" label="Copy call number">${CALL}</uvalib-copy></p>
  <uvalib-metadata id="meta"><dl>
    <dt>Permalink</dt><dd data-copy="Copy link to this record"><a href="https://search.lib.virginia.edu/sources/uva_library/items/u0000000000000000000000000001">View in Virgo</a></dd>
  </dl></uvalib-metadata>
  <uvalib-citation id="cite"><p data-format="MLA">Orwell, George. Nineteen Eighty-Four. Penguin, 1982.</p></uvalib-citation>`;

type FrameWindow = Window & typeof globalThis;

async function frame(allow: string): Promise<HTMLIFrameElement> {
  const iframe = document.createElement('iframe');
  iframe.title = 'Item details';
  iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin');
  iframe.setAttribute('allow', allow);
  iframe.style.cssText = 'width: 320px; height: 700px; border: 0; display: block';
  const o = location.origin;
  iframe.srcdoc = `<!doctype html><html lang="en" data-uva-embedded><head><title>Item</title>
    <link rel="stylesheet" href="${o}/dist-cdn/tokens.css" />
    <link rel="stylesheet" href="${o}/dist-cdn/base.css" />
    ${MODULES.map((m) => `<script type="module" src="${o}/src/components/${m}/${m}.ts"></script>`).join('')}
    </head><body><main>${BODY}</main></body></html>`;
  const loaded = new Promise((r) => iframe.addEventListener('load', r, { once: true }));
  document.body.append(iframe);
  await loaded;
  const win = iframe.contentWindow as FrameWindow;
  await Promise.all(MODULES.map((m) => win.customElements.whenDefined(m)));
  await new Promise((r) => setTimeout(r, 100));
  return iframe;
}

/** Stub the frame's own clipboard: what it was asked to write. */
function stub(win: FrameWindow): string[] {
  const calls: string[] = [];
  const write = async (t: string) => void calls.push(t);
  Object.defineProperty(win.navigator, 'clipboard', {
    value: { writeText: write, write: async () => void calls.push('(rich)') },
    configurable: true,
  });
  return calls;
}

/** Whether the engine can tell that the frame's policy blocks the clipboard. */
function policyKnown(doc: Document): boolean {
  const p = (doc as Document & { featurePolicy?: { features?: () => string[] } }).featurePolicy;
  const q = (doc as Document & { permissionsPolicy?: { features?: () => string[] } })
    .permissionsPolicy;
  const features = (q ?? p)?.features?.();
  return !!features?.includes('clipboard-write');
}

const shadow = (doc: Document, id: string) => doc.getElementById(id)!.shadowRoot!;
const statusText = (r: ParentNode, sel = '[role="status"]') =>
  r.querySelector(sel)!.textContent!.replace(/\s+/g, ' ').trim();

describe('copying in a sandboxed 320px frame (issue #71)', function () {
  this.timeout(20_000);
  let frames: HTMLIFrameElement[] = [];
  afterEach(() => {
    frames.forEach((f) => f.remove());
    frames = [];
  });

  it('with clipboard-write allowed: copies, and says so', async () => {
    const f = await frame('clipboard-write');
    frames.push(f);
    const win = f.contentWindow as FrameWindow;
    const doc = f.contentDocument!;
    const calls = stub(win);
    const copy = shadow(doc, 'copy');
    copy.querySelector('button')!.click();
    await waitUntil(() => statusText(copy) !== '', 'no status');
    expect(statusText(copy)).to.equal('Call number copied');
    const meta = shadow(doc, 'meta');
    meta.querySelector<HTMLButtonElement>('.copy button')!.click();
    await waitUntil(() => statusText(meta, '.copy [role="status"]') !== '', 'no status');
    expect(statusText(meta, '.copy [role="status"]')).to.equal('Link to this record copied');
    const cite = shadow(doc, 'cite');
    cite.querySelector<HTMLButtonElement>('.actions button')!.click();
    await waitUntil(() => statusText(cite) !== '', 'no status');
    expect(statusText(cite)).to.equal('MLA citation copied');
    expect(calls).to.deep.equal([
      CALL,
      'https://search.lib.virginia.edu/sources/uva_library/items/u0000000000000000000000000001',
      'Orwell, George. Nineteen Eighty-Four. Penguin, 1982.',
    ]);
    expect(doc.documentElement.scrollWidth).to.equal(320);
  });

  it('with the clipboard denied: no clipboard call (where the policy is known), the value selected and explained', async () => {
    const f = await frame("clipboard-write 'none'");
    frames.push(f);
    const win = f.contentWindow as FrameWindow;
    const doc = f.contentDocument!;
    const calls = stub(win);
    const known = policyKnown(doc);
    // Chromium can tell: the check that keeps it from logging a violation must run there.
    if (!isFirefox && !isWebKit) expect(known, 'Chromium exposes the policy').to.equal(true);
    if (!known) {
      // No policy API (Firefox, WebKit): the clipboard's own refusal decides.
      Object.defineProperty(win.navigator, 'clipboard', {
        value: { writeText: () => Promise.reject(new Error('NotAllowedError')) },
        configurable: true,
      });
    }
    const copy = shadow(doc, 'copy');
    copy.querySelector('button')!.click();
    await waitUntil(() => statusText(copy) !== '', 'no status');
    await waitUntil(() => doc.getSelection()!.toString() !== '', 'nothing selected');
    expect(statusText(copy)).to.equal(
      `Could not copy. The call number, ${CALL}, is selected: press Ctrl+C (Command+C on a Mac) to copy it.`,
    );
    expect(doc.getSelection()!.toString()).to.equal(CALL);
    // From the keyboard too: focus stays on the button, the value is selected.
    doc.getSelection()!.removeAllRanges();
    const b = copy.querySelector('button')!;
    b.focus();
    await sendKeys({ press: 'Enter' });
    await waitUntil(() => doc.getSelection()!.toString() === CALL, 'not selected by keyboard');
    expect(copy.activeElement === b).to.equal(true);
    const cite = shadow(doc, 'cite');
    cite.querySelector<HTMLButtonElement>('.actions button')!.click();
    await waitUntil(() => statusText(cite) !== '', 'no status');
    expect(statusText(cite)).to.match(/^Could not copy\. The MLA citation is selected/);
    if (known) expect(calls).to.deep.equal([]);
    expect(doc.documentElement.scrollWidth).to.equal(320);
    // The messages are in the page (not hidden), and the frame is axe-clean light and dark.
    await expectNoAxeViolations(doc.documentElement);
    doc.documentElement.setAttribute('data-uva-color-scheme', 'dark');
    await new Promise((r) => setTimeout(r, 50));
    await expectNoAxeViolations(doc.documentElement);
  });
});
