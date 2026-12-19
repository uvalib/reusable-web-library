import assert from 'node:assert/strict';
import { test } from 'node:test';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { clemonsLink, entranceLink, roomLink } from '../examples/floorplan-links/landmarks.js';
import { linkUrl, mountNavigation } from '../examples/floorplan-links/navigation.js';

const origin = 'https://maps.example.test';
const privateQuery = '?q=patron+search&booking=123&email=person%40example.test#private-note';

test('the share URL includes only scoped public IDs', () => {
  const source = origin + '/floorplans/' + privateQuery;
  assert.equal(
    linkUrl(source, { ...entranceLink, q: 'patron search', booking: 123 }).href,
    origin +
      '/floorplans/?building=shannon&floor=second-floor&location=classroom-223&origin=connector-entrance',
  );
  assert.equal(
    linkUrl(source, { ...roomLink, location: 'east-center-stacks', origin: 'bad-origin' }).search,
    '?building=shannon&floor=second-floor',
  );
  assert.equal(linkUrl(source, { ...roomLink, building: '__proto__' }).search, '');
});

test('the latest navigation wins even when an older load finishes last', async () => {
  const pending = new Map();
  const renders = [];
  const host = { location: { href: origin + '/' } };
  const navigation = mountNavigation({
    host,
    manageHistory: false,
    load: (building) => new Promise((resolve) => pending.set(building, resolve)),
    onLoading() {},
    onError() {
      assert.fail('a valid load failed');
    },
    render: (state) => renders.push(state),
  });

  const first = navigation.navigate(roomLink);
  const second = navigation.navigate(clemonsLink);
  pending.get('clemons')({
    floors: [{ id: 'fourth-floor-main-level', locations: [{ id: 'hotspot-58513' }] }],
  });
  await second;
  pending.get('shannon')({
    floors: [{ id: 'second-floor', locations: [{ id: 'hotspot-62915' }] }],
  });
  await first;
  assert.deepEqual(
    renders.map((state) => state.destination.id),
    ['hotspot-58513'],
  );
  assert.equal(host.location.href, origin + '/');
});

test('floorplan example restores shared links, history, and embedded navigation', async (t) => {
  const { chromium } = await import('playwright');
  let browser;
  try {
    browser = await chromium.launch();
  } catch {
    try {
      browser = await chromium.launch({ channel: 'chrome' });
    } catch (error) {
      return t.skip(`Chromium is unavailable: ${error.message.split('\n')[0]}`);
    }
  }
  t.after(() => browser.close());

  const { build } = await import('vite');
  const result = await build({
    configFile: fileURLToPath(
      new URL('../examples/floorplan-links/vite.config.mjs', import.meta.url),
    ),
    logLevel: 'error',
    build: { write: false },
  });
  const files = new Map(
    result.output.map((file) => [
      '/' + file.fileName,
      file.type === 'asset' ? file.source : file.code,
    ]),
  );
  const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' };
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === '/embed') {
      return route.fulfill({
        contentType: 'text/html',
        body: `<!doctype html><html lang="en"><title>Embedded map</title><iframe title="Map" src="${linkUrl(origin + '/', entranceLink)}"></iframe></html>`,
      });
    }
    const path = url.pathname === '/' ? '/index.html' : url.pathname;
    if (!files.has(path)) return route.fulfill({ status: 404 });
    return route.fulfill({ body: files.get(path), contentType: types[extname(path)] });
  });

  const selected = (frame, id, floor) =>
    frame.waitForFunction(
      ([id, floor]) => {
        const plan = document.querySelector('uvalib-floorplan');
        return plan && !plan.hidden && plan.selected === id && plan.floor === floor;
      },
      [id, floor],
    );

  const roomUrl = linkUrl(origin + '/', roomLink);
  await page.goto(roomUrl.href + '&q=patron-search&booking=123#private');
  await selected(page, 'hotspot-62915', 'second-floor');
  assert.equal(await page.locator('#share-url').getAttribute('href'), roomUrl.href);
  await page.reload();
  await selected(page, 'hotspot-62915', 'second-floor');

  await page.locator('#shelf').click();
  await selected(page, 'stack-15816', 'fourth-floor');
  await page.locator('#clemons').click();
  await selected(page, 'hotspot-58513', 'fourth-floor-main-level');
  await page.goBack();
  await selected(page, 'stack-15816', 'fourth-floor');
  await page.goBack();
  await selected(page, 'hotspot-62915', 'second-floor');
  await page.goForward();
  await selected(page, 'stack-15816', 'fourth-floor');

  await page.locator('#unmapped').click();
  await selected(page, '', 'fifth-floor');
  assert.match(await page.locator('#map-status').textContent(), /does not mark this shelf range/);
  await page.goto(origin + '/?building=shannon&floor=closed-floor&location=old-room');
  await selected(page, '', 'fourth-floor');
  assert.match(await page.locator('#map-status').textContent(), /floor we could not find/);
  await page.goto(origin + '/?building=shannon&floor=second-floor&location=old-room');
  await selected(page, '', 'second-floor');
  assert.match(await page.locator('#map-status').textContent(), /destination is no longer marked/);

  const qr = linkUrl(origin + '/', entranceLink).href;
  assert.equal(await page.locator('#entrance').evaluate((element) => element.value), qr);
  await page.goto(qr);
  await selected(page, 'hotspot-62915', 'second-floor');
  assert.equal(await page.locator('#origin').inputValue(), 'connector-entrance');
  assert.doesNotMatch(await page.locator('#map-status').innerText(), /Start at/);
  await page.locator('#origin').selectOption('service-desk');
  await page.getByRole('button', { name: 'Show directions from here' }).click();
  const confirmation = await page.locator('#map-status').innerText();
  assert.match(confirmation, /Start at .*Fourth floor.*Classroom 223.*Second floor/i);
  assert.match(confirmation, /posted signs/);
  assert.match(await page.locator('#share-url').getAttribute('href'), /origin=service-desk$/);
  assert.equal(page.url(), qr);

  await page.goto(origin + '/embed');
  const frame = page.frames()[1];
  await selected(frame, 'hotspot-62915', 'second-floor');
  assert.ok(await frame.locator('uvalib-floorplan').evaluate((plan) => !plan.shadowRoot));
  await frame.locator('#shelf').click();
  await selected(frame, 'stack-15816', 'fourth-floor');
  assert.equal(frame.url(), qr);
  assert.equal(page.url(), origin + '/embed');
  assert.deepEqual(errors, []);
});
