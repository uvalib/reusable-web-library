#!/usr/bin/env node
// Copies src/icons/ (the Library favicon, issue #110) into <outDir>/icons/, byte for byte: the
// npm build (dist/icons/) and the CDN build (dist-cdn/icons/, before build-manifest.mjs, so its
// integrity hash is listed). The icon is Library Communications' own file and is never altered.
import { cpSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = process.argv[2];
if (!outDir) {
  console.error('usage: node scripts/copy-icons.mjs <outDir>');
  process.exit(1);
}
mkdirSync(join(root, outDir, 'icons'), { recursive: true });
cpSync(join(root, 'src/icons'), join(root, outDir, 'icons'), { recursive: true });
