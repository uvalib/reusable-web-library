#!/usr/bin/env node
// After tsc (build:npm): puts each floor plan's data into its dist module (a library's
// all-in-one module only imports its directory and floors' modules, and is left as it is). tsc keeps
// `import data from '../data/libmaps/<slug>.json' with { type: 'json' }` (a floor's drawing:
// `'../../data/libmaps/<slug>/<floor>.json'`) and copies the JSON; this replaces the import with
// the data itself (`const data = {…}`) and removes the copies, so dist/floorplans/**/*.js are
// plain JavaScript modules: no import attributes, no JSON fetched, loadable by any bundler, by
// Node and by a browser through an import map.
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, process.argv[2] ?? 'dist');
const dir = join(dist, 'floorplans');
const IMPORT =
  /^import (\w+) from '((?:\.\.\/)+data\/libmaps\/[\w-]+(?:\/[\w-]+)?\.json)' with \{ type: 'json' \};$/m;

if (existsSync(dir)) {
  const files = readdirSync(dir, { recursive: true })
    .map(String)
    .filter((f) => f.endsWith('.js'));
  for (const name of files) {
    const file = join(dir, name);
    const text = readFileSync(file, 'utf8');
    const m = IMPORT.exec(text);
    // A library's all-in-one module imports its directory and floors (modules, not JSON).
    if (!m) {
      if (/from '\.\/[\w-]+\/directory\.js'/.test(text)) continue;
      throw new Error(`inline-floorplans: ${name} has no JSON data import`);
    }
    const data = JSON.stringify(JSON.parse(readFileSync(join(dirname(file), m[2]), 'utf8')));
    writeFileSync(file, text.replace(IMPORT, `const ${m[1]} = ${data};`));
  }
  rmSync(join(dist, 'data/libmaps'), { recursive: true, force: true });
}
