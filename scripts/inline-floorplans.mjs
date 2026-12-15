#!/usr/bin/env node
// After tsc (build:npm): puts each floor plan's data into its dist module (a library's
// all-in-one module only imports its directory and floors' modules, and is left as it is). tsc keeps
// `import data from '../data/libmaps/<slug>.json' with { type: 'json' }` (a floor's drawing:
// `'../../data/libmaps/<slug>/<floor>.json'`) and copies the JSON; this replaces the import with
// the data itself (`const data = {…}`) and removes the copies, so dist/floorplans/**/*.js are
// plain JavaScript modules: no import attributes, no JSON fetched, loadable by any bundler, by
// Node and by a browser through an import map.
//
// Beside each module it writes the same data as compact JSON (issue #96), for servers that are
// not JavaScript: floorplans/index.json (`{ libraries, unmatched }`, index.js's data),
// floorplans/<slug>/directory.json and floorplans/<slug>/<floor>.json (the modules' default
// exports). The same bytes as the module's `const data = …`, so the two never differ.
//
//   node scripts/inline-floorplans.mjs dist             inline, and write the JSON
//   node scripts/inline-floorplans.mjs --json dist dist-cdn
//                                                       copy dist's floorplans/**/*.json to dist-cdn
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const IMPORT =
  /^import (\w+) from '((?:\.\.\/)+data\/libmaps\/[\w-]+(?:\/[\w-]+)?\.json)' with \{ type: 'json' \};$/m;

/** The JSON files under `<dir>/floorplans`, as paths relative to it. */
const jsonFiles = (dir) =>
  readdirSync(join(dir, 'floorplans'), { recursive: true })
    .map(String)
    .filter((f) => f.endsWith('.json'));

if (process.argv[2] === '--json') {
  const [from, to] = process.argv.slice(3).map((d) => join(root, d));
  const files = jsonFiles(from);
  if (!files.length) throw new Error(`inline-floorplans: no floorplans/**/*.json in ${from}`);
  for (const f of files) cpSync(join(from, 'floorplans', f), join(to, 'floorplans', f));
} else {
  const dist = join(root, process.argv[2] ?? 'dist');
  const dir = join(dist, 'floorplans');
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
      writeFileSync(
        file,
        text.replace(IMPORT, () => `const ${m[1]} = ${data};`),
      );
      writeFileSync(file.replace(/\.js$/, '.json'), data);
    }
    rmSync(join(dist, 'data/libmaps'), { recursive: true, force: true });
  }
}
