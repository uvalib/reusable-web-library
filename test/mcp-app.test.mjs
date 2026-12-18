// Issue #66: an MCP App view built from the package. examples/mcp-app is bundled with Vite into
// one HTML file and loaded in a sandboxed, 320px-wide iframe (no allow-same-origin, so storage
// throws) under the strict CSP of an MCP App frame. Nothing may be requested or blocked, every
// component must upgrade and render its data, the font fallback must be what renders, the
// host theme must apply, and the content's height must not depend on the frame's.
// Needs `pnpm build` first (the example imports the package's dist through its exports).
import { test as nodeTest } from 'node:test';
import { retrying } from './helpers/retry.mjs';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** node:test's test, retried on a failure in the release and nightly runs (test/helpers/retry.mjs). */
const test = (name, ...rest) => nodeTest(name, ...rest.slice(0, -1), retrying(rest.at(-1)));

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CSP =
  "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:";
const TAGS = [
  'site-alerts',
  'library-weekly-hours',
  'events-section',
  'uvalib-chip-group',
  'uvalib-card',
  'uvalib-card-grid',
  'uvalib-pager',
  'uvalib-metadata',
  'uvalib-citation',
  'uvalib-dialog',
  'uvalib-copy',
];

/**
 * The components the test fixture adds (test/fixtures/mcp-app): those an App uses that the
 * example leaves out (a real App is one focused view per tool), and some that use storage or
 * history.
 */
const FIXTURE_TAGS = [
  'site-alerts',
  'uvalib-tabs',
  'uvalib-chip-group',
  'uvalib-card',
  'uvalib-card-grid',
  'uvalib-citation',
  'uvalib-tree',
  'uvalib-time-slots',
  'uvalib-confirm',
  'uvalib-floorplan',
];

const builds = new Map();
/**
 * An App, built once into a temporary folder with the example's Vite config: the single HTML
 * file's text. `dir` is the App's folder (its index.html and main.js).
 */
async function buildApp(dir = 'examples/mcp-app') {
  if (builds.has(dir)) return builds.get(dir);
  const { build } = await import('vite');
  const outDir = mkdtempSync(join(tmpdir(), 'uvalib-mcp-app-'));
  try {
    await build({
      configFile: join(root, 'examples/mcp-app/vite.config.mjs'),
      root: join(root, dir),
      build: { outDir },
      logLevel: 'error',
    });
    builds.set(dir, readFileSync(join(outDir, 'index.html'), 'utf8'));
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
  return builds.get(dir);
}
const buildExample = () => buildApp();

test('the example builds to one HTML file that references nothing outside it', async () => {
  const html = await buildExample();
  assert.doesNotMatch(html, /<script[^>]+\bsrc=/i, 'an external script');
  assert.doesNotMatch(html, /<link\b/i, 'a link element (stylesheet, preload, icon)');
  assert.doesNotMatch(html, /@import\b/, 'a CSS @import');
  assert.doesNotMatch(html, /url\(\s*['"]?(https?:)?\/\//i, 'a CSS url() off the page');
  assert.doesNotMatch(html, /typekit|static\.lib\.virginia\.edu/, 'Adobe Fonts or the logo host');
  // The library's own stylesheets are inline: the font fallback faces and the role tokens.
  assert.match(html, /UVA Franklin Fallback/);
  assert.match(html, /--uva-color-surface:\s*light-dark/);
});

/** Chromium (the bundled build, else the installed Chrome), Firefox and WebKit if asked for. */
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

for (const engine of await launchers()) {
  test(`${engine.name}: the built App runs in a sandboxed 320px frame under the strict CSP`, async (t) => {
    const html = await buildExample();
    let browser;
    try {
      browser = await engine.launch();
    } catch (err) {
      return t.skip(`${engine.name} is not available: ${err.message.split('\n')[0]}`);
    }
    t.after(() => browser.close());
    const context = await browser.newContext({ viewport: { width: 800, height: 900 } });
    const page = await context.newPage();
    const host = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Host</title></head><body style="margin:0">
      <iframe title="UVA Library" sandbox="allow-scripts" src="https://app.test/"
        style="width:320px;height:600px;border:0;display:block"></iframe></body></html>`;
    const requests = [];
    await page.route('**/*', (route) => {
      const url = route.request().url();
      if (url === 'https://host.test/')
        return route.fulfill({ status: 200, contentType: 'text/html', body: host });
      if (url === 'https://app.test/')
        return route.fulfill({
          status: 200,
          contentType: 'text/html',
          headers: { 'content-security-policy': CSP },
          body: html.replace(
            '<head>',
            // Before any other script: record every CSP violation the App meets.
            `<head><script>window.__violations=[];document.addEventListener('securitypolicyviolation',e=>__violations.push(e.violatedDirective+' '+e.blockedURI))</script>`,
          ),
        });
      requests.push(url);
      return route.abort();
    });
    page.on('request', (r) => {
      if (!['https://host.test/', 'https://app.test/'].includes(r.url())) requests.push(r.url());
    });
    const errors = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto('https://host.test/');
    const frame = await (await page.waitForSelector('iframe')).contentFrame();
    await frame.waitForFunction((tags) => tags.every((t) => customElements.get(t)), TAGS, {
      timeout: 10_000,
    });
    await frame.waitForFunction(
      () =>
        document.querySelector('library-weekly-hours').state === 'ready' &&
        document.querySelector('events-section').state === 'ready',
      null,
      { timeout: 10_000 },
    );

    const state = await frame.evaluate(() => {
      const r = (sel) => {
        const el = document.querySelector(sel);
        return el.shadowRoot ?? el;
      };
      const text = (n) => (n?.textContent ?? '').replace(/\s+/g, ' ').trim();
      let storage = 'available';
      try {
        localStorage.getItem('x');
      } catch {
        storage = 'blocked';
      }
      return {
        storage,
        alerts: [...r('site-alerts').querySelectorAll('.list > .alert .title')].map(text),
        hoursRows: r('library-weekly-hours').querySelectorAll('tbody tr').length,
        events: r('events-section').querySelectorAll('.event:not(.event-placeholder)').length,
        cards: [...document.querySelectorAll('uvalib-card')].map(
          (c) => !!c.shadowRoot?.querySelector('a[href]'),
        ),
        pager: text(r('uvalib-pager')),
        citation: text(
          r('uvalib-citation').querySelector('.citation, [part~=citation]') ?? r('uvalib-citation'),
        ),
        chips: r('uvalib-chip-group').querySelectorAll('input[type=radio]').length,
        authors: text(document.querySelector('#record-authors')),
        availability: [
          document.querySelector('#record-availability').hidden,
          document.querySelector('#record-availability > .uvalib-badge').className,
          text(document.querySelector('#record-availability')),
        ],
        violations: window.__violations,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        bodyFont: getComputedStyle(document.body).fontFamily,
        fallback: [...document.fonts]
          .filter((f) => f.family.replace(/["']/g, '') === 'UVA Franklin Fallback')
          .map((f) => f.status),
        franklin: [...document.fonts].some((f) => /franklin-gothic-urw/i.test(f.family)),
      };
    });
    assert.equal(state.storage, 'blocked', 'the frame is sandboxed without same-origin');
    assert.deepEqual(state.alerts, ['Information: Clemons Library']);
    assert.ok(state.hoursRows >= 1, 'the week has its Building hours row');
    assert.equal(state.events, 2);
    assert.deepEqual(state.cards, [true, true]);
    assert.match(state.pager, /Showing 2 of 40/);
    assert.match(state.citation, /Actress of Padua/);
    assert.equal(state.chips, 2);
    // catalog.js (issue #74): each person once, and the availability badge
    assert.equal(state.authors, 'Smith, Richard Penn, 1799-1854');
    assert.deepEqual(state.availability, [
      false,
      'uvalib-badge uvalib-badge--status uvalib-badge--on-shelf',
      'On shelf',
    ]);
    assert.equal(state.overflow, 0, 'nothing scrolls sideways at 320px');
    // Franklin Gothic is never loaded: the metric-matched fallback is what renders.
    assert.match(state.bodyFont, /^franklin-gothic-urw, "?UVA Franklin Fallback"?/);
    assert.equal(state.franklin, false);
    assert.ok(state.fallback.includes('loaded'), `fallback faces: ${state.fallback}`);

    // Copy buttons (issue #71) in a frame without allow="clipboard-write": no permissions-policy
    // violation in the console (Chromium is never asked), the value selected and explained.
    const copyStatus = (sel) =>
      frame.evaluate((sel) => {
        const r = (el) => el.shadowRoot ?? el;
        const s = r(document.querySelector(sel)).querySelector('[role="status"]:not(:empty)');
        return s ? s.textContent.replace(/\s+/g, ' ').trim() : '';
      }, sel);
    await frame.locator('uvalib-copy button').click();
    await frame.waitForFunction(() => {
      const s = document.querySelector('uvalib-copy').shadowRoot.querySelector('[role="status"]');
      return s.textContent.trim() !== '';
    });
    const said = await copyStatus('uvalib-copy');
    if (engine.name === 'chromium')
      assert.equal(
        said,
        'Could not copy. The link to this record, https://search.lib.virginia.edu/sources/uva_library/items/u1, is selected: press Ctrl+C (Command+C on a Mac) to copy it.',
      );
    else
      assert.match(
        said,
        /^(Link to this record copied|Could not copy\. The link to this record, )/,
      );
    if (said.startsWith('Could not copy'))
      assert.equal(
        await frame.evaluate(() => document.getSelection().toString()),
        'https://search.lib.virginia.edu/sources/uva_library/items/u1',
      );
    await frame.locator('uvalib-metadata .copy button').first().click();
    await frame.waitForFunction(() =>
      [
        ...document.querySelector('uvalib-metadata').shadowRoot.querySelectorAll('[role="status"]'),
      ].some((s) => s.textContent.trim() !== ''),
    );
    assert.match(
      await copyStatus('uvalib-metadata'),
      /^(Call number copied|Could not copy\. The call number, PS2863 \.A3 1836, is selected)/,
    );

    // The host's theme: system follows prefers-color-scheme, live.
    const surface = () => frame.evaluate(() => getComputedStyle(document.body).backgroundColor);
    // Wait for each: a frame can take a frame or two to apply a colour-scheme change (Firefox
    // on Linux read the old one straight after); a wrong colour still fails, on the timeout.
    const settlesTo = async (want) => {
      await frame
        .waitForFunction((w) => getComputedStyle(document.body).backgroundColor === w, want, {
          timeout: 5000,
        })
        .catch(() => {});
      assert.equal(await surface(), want);
    };
    await page.emulateMedia({ colorScheme: 'dark' });
    await settlesTo('rgb(16, 23, 43)');
    await page.emulateMedia({ colorScheme: 'light' });
    await settlesTo('rgb(255, 255, 255)');

    // Links through connectMcpApp (issue #77), here with no host answering: a card's link shows
    // its address, a file the App holds says it couldn't be saved, a javascript: link does
    // nothing, and the frame never navigates. (test/mcp-app-host.test.mjs has a host.)
    const linkStatus = () =>
      frame.evaluate(() =>
        (document.querySelector('[data-uva-link-status]')?.textContent ?? '')
          .replace(/\s+/g, ' ')
          .trim(),
      );
    assert.equal(
      await frame.evaluate(() =>
        document.querySelector('[data-uva-link-status]').getAttribute('role'),
      ),
      'status',
    );
    await frame.locator('uvalib-card a[href]').first().click();
    await frame.waitForFunction(() =>
      document.querySelector('[data-uva-link-status]').textContent.includes('Its address'),
    );
    assert.equal(
      await linkStatus(),
      "The link couldn't be opened from here. Its address: https://search.lib.virginia.edu/sources/uva_library/items/u1",
    );
    await frame.evaluate(() => {
      const add = (id, href, download) => {
        const a = document.createElement('a');
        a.id = id;
        a.setAttribute('href', href);
        if (download !== undefined) a.download = download;
        a.textContent = id;
        document.querySelector('main').append(a);
      };
      add('ris', 'data:text/plain;charset=utf-8,TY%20-%20BOOK', 'citation.ris');
      add('js', "javascript:document.title='ran'");
    });
    await frame.click('#ris');
    await frame.waitForFunction(() =>
      document.querySelector('[data-uva-link-status]').textContent.includes('file'),
    );
    assert.equal(await linkStatus(), "The file couldn't be saved from here.");
    const title = await frame.evaluate(() => document.title);
    await frame.click('#js');
    assert.equal(await frame.evaluate(() => document.title), title);
    assert.equal(frame.url(), 'https://app.test/', 'the frame never navigated');
    await frame.evaluate(() => {
      document.getElementById('ris').remove();
      document.getElementById('js').remove();
    });

    // Auto-height: the content's height does not follow the frame's.
    // First, the content must stop changing on its own: a copy that worked (WebKit) says so for
    // five seconds and then clears its status, one line less. Measured either side of that, the
    // short and tall frames differed by that line (2597 and 2567 in WebKit on Linux).
    await frame.waitForFunction(
      () =>
        ['uvalib-copy', 'uvalib-metadata'].every(
          (tag) =>
            ![...document.querySelector(tag).shadowRoot.querySelectorAll('[role="status"]')].some(
              (s) => /copied$/i.test(s.textContent.trim()),
            ),
        ),
      null,
      { timeout: 10_000 },
    );
    // Then each height once layout has settled: fonts loaded, two frames, and the same on two
    // reads in a row.
    const height = () =>
      frame.evaluate(async () => {
        await document.fonts.ready;
        const frames = () =>
          new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        let last = -1;
        for (let i = 0; i < 20; i++) {
          await frames();
          const h = document.body.scrollHeight;
          if (h === last) return h;
          last = h;
        }
        return last;
      });
    const setFrame = (h) =>
      page.evaluate((h) => (document.querySelector('iframe').style.height = `${h}px`), h);
    await setFrame(200);
    const short = await height();
    await setFrame(4000);
    const tall = await height();
    assert.ok(short > 200, 'the content is taller than a 200px frame');
    assert.equal(tall, short, 'the body does not stretch to a frame taller than its content');
    await setFrame(short);
    assert.equal(await height(), short, 'sized to its content, the frame is stable');

    // A dialog opened in a short frame asks for room (the body holds its minimum height).
    await setFrame(300);
    await frame.click('[data-uvalib-dialog="cite-help"]');
    await frame.waitForFunction(() => document.querySelector('uvalib-dialog').open);
    const bodyMin = await frame.evaluate(() => getComputedStyle(document.body).minHeight);
    assert.notEqual(bodyMin, '0px');

    assert.deepEqual(requests, [], 'no request beyond the App document');
    assert.deepEqual(await frame.evaluate(() => window.__violations), [], 'no CSP violation');
    assert.deepEqual(state.violations, []);
    assert.deepEqual(
      errors.filter((e) => !/Lit is in dev mode/.test(e)),
      [],
      'no console error',
    );
  });
}

// Issue #71: a host that grants the App's clipboardWrite permission (the frame's allow attribute
// and the browser's grant): the Copy button really writes to the clipboard. Chromium only
// (Playwright grants clipboard permissions there).
test('chromium: with clipboard-write allowed, Copy writes the real clipboard', async (t) => {
  const engine = (await launchers()).find((e) => e.name === 'chromium');
  if (!engine) return t.skip('chromium is not in UVALIB_BROWSERS');
  const html = await buildExample();
  let browser;
  try {
    browser = await engine.launch();
  } catch (err) {
    return t.skip(`chromium is not available: ${err.message.split('\n')[0]}`);
  }
  t.after(() => browser.close());
  const context = await browser.newContext({ viewport: { width: 800, height: 900 } });
  // Granted to the top-level page, which delegates them to the frame through `allow`.
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], {
    origin: 'https://host.test',
  });
  const page = await context.newPage();
  const host = `<!doctype html><html lang="en"><head><title>Host</title></head><body style="margin:0">
    <iframe title="UVA Library" sandbox="allow-scripts" allow="clipboard-write; clipboard-read"
      src="https://app.test/" style="width:320px;height:600px;border:0;display:block"></iframe></body></html>`;
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (url === 'https://host.test/')
      return route.fulfill({ status: 200, contentType: 'text/html', body: host });
    if (url === 'https://app.test/')
      return route.fulfill({
        status: 200,
        contentType: 'text/html',
        headers: { 'content-security-policy': CSP },
        body: html,
      });
    return route.abort();
  });
  const errors = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('https://host.test/');
  const frame = await (await page.waitForSelector('iframe')).contentFrame();
  await frame.waitForFunction(() => customElements.get('uvalib-copy'), null, { timeout: 10_000 });
  await frame.locator('uvalib-copy button').click();
  await frame.waitForFunction(() => {
    const s = document.querySelector('uvalib-copy').shadowRoot.querySelector('[role="status"]');
    return s.textContent.trim() !== '';
  });
  const said = await frame.evaluate(() =>
    document
      .querySelector('uvalib-copy')
      .shadowRoot.querySelector('[role="status"]')
      .textContent.trim(),
  );
  assert.equal(said, 'Link to this record copied');
  assert.equal(
    await frame.evaluate(() => navigator.clipboard.readText()),
    'https://search.lib.virginia.edu/sources/uva_library/items/u1',
  );
  assert.deepEqual(
    errors.filter((e) => !/Lit is in dev mode/.test(e)),
    [],
    'no console error',
  );
});

/** Record every CSP violation, before any other script runs. */
const RECORD_VIOLATIONS = `<script>window.__violations=[];document.addEventListener('securitypolicyviolation',e=>__violations.push(e.violatedDirective+' '+e.blockedURI))</script>`;

/**
 * Open a built App in a sandboxed (allow-scripts only: no same-origin, so storage throws) 320px
 * frame on a fake host page, loaded from its own URL under the CSP header, or with `srcdoc`
 * (an opaque `about:srcdoc` document whose address cannot change; the CSP as a meta tag).
 * Collects requests beyond the documents, console errors, uncaught errors and every
 * navigation of the frame after it loaded.
 */
async function openApp(t, engine, html, { srcdoc = false } = {}) {
  let browser;
  try {
    browser = await engine.launch();
  } catch (err) {
    t.skip(`${engine.name} is not available: ${err.message.split('\n')[0]}`);
    return null;
  }
  t.after(() => browser.close());
  const page = await (
    await browser.newContext({ viewport: { width: 800, height: 900 } })
  ).newPage();
  const app = srcdoc
    ? html.replace(
        '<head>',
        `<head><meta http-equiv="Content-Security-Policy" content="${CSP}">${RECORD_VIOLATIONS}`,
      )
    : html.replace('<head>', `<head>${RECORD_VIOLATIONS}`);
  const escaped = app.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  const iframe = srcdoc
    ? `<iframe title="UVA Library" sandbox="allow-scripts" srcdoc="${escaped}"`
    : `<iframe title="UVA Library" sandbox="allow-scripts" src="https://app.test/"`;
  const host = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Host</title></head><body style="margin:0">
    ${iframe} style="width:320px;height:600px;border:0;display:block"></iframe></body></html>`;
  const requests = [];
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (url === 'https://host.test/')
      return route.fulfill({ status: 200, contentType: 'text/html', body: host });
    if (url === 'https://app.test/' && !srcdoc)
      return route.fulfill({
        status: 200,
        contentType: 'text/html',
        headers: { 'content-security-policy': CSP },
        body: app,
      });
    requests.push(url);
    return route.abort();
  });
  const errors = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('https://host.test/');
  const frame = await (await page.waitForSelector('iframe')).contentFrame();
  await frame.waitForFunction(() => window.__ready === true || !!document.querySelector('main'));
  // A navigation of the frame: a new document (the marker set now is gone) or another
  // address. A component writing its state to the query or hash (tabs with url-param) is a
  // same-document history entry, not a navigation.
  await frame.evaluate(() => (window.__sameDocument = true));
  const start = frame.url().replace(/[?#].*$/, '');
  const moved = [];
  page.on('framenavigated', (f) => {
    if (f !== page.mainFrame() && f.url().replace(/[?#].*$/, '') !== start) moved.push(f.url());
  });
  const navigations = async () => {
    const same = await frame.evaluate(() => window.__sameDocument === true).catch(() => false);
    return same ? moved : [...moved, 'a new document'];
  };
  return {
    page,
    frame,
    requests,
    navigations,
    errors: () => errors.filter((e) => !/Lit is in dev mode/.test(e)),
  };
}

for (const engine of await launchers()) {
  test(`${engine.name}: confirm, tree, time slots, selectable cards and result rows in a sandboxed 320px App`, async (t) => {
    const html = await buildApp('test/fixtures/mcp-app');
    const opened = await openApp(t, engine, html);
    if (!opened) return;
    const { page, frame, requests, navigations, errors } = opened;
    await frame.waitForFunction((tags) => tags.every((t) => customElements.get(t)), FIXTURE_TAGS, {
      timeout: 10_000,
    });
    await frame.waitForFunction(() => window.__ready);
    // Let everything render (fonts, container queries): the height holds still for 200ms.
    for (let last = -1, now = 0; now !== last;) {
      last = now;
      await frame.waitForTimeout(200);
      now = await frame.evaluate(() => document.body.scrollHeight);
    }

    const layout = await frame.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      height: document.body.scrollHeight,
    }));
    assert.equal(layout.overflow, 0, 'nothing scrolls sideways at 320px');
    // Auto-height: the content's height does not follow the frame's.
    await page.evaluate(() => (document.querySelector('iframe').style.height = '4000px'));
    await frame.waitForTimeout(100);
    assert.equal(await frame.evaluate(() => document.body.scrollHeight), layout.height);
    await page.evaluate(
      (h) => (document.querySelector('iframe').style.height = `${h}px`),
      layout.height,
    );

    const host = () => frame.evaluate(() => structuredClone(window.__host));
    const inShadow = (tag, sel) => frame.locator(`${tag} >> css=${sel}`).first();

    // Selection changes: silent model context, one per change.
    await inShadow('uvalib-card', 'input[type="checkbox"]').click();
    // A result row's box is plain HTML: it fires nothing of its own (the App reads it).
    await frame.locator('.uvalib-result__select input').check();
    await inShadow('uvalib-time-slots', 'button, [role="gridcell"]').click();
    // Links: the host opens them, the frame stays where it is.
    await inShadow('uvalib-card', 'a[href]').click();
    await frame.locator('.uvalib-result__title a').click();
    // The tree, on its tab: open Box 1 (children from the server), check Box 2.
    await frame.locator('uvalib-tabs [role="tab"]').nth(1).click();
    await frame.evaluate(() => document.querySelector('uvalib-tree').expand('b1'));
    await frame.waitForFunction(() =>
      (document.querySelector('uvalib-tree').shadowRoot ?? document).textContent.includes(
        'Folder 1',
      ),
    );
    await frame.evaluate(() => (document.querySelector('uvalib-tree').selected = []));
    await inShadow('uvalib-tree', '[role="treeitem"]:has-text("Box 2") .box').click();
    // The floorplan: a place chosen from its directory is context for the model.
    await inShadow('uvalib-floorplan', '.fp-dir-btn').click();
    // The final action: the server books it, the panel shows the outcome.
    await inShadow('uvalib-confirm', '.btn.primary').click();
    await frame.waitForFunction(() => document.querySelector('uvalib-confirm').state === 'done');

    const calls = await host();
    assert.deepEqual(calls.openLink, [
      'https://search.lib.virginia.edu/sources/uva_library/items/u1',
      'https://search.lib.virginia.edu/sources/uva_library/items/u3',
    ]);
    assert.deepEqual(calls.callServerTool, ['load_children', 'book_room']);
    assert.ok(calls.modelContext.includes('Selected records: u1'), calls.modelContext.join(' | '));
    assert.ok(
      calls.modelContext.some((m) => m.startsWith('Room choice: {')),
      calls.modelContext.join(' | '),
    );
    assert.ok(calls.modelContext.includes('Place: r301'), calls.modelContext.join(' | '));
    assert.ok(
      calls.modelContext.includes('Selected containers: b2'),
      calls.modelContext.join(' | '),
    );
    assert.match(
      await frame.evaluate(() => document.querySelector('uvalib-confirm').shadowRoot.textContent),
      /Booking reference B-1042/,
    );

    // List mode (#114): remove one loan, renew the others, Try again renews the one recalled.
    const renew = (sel) => frame.locator(`#renew >> css=${sel}`);
    await renew('.remove').nth(2).click();
    await renew('.btn.primary').click();
    await frame.waitForFunction(() => document.querySelector('#renew').state === 'failed');
    const results = () =>
      frame.evaluate(() =>
        [...document.querySelector('#renew').shadowRoot.querySelectorAll('.result')].map((r) =>
          r.textContent.replace(/\s+/g, ' ').trim(),
        ),
      );
    assert.deepEqual(await results(), [
      'Renewed. Now due 15 January.',
      'Not renewed. Recalled by another reader.',
    ]);
    await frame.waitForTimeout(550); // past the guard on Try again
    await renew('.btn.primary').click();
    await frame.waitForFunction(() => document.querySelector('#renew').state === 'done');
    assert.deepEqual(await results(), [
      'Renewed. Now due 15 January.',
      'Renewed. Now due 15 January.',
    ]);
    const renewed = await host();
    assert.deepEqual(renewed.renew, [['l1', 'l2'], ['l2']]);
    assert.deepEqual(renewed.callServerTool, [
      ...calls.callServerTool,
      'renew_loans',
      'renew_loans',
    ]);

    // Superseded: the old view is inert, and nothing in it reaches the host any more.
    await frame.evaluate(() => {
      const panel = document.querySelector('uvalib-confirm');
      panel.state = 'idle';
      window.__supersede();
    });
    // Real clicks where the controls are (force: an inert control never becomes "clickable"):
    // an inert element is not a target, so they land on what is behind it.
    assert.equal(await inShadow('uvalib-confirm', '.btn.primary').count(), 1);
    await inShadow('uvalib-confirm', '.btn.primary').click({ force: true });
    // The tree's tab is the one showing: a box in it.
    await inShadow('uvalib-tree', '[role="treeitem"]:has-text("Box 1") .box').click({
      force: true,
    });
    await frame.waitForTimeout(100);
    assert.equal(
      await frame.evaluate(() => document.querySelector('#superseded').hidden),
      false,
      'the note outside the inert view shows',
    );
    const after = await host();
    assert.deepEqual(
      after.callServerTool,
      renewed.callServerTool,
      'no call from a superseded view',
    );
    assert.equal(after.modelContext.length, renewed.modelContext.length);
    assert.equal(
      await frame.evaluate(() => document.querySelector('uvalib-confirm').state),
      'idle',
    );

    assert.deepEqual(requests, [], 'no request beyond the App document');
    assert.deepEqual(await frame.evaluate(() => window.__violations), [], 'no CSP violation');
    assert.deepEqual(await navigations(), [], 'the frame never navigated');
    assert.deepEqual(errors(), [], 'no console error');
  });

  for (const [name, dir, pressed] of [
    ['the example', 'examples/mcp-app', ['chips', 'citation', 'alerts', 'hours']],
    ['the fixture', 'test/fixtures/mcp-app', ['tabs', 'chips', 'citation', 'alerts']],
  ])
    test(`${engine.name}: ${name} loaded with srcdoc (opaque origin): storage and history fail quietly, nothing navigates`, async (t) => {
      const html = await buildApp(dir);
      const opened = await openApp(t, engine, html, { srcdoc: true });
      if (!opened) return;
      const { frame, requests, navigations, errors } = opened;
      await frame.waitForFunction(
        () =>
          [...document.querySelectorAll('*')].every(
            (el) => !el.localName.includes('-') || customElements.get(el.localName),
          ),
        null,
        { timeout: 10_000 },
      );
      // Without a host, the example shows its demo data once the MCP Apps handshake times out:
      // wait for the data, not only the elements.
      await frame.waitForFunction(
        () =>
          [...document.querySelectorAll('site-alerts')].every((el) => el.data !== undefined) &&
          [...document.querySelectorAll('uvalib-citation')].every((el) => el.citations?.length > 0),
        null,
        { timeout: 10_000 },
      );
      await frame.waitForTimeout(300);
      const result = await frame.evaluate(async () => {
        const r = (el) => el.shadowRoot ?? el;
        const out = { url: location.href, threw: [] };
        try {
          localStorage.getItem('x');
          out.storage = 'available';
        } catch {
          out.storage = 'blocked';
        }
        out.pressed = [];
        /** Press `control` (it must be there), noting any throw. */
        const tryIt = (what, control) => {
          if (!control) return;
          out.pressed.push(what);
          try {
            control.click();
          } catch (e) {
            out.threw.push(`${what}: ${e}`);
          }
        };
        const alerts = () =>
          [...document.querySelectorAll('site-alerts')].map(
            (el) => r(el).querySelectorAll('.list > .alert').length,
          );
        out.alertsBefore = alerts();
        // Each path that writes the address or storage: a tab and a chip with url-param, a
        // citation format with remember, an alert's dismissal.
        for (const el of document.querySelectorAll('uvalib-tabs'))
          tryIt('tabs', r(el).querySelectorAll('[role="tab"]')[1]);
        for (const el of document.querySelectorAll('uvalib-chip-group'))
          tryIt('chips', r(el).querySelectorAll('input[type="radio"]')[1]);
        for (const el of document.querySelectorAll('uvalib-citation'))
          tryIt('citation', r(el).querySelectorAll('input[type="radio"]')[1]);
        for (const el of document.querySelectorAll('site-alerts'))
          tryIt(
            'alerts',
            [...r(el).querySelectorAll('button')].find((b) =>
              /close|dismiss/i.test(`${b.textContent} ${b.getAttribute('aria-label')}`),
            ),
          );
        for (const el of document.querySelectorAll('library-weekly-hours'))
          tryIt(
            'hours',
            [...r(el).querySelectorAll('button')].find((b) => /Next week/.test(b.textContent)),
          );
        await new Promise((res) => setTimeout(res, 300));
        out.urlAfter = location.href;
        out.tab = document.querySelector('uvalib-tabs')
          ? [
              ...r(document.querySelector('uvalib-tabs')).querySelectorAll('[role="tab"]'),
            ].findIndex((t) => t.getAttribute('aria-selected') === 'true')
          : null;
        out.chip = document.querySelector('uvalib-chip-group')?.value;
        out.alerts = alerts();
        out.citation = document.querySelector('uvalib-citation')?.format;
        return out;
      });
      assert.equal(result.storage, 'blocked', 'an opaque origin has no storage');
      assert.equal(result.url, 'about:srcdoc');
      assert.equal(result.urlAfter, 'about:srcdoc', 'the address never changed');
      assert.deepEqual(result.threw, [], 'nothing threw out of a component');
      // Every control was there and pressed; each still did its job, only without the address
      // or storage.
      assert.deepEqual(result.pressed, pressed);
      assert.equal(result.chip, 'date');
      assert.equal(result.citation, 'APA');
      assert.deepEqual(result.alertsBefore, [1]);
      assert.deepEqual(result.alerts, [0], 'the alert was dismissed (remembered in memory)');
      if (result.tab !== null) assert.equal(result.tab, 1);
      assert.deepEqual(requests, [], 'no request');
      assert.deepEqual(await frame.evaluate(() => window.__violations), [], 'no CSP violation');
      assert.deepEqual(await navigations(), [], 'the frame never navigated');
      assert.deepEqual(errors(), [], 'no console error, no uncaught error');
    });
}

// The Library's floor plans synced from LibCal, in an App: the libraries it offers bundled
// (given as data), LibCal's drawings drawn inline, a call number, availability and the picker;
// no request, no CSP violation, and no other library in the bundle.
for (const engine of await launchers()) {
  test(`${engine.name}: LibCal floor plans bundled in a sandboxed 320px App`, async (t) => {
    const html = await buildApp('test/fixtures/mcp-app-floorplan');
    assert.match(html, /Fifth Floor West Central South/, 'Shannon is in the bundle');
    assert.doesNotMatch(html, /Clemons 202/, 'a library the App does not import is not');
    // Only the floors' drawings it imports (issue #93): Shannon's 5th floor, not its 3rd.
    const drawingOf = (slug, floor) =>
      JSON.parse(readFileSync(`src/data/libmaps/${slug}/${floor}.json`, 'utf8')).svg;
    assert.ok(html.includes(drawingOf('shannon', 'fifth-floor').slice(0, 400)), 'the 5th floor');
    assert.ok(!html.includes(drawingOf('shannon', 'third-floor').slice(0, 400)), 'not the 3rd');
    const opened = await openApp(t, engine, html);
    if (!opened) return;
    const { frame, requests, navigations, errors } = opened;
    await frame.waitForFunction(() => window.__ready);
    await frame.waitForFunction(() =>
      document.querySelector('uvalib-floorplan')?.shadowRoot?.querySelector('.fp-drawing'),
    );
    const state = await frame.evaluate(() => {
      const el = document.querySelector('uvalib-floorplan');
      const r = el.shadowRoot;
      const text = (n) => (n?.textContent ?? '').replace(/\s+/g, ' ').trim();
      return {
        floor: el.floor,
        callout: text(r.querySelector('.fp-callout')),
        libraries: [...r.querySelectorAll('.fp-library-btn')].map(text),
        shapes: r.querySelectorAll('.fp-drawing path, .fp-drawing rect').length,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        callNumber: window.__host.callNumber,
      };
    });
    assert.equal(state.floor, 'fifth-floor');
    assert.match(
      state.callout,
      /Fifth Floor West Central South\. The floor plan doesn't mark that shelf\./,
    );
    assert.deepEqual(state.libraries, ['Shannon Library', 'Music Library']);
    // (The sync joins shapes that cannot touch into one path, issue #96: 54 on this floor.)
    assert.ok(state.shapes > 40, `the drawing has ${state.shapes} shapes`);
    assert.equal(state.overflow, 0, 'nothing scrolls sideways at 320px');
    assert.deepEqual(state.callNumber, ['not-mapped']);

    // The picker: Music, its 3D stack, a floor, a space with its availability.
    await frame.locator('uvalib-floorplan >> css=.fp-library-btn').nth(1).click();
    await frame.waitForFunction(() =>
      document.querySelector('uvalib-floorplan').shadowRoot.querySelector('.fp-stack-row'),
    );
    await frame.locator('uvalib-floorplan >> css=.fp-stack-row').first().click();
    await frame.locator('uvalib-floorplan >> css=.fp-tab-btn').first().click();
    const row = frame.locator('uvalib-floorplan >> css=.fp-dir-btn:has(.avail-available)');
    await row.click();
    const host = await frame.evaluate(() => structuredClone(window.__host));
    assert.equal(host.modelContext.length, 1);
    assert.match(
      await frame.evaluate(
        () =>
          document.querySelector('uvalib-floorplan').shadowRoot.querySelector('.fp-card')
            .textContent,
      ),
      /Available[\s\S]*Book this space/,
    );
    assert.deepEqual(requests, [], 'no request');
    assert.deepEqual(await frame.evaluate(() => window.__violations), [], 'no CSP violation');
    assert.deepEqual(await navigations(), [], 'the frame never navigated');
    assert.deepEqual(errors(), [], 'no console error, no uncaught error');
  });
}
