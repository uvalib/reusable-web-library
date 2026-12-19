import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { buildPagefindDemo } from '../scripts/pagefind-demo.mjs';
import { chromium } from 'playwright';
import { CDN } from '../scripts/bundle-sizes.mjs';

const CSP = "require-trusted-types-for 'script'; trusted-types lit-html";
const origin = 'https://fixture.test';
const timeout = { timeout: 5000 };

let browser;
before(async () => {
  browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }));
});
after(async () => {
  await browser?.close();
});

// Loaded before the production modules. This DOM-only renderer leaves the real Pagefind search pending until
// the test releases them, and uses DOM APIs so it can run with the same policy as the page.
function fixtureScript() {
  window.violations = [];
  document.addEventListener('securitypolicyviolation', (event) => {
    window.violations.push({
      directive: event.effectiveDirective,
      sample: event.sample,
    });
  });

  function append(parent, tag, className, text) {
    const el = document.createElement(tag);
    el.className = className;
    if (text) el.textContent = text;
    parent.append(el);
    return el;
  }

  window.PagefindUI = class {
    constructor({ element }) {
      const ui = append(element, 'div', 'pagefind-ui');
      const form = append(ui, 'form', 'pagefind-ui__form');
      this.input = append(form, 'input', 'pagefind-ui__search-input');
      const drawer = append(form, 'div', 'pagefind-ui__drawer');
      this.area = append(drawer, 'div', 'pagefind-ui__results-area');
    }

    triggerSearch(query) {
      this.input.value = query;
      append(this.area, 'p', 'pagefind-ui__message', 'Searching for ' + query);
    }

    async finishSearch() {
      const { createInstance } = await import('/pagefind/pagefind.js');
      this.index = createInstance({ noWorker: true });
      const { results } = await this.index.search(this.input.value);
      const hits = await Promise.all(results.map((hit) => hit.data()));
      this.area.replaceChildren();
      append(
        this.area,
        'p',
        'pagefind-ui__message',
        hits.length + ' results for ' + this.input.value,
      );
      const list = append(this.area, 'ol', 'pagefind-ui__results');
      for (const hit of hits) append(list, 'li', 'pagefind-ui__result', hit.meta.title);
    }

    destroy() {
      this.index?.destroy();
    }
  };

  window.copied = [];
  window.clipboardStub = {
    writeText: async (text) => window.copied.push({ text, via: 'writeText' }),
    write: async ([item]) => {
      const read = async (type) => (await item.getType(type)).text();
      window.copied.push({
        text: await read('text/plain'),
        html: await read('text/html'),
        via: 'write',
      });
    },
  };
  Object.defineProperty(navigator, 'clipboard', { value: window.clipboardStub });
}

async function fixture(t, body, entry, index, expectBlockedTemplate = false) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  t.after(async () => {
    try {
      const violations = await page.evaluate(() => window.violations);
      assert.deepEqual(errors, []);
      if (expectBlockedTemplate) {
        // Only the simulated legacy parser should be refused. No default policy
        // may turn the assignment into an accepted string.
        assert.equal(violations.length, 1);
        assert.equal(violations[0].directive, 'require-trusted-types-for');
        assert.match(violations[0].sample, /innerHTML/);
      } else assert.deepEqual(violations, []);
    } finally {
      await page.close();
    }
  });

  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === '/')
      return route.fulfill({
        contentType: 'text/html',
        headers: { 'content-security-policy': CSP },
        body: `<!doctype html><html lang="en"><head><meta charset="utf-8">
          <script src="/fixture.js"></script>
          <script type="module" src="/dist-cdn/${entry}.js"></script>
          </head><body>${body}</body></html>`,
      });
    if (index && url.pathname.startsWith('/pagefind/'))
      return route.fulfill({ path: join(index, url.pathname.slice('/pagefind/'.length)) });
    if (url.pathname === '/fixture.js')
      return route.fulfill({
        contentType: 'text/javascript',
        body: `(${fixtureScript.toString()})();`,
      });
    if (url.pathname.startsWith('/dist-cdn/'))
      return route.fulfill({ path: join(CDN, url.pathname.slice('/dist-cdn/'.length)) });
    return route.abort();
  });

  await page.goto(origin + '/?q=virginia');
  assert.equal(await page.evaluate(() => window.trustedTypes.defaultPolicy === null), true);
  return page;
}

test('Pagefind holds the skeleton until results arrive under strict Trusted Types', async (t) => {
  const index = await mkdtemp(join(tmpdir(), 'pagefind-strict-'));
  t.after(() => rm(index, { recursive: true, force: true }));
  await buildPagefindDemo(index);
  const tag = 'uvalib-pagefind-search';
  const page = await fixture(
    t,
    `<${tag} searching page-size="2" show-sub-results></${tag}>`,
    tag,
    index,
  );
  const search = page.locator(tag);
  const skeleton = search.locator('.uvalib-pagefind-search__skeleton');
  await search.locator('.pagefind-ui__message').waitFor(timeout);
  assert.equal(await search.locator('input').inputValue(), 'virginia');
  assert.equal(await skeleton.getAttribute('aria-hidden', timeout), 'true');
  assert.equal(await skeleton.locator('.uvalib-pagefind-search__skeleton-result').count(), 2);
  assert.equal(await skeleton.locator('.uvalib-pagefind-search__skeleton-sub').count(), 4);
  assert.equal(await skeleton.locator('.uvalib-skeleton-text').count(), 21);

  await search.evaluate((el) => el.ui.finishSearch());
  await skeleton.waitFor({ state: 'detached', ...timeout });
  assert.equal(await search.getAttribute('searching'), null);
  const titles = await search.locator('.pagefind-ui__result').allTextContents();
  assert.equal(titles.length, 7);
  assert.ok(titles.includes('The Virginia Reel'));
  await search
    .getByRole('status')
    .filter({ hasText: /^7 results for virginia$/ })
    .waitFor(timeout);
});

const citation = {
  format: 'MLA',
  html: 'Jefferson. <i lang="en" class="title" data-id="123">Notes on Virginia</i>.',
  text: 'Jefferson. Notes on Virginia.',
};

async function openCitation(t, noShadow = false, expectBlockedTemplate = false) {
  const tag = 'uvalib-citation';
  const page = await fixture(
    t,
    `<${tag}${noShadow ? ' no-shadow-dom' : ''}></${tag}>`,
    tag,
    undefined,
    expectBlockedTemplate,
  );
  await page.waitForSelector(tag + ':defined', { state: 'attached', ...timeout });
  return { page, element: page.locator(tag) };
}

async function copyCitation(page, element, count) {
  await element.getByRole('button', { name: 'Copy citation' }).click(timeout);
  await page.waitForFunction((count) => window.copied.length === count, count, timeout);
  await element.locator('.status').filter({ hasText: 'MLA citation copied' }).waitFor(timeout);
  return page.evaluate(() => window.copied.at(-1));
}

for (const noShadow of [false, true]) {
  test(`citation renders and copies sanitized HTML under strict Trusted Types in ${noShadow ? 'light' : 'shadow'} DOM`, async (t) => {
    const { page, element } = await openCitation(t, noShadow);
    await element.evaluate((el, data) => {
      el.citations = [data];
    }, citation);
    const region = element.getByRole('region', { name: 'MLA citation' });
    const italic = region.locator('i');
    assert.equal(await element.evaluate((el) => !!el.shadowRoot), !noShadow);
    assert.equal(await region.textContent(timeout), citation.text);
    assert.equal(await italic.textContent(timeout), 'Notes on Virginia');
    assert.deepEqual(await italic.evaluate((el) => el.getAttributeNames()), ['lang']);
    assert.equal(await italic.getAttribute('lang'), 'en');
    assert.deepEqual(await copyCitation(page, element, 1), {
      html: 'Jefferson. <i lang="en">Notes on Virginia</i>.',
      text: citation.text,
      via: 'write',
    });

    await page.evaluate(() => {
      window.clipboardStub.write = async () => {
        throw new Error('Rich clipboard write refused');
      };
    });
    assert.deepEqual(await copyCitation(page, element, 2), {
      text: citation.text,
      via: 'writeText',
    });
  });
}

test('citation uses supplied text under strict Trusted Types when setHTML is unavailable', async (t) => {
  const { page, element } = await openCitation(t, false, true);
  await element.evaluate((el, data) => {
    Object.defineProperty(Element.prototype, 'setHTML', { value: undefined });
    el.citations = [data];
  }, citation);
  const region = element.getByRole('region', { name: 'MLA citation' });
  assert.equal(await region.textContent(timeout), citation.text);
  assert.equal(await region.locator('i').count(), 0);
  assert.deepEqual(await copyCitation(page, element, 1), {
    text: citation.text,
    via: 'writeText',
  });
});
