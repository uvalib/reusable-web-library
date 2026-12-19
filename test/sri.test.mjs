import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, join, posix, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// Subresource Integrity for the CDN (issue #51): dist-cdn/manifest.json's `integrity` and
// `dependencies`, and the `sri` subcommand that prints pinned tags from them.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cdn = join(root, 'dist-cdn');
const manifest = JSON.parse(readFileSync(join(cdn, 'manifest.json'), 'utf8'));
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const files = readdirSync(cdn, { recursive: true, withFileTypes: true })
  .filter((d) => d.isFile())
  .map((d) => relative(cdn, join(d.parentPath, d.name)).split(sep).join('/'))
  .sort();
const sha384 = (file) =>
  `sha384-${createHash('sha384')
    .update(readFileSync(join(cdn, file)))
    .digest('base64')}`;

test('the manifest has an integrity hash for every dist-cdn file but itself', () => {
  assert.ok(files.includes('manifest.json'));
  assert.ok(!('manifest.json' in manifest.integrity), 'the manifest must not hash itself');
  assert.deepEqual(
    Object.keys(manifest.integrity),
    files.filter((f) => f !== 'manifest.json'),
  );
  // Entries, chunks, styles, source maps and the skills' files are all covered.
  for (const f of ['uvalib-slides.js', 'slides.css', 'custom-elements.json'])
    assert.ok(manifest.integrity[f], f);
  assert.ok(Object.keys(manifest.integrity).some((f) => /^chunks\/stage-.+\.js$/.test(f)));
  assert.ok(Object.keys(manifest.integrity).some((f) => f.startsWith('skills/')));
});

test('each hash is sha384 in base64 and matches the file as built (nothing rewrote it)', () => {
  for (const [file, hash] of Object.entries(manifest.integrity)) {
    assert.match(hash, /^sha384-[A-Za-z0-9+/]{64}$/, file);
    assert.equal(hash, sha384(file), `${file} changed after the manifest was written`);
  }
});

test("dependencies list every entry's whole module graph, and only dist-cdn files", () => {
  const entries = [...Object.values(manifest.elements), ...manifest.modules];
  assert.deepEqual(Object.keys(manifest.dependencies).sort(), [...entries].sort());
  // Any relative .js string in a module is one of its imports: each must be in the graph of
  // every entry that reaches the module (a superset check on the build's own regex).
  const specifiers = (file) =>
    [...readFileSync(join(cdn, file), 'utf8').matchAll(/["'`](\.{1,2}\/[^"'`\s]+\.js)["'`]/g)]
      .filter((m) => !m[1].includes('${'))
      .map((m) => posix.normalize(posix.join(posix.dirname(file), m[1])));
  for (const [entry, deps] of Object.entries(manifest.dependencies)) {
    assert.deepEqual(deps, [...deps].sort(), entry);
    const graph = new Set([entry, ...deps]);
    for (const file of graph) {
      assert.ok(manifest.integrity[file], `${entry}: ${file} is not in the manifest`);
      for (const s of specifiers(file)) {
        assert.ok(graph.has(s), `${entry}: ${file} imports ${s}, missing from its dependencies`);
      }
    }
  }
  // The 3D stage (three.js) is a dynamic import of uvalib-slides.js only.
  const stage = Object.keys(manifest.integrity).find((f) => /^chunks\/stage-.+\.js$/.test(f));
  assert.ok(manifest.dependencies['uvalib-slides.js'].includes(stage));
  // site-page's lazy entries are part of its graph.
  assert.ok(manifest.dependencies['site-page.js'].includes('site-alerts.js'));
});

test('the build writes the manifest last, and the release publishes what it built', () => {
  // build:cdn: every step that writes dist-cdn comes before build-manifest.mjs.
  const steps = pkg.scripts['build:cdn'].split('&&').map((s) => s.trim());
  assert.equal(steps.at(-1), 'node scripts/build-manifest.mjs');
  assert.ok(pkg.scripts.build.trim().endsWith('pnpm build:cdn'));
  // No npm lifecycle script could rebuild or rewrite dist-cdn at pack or publish time.
  for (const s of [
    'prepare',
    'prepack',
    'postpack',
    'prepublishOnly',
    'prepublish',
    'postbuild',
    'postbuild:cdn',
  ])
    assert.ok(!(s in pkg.scripts), `package.json has a ${s} script`);
  // The npm publish job builds once and publishes without scripts.
  const wf = readFileSync(join(root, '.github/workflows/release-npm.yml'), 'utf8');
  const publish = wf.slice(wf.indexOf('\n  publish:'));
  assert.equal(publish.match(/pnpm build\b/g)?.length, 1);
  assert.match(publish, /npm publish --access public --ignore-scripts/);
  // The CDN release (CodeBuild) runs lint and test (one build), then uploads dist-cdn as is.
  const spec = readFileSync(join(root, 'pipeline/buildspec-release.yml'), 'utf8');
  assert.match(spec, /pnpm lint && pnpm test\n/);
  assert.match(spec, /bash pipeline\/publish-cdn\.sh "\$VERSION"/);
});

/** Run the package's bin. */
const run = (...args) =>
  spawnSync('node', [join(root, 'bin/install-skill.mjs'), ...args], { encoding: 'utf8' });

test('sri prints pinned tags with the manifest hashes and an import map for the chunks', () => {
  const v = manifest.version;
  const base = `https://cdn.test/web-components/v${v}`;
  const r = run(
    'sri',
    v,
    'uvalib-slides',
    'slides.css',
    '--manifest',
    join(cdn, 'manifest.json'),
    '--base',
    base,
  );
  assert.equal(r.status, 0, r.stderr);
  const i = manifest.integrity;
  assert.ok(
    r.stdout.includes(
      `<script type="module" src="${base}/uvalib-slides.js" integrity="${i['uvalib-slides.js']}" crossorigin="anonymous"></script>`,
    ),
  );
  assert.ok(
    r.stdout.includes(
      `<link rel="stylesheet" href="${base}/slides.css" integrity="${i['slides.css']}" crossorigin="anonymous">`,
    ),
  );
  const map = JSON.parse(r.stdout.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]);
  assert.deepEqual(
    map.integrity,
    Object.fromEntries(
      manifest.dependencies['uvalib-slides.js'].map((d) => [`${base}/${d}`, i[d]]),
    ),
  );
  // The import map comes before the module script.
  assert.ok(r.stdout.indexOf('importmap') < r.stdout.indexOf('<script type="module"'));
});

test('sri refuses the v1 alias, an unknown file and a manifest of another version', () => {
  const m = join(cdn, 'manifest.json');
  const alias = run('sri', 'v1', 'uvalib-slides', '--manifest', m);
  assert.equal(alias.status, 1);
  assert.match(alias.stderr, /not an exact version/);
  const unknown = run('sri', manifest.version, 'uvalib-nope', '--manifest', m);
  assert.equal(unknown.status, 1);
  assert.match(unknown.stderr, /uvalib-nope is not a file/);
  const other = run('sri', '0.0.1', 'uvalib-slides', '--manifest', m);
  assert.equal(other.status, 1);
  assert.match(other.stderr, /not 0\.0\.1/);
});

test('sri reads <base>/manifest.json over HTTP by default', async () => {
  const body = readFileSync(join(cdn, 'manifest.json'));
  const server = createServer((req, res) => {
    if (req.url !== `/v${manifest.version}/manifest.json`) return res.writeHead(404).end();
    res.setHeader('content-type', 'application/json');
    res.end(body);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/v${manifest.version}`;
  try {
    const r = await new Promise((done) => {
      const child = spawn('node', [
        join(root, 'bin/install-skill.mjs'),
        'sri',
        manifest.version,
        'base.css',
        '--base',
        base,
      ]);
      let stdout = '';
      let stderr = '';
      child.stdout.on('data', (d) => (stdout += d));
      child.stderr.on('data', (d) => (stderr += d));
      child.on('close', (status) => done({ status, stdout, stderr }));
    });
    assert.equal(r.status, 0, r.stderr);
    assert.ok(r.stdout.includes(`integrity="${manifest.integrity['base.css']}"`));
    assert.ok(!r.stdout.includes('importmap'));
  } finally {
    await new Promise((r) => server.close(r));
  }
});
