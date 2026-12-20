// Issue #76: examples/mcp-app in a host. fakeMcpHost (@uvalib/web-components/testing) serves the
// built App in a sandboxed 320px frame under an MCP App's strict CSP and speaks the MCP Apps
// protocol to it, as Claude or ChatGPT would: the handshake, the tool result, the host's theme and
// safe-area insets, links opened by the host, files saved by the host. Needs `pnpm build` first
// (the example and the helper come from dist).
import { test as nodeTest, before, after } from 'node:test';
import { retrying } from './helpers/retry.mjs';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** node:test's test, retried on a failure in the release and nightly runs (test/helpers/retry.mjs). */
const test = (name, ...rest) => nodeTest(name, ...rest.slice(0, -1), retrying(rest.at(-1)));

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { fakeMcpHost, strictAxe, formatViolations } = await import('../dist/testing/index.js');
const { demoData } = await import('../examples/mcp-app/demo-data.js');

let html;
let browser;
before(async () => {
  const { build } = await import('vite');
  const outDir = mkdtempSync(join(tmpdir(), 'uvalib-mcp-app-host-'));
  try {
    await build({
      configFile: join(root, 'examples/mcp-app/vite.config.mjs'),
      build: { outDir },
      logLevel: 'error',
    });
    html = readFileSync(join(outDir, 'index.html'), 'utf8');
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
  // UVALIB_BROWSERS, as in mcp-app.test.mjs: this suite runs in the first engine available
  const pw = await import('playwright');
  const wanted = (process.env.UVALIB_BROWSERS || 'chromium').toLowerCase();
  const engines = wanted.includes('all') ? ['chromium', 'firefox', 'webkit'] : wanted.split(',');
  for (const name of engines) {
    browser = await pw[name]
      .launch()
      .catch(() => (name === 'chromium' ? pw.chromium.launch({ channel: 'chrome' }) : null))
      .catch(() => null);
    if (browser) break;
  }
});
after(() => browser?.close());
const skip = (t) => !browser && t.skip('no browser available (UVALIB_BROWSERS)');

/** The example's demo data as a tool result, the way an MCP server would send it. */
// One value only the host sends, so a test can tell the host's data from the demo data.
const HOST_ALERT = 'From the host: Clemons Library closes at 6pm today';
const toolResult = () => {
  const data = demoData();
  const alerts = Array.isArray(data.alerts) ? data.alerts : data.alerts.alerts;
  alerts[0].title = HOST_ALERT;
  return {
    content: [{ type: 'text', text: 'Clemons Library: hours, events and alerts.' }],
    structuredContent: data,
  };
};
const alertTitles = (frame) =>
  frame.evaluate(
    () =>
      [
        ...document
          .querySelector('site-alerts')
          .shadowRoot.querySelectorAll('.list > .alert .title'),
      ].map((el) => el.textContent.replace(/\s+/g, ' ').trim()),
    null,
  );

async function open(options) {
  const context = await browser.newContext({ viewport: { width: 800, height: 1000 } });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  const host = await fakeMcpHost(page, { html, toolResult: toolResult(), ...options });
  return { context, page, host, errors: () => errors.filter((e) => !/Lit is in dev mode/.test(e)) };
}

const background = (frame) =>
  frame.evaluate(() => getComputedStyle(document.body).backgroundColor, null);

for (const theme of ['light', 'dark']) {
  test(`${theme}: the example connects, renders the tool result and passes strict axe`, async (t) => {
    if (skip(t)) return;
    const { context, page, host, errors } = await open({ theme });
    try {
      await host.ready();
      const state = await host.state();
      assert.ok(state.initialized, 'the App finished the handshake');
      assert.deepEqual(state.app.appInfo, { name: 'UVA Library', version: '1.0.0' });
      await host.frame.waitForFunction(
        () => document.querySelector('library-weekly-hours')?.state === 'ready',
        null,
        { timeout: 10_000 },
      );
      assert.equal(
        await background(host.frame),
        theme === 'dark' ? 'rgb(16, 23, 43)' : 'rgb(255, 255, 255)',
        "the host's theme",
      );
      await host.frame.waitForFunction(
        () => document.querySelector('site-alerts')?.data !== undefined,
        null,
      );
      assert.ok(
        (await alertTitles(host.frame)).some((t) => t.includes(HOST_ALERT)),
        "the host's data, not the demo data",
      );
      const { violations } = await strictAxe(page, { frame: 'iframe' });
      assert.deepEqual(formatViolations(violations), []);
      assert.ok((await host.state()).sizes.length >= 1, 'autoResize told the host its size');
      assert.deepEqual(host.requests, [], 'no request beyond the App document');
      assert.deepEqual(await host.violations(), [], 'no CSP violation (zod runs jitless)');
      assert.deepEqual(errors(), [], 'no console error');
      assert.deepEqual((await host.state()).protocolErrors, [], 'nothing a real host would reject');
      assert.equal(
        await host.frame.evaluate(
          () => document.getElementById('app-status').textContent.trim(),
          null,
        ),
        '',
        'no sample-data note',
      );
    } finally {
      await context.close();
    }
  });
}

test("follows the host's theme and safe-area insets when they change", async (t) => {
  if (skip(t)) return;
  const { context, host } = await open({
    theme: 'light',
    hostContext: { safeAreaInsets: { top: 0, right: 0, bottom: 0, left: 0 } },
  });
  try {
    await host.ready();
    await host.frame.waitForFunction(
      () => getComputedStyle(document.body).backgroundColor === 'rgb(255, 255, 255)',
      null,
    );
    const top = () =>
      host.frame.evaluate(
        () => parseFloat(getComputedStyle(document.querySelector('main')).paddingTop),
        null,
      );
    const base = await top();
    await host.notify('ui/notifications/host-context-changed', {
      theme: 'dark',
      safeAreaInsets: { top: 40, right: 0, bottom: 0, left: 0 },
    });
    await host.frame.waitForFunction(
      () => getComputedStyle(document.body).backgroundColor === 'rgb(16, 23, 43)',
      null,
      { timeout: 5000 },
    );
    await host.frame.waitForFunction(
      (b) => parseFloat(getComputedStyle(document.querySelector('main')).paddingTop) > b,
      base,
    );
    assert.equal((await top()) - base, 40);
  } finally {
    await context.close();
  }
});

test('a card link goes to the host as ui/open-link, and the frame stays put', async (t) => {
  if (skip(t)) return;
  const { context, page, host } = await open({});
  try {
    await host.ready();
    await host.frame.waitForFunction(() => customElements.get('uvalib-card'), null);
    await host.frame.evaluate(() => {
      const link = document.querySelector('uvalib-card').shadowRoot.querySelector('a[href]');
      link.click();
    }, null);
    await page.waitForFunction(() => window.__fakeMcpHost.links.length > 0, null, {
      timeout: 5000,
    });
    const { links } = await host.state();
    assert.match(
      links[0],
      /^https:\/\/search\.lib\.virginia\.edu\/sources\/uva_library\/items\/u1$/,
    );
    assert.equal(await host.frame.evaluate(() => location.href, null), 'https://app.test/');
  } finally {
    await context.close();
  }
});

test('a file the App holds goes to the host as an MCP embedded resource', async (t) => {
  if (skip(t)) return;
  const { context, page, host } = await open({});
  try {
    await host.ready();
    await host.frame.evaluate(() => {
      const a = document.createElement('a');
      a.id = 'file';
      a.download = 'notes.txt';
      a.href = 'data:text/plain;charset=utf-8;base64,aGk=';
      a.textContent = 'Notes';
      document.querySelector('main').append(a);
      a.click();
    }, null);
    await page.waitForFunction(
      () => window.__fakeMcpHost.downloads.length + window.__fakeMcpHost.badDownloads.length > 0,
      null,
      { timeout: 5000 },
    );
    const state = await host.state();
    assert.deepEqual(state.badDownloads, []);
    assert.deepEqual(state.downloads, [
      {
        contents: [
          {
            type: 'resource',
            resource: { uri: 'file:///notes.txt', mimeType: 'text/plain', blob: 'aGk=' },
          },
        ],
      },
    ]);
  } finally {
    await context.close();
  }
});

test('the fake host rejects a ui/download-file without the MCP Apps shape', async (t) => {
  if (skip(t)) return;
  const { context, page, host } = await open({});
  try {
    await host.ready();
    // what the pre-#78 docs example sent: { name, mimeType, content }
    await host.frame.evaluate(() => {
      window.parent.postMessage(
        {
          jsonrpc: '2.0',
          id: 'bad-1',
          method: 'ui/download-file',
          params: { name: 'x.png', mimeType: 'image/png', content: 'AA==' },
        },
        '*',
      );
    }, null);
    await page.waitForFunction(() => window.__fakeMcpHost.badDownloads.length > 0, null, {
      timeout: 5000,
    });
    const state = await host.state();
    assert.deepEqual(state.downloads, []);
    assert.equal(state.badDownloads.length, 1);
  } finally {
    await context.close();
  }
});

test('without a host the example still shows its demo data', async (t) => {
  if (skip(t)) return;
  const context = await browser.newContext();
  const page = await context.newPage();
  try {
    await page.route('**/*', (route) =>
      route.request().url() === 'https://app.test/'
        ? route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html })
        : route.abort(),
    );
    await page.goto('https://app.test/');
    await page.waitForFunction(
      () => document.querySelector('library-weekly-hours')?.state === 'ready',
      null,
      { timeout: 10_000 },
    );
  } finally {
    await context.close();
  }
});

test("a slow host still connects: the sample data shows meanwhile, then the host's data replaces it", async (t) => {
  if (skip(t)) return;
  const { context, host } = await open({ initializeDelay: 3000 });
  try {
    await host.frame.waitForFunction(
      () => /Sample data/.test(document.getElementById('app-status').textContent),
      null,
      { timeout: 5000 },
    );
    await host.ready({ timeout: 10_000 });
    await host.frame.waitForFunction(
      () => document.getElementById('app-status').textContent.trim() === '',
      null,
      { timeout: 5000 },
    );
    assert.ok((await alertTitles(host.frame)).some((title) => title.includes(HOST_ALERT)));
    assert.deepEqual((await host.state()).protocolErrors, []);
  } finally {
    await context.close();
  }
});

test('a link the host declines is said in the status, with its address', async (t) => {
  if (skip(t)) return;
  const { context, page, host } = await open({ refuse: 'declined' });
  try {
    await host.ready();
    await host.frame.waitForFunction(() => customElements.get('uvalib-card'), null);
    await host.frame.evaluate(() => {
      document.querySelector('uvalib-card').shadowRoot.querySelector('a[href]').click();
    }, null);
    await page.waitForFunction(() => window.__fakeMcpHost.links.length > 0, null, {
      timeout: 5000,
    });
    await host.frame.waitForFunction(
      () => /couldn't be opened/.test(document.getElementById('app-status').textContent),
      null,
      { timeout: 5000 },
    );
  } finally {
    await context.close();
  }
});

test('the fake host flags what a real host would reject', async (t) => {
  if (skip(t)) return;
  const { context, page, host } = await open({});
  try {
    await host.ready();
    await host.frame.evaluate(() => {
      window.parent.postMessage(
        { jsonrpc: '2.0', id: 'x-1', method: 'ui/opne-link', params: {} },
        '*',
      );
      window.parent.postMessage({ id: 'x-2', method: 'ping' }, '*');
    }, null);
    await page.waitForFunction(() => window.__fakeMcpHost.protocolErrors.length >= 2, null, {
      timeout: 5000,
    });
    assert.deepEqual((await host.state()).protocolErrors, [
      'unknown request: ui/opne-link',
      'not JSON-RPC 2.0',
    ]);
  } finally {
    await context.close();
  }
});

// connectMcpApp (issues #77-#79) through the fake host: a file the host won't save, the App's own
// relative link on the library site, and links that never reach the host.
test("a file the host won't save says so, never with its data: URL", async (t) => {
  if (skip(t)) return;
  const { context, page, host } = await open({ refuse: 'declined' });
  try {
    await host.ready();
    await host.frame.evaluate(() => {
      const a = document.createElement('a');
      a.download = 'citation.ris';
      a.href = 'data:text/plain;charset=utf-8,TY%20-%20BOOK';
      a.textContent = 'RIS';
      document.querySelector('main').append(a);
      a.click();
    }, null);
    await page.waitForFunction(() => window.__fakeMcpHost.downloads.length > 0, null, {
      timeout: 5000,
    });
    await host.frame.waitForFunction(
      () => /file couldn't be saved/.test(document.getElementById('app-status').textContent),
      null,
      { timeout: 5000 },
    );
    const said = await host.frame.evaluate(
      () => document.getElementById('app-status').textContent,
      null,
    );
    assert.doesNotMatch(said, /data:/);
    const state = await host.state();
    assert.deepEqual(state.badDownloads, []);
    assert.deepEqual(state.downloads, [
      {
        contents: [
          {
            type: 'resource',
            resource: { uri: 'file:///citation.ris', mimeType: 'text/plain', text: 'TY - BOOK' },
          },
        ],
      },
    ]);
  } finally {
    await context.close();
  }
});

test("the App's own relative link opens on the library site; mailto: and javascript: never reach the host", async (t) => {
  if (skip(t)) return;
  const { context, page, host } = await open({});
  try {
    await host.ready();
    const title = await host.frame.evaluate(() => document.title, null);
    await host.frame.evaluate(() => {
      for (const [id, href] of [
        ['js', "javascript:document.title='ran'"],
        ['mail', 'mailto:lib@virginia.edu'],
        ['help', '/help'],
      ]) {
        const a = document.createElement('a');
        a.id = id;
        a.setAttribute('href', href);
        a.textContent = id;
        document.querySelector('main').append(a);
      }
    }, null);
    for (const id of ['js', 'mail', 'help']) await host.frame.click(`#${id}`);
    await page.waitForFunction(() => window.__fakeMcpHost.links.length > 0, null, {
      timeout: 5000,
    });
    assert.deepEqual((await host.state()).links, ['https://www.library.virginia.edu/help']);
    assert.equal(await host.frame.evaluate(() => document.title, null), title);
  } finally {
    await context.close();
  }
});

// Issue #87: the fake host models its own page. `paint: 'styles'` paints it with the background
// it tells the App about (`hostContext.styles`, in its theme), `colorScheme: 'follow'` sets its
// color-scheme from the theme, and both follow host-context changes, as a real host page does.
const CREAM = {
  '--color-background-primary': 'light-dark(#ffffff, #1f1f1e)',
  '--color-background-secondary': 'light-dark(#f5f4ef, #262624)',
  '--color-background-tertiary': 'light-dark(#faf9f5, #141413)',
};
const BLANK =
  '<!doctype html><html lang="en"><head><title>App</title></head><body><p>App</p></body></html>';
async function openBlank(options) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const host = await fakeMcpHost(page, { html: BLANK, ...options });
  const painted = () =>
    page.evaluate(
      () => [
        getComputedStyle(document.body).backgroundColor,
        document.documentElement.style.colorScheme,
      ],
      null,
    );
  return { context, page, host, painted };
}

test("fakeMcpHost paint: 'theme' (the default) follows theme changes; color-scheme stays unset", async (t) => {
  if (skip(t)) return;
  const { context, host, painted } = await openBlank({});
  try {
    assert.deepEqual(await painted(), ['rgb(255, 255, 255)', '']);
    await host.notify('ui/notifications/host-context-changed', { theme: 'dark' });
    assert.deepEqual(await painted(), ['rgb(31, 31, 30)', '']);
  } finally {
    await context.close();
  }
});

test("fakeMcpHost paint: 'styles' paints the host's background in its theme, on every change", async (t) => {
  if (skip(t)) return;
  const { context, host, painted } = await openBlank({
    hostContext: { styles: { variables: CREAM } },
    paint: 'styles',
    surface: 'secondary',
    colorScheme: 'follow',
  });
  try {
    assert.deepEqual(await painted(), ['rgb(245, 244, 239)', 'light']);
    await host.notify('ui/notifications/host-context-changed', { theme: 'dark' });
    assert.deepEqual(await painted(), ['rgb(38, 38, 36)', 'dark']);
    // New styles: the new colour, still in the dark theme; var() of the host's other variables.
    await host.notify('ui/notifications/host-context-changed', {
      styles: {
        variables: {
          '--gray-900': '#303030',
          '--color-background-secondary': 'light-dark(#f9f9f9, var(--gray-900))',
        },
      },
    });
    assert.deepEqual(await painted(), ['rgb(48, 48, 48)', 'dark']);
  } finally {
    await context.close();
  }
});

test('fakeMcpHost paint: each surface; no host colour paints the theme one', async (t) => {
  if (skip(t)) return;
  for (const [surface, theme, want] of [
    ['primary', 'light', 'rgb(255, 255, 255)'],
    ['tertiary', 'light', 'rgb(250, 249, 245)'],
    ['tertiary', 'dark', 'rgb(20, 20, 19)'],
  ]) {
    const { context, painted } = await openBlank({
      theme,
      hostContext: { styles: { variables: CREAM } },
      paint: 'styles',
      surface,
    });
    try {
      assert.deepEqual(await painted(), [want, ''], `${surface} in ${theme}`);
    } finally {
      await context.close();
    }
  }
  // No host colour, or one that is no colour: the theme's.
  for (const hostContext of [
    {},
    { styles: { variables: { '--color-background-primary': 'var(--missing)' } } },
  ]) {
    const { context, painted } = await openBlank({ theme: 'dark', paint: 'styles', hostContext });
    try {
      assert.deepEqual(await painted(), ['rgb(31, 31, 30)', '']);
    } finally {
      await context.close();
    }
  }
  const page = { route: async () => {}, goto: async () => {} };
  await assert.rejects(fakeMcpHost(page, { html: BLANK, surface: 'raised' }), /surface is one of/);
});

// Issue #85: a transparent App (test/fixtures/mcp-transparent) on the issue's host colours, with
// the fake host painting the background its frame sits on (issue #87). UVA's button blue
// (#007bac) is 4.31:1 on the cream secondary surface: it takes UVA's dark blue-alt there, the page
// stays see-through, and strict axe on that very colour finds nothing.
let transparentHtml;
async function buildTransparent() {
  if (transparentHtml) return transparentHtml;
  const { build } = await import('vite');
  const outDir = mkdtempSync(join(tmpdir(), 'uvalib-mcp-transparent-'));
  try {
    await build({
      configFile: join(root, 'examples/mcp-app/vite.config.mjs'),
      root: join(root, 'test/fixtures/mcp-transparent'),
      build: { outDir },
      logLevel: 'error',
    });
    transparentHtml = readFileSync(join(outDir, 'index.html'), 'utf8');
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
  return transparentHtml;
}

for (const surface of ['primary', 'secondary', 'tertiary'])
  for (const theme of ['light', 'dark'])
    test(`transparent App on the ${surface} cream-host surface in ${theme}: see-through, strict axe on the host's colour`, async (t) => {
      if (skip(t)) return;
      const context = await browser.newContext();
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      try {
        const host = await fakeMcpHost(page, {
          html: await buildTransparent(),
          theme,
          hostContext: { styles: { variables: CREAM } },
          paint: 'styles',
          surface,
          colorScheme: 'follow',
        });
        await host.ready();
        await host.frame.waitForFunction(
          () =>
            document.documentElement.style.getPropertyValue('--uvalib-page-background') &&
            customElements.get('uvalib-chip-group'),
          null,
          { timeout: 5000 },
        );
        const look = () =>
          host.frame.evaluate(() => {
            const b = getComputedStyle(document.getElementById('online'));
            return {
              page: getComputedStyle(document.documentElement).backgroundColor,
              label: b.color,
              border: b.borderTopColor,
            };
          }, null);
        // In light, UVA's dark blue-alt on every surface: the App can sit on any the host sent.
        const blue = theme === 'dark' ? 'rgb(85, 196, 236)' : 'rgb(0, 86, 121)';
        assert.deepEqual(await look(), { page: 'rgba(0, 0, 0, 0)', label: blue, border: blue });
        const contrast = async () =>
          formatViolations(
            (await strictAxe(page, { frame: 'iframe', backdrop: 'host' })).violations,
          );
        assert.deepEqual(await contrast(), []);
        if (theme === 'light' && surface === 'secondary') {
          // The check bites: UVA's usual button blue on this cream fails strict axe.
          await host.frame.evaluate(() => {
            document.getElementById('online').style.color = '#007bac';
          }, null);
          assert.deepEqual(await contrast(), ['serious color-contrast: iframe #online']);
        }
        assert.deepEqual(host.requests, []);
        assert.deepEqual(errors, []);
      } finally {
        await context.close();
      }
    });

// Issue #86: a record per tool result in the same frame. The host declines record A's link only
// after record B's result has arrived (holdAnswers, then release()): the refusal must not show
// under B, whether the App calls resetLinkStatus() itself or passes resetOnToolResult. ?reset=none
// is the control (the race as the MCP team saw it).
let recordsHtml;
async function buildRecords() {
  if (recordsHtml) return recordsHtml;
  const { build } = await import('vite');
  const outDir = mkdtempSync(join(tmpdir(), 'uvalib-mcp-app-records-'));
  try {
    await build({
      configFile: join(root, 'examples/mcp-app/vite.config.mjs'),
      root: join(root, 'test/fixtures/mcp-app-records'),
      build: { outDir },
      logLevel: 'error',
    });
    recordsHtml = readFileSync(join(outDir, 'index.html'), 'utf8');
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
  return recordsHtml;
}
const RECORD_A = 'https://search.lib.virginia.edu/sources/uva_library/items/a1';
const RECORD_B = 'https://search.lib.virginia.edu/sources/uva_library/items/b2';
const record = (title, url) => ({
  content: [{ type: 'text', text: title }],
  structuredContent: { title, url },
});
const linkStatus = (frame) =>
  frame.evaluate(
    () => document.getElementById('link-status').textContent.replace(/\s+/g, ' ').trim(),
    null,
  );

for (const mode of ['explicit', 'option', 'none']) {
  test(`a late refusal of the last record's link (reset: ${mode})`, async (t) => {
    if (skip(t)) return;
    const { context, page, host, errors } = await open({
      html: await buildRecords(),
      appUrl: `https://app.test/?reset=${mode}`,
      toolResult: record('Record A', RECORD_A),
      refuse: 'declined',
      holdAnswers: true,
    });
    try {
      await host.ready();
      await host.frame.waitForFunction(() => window.__records === 1, null, { timeout: 5000 });
      const clickLink = () =>
        host.frame.evaluate(() => document.getElementById('record-link').click(), null);
      await clickLink();
      await page.waitForFunction(() => window.__fakeMcpHost.links.length === 1, null, {
        timeout: 5000,
      });
      // record B arrives while the host is still deciding about A's link
      await host.notify('ui/notifications/tool-result', record('Record B', RECORD_B));
      await host.frame.waitForFunction(() => window.__records === 2, null, { timeout: 5000 });
      assert.equal(await host.release(), 1, "A's answer: declined");
      if (mode === 'none') {
        await host.frame.waitForFunction(
          (a) => document.getElementById('link-status').textContent.includes(a),
          RECORD_A,
          { timeout: 5000 },
        );
        return;
      }
      // A's answer has been read; then past the helper's 50 ms announcement delay
      await host.frame.waitForFunction(() => window.__answers === 1, null, { timeout: 5000 });
      await page.waitForTimeout(200);
      assert.equal(await linkStatus(host.frame), '', "no word about A's link under B");
      // B's own link is handled as usual
      await clickLink();
      await page.waitForFunction(() => window.__fakeMcpHost.links.length === 2, null, {
        timeout: 5000,
      });
      assert.equal((await host.state()).links[1], RECORD_B);
      assert.equal(await host.release(), 1);
      await host.frame.waitForFunction(
        (b) => document.getElementById('link-status').textContent.includes(b),
        RECORD_B,
        { timeout: 5000 },
      );
      assert.match(await linkStatus(host.frame), /^The link couldn't be opened from here\./);
      assert.deepEqual(errors(), [], 'no console error');
      assert.deepEqual(await host.violations(), [], 'no CSP violation');
      assert.deepEqual((await host.state()).protocolErrors, []);
    } finally {
      await context.close();
    }
  });
}

// Issue #89: the visitor pages on to a week the data lacks (request A; the host holds the
// tools/call answer), then back to a covered week (no request). A's answer then arrives, as data
// for A's week or as an error: with supply() the week shown stays as it is. ?mode=latest is the
// control: the README's old pattern (drop an answer only when a newer request was made) lets A's
// answer replace the data, or put the covered week in its error state.
let requestsHtml;
async function buildRequests() {
  if (requestsHtml) return requestsHtml;
  const { build } = await import('vite');
  const outDir = mkdtempSync(join(tmpdir(), 'uvalib-mcp-app-requests-'));
  try {
    await build({
      configFile: join(root, 'examples/mcp-app/vite.config.mjs'),
      root: join(root, 'test/fixtures/mcp-app-requests'),
      build: { outDir },
      logLevel: 'error',
    });
    requestsHtml = readFileSync(join(outDir, 'index.html'), 'utf8');
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
  return requestsHtml;
}

/** The week shown by the fixture's <library-weekly-hours>: its heading, state and first day. */
const shownWeek = (frame) =>
  frame.evaluate(() => {
    const el = document.querySelector('library-weekly-hours');
    const r = el.shadowRoot ?? el;
    return {
      heading: (r.querySelector('[role=heading]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      state: el.state,
      error: el.error,
    };
  }, null);
const weekButton = (frame, name) =>
  frame.evaluate((n) => {
    const el = document.querySelector('library-weekly-hours');
    [...(el.shadowRoot ?? el).querySelectorAll('button')]
      .find((b) => b.textContent.trim() === n)
      .click();
  }, name);

for (const mode of ['supply', 'latest'])
  for (const answer of ['data', 'error'])
    test(`a late answer (${answer}) after paging back to a covered week (${mode})`, async (t) => {
      if (skip(t)) return;
      const { context, page, host, errors } = await open({
        html: await buildRequests(),
        appUrl: `https://app.test/?mode=${mode}`,
        toolResult: undefined,
        holdTools: true,
      });
      try {
        await host.ready();
        await host.frame.waitForFunction(
          () => document.querySelector('library-weekly-hours')?.state === 'ready',
          null,
          { timeout: 5000 },
        );
        const before = await shownWeek(host.frame);
        await weekButton(host.frame, 'Next week');
        await host.frame.waitForFunction(
          () => document.querySelector('library-weekly-hours').state === 'loading',
          null,
          { timeout: 5000 },
        );
        // request A, held by the host; its arguments are what they were before issue #89
        let calls = (await host.state()).toolCalls;
        for (let i = 0; !calls.length && i < 50; i++) {
          await new Promise((r) => setTimeout(r, 50));
          calls = (await host.state()).toolCalls;
        }
        assert.equal(calls.length, 1);
        assert.deepEqual(Object.keys(calls[0].arguments).sort(), [
          'from',
          'library',
          'reason',
          'to',
        ]);
        const { from } = calls[0].arguments;
        await weekButton(host.frame, 'Previous week');
        await host.frame.waitForFunction(
          () => document.querySelector('library-weekly-hours').state === 'ready',
          null,
          { timeout: 5000 },
        );
        assert.deepEqual(await shownWeek(host.frame), before, 'back on the covered week');
        // A's answer: only A's week (what a server returns for the range asked), or a failure
        const aWeek = {
          libraries: [
            {
              id: 'clemons',
              name: 'Clemons Library',
              url: 'https://www.library.virginia.edu/libraries/clemons',
              days: Array.from({ length: 7 }, (_, i) => {
                const d = new Date(`${from}T12:00:00Z`);
                d.setUTCDate(d.getUTCDate() + i);
                return { date: d.toISOString().slice(0, 10), status: 'closed' };
              }),
            },
          ],
        };
        assert.equal(
          await host.releaseTools(
            answer === 'data'
              ? { content: [{ type: 'text', text: 'hours' }], structuredContent: aWeek }
              : { error: 'the hours service timed out' },
          ),
          1,
        );
        await host.frame.waitForFunction(() => window.__fixture.answers === 1, null, {
          timeout: 5000,
        });
        if (mode === 'latest' && answer === 'data')
          await page.waitForFunction(() => window.__fakeMcpHost.toolCalls.length === 2, null, {
            timeout: 5000,
          });
        else
          await host.frame.evaluate(
            () => document.querySelector('library-weekly-hours').updateComplete,
            null,
          );
        const after = await shownWeek(host.frame);
        if (mode === 'supply') {
          assert.deepEqual(after, before, 'the week shown did not change');
          assert.deepEqual(
            await host.frame.evaluate(() => window.__fixture.applied, null),
            [false],
            'supply() ignored the stale answer',
          );
          assert.equal((await host.state()).toolCalls.length, 1, 'nothing more was asked');
        } else if (answer === 'data') {
          // the control: A's week replaced the data, so the covered week is gone (asked for again)
          assert.equal(after.state, 'loading');
          assert.equal((await host.state()).toolCalls.length, 2);
        } else {
          // the control: the covered week shows the error state
          assert.deepEqual([after.state, after.error], ['error', true]);
        }
        assert.deepEqual(errors(), [], 'no console error');
        assert.deepEqual(await host.violations(), [], 'no CSP violation');
        assert.deepEqual((await host.state()).protocolErrors, []);
      } finally {
        await context.close();
      }
    });

test('a current answer applies: the week asked for shows (supply)', async (t) => {
  if (skip(t)) return;
  const { context, host, errors } = await open({
    html: await buildRequests(),
    appUrl: 'https://app.test/?mode=supply',
    toolResult: undefined,
    holdTools: true,
  });
  try {
    await host.ready();
    await host.frame.waitForFunction(
      () => document.querySelector('library-weekly-hours')?.state === 'ready',
      null,
      { timeout: 5000 },
    );
    const before = await shownWeek(host.frame);
    await weekButton(host.frame, 'Next week');
    let calls = [];
    for (let i = 0; !calls.length && i < 100; i++) {
      await new Promise((r) => setTimeout(r, 50));
      calls = (await host.state()).toolCalls;
    }
    const { from } = calls[0].arguments;
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(`${from}T12:00:00Z`);
      d.setUTCDate(d.getUTCDate() + i);
      return { date: d.toISOString().slice(0, 10), status: 'closed' };
    });
    const structuredContent = {
      libraries: [
        { id: 'clemons', name: 'Clemons Library', url: 'https://www.library.virginia.edu/', days },
      ],
    };
    assert.equal(await host.releaseTools({ content: [], structuredContent }), 1);
    await host.frame.waitForFunction(
      () => document.querySelector('library-weekly-hours').state === 'ready',
      null,
      { timeout: 5000 },
    );
    const after = await shownWeek(host.frame);
    assert.notEqual(after.heading, before.heading, "A's week shows");
    assert.deepEqual(await host.frame.evaluate(() => window.__fixture.applied, null), [true]);
    assert.deepEqual(errors(), []);
  } finally {
    await context.close();
  }
});

// Issue #88: zod (the SDK's schema library) tries `new Function('')` while the SDK loads unless
// it is jitless by then; under an App frame's CSP that is a securitypolicyviolation. Each fixture
// imports the SDK; @uvalib/web-components/mcp-app/jitless.js (a bare import) first, not at all
// (the control), or after the SDK (too late: it warns).
const fixtureBuilds = new Map();
async function buildFixture(dir) {
  if (!fixtureBuilds.has(dir)) {
    const { build } = await import('vite');
    const outDir = mkdtempSync(join(tmpdir(), 'uvalib-mcp-fixture-'));
    try {
      await build({
        configFile: join(root, 'examples/mcp-app/vite.config.mjs'),
        root: join(root, 'test/fixtures', dir),
        build: { outDir },
        logLevel: 'error',
      });
      fixtureBuilds.set(dir, readFileSync(join(outDir, 'index.html'), 'utf8'));
    } finally {
      rmSync(outDir, { recursive: true, force: true });
    }
  }
  return fixtureBuilds.get(dir);
}

for (const [dir, query, expected] of [
  ['mcp-jitless-first', '', { eval: false, warnings: [] }],
  ['mcp-jitless-none', '', { eval: true, warnings: [] }],
  ['mcp-jitless-late', '', { eval: true, warnings: ['jitless.js: zod loaded before it'] }],
  [
    'mcp-jitless-none',
    '?unsafe=1',
    { eval: true, warnings: ['connectMcpApp: zod is not jitless'] },
  ],
])
  test(`zod jitless: ${dir}${query}`, async (t) => {
    if (skip(t)) return;
    const html = await buildFixture(dir);
    // the bare import is in the bundle: the package's sideEffects list keeps it
    assert.equal(html.includes('zod loaded before it'), dir !== 'mcp-jitless-none');
    const context = await browser.newContext({ viewport: { width: 800, height: 1000 } });
    const page = await context.newPage();
    const warnings = [];
    const errors = [];
    page.on('console', (m) => {
      if (m.type() === 'warning') warnings.push(m.text());
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('pageerror', (e) => errors.push(String(e)));
    try {
      const host = await fakeMcpHost(page, { html, appUrl: `https://app.test/${query}` });
      await host.ready();
      // past the SDK's start-up and connectMcpApp
      await host.frame.waitForFunction(
        () => document.documentElement.dataset.uvaColorScheme,
        null,
        {
          timeout: 5000,
        },
      );
      await page.waitForTimeout(100);
      const violations = await host.violations();
      // WebKit blocks the attempt without reporting it (no event, no console message): there
      // only the first fixture's "no violation" and the warnings can be checked
      const reports = browser.browserType().name() !== 'webkit';
      assert.equal(
        violations.some((v) => /^script-src(-elem)? eval\b/.test(v)),
        expected.eval && reports,
        `CSP violations: ${JSON.stringify(violations)}`,
      );
      if (!expected.eval) assert.deepEqual(violations, []);
      const ours = warnings.filter((w) => /jitless|zod/i.test(w));
      assert.equal(ours.length, expected.warnings.length, JSON.stringify(warnings));
      expected.warnings.forEach((w, i) => assert.ok(ours[i].includes(w), ours[i]));
      assert.deepEqual(host.requests, []);
      assert.deepEqual(
        errors.filter(
          (e) => !/Lit is in dev mode|Content Security Policy|unsafe-eval|eval/i.test(e),
        ),
        [],
      );
    } finally {
      await context.close();
    }
  });

test('inline RIS reaches the host as a named UTF-8 download', async (t) => {
  if (skip(t)) return;
  const { context, page, host } = await open({});
  try {
    await host.ready();
    const ris = 'TY  - BOOK\r\nTI  - Café #1 & 2\r\nER  - ';
    await host.frame.evaluate(async (text) => {
      const el = document.querySelector('uvalib-citation');
      el.risText = text;
      await el.updateComplete;
      el.shadowRoot.querySelector('a[download]').click();
    }, ris);
    await page.waitForFunction(() => window.__fakeMcpHost.downloads.length > 0, null, {
      timeout: 5000,
    });
    const state = await host.state();
    assert.deepEqual(state.badDownloads, []);
    assert.deepEqual(state.downloads, [
      {
        contents: [
          {
            type: 'resource',
            resource: {
              uri: 'file:///citation.ris',
              mimeType: 'application/x-research-info-systems',
              text: ris,
            },
          },
        ],
      },
    ]);
    assert.deepEqual(await host.violations(), []);
  } finally {
    await context.close();
  }
});

for (const theme of ['light', 'dark']) {
  test(`${theme}: compact selectable results fit a narrow frame with separate link and checkbox names`, async (t) => {
    if (skip(t)) return;
    const { context, page, host } = await open({ theme });
    try {
      await host.ready();
      await host.frame.waitForFunction(
        () => document.querySelector('site-alerts')?.data !== undefined,
        null,
      );
      const frame = host.frame;
      const sizes = await frame.evaluate(async () => {
        const main = document.querySelector('main');
        main.innerHTML = `<h1>Results</h1><uvalib-card-grid selectable no-selection-bar>
    <uvalib-card heading-level="2" item-id="1" new-tab href="https://example.org/1"><span slot="heading">Climate policy</span>Jane Smith · Book · Available at Shannon Library</uvalib-card>
    <uvalib-card heading-level="2" item-id="2" href="https://example.org/2"><span slot="heading">Climate science</span>Jane Smith · Book</uvalib-card>
    </uvalib-card-grid><uvalib-pager mode="load-more" shown="2" total="5"></uvalib-pager>`;
        const grid = main.querySelector('uvalib-card-grid');
        const card = grid.querySelector('uvalib-card');
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const full = grid.offsetHeight;
        grid.compact = true;
        await grid.updateComplete;
        const compact = grid.offsetHeight;
        const height = main.offsetHeight;
        const target = card.shadowRoot.querySelector('.card-select').offsetHeight;
        grid.compact = false;
        await grid.updateComplete;
        const restored = grid.offsetHeight;
        card.compact = true;
        await card.updateComplete;
        const single = grid.offsetHeight;
        grid.compact = true;
        await grid.updateComplete;
        return {
          width: innerWidth,
          overflow: document.documentElement.scrollWidth > innerWidth,
          full,
          compact,
          restored,
          single,
          height,
          target,
        };
      }, null);
      assert.equal(sizes.width, 320);
      assert.equal(sizes.overflow, false);
      assert.ok(sizes.compact < sizes.single && sizes.single < sizes.full, JSON.stringify(sizes));
      assert.equal(sizes.full, sizes.restored);
      assert.ok(sizes.height <= 500 && sizes.target >= 44, JSON.stringify(sizes));
      const link = frame.getByRole('link', {
        name: 'Climate policy (opens in a new tab)',
        exact: true,
      });
      assert.equal(await link.count(), 1);
      assert.equal(await link.getAttribute('target'), '_blank');
      assert.equal(
        await frame.getByRole('checkbox', { name: 'Select Climate policy', exact: true }).count(),
        1,
      );
      const { violations } = await strictAxe(page, { frame: 'iframe' });
      assert.deepEqual(formatViolations(violations), []);
      await frame.evaluate(() => {
        document.querySelector('uvalib-card').hidden = true;
      }, null);
      await frame.waitForFunction(
        () => document.querySelector('uvalib-card-grid').shadowRoot.querySelector('li').hidden,
        null,
        { timeout: 3000 },
      );
      assert.equal(await frame.getByRole('listitem').count(), 1);
    } finally {
      await context.close();
    }
  });
}
