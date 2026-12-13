// Issue #66: the components an MCP App uses, in a frame 320px wide whose height follows its
// content (the host sizes the frame to the document), with base.css and tokens.css, the
// body edge to edge (no gutters) and `data-uva-embedded` on the root. Nothing may scroll
// sideways, and the content's height must not depend on the frame's height (no 100vh, no
// position: fixed or page scroll that the frame would grow into).
import { expect } from '@open-wc/testing';

const MODULES = [
  'uvalib-card',
  'uvalib-card-grid',
  'uvalib-pager',
  'uvalib-filter',
  'uvalib-chip-group',
  'uvalib-metadata',
  'uvalib-citation',
  'uvalib-dialog',
  'uvalib-results-count',
  'uvalib-tag-list',
  'uvalib-copy',
];

const LONG = 'Proceedings of the Board of Visitors of the University of Virginia, 1817–1828';

/** Each case: the markup, and a script run once the elements are defined (in the frame). */
const CASES: Record<string, string> = {
  cards: `<uvalib-card-grid>
      <uvalib-card href="https://example.edu/a"><span slot="heading">${LONG}</span>128 texts</uvalib-card>
      <uvalib-card href="https://example.edu/b"><span slot="heading">Early American Fiction</span>12 texts</uvalib-card>
    </uvalib-card-grid>`,
  pager: `<uvalib-pager prev-href="/a" prev-label="${LONG}" next-href="/b" next-label="${LONG}"></uvalib-pager>
    <uvalib-pager label="Result pages" pages="40" page="20"></uvalib-pager>
    <uvalib-pager mode="load-more" shown="20" total="3694"></uvalib-pager>`,
  filter: `<uvalib-filter id="f" limit="5"></uvalib-filter>
    <script type="module">
      document.querySelector('#f').filter = { name: 'people', title: 'People', position: 0,
        buckets: Array.from({ length: 8 }, (_, i) => ({ key: 'Person with a long name ' + i, doc_count: 1200 + i, selected: i === 1 })) };
    </script>`,
  chips: `<uvalib-chip-group label="Year" scroll value="">
      ${Array.from({ length: 12 }, (_, i) => `<button value="${2000 + i}" data-count="${100 + i}">${2000 + i}</button>`).join('')}
    </uvalib-chip-group>
    <uvalib-chip-group label="Sort by" segmented value="a">
      <button value="a">Relevance</button><button value="b">Date</button><button value="c">Title A–Z</button>
    </uvalib-chip-group>`,
  metadata: `<uvalib-metadata creator="${LONG}" rights="http://rightsstatements.org/vocab/NoC-US/1.0/" citation-title="${LONG}">
      <dl><dt>Identifier</dt><dd>https://search.lib.virginia.edu/sources/uva_library/items/u0000000000000000000000000001</dd>
      <dt>Subjects</dt><dd><ul><li>Universities and colleges -- Virginia -- Charlottesville -- History</li></ul></dd></dl>
    </uvalib-metadata>`,
  copy: `<uvalib-copy label="Copy link to this record">https://search.lib.virginia.edu/sources/uva_library/items/u0000000000000000000000000001</uvalib-copy>
    <uvalib-copy label="Copy call number">PR6029.R8 N63 1982</uvalib-copy>
    <uvalib-metadata><dl><dt>Call number</dt><dd data-copy>PR6029.R8 N63 1982</dd>
      <dt>Permalink</dt><dd data-copy="Copy link"><a href="https://search.lib.virginia.edu/sources/uva_library/items/u0000000000000000000000000001">https://search.lib.virginia.edu/sources/uva_library/items/u0000000000000000000000000001</a></dd></dl>
    </uvalib-metadata>`,
  citation: `<uvalib-citation>
      <p data-format="MLA">${LONG}. https://search.lib.virginia.edu/sources/uva_library/items/u0000000000000000000000000001</p>
      <p data-format="APA">${LONG}.</p><p data-format="Chicago">${LONG}.</p><p data-format="RIS">TY - BOOK</p>
    </uvalib-citation>`,
  dialog: `<button type="button" class="uvalib-button" data-uvalib-dialog="d">Open</button>
    <uvalib-dialog id="d" label="${LONG}"><p>${LONG}</p></uvalib-dialog>`,
  badges: `<p><span class="uvalib-badge uvalib-badge--category">${LONG}</span>
      <span class="uvalib-badge uvalib-badge--status uvalib-badge--success">Done</span></p>
    <uvalib-tag-list label="Subjects"><a href="/s/1">${LONG}</a><a href="/s/2">Charlottesville</a></uvalib-tag-list>`,
  toolbar: `<div class="uvalib-toolbar">
      <div class="uvalib-toolbar__field uvalib-toolbar__field--grow"><label for="q">Filter shoots</label><input class="uvalib-input" id="q" type="search" /></div>
      <div class="uvalib-toolbar__field"><label for="c">Category</label><select class="uvalib-input" id="c"><option>All categories</option><option>${LONG}</option></select></div>
      <uvalib-results-count class="uvalib-toolbar__summary" shown="48" total="3694" noun="shoots"></uvalib-results-count>
    </div>`,
  tables: `<div class="uvalib-table-scroll" role="region" tabindex="0" aria-labelledby="cap">
      <table class="uvalib-table uvalib-table--striped"><caption id="cap">Holdings</caption>
        <thead><tr><th scope="col">Location</th><th scope="col">Call number</th><th scope="col">Barcode</th><th scope="col">Status</th></tr></thead>
        <tbody><tr><td>Special Collections</td><td>A 1836 .S65 copy 2</td><td>X000123456789</td><td>In library use</td></tr></tbody>
      </table></div>
    <table class="uvalib-table"><caption>Narrow</caption>
      <tbody><tr><th scope="row">URL</th><td>https://search.lib.virginia.edu/sources/uva_library/items/u0000000000000000000000000001</td></tr></tbody>
    </table>`,
};

/** A same-origin frame, `width` wide and `height` tall, with the case's markup loaded. */
async function frame(body: string, height: number): Promise<HTMLIFrameElement> {
  const iframe = document.createElement('iframe');
  iframe.style.cssText = `width: 320px; height: ${height}px; border: 0; display: block`;
  const o = location.origin;
  iframe.srcdoc = `<!doctype html><html lang="en" data-uva-embedded><head>
    <link rel="stylesheet" href="${o}/dist-cdn/tokens.css" />
    <link rel="stylesheet" href="${o}/dist-cdn/base.css" />
    ${MODULES.map((m) => `<script type="module" src="${o}/src/components/${m}/${m}.ts"></script>`).join('')}
    </head><body><main>${body}</main></body></html>`;
  const loaded = new Promise((r) => iframe.addEventListener('load', r, { once: true }));
  document.body.append(iframe);
  await loaded;
  const win = iframe.contentWindow as Window & typeof globalThis;
  await Promise.all(MODULES.map((m) => win.customElements.whenDefined(m)));
  // Let every element render and the fonts settle.
  await new Promise((r) => setTimeout(r, 100));
  await win.document.fonts.ready;
  return iframe;
}

const docOf = (f: HTMLIFrameElement) => f.contentDocument!.documentElement;

/** How far anything reaches past the frame's right edge (into shadow roots too). */
function overflowers(f: HTMLIFrameElement): string[] {
  const out: string[] = [];
  const width = docOf(f).clientWidth;
  const walk = (root: ParentNode) => {
    for (const el of root.querySelectorAll('*')) {
      // Inside a scrolling region, overflow is the region's own (it scrolls sideways).
      const scroller = el.closest('.uvalib-table-scroll, .formats, .chips, [data-scroll]');
      const r = el.getBoundingClientRect();
      if (!scroller && r.width && r.right > width + 0.5)
        out.push(`${el.localName}.${el.className} ${Math.round(r.right)}`);
      if (el.shadowRoot) walk(el.shadowRoot);
    }
  };
  walk(f.contentDocument!);
  return out;
}

describe('narrow, auto-height frames (issue #66)', function () {
  this.timeout(20_000);
  let frames: HTMLIFrameElement[] = [];
  afterEach(() => {
    frames.forEach((f) => f.remove());
    frames = [];
  });

  for (const [name, body] of Object.entries(CASES)) {
    it(`${name}: no sideways scroll at 320px; height follows the content, not the frame`, async () => {
      const short = await frame(body, 150);
      const tall = await frame(body, 1500);
      frames.push(short, tall);
      expect(docOf(short).scrollWidth, overflowers(short).join(', ')).to.equal(320);
      const contentHeight = (f: HTMLIFrameElement) => f.contentDocument!.body.scrollHeight;
      // The body is as tall as its content in both frames: nothing sized from the viewport.
      expect(contentHeight(tall)).to.equal(contentHeight(short));
      if (contentHeight(short) < 1500)
        expect(contentHeight(tall)).to.be.below(1500, 'the body did not stretch to the frame');
    });
  }

  it('dialog: an open dialog holds room in the body, so the host grows the frame', async () => {
    const f = await frame(CASES.dialog!, 150);
    frames.push(f);
    const doc = f.contentDocument!;
    const before = doc.body.scrollHeight;
    doc.querySelector<HTMLButtonElement>('[data-uvalib-dialog]')!.click();
    const dialog = doc.querySelector('uvalib-dialog') as HTMLElement & { open: boolean };
    await new Promise((r) => setTimeout(r, 50));
    expect(dialog.open).to.equal(true);
    const rem = parseFloat(getComputedStyle(doc.documentElement).fontSize);
    expect(doc.body.scrollHeight).to.be.at.least(Math.min(32 * rem, 32 * 17));
    expect(doc.body.scrollHeight).to.be.above(before);
    // Resized to that height, the whole dialog is inside the frame.
    f.style.height = `${doc.body.scrollHeight}px`;
    await new Promise((r) => setTimeout(r, 50));
    const box = dialog.shadowRoot!.querySelector('dialog')!.getBoundingClientRect();
    expect(box.top).to.be.at.least(0);
    expect(box.bottom).to.be.at.most(doc.body.scrollHeight);
  });
});
