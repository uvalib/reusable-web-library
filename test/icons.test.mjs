// The Library favicon (issue #110): shipped unaltered in the npm package (dist/icons/) and the CDN
// build (dist-cdn/icons/), a valid ICO with its 16, 32 and 48px images, listed in the manifest,
// and linked by <site-page favicon> from beside site-page.js on the CDN. Needs `pnpm build`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = join(root, 'src/icons/favicon.ico');
/**
 * library.virginia.edu's own favicon (sites/default/files/favicon_0.ico, December 2022), as
 * downloaded. The Library's logo rules forbid altering it: a change here needs a new official
 * file from Library Communications.
 */
const SHA256 = '41631edfdd327c4055d111544e1095409449e2b2a3b00d26203e484747cfd541';
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

/** The ICO directory: each image's size, bit depth and where its bytes are. */
function icoEntries(buf) {
  assert.equal(buf.readUInt16LE(0), 0, 'reserved');
  assert.equal(buf.readUInt16LE(2), 1, 'type 1 (icon)');
  const count = buf.readUInt16LE(4);
  return Array.from({ length: count }, (_, i) => {
    const o = 6 + i * 16;
    return {
      width: buf[o] || 256,
      height: buf[o + 1] || 256,
      bpp: buf.readUInt16LE(o + 6),
      size: buf.readUInt32LE(o + 8),
      offset: buf.readUInt32LE(o + 12),
    };
  });
}

test('the source favicon is the Library file, unaltered', () => {
  const buf = readFileSync(SOURCE);
  assert.equal(buf.length, 15086);
  assert.equal(sha256(buf), SHA256);
});

test('the favicon is a valid ICO with 16, 32 and 48px 32-bit images', () => {
  const buf = readFileSync(SOURCE);
  const entries = icoEntries(buf);
  assert.deepEqual(
    entries.map((e) => [e.width, e.height, e.bpp]).sort((a, b) => a[0] - b[0]),
    [
      [16, 16, 32],
      [32, 32, 32],
      [48, 48, 32],
    ],
  );
  for (const e of entries) {
    assert.ok(e.offset >= 6 + entries.length * 16, 'image after the directory');
    assert.ok(e.offset + e.size <= buf.length, 'image inside the file');
    // Each image is a BMP DIB (BITMAPINFOHEADER, 40 bytes; height doubled for the mask) or a PNG.
    const head = buf.subarray(e.offset, e.offset + 8);
    if (head.readUInt32LE(0) === 40) {
      assert.equal(buf.readInt32LE(e.offset + 4), e.width);
      assert.equal(buf.readInt32LE(e.offset + 8), e.height * 2);
    } else {
      assert.equal(head.toString('hex'), '89504e470d0a1a0a', 'a PNG image');
    }
  }
});

test('the npm build and the CDN build ship the same bytes at icons/favicon.ico, and only it', () => {
  for (const dir of ['dist', 'dist-cdn']) {
    assert.deepEqual(readdirSync(join(root, dir, 'icons')), ['favicon.ico'], dir);
    assert.equal(sha256(readFileSync(join(root, dir, 'icons/favicon.ico'))), SHA256, dir);
  }
});

test('the package exports and packs the favicon', () => {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.exports['./icons/*'], './dist/icons/*');
  const out = execSync('npm pack --dry-run --json', {
    cwd: root,
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  const paths = JSON.parse(out)[0].files.map((f) => f.path);
  assert.ok(paths.includes('dist/icons/favicon.ico'));
  assert.ok(paths.includes('dist-cdn/icons/favicon.ico'));
});

test('the CDN manifest lists the favicon with its integrity hash', () => {
  const m = JSON.parse(readFileSync(join(root, 'dist-cdn/manifest.json'), 'utf8'));
  assert.deepEqual(m.icons, ['icons/favicon.ico']);
  const sri = `sha384-${createHash('sha384').update(readFileSync(SOURCE)).digest('base64')}`;
  assert.equal(m.integrity['icons/favicon.ico'], sri);
});

test('site-page.js itself resolves ./icons/ (so the icon is beside it, not under chunks/)', () => {
  const cdn = join(root, 'dist-cdn');
  assert.match(
    readFileSync(join(cdn, 'site-page.js'), 'utf8'),
    /["'`]\.\/icons\/(favicon\.ico)?["'`]/,
  );
  for (const f of readdirSync(join(cdn, 'chunks')).filter((n) => n.endsWith('.js')))
    assert.doesNotMatch(readFileSync(join(cdn, 'chunks', f), 'utf8'), /\.\/icons\//, f);
  // The icon is never inlined into the script (Vite's asset handling of new URL(…)).
  assert.doesNotMatch(readFileSync(join(cdn, 'site-page.js'), 'utf8'), /data:image\/(x-icon|vnd)/);
});
