#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const root = fileURLToPath(new URL('..', import.meta.url));
const temp = mkdtempSync(join(tmpdir(), 'uvalib-package-sizes-'));

const groups = new Map(
  ['CDN maps', 'npm maps', 'Manifests', 'Skills', 'npm JS', 'CDN JS', 'Other'].map((name) => [
    name,
    { files: 0, bytes: 0, gzip: 0 },
  ]),
);

function groupFor(path) {
  if (path.startsWith('dist-cdn/') && path.endsWith('.map')) return 'CDN maps';
  if (path.startsWith('dist/') && path.endsWith('.map')) return 'npm maps';
  if (path.startsWith('skills/') || path.startsWith('dist-cdn/skills/')) return 'Skills';
  if (/(?:^|\/)(?:custom-elements|manifest|package)\.json$/.test(path)) return 'Manifests';
  if (path.startsWith('dist/') && path.endsWith('.js')) return 'npm JS';
  if (path.startsWith('dist-cdn/') && path.endsWith('.js')) return 'CDN JS';
  return 'Other';
}

try {
  const [pack] = JSON.parse(
    execFileSync(
      'npm',
      ['pack', '--offline', '--ignore-scripts', '--json', '--pack-destination', temp],
      {
        cwd: root,
        encoding: 'utf8',
        env: { ...process.env, npm_config_cache: join(temp, 'cache') },
      },
    ),
  );
  const archive = join(temp, pack.filename);
  execFileSync('tar', ['-xzf', archive, '-C', temp]);
  for (const { path, size } of pack.files) {
    const group = groups.get(groupFor(path));
    const contents = readFileSync(join(temp, 'package', path));
    group.files += 1;
    group.bytes += size;
    group.gzip += gzipSync(contents, { level: 9 }).length;
  }

  console.log(pack.id);
  console.log(`npm tarball (actual): ${statSync(archive).size} B`);
  console.log(`Unpacked contents: ${pack.unpackedSize} B across ${pack.entryCount} files\n`);
  console.log('Group\tFiles\tUnpacked B\tSeparate gzip-9 B (estimate)');
  for (const [name, { files, bytes, gzip }] of groups) {
    console.log(`${name}\t${files}\t${bytes}\t${gzip}`);
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}
