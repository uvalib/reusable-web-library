# Using @uvalib/web-components

Custom elements for UVA Library pages: `<site-page>`, `<site-header>`, `<site-footer>`, `<site-analytics>` (also `<uvalib-analytics>`) and `<site-style>`, the breadcrumb trail `<uvalib-breadcrumbs>`, cards and paging `<uvalib-card>`, `<uvalib-card-grid>` and `<uvalib-pager>`, tabs `<uvalib-tabs>`, sub-navigation `<uvalib-contents>`, record details `<uvalib-metadata>`, citations in several formats `<uvalib-citation>`, a short value with a Copy button `<uvalib-copy>` (a call number, an ID, a permalink), the image viewer `<uvalib-lightbox>`, the photo grid `<uvalib-photo-grid>` and image regions `<uvalib-image-regions>`, plus the search components `<uvalib-filter>`, `<uvalib-date-range>` and `<uvalib-date-histogram>`, the suggesting text field `<uvalib-combobox>`, the list filter `<uvalib-list-filter>` (filter a long list on the page as you type), the first N items of a list or table and Show all `<uvalib-show-more>`, the recording by chapter `<uvalib-audio>` (an audiobook or oral history, with one player, speed and resume), the QR code `<uvalib-qr>` (an event's page on a slide or poster, in the library's colours), the booking availability grid `<uvalib-time-slots>` (study rooms, equipment, appointments; data in by property), the popular times chart `<uvalib-popular-times>` (how busy a place usually is by hour for each weekday, with now and a live “busier than usual”), a loan's or hold's status in words `<uvalib-loan-status>` (“Overdue since December 1”, “Due in 3 days, Monday, December 21”, “Ready for pickup until December 28”, with an optional badge), the tree `<uvalib-tree>` (a finding aid's collection, series, boxes and folders, with children on demand and checkboxes for a request list), the search page's filter drawer `<uvalib-filter-drawer>`, the map of places `<uvalib-map>` (over the page's own Leaflet), the interactive building floorplan `<uvalib-floorplan>` (rooms, spaces, resources, call-number lookup, and step-free directions), the back-to-top button `<uvalib-back-to-top>`, the modal dialog `<uvalib-dialog>` (search tips, Cite, short forms), and the review-and-confirm panel `<uvalib-confirm>` (a booking, hold or registration: the app sets busy, done, failed or “may have gone through”). Full attribute, slot, part, event and custom-property tables are in [the component reference](../skills/uvalib-web-components/reference/components.md) (generated from `custom-elements.json`).

## Two ways to load

### CDN script tag (plain HTML, 11ty, Drupal templates)

```html
<script type="module" src="https://unpkg.internal.lib.virginia.edu/web-components/v1/site-page.js"></script>

<site-page>
  <h1>My page</h1>
  <p>Content.</p>
</site-page>
```

- `/web-components/v1/<tag>.js` is the major alias (updates within major 1, cached about 5 minutes).
- `/web-components/vX.Y.Z/<tag>.js` is an exact, immutable version. Use it to pin.
- `tokens.css` and `base.css` are at the same prefix.
- Do not use the legacy `/web-components/latest/...` or `/web-components/cdn-vX.Y.Z/...` paths. See [migration](migration.md).
- `site-page.js` also loads the header and footer. For Matomo, set `matomo-id` on `<site-page>`, or add `site-analytics.js` and a `<site-analytics>`.

#### Subresource Integrity (exact versions only)

A pinned version can carry `integrity` with `crossorigin="anonymous"` (the CDN sends `access-control-allow-origin: *`; without `crossorigin` the check fails and the file is blocked):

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

- Get the hashes from the version's `manifest.json` (`/web-components/vX.Y.Z/manifest.json`): `integrity` maps every file to its `sha384-…`, and `dependencies` lists the files each JS entry imports. Releases after 1.14.0 have them. `npx @uvalib/web-components sri X.Y.Z site-page base.css` prints the tags, filled in.
- Never put `integrity` on a `/web-components/v1/` URL: the alias moves with every release, and the next one would block the file.
- The entry's hash covers the entry only, not the chunks it imports (Lit, shared code, lazy chunks such as the slides' three.js stage). An import map's `integrity` section, before any module script, covers them (one line per file in `dependencies[entry]`). Chromium-based browsers (Chrome and Edge 127+) check it; check Safari and Firefox before relying on it there (others ignore the section and load the chunks unchecked).

```html
<script type="importmap">
  {
    "integrity": {
      "https://unpkg.internal.lib.virginia.edu/web-components/vX.Y.Z/chunks/UvalibElement-….js": "sha384-…"
    }
  }
</script>
```

### npm (bundled apps)

```sh
npm i @uvalib/web-components
```

```js
import '@uvalib/web-components/site-page.js'; // registers the element
```

The define entries are `site-page.js`, `site-header.js`, `site-footer.js`, `site-analytics.js`, `uvalib-analytics.js`, `site-style.js`, `uvalib-breadcrumbs.js`, `uvalib-card.js`, `uvalib-card-grid.js`, `uvalib-pager.js`, `uvalib-contents.js`, `uvalib-metadata.js`, `uvalib-lightbox.js`, `uvalib-photo-grid.js`, `uvalib-tabs.js`, `uvalib-chip-group.js`, `uvalib-tag-list.js`, `uvalib-results-count.js`, `uvalib-filter.js`, `uvalib-date-range.js`, `uvalib-date-histogram.js`, `uvalib-combobox.js`, `uvalib-image-regions.js`, `uvalib-map.js`, `uvalib-floorplan.js`, `uvalib-filter-drawer.js`, `uvalib-back-to-top.js`, `uvalib-dialog.js`, `uvalib-citation.js`, `uvalib-list-filter.js`, `uvalib-audio.js`, `uvalib-qr.js`, `uvalib-tree.js`, `uvalib-confirm.js`, `uvalib-time-slots.js` and `uvalib-copy.js`, `uvalib-show-more.js`, `uvalib-popular-times.js`, `uvalib-loan-status.js`. `@uvalib/web-components/loans.js` has the same wording, rank and sort as plain functions (`loanStatus`, `loanStatusText`, `loanStatusRank`, `compareLoanStatus`, `LOAN_STATUS_RANK`; no element, no imports), for an app that words or sorts a list without rendering it. `import '@uvalib/web-components'` exports the classes only and registers nothing; if you use `SitePage` directly, import the header and footer define entries too. CSS: `@uvalib/web-components/tokens.css` and `base.css`; `pagefind.css` (the Pagefind search theme) `edition.css` (reading styles for converted TEI texts), and `edition-epub.css` and `edition-print.css` (the same for EPUB and PDF downloads) are separate. `@uvalib/web-components/catalog.js` has the catalog display helpers (`uniqueAuthors`, `extraCredits`, `tidyTitle`, `availabilityStatus`, and `floorplanFor` for an item's place on the floor plans; see the README's "Catalog records"). `@uvalib/web-components/floorplans/<library>.js` (`clemons`, `shannon`, `brown`, `fine-arts`, `music`, `harrison-small`) is one library's floor plans synced from LibCal LibMaps, ready for `<uvalib-floorplan>`'s `data` (each floor's sanitised drawing as `svg`, spaces by LibCal space id, stacks with call-number ranges, and an `unmatched` list), and `floorplans/index.js` lists the libraries and their floors; maintainers refresh them with `pnpm floorplans:sync` (see the README's "Library floor plans from LibCal"). **In an MCP App** (one inline HTML file, no lazy chunks; the library and floor known only from a tool result): bundle the six directories (86.3 KB raw, 21.4 KB gzipped, together) and get the floor a record needs from your server with an app-only helper tool (`_meta.ui.visibility: ["app"]`, one floor per call) that returns the package's `floorplans/<library>/<floor>.json` as it is (at most 59.8 KB raw; a directory and any one of its floors is at most 98,520 characters raw, Shannon's with its third floor, under a 100,000-character tool-result cap), then `el.data = withDrawings(directory, floor)`; or bundle everything (789.2 KB raw, 199.0 KB gzipped) when size doesn't matter. If the floor call fails, `el.data = directory`: the answer is still said in words, on the floor drawn from its places' outlines (a console warning names the module). Sizes are raw text, as a tool result is counted; gzip only matters for the bundle. For servers that are not JavaScript the same data is JSON: `floorplans/index.json`, `floorplans/<library>/directory.json`, `floorplans/<library>/<floor>.json` (npm `@uvalib/web-components/floorplans/shannon/third-floor.json`, file `dist/floorplans/shannon/third-floor.json`; CDN `…/web-components/v1/floorplans/shannon/third-floor.json`), each equal to the module's default export.

## Page structure

Use one `<site-page>` per page. `<uvalib-floorplan>` takes them as `data` or `libraries` (a library picker), or by `library="shannon"` (imported from beside the component on the CDN only, its directory and then each shown floor's drawing; never in an App, which bundles `floorplans/<library>.js`, or to load less its `directory.js` and the floors it shows joined with `withDrawings()`), draws each floor's drawing inline, shows the `availability` a page or App passes in (by LibCal space id, in words), and opens a `call-number`'s floor even when its stack is not marked on the map. It renders the skip link, the header, a single `<main id="main-content">` and the footer around your content, so do not add your own `<main>`, skip link, header or footer. Put content for a band above the footer in an element with `slot="pre-footer"`.

| Attribute on `<site-page>` | Effect |
|---|---|
| `root-link-domain` | Base for header and footer links (default `https://www.library.virginia.edu`) |
| `header-variant="vendor"` | Logo plus Ask a Librarian only, for third-party sites (default `full`) |
| `no-global-styles` | Do not install `base.css` page styles |
| `no-shadow-dom` | Render in light DOM so host CSS owns the styling |
| `no-style` | No component styles (use with `no-shadow-dom` when the host styles everything) |
| `favicon` | Add the Library favicon link (`icons/favicon.ico`) to the `<head>`, unless the page has its own `<link rel="icon">` or is embedded (off by default; see the README's "Favicon") |

Caveat: in light-DOM mode, replacing `<site-page>`'s children wholesale (`innerHTML`, `textContent`) destroys the chrome. Append content, or update a container inside it.

### Sidebar pages

For a sidebar beside the content (a reading page's contents, sub-navigation, related links), use `base.css`'s `.uvalib-sidebar-layout` inside `<site-page>`, not your own grid:

```html
<div class="uvalib-sidebar-layout uvalib-sidebar-layout--sticky">
  <uvalib-contents class="uvalib-sidebar-layout__sidebar">…</uvalib-contents>
  <article class="uvalib-sidebar-layout__main">…</article>
</div>
```

It goes side by side at 913px of its own width (library.virginia.edu's 993px breakpoint less `<site-page>`'s 40px gutters) and stacks below that, in source order: put the contents first so they come first on phones, or the sidebar after the main content for a right-hand sidebar. `--sticky` keeps the sidebar in view only when side by side; `--print-hide-sidebar` leaves it out of print. The sidebar is a `<nav>` (or `<uvalib-contents>`) or an `<aside>`; do not wrap a `<nav>` in `role="navigation"`. Details in the README's "Sidebar layout" section. For a very long contents (hundreds of sections, each its own page), write only the entries near the current one and set `full-href` and `total` on `<uvalib-contents>`: it draws a "Full contents (243 sections)" link after the list and tells screen readers the list is partial (README, "Contents and record metadata").

### Tags without JavaScript

Where the components cannot run (a CMS editor's preview pane, server-rendered markup before scripts load), `base.css`'s `.uvalib-tag-list` and `.uvalib-tag` draw `<uvalib-tag-list>`'s tags: `<ul class="uvalib-tag-list" role="list" aria-labelledby="…">` of `<li><a class="uvalib-tag" href>` (outlined pill) or `<li><span class="uvalib-tag">` (filled chip). Wrap the same list in `<uvalib-tag-list label="…">` and the element upgrades it where its script loads. See the README's [Tag lists](../README.md#tag-lists).

### Git-based CMS editors (Decap CMS)

For a site edited in Decap CMS, link `cms-decap.css` (npm `@uvalib/web-components/cms-decap.css`) in `admin/index.html` for the Library's font, focus ring and accessible colours in the editor, set `logo.src` to the Library logo on static.lib.virginia.edu, and register `tokens.css` and `base.css` as preview styles, writing base.css's no-JavaScript forms (such as the CSS-only tags) in preview templates. The README's [Git-based CMS editors](../README.md#git-based-cms-editors-decap-cms) has a working `admin/index.html` and `config.yml`, and says which parts of Decap can be themed robustly.

### Inside an MCP App (sandboxed frames)

An MCP App (a view an AI assistant shows in the conversation, in a sandboxed iframe with a strict CSP) bundles the components it uses, with `tokens.css` and `base.css`, into one HTML file that loads nothing at run time: copy `examples/mcp-app/vite.config.mjs` (Vite, no plugin to install). Leave out the page chrome (`<site-page>` loads Adobe Fonts and the alerts script; `<site-header>` the dark-mode logo); text is set in the `local()` font fallback. Then:

- **zod jitless first:** `import '@uvalib/web-components/mcp-app/jitless.js'` before the MCP Apps SDK (and anything else using zod), or zod tries eval while the SDK loads and the frame's CSP reports a `securitypolicyviolation` (issue #88). The package's `sideEffects` keeps this bare import; a module of your own doing the same needs its own `sideEffects` entry or a used binding (`import { JITLESS } from './zod-jitless.js'`), since bundlers drop bare imports of side-effect-free files. `connectMcpApp` warns only when zod is still not jitless when it runs; test with `fakeMcpHost` and an empty `host.violations()`.
- **Wiring:** `connectMcpApp(app, { ready: app.connect() })` from `@uvalib/web-components/mcp-app.js` (npm only; pass the SDK's `App`) follows the host's theme, puts its safe-area insets on `<html>` as `--uva-safe-area-*`, routes every link (`app.openLink`; files the App holds to `app.downloadFile` as an MCP embedded resource), says so in a status region when the host refuses (`hostStyles: true | 'check-only'` runs `applyHostStyles` on the host's styles too), and never lets a `javascript:` link run. Returns `disconnect()`, with `disconnect` and `resetLinkStatus` as properties: call `resetLinkStatus()` when the App renders a new record (or pass `resetOnToolResult: true`), so a late refusal of the last record's link is never shown under the new one.
- **Theme:** without the helper, `import { setColorScheme } from '@uvalib/web-components/base.js'` and call `setColorScheme(hostContext.theme)` (`'light'`, `'dark'`, or anything else to follow `prefers-color-scheme`) whenever the host gives its theme. Nothing is stored. Apps keep UVA's colours and font; `<html data-uva-transparent>` with `applyHostStyles(hostContext.styles)` paints no background (as the connector directory asks) in each scheme where UVA's colours meet WCAG AA on the host's backgrounds, and UVA's surface elsewhere (`{ colors: false }` keeps UVA's neutral colours; without it the host's neutral surface, text and border colours are taken where they meet WCAG AA).
- **Data:** `<library-weekly-hours>`, `<site-hours-section>`, `<events-section>` and `<site-alerts>` take the JSON they would have fetched as `data` (the hours elements also a simple `{ libraries: [{ id, name, url, days }] }` shape), with `no-fetch` in the HTML so they never fetch before it arrives; `error` shows the error state and `uvalib-data-request` asks for more (another week, Retry). Wrap the server call in `try`/`catch`, treat a result with `isError` as a failure, and answer the element that asked with `el.supply(e.detail.request, { data })` or `{ error: true }` (`<library-weekly-hours>` gives up by itself after 30 seconds otherwise): it applies the answer only while the element still wants it (`isCurrent(request)`), so a slow answer never replaces the week shown after the visitor paged on or back (issue #89).
- **Frames:** put `data-uva-embedded` on `<html>` when the host sizes the frame to the content (there `<site-page favicon>` adds no icon: the host owns the tab) (base.css drops `body`'s 100vh minimum and holds room for an open `<uvalib-dialog>`, filter drawer panel, lightbox or combobox list); wrap `<library-weekly-hours>` in a `.uvalib-table-scroll` region at 320px. Every link click there fires one cancelable, composed `uvalib-navigate` `{ href, download, source, relative? }` (relative links, the components' and the App's own, resolved against the library site, or `data-uva-link-base`, with `relative: true`): `connectMcpApp` cancels it and asks the host to open `href` or save the file.
- **Narrow frames:** at 320px a long Copy label beside a long value wraps; `<uvalib-copy short-label="Copy" label="Copy call number">` shows "Copy" while the accessible name and the status keep the label (the short label must be part of it, WCAG 2.5.3).
- **Superseded views:** each tool call mounts a new view and the old ones stay live. When a newer one appears, set `inert` on the old view's root (`<main>`) and say so outside it; `<uvalib-confirm>`, `<uvalib-time-slots>`, `<uvalib-tree>` and selectable cards then take no input and fire nothing (an inert `<uvalib-confirm>` also announces nothing).
- **Events to App messages:** selection changes → `app.updateModelContext`; `uvalib-confirm` → `app.callServerTool`, then set `state` (and `app.sendMessage` when the conversation should go on); data requests (`uvalib-data-request`, `uvalib-time-slots-day`, `uvalib-tree-load`) → `app.callServerTool`; links → `connectMcpApp` (or cancel the navigate event and `app.openLink`). A plain yes or no belongs in MCP elicitation, not `<uvalib-confirm>`.
- **Size and payload:** `autoResize: true`, stay within `containerDimensions` (the directory asks for at most 500px inline), pad by `safeAreaInsets` (`--uva-safe-area-*`), one focused view per tool; send compact data (`LibraryInfo[]`, the week shown) rather than raw upstream lists, under the host's result cap (about 150,000 characters).

See the README's "Inside an MCP App (sandboxed frames)" section and the skill's `reference/mcp-apps.md`.

### Choosing several results

For a results page where visitors pick items (to cite, ask about or request), set `selectable` on `<uvalib-card-grid>` and an `item-id` on each card: every card gets a real labelled checkbox, its title becomes an ordinary link (never the whole card), and the grid shows “N selected” with Clear selection and fires `uvalib-selection-change` with the selected ids. For base.css's `.uvalib-result` rows, put `<label class="uvalib-result__select">` round a checkbox first in each row and show the count in `.uvalib-selection-bar`. See the README's "Cards" and "Results list".

## Shadow DOM and light DOM

- Default: shadow DOM, styled by the library.
- `no-shadow-dom`: light DOM. Component styles are in `@layer uvalib` and scoped to the tag, so any host CSS wins. Content added later is moved into `<main>`. The mode is read once, at first connect.
- `no-shadow-dom no-style`: light DOM with no component styles; the host site styles everything. This holds next to a styled light-DOM instance of the same element too: one shared sheet per tag (per document or shadow root) holds a component's look, and it matches only hosts the component marks `data-uvalib-styled-light` (set at first connect, also for `noShadowDom`/`noStyle` set as properties). Layout-only rules that `no-style` keeps (and `hidden`) still apply to every instance. Don't add or remove that attribute yourself; it is set again at each connect. Avoid nesting three light-DOM instances of the same tag in the order styled, unstyled, styled. The unstyled boundary also excludes the innermost instance’s descendants from the shared styles.
- The shared sheets are adopted (`adoptedStyleSheets`). If a page replaces the list, a component's sheet, and any other the library had installed there, is adopted again (after the page's own sheets, never twice) the next time a component connects there. To leave a component unstyled, use `no-style` rather than removing its sheet.

`<site-style no-shadow-dom>` is legacy compatibility markup that installs the tokens and base page styles.

## Tokens and parts

Theme through inherited `--uva-*` custom properties (see `tokens.css`) set on `:root` or an ancestor, and through parts in shadow mode: `site-page::part(header)`, `site-page::part(footer)` and `site-page::part(main)` on a page, or `site-header::part(header)` / `site-footer::part(footer)` for standalone elements. Light mode has no shadow parts; use ordinary selectors. Components read tokens with fallbacks and never set them.

## Reading texts (edition.css)

Link `edition.css` (npm `@uvalib/web-components/edition.css`) and put a TEI text converted to class-annotated HTML in an element with `class="uvalib-edition"`. The classes are the TEI element names: `div` (`div-*`), `head`, `p`, `ab`, `seg-*`, `lb`, `pb` (`pb-n`, `a.pb-image`), `lg`, `l` (`data-n` for line numbers), `sp`, `speaker`, `stage`, `opener`, `closer`, `dateline`, `salute`, `signed`, `postscript`, `epigraph`, `argument`, `trailer`, `byline`, `dedication`, `bibl`, `cit`, `q`, `titlepage`/`titlePage`, `figure`, `figDesc`, `add`, `del`, `sic`, `orig`, `reg`, `corr`, `unclear`, `gap`, `noteref`, `footnotes`, `note` (`note-n`, `note-body`), `note-inline`, `ornament`, `textbreak`, `list`, and `rend-*` (italic, bold, roman, smallcaps, underline, sup, sub, center, right, left, indent, indent2, indent3, no-indent, hang). Rules are zero-specificity (`:where()`), so the site's own CSS wins.

- Prose reflows (`br.lb` hidden; keep whitespace before each `<br class="lb">`, or use `<span class="lb"></span>`). A checkbox `.uvalib-edition__lines` inside or before the edition, or the class `uvalib-edition--lines`, shows the original line breaks; `.uvalib-edition__readings` / `uvalib-edition--readings` shows `title` readings inline. Verse lines always break.
- Additions and deletions are announced ("added: …", "deleted: …"); unclear text shows "[?]", or with `uvalib-edition--unclear-underline` on the edition (or `<body>` in an EPUB) a dotted underline read as "(unclear)". Quotations are upright; epigraphs italic, with italics inside them upright. Notes inside verse lines are boxes flush with the stanza. Page-image links work with `<uvalib-lightbox selector=".uvalib-edition a.pb-image">`. See the README's "Reading texts (edition.css)".
- For EPUB and PDF downloads of the same text: `edition-epub.css` (npm `@uvalib/web-components/edition-epub.css`), generated from edition.css in CSS that reading systems handle (plain selectors, no wrapper needed, fixed light colours, no font or toggles), and `edition-print.css` after it for a PDF (`@page` margins, page numbers, print rules).

## Slides (uvalib-slides)

A talk is a page of its own (no `<site-page>`): link `base.css` and `slides.css`, load `uvalib-slides.js` (npm `@uvalib/web-components/uvalib-slides.js` and `/slides.css`), and put one `<section>` per slide in `<uvalib-slides>`, inside `<main>`. They are their own import: not in the package index or `base.css`, never loaded by `<site-page>`. `<aside class="notes">` is speaker notes. Layouts: `uvalib-slide--title`, `--section`, `--two-column`, `--quote`, `--image`, `--code`, with `uvalib-slide__kicker`, `__lede`, `__footer`, `__credit`, `__logo`. Text-heavy slides: `uvalib-slide__grid` (`--2`…`--6`) of `uvalib-slide__card`, `__callout`, `__steps` (an `<ol>`), `__rules` with `__label`, `__chat` (a chat mock-up), `uvalib-slide--dense` (never under 0.9em of the slide), `__steps--flow` (linked boxes, no numbers), `__stat` and `__count` (numbers), `__labels` (a row of labels) and `uvalib-slide--embed` (an iframe with a `title` and a "(new tab)" link). `base.css`'s `uvalib-visually-hidden` hides a heading or status text from sight only. `theme="light"` or `"navy"`; `effects="stage"` for 3D (impress-style `data-x`… on each slide); `pacer="30m"`; `hosted-url`. Mark interactive demos `data-slides-keys="ignore"`. See the README's "Slides".

- Keys: arrows, Space, Page Up/Down, Home/End; Esc all slides; F full screen; S presenter view (a second window, kept in step); P pacer; ? shortcuts. The hash is the slide's id.
- After the talk: `?view=read` is the link to share (every slide as a page, with a speaker-notes toggle); add the README's one-line `<head>` snippet so that page does not shift before the script runs. `?print=notes` prints a slide a page with its notes.
- Hosting: any static host (GitHub Pages, static.lib.virginia.edu). Pin the CDN version (`/web-components/vX.Y.Z/`), so the deck looks the same at every showing. It can carry `integrity` (see Subresource Integrity above). The `uvalib-presentations` agent skill builds and converts decks.

## Analytics

`<site-analytics matomoid="12" spa>` loads Matomo. It listens on `document` for `site-analytics-pageview`, `site-analytics-search` and `site-analytics-event`; (and the original `uvalib-analytics-*` names); dispatch those events to record data, ideally from a user action. They are queued for Matomo, so events fired before it has loaded are kept. See the README's "Analytics".

## Agent skill

An agent skill that teaches coding agents (Claude Code, Codex, Gemini CLI, GitHub Copilot, Cursor, Grok and others) to use these components correctly ships with the package, as an [Agent Skills](https://agentskills.io) folder.

```sh
npx @uvalib/web-components install-skill                    # this project: .claude/skills and .agents/skills
npx @uvalib/web-components install-skill --global           # ~/.claude/skills and ~/.agents/skills
npx @uvalib/web-components install-skill --agent gemini     # one agent's own folder (.gemini/skills)
npx @uvalib/web-components install-skill --list --agent all # where each agent's copy would go
```

`.agents/skills` is the shared folder of the Agent Skills standard, read by Codex, Gemini CLI, GitHub Copilot, Cursor, Grok and others; Claude Code reads `.claude/skills`. `--agent` takes `agents`, `claude`, `codex`, `gemini`, `copilot`, `cursor`, `grok` or `all`; `--dir <folder>` installs to one folder of your choosing; `--force` replaces an existing copy. The README's [Installing the skill](../README.md#installing-the-skill) has the full table.

The installer defaults to `uvalib-web-components` for projects that use the library. Select `uvalib-web-components-development` for contributions to `uvalib/reusable-web-library` or `uvalib-presentations` for slide decks with `<uvalib-slides>`. Pass a name such as `--skill uvalib-web-components-development`, a comma-separated list, or `--skill all`. Each skill gets its own `installed.json`. Use `--check --skill <names>` to check the selected copies for updates. The update command repeats `--skill` with the same selection.

Or copy or symlink `node_modules/@uvalib/web-components/skills/uvalib-web-components` into a skills folder. Sites that only use script tags can fetch it from `https://unpkg.internal.lib.virginia.edu/web-components/v1/skills/uvalib-web-components/SKILL.md`.

Installed copies are stamped with their version (`installed.json`) and do not update themselves. `npx @uvalib/web-components@latest install-skill --check` (with the options you installed with, such as `--global`) reports when a newer release exists, and `install-skill --force` updates the copies; see [Keeping the skill current](../README.md#keeping-the-skill-current) for a SessionStart hook that runs the check. A symlink into `node_modules` follows the installed package version instead.
