import { moduleGraph } from '../scripts/bundle-sizes.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const cdn = join(root, 'dist-cdn');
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

const manifest = () => JSON.parse(readFileSync(join(cdn, 'manifest.json'), 'utf8'));

test('manifest lists every element and style, and each file exists', () => {
  const m = manifest();
  assert.deepEqual(Object.keys(m.elements).sort(), [...TAGS].sort());
  assert.deepEqual(m.styles, [
    'tokens.css',
    'base.css',
    'pagefind.css',
    'edition.css',
    'edition-epub.css',
    'edition-print.css',
    'slides.css',
    'cms-decap.css',
  ]);
  for (const [tag, file] of Object.entries(m.elements)) {
    assert.equal(file, `${tag}.js`);
    assert.ok(existsSync(join(cdn, file)), `missing ${file}`);
  }
  for (const file of m.styles) assert.ok(existsSync(join(cdn, file)), `missing ${file}`);
});

const floorplanIndex = JSON.parse(
  readFileSync(new URL('../src/data/libmaps/index.json', import.meta.url), 'utf8'),
);

test('npm and CDN provide the optional free-window helper without a DOM', async () => {
  const npm = await import('@uvalib/web-components/time-slots.js');
  const built = await import('../dist-cdn/time-slots.js');
  const rows = [
    {
      id: '314',
      name: 'Room 314',
      windows: [
        { start: '2026-12-13T23:30-05:00', end: '2026-12-14T00:17-05:00' },
        { start: '2026-12-14T23:45-05:00', end: '2026-12-15T01:00-05:00' },
      ],
    },
  ];
  const items = npm.slotsFromFreeWindows('2026-12-14', 15, rows);
  assert.deepEqual(built.slotsFromFreeWindows('2026-12-14', 15, rows), items);
  assert.deepEqual(
    items[0].slots.filter((s) => s.status === 'free').map((s) => s.start),
    ['2026-12-14T00:00:00-05:00', '2026-12-14T23:45:00-05:00'],
  );
  assert.ok(!manifest().dependencies['uvalib-time-slots.js'].includes('time-slots.js'));
});

test('manifest lists the plain modules (analytics.js, catalog.js, loans.js, floorplans/*.js), each built with its helpers', () => {
  const m = manifest();
  assert.deepEqual(m.modules, [
    'analytics.js',
    'catalog.js',
    'loans.js',
    'time-slots.js',
    'floorplans/index.js',
    // Each library's directory, then its floors' drawings (issue #93), as the index lists them.
    ...floorplanIndex.libraries
      .flatMap((l) => [
        `floorplans/${l.slug}.js`,
        `floorplans/${l.slug}/directory.js`,
        ...l.floors.map((f) => `floorplans/${l.slug}/${f.id}.js`),
      ])
      .sort(),
  ]);
  for (const file of m.modules) assert.ok(existsSync(join(cdn, file)), `missing ${file}`);
  const text = readFileSync(join(cdn, 'analytics.js'), 'utf8');
  assert.match(text, /export\s*\{[^}]*createSearchTracker/);
  assert.match(text, /export\s*\{[^}]*trackSearch/);
  const catalog = readFileSync(join(cdn, 'catalog.js'), 'utf8');
  assert.match(catalog, /export\s*\{[^}]*uniqueAuthors/);
  assert.deepEqual(m.dependencies['catalog.js'], []);
  // loans.js (issue #113) stands alone too, and the element loads it rather than a copy.
  const loans = readFileSync(join(cdn, 'loans.js'), 'utf8');
  assert.match(loans, /export\s*\{[^}]*compareLoanStatus/);
  assert.doesNotMatch(loans, /\bimport\b/);
  assert.deepEqual(m.dependencies['loans.js'], []);
  assert.ok(m.dependencies['uvalib-loan-status.js'].includes('loans.js'));
  // Each library's modules stand alone (data only: no Lit, no other library, no shared chunk):
  // the all-in-one, its directory and each floor's drawing.
  for (const file of m.modules.filter((f) => f.startsWith('floorplans/'))) {
    assert.deepEqual(m.dependencies[file], [], file);
    assert.match(
      readFileSync(join(cdn, file), 'utf8'),
      /export\s*\{[^}]*\bdefault\b|export\s*\{[^}]*libraries/,
      file,
    );
  }
});

test('manifest version equals the package.json version', () => {
  assert.equal(manifest().version, pkg.version);
});

test('custom-elements.json is copied next to the entries', () => {
  assert.ok(existsSync(join(cdn, 'custom-elements.json')));
});

test('no entry or chunk has a bare lit import (lit is bundled)', () => {
  const files = [
    ...Object.values(manifest().elements),
    ...readdirSync(join(cdn, 'chunks'))
      .filter((f) => f.endsWith('.js'))
      .map((f) => `chunks/${f}`),
  ];
  for (const file of files) {
    const text = readFileSync(join(cdn, file), 'utf8');
    assert.ok(!/from\s*["']lit/.test(text), `${file} imports lit by bare specifier`);
  }
});

test('site-page entry statically imports the header define (not tree-shaken away)', () => {
  const text = readFileSync(join(cdn, 'site-page.js'), 'utf8');
  assert.ok(
    /import\s*["'][^"']*(chunks\/site-header-|\.\/site-header\.js)/.test(text) ||
      /from\s*["'][^"']*(chunks\/site-header-|\.\/site-header\.js)/.test(text),
    'site-page.js does not import the site-header module',
  );
});

test('site-header entry statically imports the site-main-nav define', () => {
  // The entry may reach it through its own chunk: follow static imports from the entry.
  const seen = moduleGraph('site-header.js', { staticOnly: true });
  assert.ok(
    [...seen].some((f) => /(^|\/)(chunks\/site-main-nav-[^/]+|site-main-nav)\.js$/.test(f)),
    `site-header.js does not import the site-main-nav module (reached ${[...seen].join(', ')})`,
  );
});

test('library-hours-setup entry statically imports the library-weekly-hours define', () => {
  const text = readFileSync(join(cdn, 'library-hours-setup.js'), 'utf8');
  assert.ok(
    /(import|from)\s*["'][^"']*(chunks\/library-weekly-hours-|\.\/library-weekly-hours\.js)/.test(
      text,
    ),
    'library-hours-setup.js does not import the library-weekly-hours module',
  );
});

test('./manifest.json is exported and exists', () => {
  assert.equal(pkg.exports['./manifest.json'], './dist-cdn/manifest.json');
  assert.ok(pkg.files.includes('dist-cdn'));
});

test('every agent skill file is copied into dist-cdn/skills', () => {
  const source = join(root, 'skills');
  const output = join(cdn, 'skills');
  const entries = readdirSync(source, { recursive: true }).sort();
  assert.deepEqual(readdirSync(output, { recursive: true }).sort(), entries);
  for (const entry of entries) {
    const file = join(source, entry);
    if (statSync(file).isFile()) {
      assert.deepEqual(readFileSync(join(output, entry)), readFileSync(file), entry);
    }
  }
});

// <uvalib-slides> and slides.css are their own import: not in the package index, not in
// base.css, not installed by <site-page> or <site-style>; its 3D stage (three.js) is a lazy
// chunk of uvalib-slides.js alone.
test('uvalib-slides is a separate import, and only its lazy chunk holds three.js', () => {
  const read = (f) => readFileSync(join(cdn, f), 'utf8');
  const core = moduleGraph('uvalib-slides.js', { staticOnly: true });
  const lazy = moduleGraph('uvalib-slides.js').filter((f) => !core.includes(f));
  assert.ok(
    lazy.some((f) => /^chunks\/stage-/.test(f)),
    `no lazy stage chunk: ${lazy.join()}`,
  );
  const isThree = (f) => /\bWebGLRenderer\b|three\.module/.test(read(f));
  for (const f of core) assert.ok(!isThree(f), `${f} (uvalib-slides.js' static part) has three.js`);
  // The element's own files: the entry, its lazy chunks, and any chunk with its code.
  const own = (f) =>
    f === 'uvalib-slides.js' ||
    lazy.includes(f) ||
    /uvalib-slides__|uvalib-slides-change/.test(read(f));
  for (const entry of Object.values(manifest().elements)) {
    if (entry === 'uvalib-slides.js') continue;
    for (const f of moduleGraph(entry)) {
      assert.ok(!own(f), `${entry} reaches ${f}, <uvalib-slides>' own code`);
      assert.ok(!isThree(f), `${entry} reaches ${f}, which holds three.js`);
    }
  }
  for (const file of ['base.css', 'tokens.css'])
    assert.ok(!read(file).includes('uvalib-slides'), `${file} has slides rules`);
  assert.ok(
    !readFileSync(join(root, 'src/index.ts'), 'utf8').includes('uvalib-slides'),
    'src/index.ts exports uvalib-slides',
  );
});

test('CDN maps trace the footer diagnostic to TypeScript and retain dependency notices', async () => {
  const { SourceMap } = await import('node:module');
  const js = readFileSync(join(cdn, 'site-page.js'), 'utf8');
  const marker = 'site-page: failed to load site-footer';
  const pos = js.indexOf(marker);
  assert.ok(pos > 0);
  const lines = js.slice(0, pos).split('\n');
  const map = JSON.parse(readFileSync(join(cdn, 'site-page.js.map'), 'utf8'));
  const entry = new SourceMap(map).findEntry(lines.length - 1, lines.at(-1).length);
  assert.match(entry.originalSource, /components\/site-page\/site-page\.ts$/);
  const source = readFileSync(join(root, 'src/components/site-page/site-page.ts'), 'utf8');
  assert.ok(source.split('\n')[entry.originalLine].includes(marker));
  for (const [entry, license] of [
    ['site-page.js', 'BSD-3-Clause'],
    ['uvalib-slides.js', 'MIT'],
  ]) {
    assert.ok(
      moduleGraph(entry).some((file) =>
        readFileSync(join(cdn, file), 'utf8').includes('SPDX-License-Identifier: ' + license),
      ),
      license,
    );
  }
});

test('npm consumers retain registration side effects and can shake unused classes', async () => {
  const { build } = await import('vite');
  const input = join(root, 'consumer.js');
  const [result] = await build({
    configFile: false,
    logLevel: 'error',
    plugins: [
      {
        name: 'test-consumer',
        resolveId(id) {
          if (id === input) return input;
        },
        load(id) {
          if (id === input)
            return "import '@uvalib/web-components/uvalib-copy.js'; export { UvalibCard } from '@uvalib/web-components';";
        },
      },
    ],
    build: { write: false, lib: { entry: input, formats: ['es'] } },
  });
  const ids = result.output.flatMap((chunk) => Object.keys(chunk.modules ?? {}));
  for (const file of ['UvalibCard.js', 'uvalib-copy.js', 'UvalibCopy.js'])
    assert.ok(
      ids.some((id) => id.endsWith('/' + file)),
      file,
    );
  assert.ok(!ids.some((id) => id.endsWith('/UvalibFloorplan.js')));
});
