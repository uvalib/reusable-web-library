// Gzipped size of every entry in dist-cdn/manifest.json together with every chunk it
// imports, statically or dynamically (site-page loads site-footer with import()), each
// file counted once; an entry in SPLIT counts its lazy chunks apart. Run `node scripts/bundle-sizes.mjs` to print today's sizes; the
// budgets in test/size-budgets.json are checked by test/size-budget.test.mjs.
import { readFileSync } from 'node:fs';
import { dirname, join, posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

export const CDN = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'dist-cdn');

const IMPORT = /(?:\bfrom\s*|\bimport\s*\(?\s*)["'](\.{1,2}\/[^"']+)["']/g;

const STATIC_IMPORT = /(?:\bfrom\s*|\bimport\s*)["'](\.{1,2}\/[^"']+)["']/g;

/**
 * The entry and every relative module it imports, transitively, as dist-cdn paths. With
 * `staticOnly`, `import()` is not followed (the entry without its lazy chunks).
 */
export function moduleGraph(entry, { staticOnly = false } = {}) {
  const seen = new Set();
  const visit = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    if (!file.endsWith('.js')) return;
    const src = readFileSync(join(CDN, file), 'utf8');
    for (const [, spec] of src.matchAll(staticOnly ? STATIC_IMPORT : IMPORT))
      visit(posix.join(posix.dirname(file), spec));
  };
  visit(entry);
  return [...seen];
}

/**
 * Entries measured in two parts: the entry with its static imports, and what only `import()`
 * reaches, as `<entry> lazy`. <uvalib-slides>' lazy part is its opt-in 3D stage (three.js),
 * loaded only with effects="stage"; <uvalib-floorplan>'s is its routing, call-number lookups and
 * answer sentences (catalog.js), loaded on first use (src/components/uvalib-floorplan/lazy.ts).
 */
export const SPLIT = ['uvalib-slides.js', 'uvalib-floorplan.js'];

const gz = (file) => gzipSync(readFileSync(join(CDN, file)), { level: 9 }).length;

/** { file: { bytes, files } } for every element, style and module in the manifest. */
export function bundleSizes() {
  const m = JSON.parse(readFileSync(join(CDN, 'manifest.json'), 'utf8'));
  const entries = [...Object.values(m.elements), ...m.styles, ...(m.modules ?? [])];
  const size = (files) => ({ bytes: files.reduce((n, f) => n + gz(f), 0), files });
  return Object.fromEntries(
    entries.flatMap((e) => {
      if (!SPLIT.includes(e)) return [[e, size(moduleGraph(e))]];
      const core = moduleGraph(e, { staticOnly: true });
      const lazy = moduleGraph(e).filter((f) => !core.includes(f));
      return [
        [e, size(core)],
        [`${e} lazy`, size(lazy)],
      ];
    }),
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const budgets = JSON.parse(
    readFileSync(join(CDN, '..', 'test', 'size-budgets.json'), 'utf8'),
  ).budgets;
  for (const [e, { bytes, files }] of Object.entries(bundleSizes())) {
    const b = budgets?.[e];
    console.log(
      `${e.padEnd(24)} ${String(bytes).padStart(7)} B gzip` +
        (b ? `  budget ${b} (${Math.round((bytes / b) * 100)}%)` : '') +
        `  ${files.length} file(s)`,
    );
  }
}
