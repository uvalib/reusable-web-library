import { expect } from '@open-wc/testing';

/**
 * base.css linked in <head>, before <site-page> is defined: the element is its own formatting
 * context (a heading's top margin cannot collapse through to <body> and move it when the
 * element upgrades), it stays invisible, and it shows after two seconds if the script never
 * loads. Checked in an iframe that links only the built stylesheet, so <site-page> stays
 * undefined until the test defines it.
 */
async function frame(): Promise<HTMLIFrameElement> {
  const iframe = document.createElement('iframe');
  iframe.style.cssText = 'width: 400px; height: 400px';
  iframe.srcdoc = `<!doctype html><html><head>
    <link rel="stylesheet" href="${location.origin}/dist-cdn/base.css" />
    </head><body><site-page><h1 id="h">Content</h1></site-page></body></html>`;
  document.body.append(iframe);
  await new Promise((r) => iframe.addEventListener('load', r, { once: true }));
  return iframe;
}

/**
 * Resolves with the element's visibility once it is 'visible', or after `ms` with what it is
 * then. base.css reveals the content with a 2s CSS animation, which lands late when the whole
 * suite runs in parallel, so the tests poll for it rather than sleep a fixed time.
 */
async function visibilityAfter(win: Window, el: Element, ms = 5000): Promise<string> {
  const end = performance.now() + ms;
  let v = win.getComputedStyle(el).visibility;
  while (v !== 'visible' && performance.now() < end) {
    await new Promise((r) => setTimeout(r, 100));
    v = win.getComputedStyle(el).visibility;
  }
  return v;
}

describe('base.css before <site-page> is defined', function () {
  this.timeout(10000);

  it('keeps the heading margin inside, stays invisible, and shows after two seconds', async () => {
    const iframe = await frame();
    try {
      const doc = iframe.contentDocument!;
      const win = iframe.contentWindow!;
      expect(win.customElements.get('site-page')).to.equal(undefined);
      const el = doc.querySelector('site-page')!;
      expect(win.getComputedStyle(el).display).to.equal('flow-root');
      // The heading's margin stays inside <site-page>: <body> starts at the very top.
      expect(doc.body.getBoundingClientRect().top).to.equal(0);
      expect(win.getComputedStyle(doc.getElementById('h')!).visibility).to.equal('hidden');
      // Still hidden well before the two seconds are up, then shown.
      await new Promise((r) => setTimeout(r, 1000));
      expect(win.getComputedStyle(doc.getElementById('h')!).visibility).to.equal('hidden');
      expect(await visibilityAfter(win, doc.getElementById('h')!)).to.equal('visible');
    } finally {
      iframe.remove();
    }
  });

  it('shows the element as soon as it is defined', async () => {
    const iframe = await frame();
    try {
      const w = iframe.contentWindow as unknown as typeof window;
      w.customElements.define('site-page', class extends w.HTMLElement {});
      const h = iframe.contentDocument!.getElementById('h')!;
      expect(w.getComputedStyle(h).visibility).to.equal('visible');
    } finally {
      iframe.remove();
    }
  });
});

/**
 * base.css before <uvalib-chip-group> is defined: invisible, as tall as the upgraded row (so
 * nothing below it moves), and shown after two seconds if the script never loads.
 */
describe('base.css before <uvalib-chip-group> is defined', function () {
  this.timeout(12000);
  const chips =
    '<button value="">All Years</button><button value="2004">2004</button><button value="2005">2005</button>';
  const rows = [
    `<uvalib-chip-group id="wrap" label="Year">${chips}</uvalib-chip-group>`,
    `<uvalib-chip-group id="seg" label="Sort" segmented>${chips}</uvalib-chip-group>`,
    `<uvalib-chip-group id="multi" label="Category" mode="multi">${chips}</uvalib-chip-group>`,
    `<uvalib-chip-group id="links" label="Try" mode="links"><a href="#a">snow</a><a href="#b">Lawn</a></uvalib-chip-group>`,
    `<uvalib-chip-group id="scroll" label="Year" scroll>${chips.repeat(6)}</uvalib-chip-group>`,
  ];

  async function chipFrame(): Promise<HTMLIFrameElement> {
    const iframe = document.createElement('iframe');
    iframe.style.cssText = 'width: 400px; height: 600px';
    iframe.srcdoc = `<!doctype html><html lang="en"><head>
      <link rel="stylesheet" href="${location.origin}/dist-cdn/base.css" />
      </head><body>${rows.join('')}<p id="after">After</p></body></html>`;
    document.body.append(iframe);
    await new Promise((r) => iframe.addEventListener('load', r, { once: true }));
    return iframe;
  }

  it('is hidden, keeps each row its upgraded height, and shows after two seconds', async () => {
    const iframe = await chipFrame();
    try {
      const doc = iframe.contentDocument!;
      const win = iframe.contentWindow!;
      const ids = ['wrap', 'seg', 'multi', 'links', 'scroll'];
      const heights = () => ids.map((id) => doc.getElementById(id)!.getBoundingClientRect().height);
      const after = () => doc.getElementById('after')!.getBoundingClientRect().top;
      expect(win.getComputedStyle(doc.getElementById('wrap')!).visibility).to.equal('hidden');
      const before = heights();
      const top = after();
      const script = doc.createElement('script');
      script.type = 'module';
      script.src = `${location.origin}/dist-cdn/uvalib-chip-group.js`;
      doc.head.append(script);
      await new Promise((r) => script.addEventListener('load', r, { once: true }));
      await Promise.all(
        ids.map(
          (id) =>
            (doc.getElementById(id) as unknown as { updateComplete: Promise<unknown> })
              .updateComplete,
        ),
      );
      await new Promise((r) => setTimeout(r, 50));
      expect(heights().map(Math.round)).to.deep.equal(before.map(Math.round));
      expect(Math.round(after())).to.equal(Math.round(top));
      expect(win.getComputedStyle(doc.getElementById('wrap')!).visibility).to.equal('visible');
    } finally {
      iframe.remove();
    }
  });

  it('shows the raw children after two seconds when the script never loads', async () => {
    const iframe = await chipFrame();
    try {
      const doc = iframe.contentDocument!;
      const win = iframe.contentWindow!;
      await new Promise((r) => setTimeout(r, 1000));
      expect(win.getComputedStyle(doc.querySelector('#links a')!).visibility).to.equal('hidden');
      expect(await visibilityAfter(win, doc.querySelector('#links a')!)).to.equal('visible');
    } finally {
      iframe.remove();
    }
  });
});

/**
 * base.css before <uvalib-combobox> is defined: the label (from the attribute) and the field's
 * height are held, so nothing below moves when it upgrades; a fallback <input list> child is a
 * working field meanwhile, and the options are out of sight.
 */
describe('base.css before <uvalib-combobox> is defined', function () {
  this.timeout(12000);
  const rows = [
    `<uvalib-combobox id="plain" label="Person"><option>Ada</option><option>Bruno</option></uvalib-combobox>`,
    `<uvalib-combobox id="hint" label="Person" description="Type a name."></uvalib-combobox>`,
    `<uvalib-combobox id="fallback" label="Place"><input name="place" list="pl" aria-label="Place"><datalist id="pl"><option>Rotunda</option></datalist></uvalib-combobox>`,
  ];

  it('holds the label and field, keeps a fallback input usable, and nothing moves on upgrade', async () => {
    const iframe = document.createElement('iframe');
    iframe.style.cssText = 'width: 400px; height: 600px';
    iframe.srcdoc = `<!doctype html><html lang="en"><head>
      <link rel="stylesheet" href="${location.origin}/dist-cdn/base.css" />
      </head><body>${rows.join('')}<p id="after">After</p></body></html>`;
    document.body.append(iframe);
    await new Promise((r) => iframe.addEventListener('load', r, { once: true }));
    try {
      const doc = iframe.contentDocument!;
      const win = iframe.contentWindow!;
      const ids = ['plain', 'hint', 'fallback'];
      const heights = () => ids.map((id) => doc.getElementById(id)!.getBoundingClientRect().height);
      const after = () => doc.getElementById('after')!.getBoundingClientRect().top;
      expect(win.getComputedStyle(doc.getElementById('plain')!, '::before').content).to.equal(
        '"Person"',
      );
      expect(doc.querySelector('#plain option')!.getClientRects().length).to.equal(0);
      const fallback = doc.querySelector<HTMLInputElement>('#fallback input')!;
      expect(fallback.getBoundingClientRect().height).to.be.at.least(44);
      expect(win.getComputedStyle(fallback).visibility).to.equal('visible');
      const before = heights();
      const top = after();
      const script = doc.createElement('script');
      script.type = 'module';
      script.src = `${location.origin}/dist-cdn/uvalib-combobox.js`;
      doc.head.append(script);
      await new Promise((r) => script.addEventListener('load', r, { once: true }));
      await Promise.all(
        ids.map(
          (id) =>
            (doc.getElementById(id) as unknown as { updateComplete: Promise<unknown> })
              .updateComplete,
        ),
      );
      await new Promise((r) => setTimeout(r, 50));
      expect(heights().map(Math.round)).to.deep.equal(before.map(Math.round));
      expect(Math.round(after())).to.equal(Math.round(top));
      expect(fallback.disabled).to.equal(true);
    } finally {
      iframe.remove();
    }
  });
});

/**
 * base.css before <uvalib-image-regions> is defined: the image at its own width and the list
 * beside it, the layout the element keeps, so the image does not move when it upgrades.
 */
describe('base.css before <uvalib-image-regions> is defined', function () {
  this.timeout(12000);

  it('lays the image and list out as the upgraded element does', async () => {
    const c = document.createElement('canvas');
    c.width = 400;
    c.height = 300;
    const src = c.toDataURL('image/png');
    const iframe = document.createElement('iframe');
    iframe.style.cssText = 'width: 800px; height: 600px';
    iframe.srcdoc = `<!doctype html><html lang="en"><head>
      <link rel="stylesheet" href="${location.origin}/dist-cdn/base.css" />
      </head><body><uvalib-image-regions id="r" label="People">
        <img src="${src}" alt="A group" width="400" height="300">
        <ol><li data-xywh="percent:10,10,20,20"><a href="#a">Person 1</a></li></ol>
      </uvalib-image-regions></body></html>`;
    document.body.append(iframe);
    await new Promise((r) => iframe.addEventListener('load', r, { once: true }));
    try {
      const doc = iframe.contentDocument!;
      const box = (sel: string) => {
        const b = doc.querySelector(sel)!.getBoundingClientRect();
        return [b.left, b.top, b.width, b.height].map(Math.round);
      };
      const img = box('img');
      const listLeft = box('ol')[0];
      expect(img[2]).to.equal(400);
      expect(listLeft).to.be.at.least(400);
      const script = doc.createElement('script');
      script.type = 'module';
      script.src = `${location.origin}/dist-cdn/uvalib-image-regions.js`;
      doc.head.append(script);
      await new Promise((r) => script.addEventListener('load', r, { once: true }));
      await (doc.getElementById('r') as unknown as { updateComplete: Promise<unknown> })
        .updateComplete;
      await new Promise((r) => setTimeout(r, 50));
      expect(box('img')).to.deep.equal(img);
      expect(box('ol')[0]).to.equal(listLeft);
    } finally {
      iframe.remove();
    }
  });
});

/**
 * base.css before <uvalib-map> is defined: the child list is the page's list of places, under
 * the key instructions and the map's height, so the list does not move when the map is drawn.
 */
describe('base.css before <uvalib-map> is defined', function () {
  this.timeout(12000);

  it('holds the instructions and the map height above the list, and the list stays put', async () => {
    const iframe = document.createElement('iframe');
    iframe.style.cssText = 'width: 400px; height: 900px';
    iframe.srcdoc = `<!doctype html><html lang="en"><head>
      <link rel="stylesheet" href="${location.origin}/dist-cdn/base.css" />
      <script src="${location.origin}/node_modules/leaflet/dist/leaflet.js"></script>
      </head><body><uvalib-map label="Places" id="map"><ul>
        <li><a href="#a" data-lat="38.0356" data-lng="-78.5034" data-count="4">Rotunda</a></li>
        <li><a href="#b" data-lat="38.0336" data-lng="-78.5048">Lawn</a></li>
      </ul></uvalib-map></body></html>`;
    document.body.append(iframe);
    await new Promise((r) => iframe.addEventListener('load', r, { once: true }));
    try {
      const doc = iframe.contentDocument!;
      const win = iframe.contentWindow!;
      const el = doc.getElementById('map')!;
      const { MAP_INSTRUCTIONS } = await import('../src/components/uvalib-map/UvalibMap.js');
      expect(win.getComputedStyle(el, '::before').content).to.equal(`"${MAP_INSTRUCTIONS}"`);
      const top = doc.querySelector('ul')!.getBoundingClientRect().top;
      expect(top).to.be.greaterThan(300);
      const script = doc.createElement('script');
      script.type = 'module';
      script.src = `${location.origin}/dist-cdn/uvalib-map.js`;
      doc.head.append(script);
      await new Promise((r) => script.addEventListener('load', r, { once: true }));
      await (el as unknown as { updateComplete: Promise<unknown> }).updateComplete;
      await new Promise((r) => setTimeout(r, 50));
      const list = el.shadowRoot!.querySelector('ul.places')!;
      expect(el.shadowRoot!.querySelector('[role="region"]')).to.not.equal(null);
      expect(Math.round(list.getBoundingClientRect().top)).to.equal(Math.round(top));
    } finally {
      iframe.remove();
    }
  });
});

/**
 * base.css before <uvalib-filter-drawer> is defined: on a phone (at and below the default 48rem
 * breakpoint) the filters stay out of sight and the button's 44px is held, so nothing moves
 * when the element upgrades. Wide screens, a custom breakpoint and `hidden` are left alone.
 */
describe('base.css before <uvalib-filter-drawer> is defined', function () {
  this.timeout(12000);
  const filters = '<form><label>Search <input name="q"></label></form><p>Decade</p>';
  const rows = [
    `<uvalib-filter-drawer id="shadow">${filters}</uvalib-filter-drawer>`,
    `<uvalib-filter-drawer id="light" no-shadow-dom count="2">${filters}</uvalib-filter-drawer>`,
    `<uvalib-filter-drawer id="hid" hidden>${filters}</uvalib-filter-drawer>`,
    `<uvalib-filter-drawer id="custom" breakpoint="10rem">${filters}</uvalib-filter-drawer>`,
  ];

  async function drawerFrame(width: number): Promise<HTMLIFrameElement> {
    const iframe = document.createElement('iframe');
    iframe.style.cssText = `width: ${width}px; height: 600px; border: 0`;
    iframe.srcdoc = `<!doctype html><html lang="en"><head>
      <link rel="stylesheet" href="${location.origin}/dist-cdn/base.css" />
      </head><body><p>Before</p>${rows.join('')}<p id="after">After</p></body></html>`;
    document.body.append(iframe);
    await new Promise((r) => iframe.addEventListener('load', r, { once: true }));
    return iframe;
  }

  it('on a phone hides the filters, holds the 44px button, and nothing moves on upgrade', async () => {
    const iframe = await drawerFrame(375);
    try {
      const doc = iframe.contentDocument!;
      const win = iframe.contentWindow!;
      const el = (id: string) => doc.getElementById(id)!;
      expect(win.customElements.get('uvalib-filter-drawer')).to.equal(undefined);
      for (const id of ['shadow', 'light']) {
        expect(el(id).querySelector('form')!.getClientRects().length, id).to.equal(0);
        expect(el(id).getBoundingClientRect().height, id).to.equal(44);
      }
      expect(win.getComputedStyle(el('hid')).display).to.equal('none');
      // A custom breakpoint is the page's to hold: base.css leaves it as written.
      expect(el('custom').querySelector('form')!.getClientRects().length).to.be.greaterThan(0);
      const tops = () =>
        ['shadow', 'light', 'custom', 'after'].map((id) => el(id).getBoundingClientRect().top);
      const heights = () => ['shadow', 'light'].map((id) => el(id).getBoundingClientRect().height);
      const before = tops();
      const script = doc.createElement('script');
      script.type = 'module';
      script.src = `${location.origin}/dist-cdn/uvalib-filter-drawer.js`;
      doc.head.append(script);
      await new Promise((r) => script.addEventListener('load', r, { once: true }));
      await Promise.all(
        ['shadow', 'light'].map(
          (id) => (el(id) as unknown as { updateComplete: Promise<unknown> }).updateComplete,
        ),
      );
      await new Promise((r) => setTimeout(r, 50));
      // The upgraded element shows only its button, at the same height and place.
      const toggle = el('shadow').shadowRoot!.querySelector('.fd-toggle')!;
      expect(toggle.getClientRects().length).to.equal(1);
      expect(heights()).to.deep.equal([44, 44]);
      expect(tops().slice(0, 2)).to.deep.equal(before.slice(0, 2));
      expect(el('light').querySelector('form')!.getClientRects().length).to.equal(0);
      expect(win.getComputedStyle(el('hid')).display).to.equal('none');
    } finally {
      iframe.remove();
    }
  });

  it('on a wide screen shows the filters as written', async () => {
    const iframe = await drawerFrame(1000);
    try {
      const doc = iframe.contentDocument!;
      for (const id of ['shadow', 'light', 'custom'])
        expect(doc.querySelector(`#${id} form`)!.getClientRects().length, id).to.be.greaterThan(0);
      expect(iframe.contentWindow!.getComputedStyle(doc.getElementById('hid')!).display).to.equal(
        'none',
      );
    } finally {
      iframe.remove();
    }
  });
});

/**
 * base.css before <uvalib-filter> is defined: a collapsed filter group (collapsible collapsed)
 * upgrades to its 44px legend button alone, so that height is held and nothing below moves.
 * An open group is left alone (its values come from script, so it grows whatever base.css does),
 * and `hidden` still hides.
 */
describe('base.css before <uvalib-filter> is defined', function () {
  this.timeout(12000);
  it('holds a collapsed group at 44px, and nothing moves when it upgrades', async () => {
    const iframe = document.createElement('iframe');
    iframe.style.cssText = 'width: 375px; height: 600px; border: 0';
    iframe.srcdoc = `<!doctype html><html lang="en"><head>
      <link rel="stylesheet" href="${location.origin}/dist-cdn/base.css" />
      </head><body><p>Before</p>
      <uvalib-filter id="shadow" collapsible collapsed searchable sortable></uvalib-filter>
      <uvalib-filter id="light" no-shadow-dom collapsible collapsed match="any"></uvalib-filter>
      <uvalib-filter id="hid" collapsible collapsed hidden></uvalib-filter>
      <p id="after">After</p>
      <uvalib-filter id="open" collapsible></uvalib-filter></body></html>`;
    document.body.append(iframe);
    await new Promise((r) => iframe.addEventListener('load', r, { once: true }));
    try {
      const doc = iframe.contentDocument!;
      const win = iframe.contentWindow!;
      const el = (id: string) => doc.getElementById(id)!;
      expect(win.customElements.get('uvalib-filter')).to.equal(undefined);
      for (const id of ['shadow', 'light'])
        expect(el(id).getBoundingClientRect().height, id).to.equal(44);
      expect(win.getComputedStyle(el('hid')).display).to.equal('none');
      expect(el('open').getBoundingClientRect().height).to.equal(0);
      const tops = () =>
        ['shadow', 'light', 'after'].map((id) => el(id).getBoundingClientRect().top);
      const before = tops();
      const script = doc.createElement('script');
      script.type = 'module';
      script.src = `${location.origin}/dist-cdn/uvalib-filter.js`;
      doc.head.append(script);
      await new Promise((r) => script.addEventListener('load', r, { once: true }));
      type Lit = HTMLElement & {
        updateComplete: Promise<unknown>;
        filter: unknown;
        value: string[];
      };
      for (const id of ['shadow', 'light']) {
        const f = el(id) as Lit;
        f.filter = {
          name: 'subject',
          title: 'Subject',
          position: 0,
          buckets: [{ key: 'History', doc_count: 3, selected: false }],
        };
        f.value = ['History'];
        await f.updateComplete;
      }
      await new Promise((r) => setTimeout(r, 50));
      expect(el('shadow').shadowRoot!.querySelector('button[part=toggle]')).to.not.equal(null);
      expect(['shadow', 'light'].map((id) => el(id).getBoundingClientRect().height)).to.deep.equal([
        44, 44,
      ]);
      expect(tops()).to.deep.equal(before);
      expect(win.getComputedStyle(el('hid')).display).to.equal('none');
    } finally {
      iframe.remove();
    }
  });
});

/**
 * base.css before <uvalib-metadata> is defined (issue #34): the rows already sit as the upgraded
 * element lays them out (label beside value from 36rem, stacked below), and a list-limit list
 * shows only its first N values and a line for its "Show all" button, so nothing below moves
 * when the element upgrades.
 */
describe('base.css before <uvalib-metadata> is defined', function () {
  this.timeout(12000);
  const names = Array.from({ length: 39 }, (_, i) => `<li>Person ${i + 1}</li>`).join('');
  const short = '<li>One</li><li>Two</li><li>Three</li>';
  const dl = (extra = '') => `<dl>
      <dt>Date</dt><dd>September 12, 2019</dd>
      <dt>Location</dt><dd>The Rotunda, Charlottesville, Virginia</dd>
      <dt>Participants</dt><dd><ul>${names}</ul></dd>
      <dt>Committees</dt><dd><ul>${short}</ul></dd>
      ${extra}
      <dt>Downloads</dt><dd><a href="#pdf">PDF</a></dd>
    </dl>`;
  const rows = [
    `<uvalib-metadata id="shadow" list-limit="8">${dl()}</uvalib-metadata>`,
    `<uvalib-metadata id="light" no-shadow-dom list-limit="8">${dl()}</uvalib-metadata>`,
    // A row's own data-limit wins over list-limit (0: no limit).
    `<uvalib-metadata id="row" list-limit="8">${dl(
      `<dt>Guests</dt><dd data-limit="3"><ul>${names}</ul></dd><dt>All</dt><dd data-limit="0"><ul>${short}${short}${short}</ul></dd>`,
    )}</uvalib-metadata>`,
  ];

  async function metadataFrame(width: number): Promise<HTMLIFrameElement> {
    const iframe = document.createElement('iframe');
    iframe.style.cssText = `width: ${width}px; height: 3000px; border: 0`;
    iframe.srcdoc = `<!doctype html><html lang="en"><head>
      <link rel="stylesheet" href="${location.origin}/dist-cdn/base.css" />
      </head><body><p>Before</p>${rows.join('<p class="gap">Between</p>')}<p id="after">After</p></body></html>`;
    document.body.append(iframe);
    await new Promise((r) => iframe.addEventListener('load', r, { once: true }));
    return iframe;
  }

  for (const width of [1000, 375]) {
    it(`holds the upgraded height, so nothing below moves, at ${width}px`, async () => {
      const iframe = await metadataFrame(width);
      try {
        const doc = iframe.contentDocument!;
        const win = iframe.contentWindow!;
        const el = (id: string) => doc.getElementById(id)!;
        expect(win.customElements.get('uvalib-metadata')).to.equal(undefined);
        const ids = ['shadow', 'light', 'row'];
        const heights = () => ids.map((id) => Math.round(el(id).getBoundingClientRect().height));
        const tops = () =>
          [...ids, 'after'].map((id) => Math.round(el(id).getBoundingClientRect().top));
        const before = { heights: heights(), tops: tops() };
        const script = doc.createElement('script');
        script.type = 'module';
        script.src = `${location.origin}/dist-cdn/uvalib-metadata.js`;
        doc.head.append(script);
        await new Promise((r) => script.addEventListener('load', r, { once: true }));
        await Promise.all(
          ids.map(
            (id) => (el(id) as unknown as { updateComplete: Promise<unknown> }).updateComplete,
          ),
        );
        await new Promise((r) => setTimeout(r, 50));
        const after = { heights: heights(), tops: tops() };
        // Within 2px each: browsers round line boxes; a missing button line or an unshortened
        // list would be 30px to 800px off.
        for (const [i, h] of after.heights.entries())
          expect(
            Math.abs(h - before.heights[i]!),
            `${ids[i]} height ${before.heights[i]}→${h}`,
          ).to.be.at.most(2);
        expect(
          Math.abs(after.tops.at(-1)! - before.tops.at(-1)!),
          `after moved ${before.tops.at(-1)}→${after.tops.at(-1)}`,
        ).to.be.at.most(4);
      } finally {
        iframe.remove();
      }
    });
  }
});

/**
 * base.css before <uvalib-dialog> is defined: the children are a dialog's content, so they are
 * never shown in the page, before the element upgrades or after (closed). Nothing moves when it
 * upgrades.
 */
describe('base.css before <uvalib-dialog> is defined', function () {
  this.timeout(12000);

  it('hides the content before and after upgrading, and nothing moves', async () => {
    const content =
      '<p class="tip">Put a phrase in quotes.</p><form method="dialog"><label>Email <input name="e"></label></form>';
    const iframe = document.createElement('iframe');
    iframe.style.cssText = 'width: 600px; height: 600px; border: 0';
    iframe.srcdoc = `<!doctype html><html lang="en"><head>
      <link rel="stylesheet" href="${location.origin}/dist-cdn/base.css" />
      </head><body><p>Before</p>
      <uvalib-dialog id="shadow" label="Search tips">${content}</uvalib-dialog>
      <uvalib-dialog id="light" no-shadow-dom label="Search tips">${content}</uvalib-dialog>
      <p id="after">After</p></body></html>`;
    document.body.append(iframe);
    await new Promise((r) => iframe.addEventListener('load', r, { once: true }));
    try {
      const doc = iframe.contentDocument!;
      const win = iframe.contentWindow!;
      const el = (id: string) => doc.getElementById(id)!;
      const shown = (id: string) =>
        [...el(id).querySelectorAll('.tip, form')].some((n) => n.getClientRects().length > 0);
      expect(win.customElements.get('uvalib-dialog')).to.equal(undefined);
      for (const id of ['shadow', 'light']) {
        expect(win.getComputedStyle(el(id)).display, id).to.equal('none');
        expect(shown(id), id).to.equal(false);
      }
      const before = el('after').getBoundingClientRect().top;
      const script = doc.createElement('script');
      script.type = 'module';
      script.src = `${location.origin}/dist-cdn/uvalib-dialog.js`;
      doc.head.append(script);
      await new Promise((r) => script.addEventListener('load', r, { once: true }));
      type Dialog = HTMLElement & { updateComplete: Promise<unknown>; show(): void; close(): void };
      await Promise.all(['shadow', 'light'].map((id) => (el(id) as Dialog).updateComplete));
      await new Promise((r) => setTimeout(r, 50));
      for (const id of ['shadow', 'light']) expect(shown(id), `${id} upgraded`).to.equal(false);
      expect(el('after').getBoundingClientRect().top).to.equal(before);
      (el('shadow') as Dialog).show();
      await (el('shadow') as Dialog).updateComplete;
      expect(shown('shadow')).to.equal(true);
      expect(el('after').getBoundingClientRect().top).to.equal(before);
      (el('shadow') as Dialog).close();
    } finally {
      iframe.remove();
    }
  });
});

/**
 * base.css before <uvalib-citation> is defined: only the first format's citation, boxed as it
 * will be, with the label and format bar held above it and the Copy citation row below, so
 * nothing moves when it upgrades (shadow, light DOM and hide-label).
 */
describe('base.css before <uvalib-citation> is defined', function () {
  this.timeout(12000);
  const formats = `<blockquote data-format="MLA">Jefferson, Thomas. <i>Notes on the State of Virginia</i>. Edited by William Peden, U of North Carolina P, 1955.</blockquote>
    <blockquote data-format="APA">Jefferson, T. (1955). <i>Notes on the state of Virginia</i> (W. Peden, Ed.). University of North Carolina Press.</blockquote>
    <blockquote data-format="Chicago">Jefferson, Thomas. <i>Notes on the State of Virginia</i>. Edited by William Peden. Chapel Hill: University of North Carolina Press, 1955.</blockquote>`;
  const rows = [
    `<uvalib-citation id="shadow" ris-href="/x.ris">${formats}</uvalib-citation>`,
    `<uvalib-citation id="light" no-shadow-dom>${formats}</uvalib-citation>`,
    `<uvalib-citation id="hidden-label" hide-label>${formats}</uvalib-citation>`,
  ];

  for (const width of [1000, 375]) {
    it(`shows only the first citation and holds the upgraded height at ${width}px`, async () => {
      const iframe = document.createElement('iframe');
      iframe.style.cssText = `width: ${width}px; height: 1500px; border: 0`;
      iframe.srcdoc = `<!doctype html><html lang="en"><head>
        <link rel="stylesheet" href="${location.origin}/dist-cdn/base.css" />
        </head><body><p>Before</p>${rows.join('<p>Between</p>')}<p id="after">After</p></body></html>`;
      document.body.append(iframe);
      await new Promise((r) => iframe.addEventListener('load', r, { once: true }));
      try {
        const doc = iframe.contentDocument!;
        const win = iframe.contentWindow!;
        const el = (id: string) => doc.getElementById(id)!;
        expect(win.customElements.get('uvalib-citation')).to.equal(undefined);
        const shownQuotes = [...doc.querySelectorAll('#shadow > blockquote')].filter(
          (b) => b.getClientRects().length > 0,
        );
        expect(shownQuotes.length).to.equal(1);
        const ids = ['shadow', 'light', 'hidden-label'];
        const heights = () => ids.map((id) => Math.round(el(id).getBoundingClientRect().height));
        const quoteTop = (id: string) =>
          Math.round(el(id).querySelector('blockquote')!.getBoundingClientRect().top);
        const before = {
          heights: heights(),
          after: Math.round(el('after').getBoundingClientRect().top),
          quote: quoteTop('shadow'),
        };
        const script = doc.createElement('script');
        script.type = 'module';
        script.src = `${location.origin}/dist-cdn/uvalib-citation.js`;
        doc.head.append(script);
        await new Promise((r) => script.addEventListener('load', r, { once: true }));
        await Promise.all(
          ids.map(
            (id) => (el(id) as unknown as { updateComplete: Promise<unknown> }).updateComplete,
          ),
        );
        await new Promise((r) => setTimeout(r, 50));
        for (const [i, h] of heights().entries())
          expect(
            Math.abs(h - before.heights[i]!),
            `${ids[i]} height ${before.heights[i]}→${h}`,
          ).to.be.at.most(2);
        const after = Math.round(el('after').getBoundingClientRect().top);
        expect(
          Math.abs(after - before.after),
          `after moved ${before.after}→${after}`,
        ).to.be.at.most(4);
        // The citation text itself stays where it was.
        const shown = el('shadow').shadowRoot!.querySelector('.citation')!;
        expect(
          Math.abs(Math.round(shown.getBoundingClientRect().top) - before.quote),
        ).to.be.at.most(2);
      } finally {
        iframe.remove();
      }
    });
  }
});

/**
 * base.css before <uvalib-list-filter> is defined: the label, field and count's height held
 * (less the label with hide-label, less the count with results-count), so the list below does
 * not move when it upgrades; the list is fully shown meanwhile.
 */
describe('base.css before <uvalib-list-filter> is defined', function () {
  this.timeout(12000);
  const rows = [
    `<uvalib-list-filter id="plain" for="docs" noun="texts"></uvalib-list-filter>`,
    `<uvalib-list-filter id="nolabel" for="docs" hide-label></uvalib-list-filter>`,
    `<uvalib-list-filter id="external" for="docs" results-count="rc"></uvalib-list-filter>`,
    `<uvalib-list-filter id="both" for="docs" hide-label results-count="rc"></uvalib-list-filter>`,
  ];

  it('holds its height, shows the whole list, and nothing moves on upgrade', async () => {
    const iframe = document.createElement('iframe');
    iframe.style.cssText = 'width: 320px; height: 600px';
    iframe.srcdoc = `<!doctype html><html lang="en"><head>
      <link rel="stylesheet" href="${location.origin}/dist-cdn/base.css" />
      </head><body>${rows.join('')}<p id="rc">5 texts</p>
      <ol id="docs"><li>Ada</li><li>Bruno</li><li>Clara</li></ol></body></html>`;
    document.body.append(iframe);
    await new Promise((r) => iframe.addEventListener('load', r, { once: true }));
    try {
      const doc = iframe.contentDocument!;
      const ids = ['plain', 'nolabel', 'external', 'both'];
      const heights = () => ids.map((id) => doc.getElementById(id)!.getBoundingClientRect().height);
      const listTop = () => doc.getElementById('docs')!.getBoundingClientRect().top;
      const before = heights();
      expect(before[0]).to.be.greaterThan(before[1]!);
      expect(Math.round(before[3]!)).to.equal(44);
      expect(doc.querySelectorAll('#docs li:not([hidden])').length).to.equal(3);
      const top = listTop();
      const script = doc.createElement('script');
      script.type = 'module';
      script.src = `${location.origin}/dist-cdn/uvalib-list-filter.js`;
      doc.head.append(script);
      await new Promise((r) => script.addEventListener('load', r, { once: true }));
      await Promise.all(
        ids.map(
          (id) =>
            (doc.getElementById(id) as unknown as { updateComplete: Promise<unknown> })
              .updateComplete,
        ),
      );
      await new Promise((r) => setTimeout(r, 50));
      expect(heights().map(Math.round)).to.deep.equal(before.map(Math.round));
      expect(Math.round(listTop())).to.equal(Math.round(top));
    } finally {
      iframe.remove();
    }
  });

  it('keeps a hidden one hidden', async () => {
    const iframe = document.createElement('iframe');
    iframe.srcdoc = `<!doctype html><html lang="en"><head>
      <link rel="stylesheet" href="${location.origin}/dist-cdn/base.css" />
      </head><body><uvalib-list-filter id="h" hidden></uvalib-list-filter></body></html>`;
    document.body.append(iframe);
    await new Promise((r) => iframe.addEventListener('load', r, { once: true }));
    try {
      const el = iframe.contentDocument!.getElementById('h')!;
      expect(iframe.contentWindow!.getComputedStyle(el).display).to.equal('none');
    } finally {
      iframe.remove();
    }
  });
});

/**
 * base.css before <uvalib-contents> is defined, as a .uvalib-sidebar-layout sidebar: the
 * headline's line is held and the links are padded as the upgraded list pads them, so neither
 * the main column beside it (wide) nor the text below it (narrow, where only the 44px button
 * shows once it upgrades) moves. If the script never loads, the whole list shows.
 */
describe('base.css before <uvalib-contents> is defined (sidebar layout)', function () {
  this.timeout(12000);
  const list = `<ol><li><a href="#a">Preface</a></li>
    <li><a href="#b">The actress of Padua, a long entry that wraps in a narrow sidebar</a>
      <ol><li><a href="#b1">Part I. The Key</a></li><li><a href="#b2">Part II. The Crucifix</a></li></ol></li>
    <li><a href="#c">Other tales</a></li></ol>`;
  const open = async (width: number, script: boolean) => {
    const iframe = document.createElement('iframe');
    iframe.style.cssText = `width: ${width}px; height: 700px; border: 0`;
    iframe.srcdoc = `<!doctype html><html lang="en"><head>
      <link rel="stylesheet" href="${location.origin}/dist-cdn/base.css" />
      <style>body { margin: 0 }</style></head><body>
      <div class="uvalib-sidebar-layout">
        <uvalib-contents class="uvalib-sidebar-layout__sidebar" id="shadow">${list}</uvalib-contents>
        <div class="uvalib-sidebar-layout__main" id="main"><p>Text</p></div>
      </div>
      <div class="uvalib-sidebar-layout">
        <uvalib-contents class="uvalib-sidebar-layout__sidebar" id="light" no-shadow-dom>${list}</uvalib-contents>
        <div class="uvalib-sidebar-layout__main" id="main2"><p>Text</p></div>
      </div><p id="after">After</p></body></html>`;
    document.body.append(iframe);
    await new Promise((r) => iframe.addEventListener('load', r, { once: true }));
    const doc = iframe.contentDocument!;
    if (script) {
      const s = doc.createElement('script');
      s.type = 'module';
      s.src = `${location.origin}/dist-cdn/uvalib-contents.js`;
      // Measured first, then loaded by the caller.
      return { iframe, doc, load: () => loadScript(doc, s) };
    }
    return { iframe, doc, load: async () => {} };
  };
  const loadScript = async (doc: Document, s: HTMLScriptElement) => {
    doc.head.append(s);
    await new Promise((r) => s.addEventListener('load', r, { once: true }));
    type Lit = HTMLElement & { updateComplete: Promise<unknown> };
    for (const id of ['shadow', 'light']) await (doc.getElementById(id) as Lit).updateComplete;
    await new Promise((r) => setTimeout(r, 50));
  };
  const rects = (doc: Document) =>
    ['shadow', 'light', 'main', 'main2', 'after'].map((id) => {
      const r = doc.getElementById(id)!.getBoundingClientRect();
      return [r.left, r.top, r.width, r.height].map((n) => Math.round(n * 10) / 10);
    });

  for (const width of [1200, 600]) {
    it(`nothing moves when it upgrades, at ${width}px`, async () => {
      const { iframe, doc, load } = await open(width, true);
      try {
        expect(iframe.contentWindow!.customElements.get('uvalib-contents')).to.equal(undefined);
        const before = rects(doc);
        if (width === 600) expect(before[0]![3]).to.equal(44);
        await load();
        expect(doc.getElementById('shadow')!.shadowRoot).to.not.equal(null);
        expect(JSON.stringify(rects(doc))).to.equal(JSON.stringify(before));
      } finally {
        iframe.remove();
      }
    });
  }

  it('on a narrow screen shows the whole list after two seconds if the script never loads', async () => {
    const { iframe, doc } = await open(600, false);
    try {
      const el = doc.getElementById('shadow')!;
      const win = iframe.contentWindow!;
      expect(el.getBoundingClientRect().height).to.equal(44);
      expect(await visibilityAfter(win, el)).to.equal('visible');
      await new Promise((r) => setTimeout(r, 50));
      expect(el.getBoundingClientRect().height).to.be.greaterThan(150);
    } finally {
      iframe.remove();
    }
  });
});

/**
 * base.css before <uvalib-contents full-href> is defined (issue #38): the full-contents link's
 * line (0.5rem above a 44px link) is held below the list, beside the main column (wide) and
 * not at all while only the closed disclosure's button shows (narrow), in shadow and light DOM.
 */
describe('base.css before <uvalib-contents full-href> is defined', function () {
  this.timeout(12000);
  const list = `<ol><li><a href="/t/11">Chapter 11</a>
      <ol><li><a href="/t/11a">Part 11a</a></li><li><a href="/t/11b">Part 11b</a></li></ol></li>
    <li><a href="/t/12">Chapter 12</a></li><li><a href="/t/13">Chapter 13</a></li></ol>`;
  const attrs = 'full-href="/t/" total="243" current="/t/12"';
  const open = async (width: number) => {
    const iframe = document.createElement('iframe');
    iframe.style.cssText = `width: ${width}px; height: 700px; border: 0`;
    iframe.srcdoc = `<!doctype html><html lang="en"><head>
      <link rel="stylesheet" href="${location.origin}/dist-cdn/base.css" />
      <style>body { margin: 0 }</style></head><body>
      <div class="uvalib-sidebar-layout uvalib-sidebar-layout--sticky">
        <uvalib-contents class="uvalib-sidebar-layout__sidebar" id="shadow" ${attrs}>${list}</uvalib-contents>
        <div class="uvalib-sidebar-layout__main" id="main"><p>Text</p></div>
      </div>
      <div class="uvalib-sidebar-layout">
        <uvalib-contents class="uvalib-sidebar-layout__sidebar" id="light" no-shadow-dom ${attrs}>${list}</uvalib-contents>
        <div class="uvalib-sidebar-layout__main" id="main2"><p>Text</p></div>
      </div><p id="after">After</p></body></html>`;
    document.body.append(iframe);
    await new Promise((r) => iframe.addEventListener('load', r, { once: true }));
    return { iframe, doc: iframe.contentDocument! };
  };
  const rects = (doc: Document) =>
    ['shadow', 'light', 'main', 'main2', 'after'].map((id) => {
      const r = doc.getElementById(id)!.getBoundingClientRect();
      return [r.left, r.top, r.width, r.height].map((n) => Math.round(n * 10) / 10);
    });

  for (const width of [1200, 600]) {
    it(`nothing moves when it upgrades, at ${width}px`, async () => {
      const { iframe, doc } = await open(width);
      try {
        expect(iframe.contentWindow!.customElements.get('uvalib-contents')).to.equal(undefined);
        const before = rects(doc);
        if (width === 600) expect(before[0]![3]).to.equal(44);
        const s = doc.createElement('script');
        s.type = 'module';
        s.src = `${location.origin}/dist-cdn/uvalib-contents.js`;
        doc.head.append(s);
        await new Promise((r) => s.addEventListener('load', r, { once: true }));
        type Lit = HTMLElement & { updateComplete: Promise<unknown> };
        for (const id of ['shadow', 'light']) await (doc.getElementById(id) as Lit).updateComplete;
        await new Promise((r) => setTimeout(r, 50));
        const el = doc.getElementById('shadow')!;
        expect(el.shadowRoot!.querySelector('.more a')).to.not.equal(null);
        expect(JSON.stringify(rects(doc))).to.equal(JSON.stringify(before));
      } finally {
        iframe.remove();
      }
    });
  }
});

/**
 * base.css before <uvalib-pager> is defined (issue #39): previous/next drawn as a hidden
 * replica from the attributes (kicker and title, the same sizes, gaps and wrapping as the
 * upgraded links), numbered pages and load-more held at their heights, so the text under a
 * pager at the top of a reading page does not move when it upgrades, in shadow and light DOM,
 * styled and with no-style, at a phone's width and a desktop's.
 */
describe('base.css before <uvalib-pager> is defined', function () {
  this.timeout(15000);
  const longPrev =
    'Chapter XII. In which the travellers reach the coast, and a long title wraps on a phone';
  const longNext = 'Chapter XIV. The return to the city, with another long section title';
  const sections = (extra: string, prev: string, next: string) =>
    `prev-href="/t/1" prev-label="${prev}" next-href="/t/3" next-label="${next}" ${extra}`;
  const pagers: Record<string, string> = {
    short: sections('', 'Preface', 'Chapter I'),
    long: sections('', longPrev, longNext),
    mixed: sections('', 'Preface', longNext),
    'prev-only': `prev-href="/t/1" prev-label="${longPrev}"`,
    'next-only': 'next-href="/t/3" next-label="Chapter I"',
    'no-labels': 'prev-href="/t/1" next-href="/t/3"',
    'one-label': 'prev-href="/t/1" next-href="/t/3" next-label="Chapter I"',
    'light-short': sections('no-shadow-dom', 'Preface', 'Chapter I'),
    'light-long': sections('no-shadow-dom', longPrev, longNext),
    'bare-long': sections('no-style', longPrev, longNext),
    'bare-none': 'prev-href="/t/1" no-style',
    pages3: 'pages="3" page="2"',
    pages7: 'pages="7" page="4"',
    pages20: 'pages="20" page="10"',
    pages20start: 'pages="20"',
    'pages-light': 'pages="7" page="1" no-shadow-dom',
    'pages-bare': 'pages="7" page="1" no-style',
    more: 'mode="load-more" shown="10" total="40"',
    'more-open': 'mode="load-more" shown="10" has-more',
    'more-light': 'mode="load-more" shown="10" total="1200" no-shadow-dom',
    'more-bare': 'mode="load-more" shown="10" total="40" no-style',
    'more-done': 'mode="load-more" shown="40" total="40" has-more="false"',
  };
  /**
   * no-style in light DOM, alone in its page: a styled light-DOM pager in the same page would
   * style it too (light-DOM styles go to the whole page, per tag).
   */
  const bare: Record<string, string> = {
    'bare-light': sections('no-style no-shadow-dom', 'Preface', longNext),
    'bare-light-none': 'next-href="/t/3" no-style no-shadow-dom',
    'bare-light-pages': 'pages="7" no-style no-shadow-dom',
    'bare-light-more': 'mode="load-more" shown="10" total="40" no-style no-shadow-dom',
  };
  /** Text at another size and line height than the page's (the kicker stays 0.75rem). */
  const scaled: Record<string, string> = {
    'scaled-short': sections('', 'Preface', 'Chapter I'),
    'scaled-long': sections('', longPrev, longNext),
    'scaled-light': sections('no-shadow-dom', longPrev, 'Chapter I'),
    'scaled-bare': sections('no-style', 'Preface', 'Chapter I'),
    'scaled-more': 'mode="load-more" shown="10" total="40"',
  };
  let ids = Object.keys(pagers);
  const open = async (width: number, set = pagers, wrap = '') => {
    ids = Object.keys(set);
    const iframe = document.createElement('iframe');
    iframe.style.cssText = `width: ${width}px; height: 600px; border: 0`;
    iframe.srcdoc = `<!doctype html><html lang="en"><head>
      <link rel="stylesheet" href="${location.origin}/dist-cdn/base.css" />
      </head><body><div style="${wrap}">${ids
        .map(
          (id) =>
            `<uvalib-pager id="${id}" label="${id}" ${set[id]}></uvalib-pager><p id="${id}-text">Text</p>`,
        )
        .join('')}</div></body></html>`;
    document.body.append(iframe);
    await new Promise((r) => iframe.addEventListener('load', r, { once: true }));
    return { iframe, doc: iframe.contentDocument! };
  };
  /** Each pager's height and the offset of the text below it, to a tenth of a pixel. */
  const measure = (doc: Document) =>
    Object.fromEntries(
      ids.map((id) => {
        const r = doc.getElementById(id)!.getBoundingClientRect();
        const text = doc.getElementById(`${id}-text`)!.getBoundingClientRect().top;
        return [id, [r.height, text - r.top].map((n) => Math.round(n * 10) / 10)];
      }),
    );
  const upgrade = async (doc: Document) => {
    const s = doc.createElement('script');
    s.type = 'module';
    s.src = `${location.origin}/dist-cdn/uvalib-pager.js`;
    doc.head.append(s);
    await new Promise((r) => s.addEventListener('load', r, { once: true }));
    type Lit = HTMLElement & { updateComplete: Promise<unknown> };
    for (const id of ids) await (doc.getElementById(id) as Lit).updateComplete;
    await new Promise((r) => setTimeout(r, 50));
  };

  /** Measured before and after the script runs (after first paint, as on a reading page). */
  const shift = async (doc: Document) => {
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
    const before = measure(doc);
    await upgrade(doc);
    const after = measure(doc);
    const moved = ids.filter((id) =>
      [0, 1].some((i) => Math.abs(after[id]![i]! - before[id]![i]!) > 1),
    );
    return {
      after,
      moved: moved.map((id) => `${id}: ${before[id]!.join(', ')} → ${after[id]!.join(', ')}`),
    };
  };

  // 296: numbered pages with two ellipses wrap, one ellipsis (near the start) does not.
  for (const width of [296, 320, 412, 1350]) {
    it(`holds each pager's upgraded height, so the text below does not move, at ${width}px`, async () => {
      const { iframe, doc } = await open(width);
      try {
        const win = iframe.contentWindow!;
        expect(win.customElements.get('uvalib-pager')).to.equal(undefined);
        expect(win.getComputedStyle(doc.getElementById('short')!).visibility).to.equal('hidden');
        const { after, moved } = await shift(doc);
        const link = doc.getElementById('long')!.shadowRoot!.querySelector('a.pager-next');
        expect(link === null).to.equal(false);
        expect(moved, 'height, text offset').to.deep.equal([]);
        // On a phone the long titles stack the two links (two rows); the short ones do not.
        if (width === 412) expect(after.long![0]).to.be.greaterThan(after.short![0]! * 2);
        if (width === 296) {
          expect(after.pages20![0]).to.be.greaterThan(90);
          expect(after.pages20start![0]).to.be.lessThan(50);
        }
      } finally {
        iframe.remove();
      }
    });
  }

  for (const width of [412, 1350]) {
    it(`holds no-style in light DOM, and text at another size, at ${width}px`, async () => {
      for (const [set, wrap] of [
        [bare, ''],
        [scaled, 'font-size: 1.25rem; line-height: 1.7'],
      ] as const) {
        const { iframe, doc } = await open(width, set, wrap);
        try {
          const { moved } = await shift(doc);
          expect(moved, 'height, text offset').to.deep.equal([]);
        } finally {
          iframe.remove();
        }
      }
    });
  }

  it('shows nothing and keeps its space if the script never loads', async () => {
    const { iframe, doc } = await open(412);
    try {
      const win = iframe.contentWindow!;
      const el = doc.getElementById('long')!;
      const h = el.getBoundingClientRect().height;
      expect(h).to.be.greaterThan(40);
      expect(await visibilityAfter(win, el)).to.equal('visible');
      for (const p of ['::before', '::after'])
        expect(win.getComputedStyle(el, p).visibility).to.equal('hidden');
      expect(el.getBoundingClientRect().height).to.equal(h);
    } finally {
      iframe.remove();
    }
  });
});

/**
 * base.css before <uvalib-audio> is defined: the list of links laid out as the upgraded rows
 * (44px plus padding, a second line for an item with more links or a download, the title
 * where it sits after the Play button) and the player's height held above it (one, two or
 * three rows of controls by the element's own width, and the download line), so neither the
 * list nor what follows moves when it upgrades. (On a phone, a title or download label too long
 * for one line can still move it a line: the upgraded row keeps room for the Play button and
 * the duration.)
 */
describe('base.css before <uvalib-audio> is defined', function () {
  this.timeout(15000);
  const list = `<ol>
    <li><a href="ch0.mp3" data-duration="0:59">Front matter</a></li>
    <li><a href="ch1.mp3" data-duration="12:31">1. Rabbit-Hole</a> <a href="text.html#ch1">Read the text</a></li>
    <li data-download data-size="12000000"><a href="ch2.mp3" data-duration="10:02">2. Pool of Tears</a></li>
  </ol>`;
  for (const width of [900, 560, 320]) {
    it(`holds the player and the rows at ${width}px, so nothing moves on upgrade`, async () => {
      const iframe = document.createElement('iframe');
      iframe.style.cssText = `width: ${width}px; height: 900px; border: 0`;
      iframe.srcdoc = `<!doctype html><html lang="en"><head>
        <link rel="stylesheet" href="${location.origin}/dist-cdn/base.css" />
        <style>body { margin: 0 16px }</style></head><body>
        <uvalib-audio id="shadow" no-resume>${list}</uvalib-audio>
        <uvalib-audio id="light" no-resume no-shadow-dom download-href="book.m4b" download-label="Download the book" download-size="161234567">${list}</uvalib-audio>
        <p id="after">After</p></body></html>`;
      document.body.append(iframe);
      await new Promise((r) => iframe.addEventListener('load', r, { once: true }));
      try {
        const doc = iframe.contentDocument!;
        const tops = () =>
          ['shadow', 'light', 'after'].map((id) =>
            Math.round(doc.getElementById(id)!.getBoundingClientRect().top),
          );
        const before = tops();
        // Without the script it is a list of links to the files.
        expect(doc.querySelectorAll('#shadow a[href$=".mp3"]').length).to.equal(3);
        const s = doc.createElement('script');
        s.type = 'module';
        s.src = `${location.origin}/dist-cdn/uvalib-audio.js`;
        doc.head.append(s);
        await new Promise((r) => s.addEventListener('load', r, { once: true }));
        type Lit = HTMLElement & { updateComplete: Promise<unknown> };
        for (const id of ['shadow', 'light']) await (doc.getElementById(id) as Lit).updateComplete;
        await new Promise((r) => setTimeout(r, 50));
        expect(tops()).to.deep.equal(before);
      } finally {
        iframe.remove();
      }
    });
  }

  it('keeps a hidden one hidden', async () => {
    const iframe = document.createElement('iframe');
    iframe.srcdoc = `<!doctype html><html lang="en"><head>
      <link rel="stylesheet" href="${location.origin}/dist-cdn/base.css" />
      </head><body><uvalib-audio id="h" hidden><ol><li><a href="a.mp3">A</a></li></ol></uvalib-audio></body></html>`;
    document.body.append(iframe);
    await new Promise((r) => iframe.addEventListener('load', r, { once: true }));
    try {
      const el = iframe.contentDocument!.getElementById('h')!;
      expect(iframe.contentWindow!.getComputedStyle(el).display).to.equal('none');
    } finally {
      iframe.remove();
    }
  });
});

/**
 * base.css before <uvalib-qr> is defined: the square tile held at its upgraded size (the
 * default 10rem, `--uvalib-qr-size`, or the `size` attribute in pixels or as a length, where
 * the browser reads attr() as a length), at most the container's width, and one line for the
 * visible link, so nothing moves when it is drawn.
 */
describe('base.css before <uvalib-qr> is defined', function () {
  this.timeout(15000);
  const url = 'https://scholarslab.lib.virginia.edu/events/';
  for (const width of [900, 320]) {
    it(`holds each code's square and its link line at ${width}px, so nothing moves`, async () => {
      const iframe = document.createElement('iframe');
      iframe.style.cssText = `width: ${width}px; height: 1400px; border: 0`;
      iframe.srcdoc = `<!doctype html><html lang="en"><head>
        <link rel="stylesheet" href="${location.origin}/dist-cdn/base.css" />
        <style>body { margin: 0 16px }</style></head><body>
        <uvalib-qr id="a" value="${url}"></uvalib-qr>
        <uvalib-qr id="b" value="https://example.org/e" show-link no-shadow-dom></uvalib-qr>
        <uvalib-qr id="c" value="${url}" size="200" link-label="Events"></uvalib-qr>
        <uvalib-qr id="d" value="${url}" style="--uvalib-qr-size: 12rem" variant="plain"></uvalib-qr>
        <uvalib-qr id="e" value="${url}" size="30rem"></uvalib-qr>
        <p id="after">After</p></body></html>`;
      document.body.append(iframe);
      await new Promise((r) => iframe.addEventListener('load', r, { once: true }));
      try {
        const doc = iframe.contentDocument!;
        const ids = ['a', 'b', 'c', 'd', 'e', 'after'];
        const boxes = () =>
          ids.map((id) => {
            const r = doc.getElementById(id)!.getBoundingClientRect();
            return [Math.round(r.top), Math.round(r.width), Math.round(r.height)].join(',');
          });
        const before = boxes();
        // A square of the default size before it upgrades.
        const a = doc.getElementById('a')!.getBoundingClientRect();
        expect(Math.round(a.width)).to.equal(170);
        expect(Math.round(a.height)).to.equal(170);
        const s = doc.createElement('script');
        s.type = 'module';
        s.src = `${location.origin}/dist-cdn/uvalib-qr.js`;
        doc.head.append(s);
        await new Promise((r) => s.addEventListener('load', r, { once: true }));
        type Lit = HTMLElement & { updateComplete: Promise<unknown> };
        for (const id of ids.slice(0, 5)) await (doc.getElementById(id) as Lit).updateComplete;
        await new Promise((r) => setTimeout(r, 50));
        expect(boxes()).to.deep.equal(before);
        // The 30rem code fits the 320px window (288px of content).
        if (width === 320)
          expect(Math.round(doc.getElementById('e')!.getBoundingClientRect().width)).to.equal(288);
      } finally {
        iframe.remove();
      }
    });
  }

  it('keeps a hidden one hidden', async () => {
    const iframe = document.createElement('iframe');
    iframe.srcdoc = `<!doctype html><html lang="en"><head>
      <link rel="stylesheet" href="${location.origin}/dist-cdn/base.css" />
      </head><body><uvalib-qr id="h" hidden value="https://example.org/"></uvalib-qr></body></html>`;
    document.body.append(iframe);
    await new Promise((r) => iframe.addEventListener('load', r, { once: true }));
    try {
      const el = iframe.contentDocument!.getElementById('h')!;
      expect(iframe.contentWindow!.getComputedStyle(el).display).to.equal('none');
    } finally {
      iframe.remove();
    }
  });
});

/**
 * base.css before <uvalib-tree> is defined: a nested-list tree is held at the height it will
 * have (the top level and the data-expanded levels, each item a 44px row), hidden, in shadow
 * and light DOM, with and without checkboxes, so nothing below moves when it upgrades; the
 * closed levels show after two seconds if the script never loads.
 */
describe('base.css before <uvalib-tree> is defined', function () {
  this.timeout(15000);
  const list = `<ul>
    <li data-id="c" data-expanded><a href="#c">Carr family papers</a>
      <ul>
        <li data-id="s1">Series I<ul><li>Box 1</li><li>Box 2</li></ul></li>
        <li data-id="s2" data-has-children>Series II</li>
        <li data-id="s3" data-checkable="false">Series III</li>
      </ul>
    </li>
    <li data-id="d">Other papers</li>
  </ul>`;
  const page = (width: number) => {
    const iframe = document.createElement('iframe');
    iframe.style.cssText = `width: ${width}px; height: 900px; border: 0`;
    iframe.srcdoc = `<!doctype html><html lang="en"><head>
      <link rel="stylesheet" href="${location.origin}/dist-cdn/base.css" />
      <style>body { margin: 0 16px }</style></head><body>
      <uvalib-tree id="a">${list}</uvalib-tree>
      <uvalib-tree id="b" no-shadow-dom checkboxes>${list}</uvalib-tree>
      <p id="after">After</p></body></html>`;
    document.body.append(iframe);
    return iframe;
  };
  for (const width of [900, 320]) {
    it(`holds the open levels' rows at ${width}px, so nothing moves on upgrade`, async () => {
      const iframe = page(width);
      await new Promise((r) => iframe.addEventListener('load', r, { once: true }));
      try {
        const doc = iframe.contentDocument!;
        const ids = ['a', 'b', 'after'];
        const boxes = () =>
          ids.map((id) => {
            const r = doc.getElementById(id)!.getBoundingClientRect();
            return [Math.round(r.top), Math.round(r.height)].join(',');
          });
        const before = boxes();
        // The collection, its three series and the other papers: five 44px rows and the
        // borders, and 0.5rem under the open collection's list.
        // Five rows (the collection, its three series, the other papers), the borders and
        // 0.5rem under the open list; the checkbox tree also holds its count line above.
        const row = doc.querySelector('#a li li')!.getBoundingClientRect().height; // one row (44px in the library font)
        const tree = doc.getElementById('a')!.getBoundingClientRect().height;
        expect(Math.round(tree)).to.equal(Math.round(5 * row + 3 + 8)); // + borders, 0.5rem
        const win = iframe.contentWindow!;
        expect(win.getComputedStyle(doc.getElementById('a')!).visibility).to.equal('hidden');
        const s = doc.createElement('script');
        s.type = 'module';
        s.src = `${location.origin}/dist-cdn/uvalib-tree.js`;
        doc.head.append(s);
        await new Promise((r) => s.addEventListener('load', r, { once: true }));
        type Lit = HTMLElement & { updateComplete: Promise<unknown> };
        for (const id of ['a', 'b']) await (doc.getElementById(id) as Lit).updateComplete;
        await new Promise((r) => setTimeout(r, 50));
        expect(win.getComputedStyle(doc.getElementById('a')!).visibility).to.equal('visible');
        expect(boxes()).to.deep.equal(before);
      } finally {
        iframe.remove();
      }
    });
  }

  it('shows every level after two seconds if the script never loads; keeps a hidden one hidden', async () => {
    const iframe = page(600);
    await new Promise((r) => iframe.addEventListener('load', r, { once: true }));
    try {
      const doc = iframe.contentDocument!;
      const win = iframe.contentWindow!;
      const el = doc.getElementById('a')!;
      const box1 = [...el.querySelectorAll('li')].find((li) => li.textContent === 'Box 1')!;
      const closed = box1.parentElement!;
      expect(closed.getBoundingClientRect().height).to.equal(0);
      expect(await visibilityAfter(win, el)).to.equal('visible');
      await new Promise((r) => setTimeout(r, 50));
      expect(closed.getBoundingClientRect().height).to.be.at.least(88);
      el.hidden = true;
      expect(win.getComputedStyle(el).display).to.equal('none');
    } finally {
      iframe.remove();
    }
  });
});

/** base.css before <uvalib-confirm> is defined (issue #70): no modal, no outcome text. */
describe('base.css before <uvalib-confirm> is defined', () => {
  it('hides a modal panel and the outcome slots', async () => {
    const iframe = document.createElement('iframe');
    iframe.srcdoc = `<!doctype html><html lang="en"><head>
      <link rel="stylesheet" href="${location.origin}/dist-cdn/base.css" />
      </head><body>
      <uvalib-confirm id="m" modal><span slot="item">Room 101</span></uvalib-confirm>
      <uvalib-confirm id="i"><span slot="item" id="item">Room 101</span>
        <p slot="done" id="done">See My Account.</p><p slot="failed" id="failed">Try later.</p>
        <p slot="unknown" id="unknown">Check My Account.</p></uvalib-confirm>
      </body></html>`;
    document.body.append(iframe);
    await new Promise((r) => iframe.addEventListener('load', r, { once: true }));
    try {
      const doc = iframe.contentDocument!;
      const display = (id: string) =>
        iframe.contentWindow!.getComputedStyle(doc.getElementById(id)!).display;
      expect(display('m')).to.equal('none');
      for (const id of ['done', 'failed', 'unknown']) expect(display(id), id).to.equal('none');
      expect(display('item')).to.not.equal('none');
    } finally {
      iframe.remove();
    }
  });
});

/**
 * base.css before <uvalib-time-slots> is defined: its data comes from script, so the page
 * holds the room it expects with `--uvalib-time-slots-min-height`, which the element keeps
 * while it is `loading` with nothing to show; a hidden one stays hidden.
 */
describe('base.css before <uvalib-time-slots> is defined', function () {
  this.timeout(15000);
  it('holds --uvalib-time-slots-min-height before and after it upgrades (loading), so nothing moves', async () => {
    const iframe = document.createElement('iframe');
    iframe.style.cssText = 'width: 600px; height: 900px; border: 0';
    iframe.srcdoc = `<!doctype html><html lang="en"><head>
      <link rel="stylesheet" href="${location.origin}/dist-cdn/base.css" />
      <style>body { margin: 0 16px }</style></head><body>
      <uvalib-time-slots id="a" loading style="--uvalib-time-slots-min-height: 20rem"></uvalib-time-slots>
      <uvalib-time-slots id="b" loading no-shadow-dom style="--uvalib-time-slots-min-height: 20rem"></uvalib-time-slots>
      <uvalib-time-slots id="h" hidden></uvalib-time-slots>
      <p id="after">After</p></body></html>`;
    document.body.append(iframe);
    await new Promise((r) => iframe.addEventListener('load', r, { once: true }));
    try {
      const doc = iframe.contentDocument!;
      const win = iframe.contentWindow!;
      const top = () => Math.round(doc.getElementById('after')!.getBoundingClientRect().top);
      const rem = parseFloat(win.getComputedStyle(doc.documentElement).fontSize);
      expect(Math.round(doc.getElementById('a')!.getBoundingClientRect().height)).to.equal(
        Math.round(20 * rem),
      );
      expect(win.getComputedStyle(doc.getElementById('h')!).display).to.equal('none');
      const before = top();
      const s = doc.createElement('script');
      s.type = 'module';
      s.src = `${location.origin}/dist-cdn/uvalib-time-slots.js`;
      doc.head.append(s);
      await new Promise((r) => s.addEventListener('load', r, { once: true }));
      type Lit = HTMLElement & { updateComplete: Promise<unknown> };
      for (const id of ['a', 'b', 'h']) await (doc.getElementById(id) as Lit).updateComplete;
      await new Promise((r) => setTimeout(r, 50));
      expect(top()).to.equal(before);
      expect(win.getComputedStyle(doc.getElementById('h')!).display).to.equal('none');
    } finally {
      iframe.remove();
    }
  });
});

/**
 * base.css before <uvalib-copy> is defined (issue #71): the value on the 44px row its button
 * will share, and a <uvalib-metadata> data-copy value with the button's row held under it, so
 * nothing moves when they upgrade.
 */
describe('base.css before <uvalib-copy> is defined', function () {
  this.timeout(15000);
  it('holds the Copy button rows, so nothing moves when they upgrade', async () => {
    const iframe = document.createElement('iframe');
    iframe.style.cssText = 'width: 600px; height: 900px; border: 0';
    iframe.srcdoc = `<!doctype html><html lang="en"><head>
      <link rel="stylesheet" href="${location.origin}/dist-cdn/tokens.css" />
      <link rel="stylesheet" href="${location.origin}/dist-cdn/base.css" />
      <style>body { margin: 0 16px }</style></head><body>
      <uvalib-copy id="a" label="Copy call number">PR6029.R8 N63 1982</uvalib-copy>
      <uvalib-copy id="b" no-shadow-dom label="Copy call number">PR6029.R8 N63 1982</uvalib-copy>
      <uvalib-copy id="h" hidden>X</uvalib-copy>
      <p id="mid">Middle</p>
      <uvalib-metadata><dl><dt>Title</dt><dd>Nineteen eighty-four</dd>
        <dt>Call number</dt><dd data-copy>PR6029.R8 N63 1982</dd></dl></uvalib-metadata>
      <p id="after">After</p></body></html>`;
    document.body.append(iframe);
    await new Promise((r) => iframe.addEventListener('load', r, { once: true }));
    try {
      const doc = iframe.contentDocument!;
      const win = iframe.contentWindow!;
      const top = (id: string) => Math.round(doc.getElementById(id)!.getBoundingClientRect().top);
      expect(win.getComputedStyle(doc.getElementById('h')!).display).to.equal('none');
      const before = [top('mid'), top('after')];
      for (const m of ['uvalib-copy', 'uvalib-metadata']) {
        const s = doc.createElement('script');
        s.type = 'module';
        s.src = `${location.origin}/dist-cdn/${m}.js`;
        doc.head.append(s);
        await new Promise((r) => s.addEventListener('load', r, { once: true }));
      }
      type Lit = HTMLElement & { updateComplete: Promise<unknown> };
      for (const el of doc.querySelectorAll('uvalib-copy, uvalib-metadata'))
        await (el as Lit).updateComplete;
      await new Promise((r) => setTimeout(r, 50));
      expect([top('mid'), top('after')]).to.deep.equal(before);
      expect(win.getComputedStyle(doc.getElementById('h')!).display).to.equal('none');
    } finally {
      iframe.remove();
    }
  });
});

/**
 * base.css before <uvalib-floorplan> is defined: holds the height its map will have once it
 * upgrades (16rem in a narrow frame, 26rem from 48rem wide; `--uvalib-floorplan-height` when
 * set), or `--uvalib-floorplan-min-height` when set, so the page does not jump by the
 * difference, and a hidden one stays hidden.
 */
describe('base.css before <uvalib-floorplan> is defined', function () {
  this.timeout(15000);
  for (const width of [320, 900]) {
    it(`holds the upgraded map's height at ${width}px and keeps hidden elements hidden`, async () => {
      const iframe = document.createElement('iframe');
      iframe.style.cssText = `width: ${width}px; height: 900px; border: 0`;
      iframe.srcdoc = `<!doctype html><html lang="en"><head>
        <link rel="stylesheet" href="${location.origin}/dist-cdn/base.css" />
        <style>body { margin: 0 }</style></head><body>
        <uvalib-floorplan id="d" hide-search></uvalib-floorplan>
        <uvalib-floorplan id="a" style="--uvalib-floorplan-height: 20rem"></uvalib-floorplan>
        <uvalib-floorplan id="h" hidden></uvalib-floorplan>
        <uvalib-floorplan id="m" style="--uvalib-floorplan-min-height: 40rem"></uvalib-floorplan>
        <uvalib-floorplan id="mh" hidden style="--uvalib-floorplan-min-height: 40rem"></uvalib-floorplan>
        <p id="after">After</p></body></html>`;
      document.body.append(iframe);
      await new Promise((r) => iframe.addEventListener('load', r, { once: true }));
      try {
        const doc = iframe.contentDocument!;
        const win = iframe.contentWindow!;
        const rem = parseFloat(win.getComputedStyle(doc.documentElement).fontSize);
        const held = doc.getElementById('d')!.getBoundingClientRect().height;
        expect(Math.round(doc.getElementById('a')!.getBoundingClientRect().height)).to.equal(
          Math.round(20 * rem),
        );
        expect(win.getComputedStyle(doc.getElementById('h')!).display).to.equal('none');
        // --uvalib-floorplan-min-height: a page's own height for the whole plan, held as well.
        expect(Math.round(doc.getElementById('m')!.getBoundingClientRect().height)).to.equal(
          Math.round(40 * rem),
        );
        expect(win.getComputedStyle(doc.getElementById('mh')!).display).to.equal('none');
        const s = doc.createElement('script');
        s.type = 'module';
        s.src = `${location.origin}/dist-cdn/uvalib-floorplan.js`;
        doc.head.append(s);
        await new Promise((r) => s.addEventListener('load', r, { once: true }));
        const el = doc.getElementById('d') as HTMLElement & {
          updateComplete: Promise<unknown>;
          data: unknown;
        };
        el.data = {
          floors: [
            { id: 'f', label: 'F', locations: [{ id: 'a', name: 'A', kind: 'room', x: 1, y: 1 }] },
          ],
        };
        await el.updateComplete;
        const stage = (el.shadowRoot ?? el).querySelector('.fp-stage')!;
        expect(Math.round(held)).to.equal(Math.round(stage.getBoundingClientRect().height));
        expect(Math.round(held)).to.equal(Math.round((width < 768 ? 16 : 26) * rem));
        expect(win.getComputedStyle(doc.getElementById('h')!).display).to.equal('none');
      } finally {
        iframe.remove();
      }
    });
  }
});
