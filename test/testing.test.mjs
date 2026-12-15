// @uvalib/web-components/testing (issue #21), from the built dist/testing. The helpers that
// need a page run against a fake page object, and stubMatomo / waitForUpgrade / matomoQueue
// also against the built CDN files in a real Chromium (playwright, already a devDependency),
// served from a route: nothing reaches the network.
import { test as nodeTest } from 'node:test';
import { retrying } from './helpers/retry.mjs';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** node:test's test, retried on a failure in the release and nightly runs (test/helpers/retry.mjs). */
const test = (name, ...rest) => nodeTest(name, ...rest.slice(0, -1), retrying(rest.at(-1)));

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const testing = await import('../dist/testing/index.js');
const { LIGHTHOUSE_RULES, STRICT_AXE_TAGS, strictAxe, formatViolations, waitForUpgrade } = testing;
const { stubMatomo, matomoQueue } = testing;
const require = createRequire(import.meta.url);

test('exported as ./testing, npm only (not in the CDN build), axe as an optional peer', () => {
  assert.deepEqual(pkg.exports['./testing'], {
    types: './dist/testing/index.d.ts',
    default: './dist/testing/index.js',
  });
  assert.ok(existsSync(join(root, 'dist/testing/index.d.ts')));
  assert.equal(pkg.peerDependenciesMeta['@axe-core/playwright'].optional, true);
  assert.ok(pkg.peerDependencies['@axe-core/playwright']);
  assert.ok(!existsSync(join(root, 'dist-cdn/testing')));
  const manifest = JSON.parse(readFileSync(join(root, 'dist-cdn/manifest.json'), 'utf8'));
  // The integrity list names every dist-cdn file, the skills' accessibility-testing.md included.
  const { integrity, ...rest } = manifest;
  assert.ok(!JSON.stringify(rest).includes('testing'));
  assert.ok(!Object.keys(integrity).some((f) => /(^|\/)testing\//.test(f)));
});

test('the module imports neither Playwright nor @axe-core/playwright up front', () => {
  const src = readFileSync(join(root, 'dist/testing/index.js'), 'utf8');
  assert.ok(!/^\s*import[^(]*from\s*['"](@axe-core|playwright|@playwright)/m.test(src), src);
});

test('LIGHTHOUSE_RULES are the rules the installed Lighthouse turns on', (t) => {
  let file;
  try {
    const lhci = createRequire(require.resolve('@lhci/cli/package.json'));
    const lh = dirname(lhci.resolve('lighthouse/package.json'));
    file = join(lh, 'core/gather/gatherers/accessibility.js');
    t.diagnostic(
      `lighthouse ${JSON.parse(readFileSync(join(lh, 'package.json'), 'utf8')).version}`,
    );
  } catch {
    return t.skip('lighthouse is not installed');
  }
  const src = readFileSync(file, 'utf8');
  const enabled = [...src.matchAll(/'([a-z0-9-]+)':\s*\{enabled:\s*true\}/g)].map((m) => m[1]);
  assert.ok(enabled.length > 10, 'could not read the rules from Lighthouse');
  assert.deepEqual([...LIGHTHOUSE_RULES].sort(), enabled.sort());
});

test('the accessibility-testing reference lists the same rules as its hand-written alternative', () => {
  const doc = readFileSync(
    join(root, 'skills/uvalib-web-components/reference/accessibility-testing.md'),
    'utf8',
  );
  for (const id of LIGHTHOUSE_RULES) assert.ok(doc.includes(`'${id}'`), id);
  assert.ok(
    doc.includes('@uvalib/web-components/testing'),
    'the reference does not use the helpers',
  );
});

/** A fake page: records calls; evaluate and waitForFunction resolve at once. */
function fakePage() {
  const calls = [];
  return {
    calls,
    async waitForFunction(_fn, arg, options) {
      calls.push(['waitForFunction', arg, options]);
    },
    async evaluate(_fn, arg) {
      calls.push(['evaluate', arg]);
    },
    async route(match, handler) {
      calls.push(['route', match, handler]);
    },
    async addInitScript(script) {
      calls.push(['addInitScript', script.content]);
    },
  };
}

/** A fake AxeBuilder recording how strictAxe configures it. */
function fakeBuilder(log, violations = []) {
  return class {
    constructor({ page }) {
      log.push(['new', !!page]);
    }
    options(o) {
      log.push(['options', o]);
      return this;
    }
    include(s) {
      log.push(['include', s]);
      return this;
    }
    exclude(s) {
      log.push(['exclude', s]);
      return this;
    }
    async analyze() {
      log.push(['analyze']);
      return { violations };
    }
  };
}

test('strictAxe: waits for the upgrade, then the strict tags and every Lighthouse rule', async () => {
  const page = fakePage();
  const log = [];
  const result = await strictAxe(page, {
    AxeBuilder: fakeBuilder(log),
    include: 'main',
    exclude: ['.map', 'iframe.preview'],
  });
  assert.deepEqual(result, { violations: [] });
  assert.deepEqual(
    page.calls.map((c) => c[0]),
    ['waitForFunction', 'evaluate'],
  );
  assert.equal(page.calls[0][1], 'site-page');
  assert.deepEqual(log[0], ['new', true]);
  const [, options] = log[1];
  assert.deepEqual(options.runOnly, { type: 'tag', values: [...STRICT_AXE_TAGS] });
  assert.deepEqual(Object.keys(options.rules), [...LIGHTHOUSE_RULES]);
  assert.ok(Object.values(options.rules).every((r) => r.enabled === true));
  assert.deepEqual(log.slice(2), [
    ['include', 'main'],
    ['exclude', '.map'],
    ['exclude', 'iframe.preview'],
    ['analyze'],
  ]);
  assert.deepEqual(STRICT_AXE_TAGS, [
    'wcag2a',
    'wcag2aa',
    'wcag21a',
    'wcag21aa',
    'wcag22aa',
    'best-practice',
  ]);
});

test('strictAxe without @axe-core/playwright: a clear error naming the package', async (t) => {
  try {
    require.resolve('@axe-core/playwright');
    return t.skip('@axe-core/playwright is installed here');
  } catch {
    /* not installed: the case under test */
  }
  await assert.rejects(strictAxe(fakePage()), /strictAxe needs @axe-core\/playwright/);
});

test('waitForUpgrade: a selector and a timeout', async () => {
  const page = fakePage();
  await waitForUpgrade(page, { selector: 'uvalib-card', timeout: 500 });
  assert.deepEqual(page.calls, [
    ['waitForFunction', 'uvalib-card', { timeout: 500 }],
    ['evaluate', 'uvalib-card'],
  ]);
});

test('formatViolations: one line per violation', () => {
  assert.deepEqual(
    formatViolations([
      { id: 'target-size', impact: 'serious', nodes: [{ target: ['a.x'] }, { target: ['b'] }] },
      { id: 'region', impact: null, nodes: [{ target: ['iframe', 'p'] }] },
    ]),
    ['serious target-size: a.x, b', 'unknown region: iframe p'],
  );
});

test('stubMatomo: routes matomo.js and matomo.php only; siteId adds an init script', async () => {
  const page = fakePage();
  await stubMatomo(page, { siteId: 42 });
  const [, match, handler] = page.calls[0];
  assert.equal(match(new URL('https://analytics.lib.virginia.edu/matomo.js')), true);
  assert.equal(match(new URL('https://example.org/x/matomo.php')), true);
  assert.equal(match(new URL('https://example.org/matomo.json')), false);
  const fulfilled = [];
  const route = (url) => ({
    request: () => ({ url: () => url }),
    fulfill: async (r) => fulfilled.push(r),
  });
  await handler(route('https://analytics.lib.virginia.edu/matomo.js'));
  await handler(route('https://analytics.lib.virginia.edu/matomo.php?idsite=42'));
  assert.deepEqual(fulfilled, [
    { status: 200, contentType: 'text/javascript', body: '' },
    { status: 204, body: '' },
  ]);
  assert.equal(page.calls[1][0], 'addInitScript');
  assert.match(page.calls[1][1], /"42"/);
  const bare = fakePage();
  await stubMatomo(bare);
  assert.deepEqual(
    bare.calls.map((c) => c[0]),
    ['route'],
  );
});

test('in Chromium: stubMatomo, waitForUpgrade and matomoQueue on a CDN page', async (t) => {
  const { chromium } = await import('playwright');
  let browser;
  try {
    browser = await chromium.launch();
  } catch (err) {
    return t.skip(`Chromium is not available: ${err.message.split('\n')[0]}`);
  }
  t.after(() => browser.close());
  const PAGE = `<!doctype html><html lang="en"><head><title>Test</title>
    <script type="module" src="/site-page.js"></script></head><body>
    <site-page no-alerts><h1>Search</h1><p>Body</p></site-page>
    <script type="module">
      import { createSearchTracker } from '/analytics.js';
      window.search = () => createSearchTracker().settled({ query: 'rotunda', category: 'Keyword', count: 0 });
    </script></body></html>`;
  const open = async (init) => {
    const context = await browser.newContext({ serviceWorkers: 'block' });
    const page = await context.newPage();
    const requests = [];
    page.on('request', (r) => requests.push(new URL(r.url()).host));
    // Everything off the test host is aborted (registered first, so tried last).
    await page.route('**/*', (route) => {
      const url = new URL(route.request().url());
      if (url.host !== 'wc.test') return route.abort();
      if (url.pathname === '/')
        return route.fulfill({ status: 200, contentType: 'text/html', body: PAGE });
      const file = join(root, 'dist-cdn', url.pathname);
      if (!existsSync(file)) return route.fulfill({ status: 404, body: '' });
      return route.fulfill({
        status: 200,
        contentType: 'text/javascript',
        body: readFileSync(file, 'utf8'),
      });
    });
    await stubMatomo(page, { siteId: 7 });
    if (init) await page.addInitScript({ content: init });
    await page.goto('https://wc.test/');
    await waitForUpgrade(page);
    await page.waitForFunction(() => customElements.get('site-analytics'), undefined);
    await waitForUpgrade(page, { selector: 'site-analytics' });
    return { page, requests };
  };

  const { page, requests } = await open();
  const upgraded = await page.evaluate(
    () => !!document.querySelector('site-page')?.shadowRoot?.querySelector('site-header'),
  );
  assert.equal(upgraded, true);
  // The stub answered matomo.js (an empty script), so the queue is still the page's own.
  await page.waitForFunction(() =>
    performance.getEntriesByType('resource').some((e) => e.name.endsWith('/matomo.js')),
  );
  await page.evaluate(() => window.search());
  const queue = await matomoQueue(page);
  assert.deepEqual(
    queue.find((c) => c[0] === 'setSiteId'),
    ['setSiteId', '7'],
  );
  assert.ok(queue.some((c) => c[0] === 'trackPageView'));
  assert.deepEqual(
    queue.find((c) => c[0] === 'trackSiteSearch'),
    ['trackSiteSearch', 'rotunda', 'Keyword', 0],
  );
  assert.ok(requests.includes('analytics.lib.virginia.edu'), requests.join());

  // Do Not Track: no Matomo, no page view, no search.
  const dnt = await open(
    `Object.defineProperty(Navigator.prototype, 'doNotTrack', { get: () => '1' });`,
  );
  await dnt.page.evaluate(() => window.search());
  assert.deepEqual(await matomoQueue(dnt.page), []);
});

test('strictAxe with a frame (issue #76): include and exclude inside it, the wait inside it', async () => {
  const frameCalls = [];
  const frame = {
    async waitForFunction(_fn, arg, options) {
      frameCalls.push(['waitForFunction', arg, options]);
    },
    async evaluate(_fn, arg) {
      frameCalls.push(['evaluate', arg]);
    },
  };
  const page = fakePage();
  page.waitForSelector = async (sel, options) => {
    page.calls.push(['waitForSelector', sel, options]);
    return { contentFrame: async () => frame };
  };
  const log = [];
  await strictAxe(page, {
    AxeBuilder: fakeBuilder(log),
    frame: 'iframe#app',
    include: 'main',
    exclude: '.third-party',
  });
  assert.deepEqual(page.calls, [['waitForSelector', 'iframe#app', {}]]);
  // Every custom element in the frame, at least one, then their updateComplete.
  assert.deepEqual(frameCalls, [
    ['waitForFunction', { sel: null, atLeastOne: true }, {}],
    ['evaluate', { sel: null }],
  ]);
  assert.deepEqual(log.slice(2), [
    ['include', ['iframe#app', 'main']],
    ['exclude', ['iframe#app', '.third-party']],
    ['analyze'],
  ]);

  // No include: the frame itself; a selector and timeout for the wait; or no wait at all.
  const page2 = fakePage();
  page2.waitForSelector = page.waitForSelector;
  frameCalls.length = 0;
  const log2 = [];
  await strictAxe(page2, {
    AxeBuilder: fakeBuilder(log2),
    frame: 'iframe',
    upgrade: { selector: 'uvalib-card', timeout: 900 },
  });
  assert.deepEqual(frameCalls[0], [
    'waitForFunction',
    { sel: 'uvalib-card', atLeastOne: true },
    { timeout: 900 },
  ]);
  assert.deepEqual(log2.slice(2), [['include', ['iframe', 'html']], ['analyze']]);
  const page3 = fakePage();
  const log3 = [];
  await strictAxe(page3, { AxeBuilder: fakeBuilder(log3), upgrade: false });
  assert.deepEqual(page3.calls, []);
  assert.deepEqual(log3.slice(2), [['analyze']]);
});

test('waitForUpgrade with a frame: a Frame object, or a clear error without waitForSelector', async () => {
  const calls = [];
  const frame = {
    async waitForFunction(_fn, arg) {
      calls.push(arg);
    },
    async evaluate() {},
  };
  await waitForUpgrade(fakePage(), { frame });
  assert.deepEqual(calls, [{ sel: null, atLeastOne: true }]);
  await assert.rejects(
    waitForUpgrade(fakePage(), { frame: 'iframe' }),
    /needs a Playwright Page \(waitForSelector\); pass its Frame instead/,
  );
});

test('in Chromium: strictAxe audits an App inside a sandboxed iframe (issue #76)', async (t) => {
  const { chromium } = await import('playwright');
  let browser;
  try {
    browser = await chromium.launch();
  } catch (err) {
    return t.skip(`Chromium is not available: ${err.message.split('\n')[0]}`);
  }
  t.after(() => browser.close());
  // The App: a card whose script is added only after a delay, as an App starts after its host
  // answers; `bad` adds an image without alt text inside the frame.
  const app = (bad) => `<!doctype html><html lang="en"><head><title>App</title></head><body>
    <main><h1>Hours</h1><uvalib-card href="https://www.library.virginia.edu/"><span slot="heading">Clemons</span></uvalib-card>
    ${bad ? '<img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">' : ''}</main>
    <script>setTimeout(() => { const s = document.createElement('script'); s.type = 'module';
      s.src = 'https://wc.test/uvalib-card.js'; document.head.append(s); }, 300);</script>
    </body></html>`;
  const host = (bad) => `<!doctype html><html lang="en"><head><title>Host</title></head><body>
    <h1>Fake host</h1><img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">
    <iframe title="App" sandbox="allow-scripts" src="https://app.test/${bad ? 'bad' : 'good'}"></iframe>
    </body></html>`;
  const page = await (await browser.newContext({ serviceWorkers: 'block' })).newPage();
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    const headers = { 'access-control-allow-origin': '*' };
    if (url.host === 'host.test')
      return route.fulfill({ contentType: 'text/html', body: host(url.pathname === '/bad') });
    if (url.host === 'app.test')
      return route.fulfill({ contentType: 'text/html', body: app(url.pathname === '/bad') });
    if (url.host !== 'wc.test') return route.abort();
    const file = join(root, 'dist-cdn', url.pathname);
    if (!existsSync(file)) return route.fulfill({ status: 404, body: '', headers });
    return route.fulfill({
      contentType: 'text/javascript',
      body: readFileSync(file, 'utf8'),
      headers,
    });
  });
  for (const bad of [false, true]) {
    await page.goto(`https://host.test/${bad ? 'bad' : ''}`);
    const { violations, passes } = await strictAxe(page, { frame: 'iframe' });
    // The host page's image without alt is never reported: only the frame is audited.
    const targets = violations.flatMap((v) => v.nodes.map((n) => n.target));
    assert.ok(
      targets.every((tg) => Array.isArray(tg) && tg[0] === 'iframe'),
      JSON.stringify(targets),
    );
    if (bad) assert.deepEqual(formatViolations(violations), ['critical image-alt: iframe img']);
    else assert.deepEqual(formatViolations(violations), []);
    // axe looked inside the frame, after the card upgraded.
    assert.ok(passes.some((r) => r.nodes.some((n) => n.target.length > 1)));
    const upgraded = await page
      .frameLocator('iframe')
      .locator('uvalib-card')
      .evaluate((el) => !!el.shadowRoot && el.matches(':defined'));
    assert.equal(upgraded, true);
  }
});

test('strictAxe backdrop (issue #81): needs a frame; painted for the run, then put back', async () => {
  await assert.rejects(
    strictAxe(fakePage(), { AxeBuilder: fakeBuilder([]), backdrop: '#000' }),
    /backdrop needs frame/,
  );
  const order = [];
  const frame = {
    async waitForFunction() {},
    async evaluate(fn, arg) {
      order.push([fn.name, arg]);
      if (fn.name !== 'paintBackdrop') return undefined;
      return arg === 'banana' || arg === '' ? null : arg === 'white' ? false : ['', ''];
    },
  };
  const page = fakePage();
  page.waitForSelector = async () => ({ contentFrame: async () => frame });
  const log = [];
  const Builder = fakeBuilder(log);
  class Failing extends Builder {
    async analyze() {
      order.push(['analyze']);
      throw new Error('axe failed');
    }
  }
  await strictAxe(page, { AxeBuilder: Builder, frame: 'iframe', backdrop: '#212121' });
  assert.deepEqual(
    order.filter(([n]) => n !== 'rendered'),
    [
      ['paintBackdrop', '#212121'],
      ['unpaintBackdrop', ['', '']],
    ],
  );
  // Taken off even when axe fails; a colour that is not one is an error, nothing painted.
  order.length = 0;
  await assert.rejects(
    strictAxe(page, { AxeBuilder: Failing, frame: 'iframe', backdrop: '#212121', upgrade: false }),
    /axe failed/,
  );
  assert.deepEqual(order, [
    ['paintBackdrop', '#212121'],
    ['analyze'],
    ['unpaintBackdrop', ['', '']],
  ]);
  await assert.rejects(
    strictAxe(page, { AxeBuilder: Builder, frame: 'iframe', backdrop: 'banana', upgrade: false }),
    /"banana" is not a CSS colour/,
  );
  await assert.rejects(
    strictAxe(page, { AxeBuilder: Builder, frame: 'iframe', backdrop: '', upgrade: false }),
    /"" is not a CSS colour/,
  );
  // An opaque root: nothing painted, nothing to take off.
  order.length = 0;
  await strictAxe(page, {
    AxeBuilder: Builder,
    frame: 'iframe',
    backdrop: 'white',
    upgrade: false,
  });
  assert.deepEqual(order, [['paintBackdrop', 'white']]);
});

test('in Chromium: strictAxe checks a transparent App on its host’s backdrop (issue #81)', async (t) => {
  const { chromium } = await import('playwright');
  let browser;
  try {
    browser = await chromium.launch();
  } catch (err) {
    return t.skip(`Chromium is not available: ${err.message.split('\n')[0]}`);
  }
  t.after(() => browser.close());
  // A transparent App with grey text: 5.7:1 on white, 2.9:1 on the dark host's #212121.
  // `/opaque` paints its own white root, as an App's opaque fallback does.
  const app = (
    opaque,
  ) => `<!doctype html><html lang="en" style="color-scheme: light dark"><head><title>App</title>
    <style>html, body { background: transparent; } p { color: #666; }
    ${opaque === 'root' ? 'html { background: #fff; }' : opaque === 'body' ? 'body { background: #fff; }' : ''}</style></head>
    <body><main><p>Open until 2am</p></main></body></html>`;
  // The dark host paints its card (the iframe's parent), not its body; `/iframe` paints the
  // <iframe> element itself.
  const host = (path) => `<!doctype html><html lang="en"><head><title>Host</title></head><body>
    <h1>Fake host</h1><div style="background: ${path.startsWith('/dark') ? '#212121' : 'transparent'}; padding: 8px">
    <iframe title="App" sandbox="allow-scripts" src="https://app.test${path.endsWith('opaque') ? '/opaque' : path.endsWith('body') ? '/body' : '/'}"
      ${path === '/iframe' ? 'style="background: #303030"' : ''}></iframe></div></body></html>`;
  const page = await (await browser.newContext({ serviceWorkers: 'block' })).newPage();
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.host === 'host.test')
      return route.fulfill({ contentType: 'text/html', body: host(url.pathname) });
    if (url.host === 'app.test')
      return route.fulfill({
        contentType: 'text/html',
        body: app(url.pathname.slice(1).replace('opaque', 'root')),
      });
    return route.abort();
  });
  const opts = { frame: 'iframe', upgrade: false };
  const contrast = (r) =>
    formatViolations(r.violations).filter((v) => v.includes('color-contrast'));
  const rootStyle = () =>
    page
      .frameLocator('iframe')
      .locator('html')
      .evaluate((el) => [el.style.backgroundColor, el.style.colorScheme]);

  await page.goto('https://host.test/dark');
  // Without a backdrop axe takes the transparent page as white: the dark host's failure is missed.
  assert.deepEqual(contrast(await strictAxe(page, opts)), []);
  assert.deepEqual(contrast(await strictAxe(page, { ...opts, backdrop: 'host' })), [
    'serious color-contrast: iframe p',
  ]);
  assert.deepEqual(await rootStyle(), ['', 'light dark']);
  // The light host: the canvas (white) behind a transparent card.
  await page.goto('https://host.test/light');
  assert.deepEqual(contrast(await strictAxe(page, { ...opts, backdrop: 'host' })), []);
  // A colour as given.
  assert.deepEqual(contrast(await strictAxe(page, { ...opts, backdrop: '#303030' })), [
    'serious color-contrast: iframe p',
  ]);
  assert.deepEqual(await rootStyle(), ['', 'light dark']);
  // The <iframe> element's own background counts.
  await page.goto('https://host.test/iframe');
  assert.deepEqual(contrast(await strictAxe(page, { ...opts, backdrop: 'host' })), [
    'serious color-contrast: iframe p',
  ]);
  // An App painting its own opaque root: the host does not show through, nothing is painted.
  await page.goto('https://host.test/dark-opaque');
  assert.deepEqual(contrast(await strictAxe(page, { ...opts, backdrop: 'host' })), []);
  assert.deepEqual(await rootStyle(), ['', 'light dark']);
  // Nor one whose opaque body paints the canvas (a transparent root passes it on).
  await page.goto('https://host.test/dark-body');
  assert.deepEqual(contrast(await strictAxe(page, { ...opts, backdrop: 'host' })), []);
  assert.deepEqual(await rootStyle(), ['', 'light dark']);
});
