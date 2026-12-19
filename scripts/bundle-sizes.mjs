// Gzipped size of every entry in dist-cdn/manifest.json together with every chunk it
// imports, statically or dynamically (site-page loads site-footer with import()), each
// file counted once; an entry in SPLIT counts its lazy chunks apart. This also measures
// combinations of CDN files a page loads. Run `node scripts/bundle-sizes.mjs` to print sizes.
import { readFileSync } from 'node:fs';
import { dirname, join, posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

export const CDN = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'dist-cdn');

// Vite can print import() with a backtick literal in compact output. Computed
// paths (e.g. a library chosen at runtime) have no single static dependency.
const IMPORT = /(?:\bfrom|\bimport)\s*(\()?\s*["'`](\.{1,2}\/[^"'`\s]+\.js)["'`]/g;

export function importsOf(file, { staticOnly = false, dir = CDN } = {}) {
  const src = readFileSync(join(dir, file), 'utf8');
  return [...src.matchAll(IMPORT)]
    .filter(([, dynamic, spec]) => !(staticOnly && dynamic) && !spec.includes('${'))
    .map(([, , spec]) => posix.join(posix.dirname(file), spec));
}

/**
 * The entry and every relative module it imports, transitively, as dist-cdn paths. With
 * `staticOnly`, `import()` is not followed (the entry without its lazy chunks).
 */
export function moduleGraph(entry, { staticOnly = false, dir = CDN } = {}) {
  const seen = new Set();
  const visit = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    if (!file.endsWith('.js')) return;
    for (const dep of importsOf(file, { staticOnly, dir })) visit(dep);
  };
  visit(entry);
  return [...seen];
}

/**
 * Entries measured in two parts: the entry with its static imports, and what only `import()`
 * reaches, as `<entry> lazy`. <uvalib-slides>' lazy part is its opt-in 3D stage (three.js),
 * loaded only with effects="stage"; <uvalib-floorplan>'s is its routing (Directions and tours),
 * loaded on first use (src/components/uvalib-floorplan/lazy.ts).
 */
export const SPLIT = ['uvalib-slides.js', 'uvalib-floorplan.js'];

const gz = (file) => gzipSync(readFileSync(join(CDN, file)), { level: 9 }).length;

const size = (files) => ({ bytes: files.reduce((n, f) => n + gz(f), 0), files });

/** { file: { bytes, files } } for every element, style and module in the manifest. */
export function bundleSizes() {
  const m = JSON.parse(readFileSync(join(CDN, 'manifest.json'), 'utf8'));
  const entries = [...Object.values(m.elements), ...m.styles, ...(m.modules ?? [])];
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

/** Static imports of each root, counting a shared URL once per page. */
function pageGraph(entries) {
  return [...new Set(entries.flatMap((entry) => moduleGraph(entry, { staticOnly: true })))];
}

/**
 * { scenario: { bytes, files } } for cumulative page loads and the incremental slides stage.
 * The footer starts loading on entry, alerts load by default, and analytics loads with
 * matomo-id. Counts cover files in dist-cdn, excluding runtime data, fonts and services.
 */
export function scenarioSizes() {
  const shell = ['site-page.js'];
  const footer = [...shell, 'site-footer.js'];
  const defaultPage = [...footer, 'site-alerts.js'];
  const analyticsPage = [...defaultPage, 'site-analytics.js'];
  const cards = ['uvalib-card.js', 'uvalib-copy.js'];
  const slides = pageGraph(['uvalib-slides.js']);
  const stage = moduleGraph('uvalib-slides.js').filter((file) => !slides.includes(file));

  return Object.fromEntries(
    Object.entries({
      'site-page static': pageGraph(shell),
      'site-page deferred without footer': pageGraph([...shell, 'site-alerts.js']),
      'site-page with footer': pageGraph(footer),
      'site-page default': pageGraph(defaultPage),
      'site-page with analytics': pageGraph(analyticsPage),
      'site-page with analytics and base.css': pageGraph([...analyticsPage, 'base.css']),
      'site-page static with card and copy': pageGraph([...shell, ...cards]),
      'site-page default with card and copy': pageGraph([...defaultPage, ...cards]),
      'floorplan initial': pageGraph(['uvalib-floorplan.js']),
      'slides initial': slides,
      'slides stage incremental': stage,
    }).map(([name, files]) => [name, size(files)]),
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

  const { budgets: scenarios } = JSON.parse(
    readFileSync(join(CDN, '..', 'test', 'scenario-budgets.json'), 'utf8'),
  );
  console.log('\nCDN load scenarios');
  for (const [name, { bytes, files }] of Object.entries(scenarioSizes())) {
    const budget = scenarios[name];
    console.log(
      `${name.padEnd(42)} ${String(bytes).padStart(7)} B gzip` +
        (budget ? ` / ${budget.bytes} B` : '') +
        `  ${files.length}` +
        (budget ? ` / ${budget.requests}` : '') +
        ' request(s)',
    );
  }
}
