#!/usr/bin/env node
// Syncs the library floor plans from LibCal LibMaps into committed data (pnpm floorplans:sync):
//
//   src/data/libmaps/<slug>.json   one library: floors (sanitised drawing + hotspots), LibCal ids,
//                                  call-number ranges, space names/capacities, and `unmatched`
//   src/data/libmaps/index.json    the libraries, their floors, and what belongs to no library
//   src/floorplans/<slug>.ts       the package entry for each library (written when missing)
//
// Public side (no credentials): https://cal.lib.virginia.edu/maps → each library's building map →
// its floor maps → each floor's drawing (LibCal's CDN) and hotspots (the page's
// associationsByShapeId), plus the info box of each "other"/holdings hotspot. API 1.1 (client
// credentials): /libmaps/locations, /libmaps/stacks/{id}, /libmaps/collections, /libmaps/places and
// the Spaces API's static fields (names, capacity, category; never availability).
//
// Credentials: AWS Secrets Manager, secret LIBCAL_SECRET_ID (default library-mcp/staging/libcal,
// JSON client_id/client_secret), read with the aws CLI; else .env.libcal (LIBCAL_CLIENT_ID,
// LIBCAL_CLIENT_SECRET; git-ignored). The values are never printed, logged or written.
//
//   node scripts/libmaps-sync.mjs              sync and write (uses the cache in .cache/libmaps)
//   ... --refresh                              ignore the cache (fetch everything again)
//   ... --offline                              use the cache only (no requests)
//   ... --check                                fetch fresh, write nothing; exit 1 when LibCal's data
//                                              differs from the committed files, 2 when the sync fails
//   ... --raw file.json                        convert a saved collection (tests) instead of fetching
//   ... --save-raw file.json                   also save the collection (for fixtures)
//   ... --out dir                              write the data somewhere else (tests)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { collect } from './libmaps/collect.mjs';
import { convert, summarize } from './libmaps/convert.mjs';
import { createApi, createCachedApi, createFetcher, loadCredentials } from './libmaps/fetch.mjs';
import { validateIndex, validateLibrary } from './libmaps/validate.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const DATA_DIR = join(root, 'src/data/libmaps');
export const ENTRY_DIR = join(root, 'src/floorplans');

/**
 * JSON with two-space indents, but short arrays (points, boxes, a polygon's points) on one line,
 * so a drawing's geometry doesn't take a line per number. Deterministic: the --check compares it.
 */
export function stringify(value) {
  const inline = (v) => JSON.stringify(v);
  const fmt = (v, indent) => {
    if (Array.isArray(v)) {
      if (!v.length) return '[]';
      const flat = v.every(
        (x) =>
          typeof x !== 'object' ||
          x === null ||
          (Array.isArray(x) && x.every((y) => typeof y !== 'object')),
      );
      if (flat) return inline(v);
      const pad = `${indent}  `;
      return `[\n${v.map((x) => pad + fmt(x, pad)).join(',\n')}\n${indent}]`;
    }
    if (v && typeof v === 'object') {
      const entries = Object.entries(v).filter(([, x]) => x !== undefined);
      if (!entries.length) return '{}';
      const pad = `${indent}  `;
      return `{\n${entries.map(([k, x]) => `${pad}${JSON.stringify(k)}: ${fmt(x, pad)}`).join(',\n')}\n${indent}}`;
    }
    return inline(v);
  };
  return `${fmt(value, '')}\n`;
}

/** The source of a library's package entry (src/floorplans/<slug>.ts). */
export function entryModule(lib) {
  return `// The ${lib.building} floor plans from LibCal LibMaps, synced by scripts/libmaps-sync.mjs
// (pnpm floorplans:sync) into src/data/libmaps/${lib.slug}.json. Regenerated when missing; edit freely.
import type { LibmapsLibrary } from '../components/uvalib-floorplan/types.js';
import data from '../data/libmaps/${lib.slug}.json' with { type: 'json' };

/**
 * ${lib.building}: floors bottom to top, each with its drawing (\`svg\`, sanitised) and its
 * LibCal hotspots as locations (spaces by LibCal space id, stacks with call-number ranges).
 * Give it to \`<uvalib-floorplan>\` as \`.data\`.
 */
const library = data as unknown as LibmapsLibrary;
export default library;
`;
}

/** The files a sync writes, as { path: content }. */
export function outputs({ libraries, index, unmatched }, { dataDir = DATA_DIR } = {}) {
  const files = {};
  for (const lib of libraries) files[join(dataDir, `${lib.slug}.json`)] = stringify(lib);
  files[join(dataDir, 'index.json')] = stringify({ libraries: index, unmatched });
  return files;
}

function parseArgs(argv) {
  const a = {
    check: false,
    refresh: false,
    offline: false,
    raw: null,
    saveRaw: null,
    out: null,
    quiet: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const v = argv[i];
    if (v === '--check') a.check = true;
    else if (v === '--refresh') a.refresh = true;
    else if (v === '--offline') a.offline = true;
    else if (v === '--quiet') a.quiet = true;
    else if (v === '--raw') a.raw = argv[++i];
    else if (v === '--save-raw') a.saveRaw = argv[++i];
    else if (v === '--out') a.out = argv[++i];
    else throw new Error(`unknown option ${v}`);
  }
  return a;
}

export async function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  const say = args.quiet ? () => {} : (m) => console.log(m);
  let raw;
  if (args.raw) raw = JSON.parse(readFileSync(args.raw, 'utf8'));
  else {
    const fetcher = createFetcher({
      cacheDir: join(root, '.cache/libmaps'),
      // --check always reads LibCal afresh: a stale cache must not hide a change.
      refresh: args.refresh || args.check,
      offline: args.offline,
      log: (m) => say(`  ${m}`),
    });
    let api;
    if (args.offline) api = createCachedApi(fetcher);
    else {
      const secretId = process.env.LIBCAL_SECRET_ID || 'library-mcp/staging/libcal';
      const credentials = await loadCredentials({ secretId, envFile: join(root, '.env.libcal') });
      say(`LibCal API credentials: ${credentials.source}`);
      api = createApi(fetcher, credentials);
    }
    raw = await collect({ fetcher, api, log: say });
    say(`${fetcher.requests} requests to LibCal`);
  }
  if (args.saveRaw) writeFileSync(args.saveRaw, JSON.stringify(raw));

  const result = convert(raw);
  const problems = [
    ...result.libraries.flatMap((l) => validateLibrary(l).map((p) => `${l.slug}: ${p}`)),
    ...validateIndex({ libraries: result.index, unmatched: result.unmatched }, result.libraries),
  ];
  if (problems.length) throw new Error(`the synced data is not valid:\n  ${problems.join('\n  ')}`);
  for (const line of result.report) say(line);
  for (const line of summarize(result)) say(line);

  const dataDir = args.out ? resolve(args.out) : DATA_DIR;
  const files = outputs(result, { dataDir });
  if (args.check) {
    const changed = Object.entries(files).filter(
      ([path, content]) => !existsSync(path) || readFileSync(path, 'utf8') !== content,
    );
    if (changed.length) {
      console.log(`LibCal's maps changed since the last sync (${changed.length} file(s)):`);
      for (const [path] of changed) console.log(`  ${path.slice(root.length + 1)}`);
      console.log('Run pnpm floorplans:sync and review the diff.');
      return 1;
    }
    say('The committed floor plans match LibCal.');
    return 0;
  }
  mkdirSync(dataDir, { recursive: true });
  for (const [path, content] of Object.entries(files)) {
    writeFileSync(path, content);
    say(
      `wrote ${path.slice(root.length + 1)} (${(Buffer.byteLength(content) / 1024).toFixed(0)} KB)`,
    );
  }
  if (!args.out) {
    mkdirSync(ENTRY_DIR, { recursive: true });
    for (const lib of result.libraries) {
      const path = join(ENTRY_DIR, `${lib.slug}.ts`);
      if (!existsSync(path)) {
        writeFileSync(path, entryModule(lib));
        say(`wrote ${path.slice(root.length + 1)} (new library: add its size budget and docs)`);
      }
    }
  }
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then(
    (code) => process.exit(code),
    (err) => {
      console.error(`libmaps-sync failed: ${err.message}`);
      process.exit(2);
    },
  );
}
