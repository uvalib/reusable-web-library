#!/usr/bin/env node
// Writes dist-cdn/manifest.json, which CDN loaders read to find each element's module, with
// each JS entry's module graph (`dependencies`) and a Subresource Integrity hash (`integrity`,
// sha384) of every other file in dist-cdn (issue #51). It must run last in `build:cdn`: every
// file it hashes has to be final, and nothing may change dist-cdn after it.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, posix, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const TAGS = [
  'site-page',
  'site-header',
  'site-main-nav',
  'site-footer',
  'site-analytics',
  'uvalib-analytics',
  'site-style',
  'uvalib-filter',
  'uvalib-date-range',
  'uvalib-date-histogram',
  'uvalib-breadcrumbs',
  'uvalib-card',
  'uvalib-card-grid',
  'uvalib-pager',
  'uvalib-contents',
  'uvalib-metadata',
  'uvalib-pagefind-search',
  'uvalib-lightbox',
  'uvalib-photo-grid',
  'uvalib-chip-group',
  'uvalib-tag-list',
  'uvalib-results-count',
  'site-alerts',
  'site-hours-section',
  'library-weekly-hours',
  'library-hours-setup',
  'events-section',
  'bento-box',
  'uvalib-tabs',
  'uvalib-combobox',
  'uvalib-image-regions',
  'uvalib-map',
  'uvalib-filter-drawer',
  'uvalib-back-to-top',
  'uvalib-dialog',
  'uvalib-citation',
  'uvalib-list-filter',
  'uvalib-audio',
  'uvalib-qr',
  'uvalib-tree',
  'uvalib-confirm',
  'uvalib-time-slots',
  'uvalib-copy',
  'uvalib-show-more',
  'uvalib-popular-times',
  'uvalib-loan-status',
  'uvalib-floorplan',
  'uvalib-slides',
];

const manifest = {
  version: pkg.version,
  elements: Object.fromEntries(TAGS.map((t) => [t, `${t}.js`])),
  styles: [
    'tokens.css',
    'base.css',
    'pagefind.css',
    'edition.css',
    'edition-epub.css',
    'edition-print.css',
    'slides.css',
    'cms-decap.css',
  ],
  // Plain modules for a page's own scripts (no element): the analytics, catalog and loan-status helpers, and
  // the library floor plans synced from LibCal (floorplans/index.js, then each library's
  // directory and its floors' drawings).
  modules: [
    'analytics.js',
    'catalog.js',
    'loans.js',
    'floorplans/index.js',
    // Each library's directory, then its floors' drawings (floorplans/<library>/<floor>.js).
    ...readdirSync(join(root, 'src/floorplans'), { recursive: true })
      .map((f) => String(f).split(sep).join('/'))
      .filter((f) => f.endsWith('.ts') && f !== 'index.ts')
      .map((f) => `floorplans/${f.slice(0, -3)}.js`)
      .sort(),
  ],
  // Static files a page links to itself: the Library favicon (issue #110), unaltered.
  icons: ['icons/favicon.ico'],
};

const cdn = join(root, 'dist-cdn');
/** Every file in dist-cdn except the manifest itself, as sorted '/'-separated paths. */
const files = readdirSync(cdn, { recursive: true, withFileTypes: true })
  .filter((d) => d.isFile())
  .map((d) => relative(cdn, join(d.parentPath, d.name)).split(sep).join('/'))
  .filter((f) => f !== 'manifest.json')
  .sort();

/**
 * The files a module imports, statically or with import(), as dist-cdn paths. Rollup writes
 * every import of another dist-cdn file as a relative string literal after `from`, `import`
 * or `import(`; test/sri.test.mjs checks that no relative .js string is missed.
 */
const IMPORT = /(?:\bfrom|\bimport)\s*\(?\s*["'](\.{1,2}\/[^"'\s]+\.js)["']/g;
const importsOf = (file) =>
  [...readFileSync(join(cdn, file), 'utf8').matchAll(IMPORT)].map((m) =>
    posix.normalize(posix.join(posix.dirname(file), m[1])),
  );
/** A JS entry's whole graph (static and dynamic imports, transitively), sorted. */
function dependencies(entry) {
  const seen = new Set();
  const visit = (file) => {
    for (const dep of importsOf(file)) {
      if (dep === entry || seen.has(dep)) continue;
      if (!files.includes(dep))
        throw new Error(`build-manifest: ${file} imports ${dep}, which is missing`);
      seen.add(dep);
      visit(dep);
    }
  };
  visit(entry);
  return [...seen].sort();
}
const entries = [...Object.values(manifest.elements), ...manifest.modules];
manifest.dependencies = Object.fromEntries(entries.map((e) => [e, dependencies(e)]));

// Subresource Integrity: sha384 of each file's bytes, as browsers check them.
manifest.integrity = Object.fromEntries(
  files.map((f) => [
    f,
    `sha384-${createHash('sha384')
      .update(readFileSync(join(cdn, f)))
      .digest('base64')}`,
  ]),
);
writeFileSync(join(cdn, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
