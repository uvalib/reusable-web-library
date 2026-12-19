import assert from 'node:assert/strict';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';
import { CDN } from '../scripts/bundle-sizes.mjs';

const PAGE = 'https://fixture.test';
const ALLOWED = 'https://allowed.test';
const OTHER = 'https://other.test';
const PRODUCTION = 'https://d2q6t6fdv76k7r.cloudfront.net';
const STAGING = 'https://dzfvxb8mejnv6.cloudfront.net';
const ALERTS = '/v1/uvalib-alerts.js';
const PAGEFIND = '/search/pagefind-ui.js';
const MATOMO = '/analytics/matomo.js';

const alertsStub = "customElements.define('uvalib-alerts', class extends HTMLElement {})";
const pagefindStub = `
  window.pagefindOptions = [];
  window.PagefindUI = class {
    constructor({ bundlePath, mergeIndex }) {
      window.pagefindOptions.push({ bundlePath, mergeIndex });
    }
    triggerSearch() {}
    triggerFilters() {}
    destroy() {}
  };
`;
const matomoStub = 'window.matomoLoads = (window.matomoLoads || 0) + 1';

let browser;
before(async () => {
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
});

async function fixture(t, { policy = '', head = '', body, runtime = {} }) {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  t.after(() => context.close());
  const page = await context.newPage();
  const requests = [];
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.href === PAGE + '/') {
      return route.fulfill({
        contentType: 'text/html',
        body: `<!doctype html><html ${policy}><head>${head}</head><body>${body}</body></html>`,
      });
    }
    if (url.origin === PAGE && url.pathname.startsWith('/pkg/')) {
      return route.fulfill({ path: join(CDN, url.pathname.slice('/pkg/'.length)) });
    }
    requests.push(url.href);
    if (!Object.hasOwn(runtime, url.href) || runtime[url.href] === null) return route.abort();
    return route.fulfill({
      contentType: 'text/javascript',
      headers: { 'access-control-allow-origin': '*' },
      body: runtime[url.href],
    });
  });
  await page.goto(PAGE + '/');
  return {
    page,
    requests,
    errors,
    async load(...tags) {
      await page.evaluate(
        (urls) => Promise.all(urls.map((url) => import(url))),
        tags.map((tag) => `${PAGE}/pkg/${tag}.js`),
      );
      await page.evaluate(async (tags) => {
        for (const tag of tags) {
          await customElements.whenDefined(tag);
          await Promise.all([...document.querySelectorAll(tag)].map((el) => el.updateComplete));
        }
      }, tags);
    },
  };
}

const pagefindUnavailable = (page) =>
  page.getByText('Search is not available right now. Please try again later.');

test('absent policies preserve custom HTTPS integrations and share scripts between instances', async (t) => {
  const { page, requests, errors, load } = await fixture(t, {
    body: `
      <site-alerts alerts-src="${ALLOWED}"></site-alerts>
      <site-alerts alerts-src="${ALLOWED}"></site-alerts>
      <uvalib-pagefind-search bundle-path="${ALLOWED}/search"></uvalib-pagefind-search>
      <uvalib-pagefind-search bundle-path="${ALLOWED}/search"></uvalib-pagefind-search>
      <site-analytics matomoid="8" matomourl="${ALLOWED}/analytics/"></site-analytics>
      <site-analytics matomoid="8" matomourl="${ALLOWED}/analytics/"></site-analytics>
    `,
    runtime: {
      [ALLOWED + ALERTS]: alertsStub,
      [ALLOWED + PAGEFIND]: pagefindStub,
      [ALLOWED + MATOMO]: matomoStub,
    },
  });
  await load('site-alerts', 'uvalib-pagefind-search', 'site-analytics');
  await page.waitForFunction(
    () =>
      customElements.get('uvalib-alerts') &&
      window.pagefindOptions?.length === 2 &&
      window.matomoLoads === 1,
  );
  assert.deepEqual([...requests].sort(), [ALLOWED + MATOMO, ALLOWED + PAGEFIND, ALLOWED + ALERTS]);
  assert.equal(await page.locator('uvalib-alerts[data-site-alerts]').count(), 1);
  assert.equal(
    await page.evaluate(() => window._paq.filter(([name]) => name === 'trackPageView').length),
    1,
  );
  assert.deepEqual(errors, []);
});

test('alerts policy admits staging and rejects production in the same document', async (t) => {
  const { page, requests, load } = await fixture(t, {
    policy: `data-uvalib-alerts-origins="${ALLOWED}    ${STAGING}"`,
    body: '<site-alerts></site-alerts><site-alerts alerts-env="staging"></site-alerts>',
    runtime: { [PRODUCTION + ALERTS]: alertsStub, [STAGING + ALERTS]: alertsStub },
  });
  await load('site-alerts');
  await page.waitForFunction(() => customElements.get('uvalib-alerts'));
  assert.deepEqual(requests, [STAGING + ALERTS]);
});

test('self still names the page origin when base points at another origin', async (t) => {
  const { page, requests, load } = await fixture(t, {
    policy: 'data-uvalib-pagefind-origins="self"',
    head: `<base href="${OTHER}/">`,
    body: `
      <uvalib-pagefind-search bundle-path="/search"></uvalib-pagefind-search>
      <uvalib-pagefind-search bundle-path="${PAGE}/search"></uvalib-pagefind-search>
    `,
    runtime: { [PAGE + PAGEFIND]: pagefindStub, [OTHER + PAGEFIND]: pagefindStub },
  });
  await load('uvalib-pagefind-search');
  await pagefindUnavailable(page).waitFor();
  await page.waitForFunction(() => window.pagefindOptions?.length === 1);
  assert.deepEqual(requests, [PAGE + PAGEFIND]);
});

test('self permits same-origin scripts in host-owned subdirectories', async (t) => {
  const { page, requests, load } = await fixture(t, {
    policy: 'data-uvalib-alerts-origins="self" data-uvalib-matomo-origins="self"',
    head: '<base href="/tools/">',
    body: `
      <site-alerts alerts-src="alerts"></site-alerts>
      <site-analytics matomoid="8" matomourl="analytics/"></site-analytics>
    `,
    runtime: {
      [PAGE + '/tools/alerts' + ALERTS]: alertsStub,
      [PAGE + '/tools' + MATOMO]: matomoStub,
    },
  });
  await load('site-alerts', 'site-analytics');
  await page.waitForFunction(() => customElements.get('uvalib-alerts') && window.matomoLoads === 1);
  assert.deepEqual([...requests].sort(), [
    PAGE + '/tools/alerts' + ALERTS,
    PAGE + '/tools' + MATOMO,
  ]);
});

test('an empty policy blocks dynamic alerts, Pagefind and Matomo scripts', async (t) => {
  const { page, requests, load } = await fixture(t, {
    policy:
      'data-uvalib-alerts-origins="" data-uvalib-pagefind-origins="" data-uvalib-matomo-origins=""',
    body: `
      <site-alerts alerts-src="${ALLOWED}"></site-alerts>
      <uvalib-pagefind-search bundle-path="${ALLOWED}/search"></uvalib-pagefind-search>
      <site-analytics matomoid="8" matomourl="${ALLOWED}/analytics/"></site-analytics>
    `,
  });
  await load('site-alerts', 'uvalib-pagefind-search', 'site-analytics');
  await pagefindUnavailable(page).waitFor();
  assert.deepEqual(requests, []);
  assert.equal(await page.evaluate(() => document.querySelectorAll('script[src]').length), 0);
  assert.deepEqual(await page.evaluate(() => window._paq ?? []), []);
});

test('blocked Matomo origins cannot queue tracker configuration or events', async (t) => {
  const { page, requests, load } = await fixture(t, {
    policy: `data-uvalib-matomo-origins="${ALLOWED}"`,
    body: '<site-analytics matomoid="8" matomourl="https://allowed.test:8443/analytics/"></site-analytics>',
  });
  await load('site-analytics');
  const commands = await page.evaluate(() => {
    document.dispatchEvent(
      new CustomEvent('site-analytics-event', {
        detail: { event: ['test-category', 'test-action'] },
      }),
    );
    return window._paq ?? [];
  });
  assert.deepEqual(requests, []);
  assert.equal(await page.locator('script[src]').count(), 0);
  assert.deepEqual(commands, []);
});

test('a pinned alerts build and preinstalled Matomo configuration remain usable', async (t) => {
  const pinned = OTHER + '/v1.2.3/uvalib-alerts.iife.js';
  const { page, requests, load } = await fixture(t, {
    policy: 'data-uvalib-alerts-origins="" data-uvalib-matomo-origins=""',
    head: `<script src="${pinned}"></script><script>window._paq = [['setSiteId', '9']]</script>`,
    body: '<site-alerts></site-alerts><site-analytics matomoid="8"></site-analytics>',
    runtime: { [pinned]: alertsStub },
  });
  await load('site-alerts', 'site-analytics');
  await page.waitForFunction(() => document.querySelector('uvalib-alerts')?.matches(':defined'));
  assert.deepEqual(
    await page.evaluate(() => {
      document.dispatchEvent(
        new CustomEvent('site-analytics-event', {
          detail: { event: ['test-category', 'test-action'] },
        }),
      );
      return window._paq;
    }),
    [
      ['setSiteId', '9'],
      ['trackEvent', 'test-category', 'test-action'],
    ],
  );
  assert.deepEqual(requests, [pinned]);
});

test('a preinstalled Pagefind constructor receives only approved bundle and merge paths', async (t) => {
  const { page, requests, errors, load } = await fixture(t, {
    policy: `data-uvalib-pagefind-origins="self ${ALLOWED}"`,
    head: `<script>${pagefindStub}</script>`,
    body: `
      <uvalib-pagefind-search bundle-path="/search" merge-index='[{"bundlePath":"${ALLOWED}/other"}]'></uvalib-pagefind-search>
      <uvalib-pagefind-search bundle-path="${OTHER}/search"></uvalib-pagefind-search>
      <uvalib-pagefind-search options='{"bundlePath":"${OTHER}/search"}'></uvalib-pagefind-search>
      <uvalib-pagefind-search merge-index='[{"bundlePath":"${OTHER}/other"}]'></uvalib-pagefind-search>
      <uvalib-pagefind-search options='{"mergeIndex":[{"bundlePath":"${OTHER}/other"}]}'></uvalib-pagefind-search>
    `,
  });
  await load('uvalib-pagefind-search');
  assert.equal(await pagefindUnavailable(page).count(), 4);
  const options = await page.evaluate(() => window.pagefindOptions);
  assert.equal(options.length, 1);
  assert.equal(new URL(options[0].bundlePath, PAGE).href, PAGE + '/search/');
  assert.equal(new URL(options[0].mergeIndex[0].bundlePath, PAGE).href, ALLOWED + '/other/');
  assert.deepEqual(requests, []);
  assert.deepEqual(errors, []);
});

test('allowed alerts and Pagefind network failures keep their fallback behavior', async (t) => {
  const { page, requests, errors, load } = await fixture(t, {
    policy: `data-uvalib-alerts-origins="${ALLOWED} ${OTHER}" data-uvalib-pagefind-origins="${ALLOWED}"`,
    body: `
      <site-alerts alerts-src="${ALLOWED}"></site-alerts>
      <uvalib-pagefind-search bundle-path="${ALLOWED}/search"></uvalib-pagefind-search>
    `,
    runtime: {
      [ALLOWED + ALERTS]: null,
      [ALLOWED + PAGEFIND]: null,
      [OTHER + ALERTS]: alertsStub,
    },
  });
  await load('site-alerts', 'uvalib-pagefind-search');
  await pagefindUnavailable(page).waitFor();
  await page.waitForFunction(() => !document.querySelector('script[src$="/uvalib-alerts.js"]'));
  assert.equal(await page.evaluate(() => customElements.get('uvalib-alerts') !== undefined), false);
  await page.locator('site-alerts').evaluate((element, allowed) => {
    element.alertsSrc = allowed;
  }, OTHER);
  await page.waitForFunction(() => customElements.get('uvalib-alerts'));
  assert.deepEqual([...requests].sort(), [ALLOWED + PAGEFIND, ALLOWED + ALERTS, OTHER + ALERTS]);
  assert.deepEqual(errors, []);
});

test('absent policies still reject non-HTTP(S) script URLs', async (t) => {
  const { page, requests, load } = await fixture(t, {
    body: `
      <site-alerts alerts-src="file:///runtime/alerts/"></site-alerts>
      <uvalib-pagefind-search bundle-path="file:///runtime/search/"></uvalib-pagefind-search>
      <site-analytics matomoid="8" matomourl="file:///runtime/analytics/"></site-analytics>
    `,
  });
  await load('site-alerts', 'uvalib-pagefind-search', 'site-analytics');
  await pagefindUnavailable(page).waitFor();
  assert.equal(await page.locator('script[src]').count(), 0);
  assert.deepEqual(await page.evaluate(() => window._paq ?? []), []);
  assert.deepEqual(requests, []);
});

test('a failed Matomo request leaves one shared queue and no duplicate page views', async (t) => {
  const { page, requests, errors, load } = await fixture(t, {
    policy: 'data-uvalib-matomo-origins="self"',
    body: '<site-analytics matomoid="8" matomourl="/analytics/"></site-analytics>',
    runtime: { [PAGE + MATOMO]: null },
  });
  const failed = page.waitForEvent('requestfailed', (req) => req.url() === PAGE + MATOMO);
  await load('site-analytics');
  await failed;
  const views = await page.evaluate(async () => {
    const copy = document.querySelector('site-analytics').cloneNode(false);
    document.body.append(copy);
    await copy.updateComplete;
    return window._paq.filter(([command]) => command === 'trackPageView').length;
  });
  assert.equal(views, 1);
  assert.deepEqual(requests, [PAGE + MATOMO]);
  assert.deepEqual(errors, []);
});
