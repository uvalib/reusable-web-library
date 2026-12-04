// Usage: npx @uvalib/web-components sri <version> <files…> [--base <url>] [--manifest <file>]
// Prints the <script>, <link> and import map tags for files of one exact CDN version, with
// their Subresource Integrity hashes from that version's manifest.json (issue #51).
import { readFileSync } from 'node:fs';

const PACKAGE = '@uvalib/web-components';
const CDN = 'https://unpkg.internal.lib.virginia.edu/web-components';

export const usage = `Usage: npx ${PACKAGE} sri <version> <files…> [--base <url>] [--manifest <file>]

Prints the tags that load the files of one exact CDN version with Subresource
Integrity: a <link rel="stylesheet"> or <script type="module"> with integrity and
crossorigin="anonymous" for each file, and, before them, an import map whose
"integrity" section covers the chunks the scripts import (static and dynamic).
The hashes come from the version's manifest.json.

  <version>          an exact version, e.g. 1.14.0 (never the v1 alias: its files
                     change with every release, so a hash would break the page)
  <files…>           element names (uvalib-slides), entries (uvalib-slides.js,
                     analytics.js) or stylesheets (base.css, slides.css)
  --base <url>       where the version is served (default ${CDN}/v<version>)
  --manifest <file>  read the manifest from a file instead of <base>/manifest.json,
                     e.g. node_modules/${PACKAGE}/dist-cdn/manifest.json`;

/** The tags for `names`, from a manifest already read. Throws on an unknown name. */
export function tags(manifest, base, names) {
  const integrity = manifest.integrity ?? {};
  const files = names.map((name) => {
    const file = manifest.elements?.[name] ?? name;
    if (!integrity[file]) {
      const known = [
        ...Object.values(manifest.elements ?? {}),
        ...(manifest.modules ?? []),
        ...(manifest.styles ?? []),
      ];
      throw new Error(`${name} is not a file of ${manifest.version}. Known: ${known.join(', ')}`);
    }
    return file;
  });
  const url = (file) => `${base}/${file}`;
  const attrs = (file) => `integrity="${integrity[file]}" crossorigin="anonymous"`;
  const deps = [
    ...new Set(files.flatMap((f) => (f.endsWith('.js') ? (manifest.dependencies?.[f] ?? []) : []))),
  ].sort();
  const out = [`<!-- ${PACKAGE} ${manifest.version} -->`];
  if (deps.length) {
    const map = { integrity: Object.fromEntries(deps.map((d) => [url(d), integrity[d]])) };
    out.push(
      '<!-- Before any module script: covers the chunks the entries import (where import maps support integrity). -->',
      `<script type="importmap">\n${JSON.stringify(map, null, 2)}\n</script>`,
    );
  }
  for (const f of files.filter((f) => f.endsWith('.css')))
    out.push(`<link rel="stylesheet" href="${url(f)}" ${attrs(f)}>`);
  for (const f of files.filter((f) => !f.endsWith('.css'))) {
    out.push(
      f.endsWith('.js')
        ? `<script type="module" src="${url(f)}" ${attrs(f)}></script>`
        : `<!-- ${url(f)} ${integrity[f]} -->`,
    );
  }
  return out.join('\n');
}

/** Runs the subcommand; `args` follow `sri`. Returns the exit code. */
export async function main(args) {
  let base = null;
  let manifestFile = null;
  const rest = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--help' || a === '-h') {
      console.log(usage);
      return 0;
    } else if (a === '--base' && args[i + 1]) base = args[++i];
    else if (a.startsWith('--base=')) base = a.slice('--base='.length);
    else if (a === '--manifest' && args[i + 1]) manifestFile = args[++i];
    else if (a.startsWith('--manifest=')) manifestFile = a.slice('--manifest='.length);
    else if (a.startsWith('-')) return fail(`Unknown option: ${a}`);
    else rest.push(a);
  }
  const [version, ...names] = rest;
  if (!version || !names.length) return fail('Name a version and at least one file.');
  const exact = version.replace(/^v/, '');
  if (!/^\d+\.\d+\.\d+$/.test(exact)) {
    return fail(
      `${version} is not an exact version. Integrity needs an immutable URL such as v1.14.0/; the v1 alias changes with every release.`,
    );
  }
  base = (base ?? `${CDN}/v${exact}`).replace(/\/+$/, '');
  let manifest;
  try {
    if (manifestFile) manifest = JSON.parse(readFileSync(manifestFile, 'utf8'));
    else {
      const res = await fetch(`${base}/manifest.json`);
      if (!res.ok) throw new Error(`${base}/manifest.json: HTTP ${res.status}`);
      manifest = await res.json();
    }
  } catch (e) {
    console.error(`Could not read the manifest: ${e.message}`);
    return 1;
  }
  if (manifest.version !== exact) {
    console.error(`The manifest is for ${manifest.version}, not ${exact}.`);
    return 1;
  }
  if (!manifest.integrity) {
    console.error(
      `${exact}'s manifest has no integrity hashes (they start with the release after 1.14.0).`,
    );
    return 1;
  }
  try {
    console.log(tags(manifest, base, names));
  } catch (e) {
    console.error(e.message);
    return 1;
  }
  return 0;
}

function fail(message) {
  console.error(`${message}\n\n${usage}`);
  return 1;
}
