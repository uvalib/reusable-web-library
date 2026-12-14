import { readdirSync } from 'node:fs';
import { defineConfig } from 'vite';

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
  'uvalib-floorplan',
  // Its own import only (not in src/index.ts); its 3D stage is a lazy chunk (import()).
  'uvalib-slides',
];

/** Plain modules a page's own scripts import (no element): analytics.js, the track* helpers;
 * catalog.js, the catalog display helpers (issue #74). */
const modules = { analytics: 'src/analytics.ts', catalog: 'src/catalog.ts' };

/** The library floor plans synced from LibCal (floorplans/index.js, one directory per library
 * and one drawing per floor, floorplans/<library>/<floor>.js): data modules, each standalone, so
 * a page loads only the library and the floors it shows. */
const floorplans = Object.fromEntries(
  readdirSync(new URL('./src/floorplans', import.meta.url), { recursive: true })
    .map((f) => String(f).split('\\').join('/'))
    .filter((f) => f.endsWith('.ts'))
    .map((f) => [`floorplans/${f.slice(0, -3)}`, `src/floorplans/${f}`]),
);

// Library mode, ES output: one self-contained entry per component, with Lit and shared
// code split into hashed chunks. Nothing is external, so a page needs no import map.
export default defineConfig({
  // <uvalib-floorplan library="…"> imports the package's own floor plans from beside it on the
  // CDN (floorplans/<slug>.js); the npm build leaves this undefined (no computed import there).
  define: { __UVALIB_FLOORPLANS_BASE__: JSON.stringify('./floorplans/') },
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
        entryFileNames: '[name].js',
        chunkFileNames: 'chunks/[name]-[hash].js',
      },
    },
  },
});
