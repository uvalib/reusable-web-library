// Compare production library output from the same sources, including maps and notices.
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { build } from 'vite';
import { moduleGraph } from './bundle-sizes.mjs';

const dir = mkdtempSync(join(tmpdir(), 'uvalib-cdn-'));
try {
  for (const codegen of [false, true]) {
    await build({
      logLevel: 'error',
      build: { outDir: dir, rollupOptions: { output: { minify: { codegen } } } },
    });
    const graph = (entry) => moduleGraph(entry + '.js', { staticOnly: true, dir });
    const page = graph('site-page');
    const cards = [...graph('uvalib-card'), ...graph('uvalib-copy')];
    const combo = [...page, ...cards];
    const defaults = [...page, ...graph('site-footer'), ...graph('site-alerts')];
    const rows = {
      page,
      combo,
      shared: [...new Set(combo)].filter((file) => combo.indexOf(file) !== combo.lastIndexOf(file)),
      defaults,
      defaultCombo: [...defaults, ...cards],
      slides: graph('uvalib-slides'),
    };
    console.log(codegen ? 'Compact' : 'Formatted');
    for (const [name, files] of Object.entries(rows)) {
      const unique = [...new Set(files)];
      const bytes = unique.reduce(
        (sum, file) => sum + gzipSync(readFileSync(join(dir, file)), { level: 9 }).length,
        0,
      );
      console.log(name, unique.length, bytes);
    }
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
