// <uvalib-floorplan>'s lazy routing on the CDN build (src/components/uvalib-floorplan/lazy.ts):
// routing.ts is a chunk of its own that only import() reaches, loaded only when Directions or a
// tour is used; the call-number lookups and the sentences (catalog.js) stay in the first load.
// Needs `pnpm build`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { moduleGraph } from '../scripts/bundle-sizes.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cdn = join(root, 'dist-cdn');

test('the floorplan entry reaches routing only through import(); catalog.js is in its first load', () => {
  const core = moduleGraph('uvalib-floorplan.js', { staticOnly: true });
  const lazy = moduleGraph('uvalib-floorplan.js').filter((f) => !core.includes(f));
  assert.equal(lazy.length, 1, lazy.join());
  assert.match(lazy[0], /^chunks\/routing-[\w-]+\.js$/);
  assert.ok(!core.some((f) => /routing-/.test(f)), `static: ${core.join()}`);
  assert.ok(core.includes('catalog.js'), `static: ${core.join()}`);
  // The call-number lookups are in the entry itself, not a chunk of their own.
  assert.ok(!moduleGraph('uvalib-floorplan.js').some((f) => /call-number/.test(f)));
  const entry = readFileSync(join(cdn, 'uvalib-floorplan.js'), 'utf8');
  assert.ok(entry.includes(`import("./${lazy[0]}")`), `import("./${lazy[0]}")`);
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

/** Has the page loaded the routing chunk (its resource timing entries)? */
const routingLoaded = (page) =>
  page.evaluate(() =>
    performance
      .getEntriesByType('resource')
      .some((e) => /\/chunks\/routing-/.test(new URL(e.name).pathname)),
  );

for (const engine of await launchers()) {
  test(`${engine.name}: a plan and its call numbers load no routing; a tour loads it`, async (t) => {
    let browser;
    try {
      browser = await engine.launch();
    } catch (err) {
      return t.skip(`${engine.name} is not available: ${err.message.split('\n')[0]}`);
    }
    t.after(() => browser.close());

    const page = await open(browser, '<uvalib-floorplan library="shannon"></uvalib-floorplan>');
    assert.equal(await routingLoaded(page), false, 'no routing on the first load');

    // A call number by script: synchronous, as in 1.27.0, with its sentence; no routing.
    const r = await page.evaluate(() => {
      const el = document.querySelector('uvalib-floorplan');
      let detail = null;
      el.addEventListener('uvalib-floorplan-call-number', (e) => (detail = e.detail), {
        once: true,
      });
      const matches = el.findCallNumber('PR6029.R8 N63 1982');
      return { n: matches.length, detail };
    });
    assert.ok(r.n > 0);
    assert.equal(r.detail.status, 'found');
    assert.match(r.detail.sentence, /PR6029\.R8 N63 1982 is on the fourth floor of Shannon/);
    assert.equal(await routingLoaded(page), false);

    // A tour (an unknown one: no route, but the routing code decides that): the routing chunk,
    // then the route event.
    const routed = await page.evaluate(async () => {
      const el = document.querySelector('uvalib-floorplan');
      const event = new Promise((res) =>
        el.addEventListener('uvalib-floorplan-route', (e) => res('route' in e.detail), {
          once: true,
        }),
      );
      el.showTour('no-such-tour');
      return event;
    });
    assert.equal(routed, true);
    assert.equal(await routingLoaded(page), true);
  });

  test(`${engine.name}: the answer view loads no routing`, async (t) => {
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
    assert.equal(await routingLoaded(page), false);
  });
}
