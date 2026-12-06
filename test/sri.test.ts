import { expect } from '@open-wc/testing';

// Subresource Integrity (issue #51): the hashes in dist-cdn/manifest.json are the ones a browser
// checks. Each case runs in its own srcdoc frame (same origin, a fresh module map and no import
// map yet), loading the local dist-cdn that wtr serves.
interface Manifest {
  integrity: Record<string, string>;
  dependencies: Record<string, string[]>;
}
const manifest: Manifest = await (await fetch('/dist-cdn/manifest.json')).json();
const url = (file: string) => new URL(`/dist-cdn/${file}`, location.href).href;
/** A valid sha384 integrity that matches no file. */
const WRONG = `sha384-${btoa(String.fromCharCode(...new Uint8Array(48)))}`;

let frames = 0;
/**
 * Loads `body` (after an optional import map) in a srcdoc frame and resolves with what the
 * frame reports: the tag's load or error event, and whether `element` got defined.
 */
function load(
  body: (id: number) => string,
  importMap?: object,
): Promise<{ event: string; defined?: boolean; sheet?: boolean }> {
  const id = ++frames;
  const frame = document.createElement('iframe');
  const map = importMap ? `<script type="importmap">${JSON.stringify(importMap)}</script>` : '';
  frame.srcdoc = `<!doctype html><html><head>${map}</head><body>${body(id)}</body></html>`;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`frame ${id} reported nothing`)), 4000);
    addEventListener('message', function on(e: MessageEvent) {
      if (e.data?.id !== id) return;
      removeEventListener('message', on);
      clearTimeout(timer);
      frame.remove();
      const result = { ...e.data };
      delete result.id;
      resolve(result);
    });
    document.body.append(frame);
  });
}
const report = (id: number, extra: string) =>
  `parent.postMessage({ id: ${id}, event: event.type, ${extra} }, '*')`;
const script = (file: string, integrity: string, tag: string) => (id: number) =>
  `<script type="module" src="${url(file)}" integrity="${integrity}" crossorigin="anonymous"
    onload="${report(id, `defined: !!customElements.get('${tag}')`)}"
    onerror="${report(id, `defined: !!customElements.get('${tag}')`)}"></script>`;
// Whether the link's sheet has rules: Firefox gives a blocked stylesheet an empty sheet object.
const SHEET =
  'sheet: (function (s) { try { return !!s && s.cssRules.length > 0; } catch (x) { return false; } })(this.sheet)';
const stylesheet = (file: string, integrity: string) => (id: number) =>
  `<link rel="stylesheet" href="${url(file)}" integrity="${integrity}" crossorigin="anonymous"
    onload="${report(id, SHEET)}" onerror="${report(id, SHEET)}">`;

describe('Subresource Integrity from the manifest', () => {
  it('a module entry with its manifest hash loads and defines its element', async () => {
    const r = await load(
      script(
        'uvalib-back-to-top.js',
        manifest.integrity['uvalib-back-to-top.js'],
        'uvalib-back-to-top',
      ),
    );
    expect(r).to.deep.equal({ event: 'load', defined: true });
  });

  it('a module entry with a wrong hash is blocked', async () => {
    const r = await load(script('uvalib-qr.js', WRONG, 'uvalib-qr'));
    expect(r).to.deep.equal({ event: 'error', defined: false });
  });

  it('a stylesheet with its manifest hash applies; a wrong hash is blocked', async () => {
    expect(await load(stylesheet('slides.css', manifest.integrity['slides.css']))).to.deep.equal({
      event: 'load',
      sheet: true,
    });
    expect(await load(stylesheet('slides.css', WRONG))).to.deep.equal({
      event: 'error',
      sheet: false,
    });
  });

  // Chromium supports an import map's "integrity" section; it is what covers the chunks.
  it("an import map's integrity covers an entry's chunks (right hashes load, a wrong one blocks)", async () => {
    const file = 'uvalib-dialog.js';
    const deps = manifest.dependencies[file];
    expect(deps.length).to.be.greaterThan(0);
    const map = (wrong?: string) => ({
      integrity: Object.fromEntries(
        deps.map((d) => [url(d), d === wrong ? WRONG : manifest.integrity[d]]),
      ),
    });
    const entry = script(file, manifest.integrity[file], 'uvalib-dialog');
    expect(await load(entry, map())).to.deep.equal({ event: 'load', defined: true });
    expect(await load(entry, map(deps[0]))).to.deep.equal({ event: 'error', defined: false });
  });
});
