import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

const tags = [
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
  // Its own import only (not in src/index.ts); its 3D stage is a lazy chunk (import()).
  'uvalib-slides',
];

/** Plain modules a page's own scripts import (no element): analytics.js, the track* helpers;
 * catalog.js, the catalog display helpers (issue #74); loans.js, the loan and hold status
 * helpers (issue #113). */
const modules = {
  analytics: 'src/analytics.ts',
  catalog: 'src/catalog.ts',
  loans: 'src/loans.ts',
  'time-slots': 'src/time-slots.ts',
};

/** The library floor plans synced from LibCal (floorplans/index.js, one directory per library
 * and one drawing per floor, floorplans/<library>/<floor>.js): data modules, each standalone, so
 * a page loads only the library and the floors it shows. */
const floorplans = Object.fromEntries(
  readdirSync(new URL('./src/floorplans', import.meta.url), { recursive: true })
    .map((f) => String(f).split('\\').join('/'))
    .filter((f) => f.endsWith('.ts'))
    .map((f) => [`floorplans/${f.slice(0, -3)}`, `src/floorplans/${f}`]),
);

/**
 * A library's all-in-one module (src/floorplans/<slug>.ts imports its directory and floors) built
 * from the data itself: with the directory and floor entries sharing nothing with it, each of
 * them stays one standalone file on the CDN (no shared chunk, no facade).
 */
const allInOneFloorplans: Plugin = {
  name: 'uvalib-floorplans-all-in-one',
  enforce: 'pre',
  load(id) {
    const m = /\/src\/floorplans\/([a-z0-9-]+)\.ts$/.exec(id.split('?')[0]!.replace(/\\/g, '/'));
    if (!m || m[1] === 'index') return null;
    const data = new URL(`./src/data/libmaps/`, import.meta.url);
    const read = (f: string) => JSON.parse(readFileSync(new URL(f, data), 'utf8'));
    const directory = read(`${m[1]}.json`);
    const library = {
      ...directory,
      floors: directory.floors.map((f: { id: string }) => ({
        ...f,
        svg: read(`${m[1]}/${f.id}.json`).svg,
      })),
    };
    return `export default ${JSON.stringify(library)};`;
  },
};

// Library mode, ES output: one self-contained entry per component, with Lit and shared
// code split into hashed chunks. Nothing is external, so a page needs no import map.
export default defineConfig({
  plugins: [allInOneFloorplans],
  // <uvalib-floorplan library="…"> imports the package's own floor plans from beside it on the
  // CDN (floorplans/<slug>.js); the npm build leaves this undefined (no computed import there).
  // <site-page favicon> links the Library favicon beside it on the CDN (icons/favicon.ico, copied
  // by scripts/copy-icons.mjs); the npm build leaves this undefined and links the CDN's v1 copy.
  define: {
    __UVALIB_FLOORPLANS_BASE__: JSON.stringify('./floorplans/'),
    __UVALIB_ICONS_BASE__: JSON.stringify('./icons/'),
  },
  build: {
    outDir: 'dist-cdn',
    emptyOutDir: true,
    minify: true,
    sourcemap: true,
    lib: {
      entry: {
        ...Object.fromEntries(tags.map((t) => [t, `src/components/${t}/${t}.ts`])),
        ...modules,
        ...floorplans,
      },
      formats: ['es'],
    },
    rollupOptions: {
      external: [],
      output: {
        // All three runtime loaders already import the analytics helpers.
        // Keep the small URL check in that chunk to avoid another page request.
        codeSplitting: {
          groups: [
            { name: 'analytics', test: /[\\/]src[\\/]base[\\/](analytics|runtime-url)\.ts$/ },
          ],
        },
        // Compact CDN whitespace too. The npm modules are emitted separately by tsc.
        minify: { codegen: true },
        comments: { legal: true },
        entryFileNames: '[name].js',
        chunkFileNames: 'chunks/[name]-[hash].js',
      },
    },
  },
});
