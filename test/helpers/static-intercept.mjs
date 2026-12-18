// Keeps browser tests off static.lib.virginia.edu, where dark mode's reversed logo lives, off
// the Adobe Fonts stylesheet (TYPEKIT_CSS, below), off iiif.lib.virginia.edu, which the image examples link to, and off the map's hosts:
// OpenStreetMap's tiles (a plain stand-in tile) and the Leaflet copy on unpkg that the map
// example loads (answered from node_modules/leaflet, the same files).
// Every browser context the test runner opens answers that host with a white stand-in PNG
// of the real logo's size (300x68), with CORS like the real host.
import { readFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';

export const STATIC_HOST = 'static.lib.virginia.edu';
/** The Library's IIIF image server, used by the image examples: answered with a grey stand-in. */
export const IIIF_HOST = 'iiif.lib.virginia.edu';

/** OpenStreetMap's tile server, the map's default tiles: answered with a plain 256px tile. */
export const OSM_TILE_HOST = 'tile.openstreetmap.org';
/** Where the map example loads Leaflet from: answered from node_modules/leaflet/dist. */
export const LEAFLET_CDN = 'https://unpkg.com/leaflet@1.9.4/dist/';
const LEAFLET_DIST = join(
  dirname(fileURLToPath(import.meta.url)),
  '../../node_modules/leaflet/dist',
);
const LEAFLET_TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };

/**
 * The Adobe Fonts (Typekit) stylesheet <site-page> adds to the document's <head>: answered with
 * an empty stylesheet, so pages draw with the fallback faces in every run. From the network
 * it could stay loading for seconds, and while a <head> stylesheet is loading, WebKit
 * doesn't apply <style> elements added to a document that had no active stylesheets yet (the
 * test page): `document.styleSheets` stayed empty, and a host <style> appended before the
 * fixture had no effect (site-page layering and ::part tests, failing in some WebKit runs).
 * Other paths on the host (the probe's deliberately missing sheet) still go to the network.
 */
export const TYPEKIT_CSS = 'https://use.typekit.net/oym8nvz.css';

/**
 * The Library favicon on the CDN's v1 alias, which <site-page favicon> links when run from source
 * (the npm build): answered with the repo's own copy, src/icons/favicon.ico.
 */
export const FAVICON_CDN_URL =
  'https://unpkg.internal.lib.virginia.edu/web-components/v1/icons/favicon.ico';
const FAVICON_FILE = join(dirname(fileURLToPath(import.meta.url)), '../../src/icons/favicon.ico');

let tilePng;
/** A 256px tile in a pale map colour. */
export function tile() {
  if (!tilePng) {
    const img = new PNG({ width: 256, height: 256 });
    for (let i = 0; i < img.data.length; i += 4) img.data.set([0xf2, 0xef, 0xe9, 0xff], i);
    tilePng = PNG.sync.write(img);
  }
  return tilePng;
}

let grey;
function photo() {
  if (!grey) {
    const img = new PNG({ width: 40, height: 30 });
    for (let i = 0; i < img.data.length; i += 4) img.data.set([0x9e, 0x9e, 0x9e, 0xff], i);
    grey = PNG.sync.write(img);
  }
  return grey;
}

let png;
function logo() {
  if (!png) {
    const img = new PNG({ width: 300, height: 68 });
    img.data.fill(0xff);
    png = PNG.sync.write(img);
  }
  return png;
}

/** Route the static host in `context` (a Playwright BrowserContext, or a promise of one). */
export async function interceptStatic(contextOrPromise) {
  const context = await contextOrPromise;
  await context.route(
    (url) => url.host === STATIC_HOST,
    (route) =>
      route.fulfill({
        status: 200,
        contentType: 'image/png',
        headers: { 'access-control-allow-origin': '*' },
        body: logo(),
      }),
  );
  // Missing outside resources a test asks for on purpose (the skill snippets' error probe): a
  // local 404, so the test never waits on Adobe Fonts or library.virginia.edu answering.
  await context.route(
    (url) => url.pathname.includes('uvalib-probe-missing'),
    (route) => route.fulfill({ status: 404, contentType: 'text/plain', body: 'not found' }),
  );
  await context.route(
    (url) => url.href === FAVICON_CDN_URL,
    (route) =>
      route.fulfill({
        status: 200,
        contentType: 'image/vnd.microsoft.icon',
        body: readFileSync(FAVICON_FILE),
      }),
  );
  await context.route(
    (url) => url.href === TYPEKIT_CSS,
    (route) =>
      route.fulfill({
        status: 200,
        contentType: 'text/css',
        headers: { 'access-control-allow-origin': '*' },
        body: '/* stand-in for the Adobe Fonts stylesheet */\n',
      }),
  );
  await context.route(
    (url) => url.host === IIIF_HOST,
    (route) =>
      route.fulfill({
        status: 200,
        contentType: 'image/png',
        headers: { 'access-control-allow-origin': '*' },
        body: photo(),
      }),
  );
  await context.route(
    (url) => url.host === OSM_TILE_HOST,
    (route) =>
      route.fulfill({
        status: 200,
        contentType: 'image/png',
        headers: { 'access-control-allow-origin': '*' },
        body: tile(),
      }),
  );
  await context.route(
    (url) => url.href.startsWith(LEAFLET_CDN),
    (route) => {
      const rest = normalize(
        new URL(route.request().url()).pathname.slice('/leaflet@1.9.4/dist/'.length),
      );
      const file = join(LEAFLET_DIST, rest);
      if (!file.startsWith(LEAFLET_DIST)) return route.fulfill({ status: 404 });
      const ext = rest.slice(rest.lastIndexOf('.'));
      try {
        return route.fulfill({
          status: 200,
          contentType: LEAFLET_TYPES[ext] ?? 'application/octet-stream',
          headers: { 'access-control-allow-origin': '*' },
          body: readFileSync(file),
        });
      } catch {
        return route.fulfill({ status: 404 });
      }
    },
  );
  return context;
}
