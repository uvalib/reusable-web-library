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
  'uvalib-combobox',
  'uvalib-filter-drawer',
  'uvalib-lightbox',
  'uvalib-confirm',
  'uvalib-tree',
  'uvalib-time-slots',
  'uvalib-show-more',
  'uvalib-popular-times',
  'uvalib-loan-status',
  'uvalib-floorplan',
];

/** A 2×1 PNG, as an App would pass an image (the CSP allows only data: URLs). */
const PIXEL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAEUlEQVR4AWP4z8Dwn4Hh/38AD/kD/dtv74kAAAAASUVORK5CYII=';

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
  combobox: `<p>Choose a library.</p><uvalib-combobox id="cb" label="Library"></uvalib-combobox>`,
  drawer: `<uvalib-filter-drawer id="fd" label="Search and filters">
      <label for="q">Search</label><input id="q" type="search" />
      <fieldset><legend>Format</legend>${Array.from({ length: 12 }, (_, i) => `<label><input type="checkbox" /> Format ${i}</label>`).join('')}</fieldset>
    </uvalib-filter-drawer>`,
  lightbox: `<uvalib-lightbox id="lb"><a href="${PIXEL}" data-caption="${LONG}"><img alt="${LONG}" src="${PIXEL}" width="80" height="48" /></a></uvalib-lightbox>`,
  results: `<ul class="uvalib-result-list" role="list">${Array.from(
    { length: 12 },
    (_, i) => `<li class="uvalib-result">
        <label class="uvalib-result__select"><input type="checkbox" aria-label="Select record ${i}" ${i === 1 ? 'checked' : ''} /></label>
        <p class="uvalib-result__meta"><span class="uvalib-badge uvalib-badge--category">Book</span><span>1785</span></p>
        <h2 class="uvalib-result__title"><a href="https://example.edu/${i}">${LONG}</a></h2>
        <p class="uvalib-result__snippet">A snippet that runs on for a while so that it wraps at a narrow width.</p>
        <div class="uvalib-result__actions"><a class="uvalib-button uvalib-button--secondary uvalib-button--small" href="https://example.edu/${i}.pdf">PDF</a></div>
      </li>`,
  ).join('')}</ul>`,
  selectable: `<uvalib-card-grid selectable>
      <uvalib-card item-id="a" href="https://example.edu/a"><span slot="heading">${LONG}</span>128 texts</uvalib-card>
      <uvalib-card item-id="b" href="https://example.edu/b" selected><span slot="heading">Early American Fiction</span>12 texts</uvalib-card>
    </uvalib-card-grid>`,
  confirm: `<uvalib-confirm heading="${LONG}">
      <span slot="item">Group study room 301, with a screen and seats for six</span>
      <span slot="place">Clemons Library, third floor</span>
      <time slot="time" datetime="2026-12-14T14:00">Monday 14 December, 2–3 pm</time>
      <ul slot="rules"><li>Cancel by noon if you cannot come.</li></ul>
    </uvalib-confirm>`,
  // List mode (#114): three loans with their results, as after a renewal with mixed outcomes;
  // retry="failed" (#116) adds the unknown item's "Check before trying again." line.
  'confirm-list': `<uvalib-confirm id="cl" heading="Renew {count}" noun="book" confirm-label="Renew" retry="failed"
      result-done-label="Renewed." result-failed-label="Not renewed." done-count-label="{count} renewed"
      failed-count-label="{count} could not be renewed" unknown-count-label="{count} not known">
      <span slot="loan-3">Overdue since 1 December</span>
    </uvalib-confirm>
    <script type="module">
      const cl = document.querySelector('#cl');
      cl.items = [
        { id: '1', title: '${LONG}', detail: 'Board of Visitors', status: 'Due 2 January' },
        { id: '2', title: 'Middlemarch', detail: 'George Eliot', status: 'Due 4 January' },
        { id: '3', title: 'Beloved', detail: 'Toni Morrison', statusSlot: 'loan-3' },
      ];
      cl.results = {
        1: { status: 'done', message: 'Now due 15 January.' },
        2: { status: 'failed', message: 'Recalled by another reader.' },
        3: { status: 'unknown' },
      };
      cl.state = 'failed';
    </script>`,
  tree: `<uvalib-tree checkboxes label="Finding aid"><ul>
      <li data-id="s1" data-expanded data-dates="1780–1860" data-detail="3 boxes">${LONG}
        <ul><li data-id="b1" data-expanded data-badges="Digitized; Restricted">Box 1<ul>
          <li data-id="f1" data-detail="Folders 1–4">${LONG}</li></ul></li></ul>
      </li></ul></uvalib-tree>`,
  slots: `<uvalib-time-slots id="ts" label="Study rooms" item-label="Room"></uvalib-time-slots>
    <script type="module">
      const ts = document.querySelector('#ts');
      ts.rules = { slotMinutes: 30, minMinutes: 60, maxMinutes: 120 };
      const slots = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30'].map((t, i) => ({
        start: '2026-12-14T' + t, status: i === 2 ? 'taken' : 'free' }));
      ts.items = [{ id: 'r1', name: 'Room 314, seats six', slots }, { id: 'r2', name: 'Room 316', slots }];
    </script>`,
  'show-more': `<uvalib-show-more limit="2" noun="sign-ins to the Library connector">
      <ul>${Array.from({ length: 6 }, (_, i) => `<li>${LONG} ${i}</li>`).join('')}</ul>
    </uvalib-show-more>
    <uvalib-show-more href="?activity=all" total="1200" noun="sign-ins to the Library connector">
      <ul><li>${LONG}</li></ul>
    </uvalib-show-more>`,
  'popular-times': `<uvalib-popular-times id="pt" day="mon" label="Popular times at ${LONG}"></uvalib-popular-times>
    <script type="module">
      const pt = document.querySelector('#pt');
      const hours = Array.from({ length: 19 }, (_, i) => ({ hour: 7 + i, value: (i * 37) % 101 }));
      pt.days = { mon: { hours }, tue: { hours }, wed: { hours }, thu: { hours }, fri: { hours }, sat: { closed: true }, sun: { hours } };
      pt.now = { comparison: 'busier', value: 90, updated: new Date(Date.now() - 300000).toISOString() };
      // Today so far (#112): drawn, in the key and in a Today column when the day is today.
      pt.today = { hours: hours.map((h) => ({ hour: h.hour, value: 100 - h.value })) };
    </script>
    <uvalib-popular-times id="pt2" day="mon" view="table"></uvalib-popular-times>
    <script type="module">
      document.querySelector('#pt2').days = { mon: { hours: [{ hour: 9, level: 'busy' }, { hour: 10, level: 'very-busy' }] } };
    </script>
    <uvalib-popular-times id="pt3" view="table" label="${LONG}"></uvalib-popular-times>
    <script type="module">
      // Open every hour of every day, so today's Today column is there at any time of day.
      const pt3 = document.querySelector('#pt3');
      const all = Array.from({ length: 24 }, (_, hour) => ({ hour, level: 'a-little-busy' }));
      pt3.days = Object.fromEntries(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map((d) => [d, { hours: all }]));
      pt3.today = { hours: all.map((h) => ({ hour: h.hour, level: 'very-busy' })) };
      pt3.now = { comparison: 'busier', level: 'very-busy', updated: new Date().toISOString() };
    </script>`,
  'loan-status': `<ul class="loans">
      <li>${LONG} <uvalib-loan-status badge now="2026-12-18T10:00" due="2026-12-01"></uvalib-loan-status></li>
      <li>${LONG} <uvalib-loan-status badge now="2026-12-18T10:00" state="recalled" recall-due="2026-12-19T15:30"></uvalib-loan-status></li>
      <li>${LONG} <uvalib-loan-status now="2026-12-18T10:00" state="ready" pickup-by="2026-12-19"></uvalib-loan-status></li>
      <li>${LONG} <uvalib-loan-status badge now="2026-12-18T10:00" state="waiting" queue-position="12"></uvalib-loan-status></li>
    </ul>`,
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
  floorplan: `<uvalib-floorplan id="fp" label="${LONG}"></uvalib-floorplan>
    <script type="module">
      const fp = document.querySelector('#fp');
      fp.data = {
        building: 'Shannon Library',
        floors: [
          {
            id: 'first',
            label: 'First Floor',
            shortLabel: '1st',
            locations: [
              { id: 'entry', name: 'South Entrance', kind: 'entrance', x: 500, y: 520, isEntrance: true },
              { id: 'stacks', name: '${LONG}', kind: 'stacks', x: 250, y: 220, callNumbers: [{ from: 'H', to: 'J' }] }
            ]
          },
          {
            id: 'second',
            label: 'Second Floor',
            shortLabel: '2nd',
            locations: [{ id: 'r214', name: 'Room 214', kind: 'room', roomNumber: '214', x: 600, y: 200 }]
          }
        ]
      };
    </script>`,
  'floorplan-overview': `<uvalib-floorplan id="fp3d" label="${LONG}" view="overview"></uvalib-floorplan>
    <script type="module">
      const fp = document.querySelector('#fp3d');
      fp.data = {
        building: 'Shannon Library',
        floors: [
          {
            id: 'first',
            label: 'First Floor',
            shortLabel: '1st',
            level: 1,
            summary: ['Stacks H–J', '${LONG}'],
            locations: [{ id: 'entry', name: 'South Entrance', kind: 'entrance', x: 500, y: 520, isEntrance: true }]
          },
          {
            id: 'second',
            label: 'Second Floor',
            shortLabel: '2nd',
            level: 2,
            summary: ['Service Desk', 'Room 214'],
            locations: [{ id: 'r214', name: 'Room 214', kind: 'room', roomNumber: '214', x: 600, y: 200 }]
          }
        ]
      };
    </script>`,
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

  it('confirm-list: three items with results stay short enough for an inline App view', async () => {
    const f = await frame(CASES['confirm-list']!, 150);
    frames.push(f);
    const el = f.contentDocument!.querySelector('#cl')!;
    const panel = el.shadowRoot!.querySelector('.panel')!;
    expect(el.shadowRoot!.querySelectorAll('.result').length).to.equal(3);
    expect(el.shadowRoot!.querySelectorAll('.result')[2]!.textContent).to.include('Check before');
    const rem = remOf(f);
    // The heading, three items (one with a two-line title) and their results, the summary
    // and the buttons: under 40rem (640px), whatever the fonts.
    expect(panel.getBoundingClientRect().height).to.be.below(40 * rem);
  });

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

  /**
   * Grow the frame to its content as a host with auto-height does, and let it lay out. The
   * height is measured as the MCP Apps SDK's `autoResize` measures it: the root at
   * `height: max-content`, rounded up. `body.scrollHeight` would leave out a first child's top
   * margin that collapses through the body (the case's `<p>`, 1rem) and drop fractions, so the
   * frame came out about 17px short of the document; the page then scrolled by an amount that
   * differs by engine and fonts, and an open list could end past the frame's edge (WebKit with
   * Linux fonts, 1.25px) though a real host would have shown all of it.
   */
  async function hostResize(f: HTMLIFrameElement) {
    const root = f.contentDocument!.documentElement;
    const measure = () => {
      const before = root.style.height;
      root.style.height = 'max-content';
      const h = Math.ceil(root.getBoundingClientRect().height);
      root.style.height = before;
      return h;
    };
    f.style.height = `${measure()}px`;
    await new Promise((r) => setTimeout(r, 100));
    const height = measure();
    // The whole document is in the frame: nothing to scroll.
    expect(f.contentWindow!.scrollY, 'the frame scrolled').to.equal(0);
    return height;
  }
  const remOf = (f: HTMLIFrameElement) =>
    parseFloat(getComputedStyle(f.contentDocument!.documentElement).fontSize);

  it('combobox: open suggestions add their height below the content, and fit under the field', async () => {
    const f = await frame(CASES.combobox!, 120);
    frames.push(f);
    const doc = f.contentDocument!;
    const cb = doc.querySelector('#cb') as HTMLElement & { items: string[] };
    cb.items = Array.from({ length: 30 }, (_, i) => `Library number ${i + 1}`);
    await new Promise((r) => setTimeout(r, 50));
    const before = doc.body.scrollHeight;
    const field = cb.shadowRoot!.querySelector('input')!;
    field.focus();
    field.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, composed: true }),
    );
    await new Promise((r) => setTimeout(r, 100));
    const popup = cb.shadowRoot!.querySelector<HTMLElement>('.popup')!;
    expect(popup.hidden).to.equal(false);
    const rem = remOf(f);
    expect(doc.body.scrollHeight).to.be.at.least(before + 19 * rem - 1);
    const height = await hostResize(f);
    const box = popup.getBoundingClientRect();
    const fieldBox = field.getBoundingClientRect();
    // Under the field, inside the frame, and not cut down to a sliver by the short frame.
    expect(box.top).to.be.at.least(fieldBox.bottom - 1);
    expect(box.bottom).to.be.at.most(height + 1);
    expect(box.height).to.be.at.least(Math.min(17 * rem, popup.scrollHeight));
    // Closed: the room goes again, so the frame can shrink back.
    field.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true }),
    );
    await new Promise((r) => setTimeout(r, 50));
    expect(doc.body.scrollHeight).to.equal(before);
  });

  it('filter drawer: the open panel holds room in the body; the whole panel is in the frame', async () => {
    const f = await frame(CASES.drawer!, 120);
    frames.push(f);
    const doc = f.contentDocument!;
    const drawer = doc.querySelector('#fd') as HTMLElement & { show(): void; open: boolean };
    const before = doc.body.scrollHeight;
    drawer.show();
    await new Promise((r) => setTimeout(r, 50));
    expect(drawer.open).to.equal(true);
    const rem = remOf(f);
    expect(doc.body.scrollHeight).to.be.at.least(32 * rem - 1);
    expect(doc.body.scrollHeight).to.be.above(before);
    const height = await hostResize(f);
    const panel = drawer.shadowRoot!.querySelector('dialog')!.getBoundingClientRect();
    expect(panel.top).to.be.at.least(0);
    expect(panel.bottom).to.be.at.most(height + 1);
    expect(panel.height).to.be.at.least(32 * rem - 1);
  });

  it('lightbox: the open viewer holds room in the body; the image is in the frame', async () => {
    const f = await frame(CASES.lightbox!, 120);
    frames.push(f);
    const doc = f.contentDocument!;
    const lb = doc.querySelector('#lb') as HTMLElement & { open(i: number): boolean };
    expect(lb.open(0)).to.equal(true);
    await new Promise((r) => setTimeout(r, 100));
    const rem = remOf(f);
    expect(doc.body.scrollHeight).to.be.at.least(32 * rem - 1);
    const height = await hostResize(f);
    const dialog = lb.shadowRoot!.querySelector('dialog')!;
    expect(dialog.open).to.equal(true);
    const box = dialog.getBoundingClientRect();
    expect(box.top).to.be.at.least(0);
    expect(box.bottom).to.be.at.most(height + 1);
    const img = dialog.querySelector('img')!.getBoundingClientRect();
    expect(img.height).to.be.above(0);
    expect(img.bottom).to.be.at.most(height);
  });
});
