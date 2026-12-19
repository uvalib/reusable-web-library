import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { CDN, scenarioSizes } from '../scripts/bundle-sizes.mjs';

let browser;
before(async () => {
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
});

// Fresh registries, production files and no outside network.
async function fixture(t, html, overrides = {}) {
  const page = await browser.newPage();
  t.after(() => page.close());
  const scripts = new Set();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== 'https://fixture.test') return route.abort();
    const file = url.pathname.slice(1);
    if (!file) return route.fulfill({ contentType: 'text/html', body: '<!doctype html>' + html });
    if (file.endsWith('.js')) scripts.add(file);
    if (Object.hasOwn(overrides, file)) return overrides[file](route);
    return route.fulfill({ path: join(CDN, file) });
  });
  await page.goto('https://fixture.test/', { waitUntil: 'domcontentloaded' });
  return { page, scripts, errors };
}

const deferred = '/site-page.js#defer-footer';
const scenarios = scenarioSizes();
test('ordinary site-page still registers standalone footers without mounting a page', async (t) => {
  const { page, scripts } = await fixture(t, '<site-footer></site-footer>');
  await page.evaluate(() => import('/site-page.js'));
  await page.waitForSelector('site-footer:defined', { state: 'attached', timeout: 5000 });
  assert.deepEqual(scripts, new Set(scenarios['site-page with footer'].files));
});

for (const mode of ['shadow', 'light']) {
  const attr = mode === 'light' ? 'no-shadow-dom' : '';
  for (const variant of ['/site-page.js', deferred]) {
    test(mode + ' no-footer graph for ' + variant, async (t) => {
      const { page, scripts, errors } = await fixture(
        t,
        `<site-page no-footer ${attr}><p slot="pre-footer">Before</p><uvalib-card ${attr}></uvalib-card><uvalib-copy ${attr}></uvalib-copy></site-page>`,
      );
      const original = await page.locator('p').elementHandle();
      await page.evaluate((url) => import(url), variant);
      const lazy = variant === deferred;
      await page.waitForFunction(
        (lazy) => customElements.get('site-alerts') && (lazy || customElements.get('site-footer')),
        lazy,
        { timeout: 5000 },
      );
      assert.deepEqual(
        scripts,
        new Set(scenarios[lazy ? 'site-page deferred without footer' : 'site-page default'].files),
      );
      await page.evaluate(async () => {
        await Promise.all([import('/uvalib-card.js'), import('/uvalib-copy.js')]);
      });
      for (const tag of ['site-page', 'site-header', 'uvalib-card', 'uvalib-copy']) {
        assert.equal(
          await page
            .locator(tag)
            .first()
            .evaluate((el) => el.matches(':defined') && !!el.shadowRoot),
          mode === 'shadow',
          tag,
        );
        assert.equal(await page.locator(tag + ':defined').count(), 1);
      }
      const footer = page.locator('site-footer');
      const display = () => footer.evaluate((el) => getComputedStyle(el).display);
      assert.equal(await display(), 'none');
      await page.locator('site-page').evaluate((el) => {
        el.noFooter = false;
      });
      await page.waitForSelector('site-footer:defined', { state: 'attached', timeout: 5000 });
      assert.notEqual(await display(), 'none');
      assert.deepEqual(scripts, new Set(scenarios['site-page default with card and copy'].files));
      await page.emulateMedia({ media: 'print' });
      assert.equal(await display(), 'none');
      await page.locator('site-page').evaluate((el) => {
        el.printChrome = true;
      });
      assert.notEqual(await display(), 'none');
      await page.locator('site-page').evaluate(async (el) => {
        el.noFooter = true;
        await el.updateComplete;
        el.noFooter = false;
        await el.updateComplete;
      });
      assert.equal(
        await original.evaluate(
          (el) =>
            el.isConnected &&
            !!(el.closest('site-footer') || el.assignedSlot?.closest('site-footer')),
        ),
        true,
      );
      assert.deepEqual(errors, []);
    });
  }
  test(
    mode + ' deferred page works even when the initially visible footer fails to load',
    async (t) => {
      const { page, errors } = await fixture(
        t,
        `<site-page no-alerts ${attr}><p>Main content</p></site-page>`,
        { 'site-footer.js': (route) => route.abort() },
      );
      const reported = page.waitForEvent('console', {
        predicate: (m) => m.type() === 'error' && m.text().includes('failed to load site-footer'),
        timeout: 5000,
      });
      await page.evaluate((url) => import(url), deferred);
      await reported;
      assert.ok(await page.getByText('Main content', { exact: true }).isVisible());
      assert.deepEqual(errors, []);
    },
  );
}

for (const mode of ['shadow', 'light']) {
  const attr = mode === 'light' ? 'no-shadow-dom' : '';
  const link = '<link rel="stylesheet" href="/base.css">';
  const reset = '<style>body {margin:19px}</style>';
  for (const css of ['early', 'missing', 'delayed', 'mismatched', 'offline', 'opt-out', 'legacy']) {
    test(mode + ' page globals with ' + css + ' CSS', async (t) => {
      const legacy = css === 'legacy';
      const early = !['missing', 'delayed'].includes(css);
      const markup = legacy
        ? `<site-style ${attr}>Content</site-style>`
        : `<site-page no-footer no-alerts ${attr} ${css === 'opt-out' ? 'no-global-styles' : ''}><h1>Library</h1><p>Content</p></site-page>`;
      const { page } = await fixture(
        t,
        (early ? link : '') + reset + markup,
        css === 'offline'
          ? { 'base.css': (route) => route.abort() }
          : css === 'mismatched'
            ? {
                'base.css': (route) =>
                  route.fulfill({ contentType: 'text/css', body: 'body{margin:31px}' }),
              }
            : {},
      );
      await page.waitForLoadState();
      const result = await page.evaluate(
        async ({ css, entry }) => {
          const paint = () =>
            new Promise((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
            );
          let shifts = 0;
          const collect = (entries) => {
            for (const e of entries) if (!e.hadRecentInput) shifts += e.value;
          };
          const observer = new PerformanceObserver((list) => collect(list.getEntries()));
          observer.observe({ type: 'layout-shift' });
          await paint();
          await import(entry);
          if (css === 'delayed') {
            const node = document.createElement('link');
            node.rel = 'stylesheet';
            node.href = '/base.css';
            await new Promise((resolve) => {
              node.onload = resolve;
              document.head.prepend(node);
            });
          }
          await paint();
          collect(observer.takeRecords());
          observer.disconnect();
          const margin = () => getComputedStyle(document.body).marginTop;
          const measured = { margin: margin(), shifts };
          if (css !== 'early') return measured;
          const rules = (sheet) => Array.from(sheet.cssRules, (r) => r.cssText);
          const linked = new Set(rules(document.querySelector('link').sheet));
          const globalSheet = document.adoptedStyleSheets.find((sheet) =>
            rules(sheet).some((r) => r.startsWith('body {') && linked.has(r)),
          );
          const globalRules = rules(globalSheet);
          const overlap = globalRules.filter((r) => linked.has(r));
          const remaining = globalRules.filter((r) => !linked.has(r));
          const source = overlap.join('\n');
          const samples = [];
          for (let i = 0; i < 25; i++) {
            const sheet = new CSSStyleSheet();
            const start = performance.now();
            sheet.replaceSync(source);
            samples.push(performance.now() - start);
          }
          // Simulate removing only identical rules while retaining accessibility rules.
          globalSheet.replaceSync(remaining.join('\n'));
          return {
            ...measured,
            linked: linked.size,
            adopted: globalRules.length,
            overlap: overlap.length,
            medianMs: samples.sort((a, b) => a - b)[12],
            afterRemoval: margin(),
          };
        },
        { css, entry: legacy ? '/site-style.js' : deferred },
      );
      t.diagnostic(JSON.stringify(result));
      assert.equal(
        result.margin,
        css === 'opt-out' || (legacy && mode === 'shadow') ? '19px' : '0px',
      );
      if (css === 'early') {
        assert.ok(result.overlap > 0 && result.overlap < result.adopted);
        assert.equal(result.afterRemoval, '19px');
      }
    });
  }
}
