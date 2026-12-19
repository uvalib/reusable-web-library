import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { build } from 'vite';
import config from '../examples/floorplan-tasks/vite.config.mjs';

const contentTypes = {
  css: 'text/css',
  html: 'text/html',
  ico: 'image/x-icon',
  js: 'text/javascript',
};

test('Shannon floorplan tasks work on desktop and phone', async (t) => {
  let browser;
  try {
    browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }));
  } catch (err) {
    return t.skip(`Chromium is unavailable: ${err.message.split('\n')[0]}`);
  }
  t.after(() => browser.close());

  const { output } = await build({
    ...config,
    configFile: false,
    logLevel: 'silent',
    build: { ...config.build, write: false },
  });
  const files = new Map(output.map((file) => [`/${file.fileName}`, file.source ?? file.code]));
  const axeSource = await readFile(
    fileURLToPath(import.meta.resolve('axe-core/axe.min.js')),
    'utf8',
  );

  for (const { name, width, light } of [
    { name: 'desktop, Shadow DOM', width: 1360, light: false },
    { name: 'phone, light DOM', width: 390, light: true },
  ]) {
    await t.test(name, async () => {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      page.setDefaultTimeout(5000);
      try {
        const errors = [];
        page.on('pageerror', (err) => errors.push(err.message));
        await page.route('**/*', async (route) => {
          const { origin, pathname } = new URL(route.request().url());
          let body = origin === 'https://floorplan.test' ? files.get(pathname) : undefined;
          if (!body) return route.abort();
          if (light && pathname.endsWith('.html'))
            body = body.replace('<uvalib-floorplan', '<uvalib-floorplan no-shadow-dom');
          return route.fulfill({
            body: Buffer.from(body),
            contentType: contentTypes[pathname.split('.').pop()],
          });
        });
        await page.goto('https://floorplan.test/examples/floorplan-tasks/index.html');
        const map = page.locator('uvalib-floorplan');
        const selected = async () =>
          map.evaluate(async (el) => {
            await el.updateComplete;
            return [el.floor, el.selected];
          });
        const tasks = page.getByRole('navigation', { name: 'Floorplan tasks' });
        await page.addScriptTag({ content: axeSource });
        const audit = async () => {
          const violations = await page.evaluate(async () => {
            const result = await window.axe.run('.task-page', {
              runOnly: {
                type: 'tag',
                values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'],
              },
            });
            return result.violations.map(({ id, nodes }) => ({
              id,
              nodes: nodes.map(({ target }) => target),
            }));
          });
          assert.deepEqual(violations, []);
        };

        await page.getByRole('button', { name: 'Show 318 G on the map' }).click();
        assert.deepEqual(await selected(), ['third-floor', 'space-168181']);
        await audit();
        assert.equal(
          await page.getByRole('link', { name: 'Book this space' }).getAttribute('href'),
          'https://cal.lib.virginia.edu/space/168181',
        );
        await page.getByLabel('Time (Eastern)').selectOption('14');
        await page.getByLabel('Group size').selectOption('10');
        await page.getByLabel('Equipment').selectOption('Display');
        await page.getByRole('button', { name: 'Find available rooms' }).click();
        assert.match(
          await page.locator('#booking-results').innerText(),
          /1 room.*Conference Room/s,
        );
        await page.getByRole('button', { name: 'Show 134 - Conference Room on the map' }).click();
        assert.deepEqual(await selected(), ['first-floor', 'space-169211']);
        await page.getByLabel('Equipment').selectOption('Whiteboard');
        await page.getByLabel('Time (Eastern)').selectOption('10');
        await page.getByRole('button', { name: 'Find available rooms' }).click();
        assert.match(await page.locator('#booking-results').innerText(), /No rooms match/);

        await tasks.getByRole('button', { name: 'Quiet study' }).click();
        await page.getByLabel('Amenity').selectOption('Daylight');
        await page.getByRole('button', { name: 'Find study spots' }).click();
        assert.doesNotMatch(
          await page.locator('#study-results').innerText(),
          /Reading room \(east\)/,
        );
        await page.getByLabel('Less busy areas only').uncheck();
        await page.getByRole('button', { name: 'Find study spots' }).click();
        await page.getByRole('button', { name: 'Show Reading room (east) on the map' }).click();
        assert.deepEqual(await selected(), ['third-floor', 'hotspot-201810']);
        assert.equal(await map.evaluate((el) => el.busyness.spaces[el.selected].level), 'busy');
        await audit();

        await tasks.getByRole('button', { name: 'Find a shelf' }).click();
        await page.getByRole('button', { name: 'Find shelf' }).click();
        assert.match(
          await page.locator('#shelf-results').innerText(),
          /Fourth Floor East Central North/i,
        );
        assert.deepEqual(await selected(), ['fourth-floor', 'stack-15814']);
        assert.equal(await map.evaluate((el) => el.query), '');
        await audit();
        await page.getByLabel('Call number', { exact: true }).fill('not a call number');
        await page.getByRole('button', { name: 'Find shelf' }).click();
        assert.match(await page.locator('#shelf-results').innerText(), /call number/i);
        assert.doesNotMatch(
          await page.locator('#shelf-results').innerText(),
          /Fourth Floor East Central North/i,
        );

        await tasks.getByRole('button', { name: 'Directions' }).click();
        await page.getByRole('button', { name: 'Show directions' }).click();
        assert.match(
          await page.locator('#directions-results').innerText(),
          /Floor 2.*service and information desk.*Change floors from Floor 2 to Floor 3.*Printers and copiers.*318 G/is,
        );
        assert.deepEqual(await selected(), ['third-floor', 'space-168181']);
        await page
          .locator('#directions-results')
          .getByRole('button', { name: 'Service and information desk' })
          .click();
        assert.deepEqual(await selected(), ['second-floor', 'hotspot-62917']);
        await audit();
        await page.locator('#directions-results').getByRole('button', { name: '318 G' }).click();
        assert.deepEqual(await selected(), ['third-floor', 'space-168181']);

        await tasks.getByRole('button', { name: 'Explore all floors' }).click();
        assert.deepEqual(await selected(), ['third-floor', 'space-168181']);
        assert.equal(await page.locator('uvalib-floorplan').count(), 1);
        assert.equal(
          await map.evaluate(
            (el) => !el.hideDirectory && !el.hideSearch && !el.busyness && !el.availability,
          ),
          true,
        );
        const directory = map.getByRole('button', { name: /^Spaces \(\d+\)$/ });
        await directory.click();
        assert.equal(await directory.getAttribute('aria-pressed'), 'true');
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        assert.deepEqual(errors, []);

        await audit();
      } finally {
        await page.close();
      }
    });
  }
});
