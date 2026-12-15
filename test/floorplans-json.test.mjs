// The floor plans as JSON (issue #96), for servers that are not JavaScript: built beside the
// modules from the same data (never by hand), the same content as each module's default export,
// exported by the package, packed, and on the CDN. Run after `pnpm build`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const index = JSON.parse(readFileSync(join(root, 'src/data/libmaps/index.json'), 'utf8'));
const PKG = '@uvalib/web-components';
const read = (path) => JSON.parse(readFileSync(path, 'utf8'));

/** Every JSON file and its module, as package subpaths (`floorplans/shannon/directory`). */
const names = [
  'floorplans/index',
  ...index.libraries.flatMap((l) => [
    `floorplans/${l.slug}/directory`,
    ...l.floors.map((f) => `floorplans/${l.slug}/${f.id}`),
  ]),
];

test('every directory, floor and the index has a JSON file equal to its module (npm and CDN)', async () => {
  // The index, six directories and their 20 floors (1.21.3).
  assert.ok(names.length >= 27, names.join());
  for (const name of names) {
    for (const dir of ['dist', 'dist-cdn']) {
      const mod = await import(pathToFileURL(join(root, dir, `${name}.js`)).href);
      // index.js has no default export: its data is `{ libraries, unmatched }`.
      const expected =
        name === 'floorplans/index'
          ? { libraries: mod.libraries, unmatched: mod.unmatched }
          : mod.default;
      assert.deepEqual(read(join(root, dir, `${name}.json`)), expected, `${dir}/${name}.json`);
    }
    // Compact (as counted in docs/floorplans-data.md) and identical on npm and the CDN.
    const npm = readFileSync(join(root, 'dist', `${name}.json`), 'utf8');
    assert.equal(npm, JSON.stringify(JSON.parse(npm)), name);
    assert.equal(readFileSync(join(root, 'dist-cdn', `${name}.json`), 'utf8'), npm, name);
  }
  // A library's directory is its all-in-one module without the drawings.
  for (const l of index.libraries) {
    const all = (await import(pathToFileURL(join(root, 'dist/floorplans', `${l.slug}.js`)).href))
      .default;
    const dir = read(join(root, 'dist/floorplans', l.slug, 'directory.json'));
    assert.deepEqual(
      { ...all, floors: all.floors.map(({ svg, ...f }) => (assert.ok(svg), f)) },
      dir,
      l.slug,
    );
  }
});

test('the package exports the JSON: require.resolve, import with type json, plain reads', async () => {
  const pkg = read(join(root, 'package.json'));
  assert.equal(pkg.exports['./floorplans/*.json'], './dist/floorplans/*.json');
  const dirPath = require.resolve(`${PKG}/floorplans/shannon/directory.json`);
  assert.equal(dirPath, join(root, 'dist/floorplans/shannon/directory.json'));
  assert.equal(
    require.resolve(`${PKG}/floorplans/index.json`),
    join(root, 'dist/floorplans/index.json'),
  );
  // The .js pattern stays the module; the .json pattern, the data.
  assert.equal(
    require.resolve(`${PKG}/floorplans/shannon/third-floor.js`),
    join(root, 'dist/floorplans/shannon/third-floor.js'),
  );
  const third = (
    await import(`${PKG}/floorplans/shannon/third-floor.json`, { with: { type: 'json' } })
  ).default;
  assert.equal(third.slug, 'shannon');
  assert.equal(third.floor, 'third-floor');
  assert.match(third.svg, /^<svg /);
  // A CommonJS require reads it too, and a plain file read (what a Python server does).
  assert.deepEqual(require(`${PKG}/floorplans/index.json`).libraries, index.libraries);
  assert.equal(read(dirPath).slug, 'shannon');
  assert.throws(() => require.resolve(`${PKG}/data/libmaps/shannon.json`), /not exported|ERR_/);
});

test('npm pack ships every floor plan JSON', () => {
  const out = execSync('npm pack --dry-run --json', {
    cwd: root,
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  const paths = new Set(JSON.parse(out)[0].files.map((f) => f.path));
  for (const name of names) {
    assert.ok(paths.has(`dist/${name}.json`), `dist/${name}.json`);
    assert.ok(paths.has(`dist-cdn/${name}.json`), `dist-cdn/${name}.json`);
  }
});

test('the CDN manifest carries an integrity hash for each JSON file', () => {
  const manifest = read(join(root, 'dist-cdn/manifest.json'));
  for (const name of names) assert.match(manifest.integrity[`${name}.json`], /^sha384-/, name);
});
