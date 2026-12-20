# Loading components

| Situation                                                        | Use                                                                                      |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Plain HTML, 11ty, Drupal template, anything without a JS bundler | CDN `<script type="module">`                                                             |
| App with a bundler (Vite, webpack, ...)                          | npm: `npm i @uvalib/web-components`, then `import '@uvalib/web-components/site-page.js'` |

CDN URLs (all files at one prefix):

- Major alias: `https://unpkg.internal.lib.virginia.edu/web-components/v1/<tag>.js`. Updates within major 1 within about 5 minutes. Default choice.
- Exact version: `https://unpkg.internal.lib.virginia.edu/web-components/vX.Y.Z/<tag>.js`. Immutable. Use when the site must not change without a deploy.
- Optional on an exact version only: Subresource Integrity. Add `integrity="sha384-…" crossorigin="anonymous"` to its `<script type="module">` and `<link rel="stylesheet">` tags, with the hashes from `…/vX.Y.Z/manifest.json` (`integrity`; releases after 1.14.0), or let `npx @uvalib/web-components sri X.Y.Z <tags/files…>` print the tags. NEVER put `integrity` on a `v1` URL: the alias changes every release and the hash would then block the file. The entry's hash does not cover the chunks it imports (Lit, lazy chunks such as the slides' 3D stage): an import map `{"integrity": {…}}` before the module scripts covers them (the `sri` output includes it, from the manifest's `dependencies`); Chromium checks it, other browsers may ignore it (check before relying on it). See the README's "Subresource Integrity".

  ```html
  <link
    rel="stylesheet"
    href="https://unpkg.internal.lib.virginia.edu/web-components/vX.Y.Z/base.css"
    integrity="sha384-…"
    crossorigin="anonymous"
  />
  <script
    type="module"
    src="https://unpkg.internal.lib.virginia.edu/web-components/vX.Y.Z/site-page.js"
    integrity="sha384-…"
    crossorigin="anonymous"
  ></script>
  ```

- `tokens.css` and `base.css` live at the same prefix (`.../v1/tokens.css`).
- NEVER write or recommend `/web-components/latest/...` or `/web-components/cdn-vX.Y.Z/...`. Those are legacy paths for old components. If you see them, migrate (see migration.md). There is no cross-major "latest" alias.

Loading rules:

- One script is enough for the page chrome: `site-page.js` also loads the header (with its main navigation) and footer. For Matomo, give `<site-page>` a `matomo-id` (it loads the analytics code itself), or add `site-analytics.js` and a `<site-analytics>` (or `uvalib-analytics.js` and `<uvalib-analytics>`) element; never both, and never alongside a hand-written Matomo snippet.
- Also link `.../v1/base.css` in `<head>` (npm: `@uvalib/web-components/base.css`), unless the page sets `no-global-styles`. `<site-page>` installs the same base styles only after the first paint, so without the link the page shifts once (the default body margin goes away, and a heading's margin stops collapsing through the not-yet-defined `<site-page>`). The link also keeps `<site-page>` invisible until it is defined, with a two-second fallback.
- npm: the define entries (`@uvalib/web-components/site-page.js`, `site-header.js`, `site-main-nav.js`, `site-footer.js`, `site-analytics.js`, `uvalib-analytics.js`, `site-style.js`, `uvalib-breadcrumbs.js`, `uvalib-card.js`, `uvalib-card-grid.js`, `uvalib-pager.js`, `uvalib-contents.js`, `uvalib-metadata.js`, `site-alerts.js`, `uvalib-filter.js`, `uvalib-date-range.js`, `uvalib-date-histogram.js`, `site-hours-section.js`, `library-weekly-hours.js`, `library-hours-setup.js`, `events-section.js`, `bento-box.js`, `uvalib-pagefind-search.js`, `uvalib-lightbox.js`, `uvalib-photo-grid.js`, `uvalib-tabs.js`, `uvalib-chip-group.js`, `uvalib-tag-list.js`, `uvalib-results-count.js`, `uvalib-combobox.js`, `uvalib-image-regions.js`, `uvalib-map.js`, `uvalib-floorplan.js`, `uvalib-filter-drawer.js`, `uvalib-back-to-top.js`, `uvalib-dialog.js`, `uvalib-citation.js`, `uvalib-list-filter.js`, `uvalib-audio.js`, `uvalib-qr.js`, `uvalib-tree.js`, `uvalib-confirm.js`, `uvalib-time-slots.js`, `uvalib-copy.js`, `uvalib-show-more.js`, `uvalib-popular-times.js`, `uvalib-loan-status.js`) register the element (`bento-box.js` also registers its four sections, `<catalog-section>`, `<articles-section>`, `<libguides-section>` and `<website-section>`). Importing the package root (`@uvalib/web-components`) gives the classes only and registers nothing. If you use the `SitePage` class directly, also import the header and footer define entries.
- Do not load the same component from both the CDN and npm on one page.

## Delivery and compatibility

For a footerless page using native CDN modules, load `site-page.js#defer-footer` in place of `site-page.js` and keep `no-footer` on the page. Removing the attribute loads the footer and restores pre-footer content. Choose one entry for the document. Keep the normal entry for standalone footers. Verify the network waterfall with a cold cache.

Use the individual entries you need. Keep large optional features lazy. For example, let floorplan routing load on demand, and load only the drawings the view uses. Check the deployed version supports these options before changing pinned installations.

The filter sorts a copy if `toSorted` is missing. Pagefind supports browsers without `Promise.withResolvers`. These fallbacks apply to those components. Check requirements of other entries separately.

See [runtime origin lists and tracking](security-and-privacy.md) for scripts loaded after startup.

## Keeping this skill current

This skill is a copy. `installed.json` next to this file records the package version it came from. When the user asks about updating it, or the page loads a newer component version than that, check it with `npx @uvalib/web-components@latest install-skill --check --dir <skills-dir>` (`<skills-dir>` is the folder that holds this skill, such as `.claude/skills`, `.agents/skills` or `~/.agents/skills`); it prints the update command when a newer release exists. `install-skill --force` updates the copies in this project (`.claude/skills` and `.agents/skills`), `--global --force` those in the home folder. The package ships other skills too (`uvalib-presentations`, for slide decks with `<uvalib-slides>`, and `uvalib-web-components-development` for maintainers); `--skill <names>` (or `--skill all`) installs, checks or updates those instead.
