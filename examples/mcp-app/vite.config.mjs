// Builds the MCP App view into ONE file, dist/index.html, with every script and stylesheet
// inline and nothing loaded at run time (issue #66):
//   pnpm build && pnpm exec vite build -c examples/mcp-app/vite.config.mjs
// In your own App, copy this file: only the `inlineEverything` plugin and the build options
// matter. (vite-plugin-singlefile does the same job, if you would rather add a dependency.)
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

/**
 * Put every emitted script and stylesheet into the HTML: the module script stays a module
 * (`<script type="module">`, allowed by `script-src 'unsafe-inline'`), the CSS goes into a
 * `<style>` in `<head>` (so it applies before the components upgrade, with no flash), and the
 * emitted files are dropped. Fails the build if any chunk is left over (a lazy `import()`
 * that would be fetched at run time).
 */
function inlineEverything() {
  return {
    name: 'inline-everything',
    enforce: 'post',
    // After Vite's own generateBundle, which fills in (or, for an inlined import(), removes) its
    // module-preload placeholders: copied before that, the code keeps `__VITE_PRELOAD__`.
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const html = Object.values(bundle).find((f) => f.fileName.endsWith('.html'));
        let source = String(html.source);
        for (const file of Object.values(bundle)) {
          if (file === html) continue;
          const name = file.fileName;
          const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          if (file.type === 'chunk' && file.isEntry) {
            // `</script` inside the code would end the element early: escape it.
            const code = file.code.replace(/<\/(script)/gi, '<\\/$1');
            if (code.includes('__VITE_PRELOAD__'))
              throw new Error('inline-everything: ran before Vite filled in its preload markers');
            source = source.replace(
              new RegExp(`<script([^>]*) src="[^"]*${escaped}"[^>]*></script>`),
              () => `<script type="module">${code}</script>`,
            );
          } else if (name.endsWith('.css')) {
            const css = String(file.source).replace(/<\/(style)/gi, '<\\/$1');
            source = source.replace(
              new RegExp(`<link[^>]* href="[^"]*${escaped}"[^>]*>`),
              () => `<style>${css}</style>`,
            );
          } else if (file.type === 'chunk') {
            throw new Error(`inline-everything: ${name} is a separate chunk (a lazy import?)`);
          } else continue;
          delete bundle[name];
        }
        html.source = source;
      },
    },
  };
}

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: './',
  logLevel: 'warn',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    // No modulepreload polyfill or links: there is only one script, and it is inline.
    modulePreload: false,
    // Images and fonts the CSS references become data: URLs (the CSP allows `img-src data:`).
    assetsInlineLimit: () => true,
    cssCodeSplit: false,
    rolldownOptions: { output: { codeSplitting: false } },
  },
  plugins: [inlineEverything()],
});
