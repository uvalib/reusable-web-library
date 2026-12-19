---
name: uvalib-web-components
description: Use when building or editing UVA Library web pages, sites or MCP App views with @uvalib/web-components, for page chrome (<site-page>, <site-header>, <site-main-nav>, <site-footer>, <site-alerts>, <site-analytics>/<uvalib-analytics>, <site-style>), uvalib-* components (breadcrumbs, cards (selectable), pager, tabs, contents, metadata, citation, copy, chips, tags, results count, filter, filter drawer, dialog, confirm, date range and histogram, combobox, list filter, Leaflet map, floorplan, lightbox, photo grid, image regions, back to top, audio, QR code, tree, time slots, popular times, slides, Pagefind, edition.css (TEI, EPUB/PDF)), the library hours, events and bento-box elements, base.css classes (tables, sidebar layout), or script/link URLs on unpkg.internal.lib.virginia.edu (incl. old /web-components/latest/ or cdn-v URLs). Covers CDN vs npm, version pinning, shadow vs light DOM, --uva-* token theming, MCP App frames, WCAG 2.2 AA testing, component requests via GitHub issues, and a verification checklist.
---

# UVA Library web components

`@uvalib/web-components` provides the UVA Library page chrome as custom elements: `<site-page>` (skip link, header with the library main navigation, one `<main>`, footer), `<site-header>`, `<site-main-nav>` (the main navigation, rendered by the header), `<site-footer>`, `<site-analytics>` (Matomo; also registered as `<uvalib-analytics>`) and `<site-style>` (legacy compatibility), plus `<uvalib-breadcrumbs>` (the breadcrumb trail), `<uvalib-contents>` (sub-navigation or a table of contents), `<uvalib-metadata>` (a record's details, credit, rights and how to cite) and `<uvalib-citation>` (a citation in several formats with Copy citation) and `<uvalib-copy>` (a short value with a Copy button), all in section 2, `<uvalib-card>`, `<uvalib-card-grid>` and `<uvalib-pager>` (cards and paging, section 5), `<uvalib-tabs>` (tabbed panels), `<uvalib-back-to-top>` (a back-to-top button for long pages) and `<site-alerts>` (the live library alerts, which `<site-page>` shows itself). It also ships search-page components, `<uvalib-filter>`, `<uvalib-date-range>` and `<uvalib-date-histogram>`, `<uvalib-chip-group>` for segmented controls, filter chips and suggestion chips, `<uvalib-combobox>`, a text field that suggests values as you type, `<uvalib-list-filter>`, a field that filters a long list on the page as you type, `<uvalib-show-more>`, the first N items of a list or table and Show all, and `<uvalib-filter-drawer>`, the filters as a sidebar or a modal panel on phones, and `<uvalib-dialog>`, a modal dialog for search tips, Cite and short forms, and `<uvalib-confirm>`, a review-and-confirm panel for a booking, hold or registration (the app sets busy, done, failed or unknown; with `items`, several at once, such as renewing three loans, with a result per item, Remove before Confirm and on the items that failed, and Try again for those not done; `retry="failed"` for renewals and holds, so Try again never resends one that may have gone through) (section 6), and three library-hours elements for library.virginia.edu, `<site-hours-section>`, `<library-weekly-hours>` and `<library-hours-setup>`, `<events-section>` for upcoming library events and `<bento-box>` for the library's search results page (section 7), and `pagefind.css` with `<uvalib-pagefind-search>` for a static site's Pagefind search, `edition.css` for reading TEI texts converted to HTML, `<uvalib-audio>` for a recording played by chapter (an audiobook), `<uvalib-qr>` for a QR code styled for the library (an event's page on a slide or poster), `<uvalib-time-slots>` for a booking availability grid (rooms, equipment, appointments; section 7), `<uvalib-popular-times>` for how busy a place usually is by hour for each weekday, with now and a live “busier than usual” (section 7), `<uvalib-loan-status>` for a loan's or hold's status in words (with `loans.js` to word and sort a list), `<uvalib-tree>` for a finding aid's collection, series, boxes and folders as a tree (children on demand, checkboxes for a request list), and `<uvalib-tag-list>`, `<uvalib-results-count>` and `base.css`'s badge, toolbar, empty-state and skeleton classes for results lists (section 6), and `<uvalib-lightbox>`, `<uvalib-photo-grid>` and `<uvalib-image-regions>` for images, `<uvalib-map>` for a map of places over the page's own Leaflet, with a linked list, and `<uvalib-floorplan>` for interactive building floorplans, call-number lookup and step-free directions (section 8). Tag names are stable.

Authority rule: https://www.library.virginia.edu and the UVA Library design system are the source of truth for how the chrome looks and what it says. Do not re-create, copy or restyle the header, footer, logo or links by hand. Use the components, and change appearance only through the theming surface below.

Accessibility rule: everything you build with these components must meet **WCAG 2.2 AA at minimum and aim for AAA** (the Library's web standard; alerts and other critical messages meet AAA). The components are built and tested to that bar; your own markup, CSS and scripts around them must keep it. Test every change with axe-core in Playwright configured to be at least as strict as Lighthouse, with Lighthouse CI, and with a short manual keyboard and screen reader pass: see [reference/accessibility-testing.md](reference/accessibility-testing.md) for the ready-to-use setup. Do not finish a task with known accessibility failures; report anything you could not test.

For the full attribute, slot, part, event and custom-property lists see [reference/components.md](reference/components.md). To update an existing project from old URLs or package names see [reference/migration.md](reference/migration.md). To use the components inside an MCP App (an AI assistant's sandboxed frame: one bundled file, no fetching, the host's theme) see [reference/mcp-apps.md](reference/mcp-apps.md).

## 1. Choose how to load it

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

## 2. Required page structure

- Exactly one `<site-page>` per page, wrapping all page content.
- `<site-page>` renders the one skip link, the header, one `<main id="main-content">` and the footer. Never add your own `<main>`, skip link, `<header>`/`<footer>` site chrome, or `role="main"`. If the page already has them, remove them and keep only the content that was inside `<main>`.
- Sidebars and article content go inside `<site-page>` as ordinary elements (use `<nav aria-label="...">` for navigation, no ARIA menu roles).
- Breadcrumbs: a `<uvalib-breadcrumbs slot="breadcrumbs">` (from `uvalib-breadcrumbs.js`) inside `<site-page>`, never a hand-built trail. Its children are `<a href>` links ending with the current page (`<span>Title</span>`, or `<a href aria-current="page">`); apps can set its `items` property (`[{ label, href? }]`) instead. `<site-page>` places it between the header and `<main>`, outside `<main>`. Outside `<site-page>` it goes first in the content, above the `<h1>`. To return to the search the visitor came from, give that crumb `data-return-from="<search path>"` (it links to the same-origin referrer when it is that path with a query), never an inline script. In a single-page app with history routing, listen for `uvalib-breadcrumbs-navigate` and call `preventDefault()` to route in place (hash links need nothing).
- Cards and paging: a collection or photo is a `<uvalib-card>` (`uvalib-card.js`), inside `<uvalib-card-grid>` (`uvalib-card-grid.js`) when there are several. `href` makes the heading the one link for the whole card: never wrap the card in an `<a>`, and do not put another link, button or other control inside a clickable card. The heading needs an accessible name, or the link is hidden. A card with no `href` may contain its own links, including an `actions` slot row (“Read the story”, “Photos (132)”). Do not put that row in a clickable card: the card link covers it, and the component warns. `media-shape="circle"` draws a person or avatar as a circle and keeps the image alt; the count badge still sits on it. An image needs a real alt, or `alt=""` when the heading already names it. Previous/next sections, numbered pages, or `mode="load-more"` (a Load more button and “Showing N of M”, or “Showing N” with no `total`; with an unknown total add `has-more` and remove it, or set `hasMore = false`, after the last page) are one `<uvalib-pager>` (`uvalib-pager.js`); a second pager on the same page needs its own `label`. base.css holds the pager's space from its attributes before it upgrades: write the titles into `prev-label`/`next-label` in the HTML, and `has-more="false"` on a last Load more page. Load more fires `load-more` (`detail: { page }`, the next page). Call `loaded(firstNew)`, or set `for` to the list id and call `loaded()`, so focus moves to the new item. `<uvalib-tabs>` (`uvalib-tabs.js`) is a tab set: each child with `data-tab` is a panel, or pair `<button slot="tab">` with panels. Arrow keys move, Home and End jump, and `activation="manual"` waits for Enter or Space. `url-param` (or `url-param="hash"`) makes the selected tab linkable and Back restores it. In a single-page app, listen for `uvalib-card-navigate` and `uvalib-pager-navigate` and call `preventDefault()` to route in place. To let visitors choose several results (to cite, ask about or request), set `selectable` on `<uvalib-card-grid>` (or on a card): each card gets a real labelled checkbox (“Select <title>”) and its title becomes an ordinary link, never the whole card; give each card an `item-id`; the grid shows “N selected” with Clear selection and fires `uvalib-selection-change` (`detail.selected`, the ids); `selectedIds` reads or sets it. For `.uvalib-result` rows put `<label class="uvalib-result__select"><input type="checkbox" aria-labelledby="…">` first in the row and show the count in `.uvalib-selection-bar` (a `__count` with `role="status"`).
- Sub-navigation and tables of contents: a `<uvalib-contents>` (from `uvalib-contents.js`) holding one `<ol>`/`<ul>` of `<li><a href>` entries, nested lists for sub-entries (plain text in an `<li>` for a group label), never a hand-built `<nav>` list or `<details>` for it. It is the `<nav>` landmark (named and headed by `label`, default "Contents"; set `heading-level` to fit the outline) and marks the current page (`aria-current="page"`) and in-page section (`"location"`, from the hash) itself: do not add `aria-current` by hand unless the route is not the URL, and then prefer `current="<url>"`. It collapses into a disclosure button at 64rem and below (`collapse-below`), closed until opened. In a sidebar add `sticky` (or, in a `.uvalib-sidebar-layout`, the layout's `--sticky`; never both). For a long document's table of contents without a build-time list, `headings-from="#article"` (with `levels="2-3"`, `min`) builds it from the headings and adds ids; a build-time list (children) is better where possible, since it works without JavaScript. Apps can set `items` (`[{ label, href?, children? }]`); with history routing, cancel `uvalib-contents-navigate` to route in place. For a very long contents (hundreds of sections, each a page), write only the entries near the current one (with their parents) and set `full-href` to the full contents and `total` (its entry count): the component draws "Full contents (243 sections)" after the list and tells screen readers the list is partial; never add that link as a last `<li>`. With the whole list in the page, `window="12"` shows the current entry and 12 either side (a Show all button without `full-href`).
- Record details: a `<uvalib-metadata>` (from `uvalib-metadata.js`) around a plain `<dl>` (`<dt>` label, `<dd>` values; lists such as subjects as a `<ul>` in the `<dd>`). Downloads are `<a href download data-size="184 KB">EPUB</a>`. For credit and rights use its attributes, not your own rows: `creator`, `organization`, `rights` (a rightsstatements.org or Creative Commons URL; it shows the short name), `rights-info` (`https://www.library.virginia.edu/policies/use-of-materials`) and `citation` or `citation-title` (the Special Collections citation "<title>, Albert and Shirley Small Special Collections Library, University of Virginia"), which adds a Copy citation button. A long list (30 participants) gets `list-limit="8"` (or `data-limit` on its `<dd>`), not your own Show more script. Do not add icons from rightsstatements.org or creativecommons.org. With `base.css` linked the page does not move when it upgrades, including `list-limit` (or `data-limit`) from 1 to 12; for a larger limit add the page rule from the README ("No jump on upgrade").
- Citations in several formats (a record's Cite dialog or a "Cite this item" block): a `<uvalib-citation>` (from `uvalib-citation.js`), never a hand-built tab set, select, copy script or toast. Give each format as `<blockquote data-format="MLA">…</blockquote>` (keep `<i>` for titles; nothing else is kept as markup), or set `citations` (`[{ format, text, html? }]`) in an app; never fetch HTML into it. It draws a "Citation format" radio group (not tabs), the selected citation as selectable text, a 44px Copy citation button (plain text plus HTML, so italics survive a paste) with a polite "MLA citation copied" status, and with `ris-href` a Download RIS link; more export links go in `slot="actions"`. `format` picks the default; `remember` keeps the visitor's last choice per site. In a dialog, add `hide-label` when the dialog's heading says "Cite this item". With `base.css` linked the page does not move when it upgrades. For one simple citation in a record's details, `<uvalib-metadata citation="…">` remains the right choice. It reports `format`, `copy` and `download` (the format name only) to analytics itself.
- A short value to copy (a call number, record ID, ISBN, permalink): `<uvalib-copy label="Copy call number">PR6029.R8 N63 1982</uvalib-copy>` (`uvalib-copy.js`), or in a record's details a `<uvalib-metadata>` row with `copy: true` (`items`) or `<dd data-copy>`; never a hand-built copy button, clipboard script or toast. `value` copies something other than the text shown (a permalink's full URL). Name the button for what it copies; in a narrow App frame add `short-label="Copy"` (visible text) and keep `label="Copy call number"` as the name and status (the short label must be part of the label, WCAG 2.5.3). It has a polite status that is always in the page ("Call number copied"), checks the frame's permissions policy before touching the clipboard (no console violation in an MCP App frame without `allow="clipboard-write"`), and otherwise selects the value and says "press Ctrl+C (Command+C on a Mac) to copy it". In an MCP App, request `_meta.ui.permissions.clipboardWrite`.
- Long pages (minutes, finding aids, transcriptions, long result lists): a `<uvalib-back-to-top>` (from `uvalib-back-to-top.js`) last in the content inside `<site-page>`, never a hand-built button and scroll script. It stays hidden (`visibility: hidden`, not a tab stop) until the top 400px (`offset`) scroll away, then floats in the bottom corner; activating it scrolls to the top (smooth unless reduced motion) and moves focus to the page's `<h1>` (or `target`, a selector), adding `tabindex="-1"`. The element keeps 4.75rem of space at the end and the button rests there at the bottom, so it never covers the last lines or the footer: do not add your own padding for it. `label` changes its text. `<site-page>` has no attribute for it. It reports `click` to analytics itself.
- Content for a band above the footer: put an element with `slot="pre-footer"` inside `<site-page>`.
- `no-footer` on `<site-page>` hides the footer (and any pre-footer band). Use it only for tool or app-like pages, such as a full-screen editor, where the site footer does not belong; normal content pages keep the footer.
- A site's own navigation (its home, sections, docs) goes in the header: give `<site-page>` `<a slot="site-links" href="…">` children and a `site-links-label` (see section 5). They replace the library utility links in the header and its Menu popover. Do not add a separate nav row or bar at the top of the content for it. Each must be an `<a href>` with visible text; other children and empty links are ignored with a console warning. Mark the current page with `aria-current="page"`. The `vendor` variant ignores site links: it is for third-party sites that only need the library logo and Ask a Librarian.
- Main navigation: every full header shows the UVA Library main navigation (About, Using the Library, Research & teaching support, Get help) by default, as a row under the logo on wide screens and as accordions at the top of the Menu popover at 992px and below. Keep it on library sites. Do not build your own copy of it, add a second main-navigation bar, or hard-code its links: the component bundles the live menu (maintainers refresh it with `pnpm sync:main-nav`). Turn it off with `no-main-nav` only on sites that are not part of the library website's navigation (for example a standalone app that asks for it); the `vendor` variant never shows it. It is separate from site links: site links replace the utility links, the main navigation stays. To replace the main navigation's links (rare), give `<site-page>` a `<nav slot="main-nav"><ul>…</ul></nav>` child (`<li><a href>` for a link, `<li><span>Group</span><ul><li><a href>…</a></li></ul></li>` for a group; two levels only), or `main-nav-src="https://…/menu.json"` (CORS required; on failure the bundled menu stays and `site-main-nav-error` fires). Precedence: slot, then `main-nav-src`, then the bundle (a standalone `<site-main-nav>` also takes an `items` property, between the slot and `items-src`; `<site-page>` and `<site-header>` have none). It marks the current page itself (`aria-current`) and follows same-document navigations; an app whose route is not its URL sets `main-nav-current` on `<site-page>`. Do not add `aria-current` to its links by hand, and never use ARIA menu roles for it. Exactly one main-navigation landmark is visible at a time (the row above 992px, the accordion in the open Menu popover below). Above 992px it makes the header about 54px taller: do not hard-code the header height in host CSS.
- Alerts: `<site-page>` shows live UVA Library alerts by default placed as in Virgo (a full-bleed header banner at the top of the header, the alert list in a full-bleed `Library alerts` region band between the header and `<main>`, hidden while empty, and regional alerts first in `<main>`), drawn by `<site-alerts>` in library.virginia.edu's look; the data comes from a headless `<uvalib-alerts>` that it loads from the alerts CDN itself. Keep the default (production) on real sites. Use `alerts-env="staging"` only on staging or test deployments, and `alerts-src="https://…/"` only for a custom alerts domain or local development; it wins over `alerts-env`. Never add your own `<site-alerts>`, `<uvalib-alerts>` or alerts `<script>` inside or alongside a `<site-page>`. An app that renders alerts itself (Virgo, headless) sets `no-alerts`; nothing else should. A standalone `<site-header>` loads no alerts.
- Alerts without `<site-page>`: `<site-alerts show="sitewide">` near the top of the page and `<site-alerts show="regional">` where the content starts (from `site-alerts.js`; `show` is `header`, `list`, `regional`, `sitewide` or `all`), inside landmarks (the banner in your `<header>`, the list in a labelled `<section aria-label="Library alerts">`, regional in `<main>`). They share one hidden headless element, created for them. List titles are `<h2>`; set `heading-level` if your page's outline needs another level. A site still using the alerts project's UI (`<uvalib-alerts show="…">` and its script) switches to `<site-alerts show="…">` and drops that script.
- Alerts accessibility is built in (AAA text contrast in light and dark, severity in text as well as icon and colour, a polite status banner, `role="alert"` only for critical alerts, 44px dismiss buttons that move focus to the next alert or `<main>`, forced-colors borders). Do not restyle alert colours or hide the visually hidden severity labels. Theme dark mode through the `--uva-color-alert-*` tokens only, keeping 7:1 text contrast.
- Alerts report to analytics on their own (with an analytics element on the page): a content impression per alert shown per page view ('Library alert', '<severity>: <title>'), and `site-alerts` events `dismiss`, `link-click` (never the URL) and `error` (`alerts-script`). Do not add your own tracking for them.
- If the site sends a Content Security Policy, it must allow the alerts host (production `https://d2q6t6fdv76k7r.cloudfront.net`) in `script-src` and `connect-src`, `wss://*.appsync-realtime-api.us-east-1.amazonaws.com` in `connect-src`, and the hosts of images used in alert bodies in `img-src`. Alert bodies are inserted as HTML, so a page that enforces Trusted Types (`require-trusted-types-for`) cannot show alerts: use `no-alerts` there.
- In light mode the regional `<site-alerts>` is the first child of `<main>`, the banner the first child of the header's `<header>`, and the `section.alerts-list` band (the alert list) sits between `<site-header>` and `<main>`; do not write host CSS like `main > :first-child` or `site-header + *` that assumes your content comes first, and do not restyle the band's full-bleed layout.
- A sub-site's name (Electronic Text Collections, an exhibit or project site): `site-name="…"` on `<site-page>` (and `site-name-href` when its home is not `/`). The header shows it after the logo as a link to the site's home; the logo still links to library.virginia.edu. Never add your own banner, title bar or second logo row for it, and never make it the page's `<h1>` (the page keeps its own). Keep it short (two lines at most on wide screens).
- Buttons, toggles and search boxes in the page's own content: use `base.css`'s classes, never hand-rolled button CSS: `.uvalib-button` (on `<button>` or `<a>`), `--secondary` (outline), `--subtle`, `--small`, `--large`; a toggle is a `.uvalib-button` with `aria-pressed="true|false"` (flip it in script); fields are `.uvalib-input` with a visible `<label>`, and a search box is `<form class="uvalib-search-form" role="search">` holding the label, the field and a `.uvalib-button` submit. They need `base.css` linked (`<site-page>` does not install them); it carries the dark-mode role tokens they read. Disable with `disabled` (or `aria-disabled="true"` while busy); a pressed toggle is filled whatever its variant.
- Messages in the page's own content (a search error, a "keyword results only" notice): `<div class="uvalib-message uvalib-message--error" role="alert">` (`--warning`, `--info`/`--notice`, `--success`), starting with the severity in words in `<strong class="uvalib-message__label">Error:</strong>`; `role="alert"` only for an error caused by what the visitor did, `role="status"` for notices. Never hand-rolled alert boxes, and never a `<site-alerts>` for them. `hidden` hides every `base.css` class (`el.hidden = true`); no `[hidden]` reset is needed.
- Text for screen readers only in the page's own content (the rest of a short link's name, a hidden heading, an empty `role="status"` region): `base.css`'s `.uvalib-visually-hidden`, never a hand-written `.visually-hidden` or `sr-only` rule. Never on something focusable.
- Data tables (holdings, schedules, statistics): `<table class="uvalib-table">` with a `<caption>` (or `aria-labelledby`) and `<th scope="col|row">`; `--striped`, `--compact`, `.uvalib-table__num` for right-aligned numbers. Wide ones go in `<div class="uvalib-table-scroll" role="region" tabindex="0" aria-labelledby="CAPTION-ID">` (scrolls inside itself, never the page). Grouped data (holdings by library) is a heading per group, at the level the page outline needs, then its table. The opt-in stack variant (`.uvalib-table-stack` > `.uvalib-table--stack`, cells with `data-label`) needs explicit ARIA table roles. Never hand-styled or W3.CSS tables, and never a table for layout.
- Sidebar pages (a contents or sub-navigation sidebar beside the text, related links beside an article): `<div class="uvalib-sidebar-layout">` with two children, `class="uvalib-sidebar-layout__sidebar"` and `class="uvalib-sidebar-layout__main"`, never a hand-built grid, W3 columns or media queries. Side by side from 913px of the layout's own width (a container query: the library's 993px breakpoint less `<site-page>`'s gutters), the sidebar a quarter (`clamp(14rem, 25%, 20rem)`, `--uvalib-sidebar-width`) 3.5rem from the content (`--uvalib-sidebar-gap`); stacked below that. Source order is the order everywhere: sidebar first for a reading page's contents (they stack above the text), after the main content for a right-hand sidebar (stacks below); never reorder with CSS. The sidebar is the `<nav>` itself (the class on `<uvalib-contents>` or a `<nav aria-label>`) or an `<aside>` named by its heading; never wrap a `<nav>` in `role="navigation"`. `--sticky` keeps it in view only when side by side (use it or `<uvalib-contents sticky>`, not both); `--print-hide-sidebar` leaves it out of print. Keep `<uvalib-contents>`'s default `collapse-below`.
- Printing: `<site-page>` prints only `<main>` (no header, nav, alerts, breadcrumbs or footer), black on white with underlined links and a "UVA Library — site, URL" line; `print-chrome` keeps the chrome. Do not add print rules for the chrome yourself.
- Favicon: the Library's own favicon (16, 32 and 48px ICO) is at `https://unpkg.internal.lib.virginia.edu/web-components/v1/icons/favicon.ico`. Put `<link rel="icon" href="https://unpkg.internal.lib.virginia.edu/web-components/v1/icons/favicon.ico" sizes="16x16 32x32 48x48" />` in the `<head>` (no `type`), or set `favicon` on `<site-page>`, which adds that link only when the page has no `<link rel="icon">` of its own and is not embedded. Never draw, crop, recolour or convert a Library or University mark into your own icon, SVG, `apple-touch-icon` or manifest icons: none is official yet (ask Library Communications through their ACE request form).
- Third-party or vendor sites that are not library.virginia.edu: `<site-page header-variant="vendor">` (logo plus Ask a Librarian only). Links default to `root-link-domain="https://www.library.virginia.edu"`; set it only for a non-production domain.
- Do not replace a light-mode page's children wholesale (`innerHTML` or `textContent` on `<site-page>`): that destroys the chrome. Append, or update a child container inside it.

## 3. Shadow DOM or light DOM

- Default (shadow DOM): the chrome is encapsulated and styled by the library. Use this unless the host site needs to restyle it.
- `no-shadow-dom`: renders into light DOM. Use it ONLY when the host site's own CSS should own the styling of the chrome (the host stylesheet needs to reach into the header, footer or content). Component styles are installed in `@layer uvalib` and scoped to the tag, so any unlayered host CSS wins. The page-level base rules (`html`, `body`, `*` box-sizing, accessibility; from `<site-page>` or `<site-style>`) are unlayered: they beat a host's unlayered rules of equal specificity and any layered host CSS (such as Tailwind v4 layers). Override with higher specificity or `!important`, or opt out with `no-global-styles` on `<site-page>` or by not using `<site-style>`. Tokens stay layered, so a host `:root { --uva-*: … }` wins. Content added to `<site-page>` later is moved into `<main>`.
- `no-shadow-dom no-style`: light DOM and no component styles at all. Use only when the host site styles everything itself (library.virginia.edu does this).
- Do not add `no-shadow-dom` just to "make it work". The mode is read once at first connect; do not toggle it later.
- `no-global-styles` on `<site-page>` stops it installing `base.css` (html/body font rules). Use it when the host page already sets its own base typography.
- `<site-style no-shadow-dom>` is legacy markup that only installs tokens and base styles. Keep it where it already exists; do not add it to new pages.

## 4. Theming

Theme only through the documented surface, never by reaching into internals:

- Inherited `--uva-*` custom properties (colors such as `--uva-brand-blue`, `--uva-brand-orange`; `--uva-font-family`, `--uva-font-size-base`). Set them on `:root` or an ancestor of `<site-page>`. The full set is in `tokens.css`; per-component ones are in reference/components.md. Prefer the library's values; override only with a stated reason. If you override `--uva-font-family`, keep `"UVA Franklin Fallback"` right after `franklin-gothic-urw`: it is Arial matched to Franklin Gothic's metrics, so text does not rewrap and shift the page when the Adobe Fonts kit arrives.
- `::part()` in shadow mode. On a page, use `site-page::part(header)`, `site-page::part(footer)` and `site-page::part(main)` (`<site-page>` re-exports the header and footer parts; `site-header::part(header)` cannot reach through its shadow root). For a standalone `<site-header>` or `<site-footer>` use `site-header::part(header)` / `site-footer::part(footer)`. In light mode there are no shadow parts; style the elements with ordinary selectors.
- Custom states for runtime state, in shadow and light mode: `uvalib-combobox:state(open)`, `:state(invalid)`, `:state(loading)`; `uvalib-filter-drawer:state(modal)` (phone layout), `:state(open)`; `uvalib-dialog:state(open)`; `uvalib-lightbox:state(open)`; `uvalib-tag-list:state(expanded)`. Style them; never add or watch attributes for that state (there are none) or set it yourself (a page cannot). Browsers without custom states just never match.
- Never pierce shadow roots with JS, depend on internal class names, or use `!important` to fight the chrome.

### Dark mode (opt-in)

- Off by default: pages are always light, whatever the OS or the host's own `color-scheme`. Do not enable it unless the user asks AND the site's own content supports it: the host CSS must read the `--uva-color-*` role tokens (with their light values as fallbacks) or style off `:root[data-uva-color-scheme]`. Iframes and third-party widgets will not follow.
- Turn it on with the boolean `color-scheme-switch` on `<site-page>` (or a standalone `<site-header>`). Nothing else: the header renders the Light / Dark / System control and the reversed logo, and stores the choice per site in `localStorage` (`uvalib-color-scheme`). Do not build a second toggle, a `role=switch`, or set `data-uva-color-scheme` yourself.
- On pages that set `color-scheme-switch`, and only there, add the README's anti-flash snippet as a classic inline `<script>` in `<head>` (not `type=module`), with `tokens.css` and `base.css` linked there too. Copy it exactly; it checks `light-dark()` support. (On a page without the switch the components remove the attribute it sets, after a flash.) Under a CSP, allow it with a hash or nonce, and `img-src https://static.lib.virginia.edu` for the reversed logo.
- Theme with role tokens, never by flipping palette tokens: `--uva-brand-blue` stays navy because it is also a background under white text. With dark mode on, set `--uva-brand-*` or `--uva-color-*` overrides on `:root`; ones scoped lower are ignored for role-token colours.
- With `no-global-styles`, `no-style` or standalone components, link `tokens.css` (it holds the role tokens and the opt-in rules); with `no-style` the host styles everything off `data-uva-color-scheme`.
- Check both schemes: choose Dark in the control (or emulate `prefers-color-scheme: dark` with System) and run axe again.
- Embedded views whose host gives the theme (an MCP App): no switch; call `setColorScheme(theme)` from `@uvalib/web-components/base.js` (`'light'`, `'dark'`, else system). See [reference/mcp-apps.md](reference/mcp-apps.md). They keep UVA's colours and font; `<html data-uva-transparent>` plus `applyHostStyles(ctx.styles)` (same module) paints no background where UVA's colours meet WCAG AA on the host's (the connector directory's transparent page), UVA's surface elsewhere; it also takes the host's neutral colours unless `{ colors: false }`.
- Wire an MCP App with `connectMcpApp(app, { ready: app.connect() })` from `@uvalib/web-components/mcp-app.js` (npm only; pass the SDK's `App`): host theme, `--uva-safe-area-*` insets, every `uvalib-navigate` routed (`openLink`; files to `downloadFile` as an MCP embedded resource), a status message when the host refuses, no `javascript:` links; `resetLinkStatus()` (or `resetOnToolResult: true`) when the App renders a new record, so a late refusal of the last one's link isn't shown under it. Routing by hand: one `document` listener for `uvalib-navigate` `{ href, download, source, relative? }`, cancel it; `downloadRequest(href, download)` builds the `downloadFile` request; never walk `composedPath()` for anchors. Import `@uvalib/web-components/mcp-app/jitless.js` first, before the MCP Apps SDK, or zod's eval attempt is a CSP violation in the frame (issue #88). See [reference/mcp-apps.md](reference/mcp-apps.md).

## 5. Snippets

Plain HTML (CDN, version `v1`):

```html snippet
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Example page</title>
    <link
      rel="stylesheet"
      href="https://unpkg.internal.lib.virginia.edu/web-components/v1/base.css"
    />
    <script
      type="module"
      src="https://unpkg.internal.lib.virginia.edu/web-components/v1/site-page.js"
    ></script>
  </head>
  <body>
    <site-page>
      <h1>Example page</h1>
      <p>Page content goes here. Do not add a second main element.</p>
    </site-page>
  </body>
</html>
```

A site with its own navigation (links replace the library utility links in the header):

```html snippet
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Current exhibits</title>
    <link
      rel="stylesheet"
      href="https://unpkg.internal.lib.virginia.edu/web-components/v1/base.css"
    />
    <script
      type="module"
      src="https://unpkg.internal.lib.virginia.edu/web-components/v1/site-page.js"
    ></script>
  </head>
  <body>
    <site-page site-links-label="Exhibits">
      <a slot="site-links" href="/exhibits/">Home</a>
      <a slot="site-links" href="/exhibits/current/" aria-current="page">Current exhibits</a>
      <a slot="site-links" href="/exhibits/past/">Past exhibits</a>
      <h1>Current exhibits</h1>
      <p>Page content goes here.</p>
    </site-page>
  </body>
</html>
```

A sub-site with its name in the header, its own links, and a search box and a toggle in its content (`base.css` styles the classes):

```html snippet
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Electronic Text Collections</title>
    <link
      rel="stylesheet"
      href="https://unpkg.internal.lib.virginia.edu/web-components/v1/base.css"
    />
    <script
      type="module"
      src="https://unpkg.internal.lib.virginia.edu/web-components/v1/site-page.js"
    ></script>
  </head>
  <body>
    <site-page
      site-name="Electronic Text Collections"
      site-name-href="/"
      site-links-label="Collections"
    >
      <a slot="site-links" href="/collections/">Collections</a>
      <a slot="site-links" href="/search/">Search</a>
      <h1>Electronic Text Collections</h1>
      <form class="uvalib-search-form" role="search" action="/search/">
        <label for="q">Search the texts</label>
        <input class="uvalib-input" id="q" name="q" type="search" />
        <button class="uvalib-button" type="submit">Search</button>
      </form>
      <p>
        <button class="uvalib-button" type="button" aria-pressed="false">
          Show original line breaks
        </button>
      </p>
      <p>
        <a class="uvalib-button uvalib-button--secondary" href="/texts/1/">Previous</a>
        <a class="uvalib-button uvalib-button--secondary" href="/texts/3/">Next</a>
      </p>
    </site-page>
  </body>
</html>
```

More complete pages (host-CSS `no-shadow-dom`, page with a sidebar and its own `<main>`, vendor header, analytics) are in [reference/snippets.md](reference/snippets.md).

11ty (Nunjucks layout). Wrap the layout's content in `<site-page>`; remove the layout's own `<main>`, header and footer markup. With `@uvalib/11ty-template`, its custom-elements plugin adds the script for each known tag in the page and pins the major with the `webComponentsVersion` option (default `"1"`; set an exact version to pin). The plugin option `webComponentsVersion` lands with the monorepo migration (11ty-template change); until then add the script tag yourself:

```njk snippet
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>{{ title }}</title>
    <link rel="stylesheet" href="https://unpkg.internal.lib.virginia.edu/web-components/v1/base.css" />
    <script type="module" src="https://unpkg.internal.lib.virginia.edu/web-components/v1/site-page.js"></script>
  </head>
  <body>
    <site-page>
      {{ content | safe }}
    </site-page>
  </body>
</html>
```

Bundled app (Vite or similar):

```js snippet
// npm i @uvalib/web-components
import '@uvalib/web-components/site-page.js'; // registers site-page, site-header, site-footer
import '@uvalib/web-components/tokens.css'; // optional: tokens for your own CSS
// <site-page> is then used in your HTML or templates exactly as in the plain HTML snippet.
```

Analytics: only when the site needs Matomo, set `<site-page matomo-id="N">`, or add `site-analytics.js` and a `<site-analytics matomoid="N">` (add `downloads="event"`, or `matomo-downloads="event"` on `<site-page>`, when file URLs carry ids: downloads are then counted as `['download', '<extension>']` events without URLs); see the analytics page in [reference/snippets.md](reference/snippets.md). `<uvalib-analytics>` (`uvalib-analytics.js`) is the same element under its original name, for existing markup. It listens on `document` for `uvalib-analytics-*` and `site-analytics-*` events (`event`, `search`, `pageview`, `content`) and queues them for Matomo, so events fired before Matomo loads are kept, and a page never counts twice. A single-page app whose router uses `pushState` or hashes can set `spa="auto"` to have each route change counted (after the new title is set, never twice for one URL); bare `spa` means the app sends its own `uvalib-analytics-pageview` events.

The library's components already report what visitors do with them; do not add tracking for any of it: header utility and site links, logo, skip link, Menu and colour scheme; main-nav menu opens and links; footer links; breadcrumb and contents levels, the contents disclosure, Copy citation, metadata row and `<uvalib-copy>` copies (`row N` or nothing; never the value); `<uvalib-show-more>` Show all and Show fewer (the item count); card clicks and selections (the card's place in its grid, or single), Clear selection; confirm-panel Confirm, Try again and Cancel (with `items`, the item counts and the results' counts); pager next, previous, page numbers and Load more; tab changes (the tab's label); alerts (impressions, dismiss, links, errors); event clicks; See all hours, week changes; filter facets, scopes and See more/less; date-range changes; histogram selections (`<from>–<to>` when both ends are ISO dates, otherwise `other`); bento searches, result and See all clicks, retries; lightbox opens, next, previous and full size (the name is `image N`, never the URL or the caption) and version comparisons (`compare`, the mode and the version's place, never its label); load errors; and tag-list clicks and Show all (`list N`, or the label with `track-label`, and the tag's place; never the tag text); and combobox choices and clears (the field's label and the suggestion's place; never the typed text or the suggestion); and list-filter queries and clears (how many items match; never the typed text); and audio plays, completes, speed, resume and downloads (`chapter N`, never a title or URL); and the QR code's visible link (`link-click`, never the URL); and time-slot bookings, clears and day changes (the view and the minutes; never an item's name, a reason or a time); and popular-times day changes and the table toggle (the day number; never the place's name); and tree opens, closes, checks, links and Clear selection (`level N`, never a label, id or URL); and image-region outline clicks (the list's label and the region's number; never a region's label); and map marker choices and zoom-button presses (the map's label and the place's position or the zoom level; never the place's name, coordinates or URL), and floorplan floor switches, selections, filters, routes (directions and tours) and zooms (fixed names such as `directory` or `tour` and counts/positions only; never the label, search text, call numbers or room names). `<uvalib-photo-grid>` and `<uvalib-results-count>` report nothing. The README's "Analytics" section has the full table.

For the host page's own content, tag the clickable element (or a wrapper) with `data-uvalib-track="category,action[,name[,value]]"` instead of writing a listener, for example `<a href="/spaces" data-uvalib-track="home-page,banner-click,Study spaces">`: the category is your page or widget, the action a fixed kebab-case verb, the name a short fixed label, the value a number. It works inside shadow DOM too. Never put titles, URLs, search text, ids, email addresses, phone numbers or other personal data in events.

A page with its own search UI (not `<bento-box>` or `<uvalib-pagefind-search>`, which report their own) sends site searches with `createSearchTracker()` from `analytics.js` (CDN `…/web-components/v1/analytics.js`, npm `@uvalib/web-components/analytics.js`), never with hand-written timers or `trackSearch` calls: `typed()` for search-as-you-type (sent after a 1 s pause), `settled()` when a submitted search's results arrive, `restored()` for a query from the URL or Back/Forward (not sent), `cancel()` on a clear or an error; always pass the result `count` (0 included) and a fixed `category`. It never sends the same search twice in a row; see the README's "Analytics".

To test a site's pages in Playwright, use `@uvalib/web-components/testing` (npm, dev dependency) rather than copying setup: `strictAxe(page)` with `formatViolations` for accessibility (see [reference/accessibility-testing.md](reference/accessibility-testing.md)), and `stubMatomo(page, { siteId })` with `matomoQueue(page)` to check page views, site searches and events without reaching Matomo.

To opt out: `no-analytics` on an element (or any ancestor) silences it and everything inside; `<html data-uvalib-analytics="off">` turns analytics off for the whole page (no Matomo, no page view, no events). Browsers that send Do Not Track or Global Privacy Control get no Matomo at all, with nothing to configure.

A page with a breadcrumb trail (between the header and `<main>`):

```html snippet
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Writing &amp; publication</title>
    <link
      rel="stylesheet"
      href="https://unpkg.internal.lib.virginia.edu/web-components/v1/base.css"
    />
    <script
      type="module"
      src="https://unpkg.internal.lib.virginia.edu/web-components/v1/site-page.js"
    ></script>
    <script
      type="module"
      src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-breadcrumbs.js"
    ></script>
  </head>
  <body>
    <site-page>
      <uvalib-breadcrumbs slot="breadcrumbs">
        <a href="/">Home</a>
        <a href="/research-and-teaching">Research &amp; teaching support</a>
        <span>Writing &amp; publication</span>
      </uvalib-breadcrumbs>
      <h1>Writing &amp; publication</h1>
      <p>Page content goes here.</p>
    </site-page>
  </body>
</html>
```

A collection grid, a photo card and previous/next sections. The card's `href` is the only link; the image alt is not the heading. Load `uvalib-card.js`, `uvalib-card-grid.js` and `uvalib-pager.js` as well as `site-page.js`.

```html snippet
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Collections</title>
    <link
      rel="stylesheet"
      href="https://unpkg.internal.lib.virginia.edu/web-components/v1/base.css"
    />
    <script
      type="module"
      src="https://unpkg.internal.lib.virginia.edu/web-components/v1/site-page.js"
    ></script>
    <script
      type="module"
      src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-card.js"
    ></script>
    <script
      type="module"
      src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-card-grid.js"
    ></script>
    <script
      type="module"
      src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-pager.js"
    ></script>
  </head>
  <body>
    <site-page>
      <h1>Collections</h1>
      <uvalib-card-grid>
        <uvalib-card href="#early-american-fiction">
          <span slot="heading">Early American Fiction</span>
          128 texts
        </uvalib-card>
        <uvalib-card href="#rotunda">
          <img
            slot="media"
            alt="The Rotunda and Lawn, about 1910"
            src="https://iiif.lib.virginia.edu/iiif/uva-lib:1043731/full/!800,600/0/default.jpg"
            width="5820"
            height="4668"
          />
          <span slot="badge">13 photos</span>
          <span slot="heading">Rotunda</span>
          <time slot="meta" datetime="1910">1910</time>
          <span slot="chip">Architecture</span>
          The west colonnade after the annex fire.
        </uvalib-card>
      </uvalib-card-grid>
      <uvalib-pager
        prev-href="#the-opening"
        prev-label="The opening"
        next-href="#what-follows"
        next-label="What follows"
      ></uvalib-pager>
    </site-page>
  </body>
</html>
```

A record page with its metadata and a contents sidebar (the sidebar is an ordinary element inside `<site-page>`):

```html snippet
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>The actress of Padua, and other tales</title>
    <link
      rel="stylesheet"
      href="https://unpkg.internal.lib.virginia.edu/web-components/v1/base.css"
    />
    <script
      type="module"
      src="https://unpkg.internal.lib.virginia.edu/web-components/v1/site-page.js"
    ></script>
    <script
      type="module"
      src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-contents.js"
    ></script>
    <script
      type="module"
      src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-metadata.js"
    ></script>
    <style>
      .reader {
        display: grid;
        gap: 2rem;
      }
      @media (width > 64rem) {
        .reader {
          grid-template-columns: 18rem minmax(0, 1fr);
        }
      }
    </style>
  </head>
  <body>
    <site-page>
      <h1>The actress of Padua, and other tales</h1>
      <uvalib-metadata
        creator="Smith, Richard Penn"
        rights="http://rightsstatements.org/vocab/NoC-US/1.0/"
        rights-info="https://www.library.virginia.edu/policies/use-of-materials"
        citation-title="The actress of Padua, and other tales"
      >
        <dl>
          <dt>Date</dt>
          <dd>1836</dd>
          <dt>Subjects</dt>
          <dd>
            <ul>
              <li>Short stories</li>
              <li>American literature -- 19th century</li>
            </ul>
          </dd>
          <dt>Download</dt>
          <dd><a href="eaf375v1.epub" download data-size="184 KB">EPUB</a></dd>
        </dl>
      </uvalib-metadata>
      <div class="reader">
        <uvalib-contents sticky>
          <ol>
            <li><a href="#preface">Preface</a></li>
            <li>
              <a href="#padua">The actress of Padua</a>
              <ol>
                <li><a href="#part-1">Part I. The Key</a></li>
              </ol>
            </li>
          </ol>
        </uvalib-contents>
        <article>
          <h2 id="preface">Preface</h2>
          <p>Text goes here.</p>
        </article>
      </div>
    </site-page>
  </body>
</html>
```

## 6. Search facets

For a search results page that needs a checkbox facet, a date-range picker or date counts as bars, use `<uvalib-filter>`, `<uvalib-date-range>` and `<uvalib-date-histogram>` instead of hand-built fieldsets, sliders and charts. They are not page chrome: use them inside `<site-page>` alongside your own results, and load each from its own script (`uvalib-filter.js`, `uvalib-date-range.js`, `uvalib-date-histogram.js`; npm: `@uvalib/web-components/uvalib-filter.js`).

- `<uvalib-filter>`: set `filter` (`{ name, title, position, buckets: [{ key, doc_count, selected }] }`), `value` (selected keys), and optionally `scopes` (`[{ value, label }]` chips), `scopeValue` and `scopesLabel`. `limit="5"` shows five buckets with See more / See less. Events: `filter-change` (`detail: { name, value }`) and `scope-change` (`detail: { value }`). For a facet group (Virgo-style Subject, Format…) use its opt-in attributes, never a hand-built accordion, filter box or sort menu: `collapsible` (caret disclosure, `collapsed`, `heading-level`; shows "2 selected" while closed; fires `toggle` `{ open }`), `searchable` (`search-label`, `unit`; checked values stay pinned), `sortable` (`sort="count|name"`; fires `sort` `{ sort }`), `clearable`, `apply-button` (staged changes, one `filter-change` per Apply) and `match="any|all"` (helper text only).
- `<uvalib-date-range>`: `min` and `max` (`YYYY-MM-DD`) are required; without them nothing renders and a console warning is logged. Set `value` to `[start, end]`; `label` renames the legend. Events: `date-range-change` (`detail: { value: [start, end] }`) for a visitor's change; `uvalib-date-range-value` (same detail) for any change, script sets included.
- `<uvalib-date-histogram>`: set `items` (`[{ date: 'YYYY' | 'YYYY-MM', count }]`) or a child `<table>` (two columns, date and count, or a year-by-month grid). The table is the no-JS fallback and stays available; "Show as table" shows the same counts. `granularity` is `month` (bars grouped by year), `year`, `decade` (for a long span, e.g. 1817–2026: "1810s: 22 meetings", choosing one selects `1810/1819`) or `auto` (months up to 3 years, years up to 30, then decades). `unit` (default `items`) names each bar, for example "October 2015: 5,311 photos". Arrow keys move between bars; Enter or Space selects. `selected` is one bucket or a range (`2015-10` or `2015-10/2016-03`). A choice fires `select` (`detail: { from, to }` as ISO dates). `range-for` names a `<uvalib-date-range>`: a bar sets its `value`, and any change to the range's value, from its controls or set in script (Clear, Back/Forward, a restored URL), highlights the bars it covers (the range fires `uvalib-date-range-value` for every change). On (re)connect a range value that holds a selection wins over `selected`. Setting `selected` in script updates that date range and does not fire `select`. A value equal to that range's own `min` and `max` selects nothing. `scale="log"` sizes bars by log(count + 1). On a narrow screen month rows scroll inside the chart ("Scroll sideways to see more."); year bars wrap. `variant="strip"` is a non-interactive per-year row (`role="img"`) for a card. A date that is not a bucket at that granularity is a chip. Analytics: one `select` named `<from>–<to>` when both ends are ISO dates, otherwise `other`; nothing when the selection is cleared, set in script, or restored from a date range.
- A search page's form and facets on phones: wrap them in one `<uvalib-filter-drawer>` (`uvalib-filter-drawer.js`), never a hand-built off-canvas panel, `role="dialog"` div or focus-return script. Above `breakpoint` (default `48rem`) the children are a plain sidebar (lay out the column yourself); at and below it a "Search and filters" button (`label`) opens them in a native modal `<dialog>` with a heading and a Close button that takes focus; Escape, Close and the backdrop close it and focus returns to the button. The rest of the page, `<site-page>`'s header included, is inert while it is open: do not add `inert` or focus-trapping code. Inert regions are not announced, so list the ids of the results count and status notices outside it in `live` (`live="results-count status"`) and it repeats their announcements inside the panel. Set `count` to the number of filters set (shown on the button). The children are moved, never re-created, so form state and filter state survive; call `close()` after running a search if you want the results shown. base.css holds the button's place on phones before it upgrades; with your own `breakpoint`, copy the README's `:not(:defined)` rule for that width. It reports `open` and `close` (the label) to analytics itself.
- Any modal (search tips, "Help me search", Cite, a sign-in prompt, a request or email form): one `<uvalib-dialog id="…" label="…">` (`uvalib-dialog.js`) around the content, never a hand-built modal, `role="dialog"` div, PrimeVue `<Dialog>` or other framework dialog, focus trap or focus-return script. Open it with `<button type="button" data-uvalib-dialog="<id>">` anywhere in the page (works for buttons rendered later), or `show()` / `open`; close with `close(returnValue)`. `label` is the visible heading and the name (`heading-level`, default 2). Focus goes to the content's `[autofocus]` element (put it on a form's first field) or else the heading, and returns to the opener on every close (or `return-focus`). Escape and Close always close it; the backdrop too unless `persistent`. Use `<form method="dialog">` (Cancel: `value="cancel" formnovalidate`) and read `uvalib-dialog-close`'s `detail.returnValue`. In forms: "required" in words in `.uvalib-required`, help in `.uvalib-help` tied with `aria-describedby`, errors in a `.uvalib-message--error` `role="alert"` summary plus `aria-invalid` and per-field text, a copy/sent confirmation in a `.uvalib-message--success` `role="status"` (never a toast), and links that open a new tab say so. `size="small|medium|large"` (30/40/60rem). Keep the default shadow mode with Vue or React (children are slotted, never moved). It reports `open` and `close` (the label) to analytics itself.
- The filter and the date range are controlled: update `value` / `scopeValue` from your own state after each event, and re-run your search.
- Do not hard-code ids on the filter's or date range's inner inputs; ids are unique per instance and the markup is internal.

```html snippet
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Search facets</title>
    <link
      rel="stylesheet"
      href="https://unpkg.internal.lib.virginia.edu/web-components/v1/base.css"
    />
    <script
      type="module"
      src="https://unpkg.internal.lib.virginia.edu/web-components/v1/site-page.js"
    ></script>
    <script
      type="module"
      src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-filter.js"
    ></script>
    <script
      type="module"
      src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-date-range.js"
    ></script>
  </head>
  <body>
    <site-page>
      <h1>Search facets</h1>
      <uvalib-filter id="type" limit="5"></uvalib-filter>
      <uvalib-date-range id="dates" min="1819-01-01" max="2026-12-31"></uvalib-date-range>
    </site-page>
    <script type="module">
      const type = document.querySelector('#type');
      type.filter = {
        name: 'type',
        title: 'Type',
        position: 0,
        buckets: [
          { key: 'Minutes', doc_count: 12, selected: false },
          { key: 'Reports', doc_count: 7, selected: false },
        ],
      };
      type.addEventListener('filter-change', (e) => {
        type.value = e.detail.value; // controlled: you own the selection state
      });
      document.querySelector('#dates').addEventListener('date-range-change', (e) => {
        console.log(e.detail.value); // [start, end] as YYYY-MM-DD
      });
    </script>
  </body>
</html>
```

### Chips

A year rail, a category filter, a sort or view toggle, or "Try:" suggestions are one `<uvalib-chip-group>` (`uvalib-chip-group.js`), never hand-built pill buttons or a `role="tablist"` (it is not tabs).

- `label` (required) names the group. `mode="single"` (default): one value, radios drawn as chips; arrow keys select. `mode="multi"`: toggles with `aria-pressed`, `value` an array. `mode="links"`: `<a href>` children (or buttons) that fire `select`, with no selected state.
- Chips are children (`<button value="2005" data-count="213">2005</button>`, `<a href>` for links) or the `items` property (`[{ value, label, count?, href?, disabled?, swatch? }]`); `data-swatch="#e57200"`/`swatch` adds a decorative colour square, so the chips can be a chart's or map's key (the label stays the name). Counts go in `data-count`/`count`, not in the label text; `count-label` is the word read after them ("2005, 213 shoots").
- Listen for `change` (`detail: { value }`); setting `value` from your state fires nothing. In a single-page app cancel `select` to route a link chip in place.
- `segmented` for a short sort or view toggle (one row), `scroll` for a long rail such as years (one scrolling row). A hint about the choice goes in `description="…"` (shown under the chips and read with the group), not in a paragraph beside it. `url-param="year"` keeps the value in the address and follows Back and Forward (then `change` has `restored: true`).
- It reports `change` (`<label>: <chip label>`, with the count) and `select` (the label only) to analytics itself: do not add your own tracking.

```html snippet
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Browse by year</title>
    <link
      rel="stylesheet"
      href="https://unpkg.internal.lib.virginia.edu/web-components/v1/base.css"
    />
    <script
      type="module"
      src="https://unpkg.internal.lib.virginia.edu/web-components/v1/site-page.js"
    ></script>
    <script
      type="module"
      src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-chip-group.js"
    ></script>
  </head>
  <body>
    <site-page>
      <h1>Browse by year</h1>
      <uvalib-chip-group id="years" label="Year" count-label="shoots" value="" scroll>
        <button value="" data-count="3694">All Years</button>
        <button value="2004" data-count="213">2004</button>
        <button value="2005" data-count="461">2005</button>
      </uvalib-chip-group>
      <uvalib-chip-group label="Sort by" segmented value="photos">
        <button value="photos">Most photos</button>
        <button value="date">Date</button>
      </uvalib-chip-group>
    </site-page>
    <script type="module">
      document.querySelector('#years').addEventListener('change', (e) => {
        console.log(e.detail.value); // re-run your search for that year
      });
    </script>
  </body>
</html>
```

### Combobox

A person, place or subject picker, or any text field that suggests values as you type, is one `<uvalib-combobox>` (`uvalib-combobox.js`), never a hand-built ARIA combobox or a bare `<datalist>` restyled with `.uvalib-input`.

- `label` (required) is the visible label; `description` a hint read with the field; `name` makes it a form field (it submits the chosen suggestion's `value`, else the typed text, and resets with the form). `required` and `must-choose` (only a suggestion is valid) validate like an input.
- Suggestions: the `items` property (`[{ value, label?, description?, disabled? }]` or strings; 16,000 is fine, `max-results` caps what is shown), `<option>` children (in a `<datalist>` or directly), or `src="/api/people?q={q}"` (debounced, stale requests aborted; `transform` maps a response that is not an array). Matching ignores case and accents.
- Listen for `change` (`detail: { value, item }`, the committed text and the chosen object or null) and `select` (`detail: { item }`). Free text is kept unless the visitor chooses. Set `selected` or `value` to show a value; that fires nothing.
- Keys follow the APG example (Down/Up open and move, Enter chooses without submitting, Escape closes then clears); do not add your own key handlers. It announces the count itself and has its own clear button.
- For no-JavaScript visitors, put `<input name list aria-label>` and its `<datalist>` inside: base.css shows the label and the field before the script runs.
- It reports `select` (the label and position) and `clear` to analytics itself, never what was typed: do not add your own tracking.

### List filter

A field that narrows a long list already on the page (a collection's texts, a directory, a table of databases) is one `<uvalib-list-filter>` (`uvalib-list-filter.js`), never your own `input` listener that toggles `hidden`.

- `for="list-id"` names the list: its children are the items (`ul`/`ol`, a `dl` of `div` rows, a card grid; a `<table>`'s body rows). Or `selector` for the items. Put the words to match in `data-filter-text` on each item when its text is not enough (title, author, date); otherwise its text is used. Every typed word must match, in any order, ignoring case and accents.
- `label` (default "Filter"; `hide-label` when a heading says it), `placeholder`, `noun`/`singular` ("Showing 12 of 473 texts"). It has its own 44px Clear button, Escape, a polite count announced after typing settles, and a "No texts match …" message: do not add your own live region or empty-state text.
- Headed groups: wrap each heading and its list in an element with `data-filter-group` and use `selector` for the items; empty groups hide.
- `query-param` (bare: `?filter=`) keeps the filter in the URL. `results-count="id"` drives a `<uvalib-results-count total="473" noun="texts">` placed elsewhere instead of its own count.
- Listen for `uvalib-list-filter-change` (`detail: { query, shown, total }`). After changing an item's text in script call `refresh()`.
- With `base.css` linked nothing moves when it upgrades, and the whole list shows without the script. It reports `filter` (the match count) and `clear` itself, never the typed text.

### Show more

A long list or table on the page shown as its first few items and a "Show all 24 sign-ins" button (an activity log, connections, holdings) is one `<uvalib-show-more>` around your own `<ul>`, `<ol>` or `<table>` (`uvalib-show-more.js`), never your own script that toggles items or a CSS `nth-child` trick.

- `<uvalib-show-more limit="5" noun="sign-ins"><ul>…</ul></uvalib-show-more>`. The items are the `<li>` children, or a table's body rows (all `<tbody>`s; the header stays). With `limit` + 1 items or fewer there is no button. `noun` is plural.
- It only sets `hidden` (strict CSP is fine) and every item shows without JavaScript; keep the list's styles your own. Items the page hid are not counted. Never wrap a list that `<uvalib-list-filter>` also filters (both set `hidden`). The button has `aria-expanded`/`aria-controls`, moves focus to the first new item and back on Show fewer, and announces "Showing all 24 sign-ins" itself: do not add a live region, focus code or a second toggle.
- A server that renders only the short list: `href="?activity=all" total="212"` makes the button a plain link, and a child `<a data-show-more-fallback href="?activity=all">` is the no-JavaScript link it hides. `expanded` (reflected) starts it open. Items added or removed later are recounted.
- Listen for `uvalib-show-more-toggle` (`detail: { expanded }`). It reports `show-all`/`show-fewer` with the item count itself, never the noun or the items.
- Items hide when the script runs, so load it early (a module script in the `<head>`) to keep content below from moving.

### Static-site search (Pagefind)

For sensitive collections use `analytics-count-only query-param=""` and omit `filter-params` and `filter-flags`. For no component reporting use `no-analytics` with the same URL controls. Page views can still include query strings already present in the URL. Treat script origins as deployment configuration. The document root accepts `data-uvalib-pagefind-origins="self"` or a space-separated list of exact origins, including every merged index. Strict Trusted Types requires a compatible preloaded UI. Pagefind 1.5.2's stock renderer uses HTML string assignments.

A static site (11ty, Jekyll, a generated collection) that searches with [Pagefind](https://pagefind.app) keeps Pagefind's own index and `pagefind-ui.js`, and gets the library look and the accessibility fixes from this package:

- Link `pagefind.css` (npm: `@uvalib/web-components/pagefind.css`) **instead of** Pagefind's `pagefind-ui.css`; never both (the stock rules out-rank the theme's). It styles Pagefind's default UI (`.pagefind-ui__*`): the field and Clear like `.uvalib-input`, the filters like `<uvalib-filter>`, link-coloured result titles, the library `<mark>`, Load more as a `.uvalib-button`, with dark mode and forced colors. Pagefind's `--pagefind-ui-*` properties still work for small changes.
- Use `<uvalib-pagefind-search>` (from `uvalib-pagefind-search.js`) rather than `new PagefindUI(...)`: it loads `<bundle-path>pagefind-ui.js` from the site's bundle and adds what CSS cannot: a visible label (the stock field has only a title), a polite result-count status (the stock message is not announced), focus that stays in the field after Clear and Escape and moves to the first new result after Load more, `?q=` read and written (`query-param`), Pagefind filters read from and written to the URL (`filter-params`), and analytics (`trackSearch(…, 'Pagefind', count)` once results settle, and `filter-change` events). Do not add your own `?q=` or `triggerFilters` URL script or live region.
- Attributes: `bundle-path` (default `/pagefind/`), `merge-index` (JSON array, for sharded indexes), `page-size` (10), `show-sub-results`, `show-images`, `excerpt-length`, `placeholder`, `label`, `label-hidden`, `translations` and `options` (JSON), `query-param` (default `q`) and `filter-params` (space-separated filter names, such as `collection author`: `?collection=Manuscripts` lands with that filter checked and its group open, applied with `?q=` as one search; repeated parameters check several values; values the index lacks are ignored; checkbox changes are written back), `filter-flags` (one-value "has X" filters linked as `?audiobook=1`: the parameter with any value but `0`/`false`/`no`/`off` checks the filter's one value, whatever the index calls it, and checking writes `=1`; it need not be in `filter-params` too; do not rewrite such URLs with your own script), `searching` and `no-skeleton`. A search page opened with `?q=` must hold still while results load (CLS): add `searching` when the URL has a query, before any script runs, with one line after the element (`<script>if (new URLSearchParams(location.search).get('q')) document.querySelector('uvalib-pagefind-search').setAttribute('searching', '')</script>`, or server-side); `pagefind.css` then holds a window's height and draws placeholder results from first paint until the results load, and the element keeps the footer below the fold until the visitor uses the search. Do not add your own `min-height` hold. For a "Search this collection" link, use `filter-params` and link to `/search/?collection=…`; `el.ready.then((ui) => ui.triggerFilters(…))` is for filters set from your own script.

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Search · Electronic Text Collections · UVA Library</title>
    <link
      rel="stylesheet"
      href="https://unpkg.internal.lib.virginia.edu/web-components/v1/base.css"
    />
    <link
      rel="stylesheet"
      href="https://unpkg.internal.lib.virginia.edu/web-components/v1/pagefind.css"
    />
    <script
      type="module"
      src="https://unpkg.internal.lib.virginia.edu/web-components/v1/site-page.js"
    ></script>
    <script
      type="module"
      src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-pagefind-search.js"
    ></script>
  </head>
  <body>
    <site-page site-name="Electronic Text Collections">
      <h1>Search</h1>
      <uvalib-pagefind-search
        bundle-path="/pagefind/s0/"
        merge-index='[{"bundlePath": "/pagefind/s1/"}, {"bundlePath": "/pagefind/s2/"}]'
        placeholder="Search all texts"
        show-sub-results
        excerpt-length="30"
        filter-params="collection"
      ></uvalib-pagefind-search>
    </site-page>
  </body>
</html>
```

### Git-based CMS editors (Decap CMS)

For a static site edited in Decap CMS (or a similar Git-based editor), follow the README's "Git-based CMS editors" section; do not hand-style Decap or copy a logo.

- `admin/index.html`: the Typekit kit and `cms-decap.css` (CDN `…/web-components/v1/cms-decap.css`, npm `@uvalib/web-components/cms-decap.css`) in `<head>`; Decap's script (a pinned version) in `<body>`. The stylesheet gives the editor the Library font, the orange-and-navy focus ring, an underlined current link, AA text, navy main buttons and the Library's dark alert colours for notifications. Its button and grey-text rules use Decap's undocumented component names: after a Decap upgrade, check the editor.
- Sign-in logo: `logo: { src: https://static.lib.virginia.edu/files/downloads/LibraryLogos/UVALIB_primary_color_web.png }` in `config.yml` (the primary horizontal logo, unaltered; `UVALIB_primary_color_white_web.png` only on a blue background).
- Preview pane: `CMS.registerPreviewStyle` the Typekit kit, `tokens.css` and `base.css`, then the site's CSS. The components are not defined in the preview frame: a preview template writes base.css's no-JavaScript forms (`ul.uvalib-tag-list` of `.uvalib-tag`, `.uvalib-message`, `.uvalib-table`…). To run one there, add its module to the template's `this.props.document` and wrap the same markup in the element (default shadow mode).

### Reading texts (edition.css)

For a TEI text converted to class-annotated HTML (the class is the TEI element name, as in ETC, TEI Boilerplate and most converters), link `edition.css` (npm `@uvalib/web-components/edition.css`) and put the text in `<div class="uvalib-edition" lang="…">`. Do not copy a facsimile's serif or write your own reading CSS: the rules are zero-specificity (`:where()`), so override only what the site needs.

- Classes: `div`/`div-*`, `head`, `p`, `ab`, `seg-*`, `lb`, `pb` (`pb-n`, `a.pb-image`), `lg`, `l` (`data-n`), `sp`, `speaker`, `stage`, `opener`, `closer`, `dateline`, `salute`, `signed`, `postscript`, `epigraph`, `argument`, `trailer`, `byline`, `bibl`, `cit`, `figure`, `figDesc`, `add`, `del`, `sic`, `orig`, `reg`, `unclear`, `gap`, `noteref`, `footnotes`, `note`, `note-inline`, `ornament`, `textbreak`, `titlepage`/`titlePage`, `list`, `rend-*` (italic, smallcaps, center, right, indent, indent2, indent3, hang, underline…).
- Keep whitespace before each `<br class="lb">` (CSS cannot space a `<br>`), or write `<span class="lb"></span>`. Line breaks: a `<label class="uvalib-edition__lines"><input type="checkbox"> Show original line breaks</label>` before or inside the edition (or the class `uvalib-edition--lines`); readings in `title`: `.uvalib-edition__readings` (a title alone is hover-only).
- Additions and deletions are announced by generated text; do not add your own. Many unclear readings: `uvalib-edition--unclear-underline` on the edition (or `<body>` in an EPUB) gives a dotted underline, read as "(unclear)", instead of "[?]". Quotations are upright and epigraphs italic (don't restyle them); notes inside verse lines need no site CSS. Page images: `<uvalib-lightbox selector=".uvalib-edition a.pb-image">`. README: "Reading texts (edition.css)".
- EPUB and PDF downloads of the same text: link `edition-epub.css` in each EPUB content document (copy it into the EPUB; no `.uvalib-edition` wrapper needed), and `edition-epub.css` then `edition-print.css` (page margins and numbers, print rules) in the HTML a PDF is printed from. Generated from edition.css, same classes and look, in CSS reading systems handle; don't keep a hand-made download stylesheet. No toggles there (prose reflows).

### Audio by chapter

An audiobook's chapters or an oral history's sessions are one `<uvalib-audio>` (`uvalib-audio.js`) around a plain list of links to the files, never a native `<audio controls>` per chapter or your own player.

```html
<uvalib-audio
  label="Alice’s Adventures in Wonderland"
  download-href="alice.m4b"
  download-label="Download the whole book"
  download-size="161234567"
>
  <ol>
    <li>
      <a href="ch01.mp3" data-duration="12:31">1. Down the Rabbit-Hole</a>
      <a href="../text.html#ch1">Read the text</a>
    </li>
    <li data-download data-size="9800000">
      <a href="ch02.mp3" data-duration="10:02">2. The Pool of Tears</a>
    </li>
  </ol>
</uvalib-audio>
```

- The first link in each item is the chapter (`data-duration` as `12:31`, `1:02:03` or seconds); other links stay links. `data-download` (+ `data-size`) on an item adds that chapter's download.
- It draws a Play button per chapter, `aria-current` and "Now playing", one player (Back 15 s, Play/Pause, Forward 30 s, a position slider, the time, a speed select 0.75–2×) and one polite status: do not add controls, live regions or keyboard shortcuts of your own. Nothing preloads or autoplays; `continuous` plays on to the next chapter.
- It remembers the chapter, position and speed per page in localStorage and offers "Resume … at 12:30" (`storage-key` when a page has two recordings; `no-resume` to turn it off).
- A cast or credits table goes after it as a `.uvalib-table`. With `base.css` the player's space is held. It reports its own analytics by chapter number. README: "Audio by chapter".

### QR codes

A QR code for a link (an event's page on a slide, a poster, a room sign) is `<uvalib-qr>` (`uvalib-qr.js`), never a QR image from an online generator, `<lean-qr>` or a hand-drawn canvas.

```html
<uvalib-qr
  value="https://scholarslab.lib.virginia.edu/events/mapping-the-book-trade/"
  show-link
></uvalib-qr>
```

- It is an inline `<svg role="img">` named "QR code for scholarslab.lib.virginia.edu/events/mapping-the-book-trade" (`label` to name it yourself): UVA navy modules on a white tile with the quiet zone, rounded eyes and a thin orange frame. `variant="plain"` is a square black code with no frame. `size` (pixels or a CSS length, default 10rem) or `--uvalib-qr-size`; `error-correction` L/M/Q/H (default M).
- The image is not a link and must not be wrapped in one: `show-link` (or `link-label="…"`) adds the address under it as a real link for people who cannot scan. Give each code's link different text when there are several.
- No logo by default, and never a University or Library logo you have not been cleared to use: the marks may not be boxed or cut apart. With approved artwork, `logo-src` and `logo-alt` clear the centre (`logo-size`, default 20% of the side, at most 31%) and use level H.
- Do not invert it or recolour it light for dark mode: it stays dark on white in dark mode and forced colors, and prints without the frame. `toSvgString()`, `toDataURL()` and `download('name.svg')` give the code for print. With `base.css` its square is held. README: "QR codes".

### Finding aids and other trees

A hierarchy of records (a finding aid's collection, series, boxes and folders; nested collections) is `<uvalib-tree>` (`uvalib-tree.js`), never a hand-built `role="tree"`, nested `<details>` or a jQuery tree plugin.

```html
<uvalib-tree label="Papers of the Carr family" checkboxes noun="folders" singular="folder">
  <ul>
    <li data-id="s1" data-expanded data-dates="1780–1860" data-checkable="false">
      Series I: Correspondence
      <ul>
        <li data-id="b1" data-has-children data-detail="Folders 1–4" data-checkable="false">
          Box 1
        </li>
      </ul>
    </li>
    <li data-id="s3" data-checkable="false"><a href="/photographs/">Series III: Photographs</a></li>
  </ul>
</uvalib-tree>
```

- Data in by the `nodes` property (`{ id, label, dates?, detail?, badges?, href?, children?, hasChildren?, expanded?, checkable? }`) or a nested `<ul>` child as above (shown as a plain list without JavaScript). It never fetches.
- Children on demand: a node with `hasChildren` (`data-has-children`) and no children fires `uvalib-tree-load` when opened; call `event.detail.supply(promiseOfChildren)` (or `setChildren(id, children)` later). Loading and failures are shown and announced by the tree; a rejected promise shows the error and opening again retries. Do not add spinners or live regions.
- Keys are the APG treeview's (one tab stop, arrows, Home/End, type-ahead, `*`). A node's `href` is an ordinary link: Enter and a click follow it after `uvalib-tree-activate`, which an app (an MCP App, a router) cancels to open it itself. `current="<id>"` marks the record being viewed.
- `checkboxes`: Space or the box checks a node (`checkable: false` for the levels that cannot be requested), with a polite "3 folders selected" and Clear selection; checks do not cascade. Read `selected` (ids) or `selectedNodes` on `uvalib-tree-selection-change`.
- Only open branches are drawn, so thousands of nodes are fine. With `base.css` the open rows' height is held before it upgrades. It reports its own analytics by level. README: "Trees".

### Presentations

A slide deck in the Library look is `<uvalib-slides>` with `slides.css` (their own import: not in the index, not installed by `<site-page>`); to build or convert a talk, use the `uvalib-presentations` skill (`npx @uvalib/web-components install-skill --skill uvalib-presentations`).

### Results toolbar, badges and tags

For a results list of your own (a collection, a Virgo-like listing, a photo archive), use these instead of hand-made pills, counts and spinners. Classes are in `base.css`; the two elements load from `uvalib-tag-list.js` and `uvalib-results-count.js`.

- Badges: `.uvalib-badge` (neutral) with `--category` (the card chip), `--count` (on media, inside `.uvalib-media`; several in `.uvalib-media__badges`), `--status` plus `--success` / `--warning` / `--danger` / `--info`, `--new`, and `--body` for body size. A status badge always says its state in words; an icon in it gets `aria-hidden="true"`. Inside `<uvalib-card>` use its `badge` and `chip` slots instead.
- Catalog records (Virgo, an MCP App's item view): import `catalog.js` (CDN `…/web-components/v1/catalog.js`, npm `@uvalib/web-components/catalog.js`; not in the package root), never hand-written name or title clean-up. `uniqueAuthors(record)` lists each person once (`authors`, then the joined `author` field; inverted and direct order, dates and trailing punctuation compared, different dates kept apart), `extraCredits(record)` is the statement of responsibility only when it adds a name (show it as “Credits”), `tidyTitle(title)` drops MARC's ` :` spacing and trailing ` /`, and `availabilityStatus({ availability, status, library, location })` gives `{ state, tone, label, className }` for the badge (`uvalib-badge--on-shelf`, `--online`, `--reading-room`, `--unavailable`): set `className`, and `label` with `textContent` (the words are the state); no badge when `label` is empty. A “Checked out” location makes a physical copy unavailable, but never an item the record says is online. Where an item is: `floorplanFor({ library, location, callNumber })` (one item's holding) gives `{ slug, collection, callNumber, floor }` for `<uvalib-floorplan>` (`library`/`floorplans/<slug>.js`, `call-number-collection`, `call-number`, `floor`), or `null` when no plan shows it (Law, Health Sciences, Darden, Ivy, “By Request”, “Internet materials”, a location in another library): never pass a Virgo record's call number to the floorplan without it, since a call number alone puts Music's `ML410` or Fine Arts' `N6537` on Shannon's third floor. The answer in words: `answerSentence(directory, detail)` (the floorplan's own sentence for any call-number status, or `{ locationId }`), and `floorPhrase(floor)` (“the fourth floor”). Plans: Shannon (Alderman) `shannon`, Clemons, Brown Science and Engineering `brown`, Fine Arts `fine-arts`, Music, Special Collections `harrison-small`. Only Shannon's stacks have ranges, so `callNumber` is `''` elsewhere and for Shannon's rooms (Weinstein Room, Balcony); its collections (Graphic Novels, Graphic Novels Oversize, Government Documents, Current Periodicals, Reference, UVA, Local, and Virginia History Reference, Tibetan Stacks, Staff Picks, New Books) come from Virgo's location, and the general stacks are `''` (not “Stacks”). The table is in the README's “Catalog records”.
- Toolbar: `.uvalib-toolbar` around `.uvalib-toolbar__field` (label over control; `--grow` takes the spare width), `.uvalib-toolbar__group` (`role="group"` with an `aria-label`, `.uvalib-button` toggles with `aria-pressed`) and `.uvalib-toolbar__summary`. It stacks when it is itself 30em wide or less (a phone, a sidebar, a drawer): toolbar, result list and photo grid follow their own width (CSS size containers), so give one a width in a shrink-to-fit box.
- `<uvalib-results-count shown total noun singular>`: the visible “Showing 48 of 3,694 shoots”, announced politely once it settles (1 s); never the first render, but the first count after an empty one (data loading) is. Leave `shown`/`total` unset while loading. Set `shown` and `total` after every filter change; do not add your own live region for the count. Not beside `<bento-box>` or `<uvalib-pagefind-search>`, which announce their own.
- `<uvalib-tag-list label="Subjects" track-label limit="8" href-template="/search?q={tag}">` with `<a href>` or `<span>` children (or `items`): links are outlined pills, plain tags filled chips; a child's `lang`/`dir` and inline markup are kept; `limit` adds “Show all N”. Always set `label` (`hide-label` hides it visually). It reports tag clicks as `list N` and the tag's position, never the tag text; add `track-label` only when the label is fixed text you wrote, never one filled from a record.
- No JavaScript (a CMS preview pane, server-rendered markup before scripts load): base.css's `<ul class="uvalib-tag-list" role="list" aria-labelledby="…">` of `<li><a class="uvalib-tag" href>` (outlined pill) or `<li><span class="uvalib-tag">` (filled chip), the element's look; never hand-styled pills. A `<span>` for a tag with no URL. Wrap the same `<ul>` in `<uvalib-tag-list label="…">` to upgrade it where the script can load.
- Long result sets (hundreds or thousands of rows): `<ul class="uvalib-result-list">` of `<li class="uvalib-result">` rows holding `__meta` (badges, date), `__title` (the row's one link), `__snippet` (search terms in `<mark>`, drawn bold on `--uva-color-highlight`) and `__actions` (secondary buttons, each with a unique visually hidden name). Plain HTML, never a `<uvalib-card>` per row; rows skip rendering off screen (`content-visibility: auto`); the actions wrap below when the list itself is 40em or narrower. A heading and a list per group for date order.
- No results: `.uvalib-empty-state` (decorative `__icon`, a heading, a sentence, one action). Loading: `.uvalib-skeleton` (give it a height, or `--media` for 3:2) and `.uvalib-skeleton-text` (one line), sized like what replaces them, inside an `aria-hidden="true"` container, with `aria-busy="true"` on the region while it loads.

```html snippet
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Shoots</title>
    <link
      rel="stylesheet"
      href="https://unpkg.internal.lib.virginia.edu/web-components/v1/base.css"
    />
    <script
      type="module"
      src="https://unpkg.internal.lib.virginia.edu/web-components/v1/site-page.js"
    ></script>
    <script
      type="module"
      src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-tag-list.js"
    ></script>
    <script
      type="module"
      src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-results-count.js"
    ></script>
  </head>
  <body>
    <site-page>
      <h1>Shoots</h1>
      <div class="uvalib-toolbar">
        <div class="uvalib-toolbar__field uvalib-toolbar__field--grow">
          <label for="filter">Filter shoots</label>
          <input class="uvalib-input" id="filter" type="search" />
        </div>
        <uvalib-results-count
          class="uvalib-toolbar__summary"
          shown="2"
          total="2"
          noun="shoots"
          singular="shoot"
        ></uvalib-results-count>
      </div>
      <ul id="shoots">
        <li>
          Rotunda in snow
          <span class="uvalib-badge uvalib-badge--category">Grounds</span>
          <span class="uvalib-badge uvalib-badge--status uvalib-badge--success">Done</span>
        </li>
        <li>
          Faculty portraits
          <span class="uvalib-badge uvalib-badge--category">Faculty &amp; Staff Portraits</span>
        </li>
      </ul>
      <div class="uvalib-empty-state" id="empty" hidden>
        <h2>No shoots match</h2>
        <p>Try another word.</p>
      </div>
      <uvalib-tag-list label="Subjects" href-template="/search?q={tag}">
        <span>Rotunda</span>
        <span>Snow</span>
      </uvalib-tag-list>
    </site-page>
    <script type="module">
      const filter = document.querySelector('#filter');
      const count = document.querySelector('uvalib-results-count');
      const items = [...document.querySelectorAll('#shoots li')];
      filter.addEventListener('input', () => {
        const q = filter.value.toLowerCase();
        let shown = 0;
        for (const li of items) {
          li.hidden = !li.textContent.toLowerCase().includes(q);
          if (!li.hidden) shown++;
        }
        count.shown = shown;
        count.total = shown;
        document.querySelector('#empty').hidden = shown > 0;
      });
    </script>
  </body>
</html>
```

## 7. Library hours

Use these only on library.virginia.edu (or with the data endpoints repointed): the library list is the site's own same-origin Drupal JSON:API, so on any other origin they show "Hours are unavailable right now.".

- Home page: `<site-hours-section limited no-shadow-dom no-style>` from `site-hours-section.js`. `limited` keeps libraries with a priority placement; `place-type` (`Library`, `space`, `other-professional`) keeps one type. It fires `got-library-hours` then `got-libraries` (`detail: { message }`).
- /hours: keep Drupal's `<div type="library-weekly-hours" library-slug="…" no-shadow-dom no-style>` placeholders and add one `<library-hours-setup>` from `library-hours-setup.js` (it also registers `<library-weekly-hours>`). Do not hand-convert the placeholders.
- `<library-weekly-hours>` attributes: `library-slug`, `week-count` (0 is this week), `hide-building-hours`, `heading-level` (`headinglevelstart` is an old alias), `refresh-every` (ms). Harrison is a special case: the setup element adds `hide-building-hours` for `library-slug="harrison"` because its building calendar is also one of its spaces.
- Dates are America/New_York; today's column has `aria-current="date"`. Do not compute dates yourself.
- Inside an MCP App (no fetching allowed), pass the data in instead: `no-fetch` in the HTML, then `data = { libraries, hours }` (the upstream JSON:API and LibCal answers) or the simple shape `{ libraries: [{ id, name, url, days: [{ date, status, open, close }] }] }`; see [reference/mcp-apps.md](reference/mcp-apps.md). `<events-section>` and `<site-alerts>` take `data` the same way. Answer a `uvalib-data-request` with `el.supply(e.detail.request, { data } | { error: true })`, never by setting `data`/`error` from it: `supply` ignores an answer the element no longer wants (the visitor paged on or back, issue #89).
- Off library.virginia.edu (local development, another origin), repoint the data before the define script runs with `window.uvalibHoursEndpoints = { libraries: '…', hours: '…' }`, or afterwards by assigning the class's static `endpoints`. Do not copy the hours data into the page.
- Migrating Drupal: `…/web-components/cdn-vX.Y.Z/@uvalib/site-hours/<file>.js` becomes `https://unpkg.internal.lib.virginia.edu/web-components/v1/<file>.js` for `site-hours-section`, `library-weekly-hours` and `library-hours-setup`; the markup stays. `library-daily-hours` is not migrated.

```html
<script
  type="module"
  src="https://unpkg.internal.lib.virginia.edu/web-components/v1/library-hours-setup.js"
></script>
<div type="library-weekly-hours" library-slug="clemons" no-shadow-dom no-style></div>
<library-hours-setup></library-hours-setup>
```

### Booking time slots

A grid of bookable times (study rooms, equipment, consultations; LibCal-style) is `<uvalib-time-slots>` (`uvalib-time-slots.js`), never a hand-built table of buttons or a grid of checkboxes.

```html
<uvalib-time-slots id="rooms" label="Study room availability" item-label="Room"></uvalib-time-slots>
<script type="module">
  const el = document.querySelector('#rooms');
  el.rules = { slotMinutes: 30, minMinutes: 60, maxMinutes: 180 };
  el.items = [
    {
      id: 'room-314',
      name: 'Room 314',
      details: 'Seats 6',
      slots: [
        { start: '2026-12-14T10:00:00-05:00', status: 'free' },
        { start: '2026-12-14T10:30:00-05:00', status: 'taken' },
        { start: '2026-12-14T11:00', status: 'not-allowed', reason: 'outside opening hours' },
      ],
    },
  ];
  el.addEventListener('change', (e) => console.log(e.detail.selection)); // { itemId, start, end, minutes } or null
</script>
```

- Data in by property only (`items`, `rules`); it fetches nothing. Fetch the availability yourself and book in your app on `change`. `status` is `free`, `taken` or `not-allowed` with an optional `reason` in words (never a person's name). Times without an offset are New York times; everything is shown in America/New_York: do not convert times yourself.
- It is an ARIA data grid with one tab stop (arrows, Home/End, Page Up/Down for days), each slot's state in words and a mark, a visible summary and its own polite live region: do not add keyboard handling, live regions or colour-only states. Under 36rem of its own width (or `view="list"`) it lays itself out as a list of free times.
- Several days: put them all in `items` (one shows, with Previous/Next day), or set `request-days` and answer `uvalib-time-slots-day` (`available: false`) by setting `loading`, then `items`. `selection` and `clearSelection()` set it from script without an event. README: "Time slots (booking)".

### Popular times

How busy a library (or a floor, a space) usually is, hour by hour for each weekday, with now marked and a live comparison, is `<uvalib-popular-times>` (`uvalib-popular-times.js`), never a hand-drawn bar chart or a chart library.

```html
<uvalib-popular-times id="busy" label="Popular times at Clemons Library"></uvalib-popular-times>
<script type="module">
  const el = document.querySelector('#busy');
  el.days = {
    mon: {
      hours: [
        { hour: 7, value: 8 },
        { hour: 14, value: 100 },
        { hour: 25, value: 10 },
      ],
    }, // 25: 1am, after midnight
    fri: {
      hours: [
        { hour: 9, level: 'a-little-busy' },
        { hour: 10, level: 'busy' },
      ],
    },
    sat: { closed: true },
  };
  el.now = { comparison: 'busier', value: 92, updated: '2026-12-15T14:25:00-05:00' };
  // Today so far (optional): past hours only are drawn; the current one is the live bar.
  el.today = {
    date: '2026-12-15',
    hours: [
      { hour: 7, value: 5 },
      { hour: 13, level: 'very-busy' },
    ],
  };
</script>
```

- Data in by property only (`days`, `now`, `today`, `labels`); it fetches nothing. `value` is 0–100 of the place's own busiest hour; `level` is `not-busy`, `a-little-busy`, `busy` or `very-busy` (floorplan busyness ids). A level gives the words, a value the height; values alone get words by fixed thresholds (under 25 Not busy, 25–49 A little busy, 50–74 Busy, 75+ Very busy). Hours 24–29 are after midnight, part of that day's opening. Closed days say "Closed on Saturday" in words.
- It renders its own heading (`label`, `heading-level`), the day buttons (one tab stop, `aria-pressed`, today marked), the chart as one image named by a sentence, a "Show as a table" toggle and the live line ("Live: busier than usual, updated 5 minutes ago", its age kept current each minute, never announced): do not add a table, a live region, keyboard handling or a timer. `day` picks the day (default today in New York); `view="table"` starts on the table; `labels` changes the comparison words; `stale-after` (minutes, default 120) is when the live reading is said to be possibly out of date (“…, updated 3 hours ago, may be out of date”, the live bar outlined only). The table's caption says the times are Eastern Time.
- Under 308px of its own width (an MCP App's padded 288px) the days become one 44px row by themselves, "Previous day", the day's name ("Tuesday, today") and "Next day" (Enter, Space, Left/Right step; Home Monday, End Sunday; wraps), and the live age is short on screen ("5 min ago", "3 hr ago"; full words for screen readers). `day-control="stepper"` or `"buttons"` forces either form; leave it unset in an App. Don't build your own day picker or shorten the age yourself.
- `today` (`{ hours: [{ hour, value?, level? }], date?, summary? }`, same rules as `days`; levels or relative values, never counts) draws today's past hours as narrow hollow bars over the usual ones, on today's chart only (later hours ignored; a `date` other than today's opening day, `YYYY-MM-DD` New York, drops it). The table gains a Today column (the live reading on the current hour), and the chart's name a sentence by a fixed rule ("Quieter than usual in the morning.", "Busier than usual most of the afternoon.", "About as busy as usual today so far."; nothing under two hours) or your `today.summary`. Don't draw today's curve or write that sentence yourself.
- A key under the bars ("Usually", "Now" when the live bar is drawn, "Today so far" when today's marks are) is on by default, one row at 288px, inside the chart's image (not read twice; the name says the same). `hide-key` removes it; `labels.usually` / `now` / `todaySoFar` / `today` reword the key and the table for a floor or a room. Don't add your own legend.
- About 220px tall at 320px and at 288px of its own width (the stepper and the short age), of which the key is about 20px; up to about 245px with base.css's 17px root and a stale reading (`hide-key`: 20px less); the table view grows. `--uvalib-popular-times-min-height` holds room before it upgrades (about 14rem, 13rem with `hide-key`).
- Listen for `uvalib-popular-times-day-change` (`detail: { day }`). It reports `day-change` (the day number, 1–7) and `show-table`/`show-chart` itself, never the place's name.

### Loans and holds

A loan's or hold's status in an account view (checkouts, holds, requests; a page or an MCP App) is `<uvalib-loan-status>` (`uvalib-loan-status.js`), never your own date text, "overdue" logic or coloured badge.

```html
<ul>
  <li>Middlemarch <uvalib-loan-status due="2026-12-01"></uvalib-loan-status></li>
  <li>Persuasion <uvalib-loan-status badge due="2026-12-21"></uvalib-loan-status></li>
  <li>
    Bleak House <uvalib-loan-status recall-due="2026-12-22" due="2027-01-20"></uvalib-loan-status>
  </li>
  <li>Beloved <uvalib-loan-status state="ready" pickup-by="2026-12-28"></uvalib-loan-status></li>
  <li>Wolf Hall <uvalib-loan-status state="waiting" queue-position="2"></uvalib-loan-status></li>
</ul>
```

- Attributes: `due` (ISO 8601; a date alone is due by the end of that New York day), `state` (`due`, `overdue`, `recalled`, `lost`, `claims-returned`, `in-transit`, `ready`, `waiting`; omit it for a loan: a past `due` says overdue by itself), `recall-due` (wins over `due`; alone it marks a recall), `pickup-by` (with `ready`), `queue-position` (with `waiting`), `soon-days` (default 7, inclusive), `now` (pins the clock; without it the line keeps itself current) and `badge` (opt-in pill with a glyph per tone; AAA text).
- Words, New York dates in `<time datetime>`, the year only when it is not this year: "Due December 22, 2027", "Due today at 3pm", "Due tomorrow, Saturday, December 19", "Due in 3 days, Monday, December 21", "Overdue since December 1" / "since yesterday" / "since 9am today", "Recalled: return by January 5, 2027", "Recalled: overdue since December 15", "Marked lost", "Reported as returned", "Ready for pickup until December 28", "Ready for pickup, last day today", "Pickup ended yesterday", "In transit to the pickup location", "Waiting, number 2 in line" / "next in line", "No due date". New York 00:00 and 23:59 count as the whole day; other times are shown. `Z` is UTC (`T00:00:00Z` is 7pm the day before in New York): send a date alone for a date.
- Inline, no role, not a live region: put it in your own `<li>` or table cell, or in another component's list item; do not wrap it in `role="status"` or `aria-live`.
- Sort with the read-only `rank` (0 overdue, 1 recalled, 2 lost, 3 claims returned, 4 due soon, 5 ready, 6 due later, 7 pickup ended, 8 in transit, 9 waiting, 10 no date), or without the element with `loans.js` (CDN `…/web-components/v1/loans.js`, npm `@uvalib/web-components/loans.js`; not in the package root; no imports): `list.sort((a, b) => compareLoanStatus(a, b, now))` (rank, then the earliest date), `loanStatusText(item, now)`, `loanStatusRank(item, now)`, `loanStatus(item, now)` (`{ kind, rank, tone, text, parts }`), with `item` `{ due, state, recallDue, pickupBy, queuePosition, soonDays }`.
- It reports no analytics (it is not interactive).

### Library events

- `<events-section>` from `events-section.js`: upcoming events from LibCal (`cal.lib.virginia.edu`, which allows any origin, so it works on any site) as cards. Attributes: `limit` (default 8), `category` (LibCal category id), `query` (search), `heading-level` (1 to 6; leave it unset: it defaults to one below the nearest preceding heading in the page, or 3), `max-title-length` (old pages only: titles already clamp to three lines). Read `state` (`loading`, `ready`, `empty`, `error`). Dates and times are America/New_York; do not compute them yourself.
- On library.virginia.edu use `no-shadow-dom no-style`: the Drupal theme styles its classes (`event-container`, `event-url`, `event-title`, `event-date`, `event-time`). In light DOM the element installs one unlayered rule giving `.event-title` a 1rem top margin, so the theme's `h3` margin does not change the cards; do not override it or restyle the headings to compensate. Repoint the data with `window.uvalibEventsEndpoints = { events: '…', search: '…' }` before the define script, or the class's static `endpoints`.
- Migrating Drupal: `…/web-components/cdn-v2.0.8/@uvalib/bento-box/events-section.js` (or `https://unpkg.com/@uvalib/cdn-builds@1.0.2/build/events-section.js`) becomes `https://unpkg.internal.lib.virginia.edu/web-components/v1/events-section.js`; the markup stays (card headings follow the page's own headings, so no `heading-level` is needed), and drop the inline script that set `max-title-length`.

### Search results

- `<bento-box>` from `bento-box.js`: library.virginia.edu/search, a search bar and result sections from the Virgo catalog and articles, the subject guides and the library website. Attributes: `limit` (default 5, per section), `boxes` (default `catalog,articles,libguides,website`; a comma list or a JSON array), `search-describe`, `no-result-describe`, `placeholder`, `query` (used only when the URL has no `?q=` / `?query=`), `heading-level` (leave it unset: `<h2>` then `<h3>` under the page's `<h1>`). The query comes from `?q=`; searching pushes `?q=` and Back restores it; with no query nothing is fetched. Each section has a read-only `state` (`loading`, `ready`, `empty`, `error`).
- The website section reads Drupal's `/jsonapi/index/default_index`, which sends no CORS headers: off library.virginia.edu use `boxes="catalog,articles,libguides"`. Repoint sources with `window.uvalibBentoEndpoints = { authorize, catalog, articles, guides, website }` before the define script, or the class's static `endpoints`. Never render the sources' HTML yourself; the element already shows it as text.
- On library.virginia.edu use `no-shadow-dom no-style` inside the page's `.uvalib-bento-search` body class: the Drupal theme styles its classes (`bento-search-bar`, `bs-header`, `bs-results-container`, `bs-results--block`, `bs-results--header`, `bs-results--list`, `ul-0`, `ul-1`, …).
- Migrating Drupal: `…/web-components/cdn-v2.2.38/@uvalib/bento-box/bento-box.js` becomes `https://unpkg.internal.lib.virginia.edu/web-components/v1/bento-box.js`; the markup stays (`<bento-box no-style no-shadow-dom limit="3">`).

## 8. Images

Use these instead of a hand-built gallery or a carousel. There is no autoplay.

- `<uvalib-lightbox>` from `uvalib-lightbox.js`: progressive enhancement over plain links. Wrap them (`<a href="full.jpg" data-caption="Page 2"><img alt="Page 2" width="1600" height="2000"></a>`), or point at links elsewhere with `selector="a.pb-image"`. Without JavaScript, and on a modified click, the link opens the image as before. A primary click opens a native `<dialog>` (`showModal()`): the caption names it, Close takes focus, focus returns to the trigger, Escape and the backdrop close it. With more than one image, Previous and Next and the arrow keys move through the set (wrapping; Left is previous in left-to-right), with a polite "3 of 13". Full size opens the original image in a new tab and says so in its accessible name. It is offered for an http(s) URL or a PNG, JPEG, GIF or WebP `data:` image, never an SVG `data:` URL. A IIIF Image API URL keeps its region and only the size becomes `!W,H` for the viewport; TIFF and JPEG2000 URLs are left as written. Full size stays the original href.
- `url-param="photo"` keeps `?photo=<id>` in sync (the id is `data-id`, else `id`, else the IIIF identifier, else the position from 1): opening pushes a history entry, stepping replaces it, Back closes. On a hash route the parameter is written inside the hash. Opening from a URL that already has it is not an analytics event. With `spa="auto"`, that opening push may count as one Matomo page view.
- Details: a child with `slot="details"` (`data-for` selects one item by id or position from 1; without it the details show for every image), or `data-details-id` on a link naming an element elsewhere (it stays in the page, slotted in shadow mode, so ids, CSS and listeners keep working; late ones are shown). It is put back when the viewer moves on or closes.
- From the page: `open(idOrIndex)` (false if unknown) and `close({ focus })` (after deleting the open item; focus your heading); `uvalib-lightbox-open` (`{ id, index, restored }`) and `uvalib-lightbox-close` (`{ id, index, reason }`) report both. Never click the dialog's own Close.
- `<uvalib-image-regions>` from `uvalib-image-regions.js`: numbered outlines on an image (people, objects, inscriptions) with a list of the same regions beside it. Write the page's own `<img width height alt>` and `<ol>` inside, each `<li data-xywh="percent:x,y,w,h">` (or pixels of the natural size, `160,120,320,240`; `image-width`/`image-height` for a IIIF derivative) holding the region's link and your own action buttons, which stay yours; or set `items` (`{ label, x, y, w, h, unit?, href?, description? }[]`). The list is the accessible route: the outlines are `aria-hidden`, not tab stops, and never the only place a name or action is; hovering or focusing an entry highlights its outline (thicker double outline and label) and back, and clicking an outline focuses its entry. `label` names the list. Listen for `uvalib-image-regions-activate` (an outline clicked, before its entry takes focus; `detail: { index, item, entry }`, `entry` the page's own `<li>`; cancelable, so the page can focus its own control in the entry, such as a "Who is this?" field) and `highlight`; never read the shadow DOM's outlines for it. Do not hand-build absolutely positioned outlines. It reports outline clicks itself (the list's label and the number, never a region's label).
- Regions in the viewer: `data-regions` on a lightbox link (a JSON array, or `percent:10,20,30,40 Person 1; percent:55,15,20,30 Sign`), or the lightbox's `regions` callback (`({ element, id, href, index }) => regions`). The open image then shows the outlines, their list and a "Show regions" toggle; `regions-label` names the list. For your own buttons in each entry, `data-regions-list="<id>"` (or the `regionsList` callback) names a hidden `<ol>` of `<li data-xywh>` in the page: it is lent to the viewer (same nodes, your listeners and CSS keep working) and put back on close; give each action a unique name ("Confirm Tim Kaine"). In React, create that `<ol>` (and a details element) outside React and make it the `createPortal` target for the entries, never render it inside a portal (README "React and other frameworks").
- Versions in the viewer: `data-versions='[{"label":"Original"},{"label":"AI colorization","href":"color.jpg","note":"The colours are an AI model’s guess."}]'` on a lightbox link (first entry = the link's image; or the `versions` callback) compares them over the photo, the comparison loaded on first use: Switch (default), Reveal (`compare="wipe"`, a divider: click the photo or the slider) or Fade; label AI versions as such and give them a `note`; a version with a different framing (AI-expanded frame, whole plate, crop) gives `"frame": "percent:x,y,w,h"` (the original's box in it; pixels need its `width`/`height`) and is drawn at the original's scale around it (a crop's frame goes past it: `percent:-25,-25,150,150`); `data-version="1"` (the `version-param` format) opens a link on that version, the original still first; `version-param` (with `url-param`) keeps `?version=wipe:40`; `uvalib-lightbox-version` reports changes.
- `<uvalib-photo-grid>` from `uvalib-photo-grid.js`: justified rows. Each direct `<a href>` or `<button>` is one photo and stays a real control. The row is about 220px, and 140px when the grid itself is under 48rem (also in a sidebar), unless `row-height` is set (a bare number is pixels). Give each image `width` and `height` so the row does not jump when it loads. An image with no visible text gets a caption from its alt, and a repeated alt is cleared (the original is kept for a lightbox). A different alt is kept. Do not set an `aria-label` that differs from the visible text; the grid will not add a caption beside one. Generated "Photo N" captions renumber when the photos change order. A `<span slot="badge">` inside the item, or `data-badge` on it (“seq”, “3 photos”), is drawn over the thumbnail and stays in the accessible name; an existing `aria-label` gains the badge text. A grid inside a lightbox opens the viewer. The grid reports no analytics.

```html snippet
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Photographs</title>
    <link
      rel="stylesheet"
      href="https://unpkg.internal.lib.virginia.edu/web-components/v1/base.css"
    />
    <script
      type="module"
      src="https://unpkg.internal.lib.virginia.edu/web-components/v1/site-page.js"
    ></script>
    <script
      type="module"
      src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-lightbox.js"
    ></script>
    <script
      type="module"
      src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-photo-grid.js"
    ></script>
  </head>
  <body>
    <site-page>
      <h1>Photographs</h1>
      <uvalib-lightbox url-param="photo">
        <uvalib-photo-grid>
          <a
            href="https://iiif.lib.virginia.edu/iiif/uva-lib:1042806/full/!1600,1600/0/default.jpg"
            data-caption="Rotunda, north front in snow, 1914"
            data-id="1042806"
          >
            <img
              src="https://iiif.lib.virginia.edu/iiif/uva-lib:1042806/full/,440/0/default.jpg"
              alt="Rotunda, north front in snow, 1914"
              width="5805"
              height="4729"
              loading="lazy"
            />
          </a>
          <a
            href="https://iiif.lib.virginia.edu/iiif/uva-lib:1049095/full/!1600,1600/0/default.jpg"
            data-caption="The Lawn"
            data-id="1049095"
          >
            <img
              src="https://iiif.lib.virginia.edu/iiif/uva-lib:1049095/full/,440/0/default.jpg"
              alt="The Lawn"
              width="5867"
              height="4668"
              loading="lazy"
            />
          </a>
        </uvalib-photo-grid>
        <p slot="details">
          Holsinger Studio Collection (MSS 9862), Albert and Shirley Small Special Collections
          Library, University of Virginia.
        </p>
      </uvalib-lightbox>
    </site-page>
  </body>
</html>
```

### Maps

A map of places (buildings, rooms, outdoor spaces, collection subjects) is one `<uvalib-map>` (`uvalib-map.js`), never a bare Leaflet map or an embedded Google map: it makes the markers keyboard links with names and counts and keeps a list of the same places beside them.

- Leaflet is the page's: load `https://unpkg.com/leaflet@1.9.4/dist/leaflet.js` (with its integrity hash and `defer`, before the module scripts), or in a bundled app `import * as L from 'leaflet'` and set `el.leaflet = L`. The library never bundles it. Leaflet's CSS is not needed. Without Leaflet the element shows the list alone (one console warning).
- Give the places as the child list (`<ul>` of `<li><a href data-lat data-lng data-count>Name</a></li>`, which is the no-JavaScript list too) or the `items` property (`[{ id?, name, lat, lng, count?, href?, description? }]`). `label` is required; `count-label` is the noun in the markers' names (“The Rotunda, 2,702 photos”).
- It renders the skip link, the key instructions, the labelled region, 44px zoom buttons, the attribution, the tooltips and the list↔marker highlight itself; do not add your own. `select` (`detail: { item }`, cancelable) fires when a marker is chosen. Places at (nearly) the same point need nothing extra: overlapping markers become one group marker (“The Rotunda and 2 more places”, `place-label` is the noun) that zooms in or spreads them in a ring.
- Tiles default to OpenStreetMap's, which are for light use only (attribution kept, no heavy traffic): for a busy page set `tile-url` and `attribution` to a library-hosted or commercial tile source. In dark mode it inverts the tiles with a filter, or uses `dark-tile-url`.
- It reports `select` (the map's label and the place's position) and `zoom` to analytics itself, never a place: do not add your own tracking.

### Floorplans

A building floorplan (rooms, study spaces, printers/resources, LC call-number shelf ranges, and single-floor, multi-floor, or step-free directions) is `<uvalib-floorplan>` (`uvalib-floorplan.js`): it draws crisp vector SVG plans with zero external map dependencies, works from 320px MCP App frames up to desktop, and pairs every map pin (a 44px button, one tab stop, arrow keys between places) with a keyboard-accessible directory, the main path, and turn-by-turn directions. In an MCP App frame pass `data` and `data:` backdrop images: under `<html data-uva-embedded>` it fetches nothing.

- Set `el.data` (`FloorplanData`: `floors` with optional `summary`, architectural `d`/`box` outlines, corridor `nodes`/`edges`, inter-floor `connections`, and preset `routes`) or pass fallback `<section data-floor>` / `<ul>` markup. Add `view="overview"` on multi-floor buildings for an interactive 3D tilted floor-stack overview that opens top-down floor plans on click (or switch programmatically with `setView('overview' | 'floor')`). Locations support `d` SVG path footprints and semantic `accent` tones (`study`, `reservable`, `cafe`, `desk`, `stacks`, `accessible`). Set `no-fetch` when supplying `data` inside an MCP App.
- Call-number lookup (`findCallNumber('HQ 796')` or typing in the search field) matches Library of Congress class, number, and Cutter spans (`H–J`, `HQ 1–HQ 2044`, `ML 410`) and selects the most specific shelf match across floors.
- `showDirections(fromId, toId, { accessibleOnly: true })` (or `accessible-route`) avoids stairs and non-accessible paths. `locate(id)` jumps to a room or space directly.
- Routing loads on first use (`import()`; inlined in a one-file App build). Before it has arrived, `showDirections()`/`showTour()` return `null`, and the route and its event follow when it lands: use the event, or `await el.updateComplete` first. Call-number lookups (`findCallNumber()`) and the answer view are synchronous.
- The Library's buildings are ready-made: `floorplans/<library>.js` (`clemons`, `shannon`, `brown`, `fine-arts`, `music`, `harrison-small`; CDN `…/web-components/v1/floorplans/shannon.js`, npm `@uvalib/web-components/floorplans/shannon.js`) default-exports that library's data synced from LibCal LibMaps, all in one (floors with their drawings, places, call-number ranges); set it as `el.data`. To load less (an MCP App), import the directory `floorplans/<library>/directory.js` and the floors you show, `floorplans/<library>/<floor>.js` (at most 59.8 KB raw each), and join them with `withDrawings(directory, …floors)` from `floorplans/index.js` (which also exports `libraries`: slug, name, floors); never hand-draw or hand-copy a library's rooms, stacks or call-number ranges, and never call LibCal from a page for them. A floor's drawing (`svg`) is LibCal's, sanitised for a strict CSP and slimmed; each location has `libcal` (`type` `space`/`holdings`/`other`/`place`, LibCal `id`, the drawing's `shape`). Match live space availability by `location.libcal.id` (the LibCal space id): the data has no availability. Stacks' `callNumbers` carry `scheme`; only `LC` ranges are matched. What LibCal has but did not join is in `unmatched` (with its floor and ranges when known); docs/floorplans-data.md in the repository lists per library what is mapped and the known gaps (Shannon's fifth floor stacks are not marked on its map; its general stacks begin at H; only Shannon has call-number ranges). Show a location's `name` (readable, from a reviewed label table where LibCal has only a shape id), never `libcal.name`. **In an MCP App** (one inline HTML file, no lazy chunks; the library and floor known only from a tool result): bundle the six directories (87.0 KB raw, 21.7 KB gzipped, together) and get the floor a record needs from your server with an app-only helper tool (`_meta.ui.visibility: ["app"]`, one floor per call) that returns the package's `floorplans/<library>/<floor>.json` as it is (at most 59.8 KB raw; a directory and any one of its floors is at most 98,676 characters raw, Shannon's with its third floor, under a 100,000-character tool-result cap), then `el.data = withDrawings(directory, floor)`; or bundle everything (790.0 KB raw, 199.3 KB gzipped) when size doesn't matter. If the floor call fails, `el.data = directory`: the answer is still said in words, on the floor drawn from its places' outlines (a console warning names the module). Sizes are raw text, as a tool result is counted; gzip only matters for the bundle. For servers that are not JavaScript the same data is JSON: `floorplans/index.json`, `floorplans/<library>/directory.json`, `floorplans/<library>/<floor>.json` (npm `@uvalib/web-components/floorplans/shannon/third-floor.json`, file `dist/floorplans/shannon/third-floor.json`; CDN `…/web-components/v1/floorplans/shannon/third-floor.json`), each equal to the module's default export. Maintainers refresh the data with `pnpm floorplans:sync` (credentials from AWS Secrets Manager; `--check` reports drift).
- With the Library's data: `libraries` (an array of those modules: a 44px library picker, plus a library list in the 3D stack's corner; the floor titles in the stack choose in the map; `hide-floor-buttons` drops the row of buttons above the map and gives a floor's map its own "All floors" and floor list) and `library="shannon"` (on the CDN, `library` and `libraries="all"` also import the package's own directory and the shown floors' drawings; with npm or in an App, import and pass the data). LibCal's drawing is drawn inline (rebuilt from an allowlist; never put other SVG markup in `svg`). Pass live availability yourself (the component never fetches it): `el.availability = { [libcalSpaceId]: 'available' | 'busy' | 'closed' | 'unknown' }`, shown in words with a glyph and pattern; for a chosen time, `{ [id]: { status, label?, freeTimes?: [{ start, end }] } }` with `availability-label="Free 2–3 pm today"` (the key's caption and the filter's name; free times listed in New York time in the details); `available-only`; `book-href="https://cal.lib.virginia.edu/space/{id}"` (a page's link), or in an App `book-action` (a "Book this space" button firing cancelable `uvalib-floorplan-book` `{ libcalId, id, location, floor, availability, freeTimes }`; `preventDefault()` and book with your own tools) and `slot="actions"` children for the App's own buttons in the details. In an App answering one question, add `answer` (one place, its floor centred on it, the answer in a sentence, Book / Directions / Show the whole floor; within 500px at 320px whatever the fonts: the map shrinks, from `--uvalib-floorplan-answer-height` to 6rem, to what the text leaves of `--uvalib-floorplan-answer-max-height`, so keep labels short; at least about 330px at 320px with the 6rem map; "Show the whole floor" fires cancelable `uvalib-floorplan-expand`). Under other content (an item's card), add `answer-size="small"`: the sentence and a short map strip, about 230px at 320px (`--uvalib-floorplan-answer-small-max-height`; the strip shrinks from 9rem to 6rem, never the budget), one "Show the map" button firing cancelable `uvalib-floorplan-expand` `{ reason: 'show-map' }` (unless canceled, the full answer opens in place; to make room first, cancel, ask the host, then set `answer-size="normal"`). How busy: `el.busyness = { library?: { level, percent?, updated, note?, source? }, floors?: { [floorId]: … } }` (a JS property; `level` `not-busy` | `a-little-busy` | `busy` | `very-busy` | `unknown`, mapped by you, never derived from `percent`; `updated` ISO 8601, shown as a ticking age, "may be out of date" after `busyness-stale-after` minutes, default 120): the library's in a labelled box under the title (one line under the sentence in `answer` views, within their budget), a floor's as a badge in the 3D stack and a pill on its map; set it with the data so the box does not shift the page. In a narrow App frame (320px, 500px tall), add `busyness-size="small"`: the library's level, glyph and age on one line under the title, and an "Estimate details" disclosure (percent, comparison, note, source); with `compact hide-directory hide-search` the Details and Directions panel waits in a disclosure until a place is chosen, and a floor's map defaults to 204px, so with `view="floor"` a five-floor plan fits 500px. Per place, `busyness.spaces: { [libcalSpaceId or locationId]: { level, updated, comparison?: 'busier' | 'usual' | 'quieter' } }` (the location id wins if both match): never on the pins; a "How busy: …" line of its own in its details, apart from its availability badge ("Available" and "Busy" can both be true), a level badge in its directory row, the end of its button's name, and the answer line ("This room: Busy, …. Whole library: …"); with a known level, "Not busy only" (`quiet-only`) and "Quieter first" (`quieter-first`) toggles appear (analytics `filter` `quiet` and `sort` `quieter`, with the count). `call-number="PS3545 .I345"` (or `findCallNumber(cn, { collection })`) opens the stack's floor, or the floor of a stack the map doesn't mark, and fires `uvalib-floorplan-call-number` with `status` `found` / `not-mapped` / `not-found` / `invalid` and `sentence` (the answer in words, with the floor's short name and, when the plans can't place it, the library's own desk to ask at; `answerSentence(directory, detail)` in `catalog.js` says the same without the component: never write your own); only general-stacks ranges answer a bare call number (name a special collection with `call-number-collection`). No routes are drawn on LibCal's maps (no corridors): the Directions panel describes the floor.
- Reports `floor`, `select`, `route`, `filter`, `library`, `call-number` and debounced `zoom` analytics with fixed names and numbers only—never typed search queries, call numbers, or room names.

```html snippet
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Places on Grounds</title>
    <link
      rel="stylesheet"
      href="https://unpkg.internal.lib.virginia.edu/web-components/v1/base.css"
    />
    <script
      defer
      src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"
      integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo="
      crossorigin=""
    ></script>
    <script
      type="module"
      src="https://unpkg.internal.lib.virginia.edu/web-components/v1/site-page.js"
    ></script>
    <script
      type="module"
      src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-map.js"
    ></script>
  </head>
  <body>
    <site-page>
      <h1>Places on Grounds</h1>
      <uvalib-map label="Places on Grounds" count-label="photos">
        <ul>
          <li>
            <a href="#rotunda" data-lat="38.0356" data-lng="-78.5034" data-count="2702"
              >The Rotunda</a
            >
          </li>
          <li>
            <a href="#alderman" data-lat="38.0367" data-lng="-78.5055" data-count="640"
              >Alderman Library</a
            >
          </li>
          <li>
            <a href="#stadium" data-lat="38.0311" data-lng="-78.5137" data-count="1150"
              >Scott Stadium</a
            >
          </li>
        </ul>
      </uvalib-map>
    </site-page>
  </body>
</html>
```

## 9. Verification checklist

Before finishing, load the page in a browser (or test) and confirm:

1. Every used tag is defined: `customElements.get('site-page')` (and header/footer) is not undefined.
2. Exactly one `<main>` in the page, including inside open shadow roots (shadow mode puts it in `site-page`'s shadow root), and exactly one skip link.
3. No `<script>`/`<link>` URL contains `/web-components/latest/` or `/cdn-v`; the URL pins `v1` or `vX.Y.Z`.
4. No console errors and no failed network requests for the component files (including `v1/uvalib-alerts.js` from the alerts CDN, unless `no-alerts` is set).
5. Accessibility, as in [reference/accessibility-testing.md](reference/accessibility-testing.md):
   - axe-core in Playwright, with Lighthouse's rules forced on plus the WCAG 2.1/2.2 AA and best-practice tags, reports **no violations at any impact level** on every page you changed, at desktop and phone widths, after the components upgrade (and in each open state: menus, dialogs, errors);
   - Lighthouse CI scores accessibility 1 (and layout shift ≤ 0.05) on those pages;
   - a keyboard-only pass (visible focus, skip link, Escape closes, focus returns) and a screen reader spot check found no problems.
     If you cannot run one of these, say so explicitly instead of reporting the page as accessible.
6. `no-shadow-dom` appears only where the host CSS is meant to own the styling.
7. A full header shows the library main navigation (unless the site deliberately set `no-main-nav`), and the page has no second hand-built copy of it.
8. `color-scheme-switch` appears only where the user asked for dark mode and the site's own content supports it; if it is set, the page passes the axe test in both Light and Dark.
9. A sub-site's name is `site-name` on `<site-page>`, not a hand-built title bar; buttons and search boxes in the content use the `.uvalib-button` / `.uvalib-input` / `.uvalib-search-form` classes, toggles carry `aria-pressed`, and every field has a label.
10. With analytics: no hand-written listener duplicates what the components already report, host-page tracking uses `data-uvalib-track`, and no event name holds a title, URL, search text or personal data.
11. The page has the Library favicon (the `<link rel="icon">` tag to `…/v1/icons/favicon.ico` with `sizes="16x16 32x32 48x48"`, or `<site-page favicon>`) or the site's own, no request for `/favicon.ico` fails, and no hand-made Library icon was added.

## 10. Keeping this skill current

This skill is a copy. `installed.json` next to this file records the package version it came from. When the user asks about updating it, or the page loads a newer component version than that, check it with `npx @uvalib/web-components@latest install-skill --check --dir <skills-dir>` (`<skills-dir>` is the folder that holds this skill, such as `.claude/skills`, `.agents/skills` or `~/.agents/skills`); it prints the update command when a newer release exists. `install-skill --force` updates the copies in this project (`.claude/skills` and `.agents/skills`), `--global --force` those in the home folder. The package ships other skills too (`uvalib-presentations`, for slide decks with `<uvalib-slides>`); `--skill <names>` (or `--skill all`) installs, checks or updates those instead.

## 11. Requesting components, features and fixes

When the components can't do what the page needs, ask the library team through the GitHub issues of [uvalib/reusable-web-library](https://github.com/uvalib/reusable-web-library/issues) instead of building a permanent copy of the chrome or a look-alike component:

- **New component:** a pattern that several Library sites share and no component covers (check this skill's list and [reference/components.md](reference/components.md) first). Form: `new-component.yml`.
- **Feature or change:** an existing component needs an option, a behaviour or a fix in what it renders. Form: `feature-request.yml`.
- **Bug:** a component misbehaves, looks wrong, or fails an accessibility check. Form: `bug-report.yml`.

How to do it:

1. **Search first**, including closed issues, so you add to an existing request rather than duplicating it:

   ```bash
   gh issue list --repo uvalib/reusable-web-library --state all --search "accordion in:title,body"
   ```

2. **Draft the issue and show it to the user before filing.** The repository is public: never include passwords, tokens, internal-only hostnames, patron or staff personal data, or private screenshots. Fill in the form's fields: what is needed, the public URLs of pages that need it, the existing library.virginia.edu or design-system pattern it should match, accessibility needs, the version in use (`installed.json`, the CDN `manifest.json` or package.json), and the workaround in place.
3. **File it only after the user says yes.** With the GitHub CLI signed in:

   ```bash
   gh issue create --repo uvalib/reusable-web-library --label enhancement --title "[New component]: accordion" --body-file issue.md
   ```

   Use `--label bug` and a `[Bug]: ` title for bugs, `[Feature]: ` for changes. If `gh` isn't available or signed in, give the user the form's link instead, for example `https://github.com/uvalib/reusable-web-library/issues/new?template=new-component.yml`, with the drafted text to paste. Report the issue's URL.

4. **Meanwhile:** build the smallest local workaround from the library's tokens (`--uva-*`), `base.css` classes and existing components, keep it accessible (section 9), and mark it in the code with a comment that links the issue, so it can be replaced when the component ships.
