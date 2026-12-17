// <uvalib-floorplan>'s lazy parts on the CDN build (src/components/uvalib-floorplan/lazy.ts):
// routing, the call-number lookups and the answer sentences (catalog.js) are chunks of their own
// that only import() reaches, and a page loads each only when it is used. Needs `pnpm build`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { moduleGraph } from '../scripts/bundle-sizes.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cdn = join(root, 'dist-cdn');
const LAZY = /chunks\/routing-|chunks\/call-number-|(^|\/)catalog\.js$/;
const kind = (f) =>
  /routing-/.test(f) ? 'routing' : /call-number-/.test(f) ? 'callNumber' : 'sentences';

test('the floorplan entry reaches routing, call-number and catalog.js only through import()', () => {
  const core = moduleGraph('uvalib-floorplan.js', { staticOnly: true });
  const lazy = moduleGraph('uvalib-floorplan.js').filter((f) => !core.includes(f));
  assert.deepEqual(
    core.filter((f) => LAZY.test(f)),
    [],
    `static: ${core.join()}`,
  );
  assert.deepEqual(lazy.map(kind).sort(), ['callNumber', 'routing', 'sentences'], lazy.join());
  for (const f of lazy) assert.ok(LAZY.test(f), `${f} is lazy`);
  // Each is a file of its own on the CDN, loaded relative to the entry.
  const entry = readFileSync(join(cdn, 'uvalib-floorplan.js'), 'utf8');
  for (const f of lazy) assert.ok(entry.includes(`import("./${f}")`), `import("./${f}")`);
  // catalog.js still imports nothing (not even lazily).
  assert.doesNotMatch(readFileSync(join(cdn, 'catalog.js'), 'utf8'), /\bimport\b/);
});

async function launchers() {
  const pw = await import('playwright');
  const wanted = (process.env.UVALIB_BROWSERS || 'chromium').toLowerCase();
  const engines = wanted.includes('all') ? ['chromium', 'firefox', 'webkit'] : wanted.split(',');
  return engines.map((name) => ({
    name,
    async launch() {
      try {
        return await pw[name].launch();
      } catch (err) {
        if (name !== 'chromium') throw err;
        return pw.chromium.launch({ channel: 'chrome' });
      }
    },
  }));
}

const TYPES = { '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css' };

/** A page with the CDN build at https://cdn.test/v1/ and `body` as its markup. */
async function open(browser, body) {
  const page = await browser.newPage();
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin === 'https://page.test')
      return route.fulfill({
        contentType: 'text/html',
        body: `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Plan</title>
          <script type="module" src="https://cdn.test/v1/uvalib-floorplan.js"></script></head>
          <body>${body}</body></html>`,
      });
    if (url.origin === 'https://cdn.test' && url.pathname.startsWith('/v1/')) {
      const file = join(cdn, url.pathname.slice(4));
      try {
        return route.fulfill({
          contentType: TYPES[extname(file)] ?? 'application/octet-stream',
          headers: { 'access-control-allow-origin': '*', 'timing-allow-origin': '*' },
          body: readFileSync(file),
        });
      } catch {
        return route.fulfill({ status: 404, body: '' });
      }
    }
    return route.abort();
  });
  await page.goto('https://page.test/');
  await page.waitForFunction(
    () => document.querySelector('uvalib-floorplan')?.shadowRoot?.querySelector('.fp-shell'),
    null,
    { timeout: 20000 },
  );
  return page;
}

/** The lazy parts the page has loaded, by name, from its resource timing entries. */
const loadedParts = (page) =>
  page.evaluate(() =>
    performance
      .getEntriesByType('resource')
      .map((e) => new URL(e.name).pathname)
      .filter((p) => /\/chunks\/(routing|call-number)-|\/catalog\.js$/.test(p))
      .map((p) =>
        p.includes('/routing-')
          ? 'routing'
          : p.includes('/call-number-')
            ? 'callNumber'
            : 'sentences',
      )
      .sort(),
  );

for (const engine of await launchers()) {
  test(`${engine.name}: a plan loads none of them up front, and each on first use`, async (t) => {
    let browser;
    try {
      browser = await engine.launch();
    } catch (err) {
      return t.skip(`${engine.name} is not available: ${err.message.split('\n')[0]}`);
    }
    t.after(() => browser.close());

    const page = await open(browser, '<uvalib-floorplan library="shannon"></uvalib-floorplan>');
    assert.deepEqual(await loadedParts(page), [], 'nothing lazy on the first load');

    // A call number by script: its lookup and its sentence, not routing.
    const detail = await page.evaluate(async () => {
      const el = document.querySelector('uvalib-floorplan');
      const event = new Promise((r) =>
        el.addEventListener('uvalib-floorplan-call-number', (e) => r(e.detail), { once: true }),
      );
      el.findCallNumber('PR6029.R8 N63 1982');
      return event;
    });
    assert.equal(detail.status, 'found');
    assert.match(detail.sentence, /PR6029\.R8 N63 1982 is on the fourth floor of Shannon/);
    assert.deepEqual(await loadedParts(page), ['callNumber', 'sentences']);

    // A tour (an unknown one: no route, but the routing code decides that): the routing chunk,
    // then the route event.
    const routed = await page.evaluate(async () => {
      const el = document.querySelector('uvalib-floorplan');
      const event = new Promise((r) =>
        el.addEventListener('uvalib-floorplan-route', (e) => r('route' in e.detail), {
          once: true,
        }),
      );
      el.showTour('no-such-tour');
      return event;
    });
    assert.equal(routed, true);
    assert.deepEqual(await loadedParts(page), ['callNumber', 'routing', 'sentences']);
  });

  test(`${engine.name}: the answer view loads its sentence and lookup, not routing`, async (t) => {
    let browser;
    try {
      browser = await engine.launch();
    } catch (err) {
      return t.skip(`${engine.name} is not available: ${err.message.split('\n')[0]}`);
    }
    t.after(() => browser.close());
    const page = await open(
      browser,
      '<uvalib-floorplan library="shannon" answer call-number="PR6029.R8 N63 1982"></uvalib-floorplan>',
    );
    await page.waitForFunction(() =>
      document
        .querySelector('uvalib-floorplan')
        .shadowRoot.querySelector('.fp-answer-text')
        ?.textContent.includes('fourth floor'),
    );
    assert.deepEqual(await loadedParts(page), ['callNumber', 'sentences']);
  });
}
