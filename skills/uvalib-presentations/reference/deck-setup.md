# Deck setup

A deck is a page of its own: no `<site-page>`, no header or footer. `uvalib-slides.js` and
`slides.css` are **their own import**: not in the package index, not in `base.css`, never loaded by
`<site-page>` or `<site-style>`. Never expect the main bundle to bring them.

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Hoo Helper and the Library's MCP servers</title>
    <script>
      if (/[?&]view=read(&|$)/.test(location.search))
        document.documentElement.dataset.uvalibSlidesView = 'read';
    </script>
    <link rel="stylesheet" href="https://use.typekit.net/oym8nvz.css" />
    <link
      rel="stylesheet"
      href="https://unpkg.internal.lib.virginia.edu/web-components/vX.Y.Z/base.css"
    />
    <link
      rel="stylesheet"
      href="https://unpkg.internal.lib.virginia.edu/web-components/vX.Y.Z/slides.css"
    />
    <script
      type="module"
      src="https://unpkg.internal.lib.virginia.edu/web-components/vX.Y.Z/uvalib-slides.js"
    ></script>
  </head>
  <body>
    <main>
      <uvalib-slides
        theme="navy"
        pacer="30m"
        hosted-url="https://static.lib.virginia.edu/talks/hoo-helper/"
      >
        <section id="title" class="uvalib-slide--title">
          <h1>Hoo Helper</h1>
          <aside class="notes"><p>Welcome; questions at the end.</p></aside>
        </section>
      </uvalib-slides>
    </main>
  </body>
</html>
```

- The deck goes inside `<main>`, the only one on the page.
- The inline `<head>` script is the README's reader-view snippet: copy it exactly. It lays a
  `?view=read` page out before the module runs, so the page does not shift.
- The Typekit kit (`https://use.typekit.net/oym8nvz.css`) brings Franklin Gothic: `<site-page>`
  normally loads it, and a deck has no `<site-page>`. `base.css` holds the "UVA Franklin Fallback"
  faces (no reflow when the kit arrives) and the `.uvalib-button`, `.uvalib-table` and badge classes.
  `tokens.css` (same prefix) is needed only if the deck's own CSS reads `--uva-*` tokens.
- For repeatable presentations, **pin the rehearsed release** (`/web-components/vX.Y.Z/`).
  A demo can use `v1` when automatic updates are intended. Retest it before presenting. Never `/web-components/latest/` or `/cdn-v…/`.
- Optional, for a pinned version only (never `v1`): Subresource Integrity, so a changed file is
  refused. `npx @uvalib/web-components sri X.Y.Z base.css slides.css uvalib-slides` prints the
  `<head>` tags below with the hashes from that version's `manifest.json` (releases after 1.14.0).
  Keep `crossorigin="anonymous"` with every `integrity`. The import map goes before the module
  script and covers the chunks `uvalib-slides.js` imports, the 3D stage's three.js chunk included;
  Chromium checks it, other browsers may load those chunks unchecked (check before relying on it).
  A deck run from a local copy of `dist-cdn/` keeps the same hashes (change only the URLs).

  ```html
  <script type="importmap">
    {
      "integrity": {
        "https://unpkg.internal.lib.virginia.edu/web-components/vX.Y.Z/chunks/stage-….js": "sha384-…"
      }
    }
  </script>
  <link
    rel="stylesheet"
    href="https://unpkg.internal.lib.virginia.edu/web-components/vX.Y.Z/slides.css"
    integrity="sha384-…"
    crossorigin="anonymous"
  />
  <script
    type="module"
    src="https://unpkg.internal.lib.virginia.edu/web-components/vX.Y.Z/uvalib-slides.js"
    integrity="sha384-…"
    crossorigin="anonymous"
  ></script>
  ```

- npm (a deck built with Vite or similar): `import '@uvalib/web-components/uvalib-slides.js'` and
  `@uvalib/web-components/slides.css` (and `/base.css`), never from the package root.
- `<uvalib-qr>` for a closing slide is its own script too: `…/vX.Y.Z/uvalib-qr.js`.
- Serve the deck over http(s) even when rehearsing (`python3 -m http.server`): the presenter view is
  a second window that talks to the deck on the same origin.
- No Wi-Fi at the venue? The npm package ships the CDN build in `dist-cdn/`: copy that folder next to
  the deck and point the URLs at it, so nothing but the font kit needs the network.

If this skill was installed from the package, its version is stamped in `installed.json` next to
`SKILL.md`. Check it with
`npx @uvalib/web-components@latest install-skill --check --skill uvalib-presentations`. Add the
original installation options, such as `--global`. To update, replace `--check` with `--force`.
