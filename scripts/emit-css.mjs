#!/usr/bin/env node
// Writes tokens.css (palette and dark-mode role tokens), base.css (base and controls),
// pagefind.css (the Pagefind search UI theme), cms-decap.css (Decap CMS's editor) and
// edition.css (reading styles for converted TEI texts), with edition-epub.css and
// edition-print.css (edition.css for EPUB and PDF downloads, rewritten by
// scripts/edition-epub.mjs), from the built dist/styles modules.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { editionEpub } from './edition-epub.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = process.argv[2];
if (!outDir) {
  console.error('usage: node scripts/emit-css.mjs <outDir>');
  process.exit(1);
}
mkdirSync(outDir, { recursive: true });
const load = (name) => import(pathToFileURL(join(root, 'dist/styles', `${name}.js`)).href);
// tokens.css: the generated palette, then the hand-written opt-in dark-mode role tokens.
const { tokens } = await load('tokens');
const { colorScheme } = await load('color-scheme');
// The metric-matched fallback for Franklin Gothic, which --uva-font-family names (issue #32).
const { fontFallback } = await load('font-fallback');
writeFileSync(
  join(outDir, 'tokens.css'),
  `${fontFallback.cssText}\n${tokens.cssText}\n${colorScheme.cssText}`,
);
// base.css: the page-level base rules (which <site-page> also installs), the dark-mode role
// tokens those rules and the controls read (so a page that links base.css alone, without
// tokens.css, is still readable under data-uva-color-scheme), then the button, toggle and
// form classes for host content (base.css only). The tokens are copied from tokens.css's
// own opt-in block, with the same values; each one base.css reads must exist there.
// pagefind.css (the Pagefind search UI theme) gets the role tokens it reads the same way.
const { base } = await load('base');
const { controls } = await load('controls');
const { pagefind } = await load('pagefind');
const { edition, editionPage } = await load('edition');
const schemes = [
  ['system', 'light dark'],
  ['light', 'light'],
  ['dark', 'dark'],
]
  .map(([k, v]) => `  :root[data-uva-color-scheme='${k}'] {\n    color-scheme: ${v};\n  }`)
  .join('\n');
/** The opt-in role-token block for the `--uva-color-*` tokens that `cssText` reads. */
function pageRoles(cssText, file) {
  const roles = [...new Set([...cssText.matchAll(/var\((--uva-color-[a-z-]+)/g)].map((m) => m[1]))];
  const decls = roles.map((name) => {
    const m = colorScheme.cssText.match(new RegExp(`${name}:\\s*([^;]+);`));
    if (!m) throw new Error(`emit-css: ${name} (${file}) is not a role token in color-scheme.ts`);
    // A dark-only token (no light-dark() pair) would apply in light mode here too.
    if (!m[1].startsWith('light-dark('))
      throw new Error(`emit-css: ${name} (${file}) is dark-only; read a light-dark() role token`);
    return `    ${name}: ${m[1]};`;
  });
  return `@supports (color: light-dark(#000, #fff)) {
  :root[data-uva-color-scheme] {
${decls.join('\n')}
  }
${schemes}
}`;
}
writeFileSync(
  join(outDir, 'base.css'),
  `${fontFallback.cssText}\n${base.cssText}\n${pageRoles(`${base.cssText}${controls.cssText}`, 'base.css')}\n${controls.cssText}`,
);
writeFileSync(
  join(outDir, 'pagefind.css'),
  `${pageRoles(pagefind.cssText, 'pagefind.css')}\n${pagefind.cssText}`,
);
// edition.css (reading styles for converted TEI texts) gets the role tokens it reads too.
writeFileSync(
  join(outDir, 'edition.css'),
  `${pageRoles(edition.cssText, 'edition.css')}\n${edition.cssText}`,
);
// edition-epub.css (EPUB 3 reading systems, and the base of a PDF) and edition-print.css (the
// PDF's pages, on top of it): the same rules, in CSS reading systems handle (issue #42).
// slides.css (<uvalib-slides>' Library look, layout classes and pre-upgrade rules): its own
// import, like edition.css; the element installs only its structural rules itself.
const { slidesProperty, slidesLook } = await load('slides');
writeFileSync(join(outDir, 'slides.css'), `${slidesProperty.cssText}\n${slidesLook.cssText}`);
// cms-decap.css (Decap CMS's editor in the Library look, issue #108): its own import, for a
// site's admin/index.html; with the font fallback, as Decap's page links nothing else of ours.
const { cmsDecap } = await load('cms-decap');
writeFileSync(join(outDir, 'cms-decap.css'), `${fontFallback.cssText}\n${cmsDecap.cssText}`);
const downloads = editionEpub(edition.cssText, editionPage.cssText);
writeFileSync(join(outDir, 'edition-epub.css'), downloads.epub);
writeFileSync(join(outDir, 'edition-print.css'), downloads.print);
