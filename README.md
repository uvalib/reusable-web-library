# @uvalib/web-components

**[Open the component playground](https://uvalib.github.io/reusable-web-library/)** · **[Browse MCP App components](https://uvalib.github.io/reusable-web-library/#mcp)**

[![Tests](https://img.shields.io/endpoint?url=https%3A%2F%2Fuvalib.github.io%2Freusable-web-library%2Freport%2Fbadges%2Ftests.json)](https://uvalib.github.io/reusable-web-library/report/) [![Accessibility](https://img.shields.io/endpoint?url=https%3A%2F%2Fuvalib.github.io%2Freusable-web-library%2Freport%2Fbadges%2Faccessibility.json)](https://uvalib.github.io/reusable-web-library/report/) [![Lighthouse](https://img.shields.io/endpoint?url=https%3A%2F%2Fuvalib.github.io%2Freusable-web-library%2Freport%2Fbadges%2Flighthouse.json)](https://uvalib.github.io/reusable-web-library/report/#lighthouse)

Reusable web components for UVA Library sites, built with Lit and TypeScript:

- **Page chrome:** `<site-page>` (skip link, header with the library main navigation and live library alerts, one `<main>`, footer), `<site-alerts>` (the alerts, also usable alone), `<site-header>`, `<site-main-nav>`, `<site-footer>`, `<site-analytics>` and `<uvalib-analytics>` (Matomo, one element under two names) and `<site-style>` (legacy compatibility).
- **Navigation:** `<uvalib-breadcrumbs>` (the breadcrumb trail) and `<uvalib-contents>` (sub-navigation or a table of contents).
- **Cards:** `<uvalib-card>`, `<uvalib-card-grid>` and `<uvalib-pager>`.
- **Tabs:** `<uvalib-tabs>`.
- **Long pages:** `<uvalib-back-to-top>` (a “Back to top” button that appears once the top has scrolled away).
- **Long lists:** `<uvalib-show-more>` (the first N items of the page's own list or table, then “Show all N”).
- **Records:** `<uvalib-metadata>` (a record's details, credit, rights and how to cite) and `<uvalib-citation>` (a citation in several formats, with Copy citation).
- **Images:** `<uvalib-lightbox>` (an image viewer over plain links), `<uvalib-photo-grid>` (justified rows of thumbnails) and `<uvalib-image-regions>` (numbered region outlines on an image, with their list).
- **Maps:** `<uvalib-map>` (places on the page's own Leaflet map, sized by a count, with a linked list) and `<uvalib-floorplan>` (interactive multi-floor building floorplans for finding rooms, spaces, resources, LC call-number ranges, and step-free directions).
- **Search:** `<uvalib-filter>`, `<uvalib-date-range>`, `<uvalib-date-histogram>`, `<uvalib-combobox>` (a text field that suggests values as you type), `<uvalib-list-filter>` (a field that filters a long list on the page as you type), `<uvalib-filter-drawer>` (the filters as a sidebar, or a modal panel on phones), `<uvalib-dialog>` (a modal dialog for search tips, Cite or a short form) and `<uvalib-pagefind-search>` (with `pagefind.css`, the library theme for Pagefind static-site search).
- **Reading texts:** `edition.css` (reading styles for TEI texts converted to class-annotated HTML), and `edition-epub.css` / `edition-print.css` for the same texts as EPUB and PDF downloads.
- **Audio:** `<uvalib-audio>` (a long recording played by chapter: an audiobook, an oral history).
- **QR codes:** `<uvalib-qr>` (a QR code in the library's colours, for an event's page on a slide or a poster).
- **Trees:** `<uvalib-tree>` (a finding aid's collection, series, boxes and folders as an ARIA tree, with children loaded on demand and checkboxes for a request list).
- **Popular times:** `<uvalib-popular-times>` (how busy a place usually is, hour by hour, for each day of the week, with now marked and a live “busier than usual”).
- **Loans and holds:** `<uvalib-loan-status>` (a loan's or hold's status in words: due, due soon, overdue, recalled, ready for pickup, waiting; with an optional badge), and `loans.js`, the same wording and sort as plain functions.
- **Booking:** `<uvalib-time-slots>` (a time-slot availability grid for rooms, equipment and appointments, with a compact list view for narrow frames).
- **Slides:** `<uvalib-slides>` with `slides.css` (a talk in the Library look, with a presenter view and a reader view; its own import, not in the package index).
- **Library hours:** `<site-hours-section>`, `<library-weekly-hours>` and `<library-hours-setup>`.
- **Library events:** `<events-section>`.
- **Search results:** `<bento-box>` (library.virginia.edu/search), with its `<catalog-section>`, `<articles-section>`, `<libguides-section>` and `<website-section>`.

[library.virginia.edu](https://www.library.virginia.edu) and the UVA Library design system are the style authority: these components exist so sites use the real chrome instead of copying it. Change appearance only through the theming surface below.

## Quick start with a coding agent

The fastest route: install the agent skill, then ask your coding agent (Claude Code, Codex, Gemini CLI, GitHub Copilot, Cursor, Grok and others) to do the work. The skill teaches it which entry to load, how to pin versions, shadow vs light DOM, theming, alerts and hours, and how to check the result.

```sh
npx @uvalib/web-components install-skill            # this project, for every agent
npx @uvalib/web-components install-skill --global   # your home folder, for every project
```

It is an [Agent Skills](https://agentskills.io) folder (`SKILL.md` and its references), the open format most coding agents read. By default it goes into `.claude/skills/` (Claude Code) and `.agents/skills/` (the shared folder that Codex, Gemini CLI, GitHub Copilot, Cursor, Grok and other tools read); `--global` uses `~/.claude/skills/` and `~/.agents/skills/` instead. See [Installing the skill](#installing-the-skill) for agent-specific folders and the optional skills for library development and presentations.

Then ask, for example:

> Wrap this site's pages in the UVA Library `<site-page>` from the v1 CDN, with our own nav links in the header.

### Example prompts

Name the skill so the agent loads it, say what to keep, and ask it to audit before editing and to check accessibility before finishing. These are starting points; add your site's specifics.

**Brand a new or existing site**

> Use the uvalib-web-components skill to apply UVA Library branding to this site with the v1 CDN. First audit, with no changes: list how the current header, footer, navigation, buttons, forms and colours map to the library components and classes, and show me the list. Then wrap every page in `<site-page site-name="Our site name">` with our own links as site links, link `base.css` in `<head>`, replace hand-built buttons and search forms with the library classes, and move our colours onto the `--uva-*` tokens. Keep every page and URL working. Verify with the skill's accessibility testing guide and commit on a new branch; don't push until I approve.

**Migrate from the old components**

> Use the uvalib-web-components skill to move this project off the old `/web-components/latest/` and `cdn-v…` URLs and `@uvalib/<package>` npm names to `@uvalib/web-components` v1. List every old reference first, then change them following the skill's migration guide, keeping the markup working. Run the site's tests and check each page in a browser.

**Switch one library.virginia.edu page**

> Use the uvalib-web-components skill's "Switching library.virginia.edu" table to update the script URLs on the /hours page to v1. Change only the URLs, keep the markup, and tell me what to check after it's live.

**Add one pattern**

> Use the uvalib-web-components skill to add breadcrumbs to every page under /collections/ (Home › Collections › the collection) with `<uvalib-breadcrumbs>`, placed where `<site-page>` puts them.

> Use the uvalib-web-components skill to turn our collections list into a grid of clickable `<uvalib-card>`s (title and item count), and add `<uvalib-pager>` previous/next links to the reading pages.

> Use the uvalib-web-components skill to show each record's details with `<uvalib-metadata>` (creator, date, subjects, downloads with file sizes, rights and how to cite), and open our IIIF page images in `<uvalib-lightbox>` instead of a new tab.

> Use the uvalib-web-components skill to theme our Pagefind search with `<uvalib-pagefind-search>` and `pagefind.css`, keeping our index shards and filters.

**Dark mode, analytics and search pages**

> Use the uvalib-web-components skill to turn on the library's opt-in dark mode (Light / Dark / System in the header) and make our own CSS follow the `--uva-color-*` role tokens. Check contrast in both schemes.

> Use the uvalib-web-components skill to add Matomo analytics with `<site-page matomo-id="42">`. This is a single-page app, so record a page view per route; tag our own Download and Share buttons with `data-uvalib-track`.

**Check and fix accessibility**

> Use the uvalib-web-components skill's accessibility testing guide to add a Playwright + axe test matched to Lighthouse and a Lighthouse CI config to this project, run them on the home, a list, a detail and the search page in light and dark at phone and desktop widths, and fix what they find. Report anything you couldn't test.

**Ask for something the library doesn't have**

> Our pages need an accordion and the library has none. Use the uvalib-web-components skill to check the repo's issues for an existing request, then draft a new-component issue for uvalib/reusable-web-library (what it's for, our public page URLs, the library.virginia.edu pattern to match, accessibility needs). Show me the draft before filing it, and build a small accessible stopgap that links the issue.

**Keep it current**

> Update the uvalib-web-components skill in this project to the latest release, then check whether anything we use changed and needs updating.

### Installing the skill

`npx` fetches the package on the fly, so this works in any repository, including sites that only use script tags (it needs Node, not an npm dependency).

| Command                                | Installs to                                                                     |
| -------------------------------------- | ------------------------------------------------------------------------------- |
| `install-skill`                        | `.claude/skills/` and `.agents/skills/` in this project                         |
| `install-skill --global`               | `~/.claude/skills/` and `~/.agents/skills/`, for every project on this computer |
| `install-skill --agent gemini,copilot` | each named agent's own folder (add `--global` for the home folder)              |
| `install-skill --agent all`            | every folder below                                                              |
| `install-skill --dir <folder>`         | one folder of your choosing                                                     |
| `install-skill --list …`               | prints the folders it would use, and changes nothing                            |

| `--agent` | Project folder   | Global folder       | Read by                                                                                    |
| --------- | ---------------- | ------------------- | ------------------------------------------------------------------------------------------ |
| `agents`  | `.agents/skills` | `~/.agents/skills`  | the shared Agent Skills folder: Codex, Gemini CLI, GitHub Copilot, Cursor, Grok and others |
| `claude`  | `.claude/skills` | `~/.claude/skills`  | Claude Code (also read by Copilot, Cursor and Grok)                                        |
| `codex`   | `.agents/skills` | `~/.agents/skills`  | OpenAI Codex                                                                               |
| `gemini`  | `.gemini/skills` | `~/.gemini/skills`  | Gemini CLI                                                                                 |
| `copilot` | `.github/skills` | `~/.copilot/skills` | GitHub Copilot (cloud agent, CLI, VS Code and other IDEs)                                  |
| `cursor`  | `.cursor/skills` | `~/.cursor/skills`  | Cursor                                                                                     |
| `grok`    | `.agents/skills` | `~/.grok/skills`    | Grok                                                                                       |

The default (`claude` and `agents`) covers all of these. A tool that reads more than one of the folders (Copilot, Cursor and Grok read both `.claude/skills` and `.agents/skills`) may list the skill twice; the copies are identical, so it does no harm, or install for one folder with `--agent`. Agents check their folders when a session starts, so start a new session after installing. Add `--force` to replace an existing copy.

The installer defaults to `uvalib-web-components` for projects that use the library. Use `--skill` to select [`uvalib-web-components-development`](#the-library-development-skill) for work on the library itself or [`uvalib-presentations`](#the-presentations-skill) for slide decks. Pass comma-separated names to select multiple skills or `--skill all` to select every folder in `skills/`. Each skill goes to `<skills-folder>/<skill>` with its own `installed.json`. Use `--list` to see where each copy would go and `--check --skill …` to check the selected skills for updates.

Without the installer: copy `node_modules/@uvalib/web-components/skills/uvalib-web-components` into a skills folder, or point a chat assistant without skills at `https://unpkg.internal.lib.virginia.edu/web-components/v1/skills/uvalib-web-components/SKILL.md`. More in [docs/usage.md](docs/usage.md#agent-skill).

### The library development skill

Use `uvalib-web-components-development` when contributing to `uvalib/reusable-web-library`. It guides coding agents through adding or changing components, updating public exports and generated references, and verifying the result. Run this from the library checkout to install a project copy.

```sh
npx @uvalib/web-components install-skill --skill uvalib-web-components-development
```

To install the checkout’s copy, run `node bin/install-skill.mjs install-skill --skill uvalib-web-components-development` from the repository root.

### The presentations skill

`uvalib-presentations` teaches a coding agent to build, present, host and convert slide decks with [`<uvalib-slides>`](#slides) and `slides.css`. Install it in projects where you work on slide decks.

```sh
npx @uvalib/web-components install-skill --skill uvalib-presentations            # this project
npx @uvalib/web-components install-skill --skill uvalib-presentations --global   # every project
```

The same options as the main skill apply (`--agent`, `--dir`, `--list`, `--force`, `--check`). It covers:

- **Loading a deck:** its own import (`uvalib-slides.js` and `slides.css`, never through the main bundle, `base.css` or `<site-page>`), CDN or npm, pinned versions, and the tags with integrity hashes from `npx @uvalib/web-components sri <version> base.css slides.css uvalib-slides`.
- **Deck markup:** one `<section>` per slide, speaker notes in `<aside class="notes">`, the light and navy themes, and the layouts: title, section divider, two columns, quote, image, code, card grids, callouts, numbered steps, labelled lists, a chat mock-up and dense slides (markup for each in its `reference/slide-layouts.md`).
- **Presenting:** keyboard shortcuts, the presenter view in a second window, the pacer, full screen, and the events a deck's own demos hook into.
- **The 3D stage:** `effects="stage"` and impress-style positions (`data-x`, `data-y`, `data-z`, `data-rotate`, `data-scale`), when it loads and when it doesn't (reduced motion, no WebGL), and what it costs.
- **After the talk:** the reader view (`?view=read`), print and PDF with notes, a closing `<uvalib-qr>` slide, and hosting on GitHub Pages or static.lib.virginia.edu.
- **Converting an impress.js deck:** a step-by-step procedure and mapping table (steps to sections, positions rescaled to the 1920×1080 stage, notes moved from a speaker-notes file into each slide, demos kept as page scripts), with a worked example in its `reference/impress-conversion.md`.
- **Checks:** an accessibility checklist and a run-through to verify before presenting.

For example:

> Use the uvalib-presentations skill to build a 20-minute talk on our new study rooms as a `<uvalib-slides>` deck in the navy theme: a title slide, three sections, a card grid of the rooms, a closing slide with a QR code to the hosted copy, and speaker notes on every slide. Pin the CDN version with integrity hashes, and check it with the skill's accessibility checklist.

> Use the uvalib-presentations skill to convert index.html from impress.js to `<uvalib-slides>`, keeping the slides, their positions and the demos; move the notes from SPEAKER-NOTES.md into each slide. Show me the plan before editing, and commit on a new branch.

Update it like the main skill, with the same options plus `--force`: `npx @uvalib/web-components@latest install-skill --skill uvalib-presentations --force`.

### Keeping the skill current

Each install is a copy stamped with its package version (`installed.json` next to `SKILL.md`), so it does not change as this library does. Update it after a release with the same options you installed with, plus `--force`:

```sh
npx @uvalib/web-components@latest install-skill --force            # or: --global --force
```

`--check` compares the installed copies with the latest release on npm. It prints one line per copy, with that update command, only when a copy is missing or out of date, is silent when they are current, and never fails offline (`--strict` exits 1 when one is out of date, for CI). To be told automatically, run it when your agent starts a session; for Claude Code, a SessionStart hook in the project's `.claude/settings.json` (or `~/.claude/settings.json` with `--global` for the copies in your home folder):

```json
{
  "hooks": {
    "SessionStart": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "npx --yes @uvalib/web-components@latest install-skill --check"
          }
        ]
      }
    ]
  }
}
```

Agents with their own session-start hooks can run the same command; otherwise run it with `--strict` in CI. Projects that commit `.claude/skills/` and `.agents/skills/` get each update as an ordinary reviewed change.

To do it by hand, read on.

## Requests and bug reports

Ask for a new component, a feature or change in an existing one, or report a bug through [the repository's issues](https://github.com/uvalib/reusable-web-library/issues/new/choose). Each has a form: **New component**, **Feature or change request** and **Bug report**. The repository is public, so leave out passwords, tokens, internal-only hostnames and personal data. The agent skill knows the forms too: ask your agent to search the existing issues, draft one, and file it once you approve it (it uses the GitHub CLI, `gh`, or gives you the form's link).

## Test results

Every push to `main` is tested before the examples site is published, and the results go up with it: **[test report](https://uvalib.github.io/reusable-web-library/report/)**. Lighthouse takes about half an hour, so it runs alongside: the site goes up as soon as the tests pass, showing the previous Lighthouse results (marked as from an earlier commit), and is published again with this commit's when the audit finishes. It lists:

- **Tests:** every build and package test (Node) and every component test (Chromium; Firefox and WebKit run nightly and before each release), file by file, with each test's outcome.
- **Accessibility:** the axe-core checks, in shadow and light DOM, light and dark, held to WCAG 2.2 AA plus the extra rules Lighthouse enables. Lighthouse must also score 100 for accessibility on every example.
- **Lighthouse:** each example page's median performance, accessibility, best-practices, layout-shift and blocking-time results, against the budgets in [Quality checks](#quality-checks).

The badges above read the same report ([`report/results.json`](https://uvalib.github.io/reusable-web-library/report/results.json) has the numbers for scripts). Locally, `pnpm test`, `pnpm lhci` and `pnpm report` write it to `dist-site/report/`.

## Playground

Try every component and mode, edit the code, and share a link: <https://uvalib.github.io/reusable-web-library/>

Search by name, tag or task, or choose a category. [MCP Apps](https://uvalib.github.io/reusable-web-library/#mcp) lets you filter components by app (Busy Now, Item Details or My Account). Use the links above the editor to return to either collection. Each example has its own link, such as [`#weekly-hours`](https://uvalib.github.io/reusable-web-library/#weekly-hours). Copy link puts your edited files in the URL (`#files=…`), so the link opens with your changes; Reset goes back to the example. Old `playground.html` links, share links included, redirect to the page. The page also has [dark mode](#dark-mode): Light, Dark or System in the header (in the Menu on phones) switches the page and the editor; the previews run on another origin, so they keep their own scheme.

## Install

### CDN script tag (plain HTML, 11ty, Drupal templates)

```html
<link rel="stylesheet" href="https://unpkg.internal.lib.virginia.edu/web-components/v1/base.css" />
<script
  type="module"
  src="https://unpkg.internal.lib.virginia.edu/web-components/v1/site-page.js"
></script>
```

- `https://unpkg.internal.lib.virginia.edu/web-components/v1/<tag>.js` is the major alias. It follows releases within major 1 and is cached for about 5 minutes.
- `https://unpkg.internal.lib.virginia.edu/web-components/vX.Y.Z/<tag>.js` is an exact, immutable version. Use it to pin.
- `tokens.css` and `base.css` live at the same prefix (`.../v1/tokens.css`), and so does `analytics.js`, the analytics helpers for a page's own scripts (`trackEvent`, `trackSearch`, `createSearchTracker`; no element, no Lit; see [Analytics](#analytics)), and `catalog.js`, the catalog display helpers (see [Catalog records](#catalog-records-catalogjs)), and `loans.js`, the loan and hold status helpers (see [Loans and holds](#loans-and-holds)), and `floorplans/<library>.js` and `floorplans/index.js`, the library floor plans synced from LibCal (see [Library floor plans from LibCal](#library-floor-plans-from-libcal-floorplanslibraryjs)).
- Never use the legacy `/web-components/latest/` or `/web-components/cdn-v*` paths; they belong to the old components. See [migration](docs/migration.md).
- `site-page.js` also loads the header and footer. For Matomo, give `<site-page>` a `matomo-id` (it then loads the analytics code itself), or add `site-analytics.js` and a `<site-analytics>` element; see [Analytics](#analytics).
- Link `base.css` in `<head>` too. `<site-page>` installs the same page-level base styles itself, but only after the first paint, so without the link the page jumps once: the browser's default body margin goes away, and a heading's top margin stops collapsing through the not-yet-upgraded `<site-page>` (layout shifts Lighthouse counts on every page). With the link, `<site-page>` also stays invisible until its script has run, so its content never paints above where the header goes; if the script fails to load, the content appears anyway after two seconds. Sites with `no-global-styles` skip `base.css`, as that attribute turns those styles off.

#### Subresource Integrity (exact versions only)

An exact version never changes (it is served `immutable`, with `access-control-allow-origin: *`), so its tags can carry `integrity`: the browser then refuses a file whose bytes differ from the hash. Add `crossorigin="anonymous"` with it, or the check fails and the file is blocked.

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

- **The hashes** are in that version's `manifest.json` (`…/vX.Y.Z/manifest.json`, also `dist-cdn/manifest.json` in the npm package): `integrity` has a `sha384-…` for every file of the version (entries, `chunks/…`, CSS, source maps, the skills' files), and `dependencies` lists every file each JS entry imports, statically or lazily. Releases after 1.14.0 have them. `npx @uvalib/web-components sri X.Y.Z site-page base.css` prints the tags above, filled in, with the import map below (`--manifest <file>` reads a local manifest instead of the CDN's).
- **Never on the `v1` alias.** Its files change with every release, so a hash written today blocks the file after the next release and the page loses its components.
- **Chunks are not covered by the entry's hash.** `integrity` on a module `<script>` checks that file only; the chunks it imports (Lit, shared code, and lazy ones such as `<uvalib-slides>`' 3D stage with three.js, or `<uvalib-floorplan>`'s routing chunk) are fetched by the module itself. An import map's `integrity` section covers them: one URL and hash per file in the entry's `dependencies`. Chromium-based browsers (Chrome and Edge 127 and later) check it; check Safari's and Firefox's current support (MDN's `<script type="importmap">` page) before relying on it there. A browser that does not support it ignores the section and loads the chunks unchecked. The import map must come before every module script on the page; if the page already has one, add the `integrity` section to it.

```html
<!-- From …/vX.Y.Z/manifest.json: dependencies["site-page.js"], each with its integrity. -->
<script type="importmap">
  {
    "integrity": {
      "https://unpkg.internal.lib.virginia.edu/web-components/vX.Y.Z/chunks/UvalibElement-….js": "sha384-…",
      "https://unpkg.internal.lib.virginia.edu/web-components/vX.Y.Z/site-alerts.js": "sha384-…"
    }
  }
</script>
```

The same from the manifest in a build step (Node 22 or later):

```js
const base = 'https://unpkg.internal.lib.virginia.edu/web-components/vX.Y.Z';
const m = await (await fetch(`${base}/manifest.json`)).json();
const entries = ['site-page.js'];
const files = [...new Set(entries.flatMap((e) => m.dependencies[e]))];
const importMap = {
  integrity: Object.fromEntries(files.map((f) => [`${base}/${f}`, m.integrity[f]])),
};
```

Data and images the elements fetch at run time (alerts, hours, the logo) are not covered by any of this.

### Browser requirements

Use a browser with JavaScript modules and Custom Elements, plus Shadow DOM for components rendered in shadow mode. Individual components can need additional APIs.

- `<uvalib-filter>` uses `Array.prototype.toSorted` when available. Older browsers sort a copy of the buckets.
- `<uvalib-pagefind-search>` uses promises and `MutationObserver`, plus `URL`, `URLSearchParams` and the History API for URL syncing. Both UI readiness and filter loading work without `Promise.withResolvers`. No polyfill is needed for that method.

### Runtime scripts and Trusted Types

Treat alerts, Pagefind and Matomo locations as trusted deployment configuration. Keep them out of visitor input, query strings and editable records. The entry's integrity hash covers only that entry. To limit the scripts the components request, set the relevant lists on the document root before loading the library.

```html
<html
  data-uvalib-alerts-origins="https://d2q6t6fdv76k7r.cloudfront.net"
  data-uvalib-pagefind-origins="self"
  data-uvalib-matomo-origins="https://analytics.lib.virginia.edu"
></html>
```

Each list is independent. Omit it to keep HTTP(S) locations open, or leave it empty to block that loader. Use space-separated exact origins (scheme, host and optional non-default port, without a trailing slash or path). `self` means the page origin even when a `<base>` changes how relative URLs resolve. URLs with credentials or other schemes are rejected. Include `https://dzfvxb8mejnv6.cloudfront.net` for staging alerts. For self-hosting, include your server's origin and configure the paths on the components.

| Integration | To use a pinned build, arrange this before component startup                                                                                                                                                                                                                                       |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Alerts      | Load a versioned `uvalib-alerts.js` module or its classic `uvalib-alerts.iife.js` build. The library recognizes the script or registered element. Keep `alerts-src` pointed at your trusted data service.                                                                                          |
| Pagefind    | Load your versioned `pagefind-ui.js` so `window.PagefindUI` is ready. Allow the configured `bundle-path` and all effective index origins, including `merge-index` and `options` overrides. The policy checks these even with a preloaded UI. A rejected path shows the search unavailable message. |
| Matomo      | Configure the site's own tracker and page view, including `setSiteId` on `window._paq`, and load its pinned `matomo.js`. The component forwards events without booting a second tracker. For library-managed startup the list checks both the script and tracker endpoint.                         |

Use immutable versions and integrity hashes on host-owned script tags when available. The lists check initial destinations. They cannot revoke existing code or control redirects, downstream imports or third-party data requests. Apply the site's [Content Security Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy) as well.

With [Trusted Types enforcement](https://developer.mozilla.org/en-US/docs/Web/API/Trusted_Types_API), preload compatible integrations in HTML and allow Lit's `lit-html` policy when restricting policy names. The library adds no default policy. Pagefind 1.5.2's stock UI writes HTML strings and cannot render search results under strict enforcement. Our [strict Chromium fixture](test/trusted-types.test.mjs) uses the real Pagefind index with `createInstance({ noWorker: true })` and a minimal DOM-only renderer supplied as `window.PagefindUI`. That fixture demonstrates the integration boundary. Sites need their own compatible renderer for strict enforcement.

### npm (bundled apps)

```sh
npm i @uvalib/web-components
```

```js
import '@uvalib/web-components/site-page.js'; // registers site-page, site-header, site-main-nav and site-footer
```

The define entries are `site-page.js`, `site-header.js`, `site-main-nav.js`, `site-footer.js`, `site-analytics.js`, `uvalib-analytics.js`, `site-style.js`, `uvalib-filter.js`, `uvalib-date-range.js`, `uvalib-date-histogram.js`, `site-hours-section.js`, `library-weekly-hours.js`, `library-hours-setup.js`, `events-section.js`, `bento-box.js` and `uvalib-pagefind-search.js`. The package root (`import '@uvalib/web-components'`) exports the classes only and registers nothing. To use a class such as `SitePage` directly, also import the define entries. CSS is available as `@uvalib/web-components/tokens.css`, `base.css`, `pagefind.css` (the Pagefind theme, see [Static-site search](#static-site-search-pagefind)) and `cms-decap.css` (Decap CMS's editor, see [Git-based CMS editors](#git-based-cms-editors-decap-cms)). `@uvalib/web-components/analytics.js` has the analytics helpers on their own (`base.js` exports them too), and `@uvalib/web-components/catalog.js` the catalog display helpers (only there; see [Catalog records](#catalog-records-catalogjs)), and `@uvalib/web-components/loans.js` the loan and hold status helpers (only there; see [Loans and holds](#loans-and-holds)). `@uvalib/web-components/floorplans/<library>.js` is one library's floor plans from LibCal, and `floorplans/index.js` the list of libraries (see [Library floor plans from LibCal](#library-floor-plans-from-libcal-floorplanslibraryjs)). Do not load the same component from both the CDN and npm on one page.

## Quick start

```html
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

Use one `<site-page>` per page. It renders the skip link, the header, a single `<main id="main-content">` and the footer around your content, so do not add your own `<main>`, skip link, header or footer. Put content for a band above the footer in an element with `slot="pre-footer"`. Tool and app-like pages where the site footer does not belong (such as this repo's examples page) add `no-footer`, which hides the footer and any pre-footer band. Live library alerts are shown by default (see [Alerts](#alerts)). Third-party sites use `<site-page header-variant="vendor">`. Links default to `root-link-domain="https://www.library.virginia.edu"`.

For a footerless page that loads native CDN modules, use `site-page.js#defer-footer` in place of `site-page.js` and keep `no-footer` on the page. Removing the attribute loads the footer and displays the original pre-footer content. The ordinary entry continues to start registering standalone footers on import, even if no page is mounted. Choose one entry per document. See [delivery measurements and compatibility](docs/page-delivery.md).

### Favicon

The package ships the Library's own favicon, the one library.virginia.edu serves, unaltered: an ICO holding 16×16, 32×32 and 48×48 images, at `icons/favicon.ico` (CDN `https://unpkg.internal.lib.virginia.edu/web-components/v1/icons/favicon.ico`, or under a pinned `vX.Y.Z/`; npm `@uvalib/web-components/icons/favicon.ico`, file `dist/icons/favicon.ico`). The CDN serves it as `image/vnd.microsoft.icon`. Copy this tag into the `<head>`:

```html
<link
  rel="icon"
  href="https://unpkg.internal.lib.virginia.edu/web-components/v1/icons/favicon.ico"
  sizes="16x16 32x32 48x48"
/>
```

Leave out `type`: browsers recognise the ICO themselves, and a `type` they do not accept makes them skip the link. Or let `<site-page>` add it: `<site-page favicon>` (off by default) appends that same link to the `<head>`, pointing at the copy beside the loaded script on the CDN (the pinned version's, if the script is pinned) and at the CDN's v1 copy in the npm build. It adds nothing when the document already has a `<link rel="icon">` (or `shortcut icon`, any case), so a site that sets its own icon keeps it, and nothing in an embedded view (`<html data-uva-embedded>`, an MCP App frame), whose host owns the tab. The link stays when `<site-page>` is removed (the tab keeps its icon), and removing the attribute removes only a link `<site-page>` added. A site with a strict `img-src` Content Security Policy must allow `unpkg.internal.lib.virginia.edu`, or copy the npm file to its own host and write the tag itself; an app whose head manager (react-helmet, Next.js metadata) adds icons later should write the tag there instead of setting `favicon`.

There is no official SVG icon, 180px `apple-touch-icon` or web app manifest icon set yet (library.virginia.edu and www.virginia.edu serve only ICOs), so none is shipped: the Library's logo rules forbid redrawing, cropping or recolouring the mark, and custom sizes and formats are requested from Library Communications through their ACE request form. When official files exist they will be added beside it under `icons/`, with their tags here.

Caveat: replacing a light-mode `<site-page>`'s children wholesale (`innerHTML` or `textContent`) destroys the chrome. Append content, or update a container inside it.

### Site navigation

A site with its own navigation puts it in the header instead of the library utility links (My account, Ask a Librarian, Hours, Give, Alerts, Search). Give `<site-page>` (or a standalone `<site-header>`) `<a slot="site-links">` children:

```html
<site-page site-links-label="Web components">
  <a slot="site-links" href="./" aria-current="page">Examples</a>
  <a slot="site-links" href="https://github.com/uvalib/reusable-web-library#readme">README</a>
  …page content…
</site-page>
```

The links replace the utility links in both the inline nav on wide screens and the Menu popover on narrow ones, in order. Their `href` is used as written (not joined to `root-link-domain`), and `aria-current`, `target`, `rel` and `hreflang` are kept; mark the current page with `aria-current="page"`, which is shown bold with a thick underline. `site-links-label` names the nav (default `Site`; the popover's nav is "… menu"). Adding, removing or editing the links later updates the header. Children that are not `<a href>` with text (a link with empty or whitespace-only text has no accessible name), or whose href is not http(s), mailto, tel, relative or a fragment (`javascript:`, `data:` and other schemes are never rendered as links), are ignored with a console warning. Without site links the header is unchanged. The `vendor` header variant ignores site links and keeps its reduced link set.

### Site name

A sub-site (Electronic Text Collections, a digital exhibit, a project site) names itself in the header with `site-name` on `<site-page>` (or a standalone `<site-header>`):

```html
<site-page site-name="Electronic Text Collections" site-name-href="/">…page content…</site-page>
```

The name sits after the library logo, past a thin divider, in the header's text colour, as a link to the site's home: `site-name-href`, default `/` (an href that is not http(s), mailto, tel, relative or a fragment links to `/`, with a console warning). The logo still links to library.virginia.edu. The links have distinct names, each starting with its visible text (for voice control): "UVA Library home" and "Electronic Text Collections home". The name is not a heading, so the page keeps its own `<h1>`. On wide screens it shares the logo row and wraps to at most two lines without making the header taller, so keep it short (about 30 characters fit on one line from 1200px). When the links would not fit beside it on one line (with `color-scheme-switch`, or many site links, mostly between 993px and 1199px), the name moves under the logo, as on phones, so the links are laid out exactly as without a name and never overflow; the header is then taller by the name's lines. At 992px and below it gets its own lines under the logo, so it wraps cleanly on phones with no horizontal scroll. It works in light DOM and with the `vendor` variant (a vendor-hosted site can name itself too). A click reports `['site-header', 'site-name-click']`. Without `site-name` the header is unchanged.

### Main navigation

Every full header shows the UVA Library main navigation, as on library.virginia.edu: About, Using the Library, Research & teaching support and Get help. It is on by default for `<site-page>` and a standalone `<site-header>`, with or without site links. Above 992px it is a full-width row under the logo row, with the brand-blue rule under it; at 992px and below it leads the Menu popover as accordions, above the utility or site links. The `vendor` header variant never shows it.

- **Turn it off** with `no-main-nav` on `<site-page>` or `<site-header>`. The header is then exactly what it was before the main navigation existed.
- **Its name** is "Main" (`main-nav-label` changes it). Exactly one main navigation landmark is visible at a time: the row above 992px, the accordion inside the open Menu popover at 992px and below (and none while the popover is closed).
- **Replace its links**, in this order of precedence:
  1. A `<nav slot="main-nav">` child of `<site-page>` or `<site-header>`. `<li><a href>` is a direct link; `<li><span>Group</span><ul><li><a href>…</a></li></ul></li>` is a group. The source markup stays hidden; adding, removing or editing it later updates the header. Invalid entries are skipped with one console warning, and links nested deeper than a group are shown in their group.
  2. The `items` property of a standalone `<site-main-nav>` (`MainNavItem[]`: `{ label, href }` or `{ label, items: [{ label, href }] }`). `<site-page>` and `<site-header>` have no such property; use the slot or `main-nav-src` there.
  3. `main-nav-src` on `<site-page>` or `<site-header>` (`items-src` on `<site-main-nav>`): a URL of JSON in the same shape, which needs CORS. The bundled menu shows until it loads. It is tried twice, a second apart, and each attempt times out after 10 seconds. If both fail (network errors, timeouts, or no valid entries), after about 21 seconds at worst, the bundled menu stays and `site-main-nav-error` is fired once, with `detail` `{ src, message }`.
  4. Otherwise: the bundled snapshot of the live menu.

  Try the [main navigation example](https://uvalib.github.io/reusable-web-library/#main-navigation) to compare the default menu with a custom list of links.

  ```html
  <site-page>
    <nav slot="main-nav">
      <ul>
        <li><a href="/exhibits">Exhibits</a></li>
        <li>
          <span>Collections</span>
          <ul>
            <li><a href="/collections/maps">Maps</a></li>
          </ul>
        </li>
      </ul>
    </nav>
    …page content…
  </site-page>
  ```

- **Links:** relative hrefs are joined to `root-link-domain`; absolute ones are kept as written, and fragment-only ones (`#…`, a hash route) stay on the page. Every source (markup, `items`, `items-src`) is checked the same way: a link whose destination, resolved against the document's base URI, is not http(s), mailto, tel, relative or a fragment (`javascript:`, `data:`, …) is an invalid entry, and a group left with no links is skipped. A `root-link-domain` that is not an http(s) URL or a path on the site (in the header, the main navigation or the footer) is ignored for library.virginia.edu, with a console warning. A plain click on a link closes the open group and the Menu popover, so a single-page app that handles the navigation in place leaves nothing open; a modified click (new tab or window) does not.
- **Keyboard:** it is a disclosure navigation (buttons with `aria-expanded` and lists of links), not an ARIA menu, so Tab moves through everything as usual. Click, Enter or Space opens or closes a group, and only one is open at a time. Escape closes it and returns focus to its button. ArrowDown on an open group's button moves into its links; the arrow keys, Home and End move between the group buttons and between a group's links. On wide screens a group also closes when focus leaves the navigation or on a click outside it. Nothing opens on hover.
- **Current page:** the link matching the page's URL (host and path; the query, the hash, a trailing slash and a leading `www.` are ignored) gets `aria-current="page"`, and its group's button `aria-current="true"`. Both are shown bold with a thick orange underline, not by colour alone. When two links differ only by hash, one is marked: the one with the page's hash, else the one without a hash; if every one has a hash, the first while the page has none, and none for a hash none of them has (a hash route the menu does not list). The marking follows same-document navigations (`popstate`, `hashchange`, and the Navigation API's `currententrychange` where the browser has it), so a single-page app that changes the URL needs nothing more. An app whose route is not its URL sets `main-nav-current` on `<site-page>` or `<site-header>` (`current` on `<site-main-nav>`) to the URL to mark; while it is set, the location is not followed.
- **Keeping it current:** the menu is a snapshot of the desktop "Main navigation" menu on library.virginia.edu, committed in `src/components/site-main-nav/main-nav-data.ts`. There is no runtime fetch. `pnpm sync:main-nav` regenerates it from the live home page (the desktop menu is canonical; Drupal's separate "Mobile Main Nav" menu has drifted and is ignored). Review the diff and release.
- **Accessibility:** focus rings sit inside the controls and keep 3:1 contrast (orange on white, brand blue on the grey of a hovered or open group). In forced-colors mode the open panel keeps an edge and the open group and hovered controls are outlined.
- **Header height:** above 992px the header is about 54px taller (the main navigation row). At 992px and below it is unchanged.

### Alerts

`<site-page>` shows live UVA Library alerts by default, drawn by this library's `<site-alerts>` in library.virginia.edu's look. The data comes from the [alerts project](https://github.com/uvalib/uvalib-alerts): its `<uvalib-alerts>` element, released separately and loaded at runtime from the alerts CDN, now only provides the data (alerts, live updates, dismissals and regional matching), used headless; its own UI is no longer rendered. One `<script type="module" src="{base}v1/uvalib-alerts.js">` is added to `<head>`, once per document however many pages there are, and not at all if `<uvalib-alerts>` is already defined or a script with that `src` is already present. `<site-alerts>`' own code is loaded only while alerts are on.

| Attribute    | Default      |                                                                                                                                                    |
| ------------ | ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `alerts-env` | `production` | `production` or `staging`. Any other value logs one console warning and uses production.                                                           |
| `alerts-src` |              | Base URL holding `config.json`, `alerts.json` and `v1/uvalib-alerts.js`. Overrides `alerts-env`; for a custom domain, local development and tests. |
| `no-alerts`  | off          | Render no alert elements and load no script.                                                                                                       |

The bases are `https://d2q6t6fdv76k7r.cloudfront.net/` (production) and `https://dzfvxb8mejnv6.cloudfront.net/` (staging), exported as `ALERTS_PRODUCTION_SRC` and `ALERTS_STAGING_SRC`; they move to `alerts.lib.virginia.edu` and `alerts-staging.lib.virginia.edu` once those names exist. The vendor header variant gets the same default.

Alerts render where Virgo shows them, inside landmarks: the header banner (`<site-alerts show="header">`) full-bleed at the very top of the header (flush with its top and both edges, after the skip link and before the logo row); the alert list (`show="list"`) in a full-bleed band directly under the header and above `<main>`, a `<section class="alerts-list" aria-label="Library alerts">` region that is hidden while the list has nothing to show; and the page-targeted regional alerts (`show="regional"`) as the first child of `<main>`, inside its padding and before your content. `<main>`'s own padding is unchanged. `<site-header>` has an `alerts` slot for the banner, but a standalone header never loads anything. Changing `no-alerts` later adds or removes the alerts. Changing `alerts-env` or `alerts-src` later re-points the alerts at the new base without loading the code again. `alerts-src` is resolved against the document's base URL, with any query or hash dropped. If the script fails to load, one console warning is logged per URL, nothing is shown, the page is otherwise unchanged, and a later corrected `alerts-src` or env (or another page) tries again. In light mode (`no-shadow-dom`) these are real children (`<site-alerts no-shadow-dom>`): the regional one is the first child of `<main>`, the banner the first child of the header's `<header>`, and the `section.alerts-list` band sits between `<site-header>` and `<main>`, so host CSS such as `main > :first-child` or `site-header + *` matches them.

**The look and accessibility** (WCAG 2.2 AA, and AAA for alerts as the Library's web standard asks):

- Header banner: teal, centred, the title in bold then ":", a polite `role="status"`.
- List alerts, most severe first: critical (red), warning (yellow) and information (blue), each with a 10px left border, the theme's severity icon (decorative) and a visually hidden "Critical:", "Warning:" or "Information:" before the title, so severity is never colour alone. Titles are `<h2>` (as on library.virginia.edu; `heading-level` changes them on a `<site-alerts>`). Only critical alerts are an assertive `role="alert"`. Warning and information alerts have a 44px dismiss button, `aria-label="Dismiss alert: <title>"`; after a dismissal focus moves to the next alert (its button) or, with none left, to `<main>`, never to `<body>`. Information alerts stay listed until the reader closes them, as on library.virginia.edu (the alerts service marks them "seen" on arrival, Virgo's rule for its Alerts menu, so `<site-alerts>` keeps its own per-site record of what was closed, in localStorage under `<storage-key>:site-alerts-closed`); a closed warning is also dismissed in the alerts service. Closings are per site and sync across tabs.
- Regional alerts: yellow (warning) or teal (information) boxes with a visually hidden severity.
- Text is 7:1 or more on every alert background in light and dark (body text 10.1–13.0:1 light, 8.0–12.0:1 dark), icons follow the text colour, and the focus ring is the text colour on the alert's background. Under forced colors every alert keeps a system-colour border. library.virginia.edu's yellow and teal borders are decorative (1.7:1 and 2.0:1 on white); the icon, the hidden label and the background carry the alert.
- Alert bodies are server-sanitized HTML; where the browser has `setHTML()` it re-applies the alerts project's allowlist.

**`<site-alerts>` on its own.** Pages without `<site-page>` can use the element directly (`site-alerts.js`; npm `@uvalib/web-components/site-alerts.js`): `show` is `header`, `list`, `regional`, `sitewide` (header and list) or `all` (default), with `alerts-env`, `alerts-src`, `heading-level`, `storage-key` (the localStorage key for dismissals), `no-shadow-dom` and `no-style`. However many there are, one hidden headless `<uvalib-alerts>` per document (per base and storage key) feeds them all; the first `<site-alerts>` creates it at the end of `<body>` and the last one removes it. Sites that used the alerts project's UI (`<uvalib-alerts show="…">` with its script) can switch to `<site-alerts show="…">` with `site-alerts.js`; drop their own `uvalib-alerts.js` script, which `<site-alerts>` loads itself.

Do not add another `<site-alerts>` or `<uvalib-alerts>` inside a `<site-page>`. An app that renders alerts itself (Virgo uses the component headless) sets `no-alerts`.

**Content Security Policy:** a site with a CSP must allow the alerts host in `script-src` (the component) and `connect-src` (`config.json` and `alerts.json`), plus the AppSync realtime socket in `connect-src`:

```text
script-src  https://d2q6t6fdv76k7r.cloudfront.net;
connect-src https://d2q6t6fdv76k7r.cloudfront.net wss://*.appsync-realtime-api.us-east-1.amazonaws.com;
```

(Use the staging host, or your `alerts-src` host, instead where that applies.) Alert bodies can include images, so allow their hosts in `img-src` too. Alert bodies are inserted as HTML, so a page that enforces Trusted Types (`require-trusted-types-for 'script'`) is incompatible with the alerts; use `no-alerts` there.

### Printing

When a visitor prints a page (meeting minutes, a finding aid, an article), `<site-page>` prints only the content: the skip link, the header (with the main navigation and the header alert), the alert list band, the regional alerts, the breadcrumbs, the pre-footer band and the footer are left out, and `<main>` loses its side gutters. The content prints black on white, a dark scheme prints light, and the content's links are black and underlined, so they are told apart without colour. A short line above the content says where the page came from: “UVA Library — ” followed by the `site-name` (or else the page's `<title>`) and the page's URL, refreshed just before printing so a single-page app prints its current route. It is CSS generated content in a print-only rule, so screen readers never meet it on screen.

```html
<!-- Print the page as it is shown, header and footer included. -->
<site-page print-chrome> … </site-page>
```

- **`print-chrome`** keeps the header, alerts, breadcrumbs and footer in print (the scheme still prints light).
- **Both modes:** the rules are in `<site-page>`'s own styles (shadow or `no-shadow-dom`); the link colours and the light scheme come from the page-level base styles, so with `no-global-styles` the links keep your own print colours. With `no-style` none of this applies: print styles are yours.
- **Your own print rules** still apply: hide a sidebar or a back-to-top button of your own with `@media print { … }`. Browsers print the title and URL in the page margins too unless the visitor turns that off.

## Breadcrumbs

`<uvalib-breadcrumbs>` is the breadcrumb trail, with library.virginia.edu's look (slash separators, underlined `--uva-blue-alt-dark` links) at body size (1rem), as the design system asks. Entry: `uvalib-breadcrumbs.js` on the CDN, `@uvalib/web-components/uvalib-breadcrumbs.js` on npm. Inside `<site-page>` give it `slot="breadcrumbs"` and load both scripts:

```html
<script
  type="module"
  src="https://unpkg.internal.lib.virginia.edu/web-components/v1/site-page.js"
></script>
<script
  type="module"
  src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-breadcrumbs.js"
></script>
<site-page>
  <uvalib-breadcrumbs slot="breadcrumbs">
    <a href="/">Home</a>
    <a href="/research-and-teaching">Research &amp; teaching support</a>
    <span>Writing &amp; publication</span>
  </uvalib-breadcrumbs>
  <h1>Writing &amp; publication</h1>
</site-page>
```

- **Markup.** A `<nav aria-label="Breadcrumb">` (`label` changes the name) holding an `<ol>`, one `<li>` per step. The slashes are `aria-hidden` elements, so screen readers do not read them. The last step is the current page: a `<span aria-current="page">`, or a link with `aria-current="page"` when it has an href.
- **The trail as children.** `<a href>` children, ending with the current page as a text-only element (`<span>Writing</span>`) or a link (`<a href="…" aria-current="page">`). The last child is always the current page; an earlier child without an href is shown as plain text (a level with no page of its own). Hrefs are used as written (relative, hash routes); an href with another scheme than http(s), `mailto:` or `tel:` (such as `javascript:` or `data:`) makes that step plain text, with one console warning. Children with no text, and bare text, are skipped with one console warning. The trail follows changes to the children (added, removed, href and text), so a single-page app can rewrite them on each route. An empty trail renders nothing and, in `<site-page>`, takes no space.
- **Back to the search.** On a record reached from search results, give the Search crumb `data-return-from` with the search page's path (or several, separated by spaces): `<a href="/" data-return-from="/">Search</a>`. When the visitor came from that page on the same site with a query string (`document.referrer`; a trailing slash or `index.html` does not matter), the crumb links back to that search (`/?q=budget&date_start=2023`) instead of a blank one; its text stays the same. Otherwise (a new tab, another page, another site, no query, or a `Referrer-Policy` that sends no path) it keeps its href. Nothing is stored or sent. Referrers never carry the hash, so a hash-routed search cannot be returned to this way. In `items` the same is `returnFrom`. No inline script rewriting the crumb is needed.
- **Single-page apps.** The trail is drawn from copies of the children, so a router's own click handlers on them don't run. A plain click on a trail link fires `uvalib-breadcrumbs-navigate` (`detail: { href, index }`, bubbling, cancelable): cancel it with `preventDefault()` and navigate in the app (the click's own navigation is then prevented). Hash links need nothing.
- **The trail as data.** Apps that build it in JavaScript (React, Vue) set the `items` property: `el.items = [{ label: 'Home', href: '/' }, { label: 'Search' }]`. While set it wins over any children; assign a new array to change it, `undefined` to go back to the children. Entries without a label are skipped with one warning.
- **Placement.** In `<site-page>` the trail sits where library.virginia.edu puts it: after the header and the alert list band, before `<main>` and outside it, so the skip link lands past it, lined up with `<main>`'s content (same max width and 40px side padding, 16px above). In light mode (`no-shadow-dom`) it is moved there as a real child of `<site-page>`, never into `<main>`. Without a `slot="breadcrumbs"` child the page is unchanged. Elsewhere it is an ordinary block: put it first in the page content, above the `<h1>`.
- **Styles.** Links `--uva-color-utility-link` (else `--uva-blue-alt-dark`, #005679, as on library.virginia.edu), underlined; a linked current page in the text colour; the slash in `--uva-color-text-muted` (else `--uva-grey-dark`); the current page in the text colour; the library focus ring. Long trails wrap (no horizontal scroll at 320px). It follows dark mode through the role tokens. `no-style` keeps only the structure (an inline list without bullets or indent, the separators' spacing); light DOM styles are scoped to the tag in `@layer uvalib`, so a site's own CSS wins.

## Cards

`<uvalib-card>` is one summary: a collection (title and “N texts”), a photo, or anything similar. `<uvalib-card-grid>` lays those cards out. `<uvalib-pager>` is the previous/next row on a reading page, or a numbered page list. Entries: `uvalib-card.js`, `uvalib-card-grid.js` and `uvalib-pager.js` on the CDN, and the same paths under `@uvalib/web-components/` on npm.

For dense results, set `compact` on the grid to tighten its gaps and the padding inside cards, or on an individual card. Text size and checkbox targets stay the same. Measure the rendered content before choosing how many results to show in a short frame. Set `card.hidden` to remove its list item and gap while retaining its position and selection. After rendering more results call `pager.loaded()` with the grid linked by `for`, or pass the first new card. Focus moves to its checkbox or title link, including in shadow DOM.

Use `<uvalib-card href="/record/1" new-tab>` for a title link that opens in a new tab. The notice belongs to the link alone. A selectable card's checkbox still reads “Select” followed by the title. Without a safe link the attribute has no effect.

```html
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
<site-page>
  <h1>Collections</h1>
  <uvalib-card-grid>
    <uvalib-card href="/collections/early-american-fiction/">
      <span slot="heading">Early American Fiction</span>
      128 texts
    </uvalib-card>
  </uvalib-card-grid>
  <uvalib-pager
    prev-href="/text/eaf375v1/d8/"
    prev-label="The opening"
    next-href="/text/eaf375v1/d10/"
    next-label="What follows"
  ></uvalib-pager>
</site-page>
```

- **A clickable card.** `href` makes the heading the link, and a CSS pseudo-element stretches that link over the card, so the whole card is one destination. The arrow is only a visual aid. Never wrap the card in an `<a>`. A clickable card must not contain another link, button or other control: the stretched link would cover it, and a link inside a link is invalid. The heading needs an accessible name (text, or an image alt or label); otherwise the link is hidden. A static card (no `href`, or an empty or unsafe one such as `javascript:`) has no stretch, so its excerpt may contain links. An unsafe href is shown as plain text, with one console warning.
- **Slots.** `media` (an `<img>` with a real alt, or `alt=""` when the heading already names it), `badge` (for example “13 photos”, over the image), `heading`, `meta` (a date in `<time>`, or a byline), `chip` (one element per category), `actions` (links or buttons on a static card, such as “Read the story” and “Photos (132)”) and the default slot for the excerpt. A clickable card must not contain an actions row: the stretched link would cover those controls, and the card warns once.
- **Circle media.** `media-shape="circle"` draws the media as a centered circle for a person or avatar. The image keeps its alt, and the count badge still sits on it. Any other value is ignored, with one warning.
- **Heading level.** Unset, it is one below the nearest heading before the card, or 3 when there is none (the same rule as `<events-section>`). `heading-level` (1–6) wins.
- **The grid.** A list, so a screen reader announces how many cards there are. Columns follow the grid’s own width: four above 992px, two through 767px, then one. Cards in a row match the tallest. `min-card-width` (a length such as `16rem`) switches that to `auto-fill` / `minmax`; anything else is ignored, with one warning. Only `<uvalib-card>` children are listed.
- **Previous/next.** `prev-href` and `next-href` (either may be omitted; with neither, nothing is rendered). Each link shows a “Previous” or “Next” kicker and, when set, `prev-label` or `next-label`. A long title truncates; the full text stays in the accessible name. The links use `rel="prev"` and `rel="next"`. The landmark’s name is `label`, or “Sections”.
- **Numbered pages.** Set `pages` (a positive count; it wins over previous/next, with one warning if those are set too). `page` is the current page, clamped to that range, and is text with `aria-current="page"`, not a link. Other pages use `href-template`, which must contain `{page}` (the default is `?page={page}`). A long range keeps the first page, a window around the current page, the last page, and an ellipsis where numbers are skipped. The landmark’s name is `label`, or “Pagination”.
- **One landmark name.** Two pagers with the same accessible name fail the accessibility check. Give the second a different `label`.
- **Before the script runs.** base.css draws the pager invisibly from its attributes, laid out as it will be, so the text under a top pager does not move when it upgrades. Put the titles in `prev-label` and `next-label` (not set later from script) for the hold to be exact. Numbered pages are exact except near the end of a long range on a container of about 280–310px. For load more, set `has-more="false"` on the last page: without it the button's room is held. If the script never loads, the space stays empty (nothing is shown that is not a link).
- **Load more.** `mode="load-more"` replaces the landmark with a group: a “Load more” button (`.uvalib-button`) and a polite “Showing N of M” (`shown` and `total`). It wins over numbered pages and previous/next, with one warning when those are also set. The button hides once `shown` has reached a positive `total`. Without a known total (ranked or semantic search), leave `total` unset (or 0): the count reads “Showing N” and the button stays. Add `has-more` while there is more and remove it (or set `hasMore = false`; `has-more="false"` also works, for templates that print false) after the last page. Once set, `has-more` alone decides whether the button shows, over `total`; `hasMore = undefined` returns to following `total`. It is one flag rather than a `has-more`/`no-more` pair, so the two can never contradict each other. If the button goes away while it has focus and `loaded()` was not called first, focus moves to the first new item of the `for` list, or else to the count, never to the page. `page` is the last loaded page (default 1). A click fires `load-more` with `{ page }` set to the next page. Call `loaded(firstNewElement)`, or set `for` to the list’s id and call `loaded()`, and focus moves to that new item (an element that cannot take focus gets `tabindex="-1"`). The group’s name is `label`, or “More results”.
- **Single-page apps.** A plain click fires `uvalib-card-navigate` (`detail: { href, position }`) or `uvalib-pager-navigate` (`detail: { href, kind, page? }`). Cancel it with `preventDefault()` and route in the app. `position` is `'single'` or `'1'`, `'2'`, …. `kind` is `'next'`, `'previous'` or `'number'`, and `page` is set only for `'number'`.
- **Choosing several cards (`selectable`).** For picking results to cite, ask about or request. Each card gets a real checkbox before the title, in a 44px label whose visible text is `select-label` (“Select”); its accessible name is that text and the title (“Select Early American Fiction”). With `href` the title becomes an ordinary underlined link instead of the whole card (no stretch, no arrow, no card hover), so the card is never one big click target and may hold other links and buttons. A selected card shows the ticked box and a thicker accent edge (3px Highlight in forced colors), so the state is not colour alone. `selected` is the state (reflected; setting it fires nothing); `item-id` (or the element's `id`) is the id reported. A visitor's tick fires `uvalib-card-select` (`detail: { id, selected }`), which you may cancel to undo it (a selection limit, say). On `<uvalib-card-grid selectable>` every card is selectable and the grid shows a bar above the list: “N selected” (“None selected”) as a polite status, and a Clear selection button (left focusable and inert at none, so focus is never lost). `uvalib-selection-change` (`detail: { selected, reason, id? }`, ids in grid order, `reason` `toggle` or `clear`) reports a visitor's change; `selectedIds` reads or sets the selection and `clearSelection()` clears it, without an event. `no-selection-bar` leaves the bar out when the app shows the count itself (base.css's `.uvalib-selection-bar` is the same look). In an MCP App, relay `uvalib-selection-change` with `app.updateModelContext` (the model reads it on its next turn, with no chat message), and set `inert` on a superseded view's root so an old grid cannot change the choice (see [Inside an MCP App](#inside-an-mcp-app-sandboxed-frames)).

  ```html
  <uvalib-card-grid selectable min-card-width="16rem">
    <uvalib-card item-id="u123" href="https://search.lib.virginia.edu/items/u123">
      <span slot="heading">Notes on the State of Virginia</span>
      Jefferson, 1785.
    </uvalib-card>
  </uvalib-card-grid>
  <script type="module">
    document.querySelector('uvalib-card-grid').addEventListener('uvalib-selection-change', (e) => {
      console.log(e.detail.selected); // ['u123']
    });
  </script>
  ```

- **Styles.** A raised surface, a 1px border, and on hover or focus the shadow `0 0 20px 0 #DADADA`. Focusing the heading link draws the focus ring on the card. The chip is `--uva-blue-alt-300` on `--uva-blue-alt-dark` (6.13:1: WCAG AA for normal text, short of AAA’s 7:1). Dark mode follows the role tokens. `no-style` keeps the stretch, the grid and the truncation, and drops the colours.

## Chips

`<uvalib-chip-group>` is a row of chips: a segmented control or single-select filter (a year rail, a sort toggle), filter chips that toggle, or suggestion chips that go somewhere. Entry: `uvalib-chip-group.js` on the CDN, `@uvalib/web-components/uvalib-chip-group.js` on npm.

```html
<script
  type="module"
  src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-chip-group.js"
></script>
<uvalib-chip-group label="Year" count-label="shoots" value="" scroll url-param="year">
  <button value="" data-count="3694">All Years</button>
  <button value="2004" data-count="213">2004</button>
  <button value="2005" data-count="461">2005</button>
</uvalib-chip-group>
<uvalib-chip-group label="Sort by" segmented value="photos">
  <button value="photos">Most photos</button>
  <button value="date">Date</button>
  <button value="title">Title A–Z</button>
</uvalib-chip-group>
<uvalib-chip-group
  label="Search by"
  segmented
  value="keyword"
  description="Keyword matches your words. Meaning finds meetings about your topic, even when the minutes put it differently."
>
  <button value="keyword">Keyword</button>
  <button value="meaning">Meaning</button>
</uvalib-chip-group>
<uvalib-chip-group mode="multi" label="Category" value="traditions">
  <button value="traditions" data-count="9">Traditions</button>
  <button value="sports" data-count="21">Sports</button>
</uvalib-chip-group>
<uvalib-chip-group mode="links" label="Suggested searches">
  <a href="/search?q=snow+on+the+Lawn">snow on the Lawn</a>
</uvalib-chip-group>
```

A colour key: `data-swatch` (or `swatch` in `items`) draws a small square of that colour before the label, so the filter chips double as a chart's or map's legend.

```html
<uvalib-chip-group mode="multi" label="Category" count-label="photos" value="athletics">
  <button value="athletics" data-count="4203" data-swatch="#e57200">Athletics</button>
  <button value="architecture" data-count="1180" data-swatch="#232d4b">Architecture</button>
  <button value="traditions" data-count="912" data-swatch="#25cad3">Traditions</button>
</uvalib-chip-group>
```

- **Modes.** `single` (the default): native radios drawn as chips in a `role="radiogroup"`. Tab enters at the selected chip and the arrow keys move and select, as in any radio group; `value` is a string. `multi`: toggle buttons with `aria-pressed`; `value` is an array (comma-separated as an attribute). `links`: links (or, without `href`, buttons) that fire `select` and have no selected state.
- **Chips.** Children: `<button value data-count>` (the value falls back to `data-value`, then the text; `disabled` disables), or `<a href>` in `links` mode (an unsafe href such as `javascript:` makes the chip plain text, with one warning; an empty one makes it a button). Or set `items` (`[{ value, label, count?, href?, disabled?, swatch? }]`), which wins over the children while set. The chips follow changes to the children.
- **Description.** `description` is a hint shown under the chips in small muted text and tied to the group (the `radiogroup`, or the `group` in `multi` and `links`) with `aria-describedby`, so a screen reader reads it when focus enters the group. It is an attribute, not a slot, on purpose: the text lives in the element's own root next to the group, so the reference works in shadow DOM (an `aria-describedby` from the page cannot reach into a shadow root, nor out of one) and in light DOM (a unique id). It is plain text, so it cannot hold a link; put a longer explanation with links next to the element. Works in every mode, with `segmented`, `scroll` and `no-style`; before the script loads `base.css` holds a line for it.
- **Names.** `label` names the group and is required (one console warning without it). A count is shown smaller and muted, and read as part of the chip's name: “2005, 461 shoots” with `count-label="shoots"` (default “items”). Numbers are formatted for the page's language.
- **Swatches.** `data-swatch` / `swatch` is any CSS colour (checked with `CSS.supports`; an invalid one is ignored with one console warning) and is set as a style property, never as CSS text. The square is decorative (`aria-hidden="true"`, `part="swatch"`): the chip's name stays its label and count, so the colour is never the only cue; keep the chart's or map's own labels, and use the same label text in both. Its 1px border is the chip's text colour, so it shows against the chip unselected, selected, disabled and in dark mode (at least 3:1, WCAG 1.4.11), and the chip keeps its height. In forced colors the square keeps its real colour (`forced-color-adjust: none` on the square only, since it must match the chart or map, which forced colors leave alone in a canvas or image) with a system-colour border. It works in every mode, with `segmented` and `scroll`, and with `no-style`.
- **Events.** `change` (`detail: { value }`) on the visitor's change only, never when the app sets `value`; `select` (`detail: { value, href? }`) in `links` mode, cancelable for a plain click on a link: cancel it to route in a single-page app. Both bubble and are composed.
- **Before the script loads.** `base.css` hides each `<uvalib-chip-group>` and holds one row's height (44px, or the scrolling row's), so nothing below moves when it upgrades; the raw children show after two seconds if the script never arrives.
- **Look.** The `<uvalib-filter>` scope chip (a pill with a grey border and blue text, filled blue when selected), with a tick on the selected chip so the state never rests on colour alone. `segmented` joins the chips into one bar like the header's Light / Dark / System control; it stays on one row. Each chip is a target at least 44px square; the visible pill is 36px. Chips wrap on narrow screens. `scroll` keeps them on one row that scrolls sideways: the scrollbar stays visible, the edge with more chips fades out, focus scrolls a chip into view, and Tab moves on past the group (no trap). Dark mode follows the role tokens; in forced colors the selected chip is Highlight. `no-style` keeps the layout, the targets and the hidden radios.
- **Address.** `url-param="year"` keeps the value in the query (`?year=2005`; inside the hash on a hash route such as `#/series?year=2005` or `#chapter?year=2005`; a `multi` value comma-separated). It is read on connect. The markup's `value` stands for the address without the parameter; any other value is written, an empty one as `?year=`. Each change is one `pushState`: in `multi` at once, in `single` once the visitor settles (a second after the last change, so arrowing through a year rail adds one entry, and none when they end where they started). Back and Forward are followed and fire `change` with `restored: true`; a change still settling is dropped. With `<site-analytics spa="auto">` each push is one page view.
- **Analytics.** `change` with `<label>: <chip label>` and the count as the value (single: once the visitor settles, a second after the last change, and not when they end where they started); `select` with the group's label only, never the chip or its URL.

## Tabs

`<uvalib-tabs>` is a tab set. Each direct child with `data-tab` is a panel (the attribute is the tab’s label; give the panel an `id`), or pair `<button slot="tab">` labels with the panels in order. Entry: `uvalib-tabs.js` on the CDN, `@uvalib/web-components/uvalib-tabs.js` on npm.

```html
<script
  type="module"
  src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-tabs.js"
></script>
<uvalib-tabs url-param="tab">
  <section data-tab="Events" id="events">
    <h2>Events</h2>
    <p>Upcoming.</p>
  </section>
  <section data-tab="Stories" id="stories">
    <h2>Stories</h2>
    <p>From the archive.</p>
  </section>
</uvalib-tabs>
```

- **Roles and keys.** The component renders `tablist`, `tab` and `tabpanel`, with `aria-selected`, `aria-controls` and `aria-labelledby`. Arrow keys move (they wrap, and they flip in right-to-left), Home and End jump. Selection follows the arrow unless `activation="manual"`, which waits for Enter or Space. Only the selected tab is in the tab order.
- **Selection.** `selected` is the panel id (a label or a 0-based index is accepted and rewritten to the id). A `change` event carries `{ id, label, index }`. The first panel is visible before the element upgrades, and a hidden panel is not in the accessibility tree.
- **Linkable tabs.** `url-param` keeps the selected id in the query string, or inside the hash on a hash route. `url-param="hash"` uses a bare `#panel-id`. Opening from a URL that already names a tab does not rewrite it. Back and Forward restore the tab. Nothing is written on the first render.
- **Phone.** The tabs wrap onto more than one line. Each tab stays at least 44px.
- **Analytics.** A visitor’s click or key reports `['uvalib-tabs', 'change', '<tab label>']`. The label is capped at 100 characters. Nothing is reported on render, on `requestUpdate`, or when Back restores a tab.

## Contents and record metadata

Two components for Library sites with records and long texts, such as the Electronic Text Collections. Entries: `uvalib-contents.js` and `uvalib-metadata.js` on the CDN, `@uvalib/web-components/uvalib-contents.js` and `@uvalib/web-components/uvalib-metadata.js` on npm.

```html
<script
  type="module"
  src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-contents.js"
></script>
<script
  type="module"
  src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-metadata.js"
></script>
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
    <dd>
      <ul>
        <li><a href="eaf375v1.epub" download data-size="184 KB">EPUB</a></li>
        <li><a href="eaf375v1.txt" download data-size="369 KB">Plain text</a></li>
      </ul>
    </dd>
  </dl>
</uvalib-metadata>
<uvalib-contents sticky>
  <ol>
    <li><a href="/text/eaf375v1/d3/">Preface</a></li>
    <li>
      <a href="/text/eaf375v1/d8/">The actress of Padua</a>
      <ol>
        <li><a href="/text/eaf375v1/d9/">Part I. The Key</a></li>
        <li><a href="/text/eaf375v1/d10/">Part II. The Crucifix</a></li>
      </ol>
    </li>
  </ol>
</uvalib-contents>
```

`<uvalib-contents>`, sub-navigation as on library.virginia.edu:

- **Markup.** A `<nav>` landmark named by `label` (default "Contents"), with the label as a visible headline (`<h2>`; `heading-level` 2 to 6), then the nested list: dividers between the top-level entries, a bar beside each nested level, links in `--uva-color-utility-link` (else #005679) and the library focus ring. Every link is at least 24px tall.
- **The list as a child.** One `<ol>` or `<ul>` of `<li>`, each with an `<a href>` (or plain text, for a group label) and, for sub-entries, a nested `<ol>`/`<ul>`, to any depth. Other children (a heading) are ignored; entries with no text are skipped with one console warning; hrefs other than relative, http(s), `mailto:` and `tel:` become plain text. `lang` and `dir` on the links and items are kept, and so is inline markup in the text (`em`, `cite`, `code`, `abbr`…, copied element by element with only `lang`, `dir` and an `abbr` title; never parsed as HTML). It follows changes to the children. Apps set the `items` property instead: `[{ label, href?, children? }]`, winning over the children while set.
- **From the page's headings.** For a long document (minutes, transcriptions, reports, finding aids), `headings-from="#article"` builds the list from the headings in that element: `levels` (`2-3` by default, or one level such as `2`) picks which, each lower level nested under the heading before it, and `min` (default 2) is the fewest top-level entries worth a list (fewer shows nothing). Headings with no text or hidden with `aria-hidden` (and text inside `aria-hidden`, such as a `#` permalink) are skipped. A heading without an id gets one from its text (lowercase ASCII, accents dropped, anything else as `-`: "Résumé of the budget" is `resume-of-the-budget`, a repeat `-2`, `-3`); existing ids are kept, so links to sections keep working, and opening the page at such a section goes to it. Headings added, removed or retitled are followed; call `refresh()` after other changes. A child list or `items` wins while given. Without JavaScript there is no list: where the list can be rendered at build time, give it as children instead.
- **Current entry.** `aria-current="page"` on the link to this page and `aria-current="location"` on the link to the section in the URL's hash, drawn bold with a bar. It is found from the page URL (path, ignoring a trailing slash or `index.html`, and hash; an entry whose href has a query string, such as `?part=2`, matches only that query, one without matches whatever the query), followed through `hashchange`, `popstate` and the Navigation API, or from `current` (a URL, for apps whose route is not the page URL; hash-only entries are then places on that URL). With `current` unset, a valid `aria-current` the author put on a source link (`page`, `location`, or `true` for a page) is used, at most one of each.
- **Narrow screens.** At and below `collapse-below` (a viewport width, default `64rem`; `0` never collapses) the headline becomes a full-width 44px button with `aria-expanded` and `aria-controls`, and the list starts closed until the reader opens it (as the Electronic Text Collections' Contents does on phones, so the text comes first; the `open` attribute starts it open), and opening it shows the current entry. It measures the viewport, not the element (no container query) on purpose: a contents sidebar is always much narrower than 64rem, so its own width cannot tell a phone from a desktop.
- **Sidebars.** `sticky` keeps it in view on wide screens (`--uvalib-contents-sticky-top`, default 1rem); the list then scrolls within the window's height (`--uvalib-contents-max-height`) and the current entry is scrolled into view inside it, never the page. In a [`.uvalib-sidebar-layout`](#sidebar-layout), use the layout's `--sticky` or this, not both.
- **Very long contents (issue #38).** A text with hundreds of sections, each its own page, should not write the whole list into every page. Write only the entries near the current one (with their parents, so the nesting makes sense) and set `full-href` to the full contents: a "Full contents (243 sections)" link is drawn after the list, inside the landmark but not as an entry (bold and underlined with an arrow, as library.virginia.edu's "See all" links; 44px tall, the focus ring, `LinkText` in forced colors; outside the scrolling list, so it shows with `sticky`; inside the disclosure on narrow screens). `full-label` is its text ("Full contents"), `total` the number of entries in the full contents, shown as "(243 sections)" (`noun`, default "sections"; `singular` for one, as `<uvalib-results-count>`). A visually hidden line before the list tells screen readers it is partial ("Showing 25 of 243 sections."); the headline and the landmark's name stay the visible "Contents". `base.css` holds the link's line before the script runs. Where the whole list is in the page (or comes from `items` or `headings-from`), `window="12"` shows only the current entry and the 12 before and after it in document order (25 entries, shifted at either end), with their parents; the others are hidden, not removed, an ellipsis (hidden from assistive technology) marks each gap, and the window follows the current entry. With `full-href` the link follows it; without, a "Show all 243 sections" button (`aria-expanded`) shows the rest in place and "Show fewer" hides it again. The whole list shows until the script runs (base.css cannot hold a window), so prefer the build-time window for very long lists. Without JavaScript there is no link: the list shows alone. Analytics: `full-contents-click`, `show-all`, `show-fewer`, never the label or URL.

  ```html
  <uvalib-contents class="uvalib-sidebar-layout__sidebar" full-href="/text/eaf375v1/" total="243">
    <ol>
      <li>
        <a href="/text/eaf375v1/d8/">The actress of Padua</a>
        <ol>
          <li><a href="/text/eaf375v1/d40/">Chapter XXXI</a></li>
          <li><a href="/text/eaf375v1/d41/">Chapter XXXII</a></li>
          <!-- … the entries near the current one … -->
        </ol>
      </li>
    </ol>
  </uvalib-contents>
  ```

- **Single-page apps.** The list is drawn from copies of the children. A plain click on an entry fires `uvalib-contents-navigate` (`detail: { href, level }`, bubbling, cancelable; level 0 for the full-contents link): cancel it to route in place. Hash links need nothing.

`<uvalib-metadata>`, a record's description list:

- **The rows as a `<dl>` child**, so the page reads the same before the script runs: `<dt>` labels and `<dd>` values, optionally a `<div>` per row; several `<dd>` are several values. Values are copied as written (links, lists such as subjects, `download` attributes, and `lang`/`dir` on the `<dt>` and `<dd>`); a link whose href is not relative, http(s), `mailto:` or `tel:` is shown as its text, with one console warning. A link with `data-size` is shown as a download, "EPUB · 184 KB", read as "EPUB, 184 KB" (not added again when the link's text already ends with the size). Apps set `items` instead: `[{ label, value }]`, a value being text, a link `{ label, href, size?, download? }` or an array of them (a list).
- **Credit and rights**, as Special Collections asks: `creator` and `organization` rows first; `rights` last, a rightsstatements.org or Creative Commons URL shown as its short name ("In Copyright", "No Copyright – United States", "CC BY 4.0", "CC0 1.0") linked with `rel="license"`, another URL as `rights-label` (else "Rights statement"), or plain text; `rights-info` adds a "More about rights and permissions" link (the library's is `https://www.library.virginia.edu/policies/use-of-materials`).
- **Long lists.** `list-limit="8"` on the element shortens every value that is a list (a `<ul>` or `<ol>` directly in the `<dd>`) of more than 8 items: the first 8 show, then a real button, “Show all 34 participants” (`aria-expanded`, `aria-controls`; the count in its name), reveals the rest in place and moves focus to the first one revealed (its link, or the item itself with `tabindex="-1"`); it then reads “Show fewer”, which hides them again and keeps focus on the button. `data-limit` on a `<dd>` or its list sets that row's own limit and wins (`data-limit="0"`: never shortened). The noun is the row's label with a lowercase first letter (“Participants” → “participants”; a label that starts with an acronym, “ORCID iDs”, is kept as written); set `data-limit-label="people"` when that does not read well (a singular label, say). Apps set `limit` and `limitLabel` on an `items` row. The hidden values carry `hidden`, so they are not read until shown, and every value stays in the markup: without JavaScript the whole list shows. Before the script loads the element is hidden at its full height, so content below moves up once when it upgrades. The button is an underlined text button like `<uvalib-tag-list>`'s Show all: at least 2rem (34px) square (24px with `no-style`), `ButtonText` in forced colors, no animation (nothing to reduce). Analytics: `show-all` / `show-fewer` with `row N`, the row's place, never its label or values.
- **No jump on upgrade.** `base.css` lays the `<dl>` out as the element will (label beside value from 36rem, stacked below) and, for limits 1 to 12 (`list-limit`, or `data-limit` on a row's `<dd>`), already shows only the first N values and a line for the button, so the page does not move when the script runs. For a larger limit, add the same rule for your number to the page, here for 20:

  ```css
  uvalib-metadata[list-limit='20']:not(:defined)
    > dl
    > dd:not([data-limit])
    > :is(ul, ol)
    > li:nth-child(n + 21) {
    display: none;
  }
  uvalib-metadata[list-limit='20']:not(:defined)
    > dl
    > dd:not([data-limit])
    > :is(ul, ol):has(> li:nth-child(21))::after {
    content: '';
    display: block;
    block-size: 2.25rem;
  }
  ```

  The rows the attributes add (`creator`, `organization`, `rights`, a citation) are drawn by the script, so `base.css` cannot hold their height: the page moves by those rows, which are usually few and short.

- **How to cite.** `citation` (as written), or `citation-title` for the Special Collections formula "<title or collection>, Albert and Shirley Small Special Collections Library, University of Virginia". A Copy citation button copies it and says "Copied" in a polite status; where the clipboard is unavailable it selects the citation and says so.
- **Layout.** Label and value side by side when the element is 36rem wide or more, stacked below that (a container query: the element's own width). Labels in `--uva-color-text-muted`, rows divided by `--uva-color-border`.

Both follow dark mode through the role tokens and reflow at 320px; `no-style` keeps only the structure, and light DOM styles are scoped to the tag in `@layer uvalib`.

## Citations

`<uvalib-citation>` shows one record's citation in several formats, as Virgo's Cite dialog does (MLA, APA, Chicago, Bluebook), with a Copy citation button and an optional Download RIS link. Entry: `uvalib-citation.js` on the CDN, `@uvalib/web-components/uvalib-citation.js` on npm. See the [Citation](https://uvalib.github.io/reusable-web-library/#citation) example. For a single citation in a record's details, `<uvalib-metadata citation="…">` (How to cite, with its own Copy citation button) is still the simpler choice.

For an inline file, set `citation.risText` to raw RIS text. It takes precedence over `ris-href` and creates a UTF-8 download named `citation.ris`. In an MCP App, `connectMcpApp` routes the file to the host. Keep `ris-href` for ordinary web URLs. It still rejects `data:` and `javascript:`.

For on-demand citations, keep all formats in the array. Give the initial format content or load it explicitly. A visitor choosing another format emits `uvalib-citation-format`. While a format is unloaded, loading, unavailable or in error, the radio group stays available, the status is announced politely and Copy citation is hidden. Replace the array to update a format. Omit `state` when supplying the result.

Use `{ format: 'APA', state: 'unavailable' }` when the record has no APA citation. The component announces “No APA citation is available.” once in its own status region. Leave that announcement to the component. Reserve `error` for a failed lookup.

```js
// loadFormat returns plain citation text for this record.
citation.citations = [
  { format: 'APA', text: apa },
  { format: 'MLA', state: 'unloaded' },
];
citation.addEventListener('uvalib-citation-format', async ({ detail }) => {
  const entry = citation.citations.find((item) => item.format === detail.format);
  if (!entry || !['unloaded', 'error'].includes(entry.state)) return;
  const pending = { format: entry.format, state: 'loading' };
  const replace = (old, next) => {
    citation.citations = citation.citations.map((item) => (item === old ? next : item));
  };
  replace(entry, pending);
  try {
    replace(pending, { format: entry.format, text: await loadFormat(entry.format) });
  } catch {
    replace(pending, { format: entry.format, state: 'error' });
  }
});
```

```html
<script
  type="module"
  src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-citation.js"
></script>

<uvalib-citation ris-href="/sources/uva_library/items/u2297137.ris">
  <blockquote data-format="MLA">
    Jefferson, Thomas. <i>Notes on the State of Virginia</i>. Edited by William Peden, U of North
    Carolina P, 1955.
  </blockquote>
  <blockquote data-format="APA">
    Jefferson, T. (1955). <i>Notes on the state of Virginia</i> (W. Peden, Ed.). University of North
    Carolina Press. (Original work published 1785)
  </blockquote>
  <blockquote data-format="Chicago">
    Jefferson, Thomas. <i>Notes on the State of Virginia</i>. Edited by William Peden. Chapel Hill:
    University of North Carolina Press, 1955.
  </blockquote>
  <blockquote data-format="Bluebook">
    Thomas Jefferson, <i>Notes on the State of Virginia</i> (William Peden ed., Univ. of N.C. Press
    1955).
  </blockquote>
</uvalib-citation>
```

- **Formats as children.** Any element with `data-format` (a `<blockquote>` reads well without the script). Inline markup is kept (`<i>`/`<em>` for a title, `<b>`, `<span lang>`…, copied element by element with only `lang` and `dir`); anything else (links, images, scripts) is reduced to its text, and nothing is parsed as HTML. A second citation with the same name is ignored with a console warning. It follows changes to the children. Apps set the `citations` property instead, `[{ format, text, html? }]`, winning over the children while set: `text` is shown as text, `html` is parsed in an inert document and copied through the inline allowlist. Supply both fields. Browsers without `Element.setHTML` use the original inert template parser. If Trusted Types blocks that assignment, the browser reports a CSP violation and the component displays `text` (or the literal markup if `text` is absent). To avoid the report on these older engines, supply only `text` or use child markup. Child markup keeps its inline formatting without a string parser. Do not fetch citations into the element from a URL template: give it what your page or app already has.
- **Choosing a format.** A segmented radio group, "Citation format" (native radios: one tab stop, the arrow keys move and select, Space selects), inside a group named by `label` (default "Cite this item", shown in bold above it; `hide-label` keeps it for screen readers only, for a dialog whose heading already says it). The selected format is filled and ticked, never told by colour alone, and in forced colors it is `Highlight`. `format` names the selected one (case-insensitive; default the first) and reflects the visitor's choice; the element fires `uvalib-citation-format` (`detail: { format }`) when the visitor changes it. Why radios and not tabs: choosing a format is a single choice that changes one value (like the header's Light / Dark / System), not a set of panels to browse, so a radio group is the right pattern; tabs would also add a second tab stop and panel semantics for one region of text.
- **Remembering.** `remember` keeps the visitor's last format in `localStorage` (`uvalib-citation-format`; storage is per origin, so per site) and uses it on the next record that has that format, over `format`. Off by default, so a page shows what its author chose; where storage is blocked it simply is not remembered.
- **The citation.** Selectable text in a bordered box, a region named "MLA citation" (the selected format's name).
- **Copy citation.** A 44px `.uvalib-button`. It copies the citation as `text/plain` and, when it has inline markup, also as `text/html` (one `ClipboardItem`), so the italic title stays italic when pasted into a word processor; where HTML is not supported or refused it copies plain text. It then says "MLA citation copied" in a polite `role="status"` next to the button, in the text colour (AAA in light and dark), for five seconds: not a floating toast. If the clipboard is unavailable (permission denied, an insecure page, or a frame whose permissions policy blocks it, which is checked first so that Chromium logs no violation; see [Copying a value](#copying-a-value)), it selects the citation and says "Could not copy. The MLA citation is selected: press Ctrl+C (Command+C on a Mac) to copy it."
- **Exports.** `ris-href` adds a "Download RIS" link (`ris-label` changes its text) with a `download` attribute, styled like the button. Other export links go in the `actions` slot after it: `<a slot="actions" class="uvalib-button" href="…/u2297137.enw" download>EndNote</a>` (give them `.uvalib-button` and keep them 44px tall).
- **In a dialog.** It assumes nothing about where it sits: put it inline on a record page, or inside a dialog (with `hide-label` when the dialog's heading is "Cite this item").
- **No jump on upgrade.** With `base.css`, only the first citation shows before the script runs, boxed as it will be, and the label, the format bar and the Copy citation row are held, so nothing moves when it upgrades. The `citations` property cannot be held that way.
- **Colours and modes.** Dark mode follows the role tokens; it reflows at 320px (the format bar scrolls sideways if the names do not fit); `no-style` keeps only the structure (the 44px radios, the hidden label); light DOM styles are scoped to the tag in `@layer uvalib`.
- **Analytics.** `['uvalib-citation', 'format', '<format>']` once the visitor settles on a format (a second after the last change, nothing when they end where they started), `['uvalib-citation', 'copy', '<format>']` and `['uvalib-citation', 'download', 'ris']`. Never the citation.

## Copying a value

`<uvalib-copy>` shows a short value (a call number, a record ID, an ISBN, a permalink) with one button that copies it. Entry: `uvalib-copy.js` on the CDN, `@uvalib/web-components/uvalib-copy.js` on npm. In a record's details, give the row `copy` instead (below). See the [Copy](https://uvalib.github.io/reusable-web-library/#copy) example.

```html
<script
  type="module"
  src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-copy.js"
></script>

<uvalib-copy label="Copy call number">PR6029.R8 N63 1982</uvalib-copy>
<!-- A narrow frame: the button shows "Copy", its name is "Copy call number". -->
<uvalib-copy short-label="Copy" label="Copy call number">PR6029.R8 N63 1982</uvalib-copy>
<!-- Shown: "Link to this record"; copied: the URL. -->
<uvalib-copy
  label="Copy link"
  value="https://search.lib.virginia.edu/sources/uva_library/items/u4325362"
  >Link to this record</uvalib-copy
>
```

- **The value.** The element's text (readable before the script loads; inline elements such as `<code>` are kept, others reduced to their text), or `value`. With both, the children are shown and `value` is copied. Without children, `value` is shown too. A relative URL is copied as written: give the full one.
- **The button.** A 44px `.uvalib-button` with a visible focus ring, after the value (it wraps under a long value at 320px). `label` is its text and accessible name; name what it copies ("Copy call number", "Copy ISBN"), since several bare "Copy" buttons are hard to tell apart (a bare "Copy" is described by its value; any other label is the name as written). In a narrow MCP App frame, where "Copy call number" beside a long call number wraps, `short-label="Copy"` shows "Copy" while `label` stays the accessible name ("Copy call number") and still names the status. The short label must be part of `label`, compared in Unicode NFC with case, spacing and the punctuation around words aside (symbols such as "<" and accents count) ("Copy" or "call number" in "Copy call number"; label in name, WCAG 2.5.3, so speech users can say what they see); one that is not ("Grab", "Copy number") is ignored, the label is shown, and the console warns once.
- **The status.** A polite `role="status"` (`aria-atomic`) next to the button, always in the page (never `hidden` or `display: none`, so it is announced), in the text colour: "Call number copied" (the label's words after "Copy"), cleared after five seconds; a second press says it again. No toast.
- **When it cannot copy.** If the clipboard is refused, missing, or blocked by the frame (an MCP App frame without `allow="clipboard-write"`), the value is written in the status and selected there, and the status says how to copy it, keys spelt out (screen readers skip or misread "⌘"): "Could not copy. The call number, PR6029.R8 N63 1982, is selected: press Ctrl+C (Command+C on a Mac) to copy it." That message stays until the next press. The selection is the value itself, also when what is shown is different (a link's text). Where the browser exposes the frame's permissions policy (Chromium: `document.permissionsPolicy` or `featurePolicy`), a blocked clipboard is never called, because Chromium logs "Permissions policy violation" even for a call that is caught. Firefox and Safari have no such check; their clipboard answers for itself, and they allow a write only during the click, so the write starts in the click handler.
- **Rows of `<uvalib-metadata>`.** `copy: true` on an `items` row (`{ label: 'Call number', value: 'PR6029.R8 N63 1982', copy: true }`) or `data-copy` on its `<dd>` adds a "Copy call number" button (the label with a lowercase first letter; an acronym, "ISBN", is kept) and its status under the value, with the same messages. A string (`copy: 'Copy link to this record'`, `data-copy="…"`) is the button's text. A value that is one link copies its URL (made absolute). Lists (an array, a `<ul>` or `<ol>`) have no Copy button: one console warning. With `base.css` the button's 44px row is held under a `data-copy` value before the script runs. Analytics: `['uvalib-metadata', 'copy', 'row N']`.
- **Colours and modes.** Dark mode follows the role tokens; `ButtonText` borders in forced colors; light DOM with `no-shadow-dom`; `no-style` keeps the 44px button and the wrapping row. With `base.css`, the element holds its 44px row before it upgrades, so nothing moves.
- **Analytics.** `['uvalib-copy', 'copy']` on a press. Never the value or the label.

## Images

`<uvalib-lightbox>` opens a set of plain image links in a dialog. `<uvalib-photo-grid>` lays the thumbnails out in justified rows. Entries: `uvalib-lightbox.js` and `uvalib-photo-grid.js` on the CDN, `@uvalib/web-components/uvalib-lightbox.js` and `…/uvalib-photo-grid.js` on npm. Without JavaScript the links still open the image.

```html
<script
  type="module"
  src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-lightbox.js"
></script>
<script
  type="module"
  src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-photo-grid.js"
></script>
<uvalib-lightbox url-param="photo">
  <uvalib-photo-grid>
    <a href="rotunda.jpg" data-caption="The Rotunda">
      <img alt="The Rotunda" width="1600" height="800" />
    </a>
    <a href="lawn.jpg" data-caption="The Lawn">
      <img alt="The Lawn" width="800" height="800" />
    </a>
  </uvalib-photo-grid>
</uvalib-lightbox>
```

- **Progressive enhancement.** Wrap the links, or point at links elsewhere with `selector` (for example `selector="a.pb-image"` on a reading page). A primary click opens the viewer. A modified click (command, control, shift, alt, or another mouse button) follows the link as usual.
- **Dialog.** A native `<dialog>` opened with `showModal()`. The caption names it (`aria-labelledby`). Focus moves to Close on open and back to the trigger on close. Escape and a click on the backdrop close it. With more than one image, Previous and Next and the arrow keys move through the set, wrapping, and a polite "3 of 13" is shown. Left is previous in left-to-right and next in right-to-left. Full size opens the original image in a new tab, and its accessible name says so. Loading and a failed image are announced. The dialog image's alt is the trigger image's alt, or the caption when that alt is empty. There is no autoplay and no carousel.
- **Caption and id.** The caption is `data-caption`, else the image alt, else the link's own text, else `title`, else "Image". The deep-link id is `data-id`, else the element's `id`, else the IIIF identifier, else the position from 1.
- **IIIF.** An Image API URL keeps its region (a crop or `square` stays). Only the size becomes `!W,H` for the viewport (CSS pixels times the screen density, at most 2, and at most 2000 pixels on a side). TIFF and JPEG2000 URLs are left as written. Full size still opens the original href, and only for an http(s) URL or a PNG, JPEG, GIF or WebP `data:` image. A resize while the viewer is open asks for the new size and is not an analytics event. Other image URLs are used as written. A `javascript:` URL, and an SVG `data:` URL, are refused.
- **Deep link.** `url-param="photo"` keeps `?photo=<id>` in sync: opening pushes a history entry, stepping replaces it, and Back closes. On a hash route (`#/text`, or a hash that already contains `?`) the parameter is written inside the hash (`#/text?photo=<id>`). Opening from a URL that already has the parameter is not a new action, and neither is Back or Forward. With `<site-analytics spa="auto">` (or `<uvalib-analytics spa="auto">`), that opening push is a same-document route change, so Matomo may count one page view; stepping replaces the entry and does not.
- **Details.** A child with `slot="details"` (optional `data-for` equal to the item's id or its position from 1; without `data-for` it shows for every image), or `data-details-id` on a link naming an element elsewhere on the page. It is shown in the dialog and put back exactly (same parent and place, same `hidden` and `slot`) when the viewer moves on or closes. The `data-details-id` element is the page's own node, never a copy, and it stays in the page: in shadow mode it becomes a child of `<uvalib-lightbox>` (with `slot="uvalib-details"`) slotted into the dialog, never moved into the shadow root; with `no-shadow-dom` it moves into the dialog, which is in the page too. So `document.getElementById`, your listeners and your CSS keep working, except selectors through its old ancestors (`.sidebar .note`): style it by its own id or class. Details that appear while their image is open are shown then: a `data-details-id` element rendered after a fetch (or given its id later), or a `slot="details"` child added or retargeted with `data-for`. An element you remove while it is shown is not put back. For React and other frameworks see [React and other frameworks](#react-and-other-frameworks).
- **Opening and closing from the page.** `open(idOrIndex)` opens an item as a click on its link would (the id `url-param` writes, or the place from 0) and returns `false` when there is no such item; with the viewer open it shows that item. `close({ focus })` closes as Close does, `url-param`/`version-param` included (Back when the viewer pushed the entry, so no extra history entries), and returns `false` when it was not open. Focus goes to `focus` when given (for example the page's `<h1 tabindex="-1">` after a delete), else to the item's link; when that link has left the page, to the first image link left, else to the lightbox itself (with `tabindex="-1"` until it loses focus). `open()` reports no analytics (it is the page's call, not a visitor's click).
- **Events.** `uvalib-lightbox-open` (`detail: { id, index, restored }`) when the viewer opens, from a click, `open()` or the address (`restored: true` for a reload with `url-param`, Back and Forward); not when it moves to another image. `uvalib-lightbox-close` (`detail: { id, index, reason }`, the image that was shown) when it closes: `reason` is `close` (Close, Escape, the backdrop), `api` (`close()`), `history` (Back or Forward) or `empty` (the last image left the page). Not fired when the element is removed. Both bubble and are composed, and follow the analytics event for the same click.
- **When the open image's link is removed** (the page deleted that item), the viewer keeps showing it, and the address still names it, until the visitor moves on (it then drops out of the set) or the page calls `close()`; it never jumps to another image on its own. Removing the last link closes the viewer (`reason: 'empty'`). After a delete, call `close({ focus })`:

```js
await deleteVariant(id);
lightbox.close({ focus: document.querySelector('h1') }); // <h1 tabindex="-1">
lightbox.addEventListener('uvalib-lightbox-close', (e) => saveScroll(e.detail.id));
```

- **Photo grid.** Each direct child that is an `<a href>` or a `<button>` is one photo. The row is about 220px tall, and 140px when the grid itself is narrower than 48rem (767px at the usual 16px), unless `row-height` is set (a bare number is pixels; `rem`, `em` and the other CSS lengths are kept). Each image keeps its shape from its `width` and `height` attributes, or from the loaded image, so the row does not jump. Every item stays a real link or button. An image with no visible text gets a visible caption from its alt, and an alt that repeats that caption is cleared so it is not announced twice. The original alt is kept for a lightbox. A different alt is kept (the accessible name still contains the visible text). An `aria-label` is left as the name. Generated "Photo N" captions renumber when the photos change order. An item with no name is captioned "Photo N" and warned about once. A child that is not a link or a button is skipped, with one warning. A badge sits on the thumbnail: `<span slot="badge">` inside the item, or `data-badge` on the item (“seq”, “3 photos”). It is part of the item’s accessible name; when the item already has an `aria-label`, the badge is appended and the author’s words stay in `data-uvalib-label`. It follows its own width, not the viewport's: the grid is a CSS size container, so in a 250px sidebar or a drawer it takes the shorter rows too. Give it a width when it sits in a shrink-to-fit box (a flex item with no basis, an inline-block), as it no longer sizes to its photos. The grid reports no analytics. Put it inside `<uvalib-lightbox>` and a plain click opens the viewer.
- **Motion and colour.** `prefers-reduced-motion` turns the dialog's short fade off. The backdrop, surface and focus ring use the dark-mode role tokens. Controls are at least 44px. `no-style` keeps the dialog's structure and, for the grid, the row layout: the thumbnails stay in light DOM, and those rules are what reserve each image's space.

#### Versions

A photo can have more than one version of the same picture: the original scan, an AI colorization of a black-and-white photograph, a restoration, an infrared or UV capture. Name them with `data-versions` on the link, a JSON array of `{ label, href?, note? }` whose first entry is the link's own image (its `href` may be left out), and the viewer compares them over the photo. Versions share the original's framing unless one says otherwise with `frame` (see **A different framing** below); regions, the caption and the details stay as they are. See the [Image versions](https://uvalib.github.io/reusable-web-library/#image-versions) example.

```html
<uvalib-lightbox url-param="photo" version-param="version" compare="wipe">
  <a
    href="https://iiif.lib.virginia.edu/iiif/uva-lib:1040162/full/!1600,1600/0/default.jpg"
    data-id="lawn-games"
    data-caption="Lawn games, 1914"
    data-versions='[
      {"label": "Original"},
      {"label": "AI colorization",
       "href": "/media/color/lawn-games.jpg",
       "note": "The colours are an AI model’s guess; the photograph is black and white."}
    ]'
  >
    <img src="…/full/,200/0/default.jpg" alt="Lawn games, 1914" width="249" height="200" />
  </a>
</uvalib-lightbox>
```

- **Ways to compare.** **Switch** (the default, and the only one that shows any number of versions): a segmented control (`aria-pressed` buttons) shows one version at a time. **Reveal** (`compare="wipe"`): the other version on the start side of a divider, the original on the end side, each labelled on the photo. Click or tap anywhere on the photo to move the divider there (no drag is needed, though dragging works), or use the slider "Reveal AI colorization". **Fade** (`compare="fade"`): the slider "Fade to AI colorization" cross-fades from the original (0%) to the other version (100%). `compare` picks the first mode; the viewer always offers the others ("Compare versions": Switch, Reveal, Fade). Reveal and Fade compare the first version with one other: with three or more, "Compare Original with" picks which.
- **Keyboard and screen readers.** The sliders are native range inputs, in the tab order after the image's controls and before the regions list, with `aria-valuetext` ("40% AI colorization"): arrows move 1%, Shift+arrow, Page Up and Page Down 10%, Home and End to either end. "Original", "50/50" and the version's label jump to set positions. Hold "Hold for Original", or the O key, to see the original until you let go. A change is announced politely once it settles ("AI colorization shown", "40% AI colorization"; never while the version is still loading, and not for the slider, which speaks for itself). The image's accessible name ends with what is on screen: "Lawn games, 1914 (AI colorization)", "(Original and AI colorization, compared side by side)", "(Original and AI colorization, blended)".
- **Labelling AI.** A version's `note` is shown under the photo while that version is on screen (both notes while both are), so a derived version is never taken for the original. Always give an AI colorization or other generated version a label that says so ("AI colorization", not "Colour") and a note saying what was predicted ("The colours are an AI model’s guess; the photograph is black and white."). Keep the original first, so it is the default and the version Full size offers first.
- **Loading.** The comparison's code is loaded the first time an open image has versions; pages without versions never load it. Another version's image is requested the first time it is shown (with `decoding="async"`); until it has loaded the original stays on screen. Both are drawn in the same box, so showing another version never moves the page. With `prefers-reduced-motion: reduce` versions change instantly. In forced colors the divider and handle use the system colours.
- **Full size** offers two named links in every mode: the original and the version shown or compared ("Full size, Original" and "Full size, AI colorization"). The toolbar keeps the same height whatever the mode, and the original is always one click away.
- **Nothing moves when the mode changes.** The controls for Switch and for Reveal and Fade share one space as tall as the taller of them (the other is hidden and inert), so the photo stays put even on a phone, where the controls wrap.
- **In the address.** With `url-param`, `version-param="version"` keeps the comparison in sync: `?version=1` (Switch: the version shown, from 0), `?version=wipe:40` or `?version=fade:60` (the percentage of the other version shown), `?version=wipe:40:2` (compared with version 2). It is written with `replaceState` once a change settles (never one history entry per step), dropped on Previous, Next and Close, and read when the viewer opens from the address, so a link can open a photo in colour or half revealed. A click on a thumbnail starts fresh.
- **Opening on a version.** `data-version` on a link, in the `version-param` format (`1`, `wipe:50`, `fade:50`, `wipe:40:2`), opens that image on that version: a gallery of derived images (AI variants, crops, restorations) can open each on the image the visitor clicked while the original stays first, so it is still compared (and framed) as the original. It applies whenever the viewer arrives at that link: a click, `open()`, and Previous or Next (each link opens on its own start; a link without one opens on the original, in the mode the visitor chose). An address with `version-param` wins when the viewer opens from it. The image's accessible name and the version's note say the starting version at once, and the photo stays hidden until that version (and the original, which sizes a framed box) has loaded, so the original never flashes first and nothing moves. It is not the visitor's change: no `uvalib-lightbox-version` event, no analytics, nothing written to the address. A value that does not name a version of the image (`7` with two versions, `wipe:50:4`, `nope`) is ignored with one console warning, and the image opens on the original. With the `versions` callback, set `data-version` on the link too.

  ```html
  <a
    href="/media/plate-12.jpg"
    data-caption="Plate 12, expanded frame (AI)"
    data-version="1"
    data-versions='[{"label": "Original"}, {"label": "Expanded frame (AI)",
    "href": "/media/expanded/plate-12.jpg", "frame": "percent:18,12,64,70"}]'
    >…</a
  >
  ```

- **Apps.** The `versions` property is a function from `{ element, id, href, index }` to the versions (or null). An entry without a label, or whose `href` is not http(s), relative or a PNG, JPEG, GIF or WebP `data:` image, is left out with one console warning; with fewer than two usable versions the image is shown as before. Previous and Next show each image's own versions (or none) in the mode the visitor chose.
- **A different framing.** A version that shows more (or less) than the original, such as an AI-expanded frame, a scan of the whole plate with its border, or a crop, says where the original sits in it with `frame`: the original's box within that version, IIIF / Media Fragments style. `percent:x,y,w,h` is in percent of the version; pixels (`x,y,w,h` or `pixel:x,y,w,h`) are pixels of the version's `width` × `height`, which are then required (give the size of the version's full image, even when the viewer loads a smaller IIIF size). The original may reach past the version: a crop's frame is larger than the crop and starts left of or above it, so `x` and `y` may be negative and `w` and `h` over 100 (or over the version's `width` and `height`); `w` and `h` must be positive. A crop that keeps the middle half each way is `percent:-50,-50,200,200`; one that keeps the right half of a 2000 × 1500 original, 1000 × 1500 itself, is `-1000,0,2000,1500` with `"width": 1000, "height": 1500`. The first version (the original) has no frame; a frame that does not parse, or pixels without `width` and `height`, is ignored with one console warning (the version is shown with the original's framing). The viewer then draws every version at the original's scale in one box big enough for them all, with the original's pixels lined up across versions. The box is reserved from the frames as soon as the original has loaded, so a version loading, or a change of mode, never moves the page. The part of the box a version (or the original) does not cover is empty, shown with a faint hatch, never content. **Switch**: each version at its place (the original at its box, the rest empty; a crop hides the original around it, so the crop shows at its place in the original's box). **Reveal**: the divider spans the whole box; on its start side the version, on its end side the original over its box and empty around it, so the divider shows exactly what was added. A crop's side shows the crop where it exists and is empty around it (the original is not drawn there), so the divider shows exactly what was cut. **Fade**: the version, with the original over its box fading out, so what was added around it shows from the start; with a crop, the original fades out to the crop where it exists and to empty around it. Regions are defined on the original and their outlines stay on the original's box in every mode and version. Say what was added in the version's note:

  ```html
  data-versions='[ {"label": "Original"}, {"label": "Expanded frame (AI)", "href":
  "/media/expanded/lawn-games.jpg", "frame": "percent:18,12,64,70", "note": "Everything outside the
  original edges is painted by an AI model."} ]'
  ```

  With pixels: `"frame": "430,240,1600,1400", "width": 2500, "height": 2000`. A crop (the original reaches past it): `{"label": "Detail", "href": "/media/detail.jpg", "frame": "percent:-25,-25,150,150"}`, the middle two thirds each way.

- **Event.** `uvalib-lightbox-version` when the visitor changes the comparison (once a slider settles): `detail: { id, mode, index, value }` (`mode` `switch`, `wipe` or `fade`; `index` the version shown or compared, from 0; `value` the percentage of it shown, `null` in Switch). Not fired on open or for a comparison restored from the address. Bubbles and is composed. Analytics: `['uvalib-lightbox', 'compare', '<mode>', N]` (N the version's place from 1), never a label or URL.

### Image regions

`<uvalib-image-regions>` outlines regions of an image (people, objects, inscriptions, page areas), numbered, with a list of the same regions beside it (under it on a narrow screen). Entry: `uvalib-image-regions.js` on the CDN, `@uvalib/web-components/uvalib-image-regions.js` on npm. See the [Image regions](https://uvalib.github.io/reusable-web-library/#image-regions) example.

```html
<script
  type="module"
  src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-image-regions.js"
></script>

<!-- The page's own image and list: it works before the script loads and without it. -->
<uvalib-image-regions label="People">
  <img src="group.jpg" alt="Five students on the Rotunda steps" width="1200" height="800" />
  <ol>
    <li data-xywh="percent:12,30,10,22">
      <a href="/people/42">Person 1</a>
      <button type="button" class="uvalib-button uvalib-button--small">Not this person</button>
    </li>
    <li data-xywh="xywh=560,240,120,176">
      Person 2
      <button type="button" class="uvalib-button uvalib-button--small">Name this person</button>
    </li>
  </ol>
</uvalib-image-regions>

<!-- Or the items property, and the element draws the list. -->
<uvalib-image-regions
  id="page"
  label="Regions"
  src="page.jpg"
  alt="A manuscript page"
  width="900"
  height="1200"
></uvalib-image-regions>
<script type="module">
  document.querySelector('#page').items = [
    { label: 'Inscription', x: 10, y: 8, w: 80, h: 12, unit: 'percent', href: '#inscription' },
    { label: 'Seal', x: 640, y: 980, w: 160, h: 160, description: 'Wax, red' },
  ];
</script>

<!-- In the image viewer: data-regions on a link (or the lightbox's regions callback). -->
<uvalib-lightbox regions-label="People">
  <a
    href="group-large.jpg"
    data-caption="Students on the Rotunda steps"
    data-regions="percent:12,30,10,22 Person 1; percent:46,30,10,22 Person 2"
  >
    <img src="group-small.jpg" alt="Students on the Rotunda steps" width="300" height="200" />
  </a>
</uvalib-lightbox>
```

With your own actions in each entry, give the viewer the page's list: `data-regions-list` names an `<ol>` (or `<ul>`) of `<li data-xywh>` anywhere in the page, usually `hidden`.

```html
<uvalib-lightbox regions-label="People">
  <a
    href="board-large.jpg"
    data-caption="The Board of Visitors, 2019"
    data-regions-list="people-board-2019"
    data-image-width="3000"
    data-image-height="2000"
  >
    <img src="board-small.jpg" alt="The Board of Visitors, 2019" width="300" height="200" />
  </a>
</uvalib-lightbox>

<ol id="people-board-2019" class="people" hidden>
  <li data-xywh="410,380,220,260">
    Tim Kaine
    <button type="button" data-person="kaine" data-act="confirm">Confirm Tim Kaine</button>
    <button type="button" data-person="kaine" data-act="reject">Not Tim Kaine</button>
  </li>
  <li data-xywh="1210,400,200,250" data-label="Person 2">
    Person 2
    <button type="button" data-face="2" data-act="name">Name person 2</button>
  </li>
</ol>

<script type="module">
  // The buttons are the page's: listen on the list (it is the same element while open).
  document.querySelector('#people-board-2019').addEventListener('click', (e) => {
    const button = e.target.closest('button[data-act]');
    if (button) saveAnswer(button.dataset); // your own code
  });
</script>
```

- **The list is the way in.** Every region is an entry in the list, with the same name and the page's own links and buttons. The outlines are a visual aid: the overlay is `aria-hidden` and the outlines are not focusable, so no region is a second tab stop. Clicking an outline fires `uvalib-image-regions-activate`, then moves focus to its entry; from there Tab reaches its links and buttons. Labels shown on a highlighted outline are the list's text, so nothing is only on hover.
- **Regions.** An `<ol>` child whose `<li>` items carry `data-xywh`, IIIF and Media Fragments style: `percent:x,y,w,h`, or pixels (`x,y,w,h`, `pixel:x,y,w,h` or `xywh=…`) of the image's natural size, or of `image-width` × `image-height` when the image is a smaller derivative of the original (a IIIF `,880` size, say). A label is `data-label`, else the entry's first link, else its text without its buttons. `data-id` (or `id`) is sent back in events. Or set `items` (`{ id?, label, x, y, w, h, unit?: 'px' | 'percent', href?, description? }[]`): it replaces the child list. A pixel region is drawn once the image's size is known.
- **Host content.** The child list and everything in it stay the page's: the element only numbers, positions and highlights them (it adds `data-uvalib-region` and, while highlighted, `data-uvalib-active` to each `<li>`, and `tabindex="-1"` when an outline moves focus to one). Your buttons' events are yours.
- **Numbers and highlight.** Outline numbers are the list's numbers (from 1, or the `<ol>`'s `start`); `numbering="none"` hides them on the outlines. Hovering or focusing an entry, or anything in it, highlights its region: a thicker double outline with its label, the others dimmed, and the entry gets a bar at its start and a tint. Hovering an outline highlights its entry. Not colour alone.
- **Contrast on any image.** Each outline is white inside black (2px each, 4px highlighted), with black number badges, on light and dark photos alike and in dark mode; in forced colors they are Canvas and CanvasText, the highlight is Highlight (the overlay alone has `forced-color-adjust: none`).
- **Layout.** The image keeps its own width (at most the element's) and the list sits beside it when 14rem is left, else under it, so it reflows at 320px. Outlines are in percent and scale with the image; give the image `width` and `height` so its space is reserved. `base.css` gives the children the same layout before the element upgrades, so the image does not move. `hide-outlines` hides the outlines and keeps the list. `label` (default “Regions”) is the list's heading; `heading-level` sets its level (default: one below the heading before it).
- **Events.** `uvalib-image-regions-activate` when an outline is clicked, before its entry takes focus: `detail: { index, item, entry }` (`index` from 0; `item` the region's record; `entry` the page's own `<li>`, from the child list or a lightbox's `data-regions-list`, or `null` when the list was drawn from `items`). It is cancelable: call `preventDefault()` and focus your own control in the entry instead, for example the field of a "Who is this?" form you just revealed. Keep focus in the entry, so keyboard and screen-reader users land in the same place. `highlight` (`detail: { item, index }`, `item` null when none) as hover or focus changes the highlight. `select` (`detail: { item, index, entry }`) still follows every outline click, after focus moved; prefer the activate event, since `select` is also the native text-selection event, which a `document` listener hears from every input. All bubble and are composed, so a page hears them from inside `<uvalib-lightbox>` too. Never reach into the shadow DOM's outlines (`part="region"`, `data-index`) for clicks: they can change in any release.

```js
document.addEventListener('uvalib-image-regions-activate', (e) => {
  const form = e.detail.entry?.querySelector('.who-is-this');
  if (!form) return; // the entry takes focus as usual
  e.preventDefault();
  form.hidden = false;
  form.querySelector('input').focus();
});
```

- **Lightbox.** On `<uvalib-lightbox>`, `data-regions` on a link is a JSON array of region objects, or `xywh` values each followed by its label, separated by `;` (`percent:10,20,30,40 Person 1; 160,120,320,240 Sign`; use JSON when a label contains `;`). Or set the lightbox's `regions` property to a function from `{ element, id, href, index }` to regions. An image with regions shows the outlines over it and their list beside it, and a “Show regions” toggle (`aria-pressed`) hides the outlines; `regions-label` names the list. `<uvalib-image-regions>` is loaded the first time it is needed. Because the viewer asks for a resized IIIF image, give pixel regions `data-image-width` and `data-image-height` (the original's size), or use percent. Images without regions are unchanged.
- **The page's own list in the viewer.** `data-regions-list="<id>"` on a lightbox link (or the lightbox's `regionsList` property, a function from `{ element, id, href, index }` to the list element, for apps) names an `<ol>` or `<ul>` of `<li data-xywh>` entries in the same page (or the same shadow root as the lightbox), usually `hidden`. While that image is open the list is its region list, exactly as `<uvalib-image-regions>` uses its child list: the numbers, the highlight both ways and an outline click focusing its entry are the component's; the entries and their buttons and links stay yours. An outline click first fires `uvalib-image-regions-activate` with your own `<li>` as `detail.entry` (cancelable, to focus your own control in it; see [Image regions](#image-regions) events). It is the same element, not a copy, so listeners you added (on the buttons or on the list) keep working, and when the image changes or the viewer closes it goes back where it was, with its own `hidden` state, and without the `data-uvalib-*` attributes or `tabindex` the viewer added. Change it while it is home (a name confirmed, a person added) and the next open shows the change; changes while it is open are seen too. If an image has both, the list wins over `data-regions` and the `regions` callback (with one console warning). **Styles:** in shadow mode the list becomes a child of `<uvalib-lightbox>` (with `slot="uvalib-regions-list"`) and is slotted into the viewer, never moved into the shadow root, so the page's CSS keeps applying; with `no-shadow-dom` it is moved into the viewer's `<uvalib-image-regions>`, still in the page. Either way it leaves its parent while open, so style it by its own id or class (`.people button`), not by where it sits in the page (`.sidebar ol button`). **Names:** the accessible names of your actions are yours, and must be unique in the list: “Confirm Tim Kaine”, “Not Tim Kaine”, “Name person 2”, never three “Confirm” buttons. A region's label is `data-label`, else the entry's first link, else its text without its buttons. If focus is in the list when the visitor moves to the next image, it goes to Close. Analytics are unchanged: outline clicks report the list's heading (`regions-label`) and the number, never a label.
- **Analytics.** `select` when an outline is clicked, with the list's `label` and the region's number. Never a region's label: it may be a person's name. Nothing on hover or focus.
- **Motion and styles.** The dimming fades only without `prefers-reduced-motion: reduce`. Shadow and light DOM; `no-style` keeps the layout and the outlines.

#### React and other frameworks

The lightbox lends the page's own nodes (a `data-regions-list` list, a `data-details-id` element) to the viewer: it moves them, and puts them back on close. With a framework that delegates events, render _into_ those nodes, never the nodes themselves.

- **Why clicks stop.** React (17 and later, including 18 and 19) does not listen on each button: it listens on the root container and on each portal's container, and routes a click by the container whose listener hears it. A list rendered _inside_ a portal (`createPortal(<ol data-…>…</ol>, panel)`) belongs to that portal; when the viewer moves the `<ol>` out of the portal's container, its clicks no longer pass through that container's listener, and the root's listener leaves portal events to the portal, so `onClick` silently never runs. React may also throw when it later removes a node that is not where it left it. Vue, Svelte and others do not route events this way, but they too expect to find the nodes they rendered where they put them.
- **What works.** Create the `<ol>` (or the details element) once, outside the framework, make it the portal's target, and render only the entries into it. React then listens on the `<ol>` itself, and that listener moves with it, so clicks keep working while it is lent; the framework never moves or removes the `<ol>`. Do the same for details: the `data-details-id` element is the portal target, and its contents are the framework's. Details rendered after a fetch are picked up while their image is open.

```jsx
// Illustrative. One list and one details element per photo, made outside React.
function useLentElement(tag, id) {
  const [el] = useState(() => {
    const node = document.createElement(tag);
    node.id = id;
    node.hidden = true; // the viewer shows it while its photo is open
    document.body.append(node);
    return node;
  });
  useEffect(() => () => el.remove(), [el]);
  return el;
}

function Photo({ photo }) {
  const people = useLentElement('ol', `people-${photo.id}`);
  const details = useLentElement('div', `details-${photo.id}`);
  return (
    <>
      <a
        href={photo.full}
        data-id={photo.id}
        data-regions-list={people.id}
        data-details-id={details.id}
      >
        <img src={photo.thumb} alt={photo.alt} width={photo.w} height={photo.h} />
      </a>
      {createPortal(
        photo.people.map((p) => (
          <li key={p.id} data-xywh={p.xywh}>
            {p.name}
            <button type="button" onClick={() => confirm(p)}>
              Confirm {p.name}
            </button>
          </li>
        )),
        people,
      )}
      {createPortal(<PhotoDetails photo={photo} />, details)}
    </>
  );
}
```

`no-shadow-dom` is not needed for this. A lightbox `regionsList` callback that returns such an element works the same way.

## Maps

`<uvalib-map>` shows places (buildings, rooms, outdoor spaces) as markers sized by a count, each a link to the place's page, with a list of the same places under the map. It wraps [Leaflet](https://leafletjs.com) 1.9, which **your page provides**: the library never bundles Leaflet, and its CDN entry imports nothing from it. `leaflet` is an optional peer dependency of the npm package. Entry: `uvalib-map.js` on the CDN, `@uvalib/web-components/uvalib-map.js` on npm. See the [Map](https://uvalib.github.io/reusable-web-library/#places-map) example.

```html
<!-- CDN: Leaflet first (defer keeps it before the module scripts), then the element. -->
<script
  defer
  src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"
  integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo="
  crossorigin=""
></script>
<script
  type="module"
  src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-map.js"
></script>

<!-- The child list is the list of places, before the script runs and after. -->
<uvalib-map label="Places on Grounds" count-label="photos">
  <ul>
    <li>
      <a href="/places/rotunda" data-lat="38.0356" data-lng="-78.5034" data-count="2702"
        >The Rotunda</a
      >
    </li>
    <li>
      <a
        href="/places/alderman"
        data-lat="38.0367"
        data-lng="-78.5055"
        data-count="640"
        data-description="The main library."
        >Alderman Library</a
      >
    </li>
  </ul>
</uvalib-map>
```

```js
// npm: give the element the Leaflet module (npm i leaflet).
import * as L from 'leaflet';
import '@uvalib/web-components/uvalib-map.js';

const map = document.querySelector('uvalib-map');
map.leaflet = L;
map.items = [
  {
    id: 'rotunda',
    name: 'The Rotunda',
    lat: 38.0356,
    lng: -78.5034,
    count: 2702,
    href: '/places/rotunda',
  },
  { id: 'stadium', name: 'Scott Stadium', lat: 38.0311, lng: -78.5137, count: 1150 }, // no href: a button
];
map.addEventListener('select', (e) => console.log(e.detail.item.id));
```

- **Leaflet.** The `leaflet` property (the module namespace, or its `default`) wins; otherwise `window.L` (leaflet.js from a script tag, also loaded `async` or after the element: it looks again once the page has loaded). Without either, only the list is shown, with one console warning a second after the page loads. Leaflet's `leaflet.css` is **optional**: the element carries the layout rules the map needs (panes, tiles, controls, tooltip), in shadow DOM and light DOM alike, so there is nothing to adopt into the shadow root. A page that also loads `leaflet.css` (for its own maps) keeps the element's sizes and colours.
- **Places.** `items` (`[{ id?, name, lat, lng, count?, href?, description? }]`) wins over the children while non-empty. Children: one `<ul>` or `<ol>` of `<li>`, each with an `<a href>` carrying `data-lat`, `data-lng` and optionally `data-count`, `data-id` and `data-description` (or those on the `<li>` itself, for a place without a page). A place without valid coordinates is listed but has no marker. Hrefs other than relative, http(s), `mailto:` and `tel:` become plain text. The list follows changes to the children.
- **Markers.** Each is a real link (a button when there is no `href`) named “The Rotunda, 2,702 photos”: `count-label` is the noun (default “items”; a count of one drops a trailing s). The dot is 24 to 56px, by the square root of the count, in a target of at least 44px; smaller dots sit above larger ones. Tab, or the arrow keys, Home and End, move between the markers shown (a group counts as one, and an open ring's places follow it); Enter (or Space) follows the link, or chooses the place. A hover or focus shows a tooltip with the name and count (it is also in the marker's name and the list, never the only source) that stays until another place is hovered or focused, the pointer leaves the map, or Escape.
- **Places close together.** Markers whose 44px targets would overlap at the current zoom (WCAG 2.5.8 needs nothing more for targets that size) are drawn as **one group marker**, recomputed after every zoom, resize and change of places (greedy, in screen space, largest count first; no plugin). A group is a button showing how many places it holds, with a second ring (not colour alone), sized by their summed count (32 to 64px), and named “The Rotunda and 2 more places, 3,610 photos”: the largest place's name, “and N more” with `place-label` as the noun (default “places”; one drops a trailing s: “and 1 more place”; set `place-label="rooms"` for “and 2 more rooms”), then the total. Choosing it (click, Enter or Space) zooms in, centred on its places, to the first level at which they part (a jump under reduced motion), and focus moves to the largest place's marker. When they cannot part (one shared point, or already at the maximum zoom) it spreads them in a ring around the group instead, each 44px target 24px clear of the others and of the group (`aria-expanded="true"` on the group), with focus on the first; Escape, choosing the group again, or any zoom closes the ring and focus returns to the group. `select` fires only for places, never for a group. Every place stays reachable by pointer (group, then zoom or ring), by keyboard and by the list. A very large group's ring can be wider than the map (it pans to centre it).
- **The list and the map are linked.** Hovering or focusing a list entry highlights its marker (a ring and a larger dot, not colour alone) and brings it into view; hovering or focusing a marker outlines its list entry. A place inside a group highlights the group, whose tooltip names that place (“Dome Room, 600 photos, One of 3 places here”); a group highlights all its places' entries.
- **The region.** The map is `role="region"` named “<label>, map” (`label` is required: one console warning without it), after a “Skip map, go to the list” link (shown on focus; it moves focus to the list, which is named “<label>, list”) and a visible line of key instructions. With the map itself focused, Leaflet's own keys pan (arrows) and zoom (+ and −). The wheel does not zoom (no scroll trap); the zoom buttons are 44px with the library focus ring. The attribution stays, readable (13px, underlined links).
- **Opening view.** The bounds of the places, as close as the largest marker allows (half zoom steps), moved clear of the zoom buttons and attribution when a marker would sit under them; or `center="lat,lng"` and `zoom`. It refits on resize until the visitor moves the map.
- **Tiles.** `tile-url` (default `https://tile.openstreetmap.org/{z}/{x}/{y}.png`) and `attribution` (HTML; default “© OpenStreetMap contributors”). OpenStreetMap's tiles are for light use only: their [tile usage policy](https://operations.osmfoundation.org/policies/tiles/) asks for the attribution (kept here) and no heavy traffic. For a busy page use a library-hosted tile server or a commercial provider, and set both attributes.
- **Dark mode.** In the page's dark mode, `dark-tile-url` gives dark tiles; without it the light tiles are inverted with a CSS filter on the tile pane only (`--uvalib-map-dark-filter`, default `invert(1) hue-rotate(180deg) brightness(0.95) contrast(0.9)`), so markers, controls, the tooltip and the attribution are never filtered. Everything else follows the role tokens.
- **Motion, colours and layout.** `prefers-reduced-motion` turns off Leaflet's zoom, fade and marker animations, inertia and the highlight's transition, and panning to a place jumps. In forced colors the markers, controls, tooltip and list entries keep borders, and the highlight is a Highlight outline. The map is `--uvalib-map-height` tall (default `min(24rem, 75vw)`, at least 12rem); the list sits under it in as many columns as fit, one on a phone, with no sideways scroll at 320px.
- **Before the script loads.** `base.css` shows the key instructions and holds the map's height above the child list, so the list does not move when the map is drawn.
- **Modes.** Shadow DOM (default) or `no-shadow-dom`; `no-style` keeps Leaflet's layout, the map height, the 44px targets and the hidden marker names, and drops the colours.
- **Events and analytics.** `select` (`detail: { item }`, bubbling, composed and cancelable) when a marker is chosen; cancel it to stay on the page for a place with an `href`. Analytics: `select` with the map's label and the place's position from 1, `expand` with the label and the number of places in the group chosen, and `zoom` with the label and the zoom level, 1 s after the last zoom-button press. Never a place's name, coordinates or URL.

### Floorplan (`<uvalib-floorplan>`)

`<uvalib-floorplan>` renders an accessible, responsive SVG building floorplan—with an optional interactive 3D tilted floor-stack overview (`view="overview"`) that transitions into detailed top-down floor views—for locating rooms, study spaces, printers/resources, and indexed Library of Congress call-number shelf ranges, with single-floor, multi-floor, and step-free accessible wayfinding as well as curated self-guided tours. Entry: `uvalib-floorplan.js` on the CDN, `@uvalib/web-components/uvalib-floorplan.js` on npm. See the [Shannon Library](https://uvalib.github.io/reusable-web-library/#floorplan), [Music Library](https://uvalib.github.io/reusable-web-library/#floorplan-music), and [Brown Science & Engineering Library](https://uvalib.github.io/reusable-web-library/#floorplan-brown) examples.

**Try a patron task.** The [Shannon task example](examples/floorplan-tasks/) uses one plan for booking, quiet study, stacks and orientation. Its availability and occupancy readings are illustrative. The [shareable links example](examples/floorplan-links/) maps stable room, shelf and QR landmark identifiers to synced places without sharing patron search or booking data. The host owns history and confirms the starting point.

**Reading the map.** Overview rows use the supplied highlights or a short list of place categories, with floor-specific estimates where available. Open a floor for detail. Labels use screen space and yield to controls, markers and higher-priority labels as room runs out. Keyboard focus, selection and matches take priority. Full place names remain in the directory. Text baked into a source drawing remains part of the artwork. Use the place data for accessible labels. In both DOM modes, the drawing accepts `--uvalib-floorplan-paper`, `--uvalib-floorplan-drawing-opacity`, `--uvalib-floorplan-drawing-filter` and `--uvalib-floorplan-drawing-line`. Forced colors use system colors.

**Following a route.** On a mapped route, use Previous step and Next step, collapse All steps for a shorter view, or use Show on map to return to the current instruction. A floor transition opens the arrival floor. Use verified corridors and connections for step-free directions. Synced LibCal plans without a routing graph give floor and landmark context only.

```js
import '@uvalib/web-components/uvalib-floorplan.js';

const el = document.querySelector('uvalib-floorplan');
el.data = {
  building: 'Edgar Shannon Library',
  floors: [
    {
      id: 'first',
      label: 'First Floor',
      locations: [
        { id: 'entry', name: 'South Entrance', kind: 'entrance', x: 500, y: 550, isEntrance: true },
        {
          id: 'stacks-hj',
          name: 'Mobile Shelving Stacks (H–J)',
          kind: 'stacks',
          x: 720,
          y: 440,
          callNumbers: [{ from: 'H', to: 'J', label: 'Social & Political Sciences' }],
        },
      ],
    },
  ],
};
// Programmatic & AI Agent helpers:
el.findCallNumber('HQ 796');
el.showDirections('entry', 'stacks-hj', { accessibleOnly: true });
```

- **Zero external map dependencies & 3D floor stack.** Renders crisp architectural SVG geometry (`box` or custom SVG `d` path strings for curved wings and zones, `role: 'stacks-grid' | 'entry-path' | 'wall'` details, and semantic `accent` tones) directly—including CSS 3D tilted floor stacks (`view="overview"`, orbit controls, and per-floor `summary` highlights) that transition cleanly to top-down floor plans—so it works on desktop, tablet, mobile, and sandboxed AI Agent / MCP App frames with zero network tile requests.
- **Call-number indexing.** `callNumbers` on any location accepts LC spans (`{ from: 'H', to: 'J' }`, `{ from: 'HQ 1', to: 'HQ 2044' }`). A span that ends at a class number holds everything filed under it (`HQ 2044 .S55 2020` is in `HQ 1`–`HQ 2044`), class letters are matched in any case (`hq`), and of overlapping spans the narrower ranks first. Searching (Enter commits) or calling `findCallNumber()` parses LC classes, numeric divisions, and Cutter decimals (`.C65` < `.C7`), selects the most specific match, switches to its floor, and links straight to directions.
- **Accessible & multi-floor directions.** Supply `nodes`, `edges`, and inter-floor `connections` (`elevator`, `stairs`, `ramp`, `passage`) to compute shortest paths. Checking `accessible-route` makes routes and tours step-free: never stairs (even ones marked `accessible`), nothing marked `accessible: false`, and no swapping a location's own `nodeId` for a nearer one. When an endpoint's floor has no corridor nodes, the component falls back to compass-oriented dashed guidance from pin to pin; a step-free route between such floors needs an elevator or ramp pin marked `accessible: true` on both. Every walking leg gets a written step, and each visit to a floor is its own line. A tour is step-free when it is marked `accessible` or `accessible-route` is set; a leg it cannot route draws no line and gets a note in the directions instead.
- **While a library loads, the plan's room is held.** With `library="…"` the library's directory is imported after the element upgrades, so it may arrive after the page is first drawn. Until it does, the full view says "Loading the floor plans…" (`aria-busy="true"`) over an empty copy of the plan's boxes, laid out by the same rules and container queries: the title and floor buttons, the search and filter chips, the map at `--uvalib-floorplan-height` (or the 3D stack, a row per floor), the availability key, and the directory or the Details card, side by side from 48rem and stacked below it (or with `compact`). The copy is `aria-hidden`, `inert` and static (nothing animates), and has no text of its own. Its counts and words (floors, labels, the kinds of places) come from the library's shape, written by the sync with the data, so the loaded plan takes the same height to the pixel for every library, view and `hide-*` combination, wide or narrow. What can't be known before the data arrives is estimated: a chosen place's details (`selected`) and a call number's banner and filtered directory (`call-number`), which matter only below 48rem, where the panel is under the map. For those, or for a height before the element upgrades (base.css holds only the map's height), set **`--uvalib-floorplan-min-height`** (no default): base.css holds it before upgrade and the element keeps it while the library loads. Once the plan shows, it takes its own height; unlike `--uvalib-popular-times-min-height`, it is not kept as a minimum. The answer views keep their own room, as before.
- **Routing loads on first use.** Routing (Directions and tours) is not in the first load: the element imports it with `import()` when a route is first asked for or the Directions tab opens (on the CDN, `chunks/routing-*.js` beside it; a bundler splits it out or, building one file, inlines it). Call-number lookups, search, `call-number`, the answer view and its sentences are in the first load and synchronous, as before. Once routing has loaded, `showDirections()` and `showTour()` return the route synchronously, as always; called before it has arrived, they return `null` at once, then draw the route and fire `uvalib-floorplan-route` (once) when it lands, from the start and destination as they are then (a later request or `clearRoute()` replaces it): listen for the event, or `await el.updateComplete` (it waits for that code). If routing fails to load, the error is logged and no route is drawn; the next request tries again.
- **Declarative HTML fallback.** When `data` is omitted, child `<section data-floor data-label>` elements or a `<ul>`/`<ol>` of `<li data-x data-y data-kind data-call-numbers>` items populate the floorplan.
- **Keyboard and screen readers.** The directory is the main path; the map's places are 44px buttons in screen space with one tab stop (arrow keys, Home and End move between those in view; filtered-out places are disabled), the map is one image named with the floor and its `imageAlt`, and choosing from the directory moves focus to the Details heading. The 3D overview's Tilt and Rotate buttons do what dragging does.
- **MCP App frames.** Under `<html data-uva-embedded>` or with `no-fetch`, nothing is fetched: `src` is ignored (setting `no-fetch` stops a load in flight) and only `data:` PNG, JPEG, GIF or WebP backdrops are drawn. Elsewhere a backdrop may also be a same-origin raster file; never SVG or another origin. Data that is not a floorplan (no `floors` list, a location without an id, name, known kind or x and y) shows a load error.
- **Events and analytics.** Fires `uvalib-floorplan-floor-change` and `uvalib-floorplan-select` whenever the component changes the floor or the selection (buttons, the directory, the map, search, `locate()`, `findCallNumber()`, directions and tours), `uvalib-floorplan-view-change`, `uvalib-floorplan-route` (directions, tours, and when new data or the step-free setting recomputes them), and cancelable `uvalib-floorplan-navigate` (and participates in `uvalib-navigate` under `<html data-uva-embedded>`). Analytics sends fixed names and numbers only: `floor`, `select`, `route` (directions and tours), `filter` (once typing pauses) and debounced `zoom`—never the label, building, search text, call numbers, or room names.

#### Library floor plans from LibCal (`floorplans/<library>.js`)

The Library's own buildings come ready to use, synced from LibCal LibMaps (the maps at [cal.lib.virginia.edu/maps](https://cal.lib.virginia.edu/maps)) and shipped in the package, so a page never calls LibCal: one module per library, all in one, `floorplans/clemons.js`, `shannon.js`, `brown.js`, `fine-arts.js`, `music.js` and `harrison-small.js` (CDN `https://unpkg.internal.lib.virginia.edu/web-components/v1/floorplans/shannon.js`, npm `@uvalib/web-components/floorplans/shannon.js`; its floors with their drawings, places, LibCal ids and call-number ranges, 57–287 KB as raw text, 15–69 KB gzipped). To load less (an MCP App under a size cap), each library is also split: its directory, `floorplans/<library>/directory.js` (everything but the drawings, 3.6–36.4 KB raw, 1.3–7.4 KB gzipped), and each floor's drawing, `floorplans/<library>/<floor>.js` (`floorplans/shannon/fourth-floor.js`; 10.9–59.8 KB raw, 3.3–14.5 KB gzipped), so an App loads only the floors it shows; a directory and any one of its floors is at most 98,676 characters raw (sizes per library and floor: [docs/floorplans-data.md](docs/floorplans-data.md)). All are default exports, data only (no Lit, no element). **The same data as JSON**, for a server that is not JavaScript: `floorplans/index.json` (`{ libraries, unmatched }`), `floorplans/<library>/directory.json` and `floorplans/<library>/<floor>.json`, each the default export of the module of the same name (index.js's `libraries` and `unmatched`), compact, built from the same source by the build (never edited by hand; a test checks every one against its module). They are in the npm package (`@uvalib/web-components/floorplans/shannon/third-floor.json`: `require.resolve`, `import … with { type: 'json' }`, or a plain read of `node_modules/@uvalib/web-components/dist/floorplans/shannon/third-floor.json`) and on the CDN (`https://unpkg.internal.lib.virginia.edu/web-components/v1/floorplans/shannon/third-floor.json`, served as `application/json`). `floorplans/index.js` exports `libraries` (each library's `slug`, `name`, LibCal `mapId` and `floors`, bottom to top, under 2 kB), `findLibrary(slug)`, `unmatched` and `withDrawings(library, …drawings)`, which returns the library with those floors' drawings in it (a new object; a drawing of another library is left out with a console warning).

```js
import '@uvalib/web-components/uvalib-floorplan.js';
import shannon from '@uvalib/web-components/floorplans/shannon.js';

const el = document.querySelector('uvalib-floorplan');
el.data = shannon; // a LibmapsLibrary: FloorplanData plus LibCal ids, every floor drawn
el.findCallNumber('PR6071 .N8 Q40 2015'); // Fourth Floor East Center
```

Nothing changes for existing users: `floorplans/<library>.js` is all in one, as in 1.20 (its drawings are now slimmer). An App joins the directory with the floors it shows:

```js
import shannon from '@uvalib/web-components/floorplans/shannon/directory.js';
import fourth from '@uvalib/web-components/floorplans/shannon/fourth-floor.js';
import { withDrawings } from '@uvalib/web-components/floorplans/index.js';

el.data = withDrawings(shannon, fourth); // floors without a drawing are drawn from their places
```

- **The shape.** `FloorplanData` (above) with `askAt` (the location id of the library's main service desk, where the sentences send people when the plans can't place a call number) and, per floor, `svg` once a drawing is put in (`LibmapsDrawing`: `{ slug, floor, svg }`; LibCal's drawing, sanitised: no scripts, event handlers, links, images, external references, `<style>` or `style=""`, so it can be drawn inline under a strict CSP; slimmed: whole units, half units for small lettering and icons, a tenth for hotspots, values an element inherits left out; viewBox `0 0 width height`, the locations' coordinates) `libcal` (`mapId`, `name`), and `shortName`, the floor's name for a sentence that already names the library (“Fourth floor” beside the `label` “Fourth floor - Shannon”; “Lower level”; “Second floor (Georges Student Center)”), made by the sync from the label without the library's name, in sentence case, or set in `labels.json`'s `$libraries.<slug>.shortNames` where that reads wrong (`shortLabel` stays the floor button's “4”); the index's floors carry it too; per location, one footprint (`polygon`, `d` or `box`, in the floor's coordinates) and `libcal`: the hotspot `type` (`space`, `holdings`, `other`, `place`), its LibCal `id` (for a space, the Spaces API id: match live availability by it), the drawing's `shape` id, and for spaces the Spaces API category. Spaces carry `capacity`, `reservable` and their LibCal page as `href`; stacks carry `callNumbers` with `scheme` (`LC`, `SuDoc` or `other`; only LC ranges are matched by call-number search) and `collection`; other hotspots a kind, a name (LibCal names most of them only by their drawing's shape id: a reviewed table, `scripts/libmaps/labels.json`, gives the readable names written from their LibCal descriptions, “Study tables among the shelves” for `ss-tables_L`; otherwise one from the id, “Printers and copiers”, “Classroom 223”), and LibCal's description and link. Show `name`, never `libcal.name` (LibCal's own name, given only when it differs from `name` and from the shape id). Types: `LibmapsLibrary`, `LibmapsDrawing`, `LibmapsIndexEntry`, `FloorplanLibcalLocation` from the package root.
- **Nothing dropped.** What LibCal has but the sync could not place is listed in each library's `unmatched` (a hotspot whose shape the drawing lacks, a stack with no hotspot of its name, a zone with no floor map, a public space on no map), with its floor and call-number ranges when known (a stack LibCal lists twice, with the same name and ranges, is shipped once; the report lists the duplicates); `floorplans/index.js`'s `unmatched` holds what belongs to no library (a LibMaps location with no map).
- **What is missing, and its fix.** [docs/floorplans-data.md](docs/floorplans-data.md), written by every sync, has a checklist per library (floors drawn, stacks mapped, the general stacks' call-number ranges in order, every hotspot matched, real names), sample call numbers with what a page would say, every item not joined marked as a known gap or new, and the sizes. The known gaps (`scripts/libmaps/known-gaps.json`) each say what would fix them in LibCal: Shannon's fifth floor stacks are on its drawing but have no hotspots in LibCal (a call number there opens the floor and says its stack isn't marked), Shannon's general stacks begin at H (`F230 .J5` is not on these plans), duplicate stacks, three hotspots without a shape, rooms on no map, and five libraries with no stacks at all.
- **Static only.** Names, capacities, categories, call-number ranges and descriptions; never availability, which the page or App supplies by LibCal space id.
- **Keeping it current:** see `pnpm floorplans:sync` under [Development](#development).

**In `<uvalib-floorplan>`.** Give a library as `data`, several as `libraries` (a picker: one 44px pressed button per library; a chosen library opens on its 3D floor stack), or name one with `library`:

```html
<!-- On the CDN: the component imports floorplans/shannon/directory.js from beside itself, then
     the drawing of each floor it shows (floorplans/shannon/<floor>.js; every floor's for the 3D
     overview). -->
<uvalib-floorplan libraries="all" library="shannon" call-number="PS3545 .I345"></uvalib-floorplan>
```

- **`library` and `libraries="all"` (or slugs) load only on the CDN**, from the package's own `floorplans/` next to the component (`floorplanLoader.resolve` says where; the import is computed, so a bundler never pulls all six libraries in). A directory given as data on the CDN has its shown floors' drawings imported the same way. With npm and a bundler, import the libraries you show and give them as data: `el.libraries = [clemons, shannon]` (with `library="shannon"` to pick one) or `el.data = shannon`; to bundle less, a directory and some floors, `withDrawings(shannonDirectory, fourth)`. In an embedded view (`<html data-uva-embedded>`) or with `no-fetch` nothing is ever imported: a library that is not given is named in words, and a floor given without its drawing is drawn from its places (with a console warning naming the module).
- **The drawing.** A floor's `svg` is drawn inline (no request), on light paper in either colour scheme and as a picture in forced colours. At run time it is parsed as inert XML and rebuilt from an allowlist (groups and shapes, geometry and presentation attributes checked against their grammar); a drawing with anything active or external (a DOCTYPE or entity, script, foreign object, image, link, `<use>`, style sheet or `style=""`, animation, `on…` handler, `href` or `url()`) is refused whole and the floor is drawn without it, with a console warning. Its ids become `data-shape`, so floors drawn twice never clash. Every hotspot is a 44px place button (one tab stop; arrow keys, Home and End), filtered by the category chips.
- **Booking eligibility.** Set `plan.bookableIds = ['space-169211']` to restrict both `book-action` and `book-href` in full details and answers. Use location IDs, independent of any availability entries. Replace the array to update open details. An empty array hides all booking actions. Omit it or set `undefined` for the original behavior. A valid booking link still takes precedence over the button. The server must enforce eligibility.
- **Availability** is the page's or App's to give (LibCal's Spaces API needs a secret; the component never fetches it): `el.availability = { 15080: 'available', 15082: 'busy', 15084: 'closed', 15065: 'unknown' }` by LibCal space id (or a function `(spaceId, location) => state`; after what it reads changes, call `el.requestUpdate('availability')`). Each state is shown in words (Available, Booked, Closed, Availability unknown) with a glyph on the place button, a pattern on the map and a key, never by colour alone; `available-only` (or the "Available now only" button) lists only the available spaces. **For a chosen time** (a person picks when, or the App asks): give each space `{ status, label?, freeTimes? }` instead of the bare state, e.g. `{ 15080: { status: 'available', label: 'Free until 5pm', freeTimes: [{ start: '2026-12-14T14:00:00-05:00', end: '2026-12-14T17:00:00-05:00' }] } }` (the bare string still works), and say the time in words with `availability-label="Free 2–3 pm today"`: it captions the key and names the filter ("Free 2–3 pm today only"). `status` is the space's state for that time (the filter and the pattern go by it); `label` (one line; longer is cut) replaces the state's word in its badge, the word still said to screen readers; `freeTimes` (ISO 8601; without an offset, New York wall time) are listed in its details in New York time ("Free times today: 2pm–3:30pm, 4pm–5pm"), and an empty list says "No free times". `uvalib-floorplan-select` keeps `availability` the state and adds `availabilityLabel` and `freeTimes`. `book-href="https://cal.lib.virginia.edu/space/{id}"` adds "Book this space" to a space's details. An App that books with its own tools sets `book-action` instead: "Book this space" is then a button (no link leaves the App; the space's own LibCal link is left out) that fires `uvalib-floorplan-book` with `{ libcalId, id, location, floor, availability, availabilityLabel, freeTimes }`, bubbling, composed and cancelable: call `preventDefault()` to say you took it (if nobody does, the button says booking isn't available here). With `book-href` the link stays, and the same event fires first: canceling it stops the link. The App's own buttons go in the details with `slot="actions"` (`<button slot="actions">Check times</button>` as a child; shown while a place's details are; read the place from `uvalib-floorplan-select`).
- **How busy** (an occupancy estimate, issue #103) is also the page's or App's to give, as a property: `el.busyness = { library: { level: 'busy', percent: 70, updated: '2026-12-16T14:55:00-05:00', note: 'Counted at the entrances.', source: 'the door counters' }, floors: { 'fourth-floor': { level: 'very-busy', updated: '…' } } }` (`FloorplanBusyness`; every field but `level` and `updated` optional; `floors` by floor id, only when a source counts floors). `level` is one of `not-busy` (Not busy), `a-little-busy` (A little busy), `busy` (Busy), `very-busy` (Very busy) or `unknown` (Unknown); any other value is `unknown`. Map your source to a level yourself: the component never derives it from `percent`, which (0–100, rounded) only adds "about 70% full" ("Busy, about 70% full"; not with `unknown`). Each level has its own glyph, a ring empty, a quarter, half or wholly filled (a "?" for unknown), beside its words and never colour alone. `updated` (ISO 8601; without an offset, New York time) is shown as its age in a `<time datetime>`: "updated just now" under a minute, then "5 minutes ago", "2 hours ago", "3 days ago", kept current each minute by one timer per component (only while an age is shown, the element connected and the page visible; never a live region, so the minute's change is not announced). Older than `busyness-stale-after` minutes (default 120) it adds "This estimate may be out of date." (a floor's badge: ", may be out of date"). An `updated` that is not a date shows no age; the summary still shows. Where it goes: the library's in a labelled box under the title (`role="group"` named by its visible heading "Shannon Library: how busy"; "Busy, about 70% full", "For the whole library, updated 5 minutes ago.", the note, "Estimate from the door counters."), never on a floor or place; a floor's as a badge in the 3D stack (part of its title button's description, with its note) and a pill on its map ("How busy:" said to screen readers; no age there, only the stale words); in the answer view (`answer`, and `answer-size="small"`) one line under the sentence, "Whole library: Busy, about 70% full. Updated 5 minutes ago.", counted by the height budget (the map gives it the room). Without `busyness` nothing changes. Set it with the data (or before the plan is drawn): set later, the box pushes what follows down. `catalog.js` and `answerSentence()` leave it out: it is about the building now, not where an item is.

  **In a narrow MCP App frame** (issue #107), add `busyness-size="small"` (`el.busynessSize = 'small'`): the library's reading is a line under the title, "Whole library: Busy. Updated 5 minutes ago." (the level's glyph and words; the age a `<time datetime>`), still the named group "<Library>: how busy", and an **Estimate details** disclosure (`<details>`) with the percent and comparison ("About 70% full, busier than usual."), the note and the source. Its summary previews the note on one line, for the eye only (its name is "Estimate details"), and adds "(may be out of date)" when the reading is stale, so the summary stays two short rows, stale or not (about 42px at 320px; the longest level and age, "A little busy" and "59 minutes ago", take a second line with base.css's 17px root). A floor's badge (3D stack) and pill (map) show the level and ", may be out of date"; the badge's percent, comparison and note and the pill's percent are said to screen readers only. Places' readings (`spaces`) are as above. With `compact hide-directory hide-search` as well, the Details and Directions panel waits in a **Details and directions** disclosure, which opens when a place is chosen or a route shown and never closes by itself (the routing code loads once it is open, or a place is chosen), and below 30rem a floor's map defaults to 204px, or 12rem if larger (`--uvalib-floorplan-height` still sets it); the 3D stack keeps its height, so give `view="floor"` in the markup. With a five-floor library and an App's own row of buttons, a floor's plan fits a 500px frame at 320px with the map at least 200px. Any other value of `busyness-size` is the normal box.

- **How busy each place is** (issue #106): `busyness.spaces`, one summary per room or space, `el.busyness = { library, floors, spaces: { 15080: { level: 'very-busy', updated: '…', comparison: 'busier' }, 'hotspot-62858': { level: 'not-busy', updated: '…' } } }`. A key is the LibCal space id (as `availability`, for a LibCal `space` hotspot) or the place's own location `id` (any place); when both name the same place, the location `id` wins (it is the more specific). Own keys only. Any summary takes an optional `comparison`, `busier`, `usual` or `quieter`, in `<uvalib-popular-times>`'s words: "busier than usual", "as busy as usual", "quieter than usual" (also on the library's box and line and a floor's badge in the 3D stack, not on a floor's pill). Busyness is never drawn on the map's pins; it is said in words, beside availability and never instead of it (a bookable room can be "Available" and "Busy" at once): the place's details have a line of their own, apart from the availability badge, "How busy: Very busy, busier than usual, updated 5 minutes ago." (the level's glyph with its words; percent, note and source when given; ", may be out of date" past `busyness-stale-after`); its directory row a badge with the level only, "Very busy" (", may be out of date" when stale; "Busyness unknown"); its place button's name ends "…, Available, How busy: Very busy" (no age). Two toolbar toggles appear once a place has a reading with a known level (not only `unknown`): "Not busy only" (`quiet-only`, keeps Not busy and A little busy; busier, unknown and places without a reading are left out, and their pins disabled; with `available-only`, search and the category chips, all apply; a stale reading still counts) and "Quieter first" (`quieter-first`, sorts the directory: Not busy, A little busy, Busy, Very busy, then unknown and no reading, otherwise in the usual order; the map is unchanged). Each says what it did in the live region and reports `filter` `quiet` or `sort` `quieter` with the count. In the answer view, an answered place with a reading joins the library's line ("This room", "This space" or "This place", by its kind): "This room: Busy, updated 2 minutes ago. Whole library: A little busy, updated 6 minutes ago." Replace the object to update it (or call `el.requestUpdate('busyness')`). Without `spaces` nothing changes.
- **Call numbers.** `call-number` (or `findCallNumber(cn, { collection })`) opens the stack's floor and selects it; when LibCal lists the stack for a floor but the map does not mark it (Shannon's fifth floor), it opens that floor and says so; otherwise it says the call number is not on these plans, and where to ask. The result is announced politely and fired as `uvalib-floorplan-call-number` (`status`: `found`, `not-mapped`, `not-found`, `invalid`; `sentence`: the answer in words). Every status has its sentence, in plain words with the floor's short name: “PR6029.R8 N63 1982 is on the fourth floor of Shannon Library, in Fourth Floor East Central North.”; “PS3545 .I345 is on the fifth floor of Shannon Library, in Fifth Floor West Central South. The floor plan doesn't mark that shelf.”; “The floor plans don't show where B105 .A1 is shelved. Ask at the service and information desk on the fourth floor of Shannon Library.”; ““Ask at desk” isn't a call number the floor plans can look up. Ask at …”. The desk is the library's `askAt` (a location id; the synced data names each library's main service desk, chosen in the sync's `labels.json`), else the service desk on the entrance floor (`defaultStartId`'s, or an entrance's), else any `service` location, else “Ask library staff for help.” `answerSentence(directory, detail)` in `catalog.js` gives the same sentence without the component. A bare call number matches only the general stacks: special collections (Graphic Novels, Current Periodicals, Staff Picks…) and A–Z ranges answer only when `call-number-collection` (or `{ collection }`) names the collection as LibCal does. SuDoc numbers (`Y 4.2:F 76/2`) match SuDoc ranges. `locateCallNumber(data, cn)` is the same lookup without an element.
- **No guessed routes.** LibCal's maps have no corridors, so no route is drawn: the Directions panel says which floor the place is on (floor n of m), lists that floor's desks, entrances and other wayfinding places, and says step-free routes can't be shown.
- **Choosing in the map.** The library and the floor are chosen in the map itself. In the 3D stack each floor's title is a button ("Fourth floor - Shannon", described by its badges and summary; the current floor `aria-current`, filled and underlined, with a "Current floor" badge): one tab stop per floor, top floor first, and a click anywhere on its slab opens it too (dragging the stack's background still turns it). With several libraries the stack's top corner has a button naming the current one ("Shannon Library, choose library": the visible name first, for speech input), a disclosure that lists the libraries as 44px buttons; choosing one does what the picker does (`uvalib-floorplan-library-change`, analytics `library picker <position>`) and focus returns to the button once the library is drawn. With one library the corner says "Choose a floor to open its map." as text. With `hide-floor-buttons`, a floor's map has a bar of its own above it (never over the place buttons; the map keeps its height): "All floors" (back to the 3D stack, focus on the current floor's title) and a button naming the floor that lists the floors (analytics `floor floors <position>`, as the floor buttons). Escape closes an open list and returns focus to its button (and goes no further); a press or focus outside closes it. Not a native `<select>`: changing the library as the selection changes would be a change of context on input. The row above the map ("3D Stack", the floor buttons and the picker) stays by default, and a floor's view has no bar then (the row does the same); `hide-floor-buttons` removes the row and adds the bar, about 3.5rem (the map's own height is unchanged), the in-map controls then being the way (while the plan cannot show because its library failed to load, the picker shows, so another library can be chosen; while a library first loads, neither shows, so nothing moves when it arrives). In a floor's map the library is changed from "All floors". The answer view (`answer`) has none of these.

```html
<uvalib-floorplan libraries="all" library="shannon" hide-floor-buttons></uvalib-floorplan>
```

search.lib, with the item's library, shelf location and call number from the catalog: `floorplanFor()` (in `catalog.js`, see [Catalog records](#catalog-records-catalogjs)) turns them into the plan, the LibCal collection and the call number to look up, or `null` when no plan shows the item (Law, Health Sciences, Darden, Ivy, “By Request”…), so a page or App never shows the wrong building:

```js
import '@uvalib/web-components/uvalib-floorplan.js';
import { floorplanFor } from '@uvalib/web-components/catalog.js';
import shannon from '@uvalib/web-components/floorplans/shannon.js';

const place = floorplanFor({
  library: 'Shannon',
  location: '3rd Floor Graphic Novels',
  callNumber: 'PN6725.T5 1977',
});
// { slug: 'shannon', collection: 'Graphic Novels', callNumber: 'PN6725.T5 1977', floor: 'third-floor' }
if (place?.slug === 'shannon') {
  const plan = document.querySelector('uvalib-floorplan');
  plan.data = shannon;
  plan.addEventListener('uvalib-floorplan-call-number', (e) => {
    // e.detail.status: found | not-mapped | not-found | invalid; e.detail.sentence: it in words
  });
  plan.floor = place.floor;
  if (place.callNumber) plan.findCallNumber(place.callNumber, { collection: place.collection });
}
```

**The answer view** (`answer`, for an MCP App answering one question: "where is PR6029.R8 N63 1982", "where is room 318 G"): the place's floor, zoomed to and centred on the place (highlighted), the answer in a sentence ("PR6029.R8 N63 1982 is on the fourth floor of Shannon Library, in Fourth Floor East Central North.", or the room's floor, with its availability as a badge beside it and its free times on one line), and its actions: "Book this space" (`book-href` or `book-action`), your `slot="actions"` buttons, "Directions" (a disclosure: the floor described, or the route on mapped data) and "Show the whole floor". The library picker, floor buttons, 3D view, search, filters, tabs and directory are not drawn, so they take no height or tab stops (the map, its one place stop, the three zoom buttons and the actions). It stays within 500px tall (`--uvalib-floorplan-answer-max-height`, Claude's limit for an inline App) at 320px wide with no scrolling of its own, whatever fonts the platform has: the map takes the height the title, sentence, free times and actions leave (measured as they change: new availability, a font that loads late, another width), from its preferred height, `--uvalib-floorplan-answer-height` (11rem narrow, 16rem from 30rem wide, apart from the full view's `--uvalib-floorplan-height`), down to 6rem, staying centred on the place. Opening Directions adds to it. If the text is so long that even a 6rem map does not fit, the view grows past the budget rather than scroll inside: shorten the App's labels (`availability-label`, the availability `label`, your `slot="actions"` buttons). The place comes from `call-number`, `selected` or `locate()`; a call number not on these plans (`not-found`, `invalid`), or on a shelf the map doesn't mark (`not-mapped`, its floor named), is said in a sentence alone, with no map, and "Show the floor plans"; with no place, the sentence asks for one on the map. "Show the whole floor" fires `uvalib-floorplan-expand` (`{ reason: 'whole-floor' }`, cancelable): unless canceled the component leaves the answer view (focus to the map, the place's details open); an App that wants more room first cancels it, asks its host (`app.requestDisplayMode({ mode: 'fullscreen' })`), then sets `el.answer = false`. Analytics: `answer` (`directions`, `whole-floor` or `show-map`, 1).

**Its least height.** The answer view is at least the 6rem map plus its title, sentence and actions: about 330px at 320px wide for a call number (two lines of buttons), more with availability, free times, Book and your buttons, and more again with fonts that wrap more (Linux's). Plan an App's layout on that, or use the small answer.

**The small answer** (`answer answer-size="small"`, for an App that shows something else first, an item's card): the sentence and a short strip of the map centred on the place, with one "Show the map" button in the strip's corner; about 230px tall at 320px wide (`--uvalib-floorplan-answer-small-max-height`), so under a 420px card it stays within a host's 500px. The strip takes what the sentence leaves, from 9rem (`--uvalib-floorplan-answer-small-height`) down to 6rem, so fonts that wrap more shrink the strip, not the budget; it is a picture (inert: no tab stops, the sentence says what it shows), and the heading is there for screen readers only. "Show the map" fires `uvalib-floorplan-expand` with `{ reason: 'show-map' }`, cancelable: unless canceled, the full answer view opens in place (focus on its map); an App that wants room first cancels it, asks its host, then sets `answer-size="normal"`. It is small again when `answer`, `answer-size` or `call-number` changes. A call number the plans can't place is its sentence alone, as in the full view (then "Show the floor plans"). While the plan loads, the element keeps the small answer's room (min(14rem, the budget)); a sentence-only answer, which can't be known before the data arrives, then takes less.

```html
<uvalib-floorplan
  library="shannon"
  answer
  answer-size="small"
  call-number="PR6029.R8 N63 1982"
></uvalib-floorplan>
```

**In an MCP App.** An App is one HTML file with everything inline (no lazy chunks), and it learns the library and floor only when a tool result arrives (`floorplanFor` on the record), so it cannot import the floor later. Sizes below are raw text, as a tool result is counted (gzip, for the bundle over the wire, in brackets). Two ways, and a fallback:

- **Bundle the directories, fetch the floor.** Import the six directories (87.0 KB raw [21.7 KB gzipped] together; `floorplans/<library>/directory.js`) and get the floor a record needs from your server through an app-only helper tool (`_meta.ui.visibility: ["app"]`, so Claude never sees it; one floor per call): the server returns `floorplans/<library>/<floor>.json` from the package as it is (the largest is 59.8 KB, Shannon's third floor; a directory and any one of its floors is at most 98,676 characters, Shannon's directory with its third floor, under a 100,000-character tool-result cap), and the App joins it: `el.data = withDrawings(directory, floor)`. A Python server reads the file (`json.loads(Path(…/'dist/floorplans'/slug/f'{floor}.json').read_text())`, the slug and floor checked against `floorplans/index.json` first) and returns it as the tool's `structuredContent`.
- **Bundle everything** when the App's size doesn't matter: every directory and every floor's drawing, 790.0 KB raw (199.3 KB gzipped); `el.libraries = [clemons, shannon, …]` from `floorplans/<library>.js`.
- **If the floor call fails** (or returns nothing), give the directory alone, `el.data = directory`: the answer is still said in words (the sentence, the place's floor and its details), on the floor drawn from its places' outlines instead of LibCal's drawing, with a console warning naming the missing module; the App fetches nothing itself.

```js
import { floorplanFor } from '@uvalib/web-components/catalog.js';
import { withDrawings } from '@uvalib/web-components/floorplans/index.js';
import { locateCallNumber } from '@uvalib/web-components';
import shannon from '@uvalib/web-components/floorplans/shannon/directory.js';
import clemons from '@uvalib/web-components/floorplans/clemons/directory.js'; // … all six
const directories = {
  shannon,
  clemons /* , brown, 'fine-arts': fineArts, music, 'harrison-small': hs */,
};

const place = floorplanFor(holding); // null: no plan shows the item, so show none
const directory = place && directories[place.slug];
if (directory) {
  // A call number's floor, when the location doesn't name one, is in the directory.
  const floor =
    place.floor ||
    locateCallNumber(directory, place.callNumber, { collection: place.collection }).floor?.id;
  plan.data = directory; // the fallback: the answer in words, the floor drawn from its places
  if (floor) {
    try {
      const res = await app.callServerTool({
        name: 'floorplan_floor',
        arguments: { slug: place.slug, floor },
      });
      if (!res.isError && res.structuredContent?.svg)
        plan.data = withDrawings(directory, res.structuredContent);
    } catch {
      // keep the directory alone
    }
  }
  plan.callNumberCollection = place.collection;
  plan.callNumber = place.callNumber;
}
```

The App passes availability from its server (see [Inside an MCP App](#inside-an-mcp-app-sandboxed-frames)):

```js
import '@uvalib/web-components/uvalib-floorplan.js';
import clemons from '@uvalib/web-components/floorplans/clemons/directory.js';
import clemonsFourth from '@uvalib/web-components/floorplans/clemons/fourth-floor-main-level.js';
import { withDrawings } from '@uvalib/web-components/floorplans/index.js';

const plan = document.querySelector('uvalib-floorplan'); // <uvalib-floorplan library="clemons" book-href="…{id}">
plan.libraries = [withDrawings(clemons, clemonsFourth)];
plan.availability = toolResult.structuredContent.availability; // { [spaceId]: 'available' | … }
plan.addEventListener('uvalib-floorplan-select', (e) =>
  app.updateModelContext({ content: [{ type: 'text', text: `Place: ${e.detail.location.name}` }] }),
);
```

## Rendering modes

| Attributes               | Rendering                                                                                                                                                   |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| (none)                   | Shadow DOM, styled by the library. The default.                                                                                                             |
| `no-shadow-dom`          | Light DOM. Component styles are installed in `@layer uvalib` and scoped to the tag, so unlayered host CSS wins. Content added later is moved into `<main>`. |
| `no-shadow-dom no-style` | Light DOM with no component styles. The host page styles everything, as library.virginia.edu does.                                                          |
| `no-style` (shadow)      | Shadow DOM; the shadow root adopts no component styles.                                                                                                     |

`no-style` does not stop `<site-page>` from installing the global tokens, base and accessibility styles or the Typekit link. When the host owns base typography, also set `no-global-styles`.

Light-mode component styles live in `@layer uvalib`, scoped to their tag. Unlayered host CSS always wins over them. Cascade layers declared earlier have lower priority, and `uvalib` is created when its first rule is parsed, so a host's own named layers that were declared before it (for example Tailwind v4's) are ordered before `uvalib` and lose to it. To let host layers win, put the host CSS unlayered, or declare `@layer uvalib` first in the host stylesheet (`@layer uvalib, base, utilities;`).

**Page-level base styles are unlayered (trade-off).** The base rules that `<site-page>` installs (unless `no-global-styles`) and that `<site-style no-shadow-dom>` installs (`html`, `body`, the `*` box-sizing, and the accessibility rules) are unlayered and adopted after the document's stylesheets. They beat a host's unlayered rules of equal specificity, such as Tailwind's preflight `html { font-family }`, and any layered host CSS, such as Tailwind v4 layers or utilities on `body`. A host overrides them with a more specific selector or `!important`, or opts out with `no-global-styles` on `<site-page>` (or by not using `<site-style>`). The tokens (`:root { --uva-* }`) stay in `@layer uvalib`, so a host's own unlayered `:root { --uva-brand-blue: … }` still wins.

The mode is read once, at first connect; do not toggle it afterwards.

## Buttons and forms

`base.css` also gives host content the library's buttons and fields, so a page's own search box, toggles and links-as-buttons match library.virginia.edu. Link `base.css` (see [Install](#install)) and add the classes:

```html
<form class="uvalib-search-form" role="search" action="/search">
  <label for="q">Search the collections</label>
  <input class="uvalib-input" id="q" name="q" type="search" />
  <button class="uvalib-button" type="submit">Search</button>
</form>

<button class="uvalib-button" type="button">Primary</button>
<button class="uvalib-button uvalib-button--secondary" type="button">Secondary</button>
<button class="uvalib-button uvalib-button--subtle" type="button">Subtle</button>
<a class="uvalib-button uvalib-button--secondary" href="/next">Next page</a>
<button class="uvalib-button" type="button" aria-pressed="false">Show original line breaks</button>
```

- **`.uvalib-button`** is the library's button: blue-alt (`#007bac`) with white text and a 5px radius, darker on hover. Use it on `<button>` or `<a>`. `--secondary` is the outline, `--subtle` the pale blue one; `--small` and `--large` are the theme's sizes. Every button is at least 44px tall (small: 32px), has the library's orange focus ring, and a grey disabled look (`disabled`, or `aria-disabled="true"` while busy) that ignores the pointer (`pointer-events: none`: no hover, no click; an `aria-disabled` link still needs your script to ignore keyboard activation).
- **Toggles:** a `.uvalib-button` with `aria-pressed` is an outline with an empty box while off, and filled with a ticked box while on, so the state never rests on colour alone. A pressed toggle is filled whatever its variant (`--secondary` or `--subtle` style only the off state). Flip `aria-pressed` in your script; do not use a checkbox look-alike or `role="switch"` for it.
- **`.uvalib-input`** is a 44px text field; **`.uvalib-search-form`** puts the label, field and button in one row that wraps on phones. Keep a visible `<label>` (or at least an `aria-label`).
- **Dark mode and forced colors:** they follow the `--uva-color-button-*` role tokens. `base.css` carries every role token it reads itself (the same values as `tokens.css`), so a page that links only `base.css` stays readable under `data-uva-color-scheme`; link `tokens.css` too for your own content's other `--uva-color-*` tokens. Turn dark mode on with `color-scheme-switch` (see [Dark mode](#dark-mode)). In Windows high-contrast mode they keep visible outlines, show hover and press as a Highlight outline (dashed while pressed), a highlighted pressed toggle, and GrayText when disabled.
- **Cascade:** like the rest of `base.css` the rules are unlayered, so a host reset such as `button { background: none }` does not undo them; restyle with a more specific selector. They are only in `base.css`: `<site-page>` does not install them. The components' own buttons (bento-box, events-section, library-weekly-hours) keep their look, in light DOM too.
- **`hidden` hides them.** Every `base.css` class that sets `display` (buttons, fields, the search form, badges, media, the toolbar, the empty state, skeletons, messages, the results list) is hidden by the `hidden` attribute, so `button.hidden = true` takes it out of sight, the tab order and the accessibility tree. The rule is scoped to those classes (`:where(.uvalib-button, …)[hidden] { display: none !important }`), not a global `[hidden]` reset, so a page's own `[hidden]` content behaves as it did before.
- **`.uvalib-visually-hidden`** is text for screen readers only (the usual clip rule: one pixel, clipped, out of the flow, on one line): the rest of a short link's name (`PDF<span class="uvalib-visually-hidden"> of the March minutes</span>`), a hidden heading, a table caption, an empty `role="status"` region filled later. `hidden` still removes it entirely. Never put it on something that can take focus. The components' shadow roots keep their own internal `.visually-hidden`; this is the page's class (slides too).

## Messages

An inline message for the page's own content: a search error, a notice that results are partial, a saved confirmation. It has the severity look of `<site-alerts>` (the alert background, a thick start border in the severity colour) at the size of the content around it. The class is in `base.css`.

```html
<!-- An error that appears after an action: role="alert" announces it at once. -->
<div class="uvalib-message uvalib-message--error" role="alert">
  <strong class="uvalib-message__label">Error:</strong> the search could not be run.
  <a href="/search">Try again</a>
</div>

<!-- A notice: role="status" announces it politely. -->
<div class="uvalib-message uvalib-message--notice" role="status">
  <strong class="uvalib-message__label">Note:</strong> search by meaning isn't available right now,
  so these are keyword results.
</div>

<div class="uvalib-message uvalib-message--warning">
  <strong class="uvalib-message__label">Warning:</strong> some records are still being added.
</div>
<div class="uvalib-message uvalib-message--success" role="status">
  <svg class="uvalib-message__icon" aria-hidden="true" viewBox="0 0 16 16">
    <path d="M2 8l4 4 8-8" fill="none" stroke="currentColor" stroke-width="2" />
  </svg>
  <strong class="uvalib-message__label">Saved:</strong> your list was updated.
</div>
```

- **Kinds:** `--error`, `--warning`, `--info` (or its alias `--notice`) and `--success`; a plain `.uvalib-message` looks like `--info`. Text and links are 7:1 or more (WCAG AAA) on every kind in light and dark (the `--uva-color-alert-*` and `--uva-color-status-success-*` role tokens, which `base.css` carries itself). Links are underlined, with a focus ring in the text colour.
- **Never colour alone:** start the text with the severity in words (“Error:”, “Warning:”, “Note:”, “Saved:”), in `.uvalib-message__label` (bold); an icon (`.uvalib-message__icon`) is decorative, `aria-hidden="true"`, and never replaces the word. There is no CSS-generated prefix: screen readers read generated content inconsistently, it is not translated with the page, and it would double the word you wrote.
- **Live regions:** use `role="alert"` only for an error that appears in response to what the visitor did (it interrupts); use `role="status"` for a notice or confirmation (polite). For a status to be announced reliably, put the empty `role="status"` container in the page first and fill it later, rather than inserting the whole element. A message that is there when the page loads needs no role. Do not put an alert role on a message that is always shown.
- **Forced colors:** every message keeps a system-colour border, thicker at the start. In the flow of the page it is a block with the content's own width, its first and last child without outer margins.

## Tables

Data tables in the page's own content (holdings, schedules, statistics) in the library look: library.virginia.edu's W3.CSS tables (left-aligned cells padded 8px, the first column 16px from the edge, top-aligned, a light rule between rows), the same rules `<library-weekly-hours>` draws. The classes are in `base.css`. See the [Tables](https://uvalib.github.io/reusable-web-library/#tables) example.

```html
<!-- Holdings grouped by library: a heading per library, then its table. -->
<h3>Clemons Library</h3>
<table class="uvalib-table">
  <caption>
    Clemons Library holdings
  </caption>
  <thead>
    <tr>
      <th scope="col">Location</th>
      <th scope="col">Call number</th>
      <th scope="col">Barcode</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>Stacks</td>
      <td>PS3545 .O337 Z5 2004</td>
      <td>X004812345</td>
    </tr>
  </tbody>
</table>
<h3>Law Library</h3>
<table class="uvalib-table">
  <caption>
    Law Library holdings
  </caption>
  <thead>
    <tr>
      <th scope="col">Location</th>
      <th scope="col">Call number</th>
      <th scope="col">Barcode</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>Law Library Stacks, Lower Level</td>
      <td>KF4550 .A2 1787a vol. 1–4 suppl.</td>
      <td>35000101234567890123456789</td>
    </tr>
  </tbody>
</table>

<!-- A striped, compact schedule with a number column. -->
<table class="uvalib-table uvalib-table--striped uvalib-table--compact">
  <caption>
    Study rooms this week
  </caption>
  <thead>
    <tr>
      <th scope="col">Day</th>
      <th scope="col">Hours</th>
      <th scope="col" class="uvalib-table__num">Rooms free</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <th scope="row">Monday</th>
      <td>8 a.m. – midnight</td>
      <td class="uvalib-table__num">12</td>
    </tr>
    <tr>
      <th scope="row">Tuesday</th>
      <td>8 a.m. – midnight</td>
      <td class="uvalib-table__num">7</td>
    </tr>
  </tbody>
</table>

<!-- A wide table scrolls inside its own region, named by the caption. -->
<div class="uvalib-table-scroll" role="region" tabindex="0" aria-labelledby="circ-caption">
  <table class="uvalib-table">
    <caption id="circ-caption">
      Items borrowed per month, 2025
    </caption>
    <thead>
      <tr>
        <th scope="col">Library</th>
        <th scope="col" class="uvalib-table__num">Jan</th>
        <th scope="col" class="uvalib-table__num">Feb</th>
        <!-- … -->
      </tr>
    </thead>
    <tbody>
      <tr>
        <th scope="row">Clemons Library</th>
        <td class="uvalib-table__num">4,210</td>
        <td class="uvalib-table__num">3,987</td>
      </tr>
    </tbody>
  </table>
</div>

<!-- Opt-in: rows stack below 30em of the wrapper's width. Explicit roles are required. -->
<div class="uvalib-table-stack">
  <table class="uvalib-table uvalib-table--stack" role="table">
    <caption>
      Clemons Library holdings
    </caption>
    <thead role="rowgroup">
      <tr role="row">
        <th scope="col" role="columnheader">Location</th>
        <th scope="col" role="columnheader">Call number</th>
      </tr>
    </thead>
    <tbody role="rowgroup">
      <tr role="row">
        <td role="cell" data-label="Location">Stacks</td>
        <td role="cell" data-label="Call number">PS3545 .O337 Z5 2004</td>
      </tr>
    </tbody>
  </table>
</div>
```

- **`.uvalib-table`** on a `<table>`: full width, collapsed borders, bold left-aligned header cells, a 2px rule under the header row and a 1px rule between rows (`--uva-color-table-border`). Cells wrap long values anywhere, so a long barcode, call number or URL never pushes the table past a phone's width.
- **Every table needs an accessible name:** a `<caption>` (drawn as a bold line above the table; keep it visible) or `aria-labelledby` pointing at a visible heading. Header cells are `<th>` with `scope="col"` or `scope="row"` (a row's first cell is often its header: a day, a library); use `<td>` for data. Do not use a table for layout, and do not leave empty header cells: give them visually hidden text.
- **Modifiers:** `--striped` (every even body row on `--uva-color-table-stripe`; body text is 12.5:1 on it in light and 12.6:1 in dark, AAA), `--compact` (4px by 8px cells), and **`.uvalib-table__num`** on a `<th>` or `<td>` for numbers: right-aligned with tabular digits, so columns line up. Put it on the column's header too.
- **Wide tables:** wrap the table in `<div class="uvalib-table-scroll" role="region" tabindex="0" aria-labelledby="CAPTION-ID">` (give the caption that id). The wrapper scrolls sideways inside itself, never the page; `tabindex="0"` lets keyboard users focus and scroll it (it shows the library focus ring), and the region is named by the caption. Inside it, cells break only words that cannot fit. This is the default for any table wider than a phone.
- **Stacked rows (opt-in):** in a `.uvalib-table-stack` wrapper (a size container), `.uvalib-table--stack` turns each row into a block when the wrapper is 30em wide or narrower (480px at 16px; in a sidebar too), each cell headed by its `data-label` (drawn by CSS and hidden from screen readers, which hear the column header). Changing a table's display removes its table semantics in some browsers (Safari/WebKit), so **a stacked table must carry explicit roles**: `role="table"` on the table, `rowgroup` on `<thead>`/`<tbody>`, `row`, `columnheader` (and `rowheader` for a `<th scope="row">`) and `cell`. Prefer the scroll wrapper; stack only short tables whose rows read well as cards.
- **Grouped tables** (holdings by library, items by location): a heading per group followed by its table, each table with its own caption. The heading level follows the page's outline (Virgo's record design uses `<h5>` for locations because of where they sit; on your page it may be `<h2>` or `<h3>`), never a fixed level.
- **Forced colors** draws the rules in the system text colour and drops the stripes; **print** draws the rules black, drops the stripes, and lets a scroll-wrapped table print in full. `hidden` hides a table, the wrappers and a stacked row.

## Show more

`<uvalib-show-more>` shows the first items of a long list or table on the page and a “Show all 24 connections” button for the rest: an activity log, a list of connections, holdings. The list is your own markup, styled by your page and `base.css`; the element only adds the `hidden` attribute to the items past the limit (never an inline style, so it works under a strict CSP with no inline script or style). Before the script runs, or without JavaScript, every item shows. Entry: `uvalib-show-more.js` on the CDN, `@uvalib/web-components/uvalib-show-more.js` from npm. See the [Show more](https://uvalib.github.io/reusable-web-library/#show-more) example.

```html
<script
  type="module"
  src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-show-more.js"
></script>

<uvalib-show-more limit="5" noun="sign-ins">
  <ul>
    <li><time datetime="2026-11-30">30 November 2026</time> Signed in from Claude</li>
    <!-- … 23 more … -->
  </ul>
</uvalib-show-more>

<!-- A table: the rows of its bodies are the items; the header row always shows. -->
<uvalib-show-more limit="4" noun="connections">
  <table class="uvalib-table">
    <caption>
      Agents connected to your Library account
    </caption>
    <thead>
      …
    </thead>
    <tbody>
      …
    </tbody>
  </table>
</uvalib-show-more>

<!-- Link mode: the server rendered only the short list. -->
<uvalib-show-more href="?activity=all" total="212" noun="sign-ins">
  <ul>
    …
  </ul>
  <a data-show-more-fallback href="?activity=all">All 212 sign-ins</a>
</uvalib-show-more>
```

- **The list** is the first `<ul>`, `<ol>` or `<table>` child (else the first one inside, such as a table in a `.uvalib-table-scroll` wrapper). Its items are its `<li>` children, or the rows of every `<tbody>` of a table, in order; `<thead>` and `<tfoot>` rows always show. Hidden items stay hidden whatever `display` your CSS gives them (a stacked table's rows included). Items your page hid itself are left alone and not counted. Do not also filter the same list with `<uvalib-list-filter>`: both set `hidden` on the items.
- **`limit`** (default 5) is how many show. With `limit` + 1 items or fewer, nothing is hidden and there is no button: a button that reveals one item takes as much room as the item. `limit="0"` turns it off. **`noun`** (plural, default “items”) names the items in the button and the announcement.
- **The button** is 44px tall with the library focus ring, an outline in `--uva-color-link` (13.6:1 on white, 8.3:1 on the dark surface: AAA), filled on hover. It has `aria-expanded` and `aria-controls` (the list gets an id if it has none; in shadow DOM the reference is set with `ariaControlsElements`). Show all reveals the rest in place and moves focus to the first newly shown item: its first link or control, else the item itself (a table row's first cell) through a `tabindex="-1"` that is removed when focus leaves. It then reads “Show fewer”, and Show fewer moves focus back to the button and keeps it in view. A polite status says “Showing all 24 sign-ins” or “Showing 5 of 24 sign-ins”, just after focus moves. Nothing animates.
- **`expanded`** (reflected) starts it open or opens it from script.
- **Items added or removed later** (a script, a server push) are counted again, and a replaced list is followed; nothing is announced then.
- **Link mode (`href`):** for a page whose server renders only the short list, the control is a plain link to `href` styled as the button, reading “Show all 212 sign-ins” with `total="212"` (else “Show all sign-ins”). Nothing is hidden, and there is no `aria-expanded` or toggle event. With `total` no larger than the items present, there is no link. Only http(s), relative, `mailto:` and `tel:` URLs are linked. For visitors without JavaScript, put your own plain link inside with `data-show-more-fallback`: the element hides it when it runs (in either mode). The [server-rendered example](https://uvalib.github.io/reusable-web-library/#show-more-server) shows the markup with JavaScript and, in a frame with scripts off, without it.
- **Layout shift:** items hide when the script runs, so whatever follows the list moves up once. Load the script early (a module script in the `<head>`), or render the short list on the server and use `href`.
- **Events.** `uvalib-show-more-toggle` (`detail: { expanded }`, bubbling and composed) whenever `expanded` changes after start, from the button or a script (as `<details>` fires `toggle`); not at load, nor in link mode.
- **Analytics.** `['uvalib-show-more', 'show-all'|'show-fewer', '', <item count>]` on a press (the link: `show-all` with `total`, else the items shown). Never the noun or the items' text.
- **Modes.** Shadow DOM by default (the list is slotted, so it stays your page's light DOM); `no-shadow-dom` renders the button after the list in light DOM; `no-style` keeps only the 44px target and the hidden status.

## Sidebar layout

A sidebar beside the main content on wide screens, stacked on narrow ones: library.virginia.edu's sidebar pages (a quarter-width first sidebar, 3.5rem from the content) and the Electronic Text Collections' reading pages (a sticky Contents sidebar beside the text). The classes are in `base.css`; there is nothing to load. See the [Sidebar layout](https://uvalib.github.io/reusable-web-library/#sidebar-layout) example.

```html
<!-- A reading page: the contents first in the source, so they also come first when stacked. -->
<div
  class="uvalib-sidebar-layout uvalib-sidebar-layout--sticky uvalib-sidebar-layout--print-hide-sidebar"
>
  <uvalib-contents class="uvalib-sidebar-layout__sidebar">
    <ol>
      <li><a href="#preface">Preface</a></li>
      <li><a href="#part-1">Part I. The Key</a></li>
    </ol>
  </uvalib-contents>
  <article class="uvalib-sidebar-layout__main">
    <h2 id="preface">Preface</h2>
    …
    <uvalib-pager prev-href="…" prev-label="…" next-href="…" next-label="…"></uvalib-pager>
  </article>
</div>

<!-- Related links on the right: the sidebar after the main content in the source. -->
<div class="uvalib-sidebar-layout">
  <div class="uvalib-sidebar-layout__main">…</div>
  <aside class="uvalib-sidebar-layout__sidebar" aria-labelledby="related-heading">
    <h2 id="related-heading">Related</h2>
    …
  </aside>
</div>
```

- **`.uvalib-sidebar-layout`** holds exactly two children: **`__sidebar`** and **`__main`**. Side by side, the sidebar is about a quarter of the layout, `clamp(14rem, 25%, 20rem)`, with 3.5rem between it and the content; the main content takes the rest and can shrink below its content's width, so a long word wraps and a wide table scrolls inside its `.uvalib-table-scroll` instead of pushing the page sideways. Stacked, the two are full width and 2rem apart.
- **When:** from **913px of the layout's own width** (a container query), so it works in `<site-page>`'s main, a drawer or any column. 913px is library.virginia.edu's desktop breakpoint (993px of viewport) less `<site-page>`'s 40px gutters on each side, so on a `<site-page>` the layout changes where library.virginia.edu's does (a classic, non-overlay scrollbar moves it about 15px later). The layout fills its parent like any block; inside a shrink-wrapped flex or grid item, give it a width.
- **Order is the source order,** side by side and stacked, so the reading and focus order always match what is seen (nothing is reordered with CSS). Sidebar first: a left-hand sidebar that stacks above the content, right for a reading page's contents. Sidebar after the main content: a right-hand sidebar that stacks below it (related links, a contact box). No modifier is needed for either.
- **Landmarks are yours:** no role is added. For navigation, make the sidebar the `<nav>` itself: put the class on `<uvalib-contents>` (it is a `<nav>` landmark) or on a `<nav aria-label="…">`. For related content, an `<aside>` (complementary) named by its heading. Do not wrap a `<nav>` in another element with `role="navigation"`, and in a sidebar do not skip heading levels; if one category header is a link, make them all links.
- **`--sticky`** keeps the sidebar in view while the page scrolls, **only when side by side** (never stacked): it sticks 1rem from the top (`--uvalib-sidebar-sticky-top`) and, when taller than the window, scrolls by itself. `<site-page>`'s header is not sticky, so nothing covers it; a site with a fixed header sets the offset to the header's height. Use the layout's `--sticky` **or** `<uvalib-contents sticky>` in a plain sidebar, not both; `--sticky` also covers a sidebar holding more than the contents. A sticky sidebar that can overflow needs something focusable in it (links), so keyboard users can scroll it.
- **`<uvalib-contents>` in the sidebar:** keep its default `collapse-below` (64rem of viewport). Below that it is a closed Contents button, so on phones the text comes first; between the layout's breakpoint and 64rem it is that button at the top of the side-by-side sidebar. With `base.css` linked, the page does not move when it upgrades.
- **Custom properties:** `--uvalib-sidebar-width` (default `clamp(14rem, 25%, 20rem)`), `--uvalib-sidebar-gap` (3.5rem), `--uvalib-sidebar-stack-gap` (2rem), `--uvalib-sidebar-sticky-top` (1rem).
- **Print** always stacks it, never stuck or clipped. **`--print-hide-sidebar`** leaves the sidebar out of the printout (a reading page's contents are no use on paper); without it the sidebar prints above or below the content as in the source. `hidden` hides the layout. Forced colors changes nothing: the layout draws no colours of its own.

## Reading texts (edition.css)

`edition.css` styles TEI texts converted to class-annotated HTML, where each element's class is its TEI element name (`<div class="lg">`, `<span class="pb">`, `<ins class="add">`), as Electronic Text Collections' converter, TEI Boilerplate and most TEI-to-HTML stylesheets write them. Put the converted text in an element with `class="uvalib-edition"`. Every rule is inside `:where()` (zero specificity), so any rule of the site's own wins; it carries the dark-mode role tokens it reads, like `pagefind.css`.

```html
<link rel="stylesheet" href="https://unpkg.internal.lib.virginia.edu/web-components/v1/base.css" />
<link
  rel="stylesheet"
  href="https://unpkg.internal.lib.virginia.edu/web-components/v1/edition.css"
/>
<script
  type="module"
  src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-lightbox.js"
></script>

<uvalib-lightbox selector=".uvalib-edition a.pb-image"></uvalib-lightbox>
<label class="uvalib-edition__lines"><input type="checkbox" /> Show original line breaks</label>
<label class="uvalib-edition__readings"><input type="checkbox" /> Show original readings</label>
<div class="uvalib-edition" lang="en">
  <section class="div div-letter">
    <span class="pb" data-n="1"><a class="pb-image" href="…/default.jpg">p. 1</a></span>
    <div class="opener">
      <div class="dateline">May 3, 1859</div>
      <div class="salute">My dear Sister,</div>
    </div>
    <p class="p">
      The lawn is <ins class="add">all</ins> in bloom. I walked <del class="del">yesterday</del>
      <br class="lb" />
      this morning to the <span class="orig" title="Regularized: weather">wether</span>…
    </p>
  </section>
</div>
```

- **The look** is the library's, not a facsimile's: Franklin Gothic (`--uva-font-family`; serif body text is on the UX team's deprecated list), a 70ch measure at 1.125rem with a 1.7 line height, headings in the theme's colour and scale, epigraphs and quotations as the theme's blockquote (1px orange start border; quotations upright, epigraphs italic, see below), ornaments as a centred muted ⁂, footnotes after a rule in smaller text, and page breaks as small muted labels (a link to the page image is underlined in the link colour, at least 24px tall, with the library focus ring). Headings and title pages are left-aligned except where the text says `rend-center`.
- **Quotations are upright** (`blockquote`, `quote`, `q`, `cit`), set apart by the orange rule and the indent alone; **epigraphs** (`epigraph`) keep the theme's italic, and italics inside an epigraph (`i`, `em`, `cite`, `rend-italic`, `stage`, `gap`…) turn upright, back to italic in its `bibl`. This departs on purpose from library.virginia.edu's italic blockquote (for UX review): a quoted document can run for pages, and its italics (titles, foreign words, emphasis) must still show; in ETC, 1,296 of 3,450 quotations contain italics.
- **Notes inside verse lines** (`<div class="l">…<aside class="note">…</aside></div>`, a TEI `note place="right"` in an `l`) are boxes flush with the stanza at the same width in every line, whatever the line's indent or line numbers, with the number beside the text, as every note in the flow has it.
- **Class vocabulary.** Structure: `div` (and `div-*`, the TEI `@type`: `div-letter`, `div-poem`, `div-chapter`), `head` (`head-sub`), `p`, `ab`, `seg-*`, `list` (`list-simple`, `label`, `list-head`), `table-wrap`. Verse: `lg`, `l` (with `data-n`, shown as a line number). Drama: `sp`, `speaker`, `stage`. Letters: `opener`, `closer`, `dateline`, `salute`, `signed`, `postscript` (or `seg-postscript`). Front and back matter: `epigraph`, `argument`, `trailer`, `byline`, `dedication`, `bibl`, `cit`, `q`, `titlepage` (or ETC's `titlePage`), `titlePart`, `docTitle`, `docAuthor`, `docImprint`, `docDate`. Figures: `figure`, `figDesc` (or a `head` inside it). Editorial: `add`, `del`, `sic`, `orig`, `reg`, `corr`, `unclear`, `gap`; the modifier `uvalib-edition--unclear-underline` (on the edition, or on `<body>` in an EPUB) marks unclear text with a dotted underline instead of "[?]". Notes: `noteref`, `footnotes`, `note` (`note-foot`, `note-end`, `note-n`, `note-body`), `note-inline` (a box as `aside`, bracketed as `span`). Breaks: `lb`, `pb` (`pb-n` for a label, `a.pb-image` for a link to the page image), `ornament`, `textbreak`. Renditions: `rend-italic`, `rend-bold`, `rend-roman`, `rend-smallcaps` (or `rend-small-caps`), `rend-underline`, `rend-sup`, `rend-sub`, `rend-center`, `rend-right`, `rend-left`, `rend-indent`, `rend-indent2`, `rend-indent3` (`rend-indent4` on verse lines), `rend-no-indent`, `rend-hang`.
- **Editorial marks never rest on colour or strike-through alone.** An addition (raised, smaller) and a deletion (struck through) are announced by screen readers as "added: … (end added)" and "deleted: … (end deleted)" (generated text hidden from sight); an empty deletion shows "[deletion]". Unclear text is followed by a small "[?]" read as "(unclear)". For heavily marked texts, the opt-in class `uvalib-edition--unclear-underline` on the `.uvalib-edition` element or any ancestor (`<body>` in an EPUB or the HTML a PDF is printed from, carried into `edition-epub.css` and `edition-print.css`) gives non-empty `unclear` a muted dotted underline instead (`--uva-color-text-muted`, at least 3:1 in light and dark, fixed grey #4b5563 in the downloads; dotted so it is not taken for a link, and kept in forced colours) with "(unclear)" as visually hidden generated text, as for additions; an empty `unclear` (nothing to underline) keeps its "[?]". Reading systems that speak generated text say "(unclear)"; one that cannot clip it shows "(unclear)" in the text; one without dotted underlines shows no underline. An empty `gap` shows "[…]" read as "gap in the text". A note reference is read as "Note 1". Line numbers and ornaments are hidden from screen readers.
- **Readings** (`title` on `orig`, `reg`, `sic`, `corr` or `abbr`) get a dotted underline. A `title` shows only on mouse hover and most screen readers do not read it on plain text, so the readings toggle (a checkbox `.uvalib-edition__readings`, or the class `uvalib-edition--readings` on the edition) shows every reading inline in brackets, and print always does. Without the toggle, keyboard and touch users cannot reach them.
- **Original line breaks.** Prose reflows: `br.lb` is hidden. CSS cannot give a `<br>` a space (browsers ignore `content` on it), so **the converter must keep whitespace before each `<br class="lb">`** or the words on either side run together (ETC's text does: all 12,061 in a sample of 70 pages; a contents label built from a heading's text, which drops the `<br>`, needs the same care); or write `<span class="lb"></span>`, which edition.css spaces itself. A line ending inside a word (`ca<lb/>pite`) needs the converter to drop the break. Lineation is shown by a checked `.uvalib-edition__lines` (a `<label>` round a checkbox, drawn like the library's outline toggle and filled while checked, or the checkbox itself) inside the edition or anywhere in an element before it, or by the class `uvalib-edition--lines` (for a script toggle such as a `.uvalib-button[aria-pressed]`). Verse lines (`l`) always break.
- **Page images:** `<uvalib-lightbox selector=".uvalib-edition a.pb-image">` opens each `a.pb-image` in the viewer (Previous and Next through the pages); without JavaScript the link opens the image. A page break that starts a section sits on its own line at the end.
- **Dark mode** via the role tokens; **forced colors** keeps the page labels, the note box and the checked toggle visible; **print** shows the text full width in black, keeps the page-break labels, shows every reading, and hides the toggles. Wide tables in `table-wrap` scroll sideways; give the wrapper `tabindex="0"` and a name in the converter if it can scroll. See the [edition example](https://uvalib.github.io/reusable-web-library/#edition).

### Downloads: EPUB and PDF (edition-epub.css, edition-print.css)

For the same text offered as an EPUB 3 file or a PDF printed from the same HTML, `edition-epub.css` is `edition.css` rewritten at build time (from the same source, so the two can't drift) in CSS that reading systems handle: the same class names and look, with plain unscoped selectors (`.lg`, `.sp > :not(.speaker):not(.stage)`; no `:where()`, `:is()` or `:has()`), fixed light colours (muted text 7.5:1 on white) instead of the role tokens, physical properties instead of logical ones, `:before`/`:after`, and no `@layer`, `@supports`, `var()`, `min()`/`max()`/`clamp()`, `@media` or `@page`. An EPUB content document holds only the text, so no `.uvalib-edition` wrapper is needed (the wrapper's rule applies to `body`). `edition-print.css`, linked after it for a PDF, adds the page (`@page` margins 2cm 2.2cm 2.4cm and the page number at the foot, none on the first page) and `edition.css`'s print rules (black text at 11pt, readings shown inline, no breaks inside stanzas or notes).

```xml
<!-- In each EPUB content document (copy the file into the EPUB and list it in the manifest) -->
<link rel="stylesheet" type="text/css" href="edition-epub.css" />
```

```html
<!-- The HTML a PDF is printed from (for example by headless Chromium) -->
<link
  rel="stylesheet"
  href="https://unpkg.internal.lib.virginia.edu/web-components/v1/edition-epub.css"
/>
<link
  rel="stylesheet"
  href="https://unpkg.internal.lib.virginia.edu/web-components/v1/edition-print.css"
/>
```

- **The reader's choices win:** no font family (the reading system's or the reader's own; a PDF printed with no font of its own gets the browser's default, which the site may set: the UX team's no-serif rule is for the web), no font size, no body text colour (a reading system's night mode sets it) and no measure. Headings stay in the library's blue and muted text in its grey.
- **Nothing interactive:** no line-break or readings toggles (prose reflows; verse lines break), no hover, focus or target rules, and readings (`title` on `orig`, `reg`, `sic`, `corr`) keep no dotted underline in the EPUB, where nothing shows a title; the PDF shows them inline.
- **Differences from the web edition:** room for a line number is kept on numbered lines only (no `:has()` to find a numbered stanza); the inline note box has its start rule but no grey fill (a night mode that lightens the text and not the fill would hide it); the gap after a note number is a margin, not flex `gap`.
- **Screen readers:** the hidden "added:", "deleted:" and "Note" words use `clip` as well as `clip-path`. Generated content can't carry alternative text in these sheets (`content: x / ''` is too new), so line numbers, the ⁂ ornament, "[?]" and "[…]" are read as they are, if the reading system reads generated content at all; VoiceOver in Apple Books usually does, and some readers read none of it.
- **Not tested here:** real reading systems (Apple Books, Kobo, Thorium, Adobe Digital Editions) and epubcheck; the test suite checks the sheets avoid the features above and that the text renders as the web edition does in Chromium. Right-to-left texts get left-to-right margins (physical properties).

## Audio by chapter

`<uvalib-audio>` plays a long recording that comes in parts, an audiobook's chapters or an oral history's sessions: one player for the whole list, so starting a chapter stops the one playing. Its children are a plain list of links to the files, so the page works before (and without) the script. Entry: `uvalib-audio.js` on the CDN, `@uvalib/web-components/uvalib-audio.js` on npm. See the [Audiobook by chapter](https://uvalib.github.io/reusable-web-library/#audiobook) example.

```html
<script
  type="module"
  src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-audio.js"
></script>

<uvalib-audio
  label="Alice’s Adventures in Wonderland"
  download-href="alice.m4b"
  download-label="Download the whole book"
  download-size="161234567"
>
  <ol>
    <li><a href="ch00.mp3" data-duration="1:12">Front matter</a></li>
    <li>
      <a href="ch01.mp3" data-duration="12:31">1. Down the Rabbit-Hole</a>
      <a href="../CarAlic.html#ch1">Read the text</a>
    </li>
    <li data-download data-size="9800000">
      <a href="ch02.mp3" data-duration="10:02">2. The Pool of Tears</a>
    </li>
  </ol>
</uvalib-audio>
```

- **Chapters.** The first link in each `<li>` is the chapter: its text is the title (inline markup such as `<i>` and `lang` is kept) and `data-duration` (`12:31`, `1:02:03` or seconds) is shown beside it and gives the slider its length before the file loads. Other links in the item (the chapter's text, a transcript) stay links, after it. `data-download` on the `<li>` adds a Download link for that chapter (its own file, or the URL given), with `data-size`. An item with no link to a file is skipped with a warning.
- **Upgraded**, each chapter is a real button whose visible text is its name (“Play 1. Down the Rabbit-Hole”, 44px), with its duration. The current chapter gets `aria-current="true"` and says “Now playing” or “Paused” in text (white on the library blue, AAA), beside an orange bar. Above the list, the player for the current chapter: what is playing (plain text), Back 15 s, Play/Pause and Forward 30 s (the podcast convention: back a missed phrase, ahead past a pause), a native range slider named “Position” and read as “12 minutes 30 seconds of 41 minutes” (the arrow keys move it 1 s), the elapsed and total time as text (never a live region), and a native Speed select (0.75×, 1×, 1.25×, 1.5×, 1.75×, 2×; native for its keyboard and screen-reader support everywhere). Every control is 44px with the library focus ring; keys are the native controls' own (no page-wide shortcuts).
- **Nothing plays on its own** and nothing loads until a Play press: one `<audio preload="none">` plays every chapter. `continuous` plays the next chapter when one ends (off by default). Starting one `<uvalib-audio>` pauses any other on the page. Removing the element stops it.
- **Resume.** The chapter, position and speed are kept in localStorage for the page (its path, plus `storage-key` when a page has more than one recording), saved on pause, every 5 s while playing and when the page is left, and cleared when the last chapter ends. On the next visit a “Resume “4. The Rabbit Sends in a Little Bill” at 12:30” button offers to carry on; it never plays by itself. `no-resume` turns it off; blocked storage just forgets.
- **Announcements** go to one polite status: “Playing <chapter>”, “Paused”, “Speed 1.5 times”, and after Back or Forward where it landed (a burst of presses once, where it ends). The running time is never announced.
- **Errors.** A chapter that cannot be played says “This chapter could not be played.” in text, with a link to its file.
- **Download.** `download-href` adds a link to the whole recording (an M4B audiobook with chapters plays in Apple Books, most podcast apps and VLC), `download-label` its text (default “Download the whole recording”), `download-size` its size: bytes are shown in decimal units (“161 MB”), text as written.
- **Media Session.** Where the browser has it, the lock screen and media keys show the chapter (and `label`, else the page title) and can play, pause, seek and change chapter.
- **Before it upgrades**, `base.css` holds the player's height above the list (one, two or three rows of controls by the element's width, and the download line) and lays the links out as the upgraded rows, so the page does not move. On a phone a title or label that wraps differently can still move it a line.
- **Analytics.** `['uvalib-audio', 'play', 'chapter <N>', N]` the first time each chapter plays in a page view (N is its place in the list, never the title or URL), `complete` when it plays to its end, `speed` once the visitor settles on one (name and value the speed), `resume` with the chapter, and `download` (`recording` or `chapter <N>`).
- Shadow DOM by default; `no-shadow-dom` and `no-style` as for the other components; dark mode, forced colors and 320px reflow. Room for a cast or credits is the page's: a `.uvalib-table` after it.

## QR codes

`<uvalib-qr>` draws a QR code for a link, styled for UVA Library: an event's page on a slide (as Scholars' Lab's event slides show them), a poster or a room sign. Entry: `uvalib-qr.js` on the CDN, `@uvalib/web-components/uvalib-qr.js` on npm. See the [Event cards with a QR code](https://uvalib.github.io/reusable-web-library/#event-qr) example.

```html
<script
  type="module"
  src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-qr.js"
></script>

<uvalib-qr
  value="https://scholarslab.lib.virginia.edu/events/mapping-the-book-trade/"
  show-link
></uvalib-qr>
```

- **The look.** UVA navy modules (`--uva-brand-blue`, 13:1 on white) on a white tile, the three eyes with rounded corners, and a thin orange frame around the tile. The orange is decoration and carries no part of the code (orange on white is about 2.9:1, too low to scan). `variant="plain"` is square black modules with no frame, for the oldest scanners. `--uvalib-qr-color` changes the modules (keep it dark, at least 7:1 on white) and `--uvalib-qr-frame` the frame.
- **No logo by default.** The University's marks may not be cut apart, boxed or used alone (the Rotunda is a limited-use mark), so the component ships no logo. A site with artwork it is cleared to use gives `logo-src` (and `logo-alt`, added to the code's name; without it the logo is decorative): the modules under the centre are cleared (`logo-size`, the cleared square's side as a percentage of the code's, default 20) and error correction is level H whatever `error-correction` says. The cleared area is at most 10% of the code (`logo-size` up to about 31; more is cut to that, with a console warning): in testing, 20% failed to read on some sizes of code.
- **Accessible name.** An inline `<svg role="img">` named by its `<title>`: `label`, else "QR code for scholarslab.lib.virginia.edu/events/mapping-the-book-trade" (the address without its scheme, `www.`, query or fragment), or for text that is not a URL, "QR code for" and the text in quotation marks (cut at 60 characters).
- **A link for people who cannot scan.** The image is never a link (images as links are discouraged). `show-link` adds the address under it as a real `<a>` (its visible text is its name; it may wrap after a slash or dot), and `link-label` gives it other text (and implies `show-link`). Only `http`, `https`, `mailto` and `tel` addresses become links. With several codes on a page, keep each link's text different.
- **Size.** `size` is the tile's width and height, a number of pixels or a CSS length (default 10rem), and sets `--uvalib-qr-size` on the element; it is never wider than its container. `quiet-zone` is the white margin in modules (default 4, the standard minimum; 0 to 16). `error-correction` is `L`, `M` (default), `Q` or `H`.
- **Dark mode, forced colors and print.** The code stays dark on its white tile in dark mode (scanners need dark on light; it is never inverted). In forced colors it keeps its colours as an image, outlined in the system text colour. In print the frame is dropped and the quiet zone kept.
- **Export.** `toSvgString({ scale })` is a standalone SVG of the code (the modules in their drawn colour on white, with the quiet zone and the logo by its URL, `scale` pixels per module, default 10; no frame), `toDataURL()` the same as a `data:` URL, and `download('name.svg')` saves it (call it from a button press). `code` is the encoded symbol (`size`, `level`, `get(x, y)`, `clear`).
- **Errors.** An empty value, or one too long for a QR code, shows "QR code unavailable" in the tile, with a console warning; the visible link still shows when the value is a URL.
- **Before it upgrades**, `base.css` holds its square (`--uvalib-qr-size`, or the `size` attribute where the browser reads `attr()` lengths) and one line for the link, so nothing moves. A link that wraps to more lines moves what follows by those lines.
- **Analytics.** `['uvalib-qr', 'link-click']` when the visible link is followed, never the URL. Showing the code is not an interaction and reports nothing.
- Shadow DOM by default; `no-shadow-dom` and `no-style` (the code keeps its colours and its square) as for the other components; 320px reflow. It is encoded with [lean-qr](https://github.com/davidje13/lean-qr) (MIT), bundled.

## Trees

`<uvalib-tree>` shows hierarchical records as a tree, first of all archival finding aids (collection, series, box, folder), in the look of `<uvalib-contents>`'s nested list: a caret opens and closes each level (never plus and minus), a 2px orange bar marks each nested level, and each node shows a label, dates, a detail (a container or an extent), badges (Digitized, Restricted) and, optionally, a link. Entry: `uvalib-tree.js` on the CDN, `@uvalib/web-components/uvalib-tree.js` on npm. See the [Finding aid tree with a request list](https://uvalib.github.io/reusable-web-library/#finding-aid-tree) example.

```html
<script
  type="module"
  src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-tree.js"
></script>

<uvalib-tree label="Papers of the Carr family">
  <ul>
    <li data-id="s1" data-expanded data-dates="1780–1860" data-detail="3 boxes">
      Series I: Correspondence
      <ul>
        <li data-id="b1" data-has-children data-detail="Folders 1–4">Box 1</li>
        <li data-id="b2" data-has-children data-badges="Digitized">Box 2</li>
      </ul>
    </li>
    <li data-id="s3"><a href="/carr/photographs/">Series III: Photographs</a></li>
  </ul>
</uvalib-tree>
```

- **Data.** The `nodes` property (`{ id, label, dates?, detail?, badges?, href?, children?, hasChildren?, expanded?, checkable? }`; a badge is a string or `{ label, tone }` with `tone` one of `info`, `success`, `warning`, `danger`), or a nested `<ul>` child: each `<li>`'s first `<a href>` (or its text) is the label, `data-id`, `data-dates`, `data-detail`, `data-badges` (`Digitized; Restricted`), `data-has-children`, `data-expanded` and `data-checkable="false"` the rest. Without JavaScript the list shows as it is. Replacing `nodes` keeps what is open, checked and focused for the ids still there. The component never fetches: data in, events out, so it works in an MCP App's sandboxed frame.
- **Keyboard (the WAI-ARIA APG treeview).** One tab stop (the `current` node, else the last focused, else the first). Up and Down move; Home and End go to the first and last shown node; Right opens a closed parent, then moves to its first child; Left closes an open one, then moves to the parent (mirrored right-to-left); typing a letter or two moves to the next node starting with them; `*` opens the siblings whose children are loaded (not those still to load, so it never starts a burst of requests); Enter activates; Space checks (checkbox mode) or opens and closes.
- **Links.** A node with `href` is an ordinary link: its row is the `<a>` (the APG navigation treeview), so Enter and a click follow it and Ctrl/Cmd-click, the context menu and the status bar work as for any link; its description says "Link". Opening and closing stay on the arrow keys and the caret, so activating never fights expanding. Every activation (Enter, a plain click on the row) first fires `uvalib-tree-activate` (`{ id, node, href }`), cancelable: an app routes it itself (an MCP App asks its host to open the link). A node without a link opens or closes when activated, or in checkbox mode is checked.
- **Children on demand.** Opening a node with `hasChildren` and no `children` fires `uvalib-tree-load` (`{ id, node, supply }`); call `supply(children)` or `supply(promise)`, or later `setChildren(id, children)`. Meanwhile the node is open with a "Loading…" line, `aria-busy`, and a polite "Box 2: Loading…" then "Box 2: Loaded". A rejected promise (or `setLoadError(id, message)`) closes it, shows "Couldn’t load the contents. Open it again to retry." and the message under it (also its description) and announces them; opening it again asks again. Cancel the event to keep it closed; `supply([])` makes it a leaf.
- **Checkbox mode** (`checkboxes`). Each node but those with `checkable: false` has a checkbox (`aria-checked`, the tree `aria-multiselectable`); Space, the box, or a click on a leaf's text checks it. Above the tree a polite count ("3 folders selected", `noun` / `singular`) and a Clear selection button; a closed parent says how many are checked inside ("2 selected"). Checks **do not cascade** and a parent is never `mixed`: a reading-room request names containers at the level the app makes checkable, and children loaded on demand cannot be counted before they load, so a parent never claims a selection the app could not send. `selected` (ids in the order checked, settable, kept for nodes not loaded yet), `selectedNodes`, and `uvalib-tree-selection-change` (`{ selected, id, checked }`).
- **Other API.** `current` (an id: marked with `aria-current`, a bar and bold text, its parents opened); `expanded` (ids, settable); `expand(id)`, `collapse(id)`, `focusNode(id)`, `clearSelection()`; `uvalib-tree-toggle` (`{ id, node, expanded }`) after a visitor opens or closes a node. The words are attributes: `label` (the tree's name, default "Collection contents"), `selected-label`, `clear-label`, `loading-label`, `loaded-label`, `error-label`, `empty-label`, `link-label`.
- **In an MCP App**, relay `uvalib-tree-selection-change` with `app.updateModelContext` (with the view's whole choice: each call replaces the last), answer `uvalib-tree-load` from `app.callServerTool` (`supply(promise)`; a rejected promise shows the retry message), route `uvalib-tree-activate` for nodes with an `href` to `app.openLink`, and set `inert` on a superseded view's root. See [Inside an MCP App](#inside-an-mcp-app-sandboxed-frames).
- **Large trees.** Only open branches are in the DOM, and arrow keys move the tab stop without a re-render: a collection of 3,000 folders stays fast.
- **Layout.** Rows are at least 44px, the caret and checkbox are 44px targets, text wraps (no sideways scrolling at 320px, five levels deep), and the colours are the dark-mode role tokens; in forced colors the checkboxes, check marks and badges keep their edges.
- **Before it upgrades**, `base.css` hides a nested-list tree and holds the rows it will show (the top level and `data-expanded` lists, 44px each, the count line in checkbox mode), so nothing moves; after two seconds without the script every level shows. A label that wraps differently can still move it a line.
- **Analytics.** `['uvalib-tree', 'expand' | 'collapse' | 'link-click' | 'check' | 'uncheck', 'level <N>', N]`, `expand-all` (`*`), `clear`, and `['uvalib-tree', 'error', 'children-load']` once; never a label, id or URL, and nothing for changes made from script.
- Shadow DOM by default; `no-shadow-dom` and `no-style` as for the other components.

## Slides

`<uvalib-slides>` is a talk in the UVA Library look: each child `<section>` is a slide on a 16:9 stage, letterboxed and scaled to the window (it never reflows). It is **its own import**: `uvalib-slides.js` and `slides.css` (Franklin Gothic, UVA navy and orange, the layout classes, and the rules before the script runs). Neither is in the package index or `base.css`, and `<site-page>` and `<site-style>` never load them; a deck is a page of its own, without the header and footer. See the [A talk in slides](https://uvalib.github.io/reusable-web-library/#slides) and [Slides in 3D](https://uvalib.github.io/reusable-web-library/#slides-stage) examples. To build or convert a talk with a coding agent, install the `uvalib-presentations` skill (`npx @uvalib/web-components install-skill --skill uvalib-presentations`).

<!-- prettier-ignore -->
```html
<head>
  <script>if(/[?&]view=read(&|$)/.test(location.search))document.documentElement.dataset.uvalibSlidesView='read'</script>
  <link rel="stylesheet" href="https://use.typekit.net/oym8nvz.css" />
  <link rel="stylesheet" href="https://unpkg.internal.lib.virginia.edu/web-components/vX.Y.Z/base.css" />
  <link rel="stylesheet" href="https://unpkg.internal.lib.virginia.edu/web-components/vX.Y.Z/slides.css" />
  <script type="module" src="https://unpkg.internal.lib.virginia.edu/web-components/vX.Y.Z/uvalib-slides.js"></script>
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
        <p class="uvalib-slide__lede">Asking the library in plain words</p>
        <aside class="notes"><p>Welcome; questions at the end.</p></aside>
      </section>
      <section class="uvalib-slide--two-column">
        <h2>Before and after</h2>
        <div>…</div>
        <div>…</div>
      </section>
    </uvalib-slides>
  </main>
</body>
```

- **Slides.** Each direct child `<section>` is a slide; the class `uvalib-slide` is added, and an `id` made from its heading when it has none. Layouts (slides.css): `uvalib-slide--title`, `--section` (a navy divider), `--two-column` (the heading over two columns), `--quote` (the theme's blockquote, an orange rule, upright), `--image` (a full-bleed `<figure>` with a caption and `uvalib-slide__credit`; `uvalib-slide__contain` to fit rather than fill) and `--code` (a monospace block); `uvalib-slide__kicker`, `__lede` and `__footer`. For text-heavy slides: a row of cards (`uvalib-slide__grid`, one row, or `--2` to `--6` columns, of `uvalib-slide__card`), a callout (`uvalib-slide__callout`), numbered steps (`<ol class="uvalib-slide__steps">`, arrows drawn by CSS and dropped in the reader view), a labelled list (`uvalib-slide__rules`, a `uvalib-slide__label` word per item), a chat mock-up (`uvalib-slide__chat`, also usable on an ordinary page) `uvalib-slide--dense` (card text 0.9em of the slide, 29px on the stage, never smaller; tighter tables), linked boxes without numbers (`uvalib-slide__steps--flow`, two-way arrows, `uvalib-slide__step--focus` on one box), a big number (`uvalib-slide__stat`) and a count badge after a heading (`uvalib-slide__count`), a row of labels (`uvalib-slide__labels`) and an embedded site (`uvalib-slide--embed`: an iframe with a `title`, `loading="lazy"` and a visible "(new tab)" link, shown instead of the frame in the reader view and print; the UX team discourages iframes, so keep it to live demos); markup in the presentations skill's layouts reference and the [Slide layouts](https://uvalib.github.io/reusable-web-library/#slides-layouts) example. Blocks nested in a slide have no browser margins: gaps space them, and a two-column column (or `uvalib-slide__stack`) stacks its children with the slide's gap. `base.css` classes (`.uvalib-button`, `.uvalib-table`, badges, `.uvalib-visually-hidden` for a hidden heading over an image slide) work inside slides. Sizes are in em of the slide (32px on the 1920×1080 design stage), so a slide looks the same at any size.
- **Themes.** `theme="light"` (white slides, navy text) or `theme="navy"` (navy slides, white text, orange accents) for projectors; without `theme` the deck follows the opt-in dark mode. Body text is 7:1 or more on both. A slide's own `uvalib-slide--navy` or `--light` overrides the deck's. `--uvalib-slide-bg`, `--uvalib-slide-text` and the other `--uvalib-slide-*` properties retheme it.
- **Logos and icons.** No UVA artwork ships with it. The Library logo, as `<site-header>` uses it (navy on light, the reversed one on navy), may go on a title slide or in a footer with `class="uvalib-slide__logo"`, unaltered and with clear space; never the Rotunda (a limited-use mark). Icons are inline SVG or emoji (no Font Awesome); give meaningful ones a text alternative.
- **Keys.** → ↓ Space Page Down next; ← ↑ Shift+Space Page Up previous; Home and End; Esc all slides (a dialog of slide buttons, each with a picture); F full screen; S the presenter view; P the pacer; ? the shortcuts. Keys are never taken while focus is in a form field, a contenteditable, an iframe or anything inside `data-slides-keys="ignore"` (mark interactive demos with it). Swipe on touch screens. Previous, Next, All slides and Keyboard shortcuts (44px) appear on pointer movement and on focus, and always on touch screens.
- **URL and announcements.** The slide's id is the URL's hash (replaced; `history="push"` adds a history entry per slide), so deep links and Back work. A polite status says "Slide 3 of 22: Heading"; a keyboard move puts focus on the slide. The deck is a region with the role description "slide deck", named by the first slide's heading (or `label`); each slide is a group, "slide", "3 of 22".
- **Transitions.** A same-document View Transition, sliding by direction (types `uvalib-slides-forward` / `-back`); a crossfade under reduced motion; none without the API. `effects="stage"` moves between slides in 3D, from impress-style `data-x`, `data-y`, `data-z`, `data-rotate`, `data-rotate-x`, `data-rotate-y` and `data-scale` (px on the 1920×1080 stage; as in impress.js, once any slide has one every missing value is 0, scale 1; a deck with none is laid out in a row). Its module (three.js) is a lazy chunk, loaded only while presenting, without reduced motion and where WebGL 2 runs on a GPU (not in software: there each frame takes hundreds of milliseconds, and three.js is not downloaded), else the View Transitions are used, with no error shown.
- **Presenter view (S).** A second window (allow pop-ups; the deck says so when they are blocked) with the current and next slide, the speaker notes (`<aside class="notes">`, hidden on the slide), the elapsed time and the pacer, and Previous / Next. Both windows drive each other (BroadcastChannel, same origin). Give a deck an `id` if a page has two.
- **Pacer (P).** `pacer="30m"` (`1h`, `1h15m`, `45` minutes, `25:00`; default 30 minutes) shares the time left over the slides left, recomputed on every slide (never under 5 seconds), as the Hoo Helper deck's pacer did; the presenter view says "On track", "Move along" or "Speed up". `pacer-advance` moves to the next slide when a slide's time is up (off by default; P pauses it).
- **After the talk.** Share `?view=read` (or set `view="read"`): every slide as one page at a readable width, with "Show speaker notes" and a Present link back; it is offered in the shortcuts dialog. The inline snippet above lays a `?view=read` page out before the script runs (without it the page would shift once). Print is one slide a page, landscape, backgrounds kept (`print-color-adjust`); `?print=notes`, `print="notes"` or "Print with notes" adds the notes under each slide. Without scripting, the deck is an ordinary article of sections.
- **Closing slide.** With `hosted-url`, the shortcuts dialog and the reader view link to the hosted copy; put `<uvalib-qr value="…" show-link>` on the last slide ("Get these slides"; `uvalib-qr.js` is its own script).
- **Events.** `uvalib-slides-change` (`{ index, id, previous }`, bubbles) on the deck; `slideenter` and `slideleave` on the slide elements (the first `slideenter` on load), for a demo to start and stop. `.goTo(idOrIndex)`, `.next()`, `.prev()` (each resolves when the move ends), `.index`, `.slides`, `.openPresenter()` (the same page with `?view=presenter`, in a second window; false when the browser blocks it), `.openOverview()`, `.openShortcuts()` (the keyboard shortcuts dialog), `.togglePacer()`.
- **Hosting.** Any static host works: GitHub Pages, or static.lib.virginia.edu. Pin the CDN version (`/web-components/vX.Y.Z/`, the exact release you rehearsed with, not `v1`), so a talk given next year looks the same, and share the `?view=read` link.
- **Analytics.** `['uvalib-slides', 'overview-open' | 'shortcuts-open' | 'presenter-open' | 'fullscreen' | 'pacer-start' | 'notes-show']` on the visitor's action; moving between slides is not reported.
- Shadow DOM by default; `no-shadow-dom` and `no-style` (the stage, one slide at a time and the control positions stay) as for the other components. 320px: the stage stays 16:9 and letterboxed, and the reader view reflows.

## Back to top

`<uvalib-back-to-top>` is a “Back to top” button for long pages: minutes, finding aids, transcriptions, long result lists. Entry: `uvalib-back-to-top.js` on the CDN, `@uvalib/web-components/uvalib-back-to-top.js` on npm. See the [Back to top](https://uvalib.github.io/reusable-web-library/#back-to-top) example.

```html
<script
  type="module"
  src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-back-to-top.js"
></script>

<site-page>
  <h1>Minutes of the Board of Visitors</h1>
  …
  <uvalib-back-to-top></uvalib-back-to-top>
</site-page>
```

- **When it shows.** Hidden until the top `offset` pixels (default 400) have scrolled out of view, read from its own document's scroll position (`scrollingElement.scrollTop >= offset`) on load and on scroll and resize (passive listeners, at most once a frame, or within 100ms where a browser holds back an off-screen frame’s animation frames). In a frame (an embedded or MCP App view) that is the frame's own scrolling, wherever the frame sits in its parent page and however its size changes. Hidden means `visibility: hidden`: not a tab stop and not in the accessibility tree. If it has focus as it hides, focus moves to the target.
- **What it does.** A real `<button>` with visible text (`label`, default “Back to top”) and an arrow. It scrolls to the top, smoothly unless the visitor prefers reduced motion, and moves focus to the page's `<h1>` (the first in `<main>`, else the first on the page, else `#top`), or to the element `target` selects, adding `tabindex="-1"` when that element is not focusable, so keyboard and screen reader users land at the top too.
- **Where it sits.** Fixed in the bottom corner on the end side, 1rem in (or the safe-area inset), 44px tall, with the outline (`.uvalib-button--secondary`) look on a solid background. **Put it last in the page's content** (inside `<site-page>`, after everything else): the element is an empty block `--uvalib-back-to-top-space` (default 4.75rem) tall, the space the button needs, so the last lines can scroll clear of it; once that space is in view the button sits in it instead of floating, so it never covers the footer either. While scrolling it floats over content like any fixed button; it never widens the page at 320px. It is hidden in print. `<site-page>` has no attribute for it: load `uvalib-back-to-top.js` and add the element.
- **Colours.** Dark mode follows the role tokens; in forced colors it is a ButtonFace button with a ButtonText border.
- **Analytics.** `['uvalib-back-to-top', 'click']`.

## Tokens and theming

- **Tokens:** inherited `--uva-*` custom properties (for example `--uva-brand-blue`, `--uva-font-family`), set on `:root` or an ancestor of the component. The full set is in `tokens.css`. Components read tokens with fallbacks and never set them.
- **Parts (shadow mode):** on a page, `site-page::part(header)`, `site-page::part(footer)` and `site-page::part(main)`. For a standalone element, `site-header::part(header)` or `site-footer::part(footer)`.
- **Light mode** has no shadow parts; use ordinary selectors, which win over the layered component styles.
- **Fonts and layout shift:** `<site-page>` and `<site-style>` load the Library's Adobe Fonts kit (Franklin Gothic URW). On a slow connection the page is drawn first in the next font of `--uva-font-family` and redrawn when the kit arrives. That next font is **"UVA Franklin Fallback"**: the system's Arial (Liberation Sans on Linux) scaled to Franklin Gothic's widths at each weight (400, 500, 700 and italic), with its line height, so paragraphs wrap the same before and after and the page does not move. `tokens.css`, `base.css` and the styles `<site-page>` and `<site-style>` install all define it. `<site-page>` and `<site-style>` also load its four faces up front, so italic or medium text drawn before the kit arrives is never set in plain Arial first. The faces are scaled to Franklin Gothic's average widths, so most text keeps its lines, but an individual heading can still rewrap: depending on its letters, a string's width in the two fonts differs by a few percent either way. Setting the Adobe Fonts project's `font-display` to `optional` would remove the swap, and so any shift, entirely. If you set your own `--uva-font-family`, keep `"UVA Franklin Fallback"` right after `franklin-gothic-urw`. Where neither Arial nor Liberation Sans is installed (Android), the next font in the stack is used, as before. The kit's `font-display` is set in the Adobe Fonts project (today `auto`: text can stay hidden for up to about 3 seconds before the fallback shows), not by these components. Other kit families, such as LTC Caslon Pro, have no fallback here.
- **States:** runtime state you can style without new attributes, in both modes, through custom states (`ElementInternals.states`): `uvalib-combobox:state(open)` (the popup is showing), `:state(invalid)` (shown as invalid, with `aria-invalid`) and `:state(loading)`; `uvalib-filter-drawer:state(modal)` (at or below the breakpoint) and `:state(open)`; `uvalib-lightbox:state(open)`; `uvalib-tag-list:state(expanded)` (after Show all). They are read-only from the page and never appear as attributes; in a browser without custom states they simply never match, so use them for extra styling, not for anything the page needs.
- **Own width, not the viewport's:** `<uvalib-photo-grid>`, `<uvalib-card-grid>`, `<uvalib-metadata>`, `<events-section>`, `<bento-box>` and base.css's `.uvalib-toolbar` and `.uvalib-result-list` are CSS size containers (`container-type: inline-size`) and change layout by their own width, so they adapt in a sidebar or a drawer. Container query `em`s are the container's own; inline-size containment means they fill their parent but do not size to their content, so give one a width in a shrink-to-fit box. To query them from your own CSS, name your own container rather than relying on the nearest one.
- **Line wrapping:** short headings the components render (card titles, list and section headings, the lightbox caption, the empty state's heading, a non-link result title) use `text-wrap: balance`, and longer text (card excerpts, result snippets, metadata values, messages, the empty state's sentence) `text-wrap: pretty`. Never on badges or buttons: balanced lines leave empty space in a box. It is look, so `no-style` drops it in the components (base.css keeps it); browsers without it wrap as before. Override with `text-wrap: wrap`.
- **Highlight:** `--uva-color-highlight` and `--uva-color-on-highlight` colour highlighted search terms (`<mark>` in `.uvalib-result__snippet`): library.virginia.edu's orange-200 (`--uva-brand-orange-200`, `#ffc999`) with dark text (9.5:1) in light, `#854200` with white text (7.6:1) in dark. Read them for your own highlights, with the light values as fallbacks: `background: var(--uva-color-highlight, #ffc999); color: var(--uva-color-on-highlight, #2b2b2b)`, and keep the highlight bold (or otherwise marked) so it is not colour alone.

## Dark mode

Dark mode is **off by default**. Without it nothing changes: no control, no dark styles, always light, even when the visitor's OS is dark and even when the host page sets its own `color-scheme`.

**Opt in** only when the site's own content supports it (see the caveat below), with the boolean `color-scheme-switch` on `<site-page>`, or on a standalone `<site-header>`:

```html
<site-page color-scheme-switch> … </site-page>
```

- **System by default:** the page follows the visitor's `prefers-color-scheme`, live.
- **The control:** a native radio group, "Theme": Light, Dark, System ("System" also tells screen readers what it currently resolves to). On wide screens it sits at the end of the utility-links row; on narrow screens (992px and below) it is the last item of the Menu popover, with its legend shown. The `vendor` header, which has no Menu, shows it after its link, on a row of its own on narrow screens.
- **Storage:** the choice is remembered per site (origin) in `localStorage` under `uvalib-color-scheme`, as `light` or `dark`; System removes the key. Other tabs follow through the `storage` event. If storage is unavailable the choice still applies to the page. A stored choice is never cleared because the OS preference happens to match it.
- **Mechanism:** the component sets `data-uva-color-scheme` (`system`, `light` or `dark`) on `<html>`. The rules under that attribute set `color-scheme` on the root and the `--uva-color-*` role tokens below as `light-dark()` pairs, and the library's own components set their `color-scheme` from `--uva-color-scheme` (default `light`); the site's content inside `<site-page>` and `<site-style>` keeps the page's. With `no-style` the attribute and an inline `color-scheme` are still set on `<html>`; style off them yourself.
- **Ownership:** every `<site-page>` or `<site-header>` with the switch owns the attribute; it is removed when the last of them is turned off or disconnected. A connected `<site-page>` or `<site-header>` without the switch removes a stray `data-uva-color-scheme` (for example from the snippet below on a page without the switch) unless another component on the page owns it; the stored choice is left alone.
- **Logo:** while the page shows dark mode, every header shows the reversed (white) logo from `https://static.lib.virginia.edu/files/downloads/LibraryLogos/` (it is not on the library website, so it does not follow `root-link-domain`). Under forced colors (a Windows contrast theme), which repaints the header, it follows the OS theme instead.
- **Footer:** already dark, it is the same in both schemes.
- **Alerts:** `<site-alerts>` reads the `--uva-color-alert-*` role tokens (`-text`, `-link`, `-header-bg`, `-header-text`, and `-bg` / `-border` for `critical`, `warning`, `info`, `regional` and `regional-info`): library.virginia.edu's colours in light, a muted dark palette in dark, text 7:1 or more on every alert in both. The focus ring follows the text colour, so it passes on the dark alerts too.
- **Pre-footer band:** dark `#005679`, white text; unstyled links in it are white too (the site's own link colours still win).

**Avoid a flash of light on load.** Module scripts run after the first paint, so on pages whose `<site-page>` (or `<site-header>`) has `color-scheme-switch`, and only there, put this classic inline script in `<head>`, together with linked `tokens.css` and `base.css` (`<site-page>` also sets the attribute when it connects, so pages without it only flash briefly):

<!-- prettier-ignore -->
```html
<link rel="stylesheet" href="https://unpkg.internal.lib.virginia.edu/web-components/v1/tokens.css" />
<link rel="stylesheet" href="https://unpkg.internal.lib.virginia.edu/web-components/v1/base.css" />
<script>try{var s=localStorage.getItem('uvalib-color-scheme')}catch(e){}if(window.CSS&&CSS.supports('color','light-dark(#000,#fff)'))document.documentElement.dataset.uvaColorScheme=s==='light'||s==='dark'?s:'system'</script>
```

**Content Security Policy:** allow the reversed logo (`img-src https://static.lib.virginia.edu`) and the inline snippet (a `'sha256-…'` hash of its exact text, or a nonce on the `<script>`).

**Browser support:** dark mode needs CSS `light-dark()` (Chrome and Edge 123, Firefox 120, Safari 17.5). Elsewhere no control is shown, no attribute is set, and the page stays light.

**Host content (caveat):** the components only theme themselves and the page background and text. The site's own CSS must follow too: read the role tokens, with their light values as fallbacks (`color: var(--uva-color-link, #232d4b)`), or style off `:root[data-uva-color-scheme]`. Hard-coded colours in the site's CSS stay as they are. Iframes and third-party widgets will not follow. With `no-global-styles` or standalone components, link `tokens.css`, which holds the role tokens and the opt-in rules (the npm package exports it as `@uvalib/web-components/tokens.css`).

**Role tokens.** Defined only while dark mode is on; components fall back to the palette token or value they always used, so light mode is unchanged. Do not flip the palette tokens instead: `--uva-brand-blue` is both text on white and a background under white text. With dark mode on, the role tokens resolve on `:root`, so `--uva-brand-*` overrides set on `:root` still apply in Light, but overrides scoped below `:root` (for example `site-header { --uva-brand-blue: … }`) are ignored for the colours the role tokens cover; set them on `:root`, or override the `--uva-color-*` token there instead.

| Token                         | Used for                                                    | Light                                | Dark                 |
| ----------------------------- | ----------------------------------------------------------- | ------------------------------------ | -------------------- |
| `--uva-color-surface`         | page background                                             | `#ffffff`                            | `#10172b`            |
| `--uva-color-surface-raised`  | header, nav bar, panels, popover, inputs, buttons, chips    | `#ffffff`                            | `#232d4b`            |
| `--uva-color-surface-hover`   | hover and open-group background                             | `--uva-grey-100` (`#dadada`)         | `#2c3858`            |
| `--uva-color-text`            | text                                                        | `--uva-grey-darkest` (`#2b2b2b`)     | `#e8e8e8`            |
| `--uva-color-text-muted`      | secondary labels                                            | `#4b5563`                            | `#adadad`            |
| `--uva-color-link`            | links, headings, accent text                                | `--uva-brand-blue` (`#232d4b`)       | `#87b9d9`            |
| `--uva-color-utility-link`    | header utility and site links                               | `--uva-blue-alt-dark` (`#005679`)    | `#91d8f2`            |
| `--uva-color-focus`           | focus rings                                                 | `--uva-brand-orange` (`#e57200`)     | `#ffb370`            |
| `--uva-color-current`         | current-page underline                                      | `--uva-brand-orange` (`#e57200`)     | `#e57200`            |
| `--uva-color-accent-bg`       | pressed chip, slider range and thumbs, skip link, selection | `--uva-brand-blue` (`#232d4b`)       | `#87b9d9`            |
| `--uva-color-on-accent`       | text on `--uva-color-accent-bg`                             | `#ffffff`                            | `#10172b`            |
| `--uva-color-control-border`  | borders of controls (chips, inputs, the theme control)      | `--uva-grey` (`#808080`)             | `#7a84a0`            |
| `--uva-color-input-text`      | date input text                                             | `#1f2937`                            | `#e8e8e8`            |
| `--uva-color-border`          | decorative borders and rules (dark only)                    | each component's own (`#ccc`, …)     | `#7a84a0`            |
| `--uva-color-track`           | slider track                                                | `#e5e7eb`                            | `#2c3858`            |
| `--uva-color-shadow`          | panel shadow                                                | `rgba(0, 0, 0, 0.2)`                 | `rgba(0, 0, 0, 0.6)` |
| `--uva-color-pre-footer-bg`   | pre-footer band background                                  | `--uva-blue-alt-300` (`#bfe7f7`)     | `#005679`            |
| `--uva-color-pre-footer-text` | pre-footer band text                                        | `--uva-grey-darkest` (`#2b2b2b`)     | `#ffffff`            |
| `--uva-color-highlight`       | highlighted search terms (`<mark>` in results)              | `--uva-brand-orange-200` (`#ffc999`) | `#854200`            |
| `--uva-color-on-highlight`    | text on `--uva-color-highlight`                             | `--uva-grey-darkest` (`#2b2b2b`)     | `#ffffff`            |

`--uva-color-scheme` is the scheme the components follow (`light dark`, `light` or `dark`). See the [Dark mode](https://uvalib.github.io/reusable-web-library/#dark-mode) example in the playground.

## Search and filter components

`<uvalib-filter>` (a checkbox facet with optional scope chips and See more / See less), `<uvalib-date-range>` (a year slider plus date inputs) and `<uvalib-date-histogram>` (counts as bars) are for search results pages. They are not page chrome, so use them inside `<site-page>`. Each has its own entry: `uvalib-filter.js`, `uvalib-date-range.js` and `uvalib-date-histogram.js` on the CDN, `@uvalib/web-components/uvalib-filter.js` and the same path for the others on npm.

```html
<script
  type="module"
  src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-filter.js"
></script>
<script
  type="module"
  src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-date-range.js"
></script>

<uvalib-filter id="people" limit="5"></uvalib-filter>
<uvalib-date-range id="dates" min="1819-01-01" max="2026-12-31"></uvalib-date-range>
<script type="module">
  const people = document.querySelector('#people');
  people.filter = {
    name: 'people',
    title: 'People',
    position: 0,
    buckets: [{ key: 'Ada', doc_count: 3, selected: false }],
  };
  people.addEventListener('filter-change', (e) => (people.value = e.detail.value));
  document
    .querySelector('#dates')
    .addEventListener('date-range-change', (e) => console.log(e.detail.value));
</script>
```

The filter and the date range are controlled: set `value` (and `scopeValue`) from your own state after each event. The date range also fires `uvalib-date-range-value` (`detail: { value: [start, end] }`) for every change to the range it shows, including a `value`, `min` or `max` set in script, so other components (such as a linked `<uvalib-date-histogram>`) can follow it; it is not a visitor action and is never sent to analytics. `date-range-change` stays the visitor's own change. `min` and `max` are required for the date range; without valid ones it renders nothing and warns once in the console. All three support `no-shadow-dom` and `no-style`. See the [Search facets](https://uvalib.github.io/reusable-web-library/#search-facets) example in the playground and the generated reference below.

`<uvalib-date-histogram>` draws one button per month (grouped by year), per year, or per decade (`granularity="decade"`, five to a row labelled 1800, 1850, …, named "1810s: 22 meetings"; choosing one selects `1810/1819`, and a linked date range gets `1810-01-01` to `1819-12-31`). `granularity="auto"` picks months when every count is a month within 3 years, years up to 30 years, and decades beyond. For a long span such as 1817–2026 use decades rather than a sideways-scrolling year row: 210 year bars at the 24px minimum would be over 5,000px wide. Give it `items` (`{ date: 'YYYY' | 'YYYY-MM', count }`) or a child `<table>` (two columns, or a year-by-month grid). The table stays in the page for assistive technology and for visitors without JavaScript, and "Show as table" shows it again. `unit="photos"` names a bar "October 2015: 5,311 photos". Arrow keys move between bars. `selected` is one bucket or a range (`2015-10` or `2015-10/2016-03`); the pressed bars also get a ring and a stripe. A choice fires `select` with `{ from, to }` as ISO dates. `range-for="dates"` keeps a `<uvalib-date-range id="dates">` in step: a bar sets its `value`, and any change to the range's value, from its controls or set in script (a Clear button, Back/Forward, a restored URL), highlights the overlapping bars; the range fires `uvalib-date-range-value` for every change, which other code can listen for too. On (re)connect the range's value wins when it holds a selection, and the histogram never writes a rounded value back. Setting `selected` in script updates the date range and does not fire `select`. A value equal to that range's own `min` and `max` selects nothing. `scale="log"` sizes bars by log(count + 1). On a narrow screen each year row scrolls inside the component ("Scroll sideways to see more."); year bars wrap. `variant="strip"` is a non-interactive per-year row (`role="img"`) for a card, per decade with `granularity="decade"`. A date that is not a bucket at the current granularity (a bare year on a month chart, a day, "undated") is a chip.

```html
<script
  type="module"
  src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-date-histogram.js"
></script>
<script
  type="module"
  src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-date-range.js"
></script>

<uvalib-date-range
  id="dates"
  min="2005-01-01"
  max="2017-12-31"
  label="Photo dates"
></uvalib-date-range>
<uvalib-date-histogram
  id="hist"
  range-for="dates"
  granularity="month"
  unit="photos"
  label="Photos by date"
></uvalib-date-histogram>
<script type="module">
  const hist = document.querySelector('#hist');
  hist.items = [
    { date: '2015-10', count: 5311 },
    { date: '2015-11', count: 842 },
  ];
  hist.addEventListener('select', (e) => console.log(e.detail)); // { from, to }
</script>
```

### Filter groups

A search page's facets (Availability, Subject, Format, Date, Author…) can each be a filter group: `<uvalib-filter>` has six opt-in attributes for that, and without them it is exactly as before (same markup, order and events).

- `collapsible` turns the legend into a disclosure button (`aria-expanded`, `aria-controls`) with the library's caret, as in `<uvalib-contents>` and the main navigation (it flips at once, with no motion). Enter and Space toggle it. `collapsed` starts it closed and is reflected as the visitor toggles; nothing is remembered, so the page decides each time. While closed, the button shows how many values are selected ("Subject, 2 selected"), so a closed group never hides an active filter. Each toggle fires `toggle` with `{ open }`. `heading-level="2"` to `"6"` puts the legend's text (or button) in that heading for the page outline; by default there is none, as before. base.css holds a `collapsible collapsed` group at its 44px button until the script loads, so the page does not move.
- `searchable` adds a search field above the values (labelled "Search Subject", or `search-label`) that narrows them as the visitor types: case- and accent-insensitive ("eco" finds "Écologie"), the matched text bold and underlined in a `<mark>`. A line under it says "12 of 340 subjects" (`unit="subjects"`; the default is "values"), also said politely once typing pauses. Checked values always stay in the list, pinned at the top, so a selection never disappears while filtering. While searching, every match is shown (no See more), up to 100 ("type more to narrow them"); clearing the search brings `limit` and See more back. Escape clears the search (and, while there is text, does not close a surrounding filter drawer). The field has no `name`, so it is never submitted with a form.
- `sortable` adds "Sort by: Count | Name (A–Z)": two native radios drawn as a segmented control (one tab stop, arrow keys choose), the current sort filled and ticked on every group, so it is never left to colour or to an icon on some groups only. `sort="count"` (the default) is most results first, ties in the data's order; `sort="name"` is A–Z. Without `sortable` the data's own order is kept, unless you set `sort="name"`. The visitor's choice updates `sort` and fires `sort` with `{ sort }`.
- `clearable` adds a 44px "Clear" button (named "Clear Subject filters"), shown only while something in the group is selected. It fires one `filter-change` with `{ name, value: [] }` and moves focus to the group's first checkbox.
- `apply-button` stages checkbox changes until the visitor presses Apply, for searches that are slow to run (one search per Apply instead of one per checkbox). Changed rows say "not applied" in words, a polite status says "3 changes not applied yet", and the button reads "Apply 3 changes". Apply fires `filter-change` once with the new value; Reset goes back to the applied `value`. Setting a different `value` from the page drops staged changes (the same value, re-set after another group's search, keeps them). Clear acts at once.
- `match="any"` or `match="all"` says under the legend how the group's values combine ("Matches any selected value" / "Matches all selected values"), and describes the group to assistive technology. It changes only the text; your search decides the logic. No text by default.

Analytics: `toggle` (1 open, 0 closed), `sort` (`Subject: name`), `clear` and `apply` with the number of values, and `search` with the number of matches once a search pauses, never the typed text; with `apply-button`, each value's `facet-change` is sent when Apply is pressed.

```html
<uvalib-filter
  id="subjects"
  collapsible
  heading-level="2"
  searchable
  sortable
  clearable
  match="any"
  unit="subjects"
  limit="5"
></uvalib-filter>
<uvalib-filter id="formats" collapsible collapsed heading-level="2" apply-button></uvalib-filter>
<script type="module">
  await customElements.whenDefined('uvalib-filter');
  const facet = (name, title, keys) => ({
    name,
    title,
    position: 0,
    buckets: keys.map(([key, doc_count]) => ({ key, doc_count, selected: false })),
  });
  const groups = {
    subjects: facet('subject', 'Subject', [
      ['History', 40],
      ['Écologie', 12],
    ]),
    formats: facet('format', 'Format', [
      ['Book', 120],
      ['Map', 18],
    ]),
  };
  for (const [id, filter] of Object.entries(groups)) {
    const el = document.getElementById(id);
    el.filter = filter;
    // Controlled: run the search, then set value from your search state.
    el.addEventListener('filter-change', (e) => (el.value = e.detail.value));
  }
</script>
```

## Combobox

`<uvalib-combobox>` is a text field that suggests values as you type, from a local list or a URL: a person, place or subject picker. It follows the WAI-ARIA APG [editable combobox with list autocomplete](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/examples/combobox-autocomplete-list/) and looks like `.uvalib-input`. Entry: `uvalib-combobox.js` on the CDN, `@uvalib/web-components/uvalib-combobox.js` on npm.

```html
<script
  type="module"
  src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-combobox.js"
></script>

<!-- Local items, set in script (objects or strings). -->
<form action="/search">
  <uvalib-combobox
    id="person"
    name="person"
    label="Person"
    description="Type part of a name."
  ></uvalib-combobox>
  <button class="uvalib-button" type="submit">Search</button>
</form>
<script type="module">
  document.querySelector('#person').items = [
    { value: 'p-101', label: 'Avery Ashby', description: 'Photographer' },
    { value: 'p-102', label: 'Bea Brandt' },
  ];
</script>

<!-- <option> children, directly or in a <datalist>. A fallback <input list> works before
     the script loads (give it aria-label); its text and name carry over. -->
<uvalib-combobox label="Subject" name="subject">
  <input name="subject" list="subjects" aria-label="Subject" />
  <datalist id="subjects">
    <option value="architecture">Architecture</option>
    <option value="athletics" data-description="Sports, games and teams">Athletics</option>
  </datalist>
</uvalib-combobox>

<!-- A URL: {q} is the typed text, URL-encoded. -->
<uvalib-combobox
  id="place"
  label="Place"
  name="place"
  src="/api/places?q={q}"
  min-length="2"
></uvalib-combobox>
<script type="module">
  // Only if the response is not already an array of { value, label?, description? }.
  document.querySelector('#place').transform = (data) =>
    data.results.map((r) => ({ value: r.id, label: r.name }));
</script>
```

- **Suggestions.** `items` (`[{ value, label?, description?, disabled? }]` or strings) wins over the children while set; `<option>` children use `label` or their text, `value`, `data-description` and `disabled`. Local matching ignores case and accents and finds the text anywhere in the label: labels that start with it come first, then those with a word that starts with it. At most `max-results` are shown (default 50; `0` for all), so 16,000 records stay fast; the popup then says “Showing 50 of 1,234. Type more to narrow them.” The matched text is bold and underlined in a `<mark>`.
- **`src`.** Fetched 250 ms after the last keystroke once the text has `min-length` characters (default 1); a newer keystroke aborts the older request, and answers are cached per text. The response is a JSON array of the same shape, or `transform(data, query)` maps it. A failed load shows and announces “Couldn't load suggestions” and never throws.
- **Keys** (as the APG example). Down opens the list on the first suggestion and moves, wrapping; Up opens on the last; Alt+Down opens without moving and Alt+Up closes. Enter chooses the active suggestion and does not submit the form; with none active, Enter submits as in any field. Escape closes the list, and a second Escape clears the field. Home, End, Left and Right move the caret. Tab leaves without choosing. Typing never picks a suggestion for you.
- **Free text or a choice.** `value` is the text in the field and `selected` the chosen suggestion (or null). Typing after a choice keeps the text and drops the choice; leaving the field with text that is exactly one suggestion's label (ignoring case and accents) chooses it. `must-choose` makes any other text invalid. Set `selected` (an item) or `value` in script to show a value; neither fires `change`.
- **Forms.** The element is form-associated: with `name` it submits the chosen suggestion's `value`, or else the text, in a plain `<form>`. A reset restores the `value` attribute; `required`, `disabled` and a disabled `<fieldset>` work as on an `<input>`.
- **Events.** `select` (`detail: { item }`, the object you gave) when a suggestion is chosen; `change` (`detail: { value, item }`) when the value is committed: a choice, a clear, or leaving the field with changed text. Both bubble and are composed. The field's own `input` events reach the page; its native `change` and `select` do not.
- **Accessibility.** A visible `label` is required (one console warning without it); `description` is a hint read with the field (`aria-describedby`). The field is a real `<input role="combobox">` with `aria-expanded`, `aria-controls` and `aria-activedescendant`; the popup is a `role="listbox"`. A polite status says “5 suggestions”, “No suggestions” or “Loading suggestions” half a second after the list settles, never on the first render. The clear button is a real button named “Clear <label>”, 44px, shown only with text, and returns focus to the field. Suggestions are at least 44px tall; the active one has a fill, a bar at its start and an outline (Highlight in forced colors), not colour alone.
- **Layout.** The popup sits under the field, as wide as it, so it never overflows a 320px screen, and follows the field when the page or a scrolling container scrolls; a long list scrolls inside it with the active suggestion kept in view. Where the browser supports the Popover API and CSS anchor positioning (Chrome, Edge and Safari today), it is a manual popover in the top layer anchored to the field, so an ancestor with `overflow: hidden` or a scrolling panel (such as `<uvalib-filter-drawer>`'s) never clips it, it opens above the field when there is no room below, and inside a modal dialog it shows above the dialog. Elsewhere (Firefox today) it is positioned inside the element, and an ancestor with `overflow: hidden` clips it. Its ARIA is the same either way. Dark mode follows the role tokens. `no-style` keeps the layout, the 44px targets and the hidden status.
- **States.** `:state(open)` while the popup shows, `:state(invalid)` while the text is shown as invalid, `:state(loading)` while `src` loads (see [Tokens and theming](#tokens-and-theming)).
- **Before the script loads.** `base.css` shows the label (from the attribute) and holds the field's height, plus one line for a `description`, so nothing below moves on upgrade. A fallback `<input>` child is a working field meanwhile (with `list`, the browser's own suggestions); once upgraded it is disabled so it does not submit twice. Other children stay hidden.
- **Analytics.** `select` with the label and the suggestion's position (from 1), and `clear` with the label. Never the typed text or a suggestion's text or value: they can be people's names.

## List filter

`<uvalib-list-filter>` is a text field that filters a long list already on the page as you type: a collection's 473 texts, a staff directory, a table of databases. The list is your own markup and stays complete without the script; the field looks like `.uvalib-input`. Entry: `uvalib-list-filter.js` on the CDN, `@uvalib/web-components/uvalib-list-filter.js` on npm. See the [List filter](https://uvalib.github.io/reusable-web-library/#list-filter) example.

```html
<script
  type="module"
  src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-list-filter.js"
></script>

<uvalib-list-filter
  for="doc-list"
  noun="texts"
  singular="text"
  placeholder="Title or author"
  query-param
></uvalib-list-filter>
<ol id="doc-list">
  <li data-filter-text="amanda c. armentrout to william f. brand, 1866 armentrout, amanda c">
    <a href="/text/A2956/">Amanda C. Armentrout to William F. Brand, August 17, 1866</a>
    <span>Armentrout, Amanda C · 1866</span>
  </li>
  <!-- … -->
</ol>
```

- **The list.** `for` is the id of an element whose children are the items: a `<ul>` or `<ol>`, a `<dl>` of `<div>` rows, a card grid, or a `<table>` (the rows of its `<tbody>` elements; the header stays). `selector` picks the items instead, inside `for` when both are set, else anywhere in the page (or the shadow root the element is in).
- **Matching.** Every word typed must appear in the item, in any order (“kate armentrout” finds “Angus to Kate Armentrout”), ignoring case and accents (“eneide” finds “L’Énéide”). The item's `data-filter-text` is matched when present (put the title, author and dates there, as ETC does), otherwise its text. Items that do not match get the `hidden` attribute, and a small rule keeps them hidden even if your CSS gives them a `display`; clearing the field removes it from all of them.
- **Fast with thousands of items.** The items' text is read and folded once, on the first keystroke; each keystroke then compares strings and touches only the items whose state changes. In the tests a 3,000-item list takes from under 1 ms to about 25 ms per keystroke, style and layout included (the slowest is showing all 3,000 again); the test fails above 150 ms. Items added or removed later, and `data-filter-text` changes, are picked up; after changing an item's text in script, call `refresh()`.
- **Groups.** For a list in headed sections, put `data-filter-group` on each section's wrapper (its heading and its list) and point `selector` at the items: a group whose items are all hidden is hidden too, heading and all. Groups are wrappers, not heading-and-sibling pairs, to keep the rule simple and the markup explicit.
  ```html
  <uvalib-list-filter selector="#by-letter li" noun="people"></uvalib-list-filter>
  <div id="by-letter">
    <section data-filter-group>
      <h2>A</h2>
      <ul>
        <li>Ada Lovelace</li>
      </ul>
    </section>
    <section data-filter-group>
      <h2>B</h2>
      <ul>
        <li>Bruno Taut</li>
      </ul>
    </section>
  </div>
  ```
- **The field.** A visible `label` (default “Filter”; `hide-label` keeps it for screen readers only, when a heading beside the field says it) and an optional `placeholder`. A Clear button (a real button named “Clear Filter”, 44px, shown only with text) or Escape empties the field, and focus stays in it. Enter does nothing: the list is already filtered.
- **The count.** Under the field: “Showing all 473 texts”, “Showing 12 of 473 texts”, updated at once (`noun` is the plural, default “items”; `singular` the word for one). A polite status announces it once the typing settles (a second after the last keystroke), never on every key and never at load. When nothing matches, a `.uvalib-message` under the count says “No texts match “zzz”.”, and that is what is announced. To show the count somewhere else, point `results-count` at a `<uvalib-results-count>` with `total` and `noun` in its markup (so it shows the count before the script and does not announce it at load): the filter sets its `shown` and `total`, and leaves the visible count and the announcement to it.
- **In the URL.** `query-param` (a bare attribute means `filter`; `query-param="q"` names it) reads the filter from the URL at start and writes it back with `history.replaceState` a moment after typing (and before the page is left), so a filtered list can be shared or bookmarked and Back returns to it. Hash routes keep it in the hash, as the lightbox does. Off by default.
- **Events.** `uvalib-list-filter-change` (`detail: { query, shown, total }`, bubbling and composed) each time the filter is applied with a new query: typing, Clear, Escape, `value` set in script, the URL at start, Back and Forward. `value` (the field's text) can be read and set; `shown` and `total` are read-only.
- **No jump on upgrade.** With `base.css`, the label, field and count's height are held before the script runs (less the label with `hide-label`, less the count with `results-count`), and the whole list is shown, so nothing moves when it upgrades. A filter restored from the URL does hide items at load.
- **Accessibility.** The field is a labelled `<input type="search">` (the browser's own clear icon is hidden, as the 44px Clear button does its job); the focus ring is the library's 3px orange. The count, the status and the message use the muted and alert role tokens, which keep at least 4.5:1 in light and dark. `no-style` keeps the layout, the 44px targets and the hidden status. Removing the element shows the whole list again.
- **Analytics.** `['uvalib-list-filter', 'filter', '', <how many match>]` once the typing settles on a new query (the same words in another case or order do not count again), and `['uvalib-list-filter', 'clear']` when the visitor empties the field. Never the typed text. A filter restored from the URL or set in script is not reported.

## Filter drawer

`<uvalib-filter-drawer>` holds a search page's form and filters: a plain sidebar on wide screens, and at and below `breakpoint` (default `48rem`) a “Search and filters” button that opens them in a modal panel from the side, as Virgo does on phones. Entry: `uvalib-filter-drawer.js` on the CDN, `@uvalib/web-components/uvalib-filter-drawer.js` on npm. See the [Filter drawer](https://uvalib.github.io/reusable-web-library/#filter-drawer) example.

```html
<script
  type="module"
  src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-filter-drawer.js"
></script>

<div class="search-layout">
  <uvalib-filter-drawer label="Search and filters" live="results-count status">
    <form class="uvalib-search-form" role="search">…</form>
    <uvalib-filter id="decade"></uvalib-filter>
  </uvalib-filter-drawer>
  <section>
    <uvalib-results-count id="results-count" total="1204"></uvalib-results-count>
    <p id="status" role="status"></p>
    …
  </section>
</div>
<script type="module">
  const drawer = document.querySelector('uvalib-filter-drawer');
  document.querySelector('#decade').addEventListener('filter-change', (e) => {
    drawer.count = e.detail.value.length; // the number of filters set, on the button
  });
</script>
```

- **Wide screens.** The children are shown as written: no button, no dialog role. Lay out the sidebar column yourself (a grid with the drawer in the first column above `48rem`).
- **Narrow screens.** Only the button is shown (44px, `aria-haspopup="dialog"`, `aria-expanded`). It opens a native `<dialog>` with `showModal()`, named by its visible heading (the `label`), with a 44px Close button that takes focus. Close, Escape and a click on the backdrop close it, and focus returns to the button. Widening the window past the breakpoint closes it and leaves focus where it was. `show()` and `close()` open and close it from script (call `close()` after a search, say); `open` says whether it is open; `open` and `close` events follow.
- **The page behind is inert.** A modal dialog makes everything outside it inert, `<site-page>`'s shadow header, skip link and alerts included, so focus cannot reach them and no script has to send it back. The only way out is Escape, Close, the backdrop or the browser's own controls: no keyboard trap.
- **Announcements from behind.** Inert content is not announced, so a results count or status notice outside the panel would go silent while the visitor filters. List their ids in `live`: while the panel is open the drawer watches them (also inside a component's open shadow root, such as `<uvalib-results-count>`'s live region) and repeats each new announcement in its own polite live region inside the panel, cleared after 5 seconds. Regions inside the drawer need no entry.
- **Same nodes.** The children are moved between the sidebar and the panel (with `moveBefore()` where the browser has it), never re-created: typed text, checked boxes, listeners and each `<uvalib-filter>`'s state stay, through open, close and resizes. In shadow DOM they never move at all (the slot does). Children added later are included.
- **Count.** `count` (a number the page sets) is shown on the button when above 0 and read as “Search and filters, 3 active”. The drawer does not count inputs itself: only the page knows which of them are filters.
- **Look.** The panel slides in from the start side (no slide with reduced motion), `--uvalib-filter-drawer-width` wide (default `min(24rem, 100% - 3rem)`, leaving a strip of backdrop at 320px), scrolling on its own. Dark mode follows the role tokens; in forced colors the panel keeps a visible edge.
- **Before the script loads.** On wide screens the children show as the sidebar, as they will once it upgrades. At and below the default `48rem`, `base.css` hides them and holds the button's 44px, so a phone never shows the filters in full and nothing moves when the element upgrades (no layout shift). With your own `breakpoint`, `base.css` leaves the drawer alone: add the same rule for your width to the page's CSS (`(max-width: …)`, as the element's own media query):

  ```css
  @media (max-width: 60rem) {
    :where(uvalib-filter-drawer[breakpoint='60rem']):not(:defined) {
      display: block;
      min-block-size: 44px;
    }
    :where(uvalib-filter-drawer[breakpoint='60rem']):not(:defined) > * {
      display: none;
    }
  }
  ```

- **Analytics.** `open` and `close` with the drawer's `label`, only when the visitor does it (not a resize or a script).

## Dialog

`<uvalib-dialog>` is a modal dialog for content and short forms: search tips, Cite, a sign-in prompt, a request form. It looks and behaves like the library's other dialogs (`<uvalib-lightbox>`, `<uvalib-filter-drawer>`): a native `<dialog>` opened with `showModal()`, a visible heading that names it, a 44px Close button, the same tokens, backdrop, dark mode and forced colors. Use it instead of a hand-built modal, a `role="dialog"` div or a framework's dialog (such as PrimeVue's). Entry: `uvalib-dialog.js` on the CDN, `@uvalib/web-components/uvalib-dialog.js` on npm. See the [Dialog](https://uvalib.github.io/reusable-web-library/#dialog) example.

```html
<script
  type="module"
  src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-dialog.js"
></script>

<!-- A content dialog opened by a button anywhere in the page. -->
<button type="button" class="uvalib-button" data-uvalib-dialog="search-tips">Search tips</button>

<uvalib-dialog id="search-tips" label="Search tips">
  <ul>
    <li>Put a phrase in quotes: <code>"board of visitors"</code>.</li>
    <li>Use <code>OR</code> for either word: <code>Jefferson OR Madison</code>.</li>
  </ul>
  <p>
    <a href="https://guides.lib.virginia.edu/" target="_blank" rel="noopener"
      >Research guides (opens in a new tab)</a
    >
  </p>
</uvalib-dialog>

<!-- A form dialog: method="dialog" closes it with the button's value. -->
<button type="button" class="uvalib-button" data-uvalib-dialog="email-cite">Email citation</button>

<uvalib-dialog id="email-cite" label="Email this citation" size="small">
  <form method="dialog">
    <div class="uvalib-message uvalib-message--error" role="alert" id="cite-errors" hidden></div>
    <label for="cite-email">Email <span class="uvalib-required">(required)</span></label>
    <input
      class="uvalib-input"
      id="cite-email"
      name="email"
      type="email"
      required
      autofocus
      aria-describedby="cite-email-help"
    />
    <span class="uvalib-help" id="cite-email-help">We send the citation to this address only.</span>
    <button class="uvalib-button" value="send">Send</button>
    <button class="uvalib-button uvalib-button--secondary" value="cancel" formnovalidate>
      Cancel
    </button>
  </form>
</uvalib-dialog>

<script type="module">
  const dialog = document.querySelector('#email-cite');
  dialog.addEventListener('uvalib-dialog-close', (e) => {
    if (e.detail.returnValue === 'send') {
      /* send it */
    }
  });
  // From script (after a sign-in check, say): focus returns to what had focus.
  // dialog.show();  dialog.close('cancel');
</script>
```

- **Opening.** A `<button type="button" data-uvalib-dialog="<id>">` anywhere in the document opens the dialog with that id: one delegated listener, so buttons a framework renders later work too (also inside another component's shadow root). Where the browser has invoker commands, `<button commandfor="<id>" command="--show-modal">` works too; the built-in `show-modal` command only applies to a real `<dialog>`, so a custom element needs the `--show-modal` custom command (`--close` closes it). Keep `data-uvalib-dialog` for browsers without invokers; no polyfill is needed. From script: `show()`, `close(returnValue?)`, or set `open` (it reflects, so `<uvalib-dialog open>` and a framework's `:open` binding work).
- **Focus.** On open, focus moves to the content's `[autofocus]` element if there is one (a form dialog: put `autofocus` on the first field), else to the heading (`tabindex="-1"`), so a screen reader starts at the top and long content opens at its start (the APG's advice for content dialogs). On every close, whichever way (Close, Escape, the backdrop, Cancel, a form submit, `close()`, the element being removed), focus returns to the element that opened it; if that element is gone, to `return-focus` (a selector, or an element set as the property). Virgo's dialogs sent focus to the top of the page instead.
- **Modal.** `showModal()` makes the rest of the page inert, `<site-page>`'s shadow header, skip link and alerts included: Tab and a screen reader's virtual cursor stay in the dialog with no trap script, and nothing else needs `inert` or `aria-hidden`.
- **Dismissal.** Escape always closes it (if a control inside uses Escape itself, such as a combobox, it must stop the key while it handles it). A click on the backdrop closes it (`closedby="any"`; in Safari, which lacks `closedby`, the same check in script), but a press that starts inside and ends on the backdrop (selecting text, a drag) does not. `persistent` keeps the backdrop from closing it, for a form that would lose typed text; Escape and Close still work.
- **Forms.** A `<form method="dialog">` (or a submitter with `formmethod="dialog"`) closes it on submit with the submitter's `value` as `returnValue`, after the browser's own validation; give Cancel `formnovalidate`. A `<button data-uvalib-dialog-close="cancel">` closes it without submitting. Other forms submit as usual (call `close()` yourself when done). `uvalib-dialog-close` has `detail.returnValue` and `detail.reason` (`close-button`, `button`, `escape`, `backdrop`, `form`, `api` or `removed`); `uvalib-dialog-open` has `detail.reason` (`button` or `api`).
- **Required and help text.** Say "required" in words (`<span class="uvalib-required">(required)</span>` in the label, plus `required` on the field), never with colour or an asterisk alone. Help text is `.uvalib-help`, tied to its field with `aria-describedby`. Both are in `base.css` in the muted text colour, 7:1 or more in light and dark (WCAG AAA): Virgo's grey failed contrast.
- **Errors.** Never only red outlines. On a failed submit, fill an error summary at the top of the form, `<div class="uvalib-message uvalib-message--error" role="alert">`, that starts with “Error:” and lists each problem as a link to its field; set `aria-invalid="true"` on each bad field and put its own message next to it, tied with `aria-describedby`. Then move focus to the first bad field. Clear it all when the field is fixed.
- **Status messages.** A "Copied" or "Sent" confirmation inside the dialog is a `<div class="uvalib-message uvalib-message--success" role="status">` that is in the dialog from the start and filled when it happens (text 7:1 or more in light and dark), not a toast: Virgo's copy toast failed contrast and disappeared before it could be read. Keep focus where it was.
- **Links.** A link that opens a new tab or window says so in its text (“(opens in a new tab)”); better, open it in the same tab.
- **Sizes.** `size="small"` (30rem), `medium` (the default, 40rem) or `large` (60rem) at most; `--uvalib-dialog-width` sets another width. On phones it is the viewport less 16px on each side, never taller than the viewport less 32px; the content scrolls inside it and the heading and Close stay in view (320px reflow).
- **Content stays yours.** In shadow DOM the children are slotted, never moved: ids, `getElementById`, the page's CSS and listeners, and framework-rendered content keep working (use the default shadow mode with Vue, React and the like). With `no-shadow-dom` they are moved into the dialog element, in the same document. `description` (or a `slot="description"` child) is shown under the heading and set as `aria-describedby`; use it only for a short sentence.
- **Look.** It fades in (no motion with reduced motion); in forced colors it keeps a 2px system-colour edge. Style it with `::part(dialog)`, `header`, `heading`, `close`, `description` and `body`, and `:state(open)`.
- **Before the script loads.** `base.css` hides `uvalib-dialog:not(:defined)`, so the content never shows in the page; once defined, a closed dialog renders nothing.
- **Analytics.** `['uvalib-dialog', 'open', '<label>']` when a visitor's button opens it and `['uvalib-dialog', 'close', '<label>']` when the visitor closes it; nothing for `show()`, `close()` or `open` from script, and never the content or what was typed.

## Confirm

`<uvalib-confirm>` is a review-and-confirm panel for an action that matters: booking a room, reserving equipment, registering for an event, placing, renewing or cancelling a hold. It shows what will happen, the rules that apply, and Confirm and Cancel; then a busy state while the app does it, and the outcome: done, failed (with the reason), or “may have gone through” when the system did not answer in time (with what to check). The app does the action; the panel only presents it. Entry: `uvalib-confirm.js` on the CDN, `@uvalib/web-components/uvalib-confirm.js` on npm (it loads `<uvalib-dialog>` for the modal case). See the [Confirm](https://uvalib.github.io/reusable-web-library/#confirm) example.

```html
<script
  type="module"
  src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-confirm.js"
></script>
<uvalib-confirm id="book" heading="Book this room">
  <span slot="item">Group study room 301</span>
  <span slot="place">Clemons Library, third floor</span>
  <time slot="time" datetime="2026-12-14T14:00">Monday 14 December, 2–3 pm</time>
  <span slot="for">Jane Doe</span>
  <ul slot="rules">
    <li>Cancel by noon if you cannot come.</li>
  </ul>
  <p slot="unknown">
    <a href="https://www.library.virginia.edu/my-account">Check your bookings</a>
  </p>
</uvalib-confirm>
<script type="module">
  const panel = document.querySelector('#book');
  panel.addEventListener('uvalib-confirm', async () => {
    // state is already "busy": a second press does nothing.
    try {
      const r = await bookRoom({ timeout: 15000 });
      panel.message = `Booking reference ${r.id}.`;
      panel.state = 'done';
    } catch (err) {
      panel.message = err.timedOut ? '' : err.reason;
      panel.state = err.timedOut ? 'unknown' : 'failed';
    }
  });
</script>
```

- **Summary.** `item`, `place`, `time` and `for` are shown as a list of terms (“What”, “Where”, “When”, “For”; `item-label`, `place-label`, `time-label`, `for-label`), stacked on a narrow panel and side by side from 28rem; empty ones are left out. Any other markup goes in the default slot, under the list; `slot="rules"` holds the rules or obligations, before the buttons. `heading` (“Review and confirm”) is an `<h2>` unless `heading-level` says otherwise.
- **The app drives it with events and `state`.** Confirm sets `state="busy"` at once and fires `uvalib-confirm` (`detail: { attempt, retry }`; with `items`, also `ids`: see [Confirming several items](#confirming-several-items)); do the action and set `state` to `done`, `failed` or `unknown`, with `message` (plain text) for the confirmation, the reason, or what to check. Cancel the event to go back. Events, not an async callback: they work from any framework or none, an MCP App can relay them across its frame (a promise cannot cross it), the app owns its timeouts (only it knows an answer is `unknown`), and a panel rebuilt from saved data can be put straight into its outcome. Nothing is announced on the first render.
- **Buttons.** Confirm and Cancel; both inert while busy (focusable, `aria-disabled`), so Confirm cannot be pressed twice; Try again and Cancel after a failure; Close after done or unknown (trying again then could do it twice). Labels: `confirm-label`, `cancel-label`, `retry-label`, `close-label`, `busy-label` (“Working…”).
- **Outcome.** A `.uvalib-message` box (success, error, warning) whose text is 7:1 or more on its background in light and dark (WCAG AAA), that says what happened in words: `done-label` (“Done.”), `failed-label` (“That did not go through.”) or `unknown-label` (“We could not tell whether that went through.”), then `message` (or, for unknown, `unknown-hint`, “Check before you try again, so it is not done twice.”), then the `done`, `failed` or `unknown` slot (a link to My Account, say).
- **Focus and announcements.** `show(opener)` shows the panel and focuses its heading; Cancel and Close fire `uvalib-confirm-cancel` and `uvalib-confirm-close` (`detail: { reason }`) and, unless you cancel those, hide it and return focus to the opener (or `return-focus`). Busy is announced politely. An outcome that arrives while focus is in the panel moves focus to the outcome (read there; a stray Enter cannot press Close), except failed, which keeps focus on Try again and is announced assertively. With focus elsewhere, done is announced politely and failed and unknown assertively, even when the panel is hidden.
- **In an MCP App**, show it inline, and when a newer view supersedes this one set `inert` on the old view's root: an inert panel cannot be confirmed or cancelled (pointer, keyboard or a scripted `click()`), fires nothing and announces nothing, even if the app still sets `state`. See [Inside an MCP App](#inside-an-mcp-app-sandboxed-frames).
- **Not for a plain yes or no.** In an MCP App, a simple confirmation belongs in MCP elicitation (no UI code, in any host that supports it). Use this panel for a rich review: what, where, when, for whom, the rules, and an outcome the visitor has to see. Relay `uvalib-confirm` with `app.callServerTool`, then set `state` (and `app.sendMessage` when the conversation should go on): see [Inside an MCP App](#inside-an-mcp-app-sandboxed-frames).
- **Modal.** `modal` shows the same panel in a `<uvalib-dialog>` named by the heading (`show(opener)`, `hide()`, `open`); Escape and the backdrop act as Cancel or Close. While busy the backdrop does nothing and Escape only hides it: the action goes on and its outcome is still announced. Inline (the default) suits an MCP App, whose frame grows with its content; a modal is clipped to the frame.
- **Analytics:** `confirm`, `retry` and `cancel`, never the heading, summary or message.

### Confirming several items

Set `items` (a property) and the same panel confirms several items at once, with a result for each: renew three loans, cancel two holds. Without `items` nothing changes.

```html
<uvalib-confirm
  id="renew"
  heading="Renew {count}"
  noun="book"
  confirm-label="Renew"
  retry="failed"
  result-done-label="Renewed."
  result-failed-label="Not renewed."
  done-count-label="{count} renewed"
  failed-count-label="{count} could not be renewed"
>
  <!-- An item's status line can be an element of yours, in the slot its statusSlot names. -->
  <span slot="loan-l3">Overdue since 1 December</span>
</uvalib-confirm>
<script type="module">
  const panel = document.querySelector('#renew');
  panel.items = [
    { id: 'l1', title: 'The Lost World', detail: 'Arthur Conan Doyle', status: 'Due 2 January' },
    { id: 'l2', title: 'Middlemarch', detail: 'George Eliot', status: 'Due 4 January' },
    { id: 'l3', title: 'Beloved', detail: 'Toni Morrison', statusSlot: 'loan-l3' },
  ];
  panel.addEventListener('uvalib-confirm', async (e) => {
    // e.detail.ids: the items left (or, on Try again, those that failed); state is already "busy".
    try {
      const answers = await renewLoans(e.detail.ids, { timeout: 15000 });
      // A new object, with a new object per result: { id: { status, message } }.
      panel.results = { ...panel.results, ...answers };
    } catch {
      panel.state = 'unknown'; // the ids without a result: may have gone through
    }
  });
</script>
```

- **Items.** `{ id, title, detail?, status?, statusSlot? }`, plain text only: the title, a short secondary line (`detail`) and a status line, as text (`status`) or as your own element (`statusSlot` names the slot your child uses, e.g. a `<uvalib-loan-status>`; keep the default shadow mode when a framework renders that child). Each id once (a repeat is left out, with a warning). Vue: `:items.prop` and `:results.prop`.
- **The count.** `{count}` in `heading`, `confirm-label` and `retry-label` becomes “3 books” (`noun`, default “item”; `noun-plural`, default the noun and “s”): “Renew 3 books”. Confirm always names the count: without `{count}` in its label the count is added (“Confirm 3 items”). Both follow removals.
- **Remove.** Each item has a 44px Remove button named “Remove <title>” (`remove-label`) until Confirm, and again after `failed` or `unknown` on the items not done (drop a recalled book, then try the rest again; done items have none). It fires `uvalib-confirm-remove` (`detail: { id, remaining }`, cancelable); the panel hides the item, moves focus to the next Remove (else the previous one), and announces “Removed Middlemarch. 2 books left.” (`removed-label`, `left-label`). With none left before Confirm it shows and announces “Nothing left to confirm.” (`empty-label`), Confirm cannot be pressed, and focus goes to Cancel (inside the dialog when modal). After an outcome it announces “Removed Middlemarch. 1 book to try again.” (`retry-left-label`), never the summary again; Try again then counts only those left. Removing the last item to try again leaves Close only, with focus on it. The panel never writes `items`: keep your own list in step with the event; a new array shows every item in it again. Do not add items while it is busy: only the ids sent are waited for.
- If the server skips some items, replace `panel.items` with the remaining items while busy. The panel stops waiting for skipped IDs and excludes them from retries and result counts.
- **Confirm** sets `busy` and fires `uvalib-confirm` with `detail: { attempt, retry, ids }`.
- **Results.** Set `results` to `{ [id]: { status: 'done' | 'failed' | 'unknown', message } }`; each shows under its item as it arrives, in words with an icon (a tick, a cross, a question mark; never colour alone): `result-done-label` (“Done.”), `result-failed-label` (“Not done.”, with your reason in `message`), `result-unknown-label` (“May have gone through.”). After Confirm or Try again, a result already in `results` for an id sent does not count: give each fresh result a new object. A result whose `status` is none of these counts as unknown. When every id sent has one, the panel sets `state`: any failed, `failed`; else any unknown, `unknown`; else `done`. Setting an outcome `state` yourself (the call failed or timed out) gives the ids without a result that status, and your state stands.
- **Summary.** The outcome box leads with “2 renewed, 1 could not be renewed.” (`done-count-label`, `failed-count-label`, `unknown-count-label`, each with `{count}`, the parts over 0), then `message` (or, for unknown, `unknown-hint`) and the outcome slot. It is announced once, politely, in every outcome (single mode announces failed and unknown assertively); focus moves as in single mode (to the box after done or unknown when focus was in the panel; failed keeps it on Try again, unless nothing is left to try again: see `retry="failed"`).
- **Try again** (after `failed` or `unknown`) sends only the ids not done and not removed, with `retry: true`; the done ones stay shown as done. The second button is then Close (`uvalib-confirm-close`) when something may have gone through (an item done or unknown), else Cancel; after `done` only Close remains.
- **Not safe to repeat: `retry="failed"`.** For renewals, holds, bookings and payments, an `unknown` item may already have happened, and sending it again could do it twice (a second renewal used up). With `retry="failed"` Try again sends only the items whose result is `failed` (not removed); an item without a result has the panel's outcome state (after you set `state = 'unknown'`, those items are not resent). `retry="all"`, the default, is the behaviour above; any other value counts as `all`, with a warning. A result's own `retry` boolean decides for that item whichever the attribute: `{ status: 'failed', retry: false, message: 'Renewal limit reached.' }` is never resent, and `{ status: 'unknown', retry: true }` is (you know it is safe). A done item is never resent. Try again's `{count}` counts only what it sends. While Try again is offered, an unknown item left out of it says “May have gone through. Check before trying again.” (`result-unknown-label`, then its `message` or `result-unknown-hint`). When nothing is left to try again (every item done or left out), Close replaces Try again, focus moves to the outcome when it was in the panel (even after `failed`), and if an item may have gone through the summary ends “Check what went through before trying again.” (`no-retry-label`, in place of `unknown-hint`): “1 renewed, 2 not known. Check what went through before trying again.”, read or announced once. Removing the last item that failed says it then: “Removed Middlemarch. Check what went through before trying again.” Items left out can still be removed. Set `retry` before Confirm. `detail`, analytics (the retry count is what is sent) and everything without the attribute are unchanged. Single mode needs nothing: it never offers Try again after `unknown` (only Close), and `retry` changes nothing there.
- **Analytics:** counts only: `['uvalib-confirm', 'confirm', 'items', 3]`, `['uvalib-confirm', 'retry', 'items', 1]`, and once the results are in, `['uvalib-confirm', 'results', 'done' | 'failed' | 'unknown', count]` for each count over 0. Never titles or ids; removals are not reported.

## Results, badges and tags

For search pages, Virgo-like result lists and digital collections: badges and labels, a toolbar above the results, a results count that screen readers hear, keyword lists, an empty state and loading placeholders. The classes are in `base.css` (no script); `<uvalib-tag-list>` and `<uvalib-results-count>` are elements with their own entries (`uvalib-tag-list.js`, `uvalib-results-count.js`; npm `@uvalib/web-components/uvalib-tag-list.js`, `…/uvalib-results-count.js`). See the [Results toolbar & badges](https://uvalib.github.io/reusable-web-library/#results-toolbar) example.

### Badges

```html
<span class="uvalib-badge">Plain</span>
<span class="uvalib-badge uvalib-badge--category">Faculty &amp; Staff Portraits</span>
<span class="uvalib-badge uvalib-badge--status uvalib-badge--success">Done</span>
<span class="uvalib-badge uvalib-badge--status uvalib-badge--warning">Processing</span>
<span class="uvalib-badge uvalib-badge--status uvalib-badge--danger">Failed</span>
<span class="uvalib-badge uvalib-badge--status uvalib-badge--info">Largest</span>
<span class="uvalib-badge uvalib-badge--new">New</span>
<span class="uvalib-badge uvalib-badge--body">At body size</span>

<!-- A count over an image: the wrapper positions it at the top-left corner. -->
<div class="uvalib-media">
  <img src="rotunda.jpg" alt="The Rotunda in snow" width="600" height="400" />
  <span class="uvalib-badge uvalib-badge--count">13 photos</span>
</div>
<!-- Several: wrap them. -->
<div class="uvalib-media">
  <img src="lawn.jpg" alt="The Lawn" width="600" height="400" />
  <div class="uvalib-media__badges">
    <span class="uvalib-badge uvalib-badge--count">51 events · 10,700 photos</span>
    <span class="uvalib-badge uvalib-badge--new">New</span>
  </div>
</div>

<!-- A decorative icon before the word (the word carries the meaning). -->
<span class="uvalib-badge uvalib-badge--status uvalib-badge--success">
  <svg aria-hidden="true" viewBox="0 0 16 16">
    <path d="M2 8l4 4 8-8" fill="none" stroke="currentColor" stroke-width="2" />
  </svg>
  Done
</span>
```

- **Sizes:** small text (0.875rem) by default, the card chip's size; `--body` is body size.
- **`--category`** is the `<uvalib-card>` chip exactly (`--uva-blue-alt-300` with `--uva-blue-alt-dark` text, 6.13:1, in both schemes). **`--count`** is for media: near-black at 82% with white text, at least 11:1 over any picture (AAA). **`--status`** with `--success`, `--warning`, `--danger` or `--info` reads the alert role tokens (and `--uva-color-status-success-*`): text 7:1 or more in light and dark. **`--new`** is the accent (brand blue, AAA). The plain badge is neutral grey (AAA).
- **Never colour alone:** a status badge always says its state in words; an icon is decorative (`aria-hidden="true"`). In forced colors every badge keeps an outline.
- **On cards and links:** a badge inside a link is part of its name, so keep it short and meaningful (“13 photos”), or put it outside the link. Inside `<uvalib-card>`, use `slot="badge"` and `slot="chip"` instead.
- **Availability:** `--on-shelf` and `--online` (the success colours), `--reading-room` (info: on the shelf in Special Collections, for the reading room) and `--unavailable` (warning: checked out, missing, or to request) are the status badge under the item's state; `availabilityStatus()` in `catalog.js` picks one from a record (see [Catalog records](#catalog-records-catalogjs)). The words say the state: “On shelf” and “Available online” share a colour.

### Catalog records (`catalog.js`)

Pure helpers for showing library catalog records (Virgo, and catalog views in MCP Apps) the same way everywhere: each person once, MARC title punctuation tidied, availability as a badge, and where an item is on the library floor plans, and the answer in a sentence. No element, no Lit, no requests, no imports (not even the floor plans' data: give `answerSentence` the library); under 3.5 kB gzipped. Their own entry, not in the package root: `catalog.js` on the CDN (`https://unpkg.internal.lib.virginia.edu/web-components/v1/catalog.js`), `@uvalib/web-components/catalog.js` on npm. Contributed by the Library's MCP server team (uvalib/mcp-server), from their item-details App, with their tests.

```js
import {
  answerSentence,
  availabilityStatus,
  extraCredits,
  floorPhrase,
  floorplanFor,
  tidyTitle,
  uniqueAuthors,
} from '@uvalib/web-components/catalog.js';

const record = {
  title: 'George Orwell : 1984 /',
  authors: ['Lange, Bernd-Peter'],
  author: 'Lange, Bernd-Peter; Bernd-Peter Lange.',
  responsibility: 'Bernd-Peter Lange.',
  availability: 'On shelf',
  library: 'Clemons',
};
title.textContent = tidyTitle(record.title); // "George Orwell: 1984"
uniqueAuthors(record); // ["Lange, Bernd-Peter"]
extraCredits(record); // "": the statement only repeats the author
const { label, className } = availabilityStatus(record);
badge.className = className; // "uvalib-badge uvalib-badge--status uvalib-badge--on-shelf"
badge.textContent = label; // "On shelf"
badge.hidden = !label;
```

- **`tidyTitle(title)`**: single spaces, no space before `:` `;` `,`, and no trailing separator after a space (`" /"`, `" :"`, `" ;"`, `" ,"`, `" ="`); a slash inside a title or a URL is kept. For display only: cite and search with the record's own form.
- **`uniqueAuthors({ authors, author, responsibility })`**: each person once, in order, as display names: the named list (`authors`) first, then other names in the joined field (`author`, `"A; B"`). Inverted and direct order, life dates and trailing punctuation are the same person (“Jefferson, Thomas, 1743-1826” and “Thomas Jefferson”); a period after an initial or abbreviation stays (“Rowling, J. K.”, “King, Martin Luther, Jr.”); two inverted forms with the same words (“Li, Wei”, “Wei, Li”) stay two people. The same name with different dates is two people (Dumas, 1802-1870 and 1824-1895), and a form without dates is then left out, as it cannot say which. The statement of responsibility is a phrase, not a name: it is taken out of the joined field where it stands as a whole part. The first form of each person is returned.
- **`extraCredits(record)`**: the statement of responsibility when it adds a name (“Ann Smith ; translated by Jane Doe.”), else `''`. Show it as, for example, “Credits”.
- **`availabilityStatus({ availability, status?, library?, location? })`**: `{ state, tone, label, className }`. `state` is `on-shelf`, `online`, `reading-room`, `unavailable` or `unknown`; checked out, missing, lost, “not currently” and Virgo's `Request` in the record's own words win; then a `location` that says “Checked out”, which is about a physical copy: it makes a physical availability (“On shelf”, “Ask at desk”) `unavailable`, but an item whose `availability` is `Online` (or whose `status` says “Available online”) stays `online`; then the Special Collections reading room (said in the status, or an item on the shelf whose library or location is Special Collections), then on the shelf, then online. `label` is the record's own words from the field that, on its own, says the state (`status`, else `availability`; each field is read on its own, and a negation such as “No online access” is not online), so a badge never says “Ask at desk” or “Available online” for another state; otherwise the state in words (“Special Collections, reading room use”, “Checked out”), so the words never contradict the colour. Virgo's bare `Request` is not shown as it is, since patrons read it as missing: it is “By Request”, as in Virgo, or “Checked out” when the `location` says so; a `status` of “By Request” is shown as written. `''` when the record says nothing (show no badge). `tone` (`success`, `info`, `warning` or `''`) also fits a `{ label, tone }` badge of `<uvalib-tree>`. Always set the words: the colour only repeats them.
- **`floorplanFor({ library, location, callNumber })`**: one item's holding (its own library and shelf location, not a record's lists) as `{ slug, collection, callNumber, floor }` for `<uvalib-floorplan>` (`library="<slug>"` or `floorplans/<slug>.js`, `call-number-collection`, `call-number`, `floor`), or `null` when no plan shows it: a library without a plan (Law, Health Sciences, Darden, Ivy, JAG School, UVA Library, Kluge-Ruhe, Mountain Lake, Blandy, Bjoring…), a location that is not a shelf in the building (“By Request”, “Request from Ivy”, “Internet materials”, “Online”, “Missing”, “In Process”, “Item is on order”, “Item being cataloged”, “Item in transit”, the bindery, repairs, the Annex, “Interlibrary Lending”, “On Hold for a Library Patron”), or a location in another library. Virgo's libraries (its `library` values, checked 2026-12-14):

  | Virgo library                       | `slug`           |
  | ----------------------------------- | ---------------- |
  | Shannon (and the old name Alderman) | `shannon`        |
  | Clemons                             | `clemons`        |
  | Brown Science and Engineering       | `brown`          |
  | Fine Arts                           | `fine-arts`      |
  | Music                               | `music`          |
  | Special Collections                 | `harrison-small` |

  Only Shannon's stacks have call-number ranges in LibCal, so only there is `callNumber` kept (elsewhere it is `''`: the plan opens the building, and a call number alone would put `ML410` or `N6537` on Shannon's third floor). Shannon's shelf locations, after Virgo's “Nth Floor” (which gives `floor`: `first-floor` … `fifth-floor`):

  | Virgo location                                                        | `collection` (LibCal)                      |
  | --------------------------------------------------------------------- | ------------------------------------------ |
  | 1st/3rd/4th/5th Floor Stacks, Stacks, Shannon Stacks, Alderman Stacks | `''` (the general stacks)                  |
  | 1st Floor Documents, 1st Floor Government Documents - …               | Government Documents                       |
  | 3rd Floor Graphic Novels                                              | Graphic Novels                             |
  | 3rd Floor Graphic Novels - Oversize                                   | Graphic Novels Oversize                    |
  | 4th Floor Reference Room - Periodicals                                | Current Periodicals                        |
  | 4th Floor Reference Room - Reference                                  | Reference                                  |
  | 4th Floor Reference Room - UVA and Local History                      | UVA, Local, and Virginia History Reference |
  | Tibetan Collection (and Oversized Materials)                          | Tibetan Stacks                             |
  | Staff Picks Shelf                                                     | Staff Picks                                |
  | New Books Shelf, Shannon New Books Shelf                              | New Books                                  |

  The general stacks are `''`, not “Stacks”: the floorplan's default rule skips special collections and A–Z ranges, and an explicit “Stacks” would match LibCal's A–Z “Stacks” range on the UVA Reference shelf for every call number. Any other Shannon location (“2nd Floor Weinstein Room”, “5th Floor Balcony”, “Popular Books”, a desk), or none, opens the building and its floor with `callNumber` `''`, so the plan never finds the item on another shelf. A note in brackets, such as “(CHECKED OUT)”, is ignored; whether the item is on the shelf is `availabilityStatus`'s to say. Shannon's fifth floor stacks are in LibCal's ranges but not on its map yet: the plan opens the fifth floor and says so (`not-mapped`).

- **`answerSentence(directory, detail)`**: the answer in a sentence, the one `<uvalib-floorplan>` shows and puts in `uvalib-floorplan-call-number`'s `detail.sentence`, so an App without the component says the same. `directory` is the library (its directory, `floorplans/<slug>/directory.js`, is enough); `detail` is the event's detail, or `{ callNumber, status, floorId, stack }` from `locateCallNumber()`, or `{ locationId }` for a place. Every status has one (`found`, `not-mapped`, `not-found`, `invalid`; the wording is in [Floorplan](#floorplan-uvalib-floorplan)'s “Call numbers”); `not-found` and `invalid` say which desk to ask at: the library's `askAt`, else the service desk on the entrance floor, else any.

  ```js
  import shannon from '@uvalib/web-components/floorplans/shannon/directory.js';
  answerSentence(shannon, { callNumber: 'B105 .A1', status: 'not-found' });
  // "The floor plans don't show where B105 .A1 is shelved. Ask at the service and information desk on the fourth floor of Shannon Library."
  ```

- **`floorPhrase(floor)`**: a floor in a sentence, from its `shortName`: “the fourth floor”, “the mezzanine”, “the second floor (Georges Student Center)”; else its `label` as it is.
- Values are read as text and never parsed as HTML; set them with `textContent`. Missing fields, `null` and other types are ignored (a number is its digits).

### Results toolbar

```html
<div class="uvalib-toolbar">
  <div class="uvalib-toolbar__field uvalib-toolbar__field--grow">
    <label for="filter">Filter shoots</label>
    <input class="uvalib-input" id="filter" type="search" />
  </div>
  <div class="uvalib-toolbar__field">
    <label for="category">Category</label>
    <select class="uvalib-input" id="category">
      <option value="">All categories</option>
      <option>Faculty &amp; Staff Portraits</option>
    </select>
  </div>
  <div class="uvalib-toolbar__group" role="group" aria-label="Decade">
    <button class="uvalib-button uvalib-button--small" type="button" aria-pressed="false">
      2000s
    </button>
    <button class="uvalib-button uvalib-button--small" type="button" aria-pressed="true">
      2010s
    </button>
  </div>
  <uvalib-results-count
    class="uvalib-toolbar__summary"
    shown="48"
    total="3694"
    noun="shoots"
    singular="shoot"
  ></uvalib-results-count>
</div>
```

- **`.uvalib-toolbar`** is a wrapping row with consistent gaps (0.75rem by 1rem), controls aligned on their bottom edge. **`__field`** stacks a label over its control (keep the visible `<label>`); **`__field--grow`** (or a `.uvalib-search-form` in the toolbar) takes the spare width. **`__group`** holds a chip group (`.uvalib-button` toggles with `aria-pressed`; give the group a name with `role="group"` and `aria-label`). **`__summary`** sits at the end in muted text (AAA). When the toolbar itself is 30em wide or narrower (480px at 16px; a phone, a 250px sidebar or a drawer) every item takes the full width, in source order: it is a CSS size container (`uvalib-toolbar`), so it follows its own width, not the viewport's. In a shrink-to-fit box (a flex item with no basis), give it a width.
- **`<uvalib-results-count>`** writes “Showing 48 of 3,694 shoots” (“Showing all 12 shoots”, “Showing 1 shoot”, “No shoots” for a total or a shown of 0) from `shown`, `total`, `noun` and `singular`, and keeps it in sync at once; a missing or blank `shown` / `total` is unset, not 0. A hidden polite live region announces it once the text has not changed for a second (`announce-delay`), then clears itself after five seconds. The first render is never announced, but when it had no count yet (results still loading), the first count that arrives is. A count that comes back after a different one (a new search with as many results) is announced again. Update `shown` / `total` from your script after each filter change, and leave them unset while loading rather than setting 0. `<bento-box>` and `<uvalib-pagefind-search>` announce their own counts, so do not add one beside them.

```js
const count = document.querySelector('uvalib-results-count');
filter.addEventListener('input', () => {
  const hits = shoots.filter((s) => s.title.toLowerCase().includes(filter.value.toLowerCase()));
  render(hits.slice(0, 48));
  count.shown = Math.min(hits.length, 48);
  count.total = hits.length;
});
```

### Results list

For long result sets (hundreds or thousands of rows that re-render as the visitor types), plain list rows from `base.css` are much lighter than a `<uvalib-card>` per result: no element per row, no script. See the [Results list](https://uvalib.github.io/reusable-web-library/#results-list) example.

```html
<h2>1999</h2>
<ul class="uvalib-result-list">
  <li class="uvalib-result">
    <p class="uvalib-result__meta">
      <span class="uvalib-badge uvalib-badge--category">March 12, 1999</span>
      <span>14 pages</span>
    </p>
    <h3 class="uvalib-result__title"><a href="/minutes/1999-03-12">Meeting of the Board</a></h3>
    <p class="uvalib-result__snippet">
      The board approved the <mark>library</mark> renovation budget …
    </p>
    <div class="uvalib-result__actions">
      <a
        class="uvalib-button uvalib-button--secondary uvalib-button--small"
        href="/minutes/1999-03-12.pdf"
      >
        PDF<span class="uvalib-visually-hidden"> of Meeting of the Board, March 12, 1999</span>
      </a>
    </div>
  </li>
</ul>

<!-- Loading: a skeleton row the size of a row, hidden from assistive technology. -->
<ul class="uvalib-result-list" aria-hidden="true">
  <li class="uvalib-result">
    <span class="uvalib-result__meta"
      ><span class="uvalib-skeleton-text" style="inline-size: 8rem"></span
    ></span>
    <span class="uvalib-result__title"><span class="uvalib-skeleton-text"></span></span>
    <span class="uvalib-result__snippet"
      ><span class="uvalib-skeleton-text"></span><span class="uvalib-skeleton-text"></span
    ></span>
  </li>
</ul>
```

- **`.uvalib-result-list`** is a `<ul>` without bullets; **`.uvalib-result`** a row, separated by a rule. In a row: **`__meta`** (badges, a date, a format, in small muted text), **`__title`** (the row's one link: on a heading holding the `<a>`, or on the `<a>` itself; only as wide as its text), **`__snippet`** and **`__actions`** (secondary actions, at the end of the row when the list is wide and below the text, wrapping, when the list itself is 40em wide or narrower: the list is a CSS size container, `uvalib-result-list`, so a list in a sidebar or a drawer gets the narrow layout as a phone does; in a shrink-to-fit box, give it a width). Put meta, title and snippet first, actions last. Keep one link per row and give each action a unique name (a visually hidden “of <title>, <date>”).
- **Highlights:** a `<mark>` in `__snippet` is bold on `--uva-color-highlight` with `--uva-color-on-highlight` text (9.5:1 light, 7.6:1 dark), and the system Highlight colours in forced colors: never colour alone. A `<mark>` elsewhere is left to the page.
- **Groups:** for date-sorted results, a heading and one list per group (by year, say); none for relevance order.
- **Speed:** each row has `content-visibility: auto` with `contain-intrinsic-block-size: auto 7rem`, so rows off screen are not laid out or painted until they scroll near. They stay in the DOM and the accessibility tree; find-in-page, fragment links and focus still reach them (the browser renders a row as it is found). The rows keep 0.5rem of inline padding because that property also clips painting to the row, and the focus rings need the room. Render the rows as one HTML string or a `DocumentFragment` rather than one element at a time. Under `<html data-uva-embedded>` (an MCP App whose frame follows its content) every row is rendered (`content-visibility: visible`): there is nothing off screen once the frame is sized, and skipped rows would make the content's height depend on the frame's.
- **Phones:** actions wrap below the text, and nothing scrolls sideways at 320px. Room for a button fixed in a corner (back to top, say) is the page's to leave, for example with padding below the list.
- **`hidden`** on a row hides it, for filtering in place.
- **Choosing rows (issue #69).** Put a label round a real checkbox first in a row, `<label class="uvalib-result__select">`, and the row gets a checkbox column at the start (the 44px label is the target; the row itself is not). Name each checkbox with its title: `aria-labelledby` pointing at a hidden “Select” and the title's id. A row whose box is ticked (or with `.uvalib-result--selected`) has a 4px accent bar at its start as well as the tick (a Highlight border in forced colors). Show the count above the list in **`.uvalib-selection-bar`**: a **`__count`** paragraph with `role="status"` (always in the page, so changes are read) and a Clear button. The app keeps the count and handles Clear (the checkboxes' own `change` events).

  ```html
  <div class="uvalib-selection-bar">
    <p class="uvalib-selection-bar__count" role="status">1 selected</p>
    <button class="uvalib-button uvalib-button--secondary" type="button">Clear selection</button>
  </div>
  <ul class="uvalib-result-list" role="list">
    <li class="uvalib-result">
      <label class="uvalib-result__select"
        ><input type="checkbox" value="u123" checked aria-labelledby="sel u123-title"
      /></label>
      <h3 class="uvalib-result__title">
        <a id="u123-title" href="/items/u123">Notes on the State of Virginia</a>
      </h3>
      <p class="uvalib-result__snippet">Jefferson, 1785.</p>
    </li>
  </ul>
  <span id="sel" hidden>Select</span>
  ```

### Tag lists

```html
<uvalib-tag-list label="Subjects" track-label limit="8" href-template="/search?q={tag}">
  <span>Rotunda</span>
  <span>Lawn</span>
  <a href="/collections/snow">Snow</a>
</uvalib-tag-list>
<!-- Plain text tags: no href-template and no links. -->
<uvalib-tag-list label="AI tags" hide-label>
  <span>building</span>
  <span>columns</span>
</uvalib-tag-list>
```

A labelled list (`label`, shown above it or visually hidden with `hide-label`) that wraps. Each tag is a link (an `<a href>` child, or any tag when `href-template` has `{tag}`, URL-encoded) or plain text; links are outlined pills in the link colour, plain tags the filled chip; every tag and the toggle are at least 2rem (34px) tall and wide and 0.5rem apart (WCAG 2.5.8 with room to spare; not AAA's 44px, which would make the pills button-sized), and at least 24px with `no-style`. A child's `lang` and `dir` are kept, and so is inline markup inside it (`em`, `cite`, `abbr`, `bdi`, a `span lang`…), copied element by element, never parsed as HTML; a blank `href` counts as none. `limit` shows that many and a “Show all N” button (`aria-expanded`, `aria-controls`); the rest appear in place and focus stays on the button, which then reads “Show fewer”. Apps can set `items` (`[{ label, href?, lang?, dir? }]`) instead of children, and route with the cancelable `uvalib-tag-list-navigate` event. Analytics never sends a tag's text, as tags can come from a record, a person or a machine, and by default not the label either, which a template may fill from a record: the name is `list N`, the list's place among the page's tag lists, with the tag's position as the value. Add `track-label` when the label is fixed text you wrote (“Subjects”) to send it instead (see [Analytics](#analytics)).

#### Without JavaScript (`.uvalib-tag-list`, `.uvalib-tag`)

Where the components cannot run (a CMS editor's preview pane, server-rendered markup shown before scripts load), use base.css's CSS-only tags, the no-JavaScript form of `<uvalib-tag-list>`. They have the element's look: links are outlined pills (`a.uvalib-tag[href]`), anything else is a filled chip, at least 2rem square and 0.5rem apart, with the library focus ring, the dark-mode role tokens and forced-colours outlines. Only these classes are styled; other lists and links are untouched.

```html
<h2 id="tools">Tools</h2>
<ul class="uvalib-tag-list" role="list" aria-labelledby="tools">
  <li><a class="uvalib-tag" href="/search?q=Rotunda">Rotunda</a></li>
  <li><span class="uvalib-tag">Lawn</span></li>
</ul>
```

- `role="list"` keeps the list's semantics in Safari, which drops them for a list with no bullets. Name the list (`aria-labelledby` or `aria-label`): there is no `label` without the element.
- Write a `<span>` for a tag with no URL. CSS cannot check an `href` the way the element does: an `<a>` with a blank or unsafe (`javascript:`) `href` is drawn as a link here, but as plain text once upgraded. `href-template` has no CSS form either.
- To upgrade where the element is available, wrap the same markup: `<uvalib-tag-list label="Tools">` with the `<ul class="uvalib-tag-list">` inside. The element reads each `<li>` as a tag (its `<a>` or `.uvalib-tag`, or the `<li>` itself when it holds anything else, with the `<li>`'s `lang`/`dir`), draws its own copy with the label, `limit` and analytics, and the list is no longer shown. Like the element's other children, the list is hidden for up to 2s while the script loads (no jump when it upgrades). In React or another framework that renders the list, keep the element in its default shadow mode: `no-shadow-dom` moves the children.
- HTML email: most mail clients ignore linked stylesheets, so a mail template must inline the rules; the classes are not an email kit.

### Empty and loading states

```html
<div class="uvalib-empty-state">
  <svg class="uvalib-empty-state__icon" aria-hidden="true" viewBox="0 0 24 24">
    <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2" />
    <path d="M16 16l5 5" stroke="currentColor" stroke-width="2" />
  </svg>
  <h2>No photos match “snow”</h2>
  <p>Try another word, or clear the filters.</p>
  <button class="uvalib-button uvalib-button--secondary" type="button">Clear filters</button>
</div>

<div class="results" aria-busy="true">
  <div aria-hidden="true">
    <div class="uvalib-skeleton uvalib-skeleton--media"></div>
    <p><span class="uvalib-skeleton-text"></span><span class="uvalib-skeleton-text"></span></p>
  </div>
  <p class="uvalib-visually-hidden" role="status">Loading results</p>
</div>
```

- **`.uvalib-empty-state`**: an optional decorative icon (`__icon`, `aria-hidden`), a heading at the page's next level, a sentence and one action, centred in a dashed box. When it replaces results, the results count already announces “No shoots”; it needs no live region of its own.
- **`.uvalib-skeleton`** is a box: give it a height, or `--media` for a 3:2 image. **`.uvalib-skeleton-text`** reserves exactly one line of text (the last of several is shorter). Make the placeholders the same size as what replaces them, so nothing shifts. They shimmer, except under `prefers-reduced-motion`, and are outlined in forced colors.
- **Hide them from assistive technology** (`aria-hidden="true"` on their container), mark the region `aria-busy="true"` while it loads, and say “Loading results” once in a polite status (or rely on the results count when the results arrive). Remove `aria-busy` and the placeholders together.

## Library hours

Three elements show opening hours from the library's own data, for library.virginia.edu. Each has its own entry (`site-hours-section.js`, `library-weekly-hours.js`, `library-hours-setup.js` on the CDN; `@uvalib/web-components/<tag>.js` on npm); `library-hours-setup.js` also registers `<library-weekly-hours>`.

| Element                  | Use                                                                                                                                                                                                                         |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `<site-hours-section>`   | Today's hours, as on the home page: the date, a "Today's hours" heading, a list of libraries and their hours, and a link to `/hours`. `limited` keeps the libraries with a priority placement; `place-type` keeps one type. |
| `<library-weekly-hours>` | One library's week (Sunday to Saturday) as a table, with Previous / Next week buttons: `library-slug`, `week-count`, `hide-building-hours`, `heading-level`, `refresh-every`.                                               |
| `<library-hours-setup>`  | Upgrades Drupal's placeholders on /hours: each `<div type="library-weekly-hours" …>` in its root node becomes a `<library-weekly-hours>` with the same attributes (except `type`) and children, now and when added later.   |

```html
<script
  type="module"
  src="https://unpkg.internal.lib.virginia.edu/web-components/v1/site-hours-section.js"
></script>
<site-hours-section limited no-shadow-dom no-style></site-hours-section>
```

- **Data and origin.** The library list comes from the library website's Drupal JSON:API (`/jsonapi/index/default_index?filter[type]=library&page[limit]=100`), a relative, same-origin URL with no CORS, so the elements work only on library.virginia.edu unless the endpoints are repointed. Hours come from LibCal (`cal.lib.virginia.edu`, CORS `*`) with LibCal's public widget key. The list is fetched once per page and LibCal requests are shared between elements. Each attempt times out after 10 seconds; failed or timed-out fetches are retried twice, a second apart.
- **Repointing the endpoints** (local development, tests, another origin). Both URLs are shared by every hours element: `libraries` (the JSON:API URL) and `hours` (LibCal, with `{ids}` for the calendar ids; `from` and `to` are appended). Elements already in the HTML start fetching as soon as their script defines them, so set the override **before** the define script runs:

  ```html
  <script>
    // For example a saved copy of the JSON:API response, served by your dev server.
    window.uvalibHoursEndpoints = { libraries: '/dev-data/libraries.json' };
  </script>
  <script
    type="module"
    src="https://unpkg.internal.lib.virginia.edu/web-components/v1/site-hours-section.js"
  ></script>
  ```

  It is read once, at the first fetch. Afterwards, assign the static `endpoints` of either class: `customElements.get('site-hours-section').endpoints = { libraries: '…' }` (or `LibraryWeeklyHours.endpoints` from npm) writes through to the shared URLs, and requests are cached by URL, so the change applies from each element's next load (a week change, a refresh or the next day). A JSON:API on another origin must allow CORS (library.virginia.edu's does not).

- **Dates** ("today" and the week) are always America/New_York, whatever the visitor's time zone. Today's column is marked with `class="today"` and `aria-current="date"`. The elements update when the date changes in New York; `<library-weekly-hours>` also refetches the current week every `refresh-every` ms (default 600000, 0 turns it off).
- **States.** On the first load a polite `role="status"` says "Loading hours…". Later loads keep the current rows on screen (the weekly table gets `aria-busy="true"`) until the new data lands. If the data cannot be loaded the status says "Hours are unavailable right now."; `<library-weekly-hours>` keeps its week header and adds a Retry button, and both elements retry quietly on their timers. Only user actions (the week buttons, Retry) are announced; midnight rollovers and background refreshes are silent. Read the read-only `state` (`loading`, `ready` or `error`) from script. On the first load `<library-weekly-hours>` draws its rows straight away (Building hours and each space, as soon as the library list is in) with invisible placeholder hours, so the table has its final height in the page's own font and nothing below it moves when the hours arrive. `--library-weekly-hours-min-height` can reserve space even before the library list is in (it applies while the element has a `loading` attribute), and `library-weekly-hours:not(:defined) { display: block; min-height: … }` before it upgrades. `<site-hours-section>` has `--site-hours-list-min-height` for the same purpose.
- **Harrison special case.** `<library-hours-setup>` adds `hide-building-hours` to `library-slug="harrison"`: Harrison's building calendar (LibCal 4114) is also the calendar of its own "Harrison/Small Building & Exhibitions" space, so the building row would repeat it.
- **Light DOM output** keeps the class names Drupal's CSS targets (`home-hours-block`, `hours-locations`, `weekly-hours-header-section`, `weekly-hours-body-section`, `date--mobile`, `lib-space-link`, …). `<library-weekly-hours>` keeps a few layout rules even with `no-style` (the host is `display: block`, the week header is a flex row, `[hidden]` hides), scoped to the tag in `@layer uvalib`. `headinglevelstart` is still read as an alias of `heading-level`. With neither set, the week heading's `aria-level` is one below the nearest heading before the element in the page (3 under each library's `<h2>` on /hours), or 2 when there is none, while its class stays `heading-h2`, the one the library website's CSS styles; set `heading-level` to override both. `<site-hours-section>` does not infer its level: on the home page it sits in a side column after another section's cards, where the heading before it in the page is not its parent, so it keeps its explicit default.
- **Testing a site's analytics and accessibility.** `@uvalib/web-components/testing` (npm only, for Playwright; not on the CDN) has the helpers library sites share: `stubMatomo(page, { siteId? })` (call it before `page.goto`: `…/matomo.js` gets an empty script and `…/matomo.php` a 204, so nothing reaches Matomo, and `siteId` becomes the `matomo-id` of each `<site-page>` without one), `matomoQueue(page)` (a copy of `window._paq`: the page views, site searches and events, in order), `waitForUpgrade(page, { selector?, timeout?, frame? })` (every `<site-page>`, or `selector`, defined and rendered; with `frame`, inside that iframe), `strictAxe(page, { include?, exclude?, AxeBuilder?, frame?, upgrade?, backdrop? })` (axe after `waitForUpgrade`, or with `upgrade: false` without it; `frame: 'iframe'` audits an MCP App inside its test host's frame, see [Inside an MCP App](#inside-an-mcp-app-sandboxed-frames); with it, `backdrop: 'host'` or a colour paints the test host's background behind a transparent App for the run, since axe takes a cross-origin frame's transparent page as white; with `LIGHTHOUSE_RULES` forced on and the WCAG 2.x A/AA and best-practice tags `STRICT_AXE_TAGS`; it needs the optional peer dependency `@axe-core/playwright`, loaded only when it runs) `formatViolations(violations)` (one line each), and `fakeMcpHost(page, { html, theme?, hostContext?, toolInput?, toolResult?, tools?, refuse?, holdAnswers?, holdTools?, allow?, paint?, surface?, colorScheme? })` (an MCP App in a fake host: the built App in a sandboxed iframe under an App's strict CSP, `MCP_APP_CSP`, with the MCP Apps handshake, tool input and result, `notify()` for host context changes (the host page follows them: `paint: 'styles'` paints it with the `--color-background-<surface>` it sends in `hostContext.styles`, `surface` `primary`, `secondary` or `tertiary`, in its theme, else a fixed colour per theme; `colorScheme: 'follow'` sets its `color-scheme` from the theme, default unset, so a transparent App can be checked with `backdrop: 'host'` on the colour it decided on; it also sends new tool results), `holdAnswers: true` to keep its answers to `ui/open-link` and `ui/download-file` until `release()` (a person still deciding), `holdTools: true` to keep its answers to `tools/call` until `releaseTools(answer?)` (a slow server: page on or back before the answer arrives, issue #89; `answer` replaces the `tools` one, `{ error }` for a JSON-RPC error), and `state()` listing what the App asked for: links opened, files saved (a `ui/download-file` without the spec's `contents` shape is rejected and listed in `badDownloads`), model context, tool calls and size changes; `requests` lists anything it tried to load). See [accessibility testing](skills/uvalib-web-components/reference/accessibility-testing.md) and `test/mcp-app-host.test.mjs`.

  ```js
  import { test, expect } from '@playwright/test';
  import { stubMatomo, matomoQueue, waitForUpgrade } from '@uvalib/web-components/testing';

  test('a search is one site search', async ({ page }) => {
    await stubMatomo(page, { siteId: 42 });
    await page.goto('./search/');
    await waitForUpgrade(page);
    await page.getByLabel('Search').fill('rotunda');
    await page.getByRole('button', { name: 'Search' }).click();
    await expect
      .poll(async () => (await matomoQueue(page)).filter((c) => c[0] === 'trackSiteSearch'))
      .toEqual([['trackSiteSearch', 'rotunda', 'Keyword', 4]]);
  });

  test('Do Not Track sends nothing', async ({ page }) => {
    await page.addInitScript(() =>
      Object.defineProperty(Navigator.prototype, 'doNotTrack', { get: () => '1' }),
    );
    await stubMatomo(page, { siteId: 42 });
    await page.goto('./');
    await waitForUpgrade(page);
    expect(await matomoQueue(page)).toEqual([]);
  });
  ```

- **Drupal switch.** Replace the old `…/web-components/cdn-vX.Y.Z/@uvalib/site-hours/<file>.js` script URLs with `https://unpkg.internal.lib.virginia.edu/web-components/v1/<tag>.js` (`site-hours-section.js` on the home page, `library-hours-setup.js` on /hours). The markup stays the same. `library-daily-hours` is not migrated.

## Time slots (booking)

`<uvalib-time-slots>` is a booking availability grid: rows are spaces, equipment or appointment types, columns the day's time slots, and each slot is free, unknown, taken or not available (outside opening hours, over the person's limits). The visitor chooses a run of consecutive free slots on one row, between the rules' minimum and maximum length; the element reports the choice and the app books it. It makes no requests: data comes in as properties. Made for LibCal-style space and equipment booking, including MCP Apps (a sandboxed frame 320–700px wide). Entry: `uvalib-time-slots.js` on the CDN, `@uvalib/web-components/uvalib-time-slots.js` on npm. See the [Time slots](https://uvalib.github.io/reusable-web-library/#time-slots) example.

For browsing a single day, use `readonly` (JavaScript `readOnly`) to disable selection and group consecutive free slots in list view. Free times have an open circle. The key shows the day's states and includes Selected when booking is enabled. Add `compact` when the host already explains Eastern Time and how to select a range.

For comparing several days, set `view="summary"` on the same element and supply the same `items` and `rules`. A table compares spaces by day. Below 35rem, Left/Right, Home and End switch day tabs. Days with only unavailable slots are summarized above the results. Set `summaryDates` to an array of New York dates (`YYYY-MM-DD`) to include days with no records. Unknown times stay distinct from booked times. The cancelable `uvalib-availability-select` event requests details without selecting a booking.

```js
overview.addEventListener('uvalib-availability-select', (event) => {
  if (event.defaultPrevented) return;
  const { itemId, date } = event.detail;
  details.rules = overview.rules;
  details.items = overview.items.filter((item) => item.id === itemId);
  details.date = date;
  details.hidden = false;
});
```

An asynchronous host can intercept `uvalib-time-slots-before-day` for either a day button or Page Up/Down. Its detail contains the proposed `date`, `direction` and `available`. Call `preventDefault()` before awaiting the request to keep the current day, selection and focus. On failure, announce the error and let the visitor retry. On success set `items` and `date` together. Ignore stale responses. Without cancellation the usual synchronous navigation and `uvalib-time-slots-day` event continue unchanged.

```html
<script
  type="module"
  src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-time-slots.js"
></script>

<uvalib-time-slots id="rooms" label="Study room availability" item-label="Room"></uvalib-time-slots>
<script type="module">
  const rooms = document.querySelector('#rooms');
  rooms.rules = { slotMinutes: 30, minMinutes: 60, maxMinutes: 180 };
  rooms.items = [
    {
      id: 'room-314',
      name: 'Room 314',
      details: 'Seats 6, screen',
      slots: [
        { start: '2026-12-14T09:00:00-05:00', status: 'taken' },
        { start: '2026-12-14T09:30:00-05:00', status: 'free' },
        { start: '2026-12-14T10:00', status: 'free' }, // no offset: New York time
        { start: '2026-12-14T21:00', status: 'not-allowed', reason: 'outside opening hours' },
      ],
    },
  ];
  rooms.addEventListener('change', (e) => {
    // { itemId, start, end, minutes }, start and end with New York's offset; or null.
    console.log(e.detail.selection);
  });
</script>
```

### Free windows and review

When a service reports only free intervals, use the optional `time-slots.js` module (npm or CDN) with the component. It makes no requests and registers no elements.

```js
import { slotsFromFreeWindows } from '@uvalib/web-components/time-slots.js';

const rooms = document.querySelector('uvalib-time-slots');
rooms.rules = { slotMinutes: 15 };
rooms.items = slotsFromFreeWindows('2026-12-14', 15, [
  {
    id: '314',
    name: 'Room 314',
    windows: [{ start: '2026-12-14T10:01:00-05:00', end: '2026-12-14T10:45:00-05:00' }],
  },
  { id: '316', name: 'Room 316', windows: [] },
]);
rooms.reviewAction = true;
rooms.addEventListener('uvalib-time-slots-review', (event) => {
  const { selection } = event.detail;
  // Present this selection in the host's review dialog. No booking has occurred.
});
```

Supply ISO timestamps with an offset or Z. The helper builds complete cells aligned to New York midnight, stopping at the next local midnight even on clock changes. A single reported window must cover the entire cell. Here only 10:15 and 10:30 are free. Other cells, including the entire second row, say “Availability unknown” and block selection. Decide which rooms to include when results are partial.

Use `change` for editing. With `review-action`, a valid selection on the visible day exposes Review selection. Only explicit activation emits `uvalib-time-slots-review`. Keep the grid mounted and return focus to the button on Cancel. Recheck eligibility and availability on the server before confirming any booking. Try the [review example](https://uvalib.github.io/reusable-web-library/#time-slots).

### Selection and display

- **Data.** `items`: `[{ id, name, details?, slots: [{ start, end?, status, reason? }] }]`; `status` is `free`, `unknown`, `taken` or `not-allowed` (anything else is read as not allowed); `reason` is shown in words, so never put a person's name in it. `start` and `end` are ISO 8601: with `Z` or an offset they are that instant, without one a New York time (a time skipped when clocks go forward is read as the hour after; a repeated one as its first occurrence). `end` defaults to `start` plus `rules.slotMinutes`. `rules`: `{ slotMinutes = 30, minMinutes = slotMinutes, maxMinutes = no limit }`. Columns are every start time on the day; a row with no slot at a column shows it as not available, “not offered”. Times are shown in America/New_York, with a “Times are Eastern Time (EST)” note (EDT in summer).
- **Choosing.** Activate a free slot (click, Enter or Space) to start a booking there of the minimum length; activate a later slot on the same row to set the end, if every slot between is free and the total is within the maximum. Any other slot starts again. Shift with Left or Right (or Shift+click) moves the end; Escape or the Clear selection button clears. A taken or unavailable slot, or a start with too little free time after it, changes nothing and the status line says why. `change` (`detail: { selection }`) fires for each change the visitor makes; set `selection` (`{ itemId, start, end }`) or call `clearSelection()` from script without an event. New `items` that make the selection impossible drop it, also without an event.
- **Days.** Slots are grouped by their New York date and one day shows: `date` (`YYYY-MM-DD`), by default the first. With more than one day, or `request-days`, Previous day and Next day buttons appear (Page Up and Page Down do the same from the grid), and `uvalib-time-slots-day` (`detail: { date, direction, available }`) fires. With `request-days`, `available: false` asks the app for that day: set `loading` (the grid is busy and says “Loading times…”), then `items` with the new day's slots.
- **Keyboard and screen readers.** The grid is a WAI-ARIA [data grid](https://www.w3.org/WAI/ARIA/apg/patterns/grid/) (`<table role="grid">`, explicit roles throughout) with one tab stop: arrow keys move between slots and rows, Home and End to the row's first and last, Ctrl+Home and Ctrl+End to the grid's. It is named by `label` and the day heading and described by a short line of key instructions. Each slot says its time and state (“10am to 10:30am, free”, “4pm to 4:30pm, not available, outside opening hours”); free slots carry `aria-selected`, unavailable ones `aria-disabled` and stay focusable so the reason can be read. A visible summary says what is selected; a polite live region repeats it, and any refusal, only after the visitor acts (never on render, nor when the app sets data or `selection`).
- **Look.** The weekly hours table's look (1px borders, centred times, bold item names, the day heading between the day buttons); the item column stays in view while the times scroll sideways inside the element. Free slots are plain, taken ones hatched with a cross, unavailable ones filled with a dash, selected ones navy with a check (Highlight in forced colors): a mark per state, never colour alone, with a key above the grid. Slots are at least 44px square. Dark mode follows the role tokens.
- **Narrow.** Under 36rem of its own width (a container query, so it follows the frame or column it sits in, not the window) the same grid is laid out as a list: each row's name, its free times as 44px buttons, and each run of unavailable slots as one line in words (“9am to 11am: taken”); the arrow keys skip what the list hides. `view="list"` or `view="grid"` forces one layout (`auto` is the default). At 320px nothing scrolls sideways.
- **In an MCP App**, relay `change` with `app.updateModelContext` and `uvalib-time-slots-day` with `app.callServerTool`, and set `inert` on a superseded view's root, so an old grid cannot change the choice (an inert grid takes no clicks or keys and fires nothing). See [Inside an MCP App](#inside-an-mcp-app-sandboxed-frames).
- **Before it upgrades**, `base.css` holds `--uvalib-time-slots-min-height` (default 0); the element keeps it while it has `loading` and nothing to show, so an app that knows the size of its data can reserve it. A hidden element stays hidden.
- **Analytics.** `select` with the view (`grid` or `list`) and the booking's minutes, a second after the visitor's last change; `clear`; `day-change` (`next` or `previous`). Never an item's name or id, a reason or a time: items can be people (consultations).

## Popular times

`<uvalib-popular-times>` shows how busy a place usually is, hour by hour, for each day of the week, the way map apps show popular times: the current hour marked, the live reading drawn over it as a second, narrower bar, and the comparison in words (“Live: busier than usual, updated 5 minutes ago”), how busy today has been so far over the usual bars, and a key that names the marks. It answers “when should I go?” and “is today unusual?” for a library (and later a floor or a space), in a page or an MCP App. The app gives the data; the element fetches nothing. Times are New York time. Entry: `uvalib-popular-times.js` on the CDN, `@uvalib/web-components/uvalib-popular-times.js` from npm. See the [Popular times](https://uvalib.github.io/reusable-web-library/#popular-times) example.

```html
<script
  type="module"
  src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-popular-times.js"
></script>

<uvalib-popular-times id="busy" label="Popular times at Clemons Library"></uvalib-popular-times>
<script type="module">
  const busy = document.querySelector('#busy');
  busy.days = {
    // 7am to 2am: hours 24 and 25 are 12am and 1am after midnight, part of Monday's opening.
    mon: {
      hours: [
        { hour: 7, value: 8 },
        { hour: 8, value: 15 } /* … */,
        { hour: 25, value: 10 },
      ],
    },
    // Levels instead of values (or both: the level gives the words, the value the height).
    fri: {
      hours: [
        { hour: 9, level: 'a-little-busy' },
        { hour: 10, level: 'busy' },
      ],
    },
    sat: { closed: true },
  };
  busy.now = { comparison: 'busier', value: 92, updated: '2026-12-15T14:25:00-05:00' };
  // Today so far: the hours before the current one (later ones are ignored).
  busy.today = {
    date: '2026-12-15',
    hours: [
      { hour: 7, value: 5 },
      { hour: 8, level: 'not-busy' } /* … */,
      { hour: 13, value: 97 },
    ],
  };
  busy.addEventListener('uvalib-popular-times-day-change', (e) => console.log(e.detail.day));
</script>
```

- **Data.** `days`: for each weekday (`mon` … `sun`), `{ hours: [{ hour, value?, level?, closed? }] }` or `{ closed: true }` (types `PopularTimesDays`, `PopularTimesHour`). `hour` is the clock hour, 0–23; 24–29 are the hours after midnight that belong to that day's opening, so a library open until 2am lists Monday's last hour as 25 (1am). `value` is 0–100, relative to the place's own busiest hour (100); it is clamped, not rescaled. `level` uses the floorplan busyness ids, `not-busy`, `a-little-busy`, `busy`, `very-busy`. A level wins for the words and a value for the bar's height; with levels only, the bars are 25, 50, 75 or 100% tall. Closed hours (and hours with neither) at either end of a day are left out; a gap inside reads “Closed” (or “No data”). A day with `closed: true`, or with only closed hours, says “Closed on Saturday”; a day with no data, “No popular times for Sunday”. Replace `days` (or call `requestUpdate()`) after changing it. Invalid entries (a fractional or out-of-range hour, a repeated hour: the first wins, an unknown level) are left out.
- **Words for values,** fixed thresholds: under 25 “Not busy”, 25–49 “A little busy”, 50–74 “Busy”, 75 and up “Very busy” (`popularTimesLevel(value)` is exported). Send levels to choose the words yourself.
- **Now.** `now`: `{ value?, level?, comparison?, updated? }` with `comparison` `busier`, `usual` or `quieter` and `updated` ISO 8601 (no offset: New York time). The live line always shows when `now` has a comparison or a level: “Live: busier than usual, updated 5 minutes ago” (the comparison, else the level, “Live: very busy”). Its age reads “just now”, “N minutes ago”, “N hours ago”, “N days ago” (as the floorplan's busyness); under 308px of the element's width it is short on screen, “just now”, “5 min ago”, “3 hr ago”, “2 days ago” (tied to the width, so a wide `day-control="stepper"` keeps the full words), with the full words in the `<time>`'s `title` and, visually hidden, for screen readers (“may be out of date” keeps its words). It is brought up to date each minute while the page is visible, and is never announced (not a live region). A time more than five minutes ahead shows no age. Past `stale-after` minutes (default 120; 0, negative or not a number: 120) the reading may be out of date: the line adds it (“Live: busier than usual, updated 3 hours ago, may be out of date”), so does the chart's name (“Live: busier than usual, may be out of date.”), and the live bar is drawn outlined only (dashed, no fill; in forced colours a Highlight outline), all checked again on the minute tick. On today's chart the current hour is striped and outlined with “Now” above it, and the live value is a narrower orange bar over it. `labels` changes the wording: `{ live: 'Live', busier: 'busier than usual', usual: 'as busy as usual', quieter: 'quieter than usual' }`, and the key's and the table's: `{ usually: 'Usually', now: 'Now', todaySoFar: 'Today so far', today: 'Today' }`. The today-so-far sentence is English and fixed; `today.summary` replaces it.
- **Today so far.** `today`: `{ hours: [{ hour, value?, level? }], date?, summary? }` (types `PopularTimesToday`, `PopularTimesTodayHour`), today's hours up to now, with the same hours (24–29 after midnight, for the evening's day), values, levels and thresholds as `days`. It is drawn on today's chart only (today as the element determines it, New York time, with the after-midnight rule) and only for the hours before the current one: the current hour keeps the live bar, later hours are ignored, as are hours that are not open hours of that day (outside its range, or a closed or “No data” gap) and invalid entries (the first of a repeated hour wins). `date` (`YYYY-MM-DD` in New York, the opening day's: after midnight the evening's day, so Monday's date at 1am on Tuesday) guards against yesterday's data: another date drops it all. Replace `today` (or call `requestUpdate()`) after changing it. Levels or relative values only, never counts.
  - **The three marks**, told apart by shape, not colour alone: the usual bar is full width and filled (the current hour's striped and outlined); the live bar is narrow and filled (`--uva-color-current`, a text-coloured edge; dashed and unfilled when stale); today's past hours are narrow and hollow, in the same lane as the live bar (the surface's fill, `--uva-color-surface-raised`, with a 1px text-coloured edge and a 2px top edge at the level), so inside a usual bar they show as a light slit (dark in dark mode) and above it as an outline. In forced colours: CanvasText bars, the live bar in Highlight, today's in Canvas with a CanvasText edge.
  - **The table** gains a “Today” column when today's marks are shown: the level in words for each past hour with a reading, the live reading on the current hour (“Live: very busy, busier than usual”, moved there from the Usually cell), “—” for an hour gone by without one (“No reading” for screen readers; the dash is hidden from them) and an empty cell for the current hour without a live reading and for the hours to come. Without today's readings the table is as before.
  - **The chart's name** adds one sentence: `today.summary` if given (tidied, a full stop added), else the rule's. Each past hour with a reading and a usual level is compared by level: busier, quieter or as usual. The parts of the day are the morning (before 12), the afternoon (12 to 5pm) and the evening (5pm and later, with the hours after midnight). Under two compared hours, nothing. Every hour the same way: “Busier than usual today so far.” Else each part with at least two hours, more than half of them one way, is said: “Quieter than usual in the morning.” (all of its hours), “Busier than usual most of the afternoon.”, “Busier than usual most of the day so far.” (several parts the same way), “Busier than usual most of the morning, quieter in the afternoon.” (parts that differ, each “in” or “most of” as above). Else more than half of all the hours one way: “… most of the day so far.” Else half or more as usual: “About as busy as usual today so far.” Else “Busier and quieter than usual at times today so far.” (or only one of them). The name reads “Usually busiest around 2pm on Tuesday. Quieter than usual in the afternoon. Live: busier than usual.” `todaySentence` is the rule, exported from the module for tests.
- **The key.** On by default, one row under the hour labels: “Usually” (a usual bar), “Now” (the live bar over the striped current hour, only when a live bar is drawn on today's chart, stale-looking when stale) and “Today so far” (only when today's marks are drawn). Each swatch is a small slot drawn with the marks' own classes, so it matches them in light and dark mode, forced colours and `no-style`. It is in the chart view only, inside the chart's image (`role="img"`, whose children are not read): not a list and not a live region, because the chart's name already says the same in a sentence (“Usually …”, today so far, “Live: …”) and the table has its columns, so nothing is read twice. `hide-key` leaves it out (for a tight App); the chart's name is the same either way. `labels.usually`, `labels.now` and `labels.todaySoFar` change its words (`labels.now` also the word above the current hour, `labels.usually` the table's Usually column; `labels.today` the Today column), for a floor or a room. It is 15px tall (0.75rem text) plus 4px above it: 19px, about 20px (20.2px with base.css's 17px root), the same in Chromium, Firefox and WebKit on macOS and Linux; all three items fit one row at 288px with either root size (longer custom words may wrap it to two). `::part(key)` styles it.
- **Days.** Seven 44px toggle buttons (`aria-pressed`) in a labelled group, “Mon” … “Sun” on screen and the full day name for screen readers. They are one tab stop: Left and Right arrows (wrapping), Home and End move between them, and Enter or Space (or a click) chooses one, so holding an arrow key never fires a run of changes. Today is marked with a dot and “today” in its name. `day` (`mon` … `sun`, reflected once given or chosen) sets the day; otherwise it is today in New York, where after midnight the evening's day stays today while its late hours run (1:30am on Tuesday is Monday's hour 25 if Monday has it open). The chart changes in place, and a polite status says “Showing Wednesday” after the visitor's choice only.
- **The day stepper (narrow).** Under 308px of the element's own width (an App's `<main>` padded to 288px in a 320px frame), where the seven buttons would take two rows, the days are one 44px row instead: a “Previous day” button (‹), the shown day's name (“Tuesday, today”: today in words, not only a mark) and a “Next day” button (›), in the same “Day of the week” group. Each button is a tab stop; Enter or Space (or a click) steps one day, the Left and Right arrows step too (Right is next; in right-to-left, Left), Home goes to Monday and End to Sunday, and the days wrap around (Sunday's Next is Monday). Holding a key steps once. The buttons' names stay “Previous day” and “Next day” (a name that changed under focus would be read before the new day); the day's name is not a live region, and the same polite status says “Showing Wednesday” once per step. The event, analytics, `day` and today's marker are as with the buttons. `day-control` chooses: `auto` (default; any other value too), `stepper` (always, at any width) or `buttons` (always; two rows under 308px). The stepper is at most 20rem wide, at the inline start, so a forced stepper on a wide page stays compact (at 288px it spans the row). The CSS chooses the form from the width, so nothing jumps on the first paint; when it changes under focus (a resize, or `day-control`), focus moves from a day button to the stepper's day name, or from the stepper to the day buttons' tab stop. `::part(step)` and `::part(step-day)` style the stepper; `::part(days)` is either group.
- **The chart and the table.** The bars are one image (`role="img"`) named by a sentence: “Usually busiest around 2pm on Tuesday. Live: busier than usual.” (the live part on today's chart). “Show as a table” (`aria-expanded`, `aria-controls`; `view="table"` starts there) swaps in an hour-by-hour table for everyone: the hour and the usual level in words, with “(now)” and the live reading on the current hour's row, and a caption that says the times are Eastern Time (“Popular times on Tuesday (today), Eastern Time”; the chart view adds nothing); “Show as a chart” switches back and focus stays on the button. Hour labels are thinned to fit the width (every three hours at 320px: 9am, 12pm, 3pm…; every hour when there is room), in the library's hours style.
- **Size.** About 220px tall at 320px wide in the chart view (title, days, bars, hour labels, the key and the live line beside the toggle): 221px in Chromium, Firefox and WebKit on macOS and Linux, of which the key is 19px (202px with `hide-key`); 232px where the fonts give the stale line a third line (Firefox and WebKit on Linux; 213px with `hide-key`). Under 308px of its own width (an App's `<main>` padded to 288px in a 320px frame) the stepper keeps the days to one row and the short age and a two-line toggle (“Show as / a table”) keep the live line to two lines beside it, so it is the same: 221px at 288px (202px with `hide-key`). With base.css (17px root, as Apps load it) about 230px at 288px and 320px (210px with `hide-key`), 244px for a stale reading (224px). With `day-control="buttons"` the days take two rows under 308px, about 50px more. The table view grows the frame (about 30px a row; the Today column can wrap a level to two lines at 288px). `--uvalib-popular-times-chart-height` (4rem) sets the bars' box.
- **Look.** Bars in `--uva-color-accent-bg`, the live bar in `--uva-color-current` with a `--uva-color-text` edge, today's hollow bars in `--uva-color-surface-raised` with a `--uva-color-text` edge; dark mode through the role tokens; forced colours keep the bars, the current hour's outline (Highlight), the live bar (Highlight) and today's (Canvas, outlined) apart. No animation. `no-shadow-dom` and `no-style` work as elsewhere (`no-style` keeps the layout, the 44px controls and the bars' paint).
- **Before it upgrades**, `base.css` holds `--uvalib-popular-times-min-height` (default 0) and the element keeps it as its minimum height, so a page can reserve the room (about 14rem with the key, 13rem with `hide-key`). Without JavaScript the empty element shows nothing.
- **Events.** `uvalib-popular-times-day-change` (`detail: { day }`, bubbling and composed) when the visitor chooses a day; not when `day` is set in script.
- **Analytics.** `['uvalib-popular-times', 'day-change', '', <1–7, Monday 1>]` and `show-table` / `show-chart`. Never the place's name or the label.

## Loans and holds

`<uvalib-loan-status>` says a loan's or hold's status in words, for Library account views (checkouts, holds, requests) in pages and MCP Apps, so every app words, marks and sorts them the same way. The words are the content: a screen reader reads the line where it is (it is not a live region), and the element is inline, for a list item or a table cell, another component's included. It fetches nothing.

```html
<script
  type="module"
  src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-loan-status.js"
></script>

<ul>
  <li>Middlemarch <uvalib-loan-status due="2026-12-01"></uvalib-loan-status></li>
  <li>Persuasion <uvalib-loan-status badge due="2026-12-21"></uvalib-loan-status></li>
  <li>
    Bleak House
    <uvalib-loan-status
      state="recalled"
      due="2027-01-20"
      recall-due="2026-12-22"
    ></uvalib-loan-status>
  </li>
  <li>Beloved <uvalib-loan-status state="ready" pickup-by="2026-12-28"></uvalib-loan-status></li>
  <li>Wolf Hall <uvalib-loan-status state="waiting" queue-position="2"></uvalib-loan-status></li>
</ul>
```

- **Attributes.** `due` (ISO 8601: a date alone, `2026-12-21`, is due by the end of that New York day; or a date and time), `state` (`due`, `overdue`, `recalled`, `lost`, `claims-returned`, `in-transit`, `ready`, `waiting`; without it, a loan), `recall-due`, `pickup-by` (with `ready`), `queue-position` (with `waiting`, from 1), `soon-days` (due within this many New York days is “due soon”, today 0, inclusive; default 7), `now` (pins the clock, ISO 8601 or ms; without it the line keeps itself current: redrawn at New York midnight, when a deadline passes, and when the page is shown again), and `badge` (see below). A value that is not a date is ignored, with one console warning.
- **Words** (with the clock at Friday, December 18, 2026, 10am in New York):

  | Case                                                                                 | Shows                                                                                                                                                                                           |
  | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | Due later                                                                            | “Due December 30”; “Due December 22, 2027” (the year only when it is not this year)                                                                                                             |
  | Due soon (to `soon-days`)                                                            | “Due today”, “Due today at 3pm”, “Due tomorrow, Saturday, December 19”, “Due in 3 days, Monday, December 21”                                                                                    |
  | Overdue (from the date alone, `state` or not)                                        | “Overdue since December 1”, “Overdue since yesterday”, “Overdue since 9am today”; `state="overdue"` with no past date: “Overdue”                                                                |
  | Recalled (`recall-due` wins over `due`, and alone marks a recall; without it, `due`) | “Recalled: return by January 5, 2027”, “Recalled: return by tomorrow, Saturday, December 19”, “Recalled: return today by 5pm”; past: “Recalled: overdue since December 15”; no date: “Recalled” |
  | Lost, claims returned                                                                | “Marked lost”, “Reported as returned”                                                                                                                                                           |
  | Ready for pickup                                                                     | “Ready for pickup until December 28”, “Ready for pickup, last day today”, “Ready for pickup until 5pm today”, “Ready for pickup”; past: “Pickup ended yesterday”                                |
  | In transit                                                                           | “In transit to the pickup location”                                                                                                                                                             |
  | Waiting                                                                              | “Waiting, number 2 in line”, “Waiting, next in line”, “Waiting”                                                                                                                                 |
  | No date                                                                              | “No due date”                                                                                                                                                                                   |

- **Dates.** New York dates and times whatever the visitor's zone, in the library's style (“Monday, December 21”, as the hours and time slots), each in a `<time datetime>` (`2026-12-21`, or `2026-12-18T15:00-05:00` with a time). Today, tomorrow, yesterday and “in N days” are New York calendar days. A time is shown only when it matters: 00:00 and 23:59 on New York's clock stand for the whole day (a library's usual end of day), any other time is the deadline itself (“Due today at 3pm”, overdue from 3:01pm). A time without an offset is New York's; `Z` is UTC, so `2026-12-22T00:00:00Z` is 7pm on December 21 in New York: send a date alone for a date.
- **Badge.** Off by default (plain words; overdue and recalled in bold). `badge` makes the line base.css's status badge, with a glyph per tone so it never relies on colour: overdue, recalled and lost the alert's critical colours with an exclamation mark, due soon and claims returned the warning colours with a clock, ready the success colours with a tick, in transit and waiting the info colours with an arrow, the rest plain with a calendar. Text is 7:1 or more (WCAG AAA) on every tone, in light and dark (the `--uva-color-alert-*` role tokens), with a border in forced colours.
- **Sorting: `rank`.** A read-only property, lower first, attention first: 0 overdue (a recall past its date included), 1 recalled, 2 lost, 3 claims returned, 4 due soon, 5 ready for pickup, 6 due later, 7 pickup ended, 8 in transit, 9 waiting, 10 no date. `kind` (the status's name, as in `LOAN_STATUS_RANK`) and `text` (the line) are read-only too.
- **Without the element: `loans.js`.** `loanStatus(item, now?)` gives `{ kind, rank, tone, text, parts, recalled, deadline }` (`parts`: words and `{ text, datetime }` dates), `loanStatusText` and `loanStatusRank` the text or rank alone, `compareLoanStatus(a, b, now?)` sorts (the rank, then the earliest deadline, then the place in line), and `LOAN_STATUS_RANK` lists the ranks. `item` is `{ due, state, recallDue, pickupBy, queuePosition, soonDays }`. Pure functions with no imports (about 3 kB gzipped; the element loads the same file): CDN `…/web-components/v1/loans.js`, npm `@uvalib/web-components/loans.js`, not in the package root.

  ```js
  import { compareLoanStatus, loanStatusText } from '@uvalib/web-components/loans.js';
  const now = Date.now(); // one clock for the whole list
  loans.sort((a, b) => compareLoanStatus(a, b, now));
  loanStatusText({ due: '2026-12-21' }, '2026-12-18T10:00'); // "Due in 3 days, Monday, December 21"
  ```

- **Analytics.** None: it is not interactive.
- **Width.** It wraps inside its list item, and works at 320px. See the [Loans and holds](https://uvalib.github.io/reusable-web-library/#loan-status) example in the playground.

## Library events

`<events-section>` shows upcoming library events from LibCal as a grid of cards, as on the library.virginia.edu home page. Each card is one link to the event's LibCal page: its title, a date column (month, day, weekday) and its time. Entry: `events-section.js` on the CDN, `@uvalib/web-components/events-section.js` on npm.

```html
<script
  type="module"
  src="https://unpkg.internal.lib.virginia.edu/web-components/v1/events-section.js"
></script>
<h2>Library events</h2>
<events-section limit="8" no-shadow-dom no-style></events-section>
```

- **Attributes.** `limit` (default 8): at most this many events. `category`: only one LibCal category (its id, such as `38740` for the Robertson Media Center; several comma-separated). `query`: only events matching a search (LibCal's event search). `heading-level` (1 to 6): the level of each card's title heading. Leave it unset and the element works it out from the page: one below the nearest heading before it in document order (an `<h2>` above gives `<h3>` titles, an `<h3>` gives `<h4>`), skipping hidden headings and other components' own headings, or 3 when there is none. Set it only to override. `max-title-length`: still accepted from old pages (see below). `no-shadow-dom` and `no-style` as for every element.
- **Titles** are clamped to three lines with CSS, with the whole title still in the DOM, so screen readers read all of it. With `max-title-length` a longer title is cut with "…" for the eye only; assistive technology still gets the whole title. A title of exactly that many characters is not cut.
- **Dates and times** are always America/New_York, whatever the visitor's time zone: "11:00 AM - 12:00 PM EST" (EST or EDT for the event's own date), "All day" for all-day events, and "Nov 23, 7:00 PM - Nov 24, 1:00 AM EST" for an event over several days (whose date column shows its start). The date column is abbreviated on screen; screen readers get the full date ("Monday, November 16") from a `<time datetime>`, so each link reads title, date, then time. Events that have ended are left out before `limit` applies.
- **Data.** LibCal's API 1.0 at `https://cal.lib.virginia.edu/api/1.0/events` (or `event_search` with `query`), for the library's public events calendar, 30 days ahead (LibCal's maximum), with LibCal's public, read-only events widget key (already public in the old bundles). LibCal allows any origin, so the element works on any site. It fetches ten more events than `limit` (at most 100), so the list still fills once ended events are dropped. Elements asking for the same events share one request, and a page left open checks every minute, dropping events that have ended and fetching again, quietly and keeping the cards on screen, once its answer is an hour old; each attempt times out after 10 seconds and failed attempts are retried twice, a second apart. To repoint (tests, a proxy), set `window.uvalibEventsEndpoints = { events: '…', search: '…' }` before the define script runs, or assign `customElements.get('events-section').endpoints` (or `EventsSection.endpoints` from npm) afterwards; `limit`, `category` and `search` are added to those URLs.
- **States.** Read the read-only `state`: `loading`, `ready`, `empty` or `error`. A polite `role="status"` line says "Loading events…" while the first load runs, nothing once the events are in, "No upcoming events." when there are none, and "Events are unavailable right now." with a Retry button when they cannot be loaded; after an error the element also retries quietly every minute. While a Retry runs the button stays, disabled (`aria-disabled`, "Retrying…"), so keyboard focus is not lost; afterwards focus moves to the first event, back to Retry if it failed again, or to the status line if there are no events.
- **Layout shift.** From its first render the element draws `limit` invisible placeholder cards (the real DOM and classes, `aria-hidden`), so it has its final height in the page's own font and grid, and the events replace them in place. When fewer events than `limit` come back the grid collapses to the real ones once they arrive, which moves what follows: a page that usually has fewer (such as /rmc, which usually has 4 of its 8) avoids that with a smaller `limit`. With no events, and on an error, it keeps one card row, so a failure does not leave a long blank area on a phone. The status line sits over the top of the cards at a constant height, so it never moves anything either. To reserve the space before the script has run, add `events-section:not(:defined) { display: block; min-height: … }` (the [Events example](https://uvalib.github.io/reusable-web-library/#events) shows the values for the styled cards: 9rem cards 2rem apart, in one column, two from a 40rem-wide container and four from 75rem, matched with a container query on a wrapper); `--events-section-min-height` also applies while the element has its `loading` attribute.
- **Light DOM output** keeps the classes the Drupal theme styles: `div.event-container` > `div.event` > `a.event-url` > `.event-title`, `p.event-date` (`span.event--month`, `span.event--day`, `span.event--wkday`) and `p.event-time`. A few rules apply even with `no-style`, scoped to the tag in `@layer uvalib`: the host is a block, placeholders are invisible, titles are clamped and underlined on hover, and `[hidden]` hides. In light DOM (with or without `no-style`) it also installs one unlayered rule, `events-section .event-url .event-title { margin-block-start: 1rem; }`: the Drupal theme gives `h3` a 3rem top margin (and `h4` 1rem), which would make every card 2rem taller now that titles are `h3` by default, so the cards keep the old h4 geometry whatever `heading-level` is, with no theme change. The old element's repeated `homehoursMonth` / `homehoursDay` / `homehoursWeekDay` ids and its `see-more` slot are gone. Styled (without `no-style`) the cards follow the Drupal look with the dark-mode role tokens; the date column is `--uva-brand-orange-dark` (#b35900) behind white text (4.8:1), because white on the brand orange is only 3.1:1.
- **Drupal switch.** Replace the old `…/web-components/cdn-v2.0.8/@uvalib/bento-box/events-section.js` and `https://unpkg.com/@uvalib/cdn-builds@1.0.2/build/events-section.js` script URLs with `https://unpkg.internal.lib.virginia.edu/web-components/v1/events-section.js`. The markup stays the same on all five pages: the card headings follow each page's own headings (`<h3>` under the home page's `<h2>`, `<h4>` under /rmc's `<h3>`), so no `heading-level` is needed. The inline script that sets `max-title-length` is no longer needed (titles clamp to three lines) and can go. To reserve the cards' height before the script runs, set `events-section:not(:defined) { display: block; min-height: … }` from your own page's layout: in the Drupal-like test fixture (the theme's 17px root, heading margins, paragraph padding and event grid, but not its fonts), eight cards measure about 1593px in one column and 373px in four (two rows of about 170px), but the real theme's fonts and page width decide it. A recommended theme fix, outside this package: the theme's date column is white on `--uva-brand-orange` (#E57200), 3.1:1, which fails WCAG AA for its small text; #B35900, which styled mode uses, gives 4.8:1.

## Search results (bento-box)

`<bento-box>` is the library's search results page, library.virginia.edu/search: a search bar, then, for the query, a "You searched for" heading and a grid of result sections: the Virgo catalog, Virgo articles, the subject guides (LibGuides) and the library website. Entry: `bento-box.js` on the CDN, `@uvalib/web-components/bento-box.js` on npm; it registers the four sections too (`<catalog-section>`, `<articles-section>`, `<libguides-section>`, `<website-section>`), which also work on their own with `query` and `limit`.

```html
<script
  type="module"
  src="https://unpkg.internal.lib.virginia.edu/web-components/v1/bento-box.js"
></script>
<h1>Search Library resources</h1>
<bento-box limit="3" no-shadow-dom no-style></bento-box>
```

- **Attributes.** `limit` (default 5): results per section, at most. `boxes` (default `catalog,articles,libguides,website`): the sections and their order, as a comma list or a JSON array (`boxes='["catalog","articles"]'`); unknown names are ignored. `search-describe` (default "This page searches Virgo, Virgo articles, subject guides, and the Library website."): the line under the search bar. `no-result-describe` (default "No results found."): what a section says when it finds nothing. `placeholder` (default "Search anything..."): the input's placeholder. `query`: the search when the URL has none. `heading-level` (1 to 6): the level of "You searched for"; the sections' headings are one below. Leave it unset: it is one below the nearest heading before the element, so `<h2>` then `<h3>` under the page's `<h1>`. `no-shadow-dom` and `no-style` as for every element.
- **The query** comes from the page URL, `?q=` (preferred) or the old `?query=`, which win over the `query` attribute. Searching pushes `?q=…` (encoded, dropping an old `?query=`) to the history, so the results can be bookmarked and shared, and Back and Forward bring each query back. With no query only the search bar and its description show, and nothing is fetched. Every query is encoded wherever it goes (requests, "See all" forms, the URL), so `&`, `#` and `+` are searched as typed.
- **Sources.** Virgo's guest token (`POST https://search.lib.virginia.edu/authorize`, fetched once per page and shared, fetched again after a 401); the catalog (`pool-solr-ws-uva-library.internal.lib.virginia.edu`) and articles (`pool-eds-ws.internal.lib.virginia.edu`) pools; the LibGuides search proxy (`qmo3jwybkg.execute-api.us-east-1.amazonaws.com/production/library/libguides-proxy`); and Drupal's search index, `/jsonapi/index/default_index` on the page's own origin. The first three allow any origin, so the catalog, articles and guides work on any site. The Drupal index sends no CORS headers, so the website section only works on library.virginia.edu itself (elsewhere, leave it out with `boxes="catalog,articles,libguides"`, or point it at a same-origin copy). To repoint any of them (tests, a proxy), set `window.uvalibBentoEndpoints = { authorize, catalog, articles, guides, website }` (any of the keys) before the define script runs, or assign `customElements.get('bento-box').endpoints` (`BentoBox.endpoints` from npm) afterwards. Each request times out after 10 seconds; server errors and timeouts are tried once more. Identical requests share one fetch; a section's request is aborted when its query changes or it leaves the page, and a slower answer for an older query never replaces a newer one.
- **What each section shows.** Catalog: one entry per work (a work with several editions shows once, with "N editions"), its authors (five, then "and N more"), published date (a bare year as is, a full date as "Jul 28, 2026", never shifted by a time zone) and formats. Articles: the same, with the publication type; records Virgo hides from guests keep their link under the title "Article details available after signing in to Virgo". Subject guides: the page and its guide, author and subjects, and the matching text. Website: the page title and Drupal's excerpt. Matched words are in `<mark>`. Everything from these services is read as text and http(s) links and rendered with Lit; their HTML is never inserted, so markup in a title shows as text. "See all" goes to each source's own search for the query; its button names the section for screen readers after the visible text, so voice control can use what it sees ("See all 138,420 results in Virgo catalog"). Braces in a query become spaces in Virgo's `keyword: {…}` clause, so they cannot end it early.
- **States.** Each section has a read-only `state`: `loading`, `ready`, `empty` or `error`, and fires `bento-state` (bubbling) when it changes. While loading its list has `aria-busy="true"` and no message; "No results found." shows only once the answer is in. An error says, for example, "Virgo catalog results are unavailable right now." with a Retry button that stays, disabled, while it runs, so keyboard focus is not lost; afterwards focus moves to the first result, back to Retry, or to the message. One polite `role="status"` line in the box says "Results updated." (or "Results updated. Some results are unavailable.") once every section has settled: one announcement per search rather than one per section, so four sections landing a few hundred milliseconds apart do not talk over each other.
- **Layout shift.** While a section loads it draws `limit` invisible placeholder entries (the real DOM and classes, `aria-hidden`), and every entry has a fixed shape: titles clamp to two lines (the whole title stays in the DOM), and authors, dates, formats and the guide byline stay on one line each, with an empty, hidden line when a record has none. So the results replace the placeholders in place. With fewer results than `limit` the list collapses once they arrive; empty and failed sections keep one entry's height under their message. To reserve the space before the script has run, add `bento-box:not(:defined) { display: block; min-height: … }` from your own layout: the [Search results example](https://uvalib.github.io/reusable-web-library/#search-results) shows the values for the styled box (one column below a 48rem container, two from there, matched with a container query on a wrapper). A query long enough to wrap the "You searched for" heading still moves what follows by a line.
- **Light DOM output** keeps the classes the Drupal theme styles under `.uvalib-bento-search`: `.bento-search-bar` (on a `<bento-search>` element, as before) with its `form`, `input`, `button.uvalib-button-home-search` and `p`; `.bs-header` (`h2`, `.bs-search-term`, `p`); `.bs-results-container` with each section as `.bs-results--block`; `.bs-results--header` (`h3` and the "See all" form and `.uvalib-button`), `.bs-results--body`, `ol.bs-results--list`, `.bs-results--list--entry`, `.bs-results--title`, `ul.ul-0`, `ul.ul-1`, `.bs-results--author`, `.bs-results--date`, `.bs-results--format`, `.bs-results--qty`, `.bs-results--teaser`, and the website's `.bento-section-title` and `.bento-section-desc`. Fixes to the markup: each `ul.ul-1` now sits in an `li` of its `ul.ul-0` (the theme's `ul.ul-0 ul.ul-1` still matches), the input has a real label and the submit button a text name (both visually hidden), the format line has no `aria-label` repeating its text, and the repeated `id="no-results"` is gone. A few rules apply even with `no-style`, scoped to the tags in `@layer uvalib`: the hosts are blocks, placeholders are invisible, the clamps and one-line rules above, the message shares the list's grid cell, and `[hidden]` hides. Styled (without `no-style`) the box follows the Drupal look with the dark-mode role tokens.
- **Drupal switch.** Replace the old `…/web-components/cdn-v2.2.38/@uvalib/bento-box/bento-box.js` script URL with `https://unpkg.internal.lib.virginia.edu/web-components/v1/bento-box.js`. The markup stays: `<bento-box no-style no-shadow-dom limit="3">`. The `uvalib-bento-search` body class is Drupal's and stays as it is; the headings follow the page's `<h1>` (`<h2>`, then `<h3>` sections), so no `heading-level` is needed. Links that used `?query=` keep working; new searches use `?q=`.

## Static-site search (Pagefind)

Static sites that search with [Pagefind](https://pagefind.app) (such as Electronic Text Collections) keep Pagefind's own index and script, and take the library look and the accessibility fixes from two files: `pagefind.css`, a theme for Pagefind's default UI (1.x), and `<uvalib-pagefind-search>`, a small element (about 4 KB gzipped, no Lit) that starts that UI with the library's defaults.

```html
<link rel="stylesheet" href="https://unpkg.internal.lib.virginia.edu/web-components/v1/base.css" />
<link
  rel="stylesheet"
  href="https://unpkg.internal.lib.virginia.edu/web-components/v1/pagefind.css"
/>
<script
  type="module"
  src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-pagefind-search.js"
></script>

<uvalib-pagefind-search
  bundle-path="/pagefind/s0/"
  merge-index='[{"bundlePath": "/pagefind/s1/"}, {"bundlePath": "/pagefind/s2/"}]'
  placeholder="Search all texts"
  show-sub-results
  filter-params="collection author"
></uvalib-pagefind-search>
```

- **`pagefind.css` replaces Pagefind's `pagefind-ui.css`**: link one or the other, never both (the stock rules carry Svelte hash classes that out-rank the theme's). It maps Pagefind's `--pagefind-ui-*` custom properties to the library tokens (set them yourself for small changes) and restyles its classes: the field and the Clear button like `.uvalib-input` and a small outline `.uvalib-button`, the filters like `<uvalib-filter>` (a fieldset of native checkbox rows, "value (count)", long facets scroll in their own box), result titles in the link colour, excerpts with library.virginia.edu's `<mark>` colour, metadata tags, and "Load more results" as a `.uvalib-button`. It carries the dark-mode role tokens it reads (like `base.css`) and keeps every control visible in forced colors.
- **What it fixes in the stock UI:** text at 16px and up (the stock scale makes it 12.8px), a readable placeholder (stock: 20% opacity), the library focus ring on every control, a hidden Clear button that can no longer take focus (stock: invisible but focusable), native checkboxes (the stock ones vanish in forced colors), 44px targets for the filter headings, rows and buttons, no fixed heights that clip zoomed or spaced text, no arrow glyph read out before each sub-result, and a 320px reflow. Text is 7:1 or more (WCAG AAA) in light and dark, except the Load more button's white on blue-alt in light mode (4.7:1, as on every `.uvalib-button`).
- **Sensitive collections.** Use `<uvalib-pagefind-search analytics-count-only query-param=""></uvalib-pagefind-search>` and omit `filter-params` and `filter-flags`. The component sends one generic Matomo event per settled query and filter combination, `['uvalib-pagefind-search', 'result-count', 'results', count]`, including zero. It omits search terms, filter names and values, and individual filter-change events. Fixed error codes can still be reported. The local, non-bubbling `search-results` event still carries the query for your application.
- **URL controls are independent.** Count-only reporting and `no-analytics` both leave URL syncing unchanged. Page views, referrers and server logs can include terms already in a URL. Disabling syncing leaves existing parameters intact. Start with a clean URL. For no component analytics use `no-analytics`. To disable the library's tracker for the whole page set `<html data-uvalib-analytics="off">` before startup. Both reporting modes honor Do Not Track and Global Privacy Control.
- **Default behavior.** `<uvalib-pagefind-search>` adds a visible `<label>` for the field (the stock field is named only by its `title` and has no id to point a label at), a polite status region that announces "7 results for virginia" once results settle (the stock message is not a live region), focus kept in the field after Clear and Escape (the stock UI blurs it) and moved to the first new result after "Load more results", and the loading placeholders' dots hidden from screen readers. It also reads `?q=` when it starts (and again on Back and Forward) and writes the settled query back with `history.replaceState` (`query-param`, default `q`; empty turns it off), and reports two kinds of activity to `<site-analytics>`. By default it sends the settled search (`trackSearch`, category `Pagefind`, with the result count, once per query and filter set) and `['uvalib-pagefind-search', 'filter-change', '<filter>: <value>', 1 | 0]`.
- **Readiness.** `await element.ready` returns the Pagefind UI as soon as it exists. When the URL includes filters, the component waits up to 10 seconds for the checkboxes before applying the latest URL. Removing the element cancels that wait. After reconnecting, read `element.ready` again for the new UI.
- **Filters in the URL: `filter-params`.** List Pagefind filter names, space-separated (`filter-params="collection author"`), and each becomes a URL parameter of the same name, so a collection page can link to `/search/?collection=Manuscripts` ("Search this collection") or `/search/?q=virginia&collection=Manuscripts`. A repeated parameter (`?collection=A&collection=B`) checks several values; as with boxes checked by hand, Pagefind then wants pages with every one. At start (and on Back and Forward) the element loads the index, waits for Pagefind's filter list, checks the URL's values and applies them with the query, so there is one search; those filter groups start open (added to any `openFilters` in `options`), so the visitor sees why the results are narrowed. Values the index does not have are dropped without an error (matched without regard to case, then written back in the index's own case), so a stale link searches everything rather than showing no results; if the filter list never appears (an index with no filters), it searches without them after 10 s. Checking or unchecking a named filter writes it back with `history.replaceState`, keeping every other parameter; unchecking the last value removes the parameter. Filters not named stay out of the URL. A filter set from the URL is not a `filter-change` event; the settled search is still reported once, with the filters in its key. Without a query, the filters wait for the first search, as in Pagefind. Do not add your own `triggerFilters` script for this.
- **One-value filters as on/off links: `filter-flags`.** A "has X" filter (has an audiobook, has page images, digitized) has one value in the index, such as `Available`, and is usually linked as `?audiobook=1`, which `filter-params` would ignore (the index has no value `1`). List such filters in `filter-flags` (`filter-flags="audiobook"`, space-separated): the parameter with any value, or none (`?audiobook`, `?audiobook=1`, `?audiobook=yes`), checks the filter's one value, however the index spells it; `0`, `false`, `no` and `off` (any case) leave it unchecked. Checking its box writes `?audiobook=1`, unchecking removes it, keeping every other parameter. Everything else is as with `filter-params`: read at start with the query as one search, its group open, Back and Forward, the `searching` hold, no `filter-change` event for a value set from the URL. A name in `filter-flags` need not be in `filter-params` too (listing it in both is allowed: it is a flag). If the index has no value or several for a flag filter, the element does not guess: it warns once in the console and reads that filter as `filter-params` (exact values). A page that rewrote `?audiobook=1` to `?audiobook=Available` with its own inline script before the element can drop the script:

  ```html
  <uvalib-pagefind-search
    bundle-path="/pagefind/s0/"
    filter-params="collection"
    filter-flags="audiobook"
  ></uvalib-pagefind-search>
  ```

  There is no general value-alias attribute (`?x=1` meaning some other value of a filter with several values); link with the index's own values for those.

- **A search from the URL holds the page still: `searching`.** Pagefind's results arrive after the page has painted, so a page opened with `?q=` used to push everything below the search (the footer) down as they loaded: Lighthouse measured CLS 0.274 on Electronic Text Collections. Mark the element `searching` when the URL has a query, in the page's HTML before any script runs, with one line after the element (or server-side):

  ```html
  <uvalib-pagefind-search bundle-path="/pagefind/s0/" show-sub-results></uvalib-pagefind-search>
  <script>
    if (new URLSearchParams(location.search).get('q'))
      document.querySelector('uvalib-pagefind-search').setAttribute('searching', '');
  </script>
  ```

  From first paint, `pagefind.css` then holds a window's height for the results and draws one screen of placeholder results (bars like base.css's `.uvalib-skeleton-text`, sized like Pagefind's result rows, with two sections each under `show-sub-results`); once the script runs, the element puts the same placeholders in the page (`page-size` rows, `aria-hidden`, with base.css's shimmer, which stops under reduced motion) and hides Pagefind's results area until the results, or "no results", have loaded. Then the element still reaches the bottom of the window until the visitor uses the search (types, clears or clicks in it), so a short list or "no results" does not pull the footer up into view; after that it is as tall as its content. The polite status region announces the count as before, and the analytics are unchanged. On Back and Forward to a new query the element does the same itself. Without `searching` it does not hold at start: its script runs after first paint, when holding would itself push the footer down. With the snippet, Electronic Text Collections' search measured CLS 0.000 (full page, 1 result and no results, phone and desktop; 0.13–0.44 without it), so a site's own `min-height` hold on the element can go. Add `no-skeleton` to turn all of this off. The snippet uses `q`: use your `query-param`.

- **Still open** (in Pagefind's markup, not fixable from outside without rewriting it): filter checkbox ids are built from the filter and value (`author-Jefferson, Thomas`), so they can contain spaces and repeat if a page has two search UIs.
- The element loads `<bundle-path>pagefind-ui.js` unless `window.PagefindUI` already exists; Pagefind itself stays the site's. `el.ready` resolves with the `PagefindUI` instance, for `triggerFilters` (filters from your own script; for filters from the URL use `filter-params`). Attributes are read when it connects; removing the element destroys the Pagefind UI, and inserting it again starts a new one (`bundle-path` and each `merge-index` path get their trailing `/` if missing, and `options` cannot move the UI out of the element). Without the element, the theme still styles `new PagefindUI({ element })`, but then the field needs a label and the results a live region from your own script. See the [Pagefind example](https://uvalib.github.io/reusable-web-library/#pagefind-search) in the playground and the reference below.

## Git-based CMS editors (Decap CMS)

A static site whose staff edit Markdown in [Decap CMS](https://decapcms.org/) (or a similar Git-based editor) can give the editor the Library's look, logo and focus styles, and show its preview pane in the site's own styles. Three parts: `cms-decap.css` for the editor, the Library logo on the sign-in page, and the Library stylesheets in the preview frame.

`admin/index.html`:

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Content manager | UVA Library</title>
    <link rel="stylesheet" href="https://use.typekit.net/oym8nvz.css" />
    <link
      rel="stylesheet"
      href="https://unpkg.internal.lib.virginia.edu/web-components/v1/cms-decap.css"
    />
  </head>
  <body>
    <!-- Decap appends its app to <body>: load it here, not in <head>. -->
    <script src="https://unpkg.com/decap-cms@3.20.0/dist/decap-cms.js"></script>
    <script>
      const CDN = 'https://unpkg.internal.lib.virginia.edu/web-components/v1/';
      // The preview frame: the Library's font, tokens and base.css (then your site's own CSS).
      CMS.registerPreviewStyle('https://use.typekit.net/oym8nvz.css');
      CMS.registerPreviewStyle(`${CDN}tokens.css`);
      CMS.registerPreviewStyle(`${CDN}base.css`);
      // A prompt's preview: its tools as base.css's CSS-only tags (no script needed).
      const PromptPreview = createClass({
        render() {
          const { entry, widgetFor } = this.props;
          const tools = entry.getIn(['data', 'tools'])?.toArray() ?? [];
          return h(
            'article',
            {},
            h('h1', {}, entry.getIn(['data', 'title'])),
            h('h2', { id: 'tools' }, 'Tools'),
            h(
              'ul',
              { className: 'uvalib-tag-list', role: 'list', 'aria-labelledby': 'tools' },
              tools.map((t) => h('li', { key: t }, h('span', { className: 'uvalib-tag' }, t))),
            ),
            widgetFor('body'),
          );
        },
      });
      CMS.registerPreviewTemplate('prompts', PromptPreview);
    </script>
  </body>
</html>
```

`admin/config.yml` (only the parts this section is about; the rest is Decap's usual configuration):

```yaml
backend:
  name: github
  repo: uvalib/example-site
  branch: main
publish_mode: editorial_workflow
site_url: https://example.lib.virginia.edu
logo:
  src: https://static.lib.virginia.edu/files/downloads/LibraryLogos/UVALIB_primary_color_web.png
media_folder: src/images/uploads
public_folder: /images/uploads
collections:
  - name: prompts
    label: Prompts
    folder: src/prompts
    create: true
    fields:
      - { label: Title, name: title, widget: string }
      - { label: Tools, name: tools, widget: list, required: false }
      - { label: Body, name: body, widget: markdown }
```

Checked against Decap CMS 3.20 (loaded from a CDN in a test page with its test backend): the config loads, the sign-in page shows the Library logo, axe finds no contrast problems on the sign-in page, collection list, workflow board, editor or notifications, and the preview shows the tags. Decap's own ARIA issues in its editor toolbar (an unnamed toggle, nested buttons) and its unnamed preview frame are Decap's, not a stylesheet's to fix.

### The editor: `cms-decap.css`

Link `cms-decap.css` (CDN `…/web-components/v1/cms-decap.css`, npm `@uvalib/web-components/cms-decap.css`) in `admin/index.html`, with the Library's Adobe Fonts kit (`https://use.typekit.net/oym8nvz.css`) for Franklin Gothic. The kit only serves the domains it lists; elsewhere the editor shows the metric-matched fallback the stylesheet includes. It is its own import, for the editor's page only: not in `base.css`, not for site pages.

Decap draws its UI with Emotion, whose class names are hashed and undocumented, and it has no theme API or CSS custom properties of its own, so the stylesheet keeps to two kinds of hook:

- **Robust** (structure and documented APIs, safe across Decap releases): the Library font; the focus ring, Library orange around a navy ring, on every focusable element (`#nc-root :focus-visible`), so it shows on Decap's grey page, white cards and dark buttons; the current header link (`aria-current="page"`) in navy with an orange underline, so the current page is not told by colour alone, and the current collection with an orange edge; the other header links darkened to AA; and Decap's notifications (react-toastify's documented `--toastify-*` properties) in the Library's dark alert colours under white text (Decap's are white on bright green, red and blue, below AA).
- **Best effort** (Decap 3.20's component names, the end of its class names, `[class*='-LoginButton']`): the main buttons (sign in, new entry, Quick add, Publish) in Library navy, and Decap's grey and teal text, below AA, darkened. When a Decap release renames a component, its rule stops matching and that part keeps Decap's own look; nothing breaks, but look at the editor after upgrading Decap. The example pins Decap's version (`decap-cms@3.20.0`), so it changes when you choose.

The rest (Decap's layout, cards, icons, the editor's widgets and its blue accents) stays Decap's: restyling it would need more of those undocumented names.

### The sign-in logo

Set `logo.src` (Decap 3; the older `logo_url` still works) to the Library's primary logo from the Library's static server, the files the site header uses, never a copy:

- `https://static.lib.virginia.edu/files/downloads/LibraryLogos/UVALIB_primary_color_web.png`: the primary (horizontal) logo in colour, for Decap's light sign-in page.
- `https://static.lib.virginia.edu/files/downloads/LibraryLogos/UVALIB_primary_color_white_web.png`: white with an orange Rotunda, only for blue (dark) backgrounds.

Use the primary (horizontal) logo, not the centred (stacked) one, and do not recolour, crop or alter it. For another size or format, ask Library Communications through its ACE request form. Decap shows the logo at its natural size with the alt text "Logo"; `show_in_header: true` (Decap 3.8 and later) also puts it in the editor's header.

### The preview pane

Decap draws the preview in its own frame, which loads only the stylesheets registered with `CMS.registerPreviewStyle` (a URL, or CSS text with `{ raw: true }`). Register the font kit, `tokens.css` and `base.css`, then your site's own CSS. The components are not defined in that frame, so a preview template writes the no-JavaScript forms: base.css's classes (the CSS-only tags, `.uvalib-message`, `.uvalib-table`, `.uvalib-button`, `.uvalib-sidebar-layout`…) and plain HTML for the rest, as the `PromptPreview` above does with `.uvalib-tag-list`.

To run a component in the preview anyway, the template can add its module to the frame's own document (Decap passes it as `this.props.document`), and render the element around the same CSS-only markup, which shows until the element upgrades it. Keep the element in its default shadow mode there: Decap's React renders the children, and `no-shadow-dom` would move them.

```js
const PromptPreview = createClass({
  componentDidMount() {
    const doc = this.props.document;
    if (doc.querySelector('script[data-uvalib]')) return;
    const script = doc.createElement('script');
    script.type = 'module';
    script.src = `${CDN}uvalib-tag-list.js`;
    script.dataset.uvalib = '';
    doc.head.append(script);
  },
  render() {
    const tools = this.props.entry.getIn(['data', 'tools'])?.toArray() ?? [];
    return h(
      'uvalib-tag-list',
      { label: 'Tools' },
      h(
        'ul',
        { className: 'uvalib-tag-list', role: 'list' },
        tools.map((t) => h('li', { key: t }, h('span', { className: 'uvalib-tag' }, t))),
      ),
    );
  },
});
```

## Inside an MCP App (sandboxed frames)

An MCP App is a small view an AI assistant (Claude, ChatGPT and others) shows inside the conversation: one HTML file in a sandboxed iframe, with a strict content security policy (no outside scripts, styles, fonts or requests; often no storage), 320 to 700px wide, sized by the host to its content, light or dark as the host says. The components run there when the App bundles them from npm and gives them their data. See [`examples/mcp-app/`](examples/mcp-app/) for a working App view and its one-file build. This section covers the component side only; for the server side (registering the tool and its UI resource with `registerAppTool` / `registerAppResource` and `RESOURCE_MIME_TYPE`, the `App` class, inlining the ext-apps bundle) use the official `build-mcp-app` skill (Anthropic's `mcp-server-dev` plugin).

**1. One self-contained file.** Bundle the components you use, with `tokens.css` and `base.css`, into one HTML file. With Vite (no plugin to install), copy [`examples/mcp-app/vite.config.mjs`](examples/mcp-app/vite.config.mjs): its small `inlineEverything` plugin puts the module script and the CSS into the HTML, and the build fails if a lazy chunk is left over. **If your App has a copy of this config from 1.27.0 or earlier, update it.** The old copy inlined the script before Vite filled in its module-preload markers, so the package's lazy parts (`<uvalib-floorplan>`'s Directions and tours, the lightbox's regions and comparison, the slides' 3D stage) log `__VITE_PRELOAD__ is not defined` and are skipped: no route is drawn, the rest works. The current plugin runs last (`generateBundle` with `order: 'post'`) and fails the build if a marker is left. ([vite-plugin-singlefile](https://www.npmjs.com/package/vite-plugin-singlefile) does the same job, if you would rather add a dependency.)

```js
// main.js
import '@uvalib/web-components/mcp-app/jitless.js'; // first: before the MCP Apps SDK (below)
import '@uvalib/web-components/tokens.css';
import '@uvalib/web-components/base.css';
import '@uvalib/web-components/uvalib-card.js';
import '@uvalib/web-components/library-weekly-hours.js';
import { connectMcpApp } from '@uvalib/web-components/mcp-app.js';
import { App } from '@modelcontextprotocol/ext-apps';
```

**zod without eval, before the SDK loads (issue #88).** The MCP Apps SDK (`@modelcontextprotocol/ext-apps`) validates messages with zod 4, and while its modules load zod tries `new Function('')` to see whether it may compile validators, before the SDK's `App` constructor turns that off. Under the App's CSP (no `'unsafe-eval'`) the attempt is caught, but the browser still reports a `securitypolicyviolation` (`script-src eval`, in Chromium and Firefox), so a test that asserts no CSP violations fails, and hosts may log it. Import `@uvalib/web-components/mcp-app/jitless.js` **first**, before the SDK and anything else that uses zod: it sets zod's `jitless` so zod never tries. It imports nothing (this package does not depend on zod): zod keeps its settings on `globalThis.__zod_globalConfig` and keeps an object already there when it loads (zod 4.6, which ext-apps 2.0 resolves; with a zod 4 that does not, this module sets a setting nobody reads and `connectMcpApp` cannot tell: put `import { config } from 'zod/v4'; config({ jitless: true });` in a module of your own, resolving the same zod the SDK uses, and import that first; the `fakeMcpHost` test below shows whether it worked). If zod loaded before it, it says so once in the console. npm only, like `mcp-app.js`.

- **The `sideEffects` pitfall.** A bundler drops a bare `import './x.js'` of a module its package's `"sideEffects"` list leaves out (a package with `"sideEffects": false`, or a list without that file, as this package's was for the example's own zod-jitless file): the import compiles to nothing and the violation is back. This package lists `mcp-app/jitless.js` in its `sideEffects`, so the bare import above is kept. Writing your own module instead, either list it in your package's `sideEffects` or import a binding from it and use it (`import { JITLESS } from './zod-jitless.js'`; `jitless.js` exports `JITLESS` too, for a bundler set to ignore `sideEffects`). Leave the SDK's `allowUnsafeEval` off.
- **What `connectMcpApp` can tell.** It warns once when zod is not jitless when it runs (the App was created with `allowUnsafeEval: true`). The usual mistake, `jitless.js` left out or imported after the SDK, it cannot see: by then the SDK's constructor has set `jitless` either way, and whether zod already tried eval stays inside zod. The test is the check: run the built App in `fakeMcpHost` and assert `await host.violations()` is empty (as `test/mcp-app-host.test.mjs` does, with a control without `jitless.js` that shows the violation; WebKit blocks it without reporting it).

**The wiring: `connectMcpApp` (issue #77).** Every App needs the same few things around the SDK's `App`: the host's theme, its safe-area insets, every link sent to the host, a message when the host refuses one, and no `javascript:` links. `@uvalib/web-components/mcp-app.js` (npm only: an App frame cannot load the CDN) does them in one call. It takes the SDK's `App` and imports nothing from the SDK, so it works with the version you install. Contributed by the Library's MCP server team (uvalib/mcp-server), from their item-details App, with their tests.

```js
import { App } from '@modelcontextprotocol/ext-apps';
import { connectMcpApp } from '@uvalib/web-components/mcp-app.js';

const app = new App(
  { name: 'UVA Library: Item details', version: '1.0.0' },
  {},
  { autoResize: true },
);
app.ontoolresult = (result) => render(result.structuredContent); // your handlers, before connect
// each tool result is a new view: start over (issue #86)
const { disconnect, resetLinkStatus } = connectMcpApp(app, {
  ready: app.connect(),
  resetOnToolResult: true,
});
```

- **Theme.** `setColorScheme('system')` at once, then the host's `theme` (below) from its first context, when `ready` (the `app.connect()` promise) resolves, and on every `hostcontextchanged`. Without `ready`, call it after `await app.connect()`: it reads `app.getHostContext()` at once.
- **Safe area.** `hostContext.safeAreaInsets` as `--uva-safe-area-top`, `-right`, `-bottom` and `-left` (px, `0px` when not given) on `<html>`, or on the `root` option's element: pad your view by them (7, below).
- **Links.** Adds `data-uva-embedded` to `<html>` if it is missing, and handles every `uvalib-navigate` (5, below): a file the App holds (a `download` link to a `data:` URL) goes to `app.downloadFile` as an MCP embedded resource; an http(s) URL (a page, a `target="_blank"` link, a file on a server) to `app.openLink`; anything else (`mailto:`, `tel:`, the frame's own origin, a URL with a user name or password) to neither. The frame never navigates. It listens on `window`, so a listener of yours on `document` runs first: cancel the event there to take a link over. `javascript:` links never run, however they are spelled (the event leaves them to the browser, and an App frame's CSP allows inline script).
- **Refusals.** When the host answers `isError` (the person declined, a blocked domain), the request fails, the host lacks the `openLinks` or `downloadFile` capability, or no host has answered yet (`ready` has not resolved: the request would wait for the SDK's timeout), a polite status says “The link couldn't be opened from here. Its address: …” (so the person can copy it) or “The file couldn't be saved from here.” (never the `data:` URL). It goes in your `<div data-uva-link-status role="status" aria-atomic="true">` if the page has one, else in one added at the end of `<body>` (or the `status` option's element; `status: null` for none), present and empty before it speaks; the next link clears it, and only the latest link's answer is shown. Focus stays on the link. `onLinkRefused({ kind: 'open' | 'download', url, download, reason: 'declined' | 'failed' | 'unsupported' })` replaces the message with your own.
- **`hostStyles`**: `true` calls `applyHostStyles(ctx.styles)` (below) with the host's first context and whenever its styles or theme change, `'check-only'` calls `applyHostStyles(ctx.styles, { colors: false })` (UVA's colours kept); with `<html data-uva-transparent>` either one lets the page paint no background where UVA's colours meet WCAG AA on the host's (where your version has transparent mode). Left out: the UVA look. `disconnect()` calls `applyHostStyles(null)`.
- **A new view: `resetLinkStatus()` (issue #86).** An App that renders a new record (a new tool result in the same frame, or a record it fetched with `callServerTool`) should start over: `resetLinkStatus()` drops the answer of every link or file still waiting for the host (no message, no `onLinkRefused`) and removes the helper's message, shown or about to be (your own content in the status region stays). Otherwise the host's late “no” to the last record's link shows under the new one. Call it where you render, or pass **`resetOnToolResult: true`** to have it called on every tool result (`ui/notifications/tool-result`): with the SDK's `addEventListener('toolresult')`, after your `ontoolresult` whenever you set it; with an older SDK, `ontoolresult` is chained, also when you set it later. If your render is asynchronous, call `resetLinkStatus()` yourself when the new view is shown. Links activated afterwards work as usual.
- **zod.** It warns once in the console if zod is not jitless when it runs (see “zod without eval” above).
- **The return value** is `disconnect()` itself, with `disconnect` and `resetLinkStatus` as properties: `const disconnect = connectMcpApp(…)` and `const { disconnect, resetLinkStatus } = connectMcpApp(…)` both work.
- **`onHostContext(ctx)`** gets the whole host context at first and on each change. **`disconnect()`** removes its listeners, the variables, the status region it added and `data-uva-embedded` if it added it. A second `connectMcpApp` in the same document replaces the first.
- Also exported, for Apps that route links themselves: `routeLink(detail, frameOrigin?)` (`{ kind: 'open', url }`, `{ kind: 'download', params }`, `{ kind: 'refuse-download' }` or `{ kind: 'ignore' }`), `downloadRequest(href, download)` (5, below), `parseDataUrl(href)` and `downloadName(download)`.

A view of catalog records can import `@uvalib/web-components/catalog.js` too ([Catalog records](#catalog-records-catalogjs): each person once, tidied titles, the availability badge), so it shows a record as Virgo and other library pages do.

The result runs under `default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:` with no request and no CSP violation (the example is tested that way, in a sandboxed 320px frame). What to leave out, because it loads from outside:

- **Page chrome.** `<site-page>` adds the Adobe Fonts (Typekit) stylesheet, the alerts script and, with `matomo-id`, Matomo; `<site-header>` shows the reversed logo from `static.lib.virginia.edu` in dark mode. An App has no site chrome: use the content components only.
- **Fonts.** Text is set in the `UVA Franklin Fallback` face (the system's Arial, or Liberation Sans, matched to Franklin Gothic's metrics with `local()`, so nothing is downloaded), which `tokens.css` and `base.css` carry. Do not add the Adobe Fonts kit.
- **Images.** The CSP allows only `data:` images: pass thumbnails as data URLs, or leave the image out of the card.
- **Lazy parts.** `<uvalib-lightbox>`'s comparison view and image regions, `<uvalib-slides>`' 3D stage and `<uvalib-map>` (Leaflet tiles) load more at run time; leave them out or check that your bundler inlined them (the example's plugin fails the build otherwise).

**2. The host's theme.** Call `setColorScheme(theme)` from `@uvalib/web-components/base.js` whenever the host tells the App its theme. `'light'` and `'dark'` pin the scheme; anything else (`undefined`, `'system'`) follows `prefers-color-scheme`, live. It sets `data-uva-color-scheme` on `<html>` (so the [dark-mode](#dark-mode) role tokens apply), stores nothing, returns the scheme now shown, and does nothing where the browser has no `light-dark()`. To start in the system's scheme before the host answers, put `data-uva-color-scheme="system"` on `<html>` yourself. Do not combine it with `<site-page>` or `<site-header>`, which own that attribute. `connectMcpApp` (above) does this for you; by hand, with the MCP Apps SDK (`@modelcontextprotocol/ext-apps`):

```js
app.onhostcontextchanged = (ctx) => {
  if ('theme' in ctx) setColorScheme(ctx.theme); // 'light' | 'dark'
};
await app.connect();
setColorScheme(app.getHostContext()?.theme); // undefined: follow the system
```

**The UVA look on a transparent page (decided, issue #80; replaces the #75 decision).** An App keeps UVA's colours, accents and Franklin fallback font: that is how people recognise the library's answers, and it follows the library's design rules. It may paint no background, as the MCP connector directory asks (the `build-mcp-app` skill's directory checklist: `html, body { background: transparent }`, `<meta name="color-scheme" content="light dark">`, the host's CSS tokens), so the host's card shows through. Since UVA's colours are only known to pass contrast on UVA's own surfaces, transparency is opt-in and checked: put `data-uva-transparent` on `<html>` (with `data-uva-color-scheme` and the `color-scheme` meta) and call `applyHostStyles` (below) on connect and on every host-context change. base.css then paints `<html>` with `--uvalib-page-background` and `<body>` with nothing; `applyHostStyles` makes it `transparent` in each scheme only where every colour that sits on the page (text, muted text, links and utility links at 4.5:1; the outline buttons' blues at 4.5:1, issue #85: the secondary button's label and border, and a toggle's while off, at rest (`--uva-color-button-bg`, also the subtle button's border and the filled button), on hover (`--uva-color-button-hover-bg`) and pressed (`--uva-color-accent-bg`, also a selected chip's fill); the focus ring, current marker and control borders at 3:1; chips, tags, badges and messages otherwise sit on fills of their own) meets WCAG AA on each of the host's opaque backgrounds (`--color-background-primary`, `-secondary`, `-tertiary` in `hostContext.styles.variables`), and paints the opaque surface (UVA's, or the host's where mapped) wherever one would fail, or where a host background is see-through (what shows through it cannot be judged), with one console warning naming every failing pair and its contrast. Without `data-uva-color-scheme` the page shows UVA's light colours in either scheme, and is judged that way. Without host backgrounds it uses the computed backdrop where the page can read it (the browser canvas in a top-level page; what is behind a same-origin frame, in the scheme shown); a cross-origin frame cannot see its host, so that scheme stays opaque. Until the first call the page is opaque. In light, UVA's own darker shades come first when they are all that keeps the page from being transparent: the orange focus ring and current marker take the darker orange (#B35900), and the button blue (#007BAC) the dark blue-alt (#005679), with the darkest (#141E3C) for its hover so hover still differs; on a cream `--color-background-secondary` such as `#f5f4ef`, where #007BAC is 4.31:1, the page stays see-through with the darker blue. The result's `transparent` (`{ light, dark }`) and `opaque` (the reasons) say what it decided. A browser draws a frame transparent only when the frame's colour scheme matches the `<iframe>` element's in the host, so call `setColorScheme(ctx.theme)` too. Test it with `strictAxe(page, { frame: 'iframe', backdrop: 'host' })` on light and dark test hosts, on each host background the App may sit on (`fakeMcpHost`'s `paint: 'styles'` and `surface`).

`applyHostStyles(styles, { colors: false })` reads the host's backgrounds only for that decision (the UVA look throughout). Without `{ colors: false }` it also takes the host's neutral colours from `hostContext.styles.variables` (opt-in, issue #75), with or without `data-uva-transparent`:

| Host variable                  | Role tokens                                      | Used only when                                                       |
| ------------------------------ | ------------------------------------------------ | -------------------------------------------------------------------- |
| `--color-background-primary`   | `--uva-color-surface`                            | every colour on it still passes (below), UVA's kept ones included    |
| `--color-background-secondary` | `--uva-color-surface-raised`                     | the same                                                             |
| `--color-text-primary`         | `--uva-color-text`, `--uva-color-input-text`     | 4.5:1 on the surface, raised surface, hover and table-stripe colours |
| `--color-text-secondary`       | `--uva-color-text-muted`                         | the same                                                             |
| `--color-border-primary`       | `--uva-color-control-border`                     | 3:1 on the surface and raised surface (WCAG 1.4.11)                  |
| `--color-border-secondary`     | `--uva-color-border`, `--uva-color-table-border` | given for both schemes (decorative rules: no contrast minimum)       |

Everything else stays UVA's: links (which must keep 4.5:1 on a host surface, or that surface is not used), the focus ring and current-item marker (3:1; on a light host surface where the brand orange falls under 3:1 they take UVA's darker orange, #B35900), the outline buttons' blues (4.5:1; on a light host surface where #007BAC falls short it takes #005679, hover #141E3C), the accent, button, alert, badge and brand colours, and the font (`--font-sans` is ignored). Values may be any CSS colour, `light-dark()` pairs and `var()` of the host's other variables included; the light and dark schemes are checked separately. A host colour that would fail WCAG AA keeps UVA's for that scheme, with one console warning naming the pair and its contrast; the call returns `{ applied, skipped, transparent, opaque }`. The tokens are set as inline custom properties on `<html>` (allowed under the App's CSP), as `light-dark()` pairs, so `setColorScheme` still picks the scheme. Each call replaces the last; `applyHostStyles(null)` goes back to the UVA look. Called with no argument it reads the host's variables from `<html>`, where the SDK's `applyHostStyleVariables(ctx.styles.variables)` puts them, so it also works after that helper. It does nothing where the browser has no `light-dark()`.

```js
import { applyHostStyles, setColorScheme } from '@uvalib/web-components/base.js';

app.onhostcontextchanged = (ctx) => {
  if ('theme' in ctx) setColorScheme(ctx.theme);
  if ('styles' in ctx) applyHostStyles(ctx.styles); // opt-in: the host's neutral colours (and, with data-uva-transparent, the checked transparent page)
};
await app.connect();
const ctx = app.getHostContext();
setColorScheme(ctx?.theme);
applyHostStyles(ctx?.styles);
```

**3. Data in, no fetching.** An App reaches data only through its host, so the elements that fetch take the same JSON they would have fetched as a `data` property, and then make no request at all (no fetch, no alerts script, no retry timer). The MCP server can pass the upstream answer straight through.

| Element                  | `data`                                                                                                                                                                                                                                                                       |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `<library-weekly-hours>` | `{ libraries, hours }`: the library website's JSON:API answer (`/jsonapi/index/default_index?filter[type]=library&page[limit]=100`, or an array of `LibraryInfo`) and LibCal's `/api/1.0/hours/{ids}?from=…&to=…` answer for the week shown, or the simple hours shape below |
| `<site-hours-section>`   | the same, with today in `hours`                                                                                                                                                                                                                                              |
| `<events-section>`       | LibCal's events answer (`{ events: [...] }`, from `events` or `event_search`), or its `events` array; `limit` applies and ended events are left out, `category` and `query` are not applied (filter on the server)                                                           |
| `<site-alerts>`          | the alerts project's `alerts.json` (`{ alerts, regional }`), or an array of `{ uuid, title, body, severity }`; regional alerts that are not `inactive` are all shown (there is no page URL to match: pass only those that apply)                                             |

**The simple hours shape.** A server that returns its own records rather than the upstream answers can give either hours element this small shape instead, part of the API (`SimpleHoursData`, `SimpleHoursLibrary` and `SimpleHoursDay` in the types). The output, the states and `uvalib-data-request` are the same as with the upstream JSON.

```json
{
  "libraries": [
    {
      "id": "clemons",
      "name": "Clemons Library",
      "url": "https://www.library.virginia.edu/libraries/clemons",
      "days": [
        { "date": "2026-12-14", "status": "open", "open": "07:00", "close": "02:00", "note": "" }
      ]
    }
  ]
}
```

| Field                  | Meaning                                                                                                                                                                                                      |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `id`                   | The library's slug (`clemons`): what `library-slug` matches, and what a space's `parent` names. Unique.                                                                                                      |
| `name`, `shortName`    | Its name; `<site-hours-section>` shows `shortName` when given.                                                                                                                                               |
| `url`                  | Its page: links a space's row in the weekly table, and "See site" for a library without `days` in `<site-hours-section>`. Use absolute URLs in an App (a frame has no library site to resolve `/…` against). |
| `parent`               | The `id` of the library this is a space in: `<library-weekly-hours>` shows each space as a row under Building hours.                                                                                         |
| `priority`, `type`     | For `<site-hours-section>`: `priority` above 0 keeps a library in `limited` (lower first), `type` (`Library`, `space`, `other-professional`) is what `place-type` matches.                                   |
| `hoursInfo`            | HTML about the hours of a library without `days`, reduced to links, paragraphs, line breaks, bold and italic.                                                                                                |
| `days`                 | Its days. Leave it out for a library with no hours calendar; an empty array is a calendar with no days yet (the element asks for them).                                                                      |
| `days[].date`          | `YYYY-MM-DD`, in America/New_York.                                                                                                                                                                           |
| `days[].status`        | `open`, `closed`, `by appointment` or `24 hours` (any case), shown as "7am - 2am", "closed", "By Appt" and "24 Hours"; other text is shown as given.                                                         |
| `days[].open`, `close` | `HH:MM` on a 24-hour clock, New York time; a close at or before the open is after midnight. `ranges: [{ open, close }, …]` instead for several spans in a day. An open day without valid times shows "open". |
| `days[].note`          | Accepted, not shown (as LibCal's own notes are not).                                                                                                                                                         |

`data.hours` is not read with the simple shape. A library missing a day the element shows is treated as LibCal data missing it: `<library-weekly-hours>` stays loading and asks for the week (`{ reason: 'range', from, to, library }`), `<site-hours-section>` asks for today.

- **`no-fetch`** (attribute): host data from the start. Put it in the App's HTML, so an element never starts a fetch before the tool result arrives; it shows its loading state until `data` is set. `data = null` means the same. Clearing both (`data = undefined`, no `no-fetch`) goes back to fetching.
- **`error`** (attribute or property, the hours and events elements): show the element's error state. Retry then fires `uvalib-data-request` with `{ reason: 'retry' }` instead of fetching; answer it as below.
- **`uvalib-data-request`** (bubbles, composed): the element needs data it was not given. `<library-weekly-hours>` sends `{ reason: 'range', from, to, library }` when the visitor pages to a week `data.hours` does not cover (it stays loading, the previous week's rows kept, until data covering it is set), and `<site-hours-section>` when the data has no hours for today. Dates are `YYYY-MM-DD` in America/New_York. Call your server tool with them.
- **Answer with `supply(request, answer)` (issue #89).** Each detail also carries `request`, the request's id (read-only and not enumerable: an App that passes `e.detail` on as the tool's arguments sends what it always did; a spread or `JSON.stringify` leaves it out, so read it first). `el.supply(request, { data })` sets `data` (and clears `error`; merge the weeks if you like: the element reads the week it shows); `el.supply(request, { error: true })` shows the error state, for a call that failed (`callServerTool` throws, or its result has `isError: true`), whose Retry asks again. Either applies only if the element still wants that answer, `el.isCurrent(request)`: the latest request it made, not answered yet, for the week (or day) it still shows, which data set since does not cover. Otherwise it is ignored and `supply` returns `false`. So a slow answer can never replace the week shown: paging on to a week the data lacks (request A) and back to one it has (no request) makes A stale, where the old pattern (drop an answer only when a newer request was made) let A's data replace the data, or its failure put the covered week in its error state. Setting `data` and `error` directly works as before, without that check. `<library-weekly-hours>` does not wait for ever in any case: if no data covering the week it asked for is set within 30 seconds, it shows its error state by itself (the request stays current: a late answer still shows), so a failure you did not catch, or a host with nothing listening, never leaves it loading and `aria-busy`. `<site-hours-section>` stays ready meanwhile (a library without today's hours says “Hours unavailable”), and has no Retry, so `supply(request, { error: true })` leaves its list as it is (it asks again the next day); `<events-section>` only asks on Retry, from its error state, and its request goes stale once `data` is set again.
- States stay as on the web: `state` is `loading` until data arrives, then `ready`, `empty` (events) or `error`. Alert bodies are reduced to the alerts allowlist (by `setHTML()`, or an inert parse where the browser has none), so a body cannot add a script, handler or image. Dismissed alerts are remembered in `localStorage` when the frame has it, else for the page's life.

```html
<library-weekly-hours library-slug="clemons" no-fetch></library-weekly-hours>
<script type="module">
  const hours = document.querySelector('library-weekly-hours');
  app.ontoolresult = (result) => {
    if (result.isError) hours.error = true;
    else hours.data = result.structuredContent.hours;
  };
  hours.addEventListener('uvalib-data-request', async (e) => {
    const { request, reason, from, to, library } = e.detail;
    let answer;
    try {
      const result = await app.callServerTool({
        name: 'library_hours',
        arguments: { reason, from, to, library },
      });
      const data = result.isError ? undefined : result.structuredContent?.hours;
      answer = data ? { data } : { error: true }; // error: the error state; its Retry asks again
    } catch {
      answer = { error: true };
    }
    hours.supply(request, answer); // ignored if the visitor has moved on (issue #89)
  });
</script>
```

`<bento-box>` is not for Apps: it reads and pushes the page URL and its "See all" buttons submit forms to Virgo. Show search results as a list of `<uvalib-card>`s instead.

**4. Narrow frames whose height follows the content.** Create the SDK's `App` with `{ autoResize: true }` so the host's frame height follows the content, pad your `<main>` by `hostContext.safeAreaInsets` (`{ top, right, bottom, left }` in px: notches, the composer overlay; `connectMcpApp` gives them as `--uva-safe-area-*`), and put `data-uva-embedded` on `<html>`. `base.css` then drops `body { min-height: 100vh }`, which would keep a content-sized frame from ever shrinking (and can grow it in a loop), and while a `<uvalib-dialog>`, `<uvalib-filter-drawer>`'s panel or `<uvalib-lightbox>`'s viewer in the document is open it holds `min-height: var(--uvalib-embedded-dialog-min-height, 32rem)` on the body, so the host grows the frame enough to show the modal (it sits in the top layer, out of the page's flow; put these elements in the document, not inside another shadow root, and treat the height as a hint: a host may cap it). While a `<uvalib-combobox>`'s suggestions are open, the body gets `padding-block-end: var(--uvalib-embedded-popup-room, 19rem)` and the list is capped at 18rem rather than 60% of the (short) frame (`--uvalib-combobox-popup-max-block-size`), so the list fits under the field even at the end of the content; the frame shrinks back when it closes. All four are tested in a 320px frame that starts 120px tall. Cards (selectable too), the pager, filters, chips, metadata, citations, dialogs, `<uvalib-confirm>`, `<uvalib-tree>`, `<uvalib-time-slots>`, `<uvalib-popular-times>`, badges, the results toolbar, `base.css` result rows and tables reflow at 320px edge to edge with no sideways scroll, and their height does not follow the frame's (tested). Two things to do yourself:

- `<library-weekly-hours>`' week table is wider than 320px: wrap it in `<div class="uvalib-table-scroll" role="region" tabindex="0" aria-labelledby="…">` so it scrolls sideways in its own region, as for any wide table.
- Links stay ordinary links, but a sandboxed frame may not be allowed to navigate. `connectMcpApp` sends them to the host; by hand, listen for `uvalib-navigate` and ask the host to open the URL (below).

**5. Links: one `uvalib-navigate` event.** With `data-uva-embedded` on `<html>`, every link click in the document (a primary click, Enter on a link, a modified or a middle click) fires `uvalib-navigate` on the link before the browser follows it: cancelable, bubbling and composed, so one listener on `document` gets the links inside every component's shadow root as well as your own. `detail` is `{ href, download, source, relative? }`: `href` the absolute URL to open; `download` the link's `download` attribute (`null` when it has none, else a file name or `''`); `source` the tag of the component the link belongs to (`uvalib-metadata`, …), or `null` for a link in your own markup; `relative: true` when the href as written was relative (left out otherwise). Cancel it and the frame does not navigate. `connectMcpApp` (above) is that listener. Routing by hand, note that `app.downloadFile` takes MCP resources, `{ contents: [{ type: 'resource', resource: { uri: 'file:///name', mimeType, blob | text } }] }` (ext-apps' `ui/download-file`), not a name and content (issue #78): `downloadRequest(href, download)` builds it from a `data:` URL, parameters included (`data:text/csv;charset=utf-8;base64,…`), base64 as `blob` and percent-encoded text as `text`, the file name without folder parts:

```js
import { App } from '@modelcontextprotocol/ext-apps';
import { downloadRequest } from '@uvalib/web-components/mcp-app.js';

const app = new App({ name: 'UVA Library: Item details', version: '1.0.0' });
document.addEventListener('uvalib-navigate', async (e) => {
  e.preventDefault(); // the frame stays put
  const { href, download } = e.detail;
  const file = download !== null ? downloadRequest(href, download) : null;
  let result;
  try {
    if (file)
      result = await app.downloadFile(file); // a file the App holds
    else if (/^https?:/.test(href))
      result = await app.openLink({ url: href }); // a page, a server file
    else return; // mailto:, tel:…
  } catch {
    result = { isError: true };
  }
  // Refused: say so. Never show a data: URL; show a page's address so the person can copy it.
  if (result.isError) showRefusal(file ? "The file couldn't be saved from here." : href);
});
```

The sandbox blocks `window.open()`, `<a target="_blank">` and `<a download>`, so those links fire the event like any other (the lightbox's "Full size", metadata's and the citation's download links); `download` tells an App which ones are files.

- Relative links resolve against the library site, not the frame (in a sandboxed frame the browser would resolve them against the sandbox's own address, and in an `about:srcdoc` frame against the host's page): `<site-hours-section>`'s `/hours` is `https://www.library.virginia.edu/hours`, and so are the root-relative library and space links the hours elements make from the website's `internal:/…` and `entity:node/N` links. Your own markup's relative links too (issue #79): `<a href="/help">` arrives as `https://www.library.virginia.edu/help` with `relative: true`, so an App can open it, or tell it apart and not; write absolute URLs for pages elsewhere. Put `data-uva-link-base="https://…/"` on `<html>` for another base (an absolute URL; anything else is ignored); `resolveLink(href)` from `@uvalib/web-components/base.js` gives the same answer. Links in your own markup, and in content you put in `<site-page>`, `<site-style>`, `<uvalib-dialog>`, `<uvalib-confirm>`, `<uvalib-tabs>`, `<uvalib-slides>`, `<uvalib-filter-drawer>` or `<uvalib-list-filter>`, are yours (`source: null`); an absolute one's `href` is what the browser would follow. Links you give the components that draw them (breadcrumbs, contents, tags, chips, cards, metadata, map, photo grid, tree…) are the component's.
- Not fired for in-page links (`#…`), empty and `javascript:` hrefs, `data-uvalib-dialog` openers (they open their dialog), or a click already canceled: a component's own event (`uvalib-card-navigate`, `uvalib-pager-navigate`, `uvalib-breadcrumbs-navigate`, `uvalib-contents-navigate`, `uvalib-tag-list-navigate`, `uvalib-tree-activate`) fires first, and canceling it (to route inside the App, as for paging) means no `uvalib-navigate`. A lightbox thumbnail opens the lightbox and is not a navigation. Card and pager events fire for plain clicks only; `uvalib-navigate` also covers modified and middle clicks, which a sandbox would otherwise drop. `<uvalib-qr>`'s `download()` clicks a base64 `data:` link inside the element, so it arrives as `uvalib-navigate` with `download` set (`qr-code.svg`) and `source: 'uvalib-qr'`.
- Not canceled, the link is followed; a relative link is first pointed at the link base, so even a frame that is allowed to navigate goes to the library's page, not its own origin's.
- Listen on `document` (or lower), not in the capture phase: one listener in the bubble phase runs after the components', which is the order above. (`connectMcpApp` listens on `window`, after yours.) Remove any click listener that walks `composedPath()` for links: it is no longer needed.
- Copy buttons (`<uvalib-copy>`, a `<uvalib-metadata>` row's `copy`, Copy citation) need the host's clipboard permission: ask for it in the App resource's `_meta.ui.permissions.clipboardWrite`, so the host adds `allow="clipboard-write"` to the frame. Not every host supports that key, and a host may refuse it, so treat a blocked clipboard as the usual case: then the value is selected and the status says how to copy it with the keyboard, and the clipboard is not called where the browser can tell (no "Permissions policy violation" in the console).

**5. Superseded views: make them inert.** Each tool call mounts a new App view, and the older ones stay live in the conversation: a click in an old `<uvalib-confirm>` could still book the room, an old `<uvalib-time-slots>`, `<uvalib-tree>` or selectable card grid could still change what the model thinks is chosen. When a newer view of the same tool appears, set `inert` on the old view's root (its `<main>`) and say so outside it. Under `inert` the browser takes away clicks, keys and focus and drops the view from the accessibility tree; `<uvalib-confirm>` also ignores a scripted `click()` and announces nothing even if the app still sets its `state` (tested, with the time slots, tree and selectable cards). Guard your own outbound calls too, again after each `await`. The build-mcp-app skill detects a newer view with a `BroadcastChannel`, which reaches only views of the same origin: a frame with an opaque origin (`sandbox` without `allow-same-origin`, as some hosts serve Apps) cannot hear another one, so there let the server decide instead (it knows the latest call: have the final-action tool refuse a stale view's request).

```html
<p id="superseded" class="uvalib-message uvalib-message--info" hidden>
  A newer version of this view is further down the conversation.
</p>
<main>…<uvalib-confirm heading="Book this room">…</uvalib-confirm></main>
<script type="module">
  const view = document.querySelector('main');
  const seq = Date.now() + Math.random();
  try {
    const channel = new BroadcastChannel('uva-library-book-room'); // one name per tool
    channel.onmessage = (e) => {
      if (e.data?.seq > seq) {
        view.inert = true;
        document.querySelector('#superseded').hidden = false;
        channel.close();
      }
    };
    channel.postMessage({ seq });
  } catch {
    // No BroadcastChannel in this frame: only the server can tell this view is stale.
  }
  const send = (message) => (view.inert ? undefined : app.sendMessage(message));
</script>
```

**6. Events to App messages.** The components never talk to the host: they fire events, and the App turns each into one SDK call. Which call is which (the build-mcp-app skill's guidance on the `App` class):

| The component fires                                                                                                                                             | The App calls                                                                                                                                             | Because                                                                                            |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| a selection change: `uvalib-selection-change` (cards, `uvalib-card-grid`), `uvalib-tree-selection-change`, `<uvalib-time-slots>`' `change`                      | `app.updateModelContext({ content: [{ type: 'text', text }] })` with the whole current choice (each call replaces the last)                               | the model should know what is chosen, without a chat message for every tick                        |
| a final action: `uvalib-confirm`                                                                                                                                | `app.callServerTool(…)`, then set the panel's `state` (and `message`); `app.sendMessage(…)` too when the conversation should go on                        | the action is the server's; the panel shows its outcome; a message makes the model answer          |
| a data request: `uvalib-data-request`, `uvalib-time-slots-day` (`available: false`), `uvalib-tree-load`                                                         | `app.callServerTool(…)`, then set `data`, `items` or `supply(…)` (a failure: `error = true`, `loading = false`, a rejected promise)                       | data the view needs and the model does not (mark such helper tools `_meta.ui.visibility: ['app']`) |
| a link: `uvalib-navigate` (see the uvalib-navigate section, where your version has it), `uvalib-card-navigate`, `uvalib-pager-navigate`, `uvalib-tree-activate` | `connectMcpApp`; by hand, cancel it (`preventDefault()`), then `app.openLink({ url: e.detail.href })`; a tree node without `href` is not a link: leave it | the sandbox blocks navigation, `window.open` and `target="_blank"`                                 |

```js
const view = document.querySelector('main'); // made inert when superseded (5, above)
const panel = document.querySelector('uvalib-confirm');
const booking = { room: 'room-314', start: '2026-12-14T14:00', minutes: 60 };
panel.addEventListener('uvalib-confirm', async () => {
  let result;
  try {
    result = await app.callServerTool({ name: 'book_room', arguments: booking });
  } catch {
    panel.state = 'unknown'; // no answer: it may have gone through
    return;
  }
  if (result.isError) {
    // Have the tool return isError only when nothing was booked: Try again is then safe.
    panel.message = result.content?.[0]?.text ?? '';
    panel.state = 'failed';
    return;
  }
  panel.message = `Booking reference ${result.structuredContent.id}.`;
  panel.state = 'done';
  if (view.inert) return; // superseded while it ran: the booking stands, no chat message
  app
    .sendMessage({ role: 'user', content: [{ type: 'text', text: 'I booked Room 314.' }] })
    .catch(() => {}); // the outcome is shown either way
});
// One context for the whole view: each update replaces the last.
const choice = { records: [], room: null };
const tell = () =>
  app
    .updateModelContext({ content: [{ type: 'text', text: JSON.stringify(choice) }] })
    .catch(() => {});
document.addEventListener('uvalib-selection-change', (e) => {
  choice.records = e.detail.selected;
  tell();
});
document.querySelector('uvalib-time-slots').addEventListener('change', (e) => {
  choice.room = e.detail.selection;
  tell();
});
```

A plain yes or no is not a widget: ask it with MCP elicitation, which needs no UI code and works in any host that supports it. `<uvalib-confirm>` is for a rich review (what, where, when, for whom, the rules) and an outcome the visitor has to see.

**7. Size, one view per tool, and payload.**

- **Height.** Create the App with `new App(info, capabilities, { autoResize: true })`, so the host's frame follows the content (with `data-uva-embedded`, above). Read `app.getHostContext()?.containerDimensions` (`height` or `maxHeight`, `width` or `maxWidth`, in px) and keep the view within it; for the connector directory, an inline view is at most 500px tall with no nested scrolling areas (a wide table's sideways region is fine): page long lists with `<uvalib-pager mode="load-more">` rather than a scrolling box.
- **Safe areas.** Pad the view's root (not `<body>`, whose padding `base.css` uses for an open combobox list) by `hostContext.safeAreaInsets` (`top`, `right`, `bottom`, `left`, in px), which keeps it clear of notches and the message composer. With `connectMcpApp` they are CSS variables on `<html>`, kept up to date:

  ```css
  main {
    padding: calc(0.75rem + var(--uva-safe-area-top, 0px))
      calc(1rem + var(--uva-safe-area-right, 0px)) calc(0.75rem + var(--uva-safe-area-bottom, 0px))
      calc(1rem + var(--uva-safe-area-left, 0px));
  }
  ```

  By hand, use one `hostcontextchanged` listener (`app.addEventListener`) for the theme and the insets, and apply `app.getHostContext()` after `connect()` as well: the first context comes with the handshake, not as an event.

- **One focused view per tool.** A picker picks, a confirm panel confirms: one tool, one view, one result shape, which the model reasons about far better than a view that does everything. The server side (registering the tool and its `ui://` resource, app-only helper tools, annotations, the directory checklist) is in the build-mcp-app skill.
- **Payload.** Hosts cap a tool result's text (about 150,000 characters in claude.ai and Claude Desktop, about 25,000 tokens in Claude Code); over the cap the host puts a file pointer in its place and `JSON.parse` in the App fails with no hint why. Pass the compact shapes, not raw upstream lists: `LibraryInfo[]` with only the libraries shown (rather than the website's full JSON:API list) and LibCal's hours for the week shown only (all calendars over a few weeks is easily 100 KB; the simple hours shape, where your version has it, is smaller still: see Library hours), events already filtered and limited on the server, and images as small `data:` thumbnails. Fetch more through `callServerTool` when the visitor asks (another week, Load more).

## Analytics

`<site-analytics>` and `<uvalib-analytics>` are one element under two names (`site-analytics.js`, `uvalib-analytics.js`; npm `@uvalib/web-components/site-analytics.js`, `…/uvalib-analytics.js`). It has no visual output: it loads Matomo (`https://analytics.lib.virginia.edu/matomo.js`), records the page view and forwards the events below to Matomo.

```html
<script
  type="module"
  src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-analytics.js"
></script>
<uvalib-analytics matomoid="10"></uvalib-analytics>
```

- **Attributes.** `matomoid`: the Matomo site id; without it, the site whose URL the page is under (the library's site registry), and with none, the element does nothing. `matomourl` (default `https://analytics.lib.virginia.edu/`, ending in `/`): the Matomo server. `spa`: no page view on load; a single-page app records each view with a pageview event. `spa="auto"`: the element records them itself, one on load and one per same-document route change (see below). `variables`: custom dimensions as a JSON object, `variables='{"1":"staff"}'`, set before the page view. `downloads="event"`: count downloads without their URLs (see below).
- **Events.** Both tags listen on `document` for both families, `uvalib-analytics-*` (the original names) and `site-analytics-*`. Fire them bubbling and composed from anywhere, or with `trackEvent(el, parts)` and `trackSearch(el, query, category?, count?)` from `@uvalib/web-components/base.js` (which follow the opt-outs below; `analyticsAllowed(el)` tells you whether `el` may report), or the mixins (`UvalibAnalyticsMixin`: `_analyticsEvent`, `_analyticsSearch`, firing `uvalib-analytics-*`; `SiteAnalyticsMixin`: `analyticsEvent`, `analyticsSearch`, firing `site-analytics-*`).
  - `…-event`: `detail: { event: [category, action, name?, value?] }` (`track` is accepted as the old name), a Matomo `trackEvent`.
  - `…-search`: `detail: { searchQuery, searchCategory?, resultCount? }`, a Matomo site search; an unknown count (null or missing) is sent as Matomo's "unknown".
  - `…-pageview`: `detail: { customTitle?, referrer? }`, a page view; the title defaults to the document's, a referrer without `http` is a path on this origin, and with none the document's referrer is used.
  - `…-content`: `detail: { name, piece, target?, interaction? }`, a Matomo content impression (`trackContentImpression`), or with `interaction` a `trackContentInteraction`; `trackContent(el, { name, piece, target?, interaction? })` from `@uvalib/web-components/base.js` fires it.
- **Site search in your own search UI: `createSearchTracker`.** `<bento-box>` and `<uvalib-pagefind-search>` report their searches; a page with its own search box uses `createSearchTracker({ element?, debounce? })` from `analytics.js` (CDN `https://unpkg.internal.lib.virginia.edu/web-components/v1/analytics.js`, npm `@uvalib/web-components/analytics.js` or `base.js`) rather than calling `trackSearch` itself. It sends one Matomo site search per search the visitor settles on, with the result count (0 included) and a category, through `trackSearch`, so the opt-outs below apply; the query goes only into Matomo's site-search keyword, never into an event. Each method takes `{ query, count?, category?, key? }`:
  - `typed(search)`: search-as-you-type; sent once the results have stayed the same for `debounce` ms (default 1000), and a later call replaces it.
  - `settled(search)`: a submitted or server-backed search, when its results arrive; sent at once.
  - `restored(search)`: the page opened from a link with a query, or Back/Forward; nothing is sent, and the same search again (Enter) is not counted.
  - `cancel()`: the field was cleared or the search failed; a typed search still waiting is dropped. Send nothing for errors.
  - `reset()`: forget the last search sent, so the same one counts again.

  A search is never sent twice in a row for the same `key` (default: the query and the category); pass the query and the active filters as `key` when filters make a new search. `element` (default `document`) is where it reports from, so a `no-analytics` ancestor silences it.

  ```html
  <script type="module">
    import { createSearchTracker } from 'https://unpkg.internal.lib.virginia.edu/web-components/v1/analytics.js';
    const form = document.querySelector('#search');
    const tracker = createSearchTracker({ element: form });
    const fromUrl = new URLSearchParams(location.search).get('q');
    if (fromUrl) tracker.restored({ query: fromUrl, category: 'Keyword', count: show(fromUrl) });
    form.q.addEventListener('input', () => {
      const query = form.q.value;
      if (!query.trim()) return tracker.cancel();
      tracker.typed({ query, category: 'Keyword', count: show(query) });
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const results = await search(form.q.value); // your own search
        tracker.settled({ query: form.q.value, category: 'Keyword', count: results.length });
      } catch {
        tracker.cancel(); // never on an error
      }
    });
  </script>
  ```

- **Nothing is lost or counted twice.** Every call goes through Matomo's `_paq` queue, which matomo.js replays when it loads, so events fired before it arrives are kept (and nothing waits for it if it is blocked). However many analytics elements a page has, from any copy of this library (an npm build next to a CDN script, two CDN versions), matomo.js is loaded and the page view recorded once and only one element forwards each event; if it is removed, the next one takes over. A Matomo snippet already on the page (a `matomo.js` script, or a `_paq` that sets a site id) is used as it is: nothing is loaded or recorded again, and the element only forwards the events.
- **Matomo's own link tracking** (`enableLinkTracking`, on unless `spa` or `downloads="event"`, as in the old element) still records clicks on links to other sites and downloads with their URLs, result links included. Besides Matomo's own download types (pdf, doc*, xls*, ppt*, …), links to the library's file types count as downloads: epub, mobi, csv, tsv, json, xml, zip, tar, gz, mp3, mp4, m4a, tif, tiff, jp2, mrc, ris, bib and txt (`addDownloadExtensions`). The components' own events never carry titles or URLs.
- **`downloads="event"`: downloads without their URLs.** Opt in when file URLs carry ids you do not want in analytics (`<site-analytics downloads="event">`, `<uvalib-analytics downloads="event">`, or `<site-page matomo-id="N" matomo-downloads="event">`). Matomo's link tracking is then left off (no `enableLinkTracking`, no `addDownloadExtensions`), and the element sends instead:
  - for a left or middle click on a download, the event `['download', '<extension>']`: no URL and no file name. A download is a link with the `download` attribute (the extension of its file name, else of its URL, else `file`) or a link to a file of the types above (Matomo's and the library's), in light or shadow DOM;
  - for a click on a light DOM link to another site, Matomo's outlink (`trackLink`, with the URL), as its link tracking would have; with `spa` there are none, as before.

  Links with Matomo's `matomo_ignore` class, and links under `no-analytics`, send nothing. A `data-uvalib-track` on the link still sends its own event too, so a fixed label can go with it (`data-uvalib-track="bov,pdf-download,result"`). Default: unchanged. It has no effect when a Matomo snippet is already on the page.

- **`spa="auto"`** records a page view on load and on every same-document route change (`history.replaceState`, such as a search page syncing its filters to the URL, and reloads are never page views): a hash change, Back and Forward (`popstate`), the Navigation API's `currententrychange` where the browser has it, and `history.pushState` (wrapped once per page, shared by every copy of this library, and left in place). The view is recorded on the next frame, so the title the app sets right after navigating is the one counted, with the URL as the custom URL and the previous view's URL as the referrer. A change to the URL already counted (`replaceState`, a second `pushState` to the same URL, the several events one Back fires) is not counted again. Opening `<uvalib-lightbox url-param>` pushes one history entry, so this counts that open as a page view; stepping through the images replaces the entry and is not another view. Bare `spa` keeps its meaning: no automatic views.
- **`data-uvalib-track` for host content.** A click on an element with `data-uvalib-track="category,action[,name[,value]]"`, or on anything inside it, sends that Matomo event (the nearest tagged element wins; `value` must be a number). It works in light and shadow DOM (one capture-phase listener on `document`, reading the click's composed path) and needs an analytics element on the page. Use your site's name or the widget as the category and a fixed verb as the action, and never put titles, URLs or personal data in it: `<a href="/spaces" data-uvalib-track="home-page,banner-click,Study spaces">`.
- **`<site-page matomo-id="N">`** (and optional `matomo-url` and `matomo-downloads`) adds one `<site-analytics>` for that site and loads its code only then. Off by default. While that code loads, what the components report is kept and handed over, so an early bento search is not lost. If the page already has a `<site-analytics>` or `<uvalib-analytics>` (including the old v0.0.12 one), site-page adds none and that element does the recording.
- **What the library's components send.** They only fire `uvalib-analytics-*` events, so nothing happens without an analytics element (the old v0.0.12 element records them too). Every event is `[category, action, name?, value?]`: the category is the component's tag, the action a fixed verb, the name a short label from the library's own chrome or data (never a URL, never typed text), the value a number. Each one follows a visitor's action or a real failure: nothing is sent on render, re-render, the initial state or a restored one (a filter value set by the app, a remembered colour scheme). Errors are sent once per element and kind of failure.

  | Component                                    | Action                                                                                                                            | Name                                                                                                                                                                            | Value                                                         |
  | -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
  | `site-header`                                | `link-click` (a utility or site link)                                                                                             | the link's label                                                                                                                                                                |                                                               |
  | `site-header`                                | `menu-open` (the phone Menu popover)                                                                                              |                                                                                                                                                                                 |                                                               |
  | `site-header`                                | `skip-link`, `logo-click`                                                                                                         |                                                                                                                                                                                 |                                                               |
  | `site-header`                                | `color-scheme`                                                                                                                    | `light`, `dark` or `system`                                                                                                                                                     |                                                               |
  | `site-main-nav`                              | `menu-open` (a group opens, not closes)                                                                                           | the group's label                                                                                                                                                               |                                                               |
  | `site-main-nav`                              | `link-click`                                                                                                                      | `Group > Link` (a top-level link: its label)                                                                                                                                    |                                                               |
  | `site-footer`                                | `link-click` (not the pre-footer's)                                                                                               | `Column: Link`, e.g. `About: Staff directory`; `Contact us: Phone`, `Contact us: Email`; `Social: Facebook`, `Social: Instagram`                                                |                                                               |
  | `uvalib-breadcrumbs`                         | `link-click`                                                                                                                      | `level N` (never the label)                                                                                                                                                     | N, from 1                                                     |
  | `uvalib-card`                                | `card-click`                                                                                                                      | `single`, or the card's place in its grid (`1`, `2`, …); never the title or URL                                                                                                 | that place, from 1, in a grid                                 |
  | `uvalib-card`                                | `card-select`, `card-unselect` (a visitor ticks or clears a selectable card)                                                      | `single`, or the card's place in its grid; never the title, id or URL                                                                                                           | that place, from 1, in a grid                                 |
  | `uvalib-card-grid`                           | `selection-clear` (Clear selection)                                                                                               | (empty)                                                                                                                                                                         |                                                               |
  | `uvalib-confirm`                             | `confirm`, `retry` (Try again), `cancel`; list mode also `results`                                                                | (empty); list mode: `items` (confirm, retry), or `done`, `failed`, `unknown` (results); never the heading, summary, message, titles or ids                                      | list mode: the count                                          |
  | `uvalib-pager`                               | `page-change`                                                                                                                     | `next`, `previous` or `number` (never the label or URL)                                                                                                                         | the page, for `number` only                                   |
  | `uvalib-pager`                               | `load-more`                                                                                                                       | (empty)                                                                                                                                                                         | the next page                                                 |
  | `uvalib-show-more`                           | `show-all`, `show-fewer` (the button; the link in `href` mode: `show-all`)                                                        | (empty); never the noun or the items                                                                                                                                            | the number of items (the link: `total`, else the items shown) |
  | `uvalib-tabs`                                | `change`                                                                                                                          | the tab's label (capped at 100 characters; not a URL)                                                                                                                           |                                                               |
  | `uvalib-contents`                            | `link-click`                                                                                                                      | `level N` (never the label or URL)                                                                                                                                              | N, from 1 (the top level)                                     |
  | `uvalib-contents`                            | `toggle` (the narrow-screen disclosure)                                                                                           | `open` or `close`                                                                                                                                                               |                                                               |
  | `uvalib-metadata`                            | `copy-citation` (downloads are left to Matomo's, or to `downloads="event"`)                                                       |                                                                                                                                                                                 |                                                               |
  | `uvalib-metadata`                            | `show-all`, `show-fewer` (a long list's toggle)                                                                                   | `row N` (the row's place in the list; never its label or values)                                                                                                                |                                                               |
  | `uvalib-metadata`                            | `copy` (a row's Copy button)                                                                                                      | `row N` (the row's place in the list; never its label or value)                                                                                                                 |                                                               |
  | `uvalib-copy`                                | `copy`                                                                                                                            | (empty); never the value or the label                                                                                                                                           |                                                               |
  | `uvalib-citation`                            | `format` (once the visitor settles on one), `copy`, `download` (the RIS link)                                                     | the format's name (`MLA`, `APA`…), or `ris` for `download`; never the citation                                                                                                  |                                                               |
  | `uvalib-lightbox`                            | `open`, `next`, `previous`, `full-size`                                                                                           | `image N` (never the URL or the caption)                                                                                                                                        | N, from 1                                                     |
  | `uvalib-lightbox` (versions)                 | `compare`                                                                                                                         | `switch`, `wipe` or `fade` (never a version's label or URL)                                                                                                                     | the version's place, from 1                                   |
  | `uvalib-image-regions`                       | `select` (an outline clicked; nothing on hover or focus)                                                                          | the list's `label` (never a region's label)                                                                                                                                     | the region's number, from 1                                   |
  | `uvalib-tag-list`                            | `tag-click`                                                                                                                       | `list N` (the list's place on the page), or with `track-label` the list's own fixed `label`; never the tag's text or URL                                                        | the tag's place, from 1                                       |
  | `uvalib-tag-list`                            | `show-all`, `show-fewer`                                                                                                          | `list N`, or with `track-label` the `label`                                                                                                                                     |                                                               |
  | `site-alerts`                                | a content impression, once per alert per page view: `trackContentImpression('Library alert', '<severity>: <title>')`              |                                                                                                                                                                                 |                                                               |
  | `site-alerts`                                | `dismiss`, `link-click` (a link in an alert's text)                                                                               | `<severity>: <title>`                                                                                                                                                           |                                                               |
  | `site-alerts`                                | `error` (the alerts script failed to load)                                                                                        | `alerts-script`                                                                                                                                                                 |                                                               |
  | `events-section`                             | `event-click`                                                                                                                     | the `category` id, or `all`                                                                                                                                                     | the event's position, from 1                                  |
  | `events-section`                             | `error`                                                                                                                           | `events-load`                                                                                                                                                                   |                                                               |
  | `site-hours-section`                         | `link-click`                                                                                                                      | `See all hours`                                                                                                                                                                 |                                                               |
  | `site-hours-section`, `library-weekly-hours` | `error`                                                                                                                           | `hours-load`                                                                                                                                                                    |                                                               |
  | `library-weekly-hours`                       | `week-change`                                                                                                                     | `next` or `previous`                                                                                                                                                            |                                                               |
  | `uvalib-chip-group`                          | `change` (single: 1 s after the last change, and only if it differs from where it started; multi: each toggle)                    | `<group label>: <chip label>`                                                                                                                                                   | the chip's count, when it has one                             |
  | `uvalib-chip-group`                          | `select` (links mode)                                                                                                             | the group's label (never the chip or its URL)                                                                                                                                   |                                                               |
  | `uvalib-combobox`                            | `select` (a suggestion chosen)                                                                                                    | the field's label (never the typed text or the suggestion)                                                                                                                      | the suggestion's position, from 1                             |
  | `uvalib-combobox`                            | `clear` (the clear button, or Escape on a closed list)                                                                            | the field's label                                                                                                                                                               |                                                               |
  | `uvalib-combobox`                            | `error` (`src` failed to load)                                                                                                    | `load`                                                                                                                                                                          |                                                               |
  | `uvalib-list-filter`                         | `filter` (once the typing settles on a new query, 1 s after the last keystroke)                                                   | empty (never the typed text)                                                                                                                                                    | how many items match                                          |
  | `uvalib-list-filter`                         | `clear` (the clear button, Escape, or the field emptied by typing)                                                                |                                                                                                                                                                                 |                                                               |
  | `uvalib-audio`                               | `play` (the first time each chapter plays in a page view)                                                                         | `chapter <N>` (never the title or URL)                                                                                                                                          | N, the chapter's place in the list                            |
  | `uvalib-audio`                               | `complete` (a chapter played to its end)                                                                                          | `chapter <N>`                                                                                                                                                                   | N                                                             |
  | `uvalib-audio`                               | `speed` (1 s after the last change, if it differs)                                                                                | the speed, such as `1.5`                                                                                                                                                        | the speed                                                     |
  | `uvalib-audio`                               | `resume` (the Resume button)                                                                                                      | `chapter <N>`                                                                                                                                                                   | N                                                             |
  | `uvalib-audio`                               | `download`                                                                                                                        | `recording`, or `chapter <N>`                                                                                                                                                   |                                                               |
  | `uvalib-qr`                                  | `link-click` (the visible link under the code; the code itself reports nothing)                                                   |                                                                                                                                                                                 |                                                               |
  | `uvalib-tree`                                | `expand`, `collapse` (a visitor's caret, arrow key, Enter or click; not a script)                                                 | `level <N>` (never the label, id or URL)                                                                                                                                        | N                                                             |
  | `uvalib-tree`                                | `expand-all` (`*`)                                                                                                                | `level <N>`                                                                                                                                                                     | N                                                             |
  | `uvalib-tree`                                | `link-click` (a node's link)                                                                                                      | `level <N>`                                                                                                                                                                     | N                                                             |
  | `uvalib-tree`                                | `check`, `uncheck` (checkbox mode)                                                                                                | `level <N>`                                                                                                                                                                     | N                                                             |
  | `uvalib-tree`                                | `clear` (Clear selection)                                                                                                         |                                                                                                                                                                                 |                                                               |
  | `uvalib-tree`                                | `error` (children failed to load; once)                                                                                           | `children-load`                                                                                                                                                                 |                                                               |
  | `uvalib-time-slots`                          | `select` (1 s after the visitor's last change to a booking)                                                                       | `grid` or `list`, the view (never an item, reason or time)                                                                                                                      | the booking's minutes                                         |
  | `uvalib-time-slots`                          | `clear` (Escape or Clear selection)                                                                                               |                                                                                                                                                                                 |                                                               |
  | `uvalib-time-slots`                          | `day-change` (the day buttons, Page Up or Page Down)                                                                              | `next` or `previous`                                                                                                                                                            |                                                               |
  | `uvalib-popular-times`                       | `day-change` (a day button)                                                                                                       | (empty); never the place's name or the label                                                                                                                                    | the day, 1–7 (Monday 1)                                       |
  | `uvalib-popular-times`                       | `show-table`, `show-chart` (the toggle)                                                                                           |                                                                                                                                                                                 |                                                               |
  | `uvalib-filter-drawer`                       | `open`, `close` (by the visitor: the button, Close, Escape or the backdrop; not a resize or a script)                             | the drawer's `label`                                                                                                                                                            |                                                               |
  | `uvalib-back-to-top`                         | `click`                                                                                                                           |                                                                                                                                                                                 |                                                               |
  | `uvalib-dialog`                              | `open` (a visitor's button), `close` (by the visitor: Close, a close button, Escape, the backdrop or a dialog form; not a script) | the dialog's `label` (never its content)                                                                                                                                        |
  | `uvalib-map`                                 | `select` (a marker chosen: click, Enter or Space)                                                                                 | the map's label (never the place's name, coordinates or URL)                                                                                                                    | the place's position, from 1                                  |
  | `uvalib-map`                                 | `zoom` (1 s after the last zoom-button press)                                                                                     | the map's label                                                                                                                                                                 | the zoom level                                                |
  | `uvalib-map`                                 | `expand` (a group of places chosen: it zooms in or opens its ring)                                                                | the map's label                                                                                                                                                                 | the number of places in the group                             |
  | `uvalib-floorplan`                           | `floor`, `select`, `route`, `filter` (once typing pauses), `zoom` (1 s after the last zoom)                                       | a fixed name: `floors`/`overview`, `map`/`directory`/`search`, `directions`/`tour`, `search`/`category`, `map` (never the label, building, queries, call numbers or room names) | floor/location position, step/match count, or zoom %          |
  | `uvalib-filter`                              | `facet-change`                                                                                                                    | `<filter title>: <value>` (the facet value as the search service returns it, such as a format, library or subject; cut at 100 characters)                                       | 1 checked, 0 unchecked                                        |
  | `uvalib-filter`                              | `scope-change`                                                                                                                    | the scope's label                                                                                                                                                               | 1 pressed, 0 not                                              |
  | `uvalib-filter`                              | `see-more`, `see-less`                                                                                                            | the filter's title                                                                                                                                                              |                                                               |
  | `uvalib-date-range`                          | `range-change` (1 s after the last change, and only if the years differ)                                                          | `<from year>–<to year>`                                                                                                                                                         |                                                               |
  | `uvalib-date-histogram`                      | `select` (not when the selection is cleared, set in script, or restored from a date range)                                        | `<from>–<to>` when both ends are ISO dates, otherwise `other`                                                                                                                   |                                                               |
  | `bento-box`                                  | `result-click`                                                                                                                    | the section (`Virgo catalog`, `Virgo articles`, `Subject guides`, `Library website`)                                                                                            | the result's position, from 1                                 |
  | `bento-box`                                  | `see-all-click`, `retry`                                                                                                          | the section                                                                                                                                                                     |                                                               |
  | `bento-box`                                  | `error`                                                                                                                           | `section-load: <section>`                                                                                                                                                       |                                                               |

  `<bento-box>` also sends a Matomo site search per section once its results are in (not on an error, not again on a re-render): the query, the section as category, and the section's total (0 when nothing was found). A new query, also by Back or Forward, is a new search. The `<library-weekly-hours>` elements `<library-hours-setup>` creates report as `library-weekly-hours`. Alert severities are `Critical`, `Warning`, `Information`, `Header` or `Regional warning` / `Regional information`. Names are capped at 100 characters. `<uvalib-photo-grid>` and `<uvalib-results-count>` report nothing.

- **Privacy.** The components never send URLs, paths, record titles, ids, email addresses or phone numbers, or anything a visitor typed: only the fixed names above, positions and counts, labels of the library's own links, and the titles of library alerts (written by the library for everyone). The one exception is search: bento-box's queries are what visitors typed, and are sent as Matomo site searches.
- **Opting out.** Nothing is sent from a component, a `data-uvalib-track` element or an event fired by hand when:
  - the page has `<html data-uvalib-analytics="off">` (then, as with Do Not Track, `<site-analytics>` loads no matomo.js and records no page view either);
  - the element or an ancestor, across shadow roots, has the `no-analytics` attribute (`<div no-analytics>` around a private widget, `<bento-box no-analytics>`);
  - the browser sends Do Not Track (`navigator.doNotTrack === '1'`) or Global Privacy Control (`navigator.globalPrivacyControl === true`). Then the analytics element also loads no matomo.js and records no page view, automatic or not.
- **Drupal switch.** Replace the script URL `https://unpkg.internal.lib.virginia.edu/v0.0.12/uvalib-analytics.js` with `https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-analytics.js`. The markup stays: `<uvalib-analytics matomoid="10">`.

## Components

Generated from `dist/custom-elements.json` by `scripts/gen-reference.mjs`; do not edit between the markers by hand.

<!-- components:start -->
<!-- prettier-ignore-start -->

### `<articles-section>`

Virgo's first article results for `query`. Articles Virgo hides from guests keep their link, under a neutral title ("Article details available after signing in to Virgo").

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `query` | `string` | `''` | The search text. Empty: nothing is fetched and the section is `empty`. |
| `limit` | `number` | `5` | How many results to show (at most). |
| `no-result-describe` | `string` | `'No results found.'` | The message shown when nothing is found. |
| `heading-level` | `number \| undefined` |  | The level of the section's heading, 1 to 6. Unset (the default), it is one below the nearest heading before the element in the page, or 3 when there is none. `<bento-box>` sets it one below its own heading. |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### Events

| Event | Description |
|---|---|
| `bento-state` | Whenever `state` changes (bubbles, composed); `<bento-box>` listens to announce "Results updated" once every section has settled. |
| `uvalib-analytics-search` | For `<site-analytics>`: once per settled search (results or none, not an error): the query, the section's `analyticsName` as category and its total when known. Bubbles and is composed. |
| `uvalib-analytics-event` | For `<site-analytics>`: `['bento-box', 'result-click', <section>, <1-based position>]` or `['bento-box', 'see-all-click', <section>]`; `['bento-box', 'retry', <section>]` for its Retry button; `['bento-box', 'error', 'section-load: <section>']` once when its results cannot be loaded; never titles or URLs. Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uva-color-text` |  | Dark-mode role token: text (else #2b2b2b). |
| `--uva-color-link` |  | Dark-mode role token: titles, links and buttons (else `--uva-brand-blue`). |
| `--uva-color-border` |  | Dark-mode role token: the block's border and entry rules (else #dadada). |
| `--uva-color-surface-raised` |  | Dark-mode role token: background (else #fff). |
| `--uva-color-surface-hover` |  | Dark-mode role token: the header band (else #dadada). |
| `--uva-color-focus` |  | Dark-mode role token: focus ring (else `--uva-brand-orange`). |

### `<bento-box>`

The library's search results page (library.virginia.edu/search): a search bar and, for the query, a grid of result sections from Virgo's catalog and articles, the subject guides and the library website. The query comes from the page URL (`?q=`, or the old `?query=`), else the `query` attribute; searching pushes `?q=` to the history, and Back and Forward restore the query. With no query only the search bar shows and nothing is fetched. Light DOM output keeps the classes the Drupal theme styles under `.uvalib-bento-search`. Registers `catalog-section`, `articles-section`, `libguides-section` and `website-section`.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `query` | `string` | `''` | The search text when the page URL has none (`?q=` or `?query=` win). |
| `limit` | `number` | `5` | How many results each section shows (at most). |
| `search-describe` | `string` | `'This page searches Virgo, Virgo articles, subject guides, and the Library website.'` | The line under the search bar. |
| `no-result-describe` | `string` | `'No results found.'` | What a section says when it finds nothing. |
| `placeholder` | `string` | `'Search anything...'` | The search input's placeholder. |
| `boxes` | `BentoBoxName[]` | `['catalog', 'articles', 'libguides', 'website']` | The sections, in order: `catalog`, `articles`, `libguides`, `website`, as a comma list (`boxes="catalog,articles"`) or a JSON array. Default: all four. |
| `heading-level` | `number \| undefined` |  | The level of the "You searched for" heading, 1 to 6; the sections' headings are one below. Unset (the default), it is one below the nearest heading before the element in the page (the page's `<h1>` gives `<h2>`, then `<h3>` sections), or 2 when there is none. |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uva-color-text` |  | Dark-mode role token: text (else #2b2b2b). |
| `--uva-color-control-border` |  | Dark-mode role token: the search input's border (else #808080). |
| `--uva-color-input-text` |  | Dark-mode role token: the search input's text (else #1f2937). |
| `--uva-color-surface-raised` |  | Dark-mode role token: the search input's background (else #fff). |
| `--uva-color-accent-bg` |  | Dark-mode role token: the search button (else `--uva-brand-blue`). |
| `--uva-color-on-accent` |  | Dark-mode role token: the search button's icon (else #fff). |
| `--uva-color-focus` |  | Dark-mode role token: focus ring (else `--uva-brand-orange`). |

### `<catalog-section>`

The Virgo catalog's first results for `query` (books, journals, archives, maps, music, theses, videos…). A work with several editions shows once, noting how many.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `query` | `string` | `''` | The search text. Empty: nothing is fetched and the section is `empty`. |
| `limit` | `number` | `5` | How many results to show (at most). |
| `no-result-describe` | `string` | `'No results found.'` | The message shown when nothing is found. |
| `heading-level` | `number \| undefined` |  | The level of the section's heading, 1 to 6. Unset (the default), it is one below the nearest heading before the element in the page, or 3 when there is none. `<bento-box>` sets it one below its own heading. |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### Events

| Event | Description |
|---|---|
| `bento-state` | Whenever `state` changes (bubbles, composed); `<bento-box>` listens to announce "Results updated" once every section has settled. |
| `uvalib-analytics-search` | For `<site-analytics>`: once per settled search (results or none, not an error): the query, the section's `analyticsName` as category and its total when known. Bubbles and is composed. |
| `uvalib-analytics-event` | For `<site-analytics>`: `['bento-box', 'result-click', <section>, <1-based position>]` or `['bento-box', 'see-all-click', <section>]`; `['bento-box', 'retry', <section>]` for its Retry button; `['bento-box', 'error', 'section-load: <section>']` once when its results cannot be loaded; never titles or URLs. Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uva-color-text` |  | Dark-mode role token: text (else #2b2b2b). |
| `--uva-color-link` |  | Dark-mode role token: titles, links and buttons (else `--uva-brand-blue`). |
| `--uva-color-border` |  | Dark-mode role token: the block's border and entry rules (else #dadada). |
| `--uva-color-surface-raised` |  | Dark-mode role token: background (else #fff). |
| `--uva-color-surface-hover` |  | Dark-mode role token: the header band (else #dadada). |
| `--uva-color-focus` |  | Dark-mode role token: focus ring (else `--uva-brand-orange`). |

### `<events-section>`

Upcoming UVA Library events from LibCal, as on the library.virginia.edu home page: a grid of cards, each one link with the event's title, a date column (month, day, weekday) and its time, in America/New_York. Events that have ended are left out. Light DOM output keeps the classes the Drupal theme styles (`event-container`, `event`, `event-url`, `event-title`, `event-date`, `event--month`, `event--day`, `event--wkday`, `event-time`).

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `limit` | `number` | `8` | How many events to show (at most; fewer when fewer are coming up). |
| `category` | `string \| undefined` |  | Only events in this LibCal category (its id, for example `38740`; several comma-separated). |
| `query` | `string \| undefined` |  | Only events matching this search text (LibCal's event search). |
| `max-title-length` | `number \| undefined` |  | Cut titles longer than this many characters, with "…", for sighted users; assistive technology still gets the whole title. Titles are clamped to three lines anyway, so this is only kept for old pages. |
| `heading-level` | `number \| undefined` |  | The level of each event's title heading, 1 to 6. Unset (the default), it is one below the nearest heading before the element in the page (an `<h2>` above gives `<h3>` titles), or 3 when there is none. |
| `no-fetch` | `boolean` | `false` | Host data from the start: no request is ever made; `loading` until `data` is set. Put it in the HTML of an embedded view, so the element does not fetch before the data arrives. |
| `error` | `boolean` | `false` | With host data: show the error state ("Events are unavailable right now." and Retry, which fires `uvalib-data-request` instead of fetching). Ignored while the element fetches. |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### Events

| Event | Description |
|---|---|
| `uvalib-data-request` | With host data only: `{ reason: 'retry', request }` when Retry is pressed in the error state (set with `error`). `request` is the request's id: answer with `supply(request, { data } \| { error })`, which ignores the answer once a newer Retry was pressed or data has been set since (`isCurrent(request)`). Bubbles and is composed. |
| `uvalib-analytics-event` | For `<site-analytics>`: a click on an event, `['events-section', 'event-click', <category id, or all>, <position, from 1>]` (never its title or URL), and `['events-section', 'error', 'events-load']` once when the events cannot be loaded. Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--events-section-min-height` | `0` | Height the element keeps during its first load (while it has the `loading` attribute). Its placeholder cards already hold the final height; this only matters for a page that wants more. Applies with `no-style` too. Pages can reserve height before the element upgrades with `events-section:not(:defined) { display: block; min-height: … }`. |
| `--uva-brand-orange-dark` | `#b35900` | Background of the date column (white text on it is 4.8:1). |
| `--uva-brand-blue` | `#232d4b` | Event title colour. |
| `--uva-color-link` |  | Dark-mode role token: event title colour (else `--uva-brand-blue`). |
| `--uva-color-text` |  | Dark-mode role token: time and status text (else #2b2b2b). |
| `--uva-color-border` |  | Dark-mode role token: card border (else #dadada). |
| `--uva-color-surface-raised` |  | Dark-mode role token: card and button background (else #fff). |
| `--uva-color-focus` |  | Dark-mode role token: focus ring (else `--uva-brand-orange`). |

### `<libguides-section>`

The first subject guide pages (LibGuides) matching `query`: the page and its guide, then its author and subjects and the matching text. Only text and links are taken from Springshare's HTML.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `query` | `string` | `''` | The search text. Empty: nothing is fetched and the section is `empty`. |
| `limit` | `number` | `5` | How many results to show (at most). |
| `no-result-describe` | `string` | `'No results found.'` | The message shown when nothing is found. |
| `heading-level` | `number \| undefined` |  | The level of the section's heading, 1 to 6. Unset (the default), it is one below the nearest heading before the element in the page, or 3 when there is none. `<bento-box>` sets it one below its own heading. |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### Events

| Event | Description |
|---|---|
| `bento-state` | Whenever `state` changes (bubbles, composed); `<bento-box>` listens to announce "Results updated" once every section has settled. |
| `uvalib-analytics-search` | For `<site-analytics>`: once per settled search (results or none, not an error): the query, the section's `analyticsName` as category and its total when known. Bubbles and is composed. |
| `uvalib-analytics-event` | For `<site-analytics>`: `['bento-box', 'result-click', <section>, <1-based position>]` or `['bento-box', 'see-all-click', <section>]`; `['bento-box', 'retry', <section>]` for its Retry button; `['bento-box', 'error', 'section-load: <section>']` once when its results cannot be loaded; never titles or URLs. Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uva-color-text` |  | Dark-mode role token: text (else #2b2b2b). |
| `--uva-color-link` |  | Dark-mode role token: titles, links and buttons (else `--uva-brand-blue`). |
| `--uva-color-border` |  | Dark-mode role token: the block's border and entry rules (else #dadada). |
| `--uva-color-surface-raised` |  | Dark-mode role token: background (else #fff). |
| `--uva-color-surface-hover` |  | Dark-mode role token: the header band (else #dadada). |
| `--uva-color-focus` |  | Dark-mode role token: focus ring (else `--uva-brand-orange`). |

### `<library-hours-setup>`

Upgrades Drupal's hours placeholders. On library.virginia.edu/hours Drupal renders `<div type="library-weekly-hours" library-slug="…" no-shadow-dom no-style>` for each library; this element replaces each one, in its own root node (the document or a shadow root), with a `<library-weekly-hours>` that has the same attributes (except `type`) and children. `library-slug="harrison"` also gets `hide-building-hours`. Placeholders added later are upgraded too, while this element is connected. It renders nothing.

### `<library-weekly-hours>`

One library's opening hours for a week (Sunday to Saturday, in America/New_York): a header with "Previous week" / "Next week" buttons and the date range, then a table with a "Building hours" row and a row per space in the library. Data comes from the library website's JSON:API (same origin) and LibCal, shared between all hours elements on a page. Used on library.virginia.edu/hours through `<library-hours-setup>`.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `library-slug` | `string \| undefined` |  | The library's `field_slug` in Drupal (for example `clemons`). |
| `week-count` | `number` | `0` | Which week to show: 0 is this week, 1 next week, -1 last week. Changed by the buttons. |
| `refresh-every` | `number` | `600000` | How often (ms) the current week's hours are fetched again. 0 turns it off. |
| `hide-building-hours` | `boolean` | `false` | Hide the "Building hours" row (for a library whose building calendar is one of its spaces). |
| `heading-level` | `number \| undefined` |  | `aria-level` (1–6) of the week heading, also its `heading-h<n>` class. Unset (the default), the level is one below the nearest heading before the element in the page (`aria-level` 3 under a library's `<h2>` on /hours), or 2 when there is none, and the class stays `heading-h2`, the one the library website's CSS styles. |
| `headinglevelstart` | `number \| undefined` |  | Old name of `heading-level`, still accepted; `heading-level` wins. |
| `no-fetch` | `boolean` | `false` | Host data from the start: no request is ever made; `loading` until `data` is set. Put it in the HTML of an embedded view, so the element does not fetch before the data arrives. |
| `error` | `boolean` | `false` | With host data: show the error state ("Hours are unavailable right now." and Retry, which fires `uvalib-data-request` instead of fetching). Ignored while the element fetches. |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### CSS parts

| Part | Description |
|---|---|
| `building-hours` | The "Building hours" table row (shadow mode). |

#### Events

| Event | Description |
|---|---|
| `uvalib-analytics-event` | For `<site-analytics>`: `['library-weekly-hours', 'week-change', 'next' \| 'previous']` for the week buttons, and `['library-weekly-hours', 'error', 'hours-load']` once when the hours cannot be loaded. Bubbles and is composed. |
| `uvalib-data-request` | With host data only: the element needs data it was not given. `detail` is `{ reason: 'range', from, to, library, request }` (the week now shown, `YYYY-MM-DD` in America/New_York, has no dates in `data.hours`; the element stays `loading` until data covering it is set, or for 30 seconds: then it shows its error state, whose Retry asks again) or `{ reason: 'retry', from, to, library, request }` (Retry in the error state). `request` is the request's id: answer with `supply(request, { data } \| { error })`, which ignores the answer once the visitor has moved to another week (`isCurrent(request)`). Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--library-weekly-hours-min-height` | `0` | Height the element keeps during its first load (while it has the `loading` attribute, before any rows show), so content below does not jump when the hours arrive. Applies with `no-style` too. Pages can reserve the same height before the element upgrades with `library-weekly-hours:not(:defined) { display: block; min-height: … }`. |
| `--uva-brand-orange` | `#e57200` | Border of today's column; focus ring colour. |
| `--uva-brand-blue` | `#232d4b` | Header and button colour. |
| `--uva-color-border` |  | Dark-mode role token: table cell borders (else #dadada). |
| `--uva-color-current` |  | Dark-mode role token: today's column border (else `--uva-brand-orange`). |
| `--uva-color-link` |  | Dark-mode role token: heading, button text and border (else `--uva-brand-blue`). |
| `--uva-color-surface-raised` |  | Dark-mode role token: button background (else #fff). |
| `--uva-color-focus` |  | Dark-mode role token: focus ring (else `--uva-brand-orange`). |

### `<site-alerts>`

Live UVA Library alerts, drawn as library.virginia.edu draws them. The alerts project (github.com/uvalib/uvalib-alerts) keeps the data: a headless `<uvalib-alerts>` loaded at runtime from the alerts CDN (`alerts-env`, or `alerts-src`), one per document, shared by every `<site-alerts>` and created hidden at the end of `<body>`. It keeps the live connection, the dismissals (per site, synced across tabs) and the regional matching (the page URL, followed through single-page-app navigation). If its script fails to load, one console warning is logged and nothing is shown. `show` picks the alerts: `header` (the banner: a polite `role="status"` row on teal), `list` (critical, warning and information alerts, most severe first; only critical ones are an assertive `role="alert"`), `regional` (alerts targeted at this page), `sitewide` (header and list) or `all` (the default). Each list alert has a decorative icon and a visually hidden "Critical:", "Warning:" or "Information:" before its title, a heading (`heading-level`, default 2, as on library.virginia.edu). Warning and information alerts have a dismiss button; after a dismissal focus moves to the next alert's button (or the alert), else to the page's `<main>`, never to `<body>`. Alert bodies are server-sanitized HTML, re-sanitized with the browser's `setHTML()` where it exists. With host data (`data`, or `no-fetch` until it is set) no alerts script is loaded and nothing is fetched: for an embedded view such as an MCP App, which reaches data only through its host. `<site-page>` places three of these itself (banner, list band, regional); use this element directly only on pages without `<site-page>`.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `show` | `SiteAlertsShow` | `'all'` | Which alerts to show: `header`, `list`, `regional`, `sitewide` (header and list) or `all`. |
| `alerts-env` | `string` | `'production'` | Alerts environment: `production` (default) or `staging`. Any other value logs one console warning and uses production. Ignored when `alerts-src` is set. |
| `alerts-src` | `string \| undefined` |  | Alerts base URL (holding `config.json`, `alerts.json` and `v1/uvalib-alerts.js`); overrides `alerts-env`. For a custom domain, local development and tests. |
| `heading-level` |  | `DEFAULT_LEVEL` | The level of each list alert's title heading, 1 to 6 (default 2). |
| `storage-key` | `string \| undefined` |  | The localStorage key for dismissed alerts, passed to the headless element (default: the alerts project's, `uvalib-alerts-seen`). Elements with different keys use different headless elements. |
| `no-fetch` | `boolean` | `false` | Host data from the start: the alerts script is never loaded; nothing shows until `data` is set. Put it in the HTML of an embedded view. |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### Events

| Event | Description |
|---|---|
| `site-alerts-change` | The number of alerts this element shows changed: `detail` is `{ count }`. Bubbles and is composed. The host also has `data-empty` while it shows none. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uva-teal` | `#25cad3` | Header banner background. |
| `--uva-red-100` | `#fbcfda` | Critical alert background (`--uva-red-B` #b30000 border). |
| `--uva-yellow-100` | `#fef6c8` | Warning alert and regional alert background (`--uva-yellow` #ecc602 border). |
| `--uva-blue-alt-300` | `#bfe7f7` | Information alert background (`--uva-blue-alt` #007bac border). |
| `--uva-teal-200` | `#c8f2f4` | Information regional alert background (`--uva-teal` border). |
| `--uva-grey-darkest` | `#2b2b2b` | Alert text. |
| `--uva-blue-alt-B` | `#141e3c` | Links in alert text. |
| `--uva-color-alert-text` |  | Dark-mode role token: alert text, icons and focus ring (else `--uva-grey-darkest`; the banner's is `--uva-color-alert-header-text`, else #000). |
| `--uva-color-alert-link` |  | Dark-mode role token: links in alert text (else `--uva-blue-alt-B`). |
| `--uva-color-alert-header-bg` |  | Dark-mode role token: banner background (else `--uva-teal`). |
| `--uva-color-alert-critical-bg` |  | Dark-mode role token: critical alert background; `-border` for its border. Also `--uva-color-alert-warning-*`, `--uva-color-alert-info-*`, `--uva-color-alert-regional-*` and `--uva-color-alert-regional-info-*`. |

### `<site-analytics>`

Matomo analytics, with no visual output. Loads matomo.js for the site and records the page view, then forwards the events below, fired anywhere in the page, to Matomo. Every call goes through Matomo's `_paq` queue, so events fired before matomo.js loads are kept. One tracker per page: however many `<site-analytics>` and `<uvalib-analytics>` elements there are (from any copy of this library), matomo.js is loaded and the page view recorded once, and only one element forwards each event; if it is removed, the next takes over. A Matomo snippet already on the page is used as it is (nothing is loaded or recorded again). When the browser sends Do Not Track or Global Privacy Control, or the page has `<html data-uvalib-analytics="off">`, it loads nothing and records nothing. A click on an element with `data-uvalib-track="category,action[,name[,value]]"` (or inside one, in light or shadow DOM) sends that event, unless `<html data-uvalib-analytics="off">` or a `no-analytics` ancestor opts it out. With `downloads="event"` downloads are counted as `['download', '<extension>']` events, without their URLs, instead of by Matomo's link tracking. The same element is registered as `<uvalib-analytics>` by `uvalib-analytics.js`.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `matomourl` | `string` | `'https://analytics.lib.virginia.edu/'` | The Matomo server, ending in `/` (attribute `matomourl`). |
| `matomoid` | `number \| undefined` |  | The Matomo site id (attribute `matomoid`). Default: the site whose URL the page is under. |
| `spa` | `boolean \| 'auto'` | `false` | A single-page app. `spa` (no value): it records its own page views (`uvalib-analytics-pageview`), none on load. `spa="auto"`: a page view on load and one per same-document route change (hash change, Back and Forward, `history.pushState`), once the title has settled, never twice in a row for the same URL, with the previous URL as the referrer. Either way Matomo's link tracking is off. |
| `variables` | `Record<string, unknown> \| null` | `null` | Custom dimensions, a JSON object of `{ id: value }`, set before the page view. |
| `downloads` | `string \| undefined` |  | `event`: count downloads without their URLs. Matomo's link tracking is left off; a left or middle click on a link to a file (the `download` attribute, or a download file type) sends the event `['download', '<extension>']` (no URL, no file name), and a click on a link to another site is still sent as an outlink (`trackLink`), as Matomo's link tracking would. Off by default. Read when Matomo is set up; no effect with a Matomo snippet already on the page. |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### Listens for (on document)

| Event | Description |
|---|---|
| `uvalib-analytics-pageview` | Listened for on `document` (not fired): records a page view; `detail` is `{ customTitle?, referrer? }` (default: the document's title and referrer; a referrer without `http` is taken as a path on this origin). |
| `uvalib-analytics-search` | Listened for on `document` (not fired): a Matomo site search; `detail` is `{ searchQuery, searchCategory?, resultCount? }`. |
| `uvalib-analytics-event` | Listened for on `document` (not fired): a Matomo event; `detail` is `{ event: [category, action, name?, value?] }` (`track` is the old name of `event`). |
| `uvalib-analytics-content` | Listened for on `document` (not fired): a Matomo content impression; `detail` is `{ name, piece, target?, interaction? }` (with `interaction`, a content interaction instead). |
| `site-analytics-pageview` | Listened for on `document` too: the same as `uvalib-analytics-pageview`. |
| `site-analytics-search` | Listened for on `document` too: the same as `uvalib-analytics-search`. |
| `site-analytics-event` | Listened for on `document` too: the same as `uvalib-analytics-event`. |
| `site-analytics-content` | Listened for on `document` too: the same as `uvalib-analytics-content`. |

### `<site-footer>`

UVA Library site footer: link columns, contact details and copyright.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `root-link-domain` | `string` | `'https://www.library.virginia.edu'` |  |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### Slots

| Slot | Description |
|---|---|
| `pre-footer` | Optional content shown in a band above the footer links. |

#### CSS parts

| Part | Description |
|---|---|
| `footer` | The `<footer>` element. |

#### Events

| Event | Description |
|---|---|
| `uvalib-analytics-event` | For `<site-analytics>`: a click on one of the footer's own links (not the pre-footer's), `['site-footer', 'link-click', '<Column>: <Link>']`, for example `Using the Library: Get help`; the phone and email links are `Contact us: Phone` and `Contact us: Email`, the social links `Social: Facebook` and `Social: Instagram`. Never a URL. Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uva-brand-blue` | `#232d4b` | Main footer background (also the skip-link background in the shared accessibility sheet, which the footer does not render). |
| `--uva-blue-alt-300` | `#bfe7f7` | Pre-footer band background. |
| `--uva-blue-alt-darkest` | `#141e3c` | Copyright bar background. |
| `--uva-brand-orange` | `#e57200` | Social icon hover colour and focus-visible outline. Footer link and text colours are fixed white. |
| `--uva-color-pre-footer-bg` |  | Dark-mode role token: pre-footer band background (else `--uva-blue-alt-300`). |
| `--uva-color-pre-footer-text` |  | Dark-mode role token: pre-footer band text (else inherited). The footer itself is the same in both schemes. |

### `<site-header>`

UVA Library site header: logo, utility navigation, and a popover menu on narrow screens. A site can replace the library utility links (My account, Ask a Librarian, Hours, Give, Alerts, Search) with its own: give the header `<a slot="site-links" href="…">` children. They are shown, in order, in the inline nav and the Menu popover, with `href` as written (not joined to `root-link-domain`) and their `aria-current`, `target`, `rel` and `hreflang`. The source anchors themselves stay hidden. Children that are not `<a href>` with text (empty or whitespace-only text counts as none), or whose href, resolved against the document's base URI, is not http(s), mailto, tel, relative or a fragment (`javascript:`, `data:`, …), are ignored with one console warning. An unsafe `site-name-href` links to `/` instead, and a `root-link-domain` that is not an http(s) URL or a path on this site is ignored for the library site; each with one console warning. The `vendor` variant ignores site links and keeps its own reduced link set. The full header also shows the UVA Library main navigation (`<site-main-nav>`): a row under the logo row on wide screens, and an accordion at the top of the Menu popover on narrow ones (992px and below), above the utility or site links. `no-main-nav` turns it off, leaving the header exactly as it was without it; the `vendor` variant never shows it. A `<nav slot="main-nav">` child replaces its links (see `<site-main-nav>`), and `main-nav-src` loads them from JSON; `main-nav-current` sets the URL marked current. `color-scheme-switch` opts in to dark mode (off by default; see the README's "Dark mode"): a Light / Dark / System radio group ("Theme") at the end of the utility-links row on wide screens and at the bottom of the Menu popover on narrow ones. The `vendor` variant, which has no Menu, shows it after its inline link, on a row of its own under the logo row on narrow screens. In dark mode the logo is the reversed (white) one. `site-name` shows a sub-site's name after the logo, past a thin divider, as a link to the site's home (`site-name-href`, default `/`); the logo still links to library.virginia.edu. The name is not a heading (the page keeps its own `<h1>`) and its link is named "<name> home". On wide screens it sits in the logo row, wrapping to at most two lines (keep it short), so the header is no taller, while the links (and theme control) fit beside it on one line; when they would not, and at 992px and below, it gets its own lines under the logo, so the links are laid out exactly as without it. The `vendor` variant shows it too.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `root-link-domain` | `string` | `'https://www.library.virginia.edu'` |  |
| `variant` | `'full' \| 'vendor'` | `'full'` |  |
| `site-links-label` | `string \| undefined` |  | Accessible name of the nav when site links replace the utility links (default "Site"; the popover nav's name adds " menu"). |
| `site-name` | `string \| undefined` |  | The sub-site's name, shown after the library logo as a link to the site's home (`site-name-href`). The logo still links to library.virginia.edu. Not a heading. |
| `site-name-href` | `string \| undefined` |  | Where the site name links (default `/`, the site's own home). |
| `no-main-nav` | `boolean` | `false` | Hide the UVA Library main navigation (the row under the logo and the popover accordion). |
| `main-nav-label` | `string \| undefined` |  | Accessible name of the main navigation (default "Main"). |
| `main-nav-src` | `string \| undefined` |  | URL of JSON main navigation items (`MainNavItem[]`, needs CORS), passed to `<site-main-nav items-src>`. |
| `main-nav-current` | `string \| undefined` |  | The URL whose main-navigation link is marked current, passed to `<site-main-nav current>`. Default: the page location, followed through same-document navigations. |
| `color-scheme-switch` | `boolean` | `false` | Opt in to dark mode: the page follows the OS light or dark preference ("System"), and a Light / Dark / System control (at the end of the utility-links row on wide screens, at the bottom of the Menu popover on narrow ones) lets the visitor override it, remembered per site in localStorage (`uvalib-color-scheme`). Sets `data-uva-color-scheme` on the root element, and swaps in the reversed logo while dark. Ignored (the page stays light and no control is shown) in browsers without CSS `light-dark()`. |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### Slots

| Slot | Description |
|---|---|
| `skip-link` | Shadow mode only: optional skip link, rendered first inside `<header>` (`<site-page>` uses it). |
| `alerts` | Optional alert banner (`<site-page>` passes its `<site-alerts show="header">`), shown as a full-bleed row at the very top of `<header>` (flush with its top and both edges, outside its padding), after the skip link and before the logo row. In light mode the children are moved to the start of `<header>`. The header never loads alerts itself. |
| `main-nav` | Optional `<nav>` whose `<ul>` replaces the main navigation's links in both layouts: `<li><a href>` for a direct link, `<li><span>Group</span><ul><li><a href>…</a></li></ul></li>` for a group. Invalid entries are skipped with one console warning. Never shown itself; in light mode it is moved into a hidden holder. Ignored with `no-main-nav` and by the `vendor` variant. |
| `site-links` | Optional `<a href>` elements with text that replace the library utility links in the inline nav and the Menu popover (ignored by the `vendor` variant). In light mode they are moved into a hidden holder. |

#### CSS parts

| Part | Description |
|---|---|
| `header` | The `<header>` element. |

#### Events

| Event | Description |
|---|---|
| `site-main-nav-error` | `main-nav-src` could not be loaded; the bundled main navigation is shown. `detail` is `{ src, message }`. Fired once, from the bar's `<site-main-nav>`; bubbles and is composed. |
| `uvalib-analytics-event` | For `<site-analytics>`: the visitor picked a colour scheme, `['site-header', 'color-scheme', 'light' \| 'dark' \| 'system']` (not the initial value); `['site-header', 'link-click', <label>]` for a utility or site link, `['site-header', 'logo-click']`, `['site-header', 'site-name-click']` (the `site-name` link), `['site-header', 'skip-link']` (a slotted skip link) and `['site-header', 'menu-open']` when the Menu popover opens; and the main navigation's menu opens and link clicks (see `<site-main-nav>`). Never a URL. Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uva-blue-alt-dark` | `#005679` | Utility link colour. |
| `--uva-grey-darkest` | `#2b2b2b` | Menu button colour. |
| `--uva-brand-orange` | `#e57200` | Focus ring colour (focus-visible outline), and the underline colour of an `aria-current` link (also bold, with a 3px underline). |
| `--uva-brand-blue` | `#232d4b` | Skip-link background for a skip link slotted into `skip-link` (shadow mode, shared accessibility sheet). |
| `--uva-color-surface-raised` |  | Dark-mode role token: header, Menu popover and theme control background (else #ffffff). |
| `--uva-color-utility-link` |  | Dark-mode role token: utility and site link colour (else `--uva-blue-alt-dark`). |
| `--uva-color-text` |  | Dark-mode role token: Menu button and theme control text (else `--uva-grey-darkest`). |
| `--uva-color-border` |  | Dark-mode role token: popover border and rules (else #ccc). |
| `--uva-color-control-border` |  | Dark-mode role token: theme control border (else `--uva-grey`, #808080). |
| `--uva-color-accent-bg` |  | Dark-mode role token: selected theme option and skip-link background (else `--uva-brand-blue`). |
| `--uva-color-on-accent` |  | Dark-mode role token: selected theme option and skip-link text (else #fff). |
| `--uva-color-focus` |  | Dark-mode role token: focus ring (else `--uva-brand-orange`). |
| `--uva-color-current` |  | Dark-mode role token: current-page underline (else `--uva-brand-orange`). |

### `<site-hours-section>`

Today's hours for the UVA libraries, as on the library.virginia.edu home page: the date (in America/New_York), a "Today's hours" heading, a list of library and hours pairs and a link to /hours. Data comes from the library website's JSON:API (same origin) and LibCal, shared between all hours elements on a page. The date and hours update when the date changes in New York.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `limited` | `boolean` | `false` | Only libraries with a priority placement (the home page's short list). |
| `heading-level` | `number` | `3` | The level of the "Today's hours" heading, 2 to 6. The default, 3, fits the home page, where the section sits under an h2; use 2 when it sits directly under the page's h1. |
| `place-type` | `string \| null` | `null` | Only libraries of this type (`Library`, `space` or `other-professional`). |
| `no-fetch` | `boolean` | `false` | Host data from the start: no request is ever made; `loading` until `data` is set. Put it in the HTML of an embedded view, so the element does not fetch before the data arrives. |
| `error` | `boolean` | `false` | With host data: show the error state ("Hours are unavailable right now."). |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### Events

| Event | Description |
|---|---|
| `got-library-hours` | The hours were loaded. `detail` is `{ message }`. Bubbles and is composed. |
| `got-libraries` | The libraries were loaded (fired after `got-library-hours`). `detail` is `{ message }`. Bubbles and is composed. |
| `uvalib-analytics-event` | For `<site-analytics>`: `['site-hours-section', 'link-click', 'See all hours']` for a "See all hours" link, and `['site-hours-section', 'error', 'hours-load']` once when the libraries or their hours cannot be loaded. Bubbles and is composed. With host data (`data`, or `no-fetch` until it is set) the element never fetches: for an embedded view such as an MCP App, which reaches data only through its host. |
| `uvalib-data-request` | With host data only: `{ reason: 'range', from, to, request }` when `data.hours` has no hours for today (America/New_York, `YYYY-MM-DD`; asked once per day, for example after midnight). `request` is the request's id: answer with `supply(request, { data } \| { error })`, which ignores the answer once the day has changed or data with today's hours has been set (`isCurrent(request)`). `{ error }` leaves the list as it is (no error state: there is no Retry here; it asks again the next day). Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uva-brand-blue` | `#232d4b` | Heading and link colour. |
| `--uva-brand-orange` | `#e57200` | Focus ring colour. |
| `--site-hours-list-min-height` | `0` | Height the list keeps while the hours load, so the link and content below do not jump when they arrive (seven `limited` libraries take about 12.75rem). |
| `--uva-color-link` |  | Dark-mode role token: heading and link colour (else `--uva-brand-blue`). |
| `--uva-color-focus` |  | Dark-mode role token: focus ring (else `--uva-brand-orange`). |

### `<site-main-nav>`

The UVA Library main navigation (About, Using the Library, Research & teaching support, Get help), as on library.virginia.edu, following the WAI-ARIA disclosure navigation pattern: one `<nav>` landmark; each group is a `<button aria-expanded aria-controls>` followed by its list of links, and an entry with no group is a plain link. Click, Enter or Space toggles a group and only one is open at a time; Escape closes it and returns focus to its button; arrow keys, Home and End move between the buttons and between a panel's links, and ArrowDown on an open button moves into its panel. In the `bar` layout a panel also closes when focus leaves the nav or on a pointer press outside it. There is no hover-to-open. The items come from, in order of precedence: a `<nav slot="main-nav">` child holding `<ul><li><a href>…</a></li></ul>` (a direct link) or `<li><span>Group</span><ul><li><a href>…` (a group), kept hidden and watched for changes; the `items` property; JSON at `items-src`; and the snapshot of the live menu bundled with the component (see `pnpm sync:main-nav`). Invalid entries are skipped and levels deeper than two are flattened, each with one console warning. Relative hrefs are joined to `root-link-domain`; absolute ones are kept, and fragment-only ones (`#…`, a hash route) stay on this page. A link whose destination, resolved against the document's base URI, is not http(s), mailto, tel, relative or a fragment (`javascript:`, `data:`, …) is invalid, and a group left with no links is skipped; links that pass are kept as written. A `root-link-domain` that is not an http(s) URL or a path on this site is ignored, with a warning, for the library site. A plain click on a link closes the open group. The link for the current page (`current`, default the page location, followed through same-document navigations; host and path, ignoring the query, the hash, a trailing slash and a leading `www.`) gets `aria-current="page"`, and its group button `aria-current="true"`, shown bold with a thick underline. Of links that differ only by hash, the one with the page's hash is marked, else the one without a hash; if every one has a hash, the first is marked while the page has none, and none for a hash none has. `<site-header>` renders it: as a row under the logo on wide screens and as an accordion in the Menu popover on narrow ones.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `label` | `string` | `'Main'` | Accessible name of the navigation landmark. |
| `root-link-domain` | `string` | `'https://www.library.virginia.edu'` |  |
| `items-src` | `string \| undefined` |  | URL of JSON in the `MainNavItem[]` shape (needs CORS); the snapshot is shown until it loads, and if it fails. |
| `layout` | `'bar' \| 'accordion'` | `'bar'` | `bar` (a row of buttons with floating panels) or `accordion` (stacked, panels in flow). |
| `current` | `string \| undefined` |  | The URL whose link is marked current. Default: the page location, followed through same-document navigations (`popstate`, `hashchange`, and the Navigation API's `currententrychange` where supported). |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### Slots

| Slot | Description |
|---|---|
| `main-nav` | Optional `<nav>` (or `<ul>`) whose list replaces the menu: `<li><a href>` for a direct link, `<li><span>Group</span><ul><li><a href>…</a></li></ul></li>` for a group. It is never shown itself; in light mode it is moved into a hidden holder. |

#### Events

| Event | Description |
|---|---|
| `site-main-nav-error` | `items-src` could not be loaded: both attempts failed (network error, a 10 s timeout per attempt, or no valid entries), after about 21 s at worst; the nav shows the bundled snapshot. `detail` is `{ src, message }`. Bubbles and is composed. |
| `uvalib-analytics-event` | For `<site-analytics>`: a group was opened, `['site-main-nav', 'menu-open', <the group's label>]` (not on close), and a link was clicked, `['site-main-nav', 'link-click', '<Group> > <Link>']` (a top-level link: its label alone; never the URL). Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uva-grey-darkest` | `#2b2b2b` | Top-level button colour. |
| `--uva-brand-blue` | `#232d4b` | Bar bottom border, chevrons, panel links, and the hover and expanded button text. |
| `--uva-grey-100` | `#dadada` | Hover and expanded button background, and panel link hover background. |
| `--uva-brand-orange` | `#e57200` | Focus ring colour, and the underline of the current page's link and group (also bold, with a 3px underline). |
| `--uva-font-family` | `franklin-gothic-urw, "UVA Franklin Fallback", Arial, Helvetica, sans-serif` | Font family. |
| `--uva-color-text` |  | Dark-mode role token: top-level button text (else `--uva-grey-darkest`). |
| `--uva-color-link` |  | Dark-mode role token: chevrons, panel links, hover text and the focus ring over hover (else `--uva-brand-blue`). |
| `--uva-color-surface-hover` |  | Dark-mode role token: hover and open-group background (else `--uva-grey-100`). |
| `--uva-color-surface-raised` |  | Dark-mode role token: bar and panel background (else #ffffff). |
| `--uva-color-accent-bg` |  | Dark-mode role token: bar bottom rule (else `--uva-brand-blue`). |
| `--uva-color-shadow` |  | Dark-mode role token: panel shadow colour (else rgba(0, 0, 0, 0.2)). |
| `--uva-color-focus` |  | Dark-mode role token: focus ring (else `--uva-brand-orange`). |
| `--uva-color-current` |  | Dark-mode role token: current-page underline (else `--uva-brand-orange`). |

### `<site-page>`

Page wrapper: skip link (inside the header landmark in shadow mode), header, a single `<main>`, footer (unless `no-footer`), and global page styles. Side-effect free: `site-page.ts` registers `<site-header>` (and its `<site-main-nav>`) and `<site-footer>`. The header shows the UVA Library main navigation by default (`no-main-nav` turns it off; `header-variant="vendor"` never shows it). Shows live UVA Library alerts by default with `<site-alerts>` (its code loads only then), placed as Virgo places them: a full-bleed `<site-alerts show="header">` banner at the top of the header landmark (after the skip link), a full-bleed band between the header and `<main>` holding `<site-alerts show="list">` (a `<section aria-label="Library alerts">` region, hidden while the list has nothing to show), and `<site-alerts show="regional">` as the first child of `<main>`, inside its padding. Their data comes from one headless `<uvalib-alerts>`, loaded once per document, with a module script, from the alerts CDN (`alerts-env`, or `alerts-src`); if it fails to load, one console warning is logged and the page works as before. `no-alerts` renders no alert elements and loads nothing. A `slot="breadcrumbs"` child (a `<uvalib-breadcrumbs>`) is placed where library.virginia.edu puts the trail: after the header and the alert list band, before `<main>` and outside it (so the skip link lands past it), with the same gutters as `<main>`. `favicon` (opt-in) adds the Library favicon to the document's `<head>`: one `<link rel="icon" sizes="16x16 32x32 48x48">` to the copy shipped with the package, only when the document has no `<link rel~="icon">` of its own and is not an embedded view (`<html data-uva-embedded>`, where the host owns the tab). The link stays when the element disconnects (the tab keeps its icon); removing the attribute removes the link only if this element added it. Printing leaves out the chrome: the skip link, header (with the main navigation and the header alert), alert list band, regional alerts, breadcrumbs, pre-footer and footer are not printed, `<main>` loses its gutters, and the content prints black on white (a dark scheme prints light), its links underlined. A short line above the content says where the page came from ("UVA Library — <site name or page title>" and the page's URL). `print-chrome` prints the page as it is shown instead. With `no-style` none of this applies.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `root-link-domain` | `string` | `'https://www.library.virginia.edu'` |  |
| `header-variant` | `'full' \| 'vendor'` | `'full'` |  |
| `no-global-styles` | `boolean` | `false` |  |
| `no-footer` | `boolean` | `false` | Hide the footer (and any pre-footer band), for tools and app-like pages where the site footer does not belong. The footer is kept hidden rather than removed, so toggling the attribute keeps pre-footer content. |
| `print-chrome` | `boolean` | `false` | Print the header, alerts, breadcrumbs and footer too. By default printing leaves them out and prints only `<main>`, black on white. |
| `site-links-label` | `string \| undefined` |  | Accessible name of the header navigation when site links are given (default "Site"). |
| `site-name` | `string \| undefined` |  | The sub-site's name, forwarded to `<site-header site-name>`: shown after the logo as a link to the site's home. |
| `site-name-href` | `string \| undefined` |  | Where the site name links, forwarded to `<site-header site-name-href>` (default `/`). |
| `no-main-nav` | `boolean` | `false` | Hide the UVA Library main navigation in the header. |
| `main-nav-label` | `string \| undefined` |  | Accessible name of the header's main navigation (default "Main"). |
| `main-nav-src` | `string \| undefined` |  | URL of JSON main navigation items, forwarded to `<site-header main-nav-src>`. |
| `main-nav-current` | `string \| undefined` |  | The URL whose main-navigation link is marked current, forwarded to `<site-header main-nav-current>`. Default: the page location, followed through same-document navigations; set it when a single-page app's route is not its URL. |
| `alerts-env` | `string` | `'production'` | Alerts environment: `production` (default) or `staging`. Any other value logs one console warning and uses production. Ignored when `alerts-src` is set. |
| `alerts-src` | `string \| undefined` |  | Alerts base URL (holding `config.json`, `alerts.json` and `v1/uvalib-alerts.js`); overrides `alerts-env`. For a custom domain, local development and tests. |
| `no-alerts` | `boolean` | `false` | Render no alert elements and load no alerts script. |
| `color-scheme-switch` | `boolean` | `false` | Opt in to dark mode, forwarded to `<site-header color-scheme-switch>`: the page follows the OS preference, and a Light / Dark / System control in the header lets the visitor override it (remembered per site). Off by default: the page is always light. The page's own content must support it (see the README's "Dark mode"). |
| `matomo-id` | `number \| undefined` |  | Opt in to Matomo analytics: the site's Matomo id. The page then adds one `<site-analytics>` for it (loading its code only then), which records the page view and what the library's components report (see the README's "Analytics"). Off by default. With an analytics element or a Matomo snippet already on the page nothing is counted twice. |
| `matomo-url` | `string \| undefined` |  | The Matomo server for `matomo-id`, ending in `/` (default: the library's). |
| `matomo-downloads` | `string \| undefined` |  | `event`: the `<site-analytics downloads="event">` option for `matomo-id`, counting downloads as `['download', '<extension>']` events without their URLs. |
| `favicon` | `boolean` | `false` | Opt in to the Library favicon: adds `<link rel="icon">` for the package's copy (on the CDN the one beside this script, in the npm build the CDN's v1 copy) to the `<head>`, unless the document already has a `<link rel~="icon">` or is an embedded view. Off by default. |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### Slots

| Slot | Description |
|---|---|
| (default) | Main page content, rendered inside the single `<main>`. |
| `breadcrumbs` | Optional breadcrumb trail (a `<uvalib-breadcrumbs>`), shown between the header (and alert list band) and `<main>`. In light mode it is moved there, never into `<main>`. |
| `pre-footer` | Optional content shown in a band above the footer. |
| `site-links` | Optional `<a href>` elements, forwarded to `<site-header>`, that replace the library utility links in the header (inline nav and Menu popover). Ignored with `header-variant="vendor"`. |
| `main-nav` | Optional `<nav>` forwarded to `<site-header>`, whose list replaces the UVA Library main navigation's links (see `<site-main-nav>`). Ignored with `no-main-nav` and `header-variant="vendor"`. |

#### CSS parts

| Part | Description |
|---|---|
| `main` | The `<main>` landmark. |
| `header` | The `<header>` element inside `<site-header>` (shadow mode; exported through `exportparts`). |
| `footer` | The `<footer>` element inside `<site-footer>` (shadow mode; exported through `exportparts`). |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uva-brand-blue` | `#232d4b` | Skip link background. |
| `--uva-brand-orange` | `#e57200` | Focus ring colour (focus-visible outline). |
| `--uva-font-family` | `franklin-gothic-urw, "UVA Franklin Fallback", Arial, Helvetica, sans-serif` | Page font family (global styles). |
| `--uva-font-size-base` | `17px` | Page base font size (global styles). |
| `--uva-grey-darkest` | `#2b2b2b` | Page text colour (global styles). |
| `--uva-color-surface` |  | Dark-mode role token: page background (global styles; else none). |
| `--uva-color-text` |  | Dark-mode role token: page text (global styles; else `--uva-grey-darkest`). |
| `--uva-color-accent-bg` |  | Dark-mode role token: skip-link background (else `--uva-brand-blue`). |
| `--uva-color-on-accent` |  | Dark-mode role token: skip-link text (else #fff). |
| `--uva-color-focus` |  | Dark-mode role token: focus ring (else `--uva-brand-orange`). |

### `<site-style>`

Compatibility element. Light mode (`no-shadow-dom`) installs the tokens and base page styles on the document. Shadow mode only styles inside its own shadow root, so the `:root` and `html, body` rules of those sheets match nothing there and the slotted content is not restyled; it inherits whatever inherited tokens and fonts the page already provides.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `imports` | `{ [key: string]: string }` | `{}` | Map of tag name to a module URL whose default export is a stylesheet; ported as is. |
| `importedstyles` | `string` | `''` | Accumulated text of the stylesheets loaded through `imports`. Carried over from the old component for compatibility; it is not rendered anywhere. |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### Slots

| Slot | Description |
|---|---|
| (default) | Content rendered in shadow mode; it is not restyled by this element. In light mode there is no shadow root and the children stay in place. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uva-font-family` | `franklin-gothic-urw, "UVA Franklin Fallback", Arial, Helvetica, sans-serif` | Font family. |
| `--uva-font-size-base` | `17px` | Base font size. |
| `--uva-grey-darkest` | `#2b2b2b` | Text colour. |
| `--uva-color-text` |  | Dark-mode role token: text colour (else `--uva-grey-darkest`). |
| `--uva-color-surface` |  | Dark-mode role token: page background (else none). |

### `<uvalib-analytics>`

`<site-analytics>` under its original name, for markup such as Drupal's `<uvalib-analytics matomoid="10">`: the same element, attributes and events. A constructor can be registered only once, hence the subclass.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `matomourl` | `string` | `'https://analytics.lib.virginia.edu/'` | The Matomo server, ending in `/` (attribute `matomourl`). |
| `matomoid` | `number \| undefined` |  | The Matomo site id (attribute `matomoid`). Default: the site whose URL the page is under. |
| `spa` | `boolean \| 'auto'` | `false` | A single-page app. `spa` (no value): it records its own page views (`uvalib-analytics-pageview`), none on load. `spa="auto"`: a page view on load and one per same-document route change (hash change, Back and Forward, `history.pushState`), once the title has settled, never twice in a row for the same URL, with the previous URL as the referrer. Either way Matomo's link tracking is off. |
| `variables` | `Record<string, unknown> \| null` | `null` | Custom dimensions, a JSON object of `{ id: value }`, set before the page view. |
| `downloads` | `string \| undefined` |  | `event`: count downloads without their URLs. Matomo's link tracking is left off; a left or middle click on a link to a file (the `download` attribute, or a download file type) sends the event `['download', '<extension>']` (no URL, no file name), and a click on a link to another site is still sent as an outlink (`trackLink`), as Matomo's link tracking would. Off by default. Read when Matomo is set up; no effect with a Matomo snippet already on the page. |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### Listens for (on document)

| Event | Description |
|---|---|
| `uvalib-analytics-pageview` | Listened for on `document` (not fired): records a page view; `detail` is `{ customTitle?, referrer? }` (default: the document's title and referrer; a referrer without `http` is taken as a path on this origin). |
| `uvalib-analytics-search` | Listened for on `document` (not fired): a Matomo site search; `detail` is `{ searchQuery, searchCategory?, resultCount? }`. |
| `uvalib-analytics-event` | Listened for on `document` (not fired): a Matomo event; `detail` is `{ event: [category, action, name?, value?] }` (`track` is the old name of `event`). |
| `uvalib-analytics-content` | Listened for on `document` (not fired): a Matomo content impression; `detail` is `{ name, piece, target?, interaction? }` (with `interaction`, a content interaction instead). |
| `site-analytics-pageview` | Listened for on `document` too: the same as `uvalib-analytics-pageview`. |
| `site-analytics-search` | Listened for on `document` too: the same as `uvalib-analytics-search`. |
| `site-analytics-event` | Listened for on `document` too: the same as `uvalib-analytics-event`. |
| `site-analytics-content` | Listened for on `document` too: the same as `uvalib-analytics-content`. |

### `<uvalib-audio>`

A long recording played by chapter: an audiobook, an oral history's sessions. One player for the whole list, so starting a chapter stops the one playing. Give the chapters as a list of links to their files, so the page works before (and without) the script: `<ol><li><a href="ch1.mp3" data-duration="12:31">Chapter 1. Down the Rabbit-Hole</a></li>…</ol>`. The first link in each item is the chapter (its text is the title; inline markup such as `<i>` or `lang` is kept); `data-duration` (`12:31`, `1:02:03` or seconds) is shown beside it and gives the slider its length before the file loads. Other links in the item (the chapter's text, a transcript) are kept as links after it. `data-download` on the `<li>` adds a Download link for that chapter (its own file, or the URL given), with `data-size` (bytes or text) after it. Upgraded, each chapter is a real button (“Play Chapter 1. Down the Rabbit-Hole”, its visible text), with its duration; the current chapter gets `aria-current="true"` and says “Now playing” or “Paused” in text, beside an orange bar. Above the list, a player for the current chapter: what is playing (as text, not a live region), Back 15 s, Play/Pause, Forward 30 s, a position slider (a native range, read as “12 minutes 30 seconds of 41 minutes”), the elapsed and total time, and a native Speed select (0.75× to 2×). One `<audio preload="none">` plays everything: nothing loads until the visitor presses Play, and nothing ever plays without a press. `continuous` plays the next chapter when one ends. The position is remembered per page in localStorage (the page's path, plus `storage-key` when a page has more than one recording): on the next visit a “Resume “Chapter 4” at 12:30” button offers to carry on, never playing by itself. Saved on pause, every few seconds while playing, and when the page is left; cleared when the last chapter ends. `no-resume` turns it off. Without storage it simply forgets. Chapter changes, pauses, speed changes and skips are announced politely in one status (a burst of skips once, where it ends); the time is never announced as it runs. A chapter that fails to load says so in text, with a direct link to its file. `download-href` adds a link to the whole recording (an M4B audiobook), with `download-label` and `download-size` (bytes, shown as “312 MB”, or text). Where the browser has the Media Session API, the system's media keys and lock screen show the chapter and can play, pause, seek and change chapter. Before it upgrades, `base.css` holds the player's height above the list and gives each item the height of its upgraded row, so the list does not move.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `label` | `string` | `''` | The player's accessible name, such as the book's title (default “Player”). |
| `continuous` | `boolean` | `false` | Play the next chapter when one ends. |
| `no-resume` | `boolean` | `false` | Don't remember the position (nothing is read from or written to localStorage). |
| `storage-key` | `string` | `''` | Added to the page's path to name what is remembered, for a page with several recordings. |
| `download-href` | `string` | `''` | The whole recording to download (an M4B audiobook with chapters, an MP3). |
| `download-label` | `string` | `'Download the whole recording'` | The download link's text. |
| `download-size` | `string` | `''` | The download's size: bytes (shown as “312 MB”) or text. |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### CSS parts

| Part | Description |
|---|---|
| `player` | The player box above the list. |
| `now` | The line saying what is playing (or the Resume button). |
| `controls` | The player's buttons, slider, time and speed. |
| `download` | The whole recording's download line. |
| `list` | The list of chapters. |
| `chapter` | Each chapter's row. |

#### Events

| Event | Description |
|---|---|
| `uvalib-analytics-event` | For `<site-analytics>`, on the visitor's actions only, never titles or URLs: `['uvalib-audio', 'play', 'chapter <N>', N]` the first time each chapter plays in a page view (N is its place in the list), `['uvalib-audio', 'complete', 'chapter <N>', N]` when it plays to its end, `['uvalib-audio', 'speed', '<speed>', speed]` once the visitor settles on a speed, `['uvalib-audio', 'resume', 'chapter <N>', N]`, and `['uvalib-audio', 'download', 'recording' \| 'chapter <N>']`. Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uva-color-text` |  | Dark-mode role token: text (else `--uva-grey-darkest`). |
| `--uva-color-text-muted` |  | Dark-mode role token: durations (else #4b5563). |
| `--uva-color-link` |  | Dark-mode role token: links and the outline buttons (else `--uva-brand-blue`). |
| `--uva-color-button-bg` |  | Dark-mode role token: Play/Pause and the slider (else `--uva-blue-alt`). |
| `--uva-color-button-text` |  | Dark-mode role token: Play/Pause text (else #fff). |
| `--uva-color-surface-raised` |  | Dark-mode role token: the player's and the controls' background (else #fff). |
| `--uva-color-table-border` |  | Dark-mode role token: the player's border and the rules between chapters (else #dadada). |
| `--uva-color-accent-bg` |  | Dark-mode role token: the “Now playing” marker (else `--uva-brand-blue`). |
| `--uva-color-on-accent` |  | Dark-mode role token: the marker's text (else #fff). |
| `--uva-color-current` |  | Dark-mode role token: the current chapter's bar (else `--uva-brand-orange`). |
| `--uva-color-focus` |  | Dark-mode role token: focus ring (else `--uva-brand-orange`). |

### `<uvalib-back-to-top>`

A “Back to top” button for long pages: minutes, finding aids, transcriptions, long result lists. It stays hidden (`visibility: hidden`, so it is neither a tab stop nor in the accessibility tree) until the top `offset` pixels of the page (default 400) have scrolled out of view: its own document's scroll position (`scrollingElement.scrollTop >= offset`), read on load and on scroll and resize (passive listeners, at most once a frame, or within 100ms where a browser holds back an off-screen frame's animation frames). In a frame, that is the frame's own scrolling, wherever the frame sits in its parent page and however its size changes. If it has focus as it hides, focus moves to the target. Activating it scrolls to the top (smoothly unless the visitor prefers reduced motion) and moves focus to the page's `<h1>` (the first in `<main>`, else the first anywhere, else `#top`), or to `target` (a selector), adding `tabindex="-1"` when it is not focusable, so keyboard and screen reader users land at the top too. The button is fixed in the bottom corner (end side), inside the safe-area insets. The element itself is an empty block 4.75rem tall: put it last in the page's main content and that is the space the button needs, so the last lines can always scroll clear of it. When that space comes into view the button sits in it instead of floating, so it never covers the footer either. It is hidden in print.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `label` |  | `DEFAULT_LABEL` | The button's text. |
| `offset` |  | `DEFAULT_OFFSET` | How many pixels at the top of the page must scroll out of view before the button shows. |
| `target` | `string` | `''` | A selector for where focus goes (default: the page's `<h1>`, else `#top`). |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### CSS parts

| Part | Description |
|---|---|
| `button` | The button. |

#### Events

| Event | Description |
|---|---|
| `uvalib-analytics-event` | For `<site-analytics>`: `['uvalib-back-to-top', 'click']` when activated. Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uvalib-back-to-top-space` | `4.75rem` | The height the element keeps for the button at the end of the content. |
| `--uva-color-surface-raised` |  | Dark-mode role token: button background (else #fff). |
| `--uva-color-button-bg` |  | Dark-mode role token: button border and text (else `--uva-blue-alt`, #007bac). |
| `--uva-color-button-hover-bg` |  | Dark-mode role token: hovered button (else `--uva-blue-alt-A`, #005679). |
| `--uva-color-focus` |  | Dark-mode role token: focus ring (else `--uva-brand-orange`). |
| `--uva-color-shadow` |  | Dark-mode role token: the floating button's shadow. |

### `<uvalib-breadcrumbs>`

A breadcrumb trail, as on library.virginia.edu: links separated by slashes, ending with the current page, at body size. A `<nav aria-label="Breadcrumb">` holding an `<ol>`; the separators are hidden from assistive technology and the last item has `aria-current="page"` (a `<span>`, or a link when it has an href). Give the trail as children: `<a href>` elements, ending with the current page as a text-only element (`<span>Hours</span>`) or a link (`<a href aria-current="page">`). The last child is always the current page. An earlier child without an href is shown as plain text. Children with no text are skipped with one console warning. Hrefs are used as written, and the trail follows changes to the children (attributes and text too). Apps that build the trail in JavaScript set the `items` property instead (it then wins over any children); assigning a new array re-renders. A step back to a search: give its link `data-return-from` with the search page's path (or several, separated by spaces), as in `<a href="/" data-return-from="/">Search</a>`. When the visitor came from that page on this site with a query string (`document.referrer`; a trailing slash or `index.html` does not matter), the step links back to that search (path and query) instead; its text stays the same. Otherwise, as when the result was opened in a new tab or the site sends no referrer, it keeps its href. Nothing is stored or sent. In `items`, the same is `returnFrom`. Inside `<site-page>`, give it `slot="breadcrumbs"`: it is placed between the header (and alerts band) and `<main>`, with the page's gutters. It works anywhere else too. Single-page apps: the trail is drawn from copies of the children, so a router's own click handlers on them do not run. Listen for `uvalib-breadcrumbs-navigate` and cancel it to route in place; hash links need nothing.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `label` | `string` | `'Breadcrumb'` | Accessible name of the navigation landmark. |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### Events

| Event | Description |
|---|---|
| `uvalib-analytics-event` | For `<site-analytics>`: a click on a trail link, `['uvalib-breadcrumbs', 'link-click', 'level <N>', <N>]` (N from 1, the first step); never the label or URL. Bubbles and is composed. |
| `uvalib-breadcrumbs-navigate` | A plain click on a trail link: `detail` is `{ href, index }` (href as written). Cancel it (`preventDefault()`) to navigate in the app; the click's default is then prevented. Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uva-blue-alt-dark` | `#005679` | Link colour. |
| `--uva-grey-darkest` | `#2b2b2b` | Current page colour. |
| `--uva-grey-dark` | `#4f4f4f` | Separator colour. |
| `--uva-color-utility-link` |  | Dark-mode role token: link colour, #005679 in light as on library.virginia.edu (else `--uva-blue-alt-dark`). |
| `--uva-color-text` |  | Dark-mode role token: current page colour (else `--uva-grey-darkest`). |
| `--uva-color-text-muted` |  | Dark-mode role token: separator colour (else `--uva-grey-dark`). |
| `--uva-color-focus` |  | Dark-mode role token: focus ring (else `--uva-brand-orange`). |

### `<uvalib-card>`

One card: a collection (title and “N texts”), a photo (image, count, date, category, title, excerpt) or any other raised summary. With `href`, the heading is the link and a pseudo-element stretches that link over the card, so the whole card is one click. The arrow is only a visual aid. The card is never wrapped in an `<a>`. A clickable card must not contain another link, button or other control: the stretched link covers it. A static card (no `href`, or an empty or unsafe one) has no stretch, so its excerpt and `actions` slot may contain links. With `href`, the heading needs an accessible name (text, or an image `alt` or `aria-label`); otherwise the link is hidden. `media-shape="circle"` draws the media as a centered circle, for a person or avatar. The image keeps its alt, and the count badge still sits on it. Any other shape is ignored. Regions are light-DOM children. Give `slot="media"`, `slot="badge"`, `slot="heading"`, `slot="meta"`, `slot="chip"` or `slot="actions"`; anything else (including text) is the excerpt. An image needs a real alt, or `alt=""` when the heading already names it. A date belongs in `<time>` in the meta slot. One element per chip. `actions` is a row of links or buttons on a static card (“Read the story”, “Photos (132)”). `selectable` is for choosing several results (to cite, ask about or request): a real, labelled checkbox goes before the title (its name is `select-label` and the title, “Select Rotunda”), and with `href` the title is an ordinary link rather than the whole card, so the card may also hold other links and buttons. The card itself is never the click target. A selected card shows the ticked box and a thicker accent edge, so the state is not colour alone. `selected` is the state; `item-id` (or the element's `id`) is what events report. In `<uvalib-card-grid selectable>` the grid sets `selectable` and reports the selection. The heading level defaults like `<events-section>`: one below the nearest heading before the card, or 3 when there is none. `heading-level` (1–6) wins. An invalid value is ignored.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `href` | `string \| undefined` |  | Makes the card one link: the heading stretches over the card. Empty is not a link. |
| `compact` | `boolean` | `false` | Reduce padding and gaps without shrinking text or controls. |
| `new-tab` | `boolean` | `false` | Open the heading link in a new tab and announce that on the link alone. |
| `media-shape` | `string` | `''` | `circle` crops the media to a centered circle and keeps the image alt. Anything else is ignored, with one console warning. |
| `heading-level` | `number \| undefined` |  | Heading level of the title, 1–6. Unset, it is one below the nearest heading before this card, or 3 when there is none. Any other value is ignored. |
| `selectable` | `boolean` | `false` | Selectable mode: a labelled checkbox before the title, and the title link (with `href`) an ordinary link instead of the whole card. Off, the card is unchanged. Reflected. |
| `selected` | `boolean` | `false` | Whether a selectable card is selected (its checkbox ticked). Reflected. Setting it fires no event. |
| `item-id` | `string` | `''` | The id reported in selection events and by `<uvalib-card-grid>`'s `selectedIds`. Falls back to the element's `id`. |
| `select-label` | `string` | `'Select'` | The checkbox's visible text; its accessible name is this followed by the title. |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### Slots

| Slot | Description |
|---|---|
| `media` | Image or other media. An `<img>` needs a real alt, or `alt=""` when the heading names it. |
| `badge` | Short label drawn over the media, such as “13 photos”. |
| `heading` | The card title. With `href`, this heading’s link is the card, so it needs an accessible name. |
| `meta` | Date (`<time>`) or byline, under the title. |
| `chip` | Category. One element per chip. |
| `actions` | Links or buttons on a static card. A clickable card must not contain them; the card link covers them. |
| (default) | Excerpt. A static card may put links here; a clickable card must not contain other controls. |

#### Events

| Event | Description |
|---|---|
| `uvalib-card-select` | A visitor ticked or cleared a selectable card's checkbox: `detail` is `{ id, selected }` (`id` from `item-id`, else the element's `id`). `selected` is already updated; cancel it (`preventDefault()`) to undo the change, for example at a selection limit. Not fired when `selected` is set from script. Bubbles and is composed. |
| `uvalib-analytics-event` | For `<site-analytics>`: a primary-button click on the card link that was not already canceled, including a modified click, `['uvalib-card', 'card-click', 'single']` or, inside `<uvalib-card-grid>`, `['uvalib-card', 'card-click', '<n>', <n>]` (n from 1, the card’s place in that grid); in selectable mode also `['uvalib-card', 'card-select' \| 'card-unselect', <position>]` when a visitor ticks or clears the box. Never the title, id or URL. Bubbles and is composed. |
| `uvalib-card-navigate` | A plain click on the card link: `detail` is `{ href, position }` (`position` is `'single'` or `'1'`, `'2'`, …). Cancel it (`preventDefault()`) to route in the app; the click’s default is then prevented. Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uva-brand-blue` | `#232d4b` | Title link when `--uva-color-link` is unset, and the badge background when `--uva-color-accent-bg` is unset. |
| `--uva-blue-alt-300` | `#BFE7F7` | Chip background. With `--uva-blue-alt-dark` this pair is 6.13:1 (WCAG AA for normal text, short of AAA’s 7:1). |
| `--uva-blue-alt-dark` | `#005679` | Chip text. |
| `--uva-grey-100` | `#DADADA` | Hover shadow colour when `--uva-color-shadow` is unset. |
| `--uva-color-surface-raised` |  | Dark-mode role token: card background (else #fff). |
| `--uva-color-border` |  | Dark-mode role token: card border (else `--uva-grey-100`). |
| `--uva-color-text` |  | Dark-mode role token: body text (else `--uva-grey-darkest`). |
| `--uva-color-text-muted` |  | Dark-mode role token: meta line (else #4f4f4f). |
| `--uva-color-link` |  | Dark-mode role token: title link (else `--uva-brand-blue`). |
| `--uva-color-focus` |  | Dark-mode role token: focus ring on the card (else `--uva-brand-orange`). |
| `--uva-color-button-bg` |  | Dark-mode role token: a selectable card's checkbox and the selected card's edge (else `--uva-blue-alt`, #007bac). |
| `--uva-color-accent-bg` |  | Dark-mode role token: badge background (else `--uva-brand-blue`). |
| `--uva-color-on-accent` |  | Text on the badge (else #fff). |
| `--uva-color-shadow` |  | Dark-mode role token: hover shadow colour (else `--uva-grey-100`). |

### `<uvalib-card-grid>`

A grid of `<uvalib-card>` elements. It is a list, so a screen reader announces how many cards there are. Safari drops that list when markers are removed, so the list role is set as well as the `<ul>`. Columns follow the theme’s breakpoints on the grid’s own width (a container query, so a sidebar collapses the grid too): four above 992px, two through 767px, then one. Cards in a row match the height of the tallest. Set `min-card-width` (a length: `16rem`, `240px`, …) to use `repeat(auto-fill, minmax(min(100%, <width>), 1fr))` instead. An invalid value is ignored, with one console warning, and the 4/2/1 columns stay. Only `<uvalib-card>` children are listed. Anything else is left in the tree (hidden in light DOM) and warned about once. The grid gives each card a `slot` while it is inside; that attribute is removed when the card leaves, so it is not hidden by another shadow root. `selectable` makes every card in the grid selectable (a labelled checkbox on each; see `<uvalib-card>`) and draws a selection bar above the list: “N selected” (“None selected”), a polite status, with a Clear selection button. The bar is always there while the grid is selectable, so the list does not move when the count changes; `no-selection-bar` leaves it out for an app that shows the count elsewhere. `selectedIds` reads or sets the selection; `uvalib-selection-change` reports a visitor's change.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `compact` | `boolean` | `false` | Reduce grid gaps and card padding for compact results. |
| `min-card-width` | `string \| undefined` |  | When a length (`16rem`, `240px`, `20ch`, `40%`), the grid fills by that minimum instead of the fixed 4/2/1 columns. Any other value is ignored. |
| `selectable` | `boolean` | `false` | Every card is selectable, and a selection bar shows the count with Clear. Reflected. |
| `no-selection-bar` | `boolean` | `false` | With `selectable`: no selection bar (the app shows the count and Clear itself). |
| `clear-label` | `string` | `'Clear selection'` | The Clear button's text. |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### Slots

| Slot | Description |
|---|---|
| (default) | `<uvalib-card>` elements, one per cell. |

#### CSS parts

| Part | Description |
|---|---|
| `selection-bar` | The selection bar. |
| `selection-count` | The “N selected” status. |
| `selection-clear` | The Clear selection button. |

#### Events

| Event | Description |
|---|---|
| `uvalib-selection-change` | A visitor changed the selection (a card's checkbox, or Clear selection): `detail` is `{ selected, reason, id? }`, `selected` the selected cards' ids in grid order, `reason` `toggle` or `clear`, `id` the card that changed (toggle). Not fired when `selectedIds`, `clearSelection()` or a card's `selected` is set from script. Bubbles and is composed. |
| `uvalib-analytics-event` | For `<site-analytics>`: `['uvalib-card-grid', 'selection-clear']` when a visitor clears the selection. Never ids or titles. Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uva-color-button-bg` |  | Dark-mode role token: the Clear button's border and text (else `--uva-blue-alt`). |
| `--uvalib-card-min` |  | Set from `min-card-width` when that value is a length. The grid uses it as the `auto-fill` minimum. |

### `<uvalib-chip-group>`

A row of chips: a segmented control or single-select filter (`mode="single"`), filter chips that toggle (`mode="multi"`), or suggestion chips that go somewhere (`mode="links"`), as in a year rail with counts (“2005 213”), a sort toggle (“Most photos \| Date \| Title A–Z”) or “Try: snow on the Lawn”. Give the chips as children, `<button value="2005" data-count="213">2005</button>` (the value is the `value` attribute, else `data-value`, else the text; `disabled` disables), or `<a href>` in `links` mode, or set the `items` property (`{ value, label, count?, href?, disabled?, swatch? }`), which wins over the children while set. The chips follow later changes to the children. `single`: native radios drawn as chips, in a `role="radiogroup"` named by `label`. Tab enters the group at the selected chip, the arrow keys move and select (as any radio group), and `value` is the selected chip's value. `multi`: toggle buttons with `aria-pressed`, and `value` is an array (as an attribute, comma-separated). `links`: links, or buttons that fire `select`, with no selected state; a chip whose href is unsafe (`javascript:`) is plain text, and an empty href is a button. `data-swatch` (or `swatch` in `items`) is a CSS colour drawn as a small bordered square before the label, so the chips double as a chart's or map's colour key. It is decorative (`aria-hidden`) and never the only cue: the name stays the label. An invalid colour is ignored with one warning. In forced colors the square keeps its colour. A count is shown in a smaller muted span after the label and read as part of the name: “2005, 213 items”, with `count-label` in place of “items”. A selected chip is filled, keeps its border and shows a tick. Chips wrap on a narrow screen; `scroll` keeps them on one row that scrolls sideways, with its scrollbar shown and a fade at an edge with more chips. Each chip is a target at least 44px square. `segmented` joins the chips into one bar that does not wrap (a long label wraps inside its segment), like the header's Light / Dark / System control. `description` is a hint shown under the chips and tied to the group with `aria-describedby`, so it is read when focus enters the group (“Keyword matches your words…”). It is plain text in the element's own root, so it works in a closed shadow root. `url-param` (for example `year`) keeps the value in the address (`?year=2005`, a multi value comma-separated, inside the hash on a hash route). It is read on connect; the markup's `value` stands for the address without the parameter, and any other value is written, an empty one as `?year=`. Each change is one `pushState`: in `multi` at once, in `single` once the visitor settles (a second after the last change, so arrowing through a year rail adds one entry, none if it ends where it started). Back and Forward are followed and fire `change` with `restored: true`.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `mode` | `ChipGroupMode` | `'single'` | `single` (radios: one value), `multi` (toggles: an array of values) or `links`. |
| `label` | `string` | `''` | The group's accessible name (required), also the first part of the analytics name. |
| `description` | `string` | `''` | A hint shown under the chips and read with the group when focus enters it (`aria-describedby` on the group). Plain text. |
| `value` | `string \| string[]` | `''` | The selection: a chip's value in `single`, an array of values in `multi` (as an attribute, comma-separated). Setting it does not fire `change`. Unused in `links`. |
| `count-label` | `string` | `'items'` | The word after a count in each chip's accessible name: “2005, 213 items”. |
| `scroll` | `boolean` | `false` | One row that scrolls sideways instead of wrapping. |
| `segmented` | `boolean` | `false` | Join the chips into one segmented bar. |
| `url-param` | `string` | `''` | Query parameter that keeps the value in the address, for example `year` → `?year=2005`. |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### CSS parts

| Part | Description |
|---|---|
| `swatch` | The colour square before a chip's label (`data-swatch`, `swatch`). |

#### Events

| Event | Description |
|---|---|
| `change` | The visitor changed the selection (`single`, `multi`), or Back or Forward changed it through `url-param`: `detail` is `{ value, restored? }` (a string in `single`, an array in `multi`; `restored` is true for Back and Forward). Not fired when the app sets `value`. Bubbles and is composed. |
| `select` | `links` mode: a chip was chosen. `detail` is `{ value, href? }`. For a link, a plain primary click fires it cancelable: cancel it (`preventDefault()`) to route in the app, and the click's default is prevented too. Bubbles and is composed. |
| `uvalib-analytics-event` | For `<site-analytics>`, on the visitor's actions only: `['uvalib-chip-group', 'change', '<label>: <chip label>', <count>?]` (in `single`, one second after the last change, for the chip then selected; in `multi`, for the chip toggled), and `['uvalib-chip-group', 'select', '<label>']` in `links` mode (never the chip or its URL). The count is sent when it is a number. Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uva-color-surface-raised` |  | Dark-mode role token: chip background (else #fff). |
| `--uva-color-control-border` |  | Dark-mode role token: chip border (else `--uva-grey`, #808080). |
| `--uva-color-link` |  | Dark-mode role token: chip text and hover border (else `--uva-brand-blue`). |
| `--uva-color-text-muted` |  | Dark-mode role token: the count and the description (else #4f4f4f). |
| `--uva-color-accent-bg` |  | Dark-mode role token: selected chip background and border (else `--uva-brand-blue`). |
| `--uva-color-on-accent` |  | Dark-mode role token: selected chip text (else #fff). |
| `--uva-color-focus` |  | Dark-mode role token: focus ring (else `--uva-brand-orange`). |
| `--uva-color-surface` |  | Dark-mode role token: the page background the scrolling row fades into at an edge with more chips (else #fff; `--uvalib-page-background` first, which `applyHostStyles` sets on a transparent page). |

### `<uvalib-citation>`

One record's citation in several formats (MLA, APA, Chicago, Bluebook…), a radio group to choose one, and a Copy citation button, as in Virgo's Cite dialog. Inline on a record page or inside a dialog: it assumes nothing about where it sits. Give each format as a child, `<blockquote data-format="MLA">…</blockquote>` (any element with `data-format`), so the page reads the same before the script loads (with `base.css`, only the first shows then, and the chooser's and button's space is held). Inline markup in a citation (`<i>` or `<em>` for a title) is kept; other elements are reduced to their text and nothing is parsed as HTML. Apps set the `citations` property instead (`[{ format, text, html? }]`, winning over the children while set); `html` keeps only inline elements, too. The formats are native radios drawn as one segmented bar (`role="radiogroup"`, "Citation format"): one tab stop, the arrow keys move and select, and the selected one is filled and ticked. `format` names the selected one (default the first). With `remember`, the visitor's last choice is kept in localStorage (per site) and wins over `format` on their next record. The selected citation is shown as selectable text in a region named "<format> citation". Copy citation copies it as plain text and as HTML where the browser allows (so an italic title stays italic when pasted into a word processor) and says "MLA citation copied" in a polite status next to the button, in the text colour (AAA), not in a toast. If the clipboard is unavailable, the citation is selected and the status says to copy it with the keyboard. `ris-href` adds a "Download RIS" link (`ris-label`) with a `download` attribute. Other export links go in the `actions` slot (`<a slot="actions" href="…" download>EndNote</a>`), after it.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `label` | `string` | `'Cite this item'` | The group's visible label and accessible name. |
| `hide-label` | `boolean` | `false` | Hide the label visually (it still names the group), for a dialog whose heading says it. |
| `format` | `string` | `''` | The selected format's name (default the first). Reflected when the visitor chooses one. |
| `remember` | `boolean` | `false` | Keep the visitor's last format in localStorage (per site), winning over `format`. |
| `ris-href` | `string` | `''` | A RIS file for the record: adds a download link. |
| `ris-label` | `string` | `'Download RIS'` | The RIS link's text. |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### Slots

| Slot | Description |
|---|---|
| `actions` | More export links or buttons, after Copy citation and Download RIS. |

#### Events

| Event | Description |
|---|---|
| `uvalib-citation-format` | The visitor chose another format: `detail` is `{ format }`. Not fired when the app sets `format`. Bubbles and is composed. |
| `uvalib-analytics-event` | For `<site-analytics>`, on the visitor's actions only: `['uvalib-citation', 'format', '<format>']` (once the visitor settles on one, a second after the last change), `['uvalib-citation', 'copy', '<format>']` and `['uvalib-citation', 'download', 'ris']`. Never the citation. Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uva-color-text` |  | Dark-mode role token: label, citation and status colour (else `--uva-grey-darkest`). |
| `--uva-color-border` |  | Dark-mode role token: the citation's border (else #dadada). |
| `--uva-color-surface-raised` |  | Dark-mode role token: the citation's, segments' and buttons' background (else #fff). |
| `--uva-color-control-border` |  | Dark-mode role token: segment border (else `--uva-grey`, #808080). |
| `--uva-color-link` |  | Dark-mode role token: segment and button text, button border (else `--uva-brand-blue`). |
| `--uva-color-accent-bg` |  | Dark-mode role token: the selected segment (else `--uva-brand-blue`). |
| `--uva-color-on-accent` |  | Dark-mode role token: the selected segment's text (else #fff). |
| `--uva-color-focus` |  | Dark-mode role token: focus ring (else `--uva-brand-orange`). |

### `<uvalib-combobox>`

An editable text field that suggests values as you type, from a local list or a URL: a person, place or subject picker. It follows the WAI-ARIA APG “Editable Combobox With List Autocomplete”: a real `<input role="combobox">` and a `role="listbox"` popup under it. Suggestions come from the `items` property (`{ value, label?, description?, disabled? }` objects, or strings), from `<option>` children (directly or inside a `<datalist>`; the `label` attribute or text is the label, `data-description` the second line), or from `src`, a URL template with `{q}` (fetched 250 ms after the last keystroke once the text has `min-length` characters, default 1; a newer keystroke aborts the older request; the response is a JSON array of the same shape, or anything `transform(data, query)` turns into one). `items` wins over the children while set. Local suggestions match anywhere in the label, ignoring case and accents, those starting with the text first, then those with a word starting with it; at most `max-results` (default 50, 0 for all) are shown, which keeps a list of 16,000 people fast. The matched text is bold and underlined in a `<mark>`. Keys: Down opens the list on the first suggestion and moves (wrapping), Up opens on the last, Alt+Down opens without moving, Alt+Up closes, Enter chooses the active suggestion (and then does not submit the form; with none active, Enter submits as in any field), Escape closes the list and a second Escape clears the field, Home, End, Left and Right move the caret, and Tab leaves without choosing. A real clear button (“Clear <label>”, 44px, shown only with text) empties the field and returns focus to it. Free text is allowed: `value` is whatever is in the field, and `selected` the chosen suggestion (or null); typing after choosing clears it, and leaving the field with text that is exactly one suggestion's label chooses it. `must-choose` makes any other text invalid (“Choose one of the suggestions.”). The element is form-associated: with `name` it submits the chosen suggestion's value, or else the text, and a form reset restores the `value` attribute. `required` and `disabled` (also from a disabled fieldset) work as on an input. A polite status says “5 suggestions”, “50 of 1,234 suggestions”, “No suggestions”, “Loading suggestions” or “Couldn't load suggestions” half a second after the list settles (never on the first render); the popup shows the same notes visibly. A failed load never throws. Where the browser supports the Popover API and CSS anchor positioning, the popup is a manual popover in the top layer, anchored under the field and as wide as it (above it when there is no room below), so an ancestor with `overflow: hidden` or a scrolling panel never clips it. Elsewhere it is positioned under the field inside the element, as before. Pages can style the runtime state with `:state(open)`, `:state(invalid)` and `:state(loading)` (no attributes are added). Before it upgrades, `base.css` shows the label (from the attribute) and holds the field's height. A fallback `<input list>` child works as a plain field meanwhile; on upgrade its text, `name` and `placeholder` carry over, and it is disabled so it does not submit twice.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `label` | `string` | `''` | The field's visible label (required); also the analytics name. |
| `description` | `string` | `''` | A hint under the field, read with it (aria-describedby). |
| `placeholder` | `string` | `''` |  |
| `name` | `string` | `''` | The form field name. |
| `value` | `string` | `''` | The text in the field. The attribute is the starting text, and what a form reset restores. Setting it does not fire `change`. |
| `src` | `string` | `''` | A URL template with `{q}` (the trimmed text, URL-encoded) that returns suggestions as JSON. |
| `min-length` | `number` | `1` | Characters typed before suggestions appear (and `src` is fetched). |
| `max-results` | `number` | `50` | The most suggestions shown at once; 0 for all. |
| `must-choose` | `boolean` | `false` | Text that is not one of the suggestions is invalid. |
| `required` | `boolean` | `false` |  |
| `disabled` | `boolean` | `false` |  |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### CSS parts

| Part | Description |
|---|---|
| `label` | The visible label. |
| `input` | The text field. |
| `clear` | The clear button. |
| `popup` | The popup under the field. |
| `option` | Each suggestion. |
| `description` | The hint under the field. |

#### CSS states

| State | Description |
|---|---|
| `:state(open)` | The popup is showing (suggestions or a note such as “No suggestions”). |
| `:state(invalid)` | The text was shown as invalid (`aria-invalid="true"`: `must-choose` text that is not a suggestion, after leaving the field or pressing Enter). |
| `:state(loading)` | Suggestions from `src` are loading. |

#### Events

| Event | Description |
|---|---|
| `type` |  |
| `input` | The text changed by typing (the native event of the field, composed). Not fired when an option is chosen. |
| `select` | A suggestion was chosen (click or Enter). `detail` is `{ item }`, the object given. Bubbles and is composed. |
| `change` | The value was committed: a suggestion chosen, the field cleared, or the field left with changed text. `detail` is `{ value, item }` (`item` is the chosen suggestion or null). Not fired when the app sets `value` or `selected`. Bubbles and is composed. |
| `uvalib-analytics-event` | For `<site-analytics>`: `['uvalib-combobox', 'select', '<label>', <position from 1>]` when a suggestion is chosen, `['uvalib-combobox', 'clear', '<label>']` when the clear button or Escape empties the field, and `['uvalib-combobox', 'error', 'load']` once when `src` fails. Never the typed text or a suggestion's text or value. Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uvalib-combobox-popup-max-block-size` | `min(18rem, 60vh)` | Tallest the suggestions list grows before it scrolls. `base.css` sets 18rem while it is open under `<html data-uva-embedded>` (a content-sized frame is short, so 60vh would be too). |
| `--uva-color-surface-raised` |  | Dark-mode role token: field and popup background (else #fff). |
| `--uva-color-control-border` |  | Dark-mode role token: field and popup border (else `--uva-grey`, #808080). |
| `--uva-color-input-text` |  | Dark-mode role token: field and suggestion text (else #2b2b2b). |
| `--uva-color-text-muted` |  | Dark-mode role token: descriptions, notes and the clear icon (else #4f4f4f). |
| `--uva-color-surface-hover` |  | Dark-mode role token: active suggestion background (else #dadada). |
| `--uva-color-track` |  | Dark-mode role token: hovered suggestion background (else #f1f1f1). |
| `--uva-color-accent-bg` |  | Dark-mode role token: the active suggestion's bar and outline (else `--uva-brand-blue`). |
| `--uva-color-focus` |  | Dark-mode role token: focus ring (else `--uva-brand-orange`). |
| `--uva-color-shadow` |  | Dark-mode role token: popup shadow. |

### `<uvalib-confirm>`

A review-and-confirm panel for an action that matters: booking a room, reserving equipment, registering for an event, placing, renewing or cancelling a hold. It shows what will happen (`item`, `place`, `time` and `for` slots, as a list of terms; any other markup in the default slot), the rules or obligations (`slot="rules"`), and Confirm and Cancel. The app does the action; the panel only presents it. The app drives it with events and `state`: pressing Confirm sets `state="busy"` at once (so a second press does nothing, before the app has even heard of the first) and fires `uvalib-confirm`; the app does the action and sets `state` to `done`, `failed` (with the reason in `message`) or `unknown` (the system did not answer in time: it may have gone through; `message` says what to check). Cancel the event to stay where it was. Events rather than an async callback: they work the same from any framework or none, an MCP App can relay them across its frame (a promise cannot cross it), the app owns its timeouts (only it knows when an answer is `unknown`), and a panel re-rendered from saved data can be put straight into its outcome. The buttons follow the state: Confirm and Cancel (idle); both inert while busy (focusable, `aria-disabled`); Try again and Cancel (failed); Close (done, unknown: trying again could do it twice). The outcome is a base.css message box (`.uvalib-message`: success, error, warning) whose text is 7:1 or more on its background in light and dark (WCAG AAA), and which says what happened in words, never by colour alone. The app must not set `failed` after `done`: Close would become Try again and could repeat an action that succeeded. A value that is not a state is ignored (one warning). Focus and announcements: `show(opener)` shows the panel and focuses its heading (modal too, even when the content has an `[autofocus]` control: a review starts at its title); Cancel and Close hide it and return focus to the opener (or `return-focus`). Busy is announced politely. An outcome that arrives while focus is in the panel moves focus to the outcome box, which is then read (so a stray Enter cannot press Close); `failed` leaves focus on Try again and is announced assertively; with focus elsewhere, `done` is announced politely and `failed` and `unknown` assertively. Nothing is announced on the first render. `modal` shows the same panel in a `<uvalib-dialog>` (the page is inert behind it; Escape and the backdrop dismiss it as Cancel or Close would, but never while busy for the backdrop; Escape while busy only hides it, and the outcome is still announced). Inline (the default) suits an MCP App, whose frame grows with its content; a modal is clipped to the frame. Inside an `inert` subtree (an MCP App view that a newer one superseded) it does nothing: Confirm, Cancel and Close cannot be pressed (by pointer, keyboard or a scripted `click()`), no event fires, and nothing is announced, even when the app still sets `state`. List mode (`items`, issue #114): several items at once (renew three loans, cancel two holds), with a result per item. Setting `items` (an array, even empty) lists them in the panel: a title, a secondary line (`detail`) and a status line (`status` text, or a child of the app's in the slot named by `statusSlot`), each with a 44px Remove button named "Remove <title>" (before Confirm, and after `failed` or `unknown` on the items not done; focus moves to the next item's Remove, else the previous, else Cancel, or after an outcome Try again or Close, and the removal is announced politely, never the summary again). `{count}` in `heading`, `confirm-label` and `retry-label` becomes "3 books" (`noun`, `noun-plural`); Confirm gets the count appended when its label has none, and cannot be pressed with no items. Confirm fires `uvalib-confirm` with `detail.ids`. The app sets `results` (`{ [id]: { status, message } }`, a new object each time); each shows in place, in words with an icon. When every id sent has one, the panel sets `state` itself (any failed: `failed`; else any unknown: `unknown`; else `done`) and announces a summary once, politely ("2 done, 1 not done."). Setting an outcome `state` instead gives the ids without a result that status, and that state stands. Try again (after `failed` or `unknown`) sends only the ids not done, with `retry: true`; the done ones stay shown. The secondary button is then Close (`uvalib-confirm-close`) when anything may have gone through, else Cancel. The panel never writes `items` or `results`. Without `items`, nothing changes. Not safe to repeat (issue #116): `retry="failed"` makes Try again send only the items that failed, never one that may have gone through (`unknown`), for renewals, holds, bookings and payments. A result's own boolean `retry` decides for its item either way (`false`: never resend it); an item without a result has the panel's outcome state. While others are in Try again, an unknown item left out of it says "Check before trying again." (`result-unknown-hint`) when it has no `message`; with nothing left to try again, Close replaces Try again (focus goes to the outcome) and the summary ends "Check what went through before trying again." (`no-retry-label`, said once, in place of `unknown-hint`). Such items can still be removed.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `heading` | `string` | `'Review and confirm'` | The panel's heading (and, modal, the dialog's name). |
| `heading-level` | `number` | `2` | The heading's level, 1 to 6 (default 2). |
| `state` | `ConfirmState` | `'idle'` | `idle`, `busy`, `done`, `failed` or `unknown`. Reflected. The app sets the outcome. |
| `message` | `string` | `''` | The outcome's detail: why it failed, what to check, or what was done (a confirmation number). Plain text. |
| `modal` | `boolean` | `false` | Show the panel in a modal `<uvalib-dialog>`. Read once, at the first render. |
| `open` | `boolean` | `false` | Modal: whether the dialog is open (as `show()` and `hide()`). Reflected. |
| `return-focus` | `string \| HTMLElement \| null` | `null` | Where focus goes when the panel hides and the opener is gone: a selector or an element. |
| `confirm-label` | `string` | `'Confirm'` |  |
| `cancel-label` | `string` | `'Cancel'` |  |
| `retry-label` | `string` | `'Try again'` |  |
| `close-label` | `string` | `'Close'` |  |
| `busy-label` | `string` | `'Working…'` | Shown and announced while busy. |
| `item-label` | `string` | `'What'` |  |
| `place-label` | `string` | `'Where'` |  |
| `time-label` | `string` | `'When'` |  |
| `for-label` | `string` | `'For'` |  |
| `done-label` | `string` | `'Done.'` | The done outcome's first line. |
| `failed-label` | `string` | `'That did not go through.'` | The failed outcome's first line. |
| `unknown-label` | `string` | `'We could not tell whether that went through.'` | The unknown outcome's first line. |
| `unknown-hint` | `string` | `'Check before you try again, so it is not done twice.'` | The unknown outcome's second line when there is no `message`. |
| `noun` | `string` | `'item'` | List mode: what an item is, for "3 books" (`{count}`). |
| `noun-plural` | `string` | `''` | List mode: the plural (default: `noun` and "s"). |
| `remove-label` | `string` | `'Remove'` | List mode: the Remove button's visible word; its name adds the title ("Remove The Lost World"). |
| `removed-label` | `string` | `'Removed {title}.'` | List mode: announced on removal (`{title}`). |
| `left-label` | `string` | `'{count} left.'` | List mode: announced after a removal (`{count}`). |
| `retry-left-label` | `string` | `'{count} to try again.'` | List mode: announced after removing an item that failed or is unknown (`{count}`, those left to try again). |
| `empty-label` | `string` | `'Nothing left to confirm.'` | List mode: shown, and announced, when no item is left. |
| `result-done-label` | `string` | `'Done.'` | List mode: a done item's word. |
| `result-failed-label` | `string` | `'Not done.'` | List mode: a failed item's word (its `message` says why). |
| `result-unknown-label` | `string` | `'May have gone through.'` | List mode: an unknown item's word. |
| `result-unknown-hint` | `string` | `'Check before trying again.'` | List mode: an unknown item's second line, when it has no `message` and Try again leaves it out (others are in it). |
| `retry` | `'all' \| 'failed'` | `'all'` | List mode: which items Try again sends. `all` (the default): every item not done. `failed`: only those that failed, never one that may have gone through (`unknown`): for an action that is not safe to repeat (a renewal, a hold, a booking, a payment). A result's own boolean `retry` decides for that item either way. Set it before Confirm. Single mode never offers Try again after `unknown`, so it changes nothing there. |
| `no-retry-label` | `string` | `'Check what went through before trying again.'` | List mode: added to the summary when nothing is left to try again and an item may have gone through. |
| `done-count-label` | `string` | `'{count} done'` | List mode: the summary's part for done items (`{count}`, a number). |
| `failed-count-label` | `string` | `'{count} not done'` | List mode: the summary's part for failed items. |
| `unknown-count-label` | `string` | `'{count} may have gone through'` | List mode: the summary's part for unknown items. |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### Slots

| Slot | Description |
|---|---|
| `item` | What it is: the room, the item, the event. |
| `place` | Where: a library, a branch, a pickup location. |
| `time` | When: a date and time range (in `<time>`). |
| `for` | For whom: the person's name, or a group. |
| `rules` | Rules or obligations that apply (a list, or a short paragraph), shown before the buttons. |
| `done` | More for the done outcome, after its line (a link to My Account, say). |
| `failed` | More for the failed outcome, after its line. |
| `unknown` | More for the unknown outcome: where to check. |
| (default) | Any other summary markup, under the list of terms. |
| `statusSlot` | List mode: an item's status line (an element of the app's), in the slot its item's `statusSlot` names. |

#### CSS parts

| Part | Description |
|---|---|
| `panel` | The panel. |
| `heading` | The heading (inline only; modal, the dialog's heading). |
| `summary` | The list of terms. |
| `rules` | The rules box. |
| `outcome` | Each outcome box. |
| `items` | List mode: the list. |
| `item` | List mode: each item. |
| `remove` | List mode: each Remove button. |
| `result` | List mode: each item's result line. |
| `actions` | The button row. |
| `confirm` | The primary button (Confirm, Try again, Close). |
| `cancel` | Cancel. |

#### CSS states

| State | Description |
|---|---|
| `:state(busy)` | The action is running. |
| `:state(done)` | The outcome is done. |
| `:state(failed)` | The outcome is failed. |
| `:state(unknown)` | The outcome is unknown. |

#### Events

| Event | Description |
|---|---|
| `uvalib-confirm-remove` | List mode: Remove pressed: `detail` is `{ id, remaining }`. Update your own list; cancel it (`preventDefault()`) to keep the item. Bubbles, is composed and cancelable. |
| `type` |  |
| `uvalib-confirm` | The visitor pressed Confirm (or Try again): `detail` is `{ attempt, retry }`, and in list mode `ids` (the items to act on). `state` is already `busy`. Do the action, then set `state`. Cancel it (`preventDefault()`) to go back to the state before. Bubbles, is composed and cancelable. |
| `uvalib-confirm-cancel` | Cancel (or, modal, Escape or the backdrop) before the action ran or after it failed: `detail` is `{ reason }`. By default the panel hides and focus returns; cancel the event to keep it (a modal already closed by Escape stays closed). Bubbles and is composed. |
| `uvalib-confirm-close` | Close after done or unknown (or, modal, Escape or the backdrop then): `detail` is `{ reason }`. By default the panel hides and focus returns; cancel the event to keep it. Bubbles and is composed. |
| `uvalib-analytics-event` | For `<site-analytics>`: `['uvalib-confirm', 'confirm']`, `['uvalib-confirm', 'retry']` or `['uvalib-confirm', 'cancel']` when a visitor does that (not when the page cancels the event); list mode: `['uvalib-confirm', 'confirm' \| 'retry', 'items', count]`, and when the results are in `['uvalib-confirm', 'results', 'done' \| 'failed' \| 'unknown', count]` (each count over 0). Never the heading, summary, message, titles or ids. Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uva-color-surface-raised` |  | Dark-mode role token: panel background (else #fff). |
| `--uva-color-border` |  | Dark-mode role token: panel edge (else #dadada). |
| `--uva-color-text` |  | Dark-mode role token: text (else `--uva-grey-darkest`). |
| `--uva-color-text-muted` |  | Dark-mode role token: the terms and the busy line (else #4b5563, 7.5:1 on white). |
| `--uva-color-button-bg` |  | Dark-mode role token: the primary button and Cancel's outline (else `--uva-blue-alt`). |
| `--uva-color-button-text` |  | Dark-mode role token: the primary button's text (else #fff). |
| `--uva-color-button-hover-bg` |  | Dark-mode role token: hovered buttons (else `--uva-blue-alt-A`). |
| `--uva-color-focus` |  | Dark-mode role token: focus ring (else `--uva-brand-orange`). |
| `--uva-color-alert-text` |  | Dark-mode role token: outcome text (else `--uva-grey-darkest`; 7:1 or more on each outcome background). |
| `--uva-color-status-success-border` |  | List mode: the done icon (else `--uva-green-A`). |
| `--uva-color-alert-critical-border` |  | List mode: the failed icon (else `--uva-red-B`). |

### `<uvalib-contents>`

Sub-navigation or a table of contents, as library.virginia.edu's sub-navigation: a `<nav>` landmark (named by `label`, "Contents" by default) with the label as a visible headline, and a nested list of links with dividers between the top-level entries and a bar beside each nested level. Give the list as a child: an `<ol>` or `<ul>` of `<li>` elements, each with an `<a href>` (or plain text for a group label) and, for sub-entries, a nested `<ol>`/`<ul>`, to any depth. Other children (a heading) are ignored. The list follows changes to the children. Apps set the `items` property instead (`{ label, href?, children? }`, winning over the children while set). The current entry gets `aria-current`: `page` for the link to this page, `location` for the link to the section of it in the URL's hash. It is found from the page URL (path, and hash for in-page sections), followed through same-document navigations (`hashchange`, `popstate` and the Navigation API), or from the `current` attribute (a URL, resolved like the links). An entry whose href has a query string matches only that query (`?part=2`); one without matches the page whatever its query. Hash-only hrefs are places on that page. With `current` unset, a valid `aria-current` on a source link (`page`, `location` or `true`) is used instead, the first of each kind. `lang` and `dir` on the source links and items, and inline markup in their text (`em`, `cite`, `code`, `abbr`…, copied element by element, never as HTML), are kept. On narrow screens the list collapses into a disclosure: the headline becomes a button with `aria-expanded`, and the list starts closed (as the Electronic Text Collections' Contents does on phones, so the text comes first) until the reader opens it, or while the `open` attribute is set; opening it shows the current entry. Narrow means the viewport (`collapse-below`, 64rem by default), not the element's own width: a contents sidebar is always far narrower than 64rem, so a container query could not tell a phone from a desktop. `sticky` keeps it in view in a sidebar on wide screens; a list longer than the window then scrolls, and the current entry is scrolled into view inside it (never the page). A table of contents for a long document: `headings-from="#article"` builds the list from the headings in that element (`levels`, `2-3` by default; nothing shown below `min` top-level entries, 2 by default). Headings without text or hidden with `aria-hidden` are skipped; one without an id gets one from its text (`budget-report`, then `budget-report-2`), and existing ids are kept, so links to sections keep working. It follows headings added, removed or retitled; `refresh()` reads them again after other changes. The children and `items` win while they give a list. Without JavaScript there is no list: a list rendered at build time, as children, works everywhere. A very long contents (a text with hundreds of sections, each its own page) can show only part of the list, with a link to the whole. `full-href` adds that link after the list: not an entry but a call to action (bold, underlined, with an arrow), its text `full-label` ("Full contents") followed by the count when `total` (the entries in the full contents) is set: "Full contents (243 sections)" (`noun`, "sections" by default; `singular` for one). A static site writes only the entries near the current one (with their parents) and sets these. `window="12"` does it in the browser when the whole list is given: only the current entry and the 12 before and after it in document order (25 entries, shifted at either end) are shown, with their parents so the nesting still makes sense; the others are hidden, not removed, and a gap between the entries shown is marked with an ellipsis (hidden from assistive technology). It follows the current entry, and applies to `items` and `headings-from` too. Without `full-href`, a "Show all 243 sections" button shows the rest in place ("Show fewer" goes back). While part of the list is shown, a visually hidden line before it says so ("Showing 25 of 243 sections."); the headline and the landmark keep the visible label as their name. On narrow screens the link and the button are inside the disclosure. Single-page apps: the list is drawn from copies of the children, so a router's own click handlers on them do not run. Listen for `uvalib-contents-navigate` and cancel it to route in place; hash links need nothing.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `label` |  | `DEFAULT_LABEL` | Accessible name of the navigation landmark, and its visible headline. |
| `heading-level` |  | `DEFAULT_LEVEL` | The headline's level (2 to 6), for the page's outline. |
| `current` | `string \| undefined` |  | The URL of the current entry (resolved like the links), for apps whose route is not the page URL. Unset: the page URL, followed through same-document navigations. |
| `collapse-below` |  | `DEFAULT_COLLAPSE` | The viewport width at and below which the list collapses into a disclosure: a CSS length (`64rem`, `800px`). `0` or `none` never collapses. |
| `open` | `boolean` | `false` | Whether the collapsed disclosure is open (no effect on wide screens). Toggled by its button. |
| `sticky` | `boolean` | `false` | Keep it in view while the page scrolls (a sidebar), on wide screens. |
| `headings-from` | `string \| undefined` |  | Build the list from the headings in the element this selector names (`#article`): each heading at `levels` gets an entry linking to it (an id is added when it has none), the lower levels nested under the heading before them. The children and `items` win while they give a list. |
| `levels` |  | `DEFAULT_LEVELS` | With `headings-from`: the heading levels to list, `2-3` (the default) or one level, `2`. |
| `min` |  | `DEFAULT_MIN` | With `headings-from`: the fewest top-level entries worth a list (default 2). With fewer, nothing is shown. |
| `full-href` | `string \| undefined` |  | The URL of the full contents, when the list is only part of it: a "Full contents" link after the list (`full-label`, with the count from `total`). |
| `full-label` |  | `DEFAULT_FULL_LABEL` | The full-contents link's text, before the count: "Full contents" by default. |
| `total` | `number \| undefined` |  | How many entries the full contents has, for the link ("Full contents (243 sections)") and the screen-reader line ("Showing 25 of 243 sections."). With `window`, the whole list's count when unset. |
| `noun` |  | `DEFAULT_NOUN` | What the entries are, plural, in the counts: "sections" by default. |
| `singular` | `string` | `''` | What an entry is, singular, for a count of one. Default: "section" for the default `noun`, else `noun`. |
| `window` | `number \| undefined` |  | Show only the current entry and this many before and after it in document order (and their parents); the others are hidden. Unset or blank: every entry. |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### Events

| Event | Description |
|---|---|
| `uvalib-analytics-event` | For `<site-analytics>`: a click on an entry, `['uvalib-contents', 'link-click', 'level <N>', <N>]` (N from 1, the top level), on the full-contents link, `['uvalib-contents', 'full-contents-click']`, opening or closing the disclosure, `['uvalib-contents', 'toggle', 'open' \| 'close']`, and the window's button, `['uvalib-contents', 'show-all' \| 'show-fewer']`; never the label or URL. Bubbles and is composed. |
| `uvalib-contents-navigate` | A plain click on an entry or the full-contents link: `detail` is `{ href, level }` (href as written; level 0 for the full-contents link). Cancel it (`preventDefault()`) to navigate in the app; the click's default is then prevented. Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uvalib-contents-sticky-top` | `1rem` | With `sticky`: the gap kept above it. |
| `--uvalib-contents-max-height` | `none` | The list's maximum height on wide screens (it scrolls beyond it); with `sticky`, the window's height less twice the sticky gap. |
| `--uva-blue-alt-dark` | `#005679` | Link colour. |
| `--uva-brand-blue` | `#232d4b` | The current entry's bar. |
| `--uva-brand-orange` | `#e57200` | The nested levels' bar. |
| `--uva-grey-darkest` | `#2b2b2b` | Text and current entry colour. |
| `--uva-color-utility-link` |  | Dark-mode role token: link colour (else `--uva-blue-alt-dark`). |
| `--uva-color-text` |  | Dark-mode role token: text and current entry (else `--uva-grey-darkest`). |
| `--uva-color-link` |  | Dark-mode role token: the current entry's bar and the button's text (else `--uva-brand-blue`). |
| `--uva-color-current` |  | Dark-mode role token: the nested levels' bar (else `--uva-brand-orange`). |
| `--uva-color-text-muted` |  | Dark-mode role token: the ellipsis between the entries a window shows (else #4f4f4f). |
| `--uva-color-border` |  | Dark-mode role token: dividers (else #dadada). |
| `--uva-color-control-border` |  | Dark-mode role token: the button's border (else #808080). |
| `--uva-color-surface-raised` |  | Dark-mode role token: the button's background (else #fff). |
| `--uva-color-focus` |  | Dark-mode role token: focus ring (else `--uva-brand-orange`). |

### `<uvalib-copy>`

A short value (a call number, a record ID, an ISBN, a permalink) with a button that copies it, for record pages and MCP App views. The value is the element's text, `<uvalib-copy label="Copy call number">PR6029.R8 N63 1982</uvalib-copy>` (readable before the script loads; inline elements such as `<code>` are kept, others reduced to their text), or `value`. With both, the children are what is shown and `value` what is copied ("Permalink" shown, its URL copied). `label` is the button's text and name; "Copy call number" makes the status say "Call number copied". In a narrow frame, `short-label="Copy"` shows "Copy" while the name and the status still use `label` (the short label must be part of the label, WCAG 2.5.3). The status is a polite `role="status"` region next to the button, always in the page, in the text colour; no toast. When the clipboard cannot be used (refused, missing, or blocked by the frame's permissions policy, which is checked first so that Chromium logs no violation in an MCP App frame without `allow="clipboard-write"`), the value is written in the status and selected there, and the status says how to copy it: "Could not copy. The call number, PR6029.R8 N63 1982, is selected: press Ctrl+C (Command+C on a Mac) to copy it."

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `value` | `string` | `''` | What is copied. Default: the element's text, whitespace collapsed. |
| `label` | `string` | `'Copy'` | The button's text and accessible name: "Copy call number" (default "Copy"). It names the status ("Call number copied"). |
| `short-label` | `string` | `''` | Shorter visible text for the button in a narrow frame ("Copy"), while `label` stays its accessible name and names the status. It must be part of `label` ("Copy" or "call number" in "Copy call number"; case, spacing and the punctuation around words aside, symbols such as "<" kept), so that what is seen is in the name (label in name, WCAG 2.5.3); otherwise it is ignored, the label is shown, and the console says so. |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### Events

| Event | Description |
|---|---|
| `uvalib-analytics-event` | For `<site-analytics>`, on a press of the button: `['uvalib-copy', 'copy']`. Never the value or the label. Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uva-color-text` |  | Dark-mode role token: value and status colour (else `--uva-grey-darkest`). |
| `--uva-color-surface-raised` |  | Dark-mode role token: the button's background (else #fff). |
| `--uva-color-link` |  | Dark-mode role token: the button's text and border (else `--uva-brand-blue`). |
| `--uva-color-focus` |  | Dark-mode role token: focus ring (else `--uva-brand-orange`). |

### `<uvalib-date-histogram>`

Monthly, yearly or per-decade counts as bars: a date distribution for a search page, an archive timeline or a card. Give `items` (`{ date, count }`, `date` a `YYYY` or `YYYY-MM`) or a child `<table>` (the no-JS fallback). `granularity="month"` draws twelve bars for every year from the first date to the last, including months with a count of zero. A year-only count in a month chart, a day, or any other date is a chip beside the chart. `granularity="decade"` is for a long span (two centuries of minutes): one bar per decade ("1810s: 22 meetings"), an empty decade a gap, five decades to a row labelled with its first year (1800, 1850, …), the decades lined up in columns. Choosing a decade selects its first to last year (`selected="1810/1819"`, `select` `{ from: '1810-01-01', to: '1819-12-31' }`); up and down arrows move 50 years. `granularity="auto"` draws months when every count is a month within 3 years (at most 36 bars), years up to 30 years, and decades beyond. A year row that scrolls sideways is not offered: 200 years at the 24px minimum bar is over 5,000px, so a sidebar would show ten years at a time and lose the shape that decades show whole. Each bar is a button named like "October 2015: 5,311 photos". Arrow keys move between bars; Enter or Space selects. `selected` is one bucket (`2015-10`, `2015`) or a range (`2015-03/2016-01`, also `..` or an en dash). The selection is `aria-pressed`, an inset ring and a stripe, not colour alone. Choosing a bar fires `select` with `{ from, to }` as ISO dates (a month runs from its first day to its last). Choosing the selected bar again clears it (`from` and `to` are empty strings). `range-for` is the id of a `<uvalib-date-range>`. A bar click sets that element's `value`. Whenever the range's value changes, from its controls or set in script (a Clear button, Back/Forward, a restored URL), this element highlights the buckets that overlap it (it listens for `uvalib-date-range-value`). A value that is exactly the range's own `min` and `max` is no selection. On connect or reconnect, or when the range is added later, the range's value wins when it holds a selection or changed while this element was away; otherwise `selected` is written to it. A range value is never rounded to whole buckets and written back. Setting `selected` here updates the date range. `variant="strip"` is the small per-year row for a card: not interactive, `role="img"`, one bar per year, or per decade with `decade` (or `auto` over more than 30 years). The chart reserves its height before the counts arrive: one bar track, or one track per year (per half-century for decades) when those years are already known from the data, a linked date range or the table (`--uvalib-date-histogram-bar-size`, 8rem, plus the row gap). Filling the bars in does not move the page. On a narrow screen a month row scrolls inside the component; "Scroll sideways to see more." shows while it overflows. Years wrap; a decade row fits 320px.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `items` | `HistogramItem[]` | `[]` | Counts to draw. When non-empty, wins over the child table. Set a new array to update. |
| `granularity` | `'year' \| 'month' \| 'decade' \| 'auto'` | `'month'` | `month` (twelve bars per year), `year`, `decade` (one bar per decade, five to a row), or `auto`: months when every count is a month within 3 years, years up to 30 years, else decades. Anything else is month, with one console warning. |
| `scale` | `'linear' \| 'log'` | `'linear'` | `log` scales bar height by log(count + 1). Anything else is linear. |
| `selected` | `string` | `''` | One bucket (`2015-10` or `2015`) or a range (`2015-03/2016-01`). A linked date range writes a range here. Empty when nothing is selected. |
| `range-for` | `string` | `''` | Id of a `<uvalib-date-range>` to keep in step with, both ways. |
| `variant` | `string` | `''` | `strip`: a non-interactive per-year row (`role="img"`). Anything else is the bar chart. |
| `unit` | `string` | `'items'` | Word after the count in each bar's name. Plural; a count of one drops a trailing s. |
| `label` | `string` | `'Dates'` | Accessible name of the bar group, and the start of the strip's summary. |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### Slots

| Slot | Description |
|---|---|
| (default) | A `<table>` of dates and counts: two columns (date, count) or a year-by-month grid. Without JavaScript it is the fallback. With JavaScript it supplies the counts when `items` is empty. Show as table lists those counts, including odd dates; once `items` is set it lists `items` instead. |

#### CSS parts

| Part | Description |
|---|---|
| `chart` | The bar chart (shadow mode). |
| `bar` | A bar button, or a strip segment (shadow mode). |
| `table` | The generated table in Show as table (shadow mode). |

#### Events

| Event | Description |
|---|---|
| `select` | A bar or an odd-date chip was chosen, or the current one chosen again to clear it. `detail` is `{ from, to }` (ISO dates, or the odd token). Empty strings clear the selection. Not fired when `selected` is set in script or when a linked date range changes. Bubbles and is composed. |
| `uvalib-analytics-event` | For `<site-analytics>`: `['uvalib-date-histogram', 'select', '<from>–<to>']` when both ends are ISO dates, or `'other'` for any other choice. Not fired when the selection is cleared, set in script, or restored from a date range. Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uvalib-date-histogram-bar-size` | `8rem` | Height of each bar track. The chart reserves one track, or one per known year, before the counts arrive. |
| `--uvalib-date-histogram-strip-size` | `1.5rem` | Height of `variant="strip"`. |
| `--uva-brand-blue` | `#232d4b` | Bar fill. |
| `--uva-brand-orange` | `#e57200` | Focus ring when `--uva-color-focus` is unset. |
| `--uva-font-family` | `inherit` | Font family. |
| `--uva-color-accent-bg` |  | Dark-mode role token: bar fill (else `--uva-brand-blue`). |
| `--uva-color-on-accent` |  | Dark-mode role token: the selection stripe (else #fff). |
| `--uva-color-text` |  | Dark-mode role token: labels and the selection ring (else #2b2b2b). |
| `--uva-color-text-muted` |  | Dark-mode role token: the scroll hint (else #4b5563). |
| `--uva-color-track` |  | Dark-mode role token: the empty part of a bar (else #e5e7eb). |
| `--uva-color-surface` |  | Dark-mode role token: the sticky year label (else #fff). |
| `--uva-color-surface-raised` |  | Dark-mode role token: odd-date chips (else #fff). |
| `--uva-color-control-border` |  | Dark-mode role token: bar, chip and table borders (else #808080). |
| `--uva-color-focus` |  | Dark-mode role token: focus ring (else `--uva-brand-orange`). |

### `<uvalib-date-range>`

A date-range picker: a two-thumb year slider plus "From" and "To" date inputs. `min` and `max` (ISO dates, `YYYY-MM-DD`) are required; without valid ones the element renders nothing and logs a console warning once. The start can never pass the end, and both stay within `min`..`max`.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `min` | `string` | `''` | Earliest selectable date, `YYYY-MM-DD`. Required. |
| `max` | `string` | `''` | Latest selectable date, `YYYY-MM-DD`. Required. |
| `value` | `string[]` | `[]` | Selected `[start, end]` ISO dates. Missing, invalid or out-of-range entries fall back to `min` / `max`. |
| `label` | `string` | `'Date range'` | Legend text; the two sliders are named from it ("<label>: start year"). |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### Events

| Event | Description |
|---|---|
| `uvalib-date-range-value` | The selected range changed for any reason: a slider, a date input, or `value`, `min` or `max` set in script (a Clear button, Back/Forward, a restored URL). `detail` is `{ value: [start, end] }`, the range as shown (ISO dates inside `min`..`max`). For keeping other components in step; it is not a visitor action, so it is never sent to analytics. Not fired for the first render or when the shown range is unchanged. Bubbles and is composed. |
| `date-range-change` | The range changed from a slider or a date input. `detail` is `{ value: [start, end] }` (ISO dates). Bubbles and is composed. |
| `uvalib-analytics-event` | For `<site-analytics>`: `['uvalib-date-range', 'range-change', '<from year>–<to year>']`, 1 s after the visitor's last change (not when the range ends where it started). Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uva-brand-blue` | `#232d4b` | Selected slider range, thumbs, legend and focused date input border. |
| `--uva-brand-orange` | `#e57200` | Focus ring colour (focus-visible outline). |
| `--uva-font-family` | `inherit` | Font family. |
| `--uva-color-link` |  | Dark-mode role token: legend and focused date input border (else `--uva-brand-blue`). |
| `--uva-color-track` |  | Dark-mode role token: slider track (else #e5e7eb). |
| `--uva-color-accent-bg` |  | Dark-mode role token: selected range and thumbs (else `--uva-brand-blue`). |
| `--uva-color-surface-raised` |  | Dark-mode role token: date input background and thumb ring (else #ffffff). |
| `--uva-color-input-text` |  | Dark-mode role token: date input text (else #1f2937). |
| `--uva-color-text-muted` |  | Dark-mode role token: From / To labels (else #4b5563). |
| `--uva-color-control-border` |  | Dark-mode role token: date input border (else `--uva-grey`, #808080). |
| `--uva-color-focus` |  | Dark-mode role token: focus ring (else `--uva-brand-orange`). |

### `<uvalib-dialog>`

A modal dialog for content and short forms: search tips, Cite, a sign-in prompt, a request form. Use it instead of a hand-built modal, a `role="dialog"` div or a framework's dialog. The children are the content. In shadow DOM they are slotted, never moved, so the page's CSS, ids, listeners and framework-rendered nodes keep working; with `no-shadow-dom` they are moved into the dialog (the same nodes, in the same document). It opens as a native `<dialog>` with `showModal()`: everything else on the page, `<site-page>`'s shadow header included, is inert while it is open, so focus stays inside without a trap script. The visible heading (`label`, an `<h2>` unless `heading-level` says otherwise) names it, and a 44px Close button is always shown; `description` (or a `slot="description"` child) is shown under the heading and is the dialog's description. Open it with a button anywhere in the page, `<button type="button" data-uvalib-dialog="<id>">` (one delegated listener, so buttons rendered later work too), with an invoker button (`commandfor="<id>" command="--show-modal"`) where the browser has invoker commands, with `show()`, or by setting `open`. On open, focus goes to the content's `[autofocus]` element when it has one (a form dialog: the first field), else to the heading, so a screen reader reads the dialog from the top and long content starts in view. On every close (Close, Escape, the backdrop, a `data-uvalib-dialog-close` button, a `<form method="dialog">` submitted, `close()`) focus returns to the element that opened it; if that is gone, to `return-focus` (a selector, or an element set as the property). Escape always closes it. A click on the backdrop closes it too (the native `closedby="any"`, or the same check in script where the browser lacks it), except with `persistent`, and never when a press starts inside the dialog and ends on the backdrop (a text selection or a drag). A `<form method="dialog">` in the content closes it on submit with the submitter's `value` as `returnValue`; other forms submit as usual. `size` is `small` (30rem), `medium` (the default, 40rem) or `large` (60rem) at most, and never wider or taller than the viewport less 16px on each side; the content scrolls inside it under a header that stays in view.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `label` | `string` | `''` | The visible heading and the dialog's accessible name. |
| `heading-level` | `number` | `2` | The heading's level, 1 to 6 (default 2). |
| `description` | `string` | `''` | A short description under the heading (or a `slot="description"` child), read as the dialog's description. |
| `size` | `'small' \| 'medium' \| 'large'` | `'medium'` | The widest the dialog gets: `small` (30rem), `medium` (40rem) or `large` (60rem). |
| `open` | `boolean` | `false` | Whether it is open. Reflected; setting it opens or closes the dialog (as `show()` and `close()`). |
| `persistent` | `boolean` | `false` | A click on the backdrop does not close it (Escape and Close still do). For forms that would lose typed text. |
| `return-focus` | `string \| HTMLElement \| null` | `null` | Where focus goes on close when the opener is gone: a selector (in the dialog's root, then the document) or an element. |
| `close-label` | `string` | `'Close'` | The Close button's text. |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### Slots

| Slot | Description |
|---|---|
| (default) | The content: text, links, a form. |
| `description` | A short description under the heading, read as the dialog's description (instead of the `description` attribute). |

#### CSS parts

| Part | Description |
|---|---|
| `dialog` | The `<dialog>`. |
| `header` | The heading row (the heading and Close). |
| `heading` | The heading. |
| `close` | The Close button. |
| `description` | The description under the heading. |
| `body` | The scrolling wrapper of the content. |

#### CSS states

| State | Description |
|---|---|
| `:state(open)` | The dialog is open. |

#### Events

| Event | Description |
|---|---|
| `uvalib-dialog-open` | The dialog opened: `detail` is `{ reason }`, `button` (a visitor's opener) or `api` (`show()` or `open`). Bubbles and is composed. |
| `uvalib-dialog-close` | The dialog closed: `detail` is `{ reason, returnValue }`, `reason` one of `close-button`, `button` (a `data-uvalib-dialog-close` or invoker close button), `escape`, `backdrop`, `form` (a `<form method="dialog">`), `api` (`close()` or `open = false`) or `removed` (taken out of the page while open). Bubbles and is composed. |
| `uvalib-analytics-event` | For `<site-analytics>`: `['uvalib-dialog', 'open', '<label>']` when a visitor's button opens it, and `['uvalib-dialog', 'close', '<label>']` when the visitor closes it (Close, a close button, Escape, the backdrop or a dialog form); never on `show()`, `close()` or `open` from script, and never the content. Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uvalib-dialog-width` |  | The dialog's widest inline size, instead of `size`'s (still never wider than the viewport less 16px on each side). |
| `--uva-color-surface` |  | Dark-mode role token: dialog background (else #fff). |
| `--uva-color-text` |  | Dark-mode role token: dialog text (else `--uva-grey-darkest`, #2b2b2b). |
| `--uva-color-text-muted` |  | Dark-mode role token: the description (else #4b5563, 7.5:1 on white). |
| `--uva-color-border` |  | Dark-mode role token: dialog edge and heading rule (else #dadada). |
| `--uva-color-button-bg` |  | Dark-mode role token: Close's border and text (else `--uva-blue-alt`, #007bac). |
| `--uva-color-button-hover-bg` |  | Dark-mode role token: hovered Close (else `--uva-blue-alt-A`, #005679). |
| `--uva-color-focus` |  | Dark-mode role token: focus ring (else `--uva-brand-orange`). |

### `<uvalib-filter>`

A faceted-search filter: a fieldset of checkboxes (value plus result count), optional toggle chips ("scopes") above them, and "See more" / "See less" buttons when `limit` is set. It is controlled: set `filter`, `value` and `scopeValue` from your search state and listen for the change events. Optional filter-group features, each off by default (without them the markup, events and order are as before): `collapsible` (a caret disclosure button in the legend, with the selected count while collapsed), `searchable` (search within the values), `sortable` (Count \| Name (A–Z)), `clearable` (a Clear button), `apply-button` (stage changes until Apply) and `match` (says how the values combine).

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `filter` | `FilterFacet` | `{ name: '', title: '', position: 0, buckets: [] }` | The facet to show: `{ name, title, position, buckets: [{ key, doc_count, selected }] }`. |
| `value` | `string[]` | `[]` | Selected bucket keys (matched case-insensitively). |
| `scopes` | `FilterScopeOption[]` | `[]` | Optional toggle chips shown under the legend (for example attendee types): `[{ value, label }]`. |
| `scopevalue` | `string[]` | `[]` | Pressed scope values (matched case-insensitively). |
| `scopes-label` | `string` | `''` | Accessible name of the scope chip group. Empty (the default) means `Filter <title> by type`. |
| `limit` | `number` | `0` | Maximum buckets to show at first; 0 shows all. "See more" doubles it, "See less" halves it back. |
| `collapsible` | `boolean` | `false` | The legend becomes a disclosure button (with the library's caret) that shows and hides the group. |
| `collapsed` | `boolean` | `false` | With `collapsible`: the group is closed (its legend button and selected count only). The visitor's toggle updates it; nothing is remembered. |
| `heading-level` | `number` | `0` | Wrap the legend's text (or disclosure button) in a heading of this level, 2 to 6. Unset (the default): no heading, as before. |
| `searchable` | `boolean` | `false` | A search field above the values that narrows them as the visitor types. |
| `search-label` | `string` | `''` | The search field's visible label. Empty (the default) means `Search <title>`. |
| `unit` | `string` | `'values'` | What the values are, plural, for the search status ("12 of 340 subjects"). |
| `sortable` | `boolean` | `false` | A "Sort by: Count \| Name (A–Z)" control. |
| `sort` | `'count' \| 'name'` | `'count'` | The order: `count` (most results first; without `sortable`, the data's own order) or `name` (A–Z). The visitor's choice updates it. |
| `clearable` | `boolean` | `false` | A Clear button, shown while something in the group is selected. |
| `apply-button` | `boolean` | `false` | Stage checkbox changes until the visitor presses Apply (with Reset back to the applied state); `filter-change` fires on Apply only. |
| `match` | `'any' \| 'all' \| undefined` |  | Say how the selected values combine, under the legend: `any` ("Matches any selected value") or `all`. Unset: no text. |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### CSS parts

| Part | Description |
|---|---|
| `see-more` | The "See more" button (shadow mode). |
| `see-less` | The "See less" button (shadow mode). |
| `toggle` | The disclosure button in the legend (`collapsible`). |
| `search` | The search-within field (`searchable`). |
| `clear` | The Clear button (`clearable`). |
| `apply` | The Apply button (`apply-button`). |
| `reset` | The Reset button (`apply-button`). |

#### Events

| Event | Description |
|---|---|
| `filter-change` | A checkbox was toggled, Clear was pressed, or (with `apply-button`) Apply was pressed. `detail` is `{ name, value }`: the facet name and the new array of selected keys (`[]` after Clear). Does not bubble. |
| `scope-change` | A scope chip was toggled. `detail` is `{ value }`: the new array of pressed scope values. Does not bubble. |
| `toggle` | With `collapsible`: the visitor opened or closed the group. `detail` is `{ open }`. Does not bubble. |
| `sort` | With `sortable`: the visitor chose a sort. `detail` is `{ sort }` (`count` or `name`). Does not bubble. |
| `uvalib-analytics-event` | For `<site-analytics>`, on the visitor's changes only: `['uvalib-filter', 'facet-change', '<title>: <value>', 1 \| 0]` (checked or unchecked; with `apply-button`, one per value when Apply is pressed), `['uvalib-filter', 'scope-change', <scope label>, 1 \| 0]` (pressed or not), `['uvalib-filter', 'see-more' \| 'see-less', <title>]`, `['uvalib-filter', 'toggle', <title>, 1 \| 0]` (opened or closed), `['uvalib-filter', 'sort', '<title>: count' \| '<title>: name']`, `['uvalib-filter', 'clear', <title>, <number cleared>]`, `['uvalib-filter', 'apply', <title>, <number of changes>]` and `['uvalib-filter', 'search', <title>, <number of matches>]` once a search-within settles (never the typed text). Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uva-brand-blue` | `#232d4b` | Scope chip text, hover border and pressed background. |
| `--uva-brand-orange` | `#e57200` | Focus ring colour (focus-visible outline). |
| `--uva-color-border` |  | Dark-mode role token: divider under the scope chips (else #e5e7eb). |
| `--uva-color-control-border` |  | Dark-mode role token: scope chip, search field, sort and button borders (else `--uva-grey`, #808080). |
| `--uva-color-surface-raised` |  | Dark-mode role token: scope chip, search field, sort and button background (else #fff). |
| `--uva-color-link` |  | Dark-mode role token: scope chip and button text, the caret, hover border (else `--uva-brand-blue`). |
| `--uva-color-accent-bg` |  | Dark-mode role token: pressed chip, current sort and Apply background (else `--uva-brand-blue`). |
| `--uva-color-on-accent` |  | Dark-mode role token: pressed chip, current sort and Apply text (else #fff). |
| `--uva-color-text-muted` |  | Dark-mode role token: the match text, selected count, search status and staged note (else #4f4f4f). |
| `--uva-color-input-text` |  | Dark-mode role token: search field text (else #1f2937). |
| `--uva-color-focus` |  | Dark-mode role token: focus ring (else `--uva-brand-orange`). |

### `<uvalib-filter-drawer>`

A search page's form and filters: a plain sidebar on wide screens, and on narrow ones a “Search and filters” button that opens them in a modal panel from the side. Put the page's search form, `<uvalib-filter>`s and other facets inside. Above `breakpoint` (default `48rem`) they are shown as written: no button, no dialog role. At and below it only the button is shown; it opens a native `<dialog>` (`showModal()`) with a visible heading (the `label`) and a 44px Close button, which takes focus. Escape, Close and a click on the backdrop close it, and focus returns to the button; widening the window past the breakpoint closes it and keeps focus where it was. While it is open the rest of the page, including `<site-page>`'s header, skip link and alerts, is inert (the browser's modal dialog), so focus cannot leave it except to the browser itself, and nothing else is announced. The children are the same nodes in both layouts (moved, never re-created): typed text, checked boxes, listeners and each filter's state are kept. Inert content is not announced, so results counts and status notices outside the panel would go silent while the visitor filters: name them in `live` (space-separated ids) and the drawer repeats what they announce in its own polite live region while it is open. `count` (the page's number of active filters) is shown on the button when above 0. The drawer never counts by itself: only the page knows which inputs are filters. Pages can style the runtime layout with `:state(modal)` (at or below the breakpoint: the button and panel) and `:state(open)` (the panel is open).

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `label` |  | `DEFAULT_LABEL` | The button's text, the panel's heading and the dialog's name. |
| `breakpoint` |  | `DEFAULT_BREAKPOINT` | The widest viewport that gets the button and panel (`48rem`, `768px`); wider gets the sidebar. |
| `count` | `number` | `0` | Active filters, set by the page; shown on the button when above 0. |
| `live` | `string` | `''` | Space-separated ids of live regions outside the drawer (a results count, a status notice) to keep announcing while the panel is open. |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### Slots

| Slot | Description |
|---|---|
| (default) | The search form and filters. Shown as the sidebar on wide screens and inside the panel on narrow ones. |

#### CSS parts

| Part | Description |
|---|---|
| `toggle` | The “Search and filters” button (narrow screens only). |
| `count` | The number of active filters on the button. |
| `sidebar` | The wrapper of the children on wide screens. |
| `dialog` | The `<dialog>` panel. |
| `header` | The panel's heading row. |
| `heading` | The panel's heading. |
| `close` | The Close button. |
| `body` | The wrapper of the children, in the sidebar or the panel. |

#### CSS states

| State | Description |
|---|---|
| `:state(modal)` | The viewport is at or below the breakpoint: the button and panel, not the sidebar. |
| `:state(open)` | The panel is open. |

#### Events

| Event | Description |
|---|---|
| `close` | The panel closed (Close, Escape, the backdrop, `close()`, or the window widening past the breakpoint). Does not bubble. |
| `open` | The panel opened. Does not bubble. |
| `uvalib-analytics-event` | For `<site-analytics>`: `['uvalib-filter-drawer', 'open', '<label>']` when the visitor opens the panel, and `['uvalib-filter-drawer', 'close', '<label>']` when they close it (Close, Escape or the backdrop; not when the window widens or a script closes it). Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uvalib-filter-drawer-width` | `min(24rem, 100% - 3rem)` | The panel's width. |
| `--uva-color-surface` |  | Dark-mode role token: panel background (else #fff). |
| `--uva-color-text` |  | Dark-mode role token: panel text (else #2b2b2b). |
| `--uva-color-border` |  | Dark-mode role token: panel edge and heading rule (else #dadada). |
| `--uva-color-button-bg` |  | Dark-mode role token: button border and text, the count's background (else `--uva-blue-alt`, #007bac). |
| `--uva-color-button-hover-bg` |  | Dark-mode role token: hovered button (else `--uva-blue-alt-A`, #005679). |
| `--uva-color-button-text` |  | Dark-mode role token: the count's text (else #fff). |
| `--uva-color-focus` |  | Dark-mode role token: focus ring (else `--uva-brand-orange`). |

### `<uvalib-floorplan>`

Interactive, accessible UVA Library floorplan component for finding rooms, study spaces, resources, and Library of Congress call-number stack ranges, with single-floor, multi-floor, and step-free accessible directions as well as curated self-guided tours. Works across desktop, tablet, mobile, and sandboxed AI Agent / MCP App frames with zero third-party map dependencies. The directory (Spaces) is the main way to choose a place; the map repeats it. Each place on the map is a 44px button placed in screen space (its size never depends on the zoom or the frame's width), and the buttons are one tab stop: the arrow keys, Home and End move between the ones in view; places a filter leaves out are disabled. The map itself is one image named with the floor and its `imageAlt`. With the map focused, + and − zoom and the arrow keys pan. Choosing a place from the directory moves focus to its Details heading (one level below the component's). The map chooses the floor and the library itself: in the 3D overview each floor's title is its button (one tab stop per floor, the current one `aria-current`; a click on its slab opens it too), and with several libraries the overview's corner names the current one in a button that opens a list of them; with `hide-floor-buttons` a floor's map has "All floors" and a button naming the floor that opens a list of the floors, in a bar above the map (never over it), in place of the row of buttons above the map ("3D Stack", the floors, the library picker), which otherwise stays. Tilt and Rotate buttons do what dragging the overview does. In an embedded view (`<html data-uva-embedded>`) or with `no-fetch` nothing is fetched: no `src`, and only `data:` PNG, JPEG, GIF or WebP backdrops (otherwise a backdrop must be a same-origin raster file; never SVG). The Library's buildings come synced from LibCal LibMaps (`floorplans/<slug>.js`): give one as `data`, several as `libraries` (a picker of 44px buttons), or name it with `library`. A floor with a drawing (`svg`) is drawn inline from LibCal's map, rebuilt from an allowlist (a drawing with anything active or external is refused); its hotspots are the place buttons. LibCal's maps have no corridors, so no route is drawn: the Directions panel describes the place's floor. `availability` (by LibCal space id, from the page or App) is shown in words with a glyph and a pattern; `book-href` adds a booking link; `call-number` opens the stack's floor, or the floor of a stack the map does not mark, and says which. `busyness` (an occupancy estimate, from the page or App) is shown in words with a glyph and its age: the library's in a labelled box under the title (`busyness-size="small"`: one line, with an "Estimate details" disclosure), a floor's as a badge in the 3D stack and a pill on its map, a place's (`spaces`) as a line in its details, a badge in its directory row and in its button's name, with "Not busy only" and "Quieter first" toggles.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `src` | `string` | `''` | Optional URL to fetch JSON `FloorplanData` from (ignored when `data` or `no-fetch` is set, and in an embedded view, `<html data-uva-embedded>`, which gets its data by property). |
| `no-fetch` | `boolean` | `false` | Fetches nothing: no `src`, and no backdrop image except a `data:` one. Set it in an MCP App view (an embedded view behaves this way anyway) or when the host supplies `data`. |
| `label` |  | `DEFAULT_LABEL` | Accessible name and default heading for the floorplan component. |
| `heading-level` | `number \| undefined` |  | Heading level (2–6). Defaults to one below the preceding heading in the page. |
| `view` | `FloorplanViewMode` | `'floor'` | Active presentation mode: `'overview'` (3D tilted floor stack) or `'floor'` (top-down floor view). |
| `floor` | `string` | `''` | Active floor ID. |
| `selected` | `string` | `''` | Currently selected location ID. |
| `query` | `string` | `''` | Search query matching rooms, spaces, resources, keywords, or LC call numbers. |
| `call-number` | `string` | `''` | Library of Congress call number to index and highlight directly. |
| `kind` | `string` | `'all'` | Active category filter (`all`, `space`, `room`, `stacks`, `resource`, `service`, `amenity`). |
| `compact` | `boolean` | `false` | Forces the single-column mobile/agent layout regardless of container width. |
| `answer` | `boolean` | `false` | The answer view, for an MCP App answering one question ("where is this book", "where is room 318 G"): the place's floor zoomed to and centred on it, highlighted, the answer in a sentence with its availability and free times, and "Book this space", "Directions" and "Show the whole floor" buttons. The library picker, floor buttons, search, filters, tabs and directory are not drawn (no tab stops) until "Show the whole floor" (which fires `uvalib-floorplan-expand`, and unless canceled turns `answer` off). At most 500px tall (`--uvalib-floorplan-answer-max-height`): the map takes what the text and actions leave (from `--uvalib-floorplan-answer-height` down to 6rem), whatever the fonts; opening Directions adds to it. |
| `answer-size` | `'normal' \| 'small'` | `'normal'` | With `answer`, `small`: the answer to sit under other content in an App (an item's card): the sentence and a short strip of the map centred on the place (it takes no tab stop), with one "Show the map" button, about 230px tall at 320px wide whatever the fonts (`--uvalib-floorplan-answer-small-max-height`). "Show the map" fires `uvalib-floorplan-expand` (`{ reason: 'show-map' }`, cancelable) and, unless canceled, opens the full answer view (the attribute stays; it is small again when `answer`, `answer-size` or `call-number` changes). A call number the plans can't place is its sentence alone, as in the full view. `normal` (the default): the full answer view. |
| `hide-search` | `boolean` | `false` | Hides the search box and category filter bar. |
| `hide-directory` | `boolean` | `false` | Hides the directory list tab in the companion panel. The map's place buttons are then the only way to choose a place, and at narrow widths their 44px targets can overlap. |
| `hide-floor-buttons` | `boolean` | `false` | Hides the row of buttons above the map: "3D Stack", the floor buttons and the library picker. The map's own controls choose instead: each floor's title in the 3D stack, the library list in the 3D stack's corner, and a bar above a floor's map (shown only with this attribute) with "All floors" and the floor list. (While the plan cannot show, loading or failed, the picker stays, so another library can be chosen.) |
| `accessible-route` | `boolean` | `false` | Requires step-free routes for directions and tours: never stairs, nor anything marked `accessible: false`. |
| `library` | `string` | `''` | One of the Library's buildings, by slug (`clemons`, `shannon`, `brown`, `fine-arts`, `music`, `harrison-small`): its floor plans synced from LibCal. Taken from `libraries` when that holds the library's data; otherwise, on the CDN, the package's own `floorplans/<slug>.js` is imported (nothing else is requested). Never imported in an embedded view or with `no-fetch`: there, give the data (`data`, or `libraries`). `data` wins over `library`. |
| `libraries` | `string \| LibmapsLibrary[]` | `''` | A library picker above the plan: the libraries' data (`[clemons, shannon]`, imported from `floorplans/<slug>.js`), or as an attribute `"all"` or slugs (`"clemons shannon"`), whose names come from the package's `floorplans/index.js` (on the CDN; see `library`). |
| `availability-label` | `string` | `''` | The time `availability` is for, in words ("Free 2–3 pm today"): the key's caption and the filter's name ("Free 2–3 pm today only"). Without it, availability is "now". |
| `book-href` | `string` | `''` | A booking link for each LibCal space: a URL template with `{id}` for the space id, e.g. `https://cal.lib.virginia.edu/space/{id}` (a "Book this space" link in its details). |
| `book-action` | `boolean` | `false` | A "Book this space" button in each bookable space's details (a LibCal space, or a `reservable` place in hand-written data) that fires `uvalib-floorplan-book` for the App to book with its own tools; nothing leaves the page. Call `preventDefault()` on the event to say you took it (otherwise the button says booking is not available here). With `book-href` the link is shown instead, and canceling the event stops the link. |
| `busyness-size` | `'normal' \| 'small'` | `'normal'` | `small` (for a narrow App frame) puts the library's `busyness` in a line under the title, "Whole library: Busy. Updated 5 minutes ago." (the level's glyph and words; the age in a `<time datetime>`; one line at 320px, two for the longest level and age with a 17px root), in the same named group, with an "Estimate details" disclosure for the percent and comparison, the note and the source (its summary previews the note on one line, for the eye only, and adds "(may be out of date)" when stale). A floor's badge (3D stack) and pill (map) show the level and stale wording; the badge's percent, comparison and note and the pill's percent are said to screen readers only. With `compact hide-directory hide-search`, the Details and Directions panel waits in a "Details and directions" disclosure (it opens when a place is chosen or a route shown, never closes by itself, and the routing code loads once it is open or a place is chosen), and below 30rem a floor's map defaults to 204px (12rem if larger); the 3D stack keeps its height, so give `view="floor"` in the markup. Places' readings are unchanged. Any other value is the normal box. |
| `busyness-stale-after` | `number` | `120` | After how many minutes a `busyness` estimate is said to be possibly out of date (120). |
| `available-only` | `boolean` | `false` | Shows only the spaces whose availability is `available` (with `availability`). |
| `quiet-only` | `boolean` | `false` | Shows only the places `busyness.spaces` says are `not-busy` or `a-little-busy` (its "Not busy only" toggle): busier places, `unknown` and places without a reading are left out. Only while some place has a reading of a known level (else it filters nothing); with `available-only`, both apply. A stale reading still counts. |
| `quieter-first` | `boolean` | `false` | Lists the directory quietest first by `busyness.spaces` (its "Quieter first" toggle): `not-busy`, `a-little-busy`, `busy`, `very-busy`, then `unknown` and places without a reading; otherwise in the usual order. The map is unchanged. |
| `call-number-collection` | `string` | `''` | The item's collection for `call-number` (`"Graphic Novels"`, `"Current Periodicals"`): only that collection's ranges match. Without it, only the general stacks' ranges do. |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### Slots

| Slot | Description |
|---|---|
| (default) | Optional fallback HTML markup (`<section data-floor>` or `<ul>`/`<ol>` of locations) used when `data` is not set. |
| `actions` | The App's own buttons in a place's details, after the built-in ones (shown while a place's details are; in light DOM the `slot="actions"` children are moved there). Read the place from `uvalib-floorplan-select`. |

#### CSS parts

| Part | Description |
|---|---|
| `header` | The title and floor-switcher bar. |
| `stage` | The interactive floorplan viewport and zoom controls. |
| `panel` | The companion directory, details, and directions panel. |
| `directory` | The list of matching spaces and rooms. |

#### Events

| Event | Description |
|---|---|
| `uvalib-floorplan-view-change` | View mode changed (`overview` or `floor`): `detail` is `{ view }`. Bubbles and is composed. |
| `uvalib-floorplan-call-number` | A call number was looked up (`call-number`, `findCallNumber()`, the search box): `detail` is `{ callNumber, status, floorId, locationId, libcalId, stack, range, sentence }` (`FloorplanCallNumberDetail`), `status` being `found`, `not-mapped` (its floor is known, its stack is not marked on the map), `not-found` or `invalid`, and `sentence` where it is in words for the visitor, the one the component shows (`answerSentence()` in catalog.js says the same without the component). Bubbles and is composed. |
| `uvalib-floorplan-floor-change` | Active floor changed by the component or its methods (floor buttons, the overview, a chosen place, a call number, directions, a tour or its steps; not by setting `floor`): `detail` is `{ floorId, floor }`. Bubbles and is composed. |
| `uvalib-floorplan-select` | A location was chosen (map, directory, search, `locate()`, `findCallNumber()`, a tour's stop; not by setting `selected`): `detail` is `{ location, floor, matchedRange, kind, libcalId, libcalType, availability }` (the LibCal fields for synced data). Bubbles and is composed. |
| `uvalib-floorplan-route` | Active route changed or cleared: `detail` is `{ route }`. Bubbles and is composed. |
| `uvalib-floorplan-library-change` | The visitor chose a library in the picker or the map's library list: `detail` is `{ slug }`. Bubbles and is composed. |
| `uvalib-floorplan-book` | "Book this space" was activated (the `book-action` button, or the `book-href` link): `detail` is `{ libcalId, id, location, floor, availability, availabilityLabel, freeTimes }`. Cancelable: cancel it to say the App books it (a link is then not followed). Bubbles and is composed. |
| `uvalib-floorplan-expand` | The answer view's "Show the whole floor" (or "Show the floor plans") was pressed: `detail` is `{ reason: 'whole-floor' }`; or the small answer's "Show the map": `{ reason: 'show-map' }`. Cancelable: cancel it to ask the host for more room first, then set `answer` to `false` (or `answer-size` to `normal`) yourself; otherwise the component leaves the answer view (focus goes to the map), or the small answer opens the full answer view (focus on its map). Bubbles and is composed. |
| `uvalib-floorplan-navigate` | A location action link was clicked: `detail` is `{ location, floor, href }`. Cancelable. Bubbles and is composed. |
| `uvalib-analytics-event` | For `<site-analytics>`, fixed names and numbers only (never the label, building, a place or search text): `floor` (`floors`, from the floor buttons or the map's floor list, or `overview`, a floor's title or slab; the floor's position), `select` (`map`, `directory` or `search`, the place's position), `route` (`directions` or `tour`, its step count), `filter` (`search` once typing pauses, or `category`, the match count) and `zoom` (`map`, the zoom %, 1 s after the last change), `library` (`picker`, the picker or the map's library list; its position), `call-number` (the visitor's search: `found`, `not-mapped` or `not-found`, the match count), `filter` `available` or `quiet` (the count), `sort` `quieter` (the count), `book` (`button` or `link`, the place's position) and `answer` (`directions`, `whole-floor` or `show-map`, 1). Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uvalib-floorplan-paper` |  | Background behind the synced drawing. |
| `--uvalib-floorplan-drawing-opacity` |  | Opacity of the drawing behind the places. |
| `--uvalib-floorplan-drawing-filter` |  | Optional CSS filter for the synced drawing. |
| `--uvalib-floorplan-drawing-line` |  | Outline for classified hotspots. |
| `--uvalib-floorplan-height` |  | Overrides the floorplan viewport height (responsive defaults: 16rem narrow, 21rem tablet, 26rem wide). Below 30rem, with a small library busyness summary and `compact hide-directory hide-search`, the floor viewport defaults to 204px (12rem if larger). |
| `--uvalib-floorplan-min-height` |  | Height held while `library` loads (the full view; not set by default) and, with base.css, before the element upgrades. Without it the loading view already takes the plan's room, drawn from the library's shape (its floors, the 3D stack, the search and chips, the map, the key and the directory, at every width); set it where the plan will be taller than that (a chosen place's details or a call number's banner below 48rem) or for an exact height before upgrade. Once the plan shows it takes its own height (unlike `--uvalib-popular-times-min-height`, not kept as a minimum). |
| `--uvalib-floorplan-answer-height` |  | The map's preferred (and largest) height in the answer view (`answer`; defaults 11rem narrow, 16rem from 30rem wide). The map shrinks below it, to 6rem at least, when the view would pass `--uvalib-floorplan-answer-max-height`. |
| `--uvalib-floorplan-answer-max-height` | `500px` | The answer view's height budget (`answer`; Claude's limit for an inline App): the map takes what the title, sentence, free times and actions leave, between 6rem and `--uvalib-floorplan-answer-height`, so wider fonts or longer text shrink the map, not the budget. Open Directions add to it. If the text is so long that even the smallest map does not fit, the view grows past the budget (it never scrolls inside): shorten the App's labels. Its least height, with the 6rem map, is about 330px at 320px wide for a call number (more with free times, Book and the App's buttons): for less, use `answer-size="small"`. |
| `--uvalib-floorplan-answer-small-height` | `9rem` | The small answer's map strip: its preferred (and largest) height (`answer-size="small"`). It shrinks, to 6rem at least, when the small answer would pass `--uvalib-floorplan-answer-small-max-height`. |
| `--uvalib-floorplan-answer-small-max-height` | `230px` | The small answer's height budget (`answer-size="small"`): the strip takes what the sentence leaves, so it fits under an App's own content (a 420px card) within a host's 500px whatever the fonts. If the sentence is so long that even a 6rem strip does not fit, it grows past the budget (it never scrolls inside). |
| `--uva-brand-blue` | `#232D4B` | Primary brand accent in light mode. |
| `--uva-brand-orange` | `#E57200` | Route line and focus/selection highlight. |
| `--uva-color-surface` |  | Dark-mode role token: stage and shell surface. |
| `--uva-color-surface-raised` |  | Dark-mode role token: cards and controls. |
| `--uva-color-surface-hover` |  | Dark-mode role token: hovered controls and directory rows. |
| `--uva-color-track` |  | Dark-mode role token: floorplan background blocks and badges. |
| `--uva-color-text` |  | Dark-mode role token: primary text. |
| `--uva-color-text-muted` |  | Dark-mode role token: muted text and labels. |
| `--uva-color-link` |  | Dark-mode role token: links and active accents. |
| `--uva-color-accent-bg` |  | Dark-mode role token: filled active buttons and primary pins. |
| `--uva-color-on-accent` |  | Dark-mode role token: text/icons on accent fills. |
| `--uva-color-focus` |  | Dark-mode role token: focus rings, selection outlines, and route paths. |
| `--uva-color-control-border` |  | Dark-mode role token: control borders. |

### `<uvalib-image-regions>`

An image with numbered region outlines (people, objects, inscriptions) and a list of the same regions beside it (under it on a narrow screen). The list is the way in: the outlines are a visual aid, hidden from assistive technology and not in the tab order, so no region is a second tab stop. Hovering or focusing a list entry (or anything in it) highlights its region with a thicker double outline and its label, and dims the others; hovering a region highlights its entry. Clicking a region moves focus to its entry. The image: an `<img>` (or `<picture>`) child, which keeps its `alt`, or `src` and `alt`. Give it `width` and `height` so its space is reserved before it loads. The regions: an `<ol>` child whose `<li>` items carry `data-xywh` (IIIF / Media Fragments: `percent:10,20,30,40`, or pixels `160,120,320,240` of the image's natural size). The list is shown as written, so it works before the component loads or without JavaScript, and any links and buttons in it stay the page's own (their events are the page's). Or set the `items` property, and the component draws the list. Region numbers are the list's numbers, from 1 (or the `<ol>`'s `start`).

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `src` | `string` | `''` | Image URL, when there is no `<img>` child. |
| `alt` | `string` | `''` | The image's alternative text (with `src`). |
| `width` | `number \| undefined` |  | The image's width (with `src`), reserving its space. |
| `height` | `number \| undefined` |  | The image's height (with `src`). |
| `image-width` | `number \| undefined` |  | The size pixel regions are measured in, when it is not the image's natural size (for example a IIIF derivative of a larger original: the original's width and height). |
| `image-height` | `number \| undefined` |  | The height pixel regions are measured in (with `image-width`). |
| `label` | `string` | `'Regions'` | The list's heading, and the analytics name. |
| `heading-level` | `number \| undefined` |  | The heading's level (2 to 6). Default: one below the heading before the element. |
| `numbering` | `'numbers' \| 'none'` | `'numbers'` | `numbers` (default) shows each region's number on its outline; `none` hides them. |
| `hide-outlines` | `boolean` | `false` | Hide the outlines (the list stays). |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### Slots

| Slot | Description |
|---|---|
| (default) | The region list (`<ol>` with `<li data-xywh>`), shown as written. Not used with `items`. |
| `image` | The image. A first `<img>` or `<picture>` child is put here by itself. |
| `controls` | Controls for the image (a lightbox's version comparison), under the image and before the list in reading order. Not covered by the outlines. |

#### CSS parts

| Part | Description |
|---|---|
| `layout` | The grid holding the image and the list. |
| `media` | The image and its overlay. |
| `overlay` | The outlines over the image (`aria-hidden`). |
| `region` | One outline. |
| `list` | The heading and the list. |

#### Events

| Event | Description |
|---|---|
| `highlight` | The highlighted region changed by hover or focus: `detail` is `{ item, index }` (`item` null and `index` -1 when none is). Bubbles and is composed. |
| `uvalib-image-regions-activate` | A region's outline was clicked, before its list entry takes focus: `detail` is `{ index, item, entry }` (`index` from 0; `item` the region's record; `entry` the page's own `<li>`, from its child list or a lightbox's lent list, or null when this element drew the list from `items`). Cancelable: `preventDefault()` keeps the entry from taking focus, so the page can focus its own control in it instead (a "Who is this?" field). Bubbles and is composed. |
| `select` | A region's outline was clicked, after its entry took focus (or the page took the activate over): `detail` is `{ item, index, entry }`. Bubbles and is composed. Prefer `uvalib-image-regions-activate`: `select` is also the name of the native text-selection event. |
| `uvalib-analytics-event` | For `<site-analytics>`: `['uvalib-image-regions', 'select', '<label>', <number>]` when an outline is clicked (the list's `label`, and the region's number from 1). Never a region's label (it may be a person's name). Nothing on hover or focus. Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uva-color-text` |  | Dark-mode role token: text (else `--uva-grey-darkest`). |
| `--uva-color-surface-hover` |  | Dark-mode role token: the highlighted entry's tint (else #f1f1f1). |
| `--uva-color-link` |  | Dark-mode role token: entry links (else `--uva-brand-blue`). |
| `--uva-color-focus` |  | Dark-mode role token: focus ring (else `--uva-brand-orange`). |
| `--uva-color-text-muted` |  | Dark-mode role token: descriptions (else #4b5563). |
| `--uvalib-image-regions-inset` |  | Where the outlines sit inside the image slot (an `inset` value, default 0): set by `<uvalib-lightbox>` when the slot holds versions with a wider framing, so the outlines stay on the original. |

### `<uvalib-lightbox>`

An accessible image viewer over a set of plain links. With JavaScript a primary click opens a modal dialog; without it (or with a modified click) the link opens the image as before. Wrap the links, or point at them with `selector` (for example `a.pb-image` on a reading page). There is no autoplay and no carousel. The dialog is labelled by the caption (`data-caption`, else the image alt, else the link text). Focus moves to Close on open and back to the trigger on close. Escape and a click on the backdrop close it. With more than one image, Previous and Next and the arrow keys move through the set (wrapping), and a polite “3 of 13” counter is shown. Full size opens the original image in a new tab. A IIIF Image API URL keeps its region; only the size becomes `!W,H` for the viewport. TIFF and JPEG2000 URLs are left as written. `url-param` (for example `photo`) keeps `?photo=<id>` in sync, including on a hash route (`#/text?photo=<id>`): opening pushes a history entry, stepping replaces it, and Back closes. Optional details: children with `slot="details"` (and `data-for` equal to the item's id or its position from 1; without `data-for` they show for every image), or `data-details-id` on a link pointing at an element elsewhere on the page. Either is shown inside the dialog and put back exactly (same place, `hidden` and `slot`) when the viewer moves on or closes. The `data-details-id` element stays in the page (in shadow mode it becomes a child of the lightbox slotted into the dialog), so `getElementById`, the page's CSS (except selectors through its old ancestors) and listeners keep working; nothing is cloned. Details that appear while their image is open (rendered after a fetch) are shown then. `open(idOrIndex)` and `close({ focus })` let the page open or close the viewer itself; `uvalib-lightbox-open` and `uvalib-lightbox-close` say when it did. Optional regions (people, objects, inscriptions): `data-regions` on a link, a JSON array of `{ label, x, y, w, h, unit? }` or `xywh` values each followed by its label, separated by `;` (`percent:10,20,30,40 Person 1; percent:55,15,20,30 Sign`), or the `regions` callback. The open image then shows numbered outlines (`<uvalib-image-regions>`, loaded on first use) and a list of the regions beside it, with a "Show regions" toggle (`aria-pressed`) that hides the outlines. Pixel regions are measured in `data-image-width` × `data-image-height` when set (the viewer shows a resized IIIF image), else in the image's natural size. Or the page's own list, with its own buttons: `data-regions-list="<id>"` on a link (or the `regionsList` callback) names an `<ol>` or `<ul>` of `<li data-xywh>` anywhere in the page, usually `hidden`. While that image is open the list (the same nodes, so the page's listeners keep working) is the region list: in shadow mode it becomes a child of the lightbox slotted into the viewer, not moved into the shadow root, so the page's CSS still applies to it. When the image changes or the viewer closes it goes back where it was, `hidden` as before. It wins over `data-regions`. Optional versions of an image (an original scan and an AI colorization, a restoration, an infrared capture): `data-versions` on a link, a JSON array of `{ label, href?, note? }` whose first entry is the link's own image, or the `versions` callback. The viewer then compares them over the photo (loaded on first use): Switch (a segmented control), Reveal (a divider: click or tap the photo, or use the slider) or Fade (a slider), `compare` choosing the first. A version's `note` shows under the photo while it is visible, and the image's accessible name ends with the label of the version shown. `version-param` (with `url-param`) keeps the comparison in the address: `?version=2` (Switch, the version from 0), `?version=wipe:40` or `?version=fade:60` (the percentage of the other version shown; `wipe:40:2` compares the original with version 2). `data-version` on a link (the same values) opens that image on that version, from a click, `open()` or Previous and Next; an address with `version-param` wins. A version with a different framing (an AI-expanded frame, a crop, the whole plate) gives `frame`, the original's box in it (`percent:x,y,w,h`, or pixels of its `width` × `height`): the viewer draws every version at the original's scale in one box, the original lined up, and regions stay on it. Pages can style the element while the viewer is open with `:state(open)`.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `selector` | `string` | `''` | CSS selector for image links elsewhere in this root (the page, or the shadow root the component sits in). Combined with any links inside the component. Example: `a.pb-image`. |
| `url-param` | `string` | `''` | Query parameter kept in sync with the open image, for example `photo` → `?photo=<id>`. The id is the link's `data-id`, else its `id`, else the IIIF identifier, else its position from 1. On a hash route the parameter is written inside the hash. Empty: no deep link. |
| `regions-label` | `string` | `'Regions'` | The heading of the regions list (for example `People`). |
| `compare` | `'switch' \| 'wipe' \| 'fade'` | `'switch'` | How an image's versions are compared first: `switch` (default: one at a time, any number of versions), `wipe` (a divider over the photo) or `fade` (a cross-fade). The viewer offers the others. |
| `version-param` | `string` | `''` | Query parameter for the comparison (with `url-param`), for example `version`: `?version=1`, `?version=wipe:40`, `?version=fade:60`. Written with replaceState once the visitor's change settles; read when the viewer opens from the address. |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### Slots

| Slot | Description |
|---|---|
| (default) | The image links. A plain click opens the viewer; without JavaScript they open the image. |
| `details` | Details for the open image. `data-for` selects one item by its id or position (from 1); without it the details show for every image. |

#### CSS parts

| Part | Description |
|---|---|
| `dialog` | The modal dialog. |
| `panel` | The surface inside the dialog. |
| `caption` | The caption that names the dialog. |
| `image` | The image. |
| `controls` | Previous, Next, the counter and Full size. |
| `details` | The details panel. |
| `regions` | The `<uvalib-image-regions>` around an image with regions. |
| `compare` | The version comparison controls and notes under the photo. |

#### CSS states

| State | Description |
|---|---|
| `:state(open)` | The viewer is open. |

#### Events

| Event | Description |
|---|---|
|  |  |
| `uvalib-lightbox-open` | The viewer opened (a click, `open()`, or restored from the address): `detail` is `{ id, index, restored }` (`index` from 0; `restored` true for the address, Back and Forward). Not fired when it moves to another image. Bubbles and is composed. |
| `uvalib-lightbox-close` | The viewer closed: `detail` is `{ id, index, reason }`, the image shown and `reason` `close` (Close, Escape, the backdrop), `api` (`close()`), `history` (Back or Forward) or `empty` (the last image left the page). Not fired when the element is removed. Bubbles and is composed. |
| `uvalib-lightbox-version` | The visitor changed the comparison (mode, version or position; once a slider settles): `detail` is `{ id, mode, index, value }` (`mode` `switch`, `wipe` or `fade`; `index` the version shown or compared, from 0; `value` the percentage of it shown, null for Switch). Not fired on open or for a comparison restored from the URL. Bubbles and is composed. |
| `uvalib-analytics-event` | For `<site-analytics>`: `['uvalib-lightbox', 'open'\|'next'\|'previous'\|'full-size', 'image N', N]` (N from 1, the image's place in the set), and `['uvalib-lightbox', 'compare', 'switch'\|'wipe'\|'fade', N]` when the visitor changes a comparison (N the version's place from 1; once a slider settles). Never the URL, the caption or a version's label. Not fired for a viewer restored from the URL or from Back and Forward. Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uva-color-surface-raised` |  | Dark-mode role token: dialog surface (else `--uva-color-surface`, else #fff). |
| `--uva-color-surface` |  | Dark-mode role token: the figure behind the image (else #fff). |
| `--uva-color-text` |  | Dark-mode role token: text (else `--uva-grey-darkest`). |
| `--uva-color-shadow` |  | Dark-mode role token: the backdrop scrim (else rgba(16, 23, 43, 0.72)). |
| `--uva-color-border` |  | Dark-mode role token: dialog border (else `--uva-grey-100`). |
| `--uva-color-focus` |  | Dark-mode role token: focus ring (else `--uva-brand-orange`). |
| `--uva-color-link` |  | Dark-mode role token: Full size text when it is not the filled control (else `--uva-brand-blue`). |
| `--uva-color-accent-bg` |  | Dark-mode role token: Close and Full size background (else `--uva-brand-blue`). |
| `--uva-color-on-accent` |  | Text on those controls (else #fff). |
| `--uva-brand-orange` | `#e57200` | Focus ring when `--uva-color-focus` is unset. |
| `--uva-brand-blue` | `#232d4b` | Control background when `--uva-color-accent-bg` is unset. |
| `--uva-grey-darkest` | `#2b2b2b` | Text when `--uva-color-text` is unset. |
| `--uva-grey-100` | `#dadada` | Border when `--uva-color-border` is unset. |

### `<uvalib-list-filter>`

A text field that filters a long list on the page as you type: a collection's 473 texts, a staff directory, a table of databases. The list is the page's own markup and stays fully visible without the script. `for` is the id of the list: any element whose children are the items (a `<ul>` or `<ol>`, a `<dl>` of `<div>` rows, a grid of cards; for a `<table>`, the rows of its bodies). `selector` picks the items instead (inside `for` when both are set, else in the page). An item matches when every word typed appears in its `data-filter-text`, or else its text, in any order, ignoring case and accents (“eneide” finds “Énéide”). Items that do not match get the `hidden` attribute (kept hidden whatever `display` the page gives them); clearing the field shows them all again. Thousands of items filter at once on every keystroke: the text is read once, and only items whose state changes are touched. Groups: give each group's wrapper `data-filter-group` (a `<section>` with its heading and its list) and point `selector` at the items; a group whose items are all hidden is hidden too, heading and all. The visible `label` (default “Filter”; `hide-label` hides it visually) names the field, and a Clear button (“Clear <label>”, 44px, shown only with text) or Escape empties it, keeping focus in the field. Under the field a count follows at once (“Showing 12 of 473 texts”; `noun`, plural, and `singular` name the items), and a polite status announces it once the typing settles (a second after the last keystroke), never on every key or at load. When nothing matches, a message says “No texts match “…”.” To put the count elsewhere, point `results-count` at a `<uvalib-results-count>` (give it `total` and `noun` in the markup): the element then sets its `shown` and `total` and leaves the count and announcement to it. With `query-param` (bare: `filter`) the filter is read from that URL parameter at start and written back with `history.replaceState` as you type, so a filtered list can be shared and Back returns to it. The list's content is read once; call `refresh()` after changing an item's text in script (added or removed items and `data-filter-text` changes are noticed). Before it upgrades, `base.css` holds the label, field and count's height, so nothing moves.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `for` | `string` | `''` | The id of the list whose children are the items (for a table, its body rows). |
| `selector` | `string` | `''` | A CSS selector for the items, inside `for` when it is set, else in the page. |
| `label` | `string` | `'Filter'` | The field's visible label and accessible name. |
| `hide-label` | `boolean` | `false` | Hide the label visually (it still names the field), when a heading beside it says it. |
| `placeholder` | `string` | `''` | Placeholder text in the empty field, such as “Title or author”. |
| `noun` | `string` | `'items'` | What the items are, plural: “items” by default. |
| `singular` | `string` | `''` | What one item is. Default: “item” when `noun` is unset, else `noun`. |
| `results-count` | `string` | `''` | The id of a `<uvalib-results-count>` to drive instead of the element's own count. |
| `query-param` | `string \| null` | `null` | The URL parameter to read the filter from and write it to; a bare attribute uses `filter`. Off by default. |
| `value` | `string` | `''` | The text in the field. Setting it filters the list (not reported to analytics). |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### CSS parts

| Part | Description |
|---|---|
| `label` | The visible label. |
| `field` | The box around the field and its clear button. |
| `input` | The text field. |
| `clear` | The clear button. |
| `count` | The visible count under the field. |
| `empty` | The “No … match” message. |

#### Events

| Event | Description |
|---|---|
| `uvalib-list-filter-change` | The filter was applied with a new query (typing, Clear, Escape, `value` set in script, the URL at start, Back and Forward). `detail` is `{ query, shown, total }`. Not fired at load without a query. Bubbles and is composed. |
| `uvalib-analytics-event` | For `<site-analytics>`, on the visitor's actions only: `['uvalib-list-filter', 'filter', '', <shown>]` once the typing settles on a new query, and `['uvalib-list-filter', 'clear']` when the visitor empties the field. Never the typed text. Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uva-color-surface-raised` |  | Dark-mode role token: field background (else #fff). |
| `--uva-color-control-border` |  | Dark-mode role token: field border (else `--uva-grey`, #808080). |
| `--uva-color-input-text` |  | Dark-mode role token: field text (else #2b2b2b). |
| `--uva-color-text` |  | Dark-mode role token: label text (else #2b2b2b). |
| `--uva-color-text-muted` |  | Dark-mode role token: placeholder, count and the clear icon (else #4f4f4f). |
| `--uva-color-alert-info-bg` |  | Dark-mode role token: the no-match message background. |
| `--uva-color-focus` |  | Dark-mode role token: focus ring (else `--uva-brand-orange`). |

### `<uvalib-loan-status>`

A loan's or hold's status in words, for Library account views (checkouts, holds, requests) in pages and MCP Apps: "Due in 3 days, Monday, December 21", "Overdue since December 1", "Recalled: return by January 5, 2027", "Ready for pickup until December 28", "Waiting, number 2 in line". Every date is New York's, in a `<time datetime>`. The words are the content (not a live region), so a screen reader reads the line where it is; the element is inline, for a list item or a table cell, including another component's. `badge` adds a pill with a glyph per tone (never colour alone); overdue and recalled are 7:1 or more (WCAG AAA), as alerts. The same wording, rank and sort are in `loans.js` (`loanStatus`, `loanStatusText`, `loanStatusRank`, `compareLoanStatus`) for apps that sort or word a list without rendering it. Without `now`, the line keeps itself current: it is redrawn at New York midnight, when a deadline passes, and when the page becomes visible again.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `due` | `string` | `''` | When it is due: ISO 8601 (`2027-12-22`, a date alone, due by the end of that New York day; or a date and time). |
| `state` | `string` | `''` | `due`, `overdue`, `recalled`, `lost`, `claims-returned`, `in-transit`, `ready` or `waiting`. Without it, a loan (overdue once `due` has passed). |
| `recall-due` | `string` | `''` | A recall's return-by date. It wins over `due`, and alone marks the loan recalled. |
| `pickup-by` | `string` | `''` | With `state="ready"`: the last day (or time) to pick it up. |
| `queue-position` | `number \| undefined` |  | With `state="waiting"`: the place in line, from 1. |
| `now` | `string \| number \| undefined` |  | Pins the clock (ISO 8601 or ms), for tests and for a list worded at one moment. Default: the time now, kept current. |
| `soon-days` | `number` | `7` | Due within this many New York days (today is 0, inclusive) is "due soon". Default 7. |
| `badge` | `boolean` | `false` | Shows the status as a badge: a pill with a glyph, coloured by tone. Off by default: plain words. |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### CSS parts

| Part | Description |
|---|---|
| `status` | The line (the badge with `badge`). |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uva-color-text` |  | Dark-mode role token: the line's colour without the badge (else `--uva-grey-darkest`). |
| `--uva-color-alert-text` |  | Dark-mode role token: the badge's text (else `--uva-grey-darkest`). |
| `--uva-color-alert-critical-bg` |  | Dark-mode role token: overdue, recalled and lost badges (with `--uva-color-alert-critical-border`). |
| `--uva-color-alert-warning-bg` |  | Dark-mode role token: due-soon and claims-returned badges (with `--uva-color-alert-warning-border`). |
| `--uva-color-status-success-bg` |  | Dark-mode role token: the ready-for-pickup badge (with `--uva-color-status-success-border`). |
| `--uva-color-alert-info-bg` |  | Dark-mode role token: in-transit and waiting badges (with `--uva-color-alert-info-border`). |
| `--uva-color-track` |  | Dark-mode role token: the other badges (due later, pickup ended, no date). |

### `<uvalib-map>`

A map of places with a linked list of the same places: buildings, rooms or outdoor spaces, each a marker sized by a count, with a link to the place's page. It wraps [Leaflet](https://leafletjs.com) 1.9, which the page provides (the library never bundles it): set the `leaflet` property to the Leaflet module (`import * as L from 'leaflet'`), or load leaflet.js so that `window.L` exists. Without Leaflet only the list is shown, with one console warning. Leaflet's leaflet.css is optional: the element carries the layout rules it needs, in shadow DOM and light DOM alike. Places come from `items` (`{ id?, name, lat, lng, count?, href?, description? }`) or from a child `<ul>`/`<ol>` of `<li><a href data-lat data-lng data-count>Name</a></li>`, which is the list before the script runs (and without it). The list always stays, under the map: it is the text equivalent. Each marker is a real link (a button when the place has no `href`) named like "The Rotunda, 2,702 photos" (`count-label` is the noun), sized by the square root of its count (a 24 to 56px dot in a hit area of at least 44px). Tab or the arrow keys move between markers, Enter follows the link (or chooses the place), and Escape hides the tooltip. Hovering or focusing a marker shows a tooltip with its name and count and highlights its list entry; hovering or focusing a list entry highlights its marker (a ring and a larger dot, not colour alone) and brings it into view. Markers whose 44px targets would overlap at the current zoom are drawn as one group marker (regrouped after every zoom and resize): a button showing how many places it holds, sized by their summed count and named like "The Rotunda and 2 more places, 3,610 photos" (the largest place's name; `place-label` is the noun). Choosing it zooms in until its places part; when they cannot (one point, or the maximum zoom) it spreads them in a ring around it instead, with focus on the first; Escape or a zoom closes the ring and focus returns to the group. The arrow keys move between the markers shown (a group is one); a place in the list that is in a group highlights the group, whose tooltip names the place. The map is a region named by `label`, after a "Skip map, go to the list" link and a line of key instructions. It opens on the bounds of the places, or on `center` and `zoom`. The zoom buttons are 44px with a visible focus ring; the attribution stays. Tiles come from `tile-url` (OpenStreetMap by default: low-traffic use only) with `attribution`. In the page's dark mode the tiles are inverted with a CSS filter (`--uvalib-map-dark-filter`) unless `dark-tile-url` gives dark tiles; markers and controls are never filtered. With `prefers-reduced-motion` nothing animates.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `items` | `MapItem[]` | `[]` | The places. When non-empty, wins over the child list. Set a new array to update. |
| `label` | `string` | `''` | The map's name (required): the region's label, the list's label and the analytics name. |
| `count-label` | `string` | `'items'` | The noun after each count, plural ("photos"); a count of one drops a trailing s. |
| `place-label` | `string` | `'places'` | The noun for places in a group's name, plural: "The Rotunda and 2 more places" (one drops a trailing s: "and 1 more place"). For example "rooms". |
| `tile-url` |  | `OSM_TILE_URL` | The tile URL template (`{z}/{x}/{y}`, optionally `{s}` and `{r}`). |
| `dark-tile-url` | `string` | `''` | Tiles for the page's dark mode. Without it, dark mode filters the light tiles instead. |
| `attribution` |  | `OSM_ATTRIBUTION` | The tiles' attribution, as HTML. Required by most tile sources; always shown. |
| `center` | `string` | `''` | Where the map opens, `"lat,lng"`. Without it the map fits every place. |
| `zoom` | `number \| undefined` |  | The opening zoom level (with `center`, or centred on the places). |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### Slots

| Slot | Description |
|---|---|
| (default) | A `<ul>` or `<ol>` of places: each `<li>` holds an `<a href>` (or the `<li>` itself) with `data-lat`, `data-lng` and optionally `data-count`, `data-id` and `data-description`. Used when `items` is empty; without JavaScript it is the list. |

#### CSS parts

| Part | Description |
|---|---|
| `map` | The map region (the Leaflet container). |
| `instructions` | The line of key instructions above the map. |
| `list` | The list of places. |
| `place` | Each list entry. |

#### Events

| Event | Description |
|---|---|
| `select` | A place's marker was chosen (click, Enter or Space); never a group's. `detail` is `{ item }`. Cancelable: for a place with `href`, `preventDefault()` keeps the page from following the link. Bubbles and is composed. |
| `uvalib-analytics-event` | For `<site-analytics>`: `['uvalib-map', 'select', '<label>', <position from 1>]` when a place's marker is chosen, `['uvalib-map', 'expand', '<label>', <places in it>]` when a group is chosen (it zooms in or opens its ring), and `['uvalib-map', 'zoom', '<label>', <zoom level>]` 1 s after the last zoom-button press. Never a place's name, coordinates or URL. Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uvalib-map-height` | `min(24rem, 75vw)` | Height of the map. |
| `--uvalib-map-dark-filter` | `invert(1) hue-rotate(180deg) brightness(0.95) contrast(0.9)` | The filter on the tiles in dark mode, when there is no `dark-tile-url`. |
| `--uva-brand-blue` | `#232d4b` | Marker fill. |
| `--uva-brand-orange` | `#e57200` | Focus ring when `--uva-color-focus` is unset. |
| `--uva-font-family` | `inherit` | Font family. |
| `--uva-color-accent-bg` |  | Dark-mode role token: marker fill (else `--uva-brand-blue`). |
| `--uva-color-on-accent` |  | Dark-mode role token: marker border (else #fff). |
| `--uva-color-text` |  | Dark-mode role token: text and the highlight ring (else #2b2b2b). |
| `--uva-color-text-muted` |  | Dark-mode role token: instructions and descriptions (else #4b5563). |
| `--uva-color-link` |  | Dark-mode role token: links (else `--uva-brand-blue`). |
| `--uva-color-surface` |  | Dark-mode role token: attribution background and the highlight ring's gap (else #fff). |
| `--uva-color-surface-raised` |  | Dark-mode role token: zoom buttons, tooltip and list entries (else #fff). |
| `--uva-color-surface-hover` |  | Dark-mode role token: hovered zoom button (else #dadada). |
| `--uva-color-track` |  | Dark-mode role token: the map before tiles load, and count badges (else #e5e7eb). |
| `--uva-color-control-border` |  | Dark-mode role token: borders (else #808080). |
| `--uva-color-focus` |  | Dark-mode role token: focus ring (else `--uva-brand-orange`). |
| `--uva-color-shadow` |  | Dark-mode role token: control and tooltip shadow. |

### `<uvalib-metadata>`

A record's details as a description list, as on the library's digital collections: label and value side by side on wide screens (the element's own width, 36rem and up), stacked on narrow ones. Values may be text, links or lists (subjects). Give the rows as a `<dl>` child (so the page reads the same before the script loads): `<dt>` labels and `<dd>` values, optionally wrapped in a `<div>` per row; several `<dd>` after one `<dt>` are several values. The values are copied as written (links, lists, `download` attributes kept); a link with `data-size="184 KB"` is shown as a download, "EPUB · 184 KB". The list follows changes to the children. Apps set the `items` property instead (`{ label, value }`, winning over the children while set). Built-in rows for credit and rights (as Special Collections asks): `creator` and `organization` come first; `rights` (a rightsstatements.org or Creative Commons URL, shown as its short name linked to it, or plain text) and `citation` ("How to cite", with a Copy citation button that announces "Copied" politely) come last. `citation-title` builds the Special Collections citation, "<title>, Albert and Shirley Small Special Collections Library, University of Virginia". Long lists: `list-limit="8"` shortens every value that is a list (a `<ul>`/`<ol>` in the `<dd>`) of more than 8 items to its first 8 and a “Show all 34 participants” button (`aria-expanded`, `aria-controls`) that reveals the rest in place and moves focus to the first one; it then reads “Show fewer”. `data-limit` on a `<dd>` or its list sets that row's own limit (`0`: none); the noun is the label with a lowercase first letter, or `data-limit-label`. Every value stays in the markup (the hidden ones `hidden`).

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `creator` | `string \| undefined` |  | The creator (author, photographer…), shown first. |
| `organization` | `string \| undefined` |  | The organization holding or crediting the item, shown after the creator. |
| `rights` | `string \| undefined` |  | The rights statement: a rightsstatements.org or Creative Commons URL (shown as its short name, linked), another http(s) URL (shown as `rights-label`, or "Rights statement"), or plain text. |
| `rights-label` | `string \| undefined` |  | The link text for a `rights` URL, instead of its short name. |
| `rights-info` | `string \| undefined` |  | A "More about rights and permissions" link under the statement, such as `https://www.library.virginia.edu/policies/use-of-materials`. |
| `citation` | `string \| undefined` |  | "How to cite": the citation, as written. Wins over `citation-title`. |
| `citation-title` | `string \| undefined` |  | A title or collection name for the Special Collections citation: "<title>, Albert and Shirley Small Special Collections Library, University of Virginia". |
| `list-limit` | `number \| undefined` |  | Shorten every list value of more than this many items to its first ones and a “Show all N” button. Zero or empty shows every item. A row's `data-limit` wins. |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### Events

| Event | Description |
|---|---|
| `uvalib-analytics-event` | For `<site-analytics>`: the Copy citation button, `['uvalib-metadata', 'copy-citation']`, and a list's toggle, `['uvalib-metadata', 'show-all'\|'show-fewer', 'row N']` (N from 1, the row's place in the list; never its label or values). Downloads are left to Matomo's own download tracking. Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uva-blue-alt-dark` | `#005679` | Link colour. |
| `--uva-grey-darkest` | `#2b2b2b` | Value colour. |
| `--uva-color-utility-link` |  | Dark-mode role token: link colour (else `--uva-blue-alt-dark`). |
| `--uva-color-text` |  | Dark-mode role token: value colour (else `--uva-grey-darkest`). |
| `--uva-color-text-muted` |  | Dark-mode role token: label and status colour (else #4b5563). |
| `--uva-color-border` |  | Dark-mode role token: row dividers (else #dadada). |
| `--uva-color-link` |  | Dark-mode role token: the buttons' text and the Copy citation button's border (else `--uva-brand-blue`). |
| `--uva-color-surface-raised` |  | Dark-mode role token: the button's background (else #fff). |
| `--uva-color-focus` |  | Dark-mode role token: focus ring (else `--uva-brand-orange`). |

### `<uvalib-pagefind-search>`

Pagefind's default search UI (`PagefindUI`, from the site's own Pagefind bundle) with the library's defaults and the accessibility fixes that need script. Use it with pagefind.css, in place of Pagefind's pagefind-ui.css. It renders in light DOM, so the page's styles reach Pagefind's markup. It loads `<bundle-path>pagefind-ui.js` unless `window.PagefindUI` already exists. What it adds to the stock UI: a visible `<label>` for the field (the stock field is named only by its title); a polite status region that announces the result count ("12 results for virginia") once results settle (the stock message is not a live region); focus kept in the field after Clear or Escape (the stock UI blurs it, dropping focus to the page) and moved to the first new result after "Load more results"; the loading placeholders' dots hidden from screen readers; `?q=` read at start (and on Back and Forward) and the settled query written back with `history.replaceState`, so a search can be shared; with `filter-params`, the named Pagefind filters read from and written to the URL the same way (and with `filter-flags`, one-value filters linked as `?audiobook=1`); and reports to `<site-analytics>`. While a search from the URL loads, it can hold the page still (issue #37): with `searching` set in the page's HTML when the URL has a query, the element holds a screen's height from first paint, and placeholder results (aria-hidden) stand in for Pagefind's until they, or "no results", are drawn; the element then still reaches the bottom of the window until the visitor uses the search, so a short list does not pull the footer up. It does the same on Back and Forward to a new query. The `ui` property is the `PagefindUI` instance (for `triggerFilters`), and `ready` resolves with it. Pagefind UI options are read when the element first connects.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `bundle-path` | `string` | `/pagefind/` | The Pagefind bundle's URL path, ending in `/`. |
| `merge-index` | `string` |  | JSON array of more indexes to search together: `[{"bundlePath": "/pagefind/s1/"}]`. |
| `page-size` | `number` | `10` | Results shown before "Load more results". |
| `excerpt-length` | `number` |  | Words per excerpt (Pagefind's default: 30, or 12 with sub-results). |
| `show-sub-results` | `boolean` |  | Also list the matching sections of each page. |
| `show-images` | `boolean` |  | Show each result's `image` metadata (off by default). |
| `placeholder` | `string` | `Search` | The field's placeholder. |
| `label` | `string` |  | The field's visible label. Empty (the default) uses the placeholder. |
| `label-hidden` | `boolean` |  | Keep the label for screen readers only. |
| `translations` | `string` |  | JSON of Pagefind UI strings to override (`{"zero_results": "…"}`). |
| `options` | `string` |  | JSON of any other `PagefindUI` options (`{"openFilters": ["author"]}`), applied last. |
| `query-param` | `string` | `q` | The URL parameter that holds the query; empty turns it off. |
| `searching` | `boolean` |  | Set it in the page's HTML when the URL has a query (server-side, or with a one-line inline script after the element): from first paint, before any script loads, it holds a screen's height for the results, and placeholder results show until they are drawn. The element removes it then (and at start without a query), and sets it itself on Back and Forward to a new query. |
| `no-skeleton` | `boolean` |  | Never hold space or show placeholder results (`searching` is ignored). |
| `filter-params` | `string` |  | Space-separated Pagefind filter names read from and written to URL parameters of the same name (`collection author`: `?collection=A&collection=B`). URL filters are applied with the query as one search, their filter groups open; values not in the index are ignored. Empty (the default) turns it off. |
| `filter-flags` | `string` |  | Space-separated names of one-value Pagefind filters ("has an audiobook": its one value is `Available`), read from and written to the URL as on/off flags (issue #40). The parameter with any value, or none (`?audiobook`, `?audiobook=1`, `?audiobook=yes`), checks the filter's one value, whatever its spelling in the index; `0`, `false`, `no` and `off` leave it unchecked. Checking it writes `?audiobook=1`; unchecking removes it. Otherwise as `filter-params` (one search with the query, Back and Forward); a name need not be repeated there, and a name in both is a flag. If the index has more or fewer than one value for it, a console warning says so once and the filter is read as `filter-params` (exact values). |
| `analytics-count-only` | `boolean` |  | Report only the result count for each settled search and omit filter-change analytics. Read when reporting. URL options are independent: use `query-param=""` and omit `filter-params` and `filter-flags` to keep search state out of the URL. |

#### Events

| Event | Description |
|---|---|
| `search-results` | Results settled: `detail` is `{ query, count }`; `{ query: '', count: 0 }` when the field is emptied after a search. Does not bubble. |
| `uvalib-analytics-search` | For `<site-analytics>` by default: the settled query, category `Pagefind` and its result count, once per query and filter set. Bubbles and is composed. |
| `uvalib-analytics-event` | For `<site-analytics>`: `['uvalib-pagefind-search', 'result-count', 'results', count]` once per settled query and filter set with `analytics-count-only`, or `['uvalib-pagefind-search', 'filter-change', '<filter>: <value>', 1 \| 0]` (checked or unchecked) by default. Errors still report their fixed codes. Bubbles and is composed. |

### `<uvalib-pager>`

Previous/next section links, as on a reading page, or a numbered page list. Previous/next: set `prev-href` and `next-href` (either may be omitted). Each link shows a “Previous” or “Next” kicker and, when `prev-label` or `next-label` is set, that title. A visually hidden “: ” sits between them, so the accessible name is punctuated even when CSS is off. A long title truncates visually; the full text stays in the accessible name. The links use `rel="prev"` and `rel="next"`. With neither href, nothing is rendered. Numbered pages: set `pages` (a positive count). `page` is the current page, clamped to `1…pages`. Each link’s href comes from `href-template`, which must contain `{page}` (the default is `?page={page}`). The current page is text with `aria-current="page"`, not a link. Long ranges collapse to the first page, a window around the current page, the last page, and an ellipsis where numbers are skipped. `pages` wins when previous/next attributes are also set, with one console warning. Load more: `mode="load-more"` shows a “Load more” button and “Showing N of M” (`shown` of `total`), or “Showing N” when `total` is unset or 0 (ranked search often cannot know it). It wins over numbered pages and previous/next, with one warning when those are also set. The button is not a link and the control is a group, not a navigation landmark. Once `has-more` has been set (the attribute, or the `hasMore` property), it alone decides whether the button shows: present (or `hasMore = true`) shows it; removed, `has-more="false"` or `hasMore = false` hides it. Left unset, the button hides once `shown` has reached a positive `total`, and stays with no total. `page` is the last loaded page (default 1). A click fires `load-more` with `{ page }` set to the next page and reports `['uvalib-pager', 'load-more', '', page]`. Nothing is reported on render. Call `loaded(firstNewElement)`, or set `for` to a list id and call `loaded()`, and focus moves to that new item. The landmark’s accessible name is `label`, or “Sections” for previous/next and “Pagination” for numbered pages. Load more uses `label` or “More results”. An empty `label` uses that default. Two pagers on one page need different labels: a repeated landmark name fails the accessibility check.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `prev-href` | `string \| undefined` |  | Href of the previous section. Omitted, that side is not shown. |
| `prev-label` | `string \| undefined` |  | Title of the previous section, under the “Previous” kicker. |
| `next-href` | `string \| undefined` |  | Href of the next section. Omitted, that side is not shown. |
| `next-label` | `string \| undefined` |  | Title of the next section, under the “Next” kicker. |
| `mode` | `string \| undefined` |  | `load-more` shows a Load more button instead of previous/next or numbered pages. Any other value, including empty, leaves the pager in its other modes. |
| `shown` | `number \| undefined` |  | How many results are already shown. Used by `mode="load-more"` as N in “Showing N of M”. |
| `total` | `number \| undefined` |  | How many results there are. Used by `mode="load-more"` as M in “Showing N of M”. Unset or 0 (an unknown total), the count reads “Showing N”. |
| `has-more` | `boolean \| undefined` |  | Whether `mode="load-more"` has more to load, for when `total` is not known. Unset (the default), the button follows `total`. Set, it decides: the attribute present means true; removing it, `has-more="false"` or `hasMore = false` means false. `hasMore = undefined` returns to following `total`. |
| `for` | `string \| undefined` |  | Id of the list Load more appends to. `loaded()` focuses the first child added after the click. Ignored when `loaded` is passed an element. |
| `page` | `number \| undefined` |  | Current page, from 1. Clamped to `pages`. Used when `pages` is set. In load-more, the last loaded page (default 1); a click asks for the next one. |
| `pages` | `number \| undefined` |  | How many pages. A positive number selects numbered pages and ignores previous/next. Zero, negative or non-numeric does not. |
| `href-template` | `string \| undefined` |  | Href of each numbered page, with `{page}` where the number goes. Default `?page={page}` when omitted. Without `{page}`, numbered links are not made. |
| `label` | `string \| undefined` |  | Accessible name of the navigation landmark. Default “Pagination” for numbered pages and “Sections” for previous/next. Empty uses that default. A second pager on the page needs its own name. |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### Events

| Event | Description |
|---|---|
| `load-more` | A primary click on Load more: `detail` is `{ page }` (the next page). Bubbles and is composed. |
| `uvalib-analytics-event` | For `<site-analytics>`: a primary-button click that was not already canceled, including a modified click, on a page link `['uvalib-pager', 'page-change', 'number', <n>]`, on a section link `['uvalib-pager', 'page-change', 'next'\|'previous']`, or on Load more `['uvalib-pager', 'load-more', '', <next page>]`. Never the label or URL. Nothing on render. Bubbles and is composed. |
| `uvalib-pager-navigate` | A plain click on a pager link: `detail` is `{ href, kind, page? }` (`kind` is `'next'`, `'previous'` or `'number'`; `page` is set for `'number'`). Cancel it (`preventDefault()`) to route in the app; the click’s default is then prevented. Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uva-color-link` |  | Dark-mode role token: link colour (else `--uva-brand-blue`). |
| `--uva-color-text` |  | Dark-mode role token: current page (else `--uva-grey-darkest`). |
| `--uva-color-text-muted` |  | Dark-mode role token: the Previous/Next kicker (else #4f4f4f). |
| `--uva-color-focus` |  | Dark-mode role token: focus ring (else `--uva-brand-orange`). |
| `--uva-color-accent-bg` |  | Dark-mode role token: current page background (else `--uva-brand-blue`). |
| `--uva-color-on-accent` |  | Text on the current page background (else #fff). |
| `--uva-color-button-bg` |  | Load more background (else `--uva-blue-alt`). |
| `--uva-color-button-text` |  | Load more text (else #fff). Dark mode’s own text is dark on the light button. |
| `--uva-color-button-hover-bg` |  | Load more hover background (else `--uva-blue-alt-A`). |

### `<uvalib-photo-grid>`

Justified rows of thumbnails. Each direct child that is a link or a button is one photo; its image keeps its shape from the `width` and `height` attributes, or from the loaded image, so the row does not jump when the picture arrives. The row is about 220px tall and shorter when the grid is narrow (a phone, a sidebar); `row-height` sets that height. Every item stays a real link or button. An image with no visible text gets a visible caption from its alt (the caption is then the accessible name, and a repeated alt is cleared). The original alt is kept in `data-uvalib-alt` so a lightbox still describes the picture. An item with no name at all is captioned “Photo N” and warned about once; that caption is renumbered when the photos change order. An `aria-label` is left as the name: the grid does not add a caption that would disagree with it. Put the grid inside `<uvalib-lightbox>` and a plain click opens the viewer. A badge sits on the thumbnail: `<span slot="badge">` inside the link or button, or `data-badge` on that item (for example “seq” or “3 photos”). It is read after the caption (“The Lawn, 3 photos”). When the item already has an `aria-label`, the badge is appended to that label (the author’s words stay in `data-uvalib-label`) and an alt that repeats those words is cleared. A badge does not replace the alt caption.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `row-height` | `string` | `''` | Row height. A bare number is pixels (`220` is 220px); `px`, `rem`, `em`, `vh`, `vw`, `vmin`, `vmax`, `ch` and `%` are kept. Empty uses 220px, or 140px when the grid itself is narrower than 48rem (a phone, a sidebar, a drawer). |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### Slots

| Slot | Description |
|---|---|
| (default) | The thumbnails: one `<a href>` or `<button>` per photo, each with an `<img>`. A `<span slot="badge">` inside an item is drawn over that thumbnail. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uva-color-text` |  | Dark-mode role token: caption colour (else `--uva-grey-darkest`). |
| `--uva-color-focus` |  | Dark-mode role token: focus ring (else `--uva-brand-orange`). |
| `--uva-color-surface` |  | Dark-mode role token: the box behind an image that has not loaded (else #fff). |
| `--uva-grey-darkest` | `#2b2b2b` | Caption colour when `--uva-color-text` is unset. |
| `--uva-brand-orange` | `#e57200` | Focus ring when `--uva-color-focus` is unset. |

### `<uvalib-popular-times>`

A place's popular times: how busy it usually is, hour by hour, for each day of the week, with the current hour marked and the live reading drawn over it ("Live: busier than usual"), as map apps show. The app gives the data (`days`, `now`); the element fetches nothing. Times are New York time. Data: `days` has each weekday's hours (`mon` … `sun`), each with a `value` (0–100, relative to the place's own busiest hour) and/or a `level` (`not-busy`, `a-little-busy`, `busy`, `very-busy`, the floorplan's busyness words), or `closed: true`. A level wins for the words, a value for the bar's height; with a level alone the bar is 25, 50, 75 or 100% tall. A value alone is put in words by fixed thresholds: under 25 Not busy, 25–49 A little busy, 50–74 Busy, 75 and up Very busy. Hours 24–29 are after midnight, part of the day's opening (a library open to 2am lists Monday's last hour as 25). Closed hours at either end are left out; a gap inside reads "Closed" (or "No data"). A day with `closed: true`, or only closed hours, says "Closed on Saturday"; a day with no data, "No popular times for Sunday". Replace `days` (or call `requestUpdate()`) after changing it. The day buttons (one tab stop: Left and Right arrows, Home and End move between them, Enter or Space chooses; `aria-pressed`) show `day`, else today in New York (after midnight, the evening's day while its late hours run). Today's button is marked with a dot and "today" in its name. Under 308px of the element's own width (an MCP App's padded 288px), or with `day-control="stepper"`, they are one 44px row instead: a "Previous day" button, the day's name ("Tuesday, today": today in words) and a "Next day" button, in the same "Day of the week" group. Enter or Space (or a click) steps one day, Left and Right arrows step too (Right is next; in right-to-left, Left), Home is Monday and End Sunday, days wrap around (Sunday to Monday), and holding a key steps once. The name is not a live region: the same polite status says "Showing Wednesday" once. `day-control="buttons"` keeps the buttons (two rows under 308px). When the form changes under focus, focus moves to the stepper's day name or to the day buttons' tab stop. The stepper is at most 20rem wide, at the inline start. The chart is one image named by a sentence ("Usually busiest around 2pm on Tuesday. Live: busier than usual."); "Show as a table" swaps in the same hours as a table, for everyone. The live line ("Live: busier than usual, updated 5 minutes ago") is always text; its age is kept current each minute and never announced. Under 308px the age is short on screen ("5 min ago", "3 hr ago", "2 days ago", "just now"), with the full words in the `<time>`'s `title` and for screen readers. Past `stale-after` minutes (120) it adds “may be out of date” (“Live: busier than usual, updated 3 hours ago, may be out of date”) and the live bar is drawn outlined only. The table's caption says the times are Eastern Time. Today so far: `today` (`{ hours: [{ hour, value?, level? }], date?, summary? }`, the same value and level rules as `days`) is drawn on today's chart only, for the hours before the current one (later hours are ignored; a `date`, `YYYY-MM-DD` in New York, other than today's opening day drops it all): a narrow hollow bar (the surface's fill, a text-coloured edge, 2px on top) over each usual bar, in the same lane as the live bar (narrow, filled orange), so filled and hollow tell now from earlier without colour. The table gains a "Today" column: the level, the live reading on the current hour (moved there from the Usually cell), "—" ("No reading" for screen readers) for an hour gone by without one, nothing for the current hour without a live reading and the hours to come. Only the day's open hours get a mark. The chart's name adds one sentence, `today.summary` or the rule's (`todaySentence`): each past hour's level against the usual level (busier, quieter or as usual), morning before 12, afternoon 12 to 5pm, evening after; under two hours, nothing. The key: one row under the hour labels, "Usually" (a usual bar), "Now" (the live bar over the striped current hour, when it is drawn) and "Today so far" (when today's marks are), each swatch drawn with the marks' own classes, so it matches them in dark mode and forced colours. It is part of the chart's image (no list, not announced): the chart's name says the same. About 20px; `hide-key` leaves it out. `labels` changes its words.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `hide-key` | `boolean` | `false` | No key under the bars (for a tight App). |
| `day` | `string \| undefined` |  | The day shown, `mon` … `sun`; reflected once given or chosen. Unset (default), empty or invalid: today in New York. |
| `label` | `string` | `'Popular times'` | The heading, e.g. `Popular times at Clemons Library` (default `Popular times`). |
| `heading-level` | `number \| undefined` |  | `aria-level` (1–6) of the heading. Default: one below the heading before the element, or 2. |
| `stale-after` | `number` | `120` | After how many minutes since `now.updated` the live reading is said to be possibly out of date (120; 0, negative or not a number: 120). Past it the live line and the chart's name add “may be out of date”, and the live bar is drawn outlined only. |
| `view` | `'chart' \| 'table'` | `'chart'` | `chart` (default) or `table`: the hours as a table. Reflected. |
| `day-control` | `PopularTimesDayControl` | `'auto'` | How the day is chosen: `auto` (default; also any other value) gives the seven day buttons, and under 308px of the element's own width the one-row stepper (Previous day, the day's name, Next day); `stepper` always the stepper; `buttons` always the buttons (two rows under 308px). |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### CSS parts

| Part | Description |
|---|---|
| `heading` | The heading (`label`). |
| `days` | The group of day buttons, and the stepper's group. |
| `day` | Each day button. |
| `step` | The stepper's Previous day and Next day buttons. |
| `step-day` | The stepper's day name. |
| `chart` | The chart (`role="img"`). |
| `key` | The key under the bars. |
| `table` | The table view. |
| `live` | The live line. |
| `toggle` | The Show as a table / Show as a chart button. |

#### Events

| Event | Description |
|---|---|
|  |  |
| `uvalib-popular-times-day-change` | The visitor chose another day. `detail` is `{ day }` (`mon` … `sun`). Not fired when the app sets `day`. Bubbles and is composed. |
| `uvalib-analytics-event` | For `<site-analytics>`, on the visitor's actions only: `['uvalib-popular-times', 'day-change', '', <1–7, Monday 1>]` and `['uvalib-popular-times', 'show-table' \| 'show-chart']`. Never the place's name or the label. Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uvalib-popular-times-chart-height` | `4rem` | The bars' box, with the "Now" word above them. |
| `--uvalib-popular-times-min-height` | `0` | Height held, before the element upgrades (base.css) and after. |
| `--uva-color-accent-bg` |  | Dark-mode role token: the bars and the chosen day (else `--uva-brand-blue`). |
| `--uva-color-on-accent` |  | Dark-mode role token: the chosen day's text (else #fff). |
| `--uva-color-current` |  | Dark-mode role token: the live bar (else `--uva-brand-orange`). |
| `--uva-color-link` |  | Dark-mode role token: the heading and the buttons (else `--uva-brand-blue`). |
| `--uva-color-text` |  | Dark-mode role token: the "Now" word and the live and today bars' edges (else #2b2b2b). |
| `--uva-color-text-muted` |  | Dark-mode role token: hour labels and the live line (else #4b5563). |
| `--uva-color-surface-raised` |  | Dark-mode role token: the buttons and today's hollow bars (else #fff). |
| `--uva-color-control-border` |  | Dark-mode role token: button borders and the baseline (else #808080). |
| `--uva-color-table-border` |  | Dark-mode role token: table rules (else `--uva-color-border`). |
| `--uva-color-focus` |  | Dark-mode role token: focus ring (else `--uva-brand-orange`). |

### `<uvalib-qr>`

A QR code for a link (an event's page on a slide or a poster), styled for UVA Library: modules in UVA navy on a white tile, the three "eyes" with rounded corners, and a thin orange frame around the tile that carries no part of the code. `variant="plain"` is a square black code with no frame, for the oldest scanners. It is an inline `<svg role="img">` whose `<title>` names it (`label`, else "QR code for example.org/path"), crisp at any size and in print. The code stays dark on its white tile in dark mode and in forced colors (scanners need that), and the quiet zone (`quiet-zone`, 4 modules) is part of the tile. The image is not a link; `show-link` (or `link-label`) adds the address as a real link under it, for people who cannot scan. No logo is drawn by default (the University's marks may not be cut apart or boxed). A site with approved artwork gives `logo-src` (and `logo-alt`): the modules under the centre are cleared (`logo-size`, 20% of the side; at most 10% of the area), and level H is used. A value that cannot be encoded (empty, or too long) shows "QR code unavailable" in the tile, with a console warning.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `value` | `string` | `''` | The text encoded: usually a URL (required). |
| `label` | `string` | `''` | The code's accessible name (default "QR code for example.org/path"). |
| `size` | `string` | `''` | The tile's width and height: a number of pixels, or a CSS length (default 10rem). |
| `error-correction` | `string` | `''` | `L`, `M`, `Q` or `H` (default `M`; always `H` with a logo). |
| `quiet-zone` | `number` | `4` | White modules around the code: 4 is the standard minimum (0 to 16). |
| `variant` | `string` | `''` | `plain`: square black modules, no frame, for maximum compatibility. Default: branded. |
| `show-link` | `boolean` | `false` | Show the address as a link under the code (http, https, mailto and tel only). |
| `link-label` | `string` | `''` | The visible link's text (default the address without its scheme); implies `show-link`. |
| `logo-src` | `string` | `''` | Approved logo artwork for the centre (an image URL). Off by default. |
| `logo-alt` | `string` | `''` | The logo's text alternative, added to the code's name; empty means decorative. |
| `logo-size` |  | `QR_LOGO_SIZE` | The cleared centre's side, in % of the symbol's side (default 20; at most about 31). |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### CSS parts

| Part | Description |
|---|---|
| `tile` | The white tile (the code and its quiet zone), with the frame. |
| `svg` | The code's `<svg>`. |
| `link` | The visible link under the code (`show-link`). |
| `fallback` | The "QR code unavailable" text. |

#### Events

| Event | Description |
|---|---|
| `uvalib-analytics-event` | For `<site-analytics>`: `['uvalib-qr', 'link-click']` when the visible link is followed (never the URL). Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uvalib-qr-size` | `10rem` | The tile's width and height (the `size` attribute sets it). At most the container's width. |
| `--uvalib-qr-color` | `#232d4b` | The modules (else `--uva-brand-blue`). Keep it dark: at least 7:1 on white. |
| `--uvalib-qr-frame` | `#e57200` | The frame (else `--uva-brand-orange`). It is decoration: never needed to scan. |
| `--uva-color-link` |  | Dark-mode role token: the visible link (else `--uva-brand-blue`). |
| `--uvalib-qr-link` |  | The visible link's colour, over `--uva-color-link` (slides.css sets it to the slide's link colour). |
| `--uvalib-qr-link-size` | `0.875rem` | The visible link's text size (slides.css: 0.75em, so it scales with the slide). |
| `--uvalib-qr-link-width` |  | A width for the visible link when it may be wider than the tile (slides.css: 24em). |
| `--uvalib-qr-link-align` | `center` | `center` (under the code) or `start` (from the code's start edge, running to the end side; slides.css sets `start`, as slide content starts at the left). |
| `--uva-color-focus` |  | Dark-mode role token: focus ring (else `--uva-brand-orange`). |

### `<uvalib-results-count>`

The results summary of a search or listing page, such as “Showing 48 of 3,694 shoots”, and a polite live region that tells screen reader users when it changes. Set `total` (how many match), `shown` (how many are on the page) and `noun` (plural, default “results”; `singular` for a total of one). The visible text follows at once: “Showing 48 of 3,694 shoots”, “Showing all 12 shoots” (shown is the total, or unset), “Showing 1 shoot” or “No shoots” (a total of 0, or 0 shown); with only `shown`, “Showing 48 shoots”. Numbers use thousands separators. A missing or blank `shown` or `total` is unset, not 0. The announcement waits until the text has not changed for `announce-delay` milliseconds (default 1000, as `<bento-box>` and `<uvalib-pagefind-search>` settle), so typing in a filter box is announced once. The first render is never announced; when it has no count yet (the data still loading), the first count that arrives is. A count is announced again when it comes back after a different one (a new search with the same number of results), but not when nothing was shown in between. The announcement is cleared from the hidden region five seconds later, so reading the page finds the count once. `<bento-box>` and `<uvalib-pagefind-search>` announce their own counts: use this element for your own listings, not beside them.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `shown` | `number \| undefined` |  | How many results are shown on the page. |
| `total` | `number \| undefined` |  | How many results match in all. |
| `noun` | `string` | `'results'` | What is counted, plural: “results” by default. |
| `singular` | `string` | `''` | What is counted, singular, for a total of one. Default: “result” when `noun` is unset, else `noun`. |
| `announce-delay` | `number` | `1000` | Milliseconds the text must stay the same before it is announced. |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### CSS parts

| Part | Description |
|---|---|
| `text` | The visible summary. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uva-color-text-muted` |  | Dark-mode role token: text colour (else `--uva-grey-A`, #4f4f4f). |

### `<uvalib-show-more>`

Shows the first `limit` items of a long list or table on the page, and a “Show all 24 connections” button for the rest: activity logs, connection lists, holdings. The list is the page's own markup, styled by the page and `base.css`, and every item shows until the script runs, so the page works without JavaScript. Wrap one list: `<uvalib-show-more limit="5" noun="connections"><ul>…</ul></uvalib-show-more>`. The list is the first `<ul>`, `<ol>` or `<table>` child (else the first one inside, such as a table in a `.uvalib-table-scroll` wrapper). Its items are the `<li>` children, or for a table the rows of all its bodies (`<tbody>`), in order; header and footer rows always show. Items past the limit get the `hidden` attribute (kept hidden whatever `display` the page gives them; no inline style, so a strict CSP is fine). Items the page hid itself are left alone and not counted; do not also filter the same list with `<uvalib-list-filter>` (both set `hidden`). With `limit` + 1 items or fewer nothing is hidden and there is no button: a button to reveal one item would take as much room as the item. The button (44px, `aria-expanded`, `aria-controls` the list, which gets an id if it has none) reveals the rest in place and moves focus to the first newly shown item: its first link or control, else the item itself (for a table, the row's first cell) through a `tabindex="-1"` removed again when focus leaves it. The button then reads “Show fewer”; collapsing moves focus back to the button and keeps it in view. A polite status announces the change, “Showing all 24 connections” or “Showing 5 of 24 connections”. Items added or removed later (in script, by a server push) are counted again; nothing is announced then. Link mode: with `href` (for example `?activity=all`) the control is a plain link styled as the button, for a page whose server renders only the short list: nothing is hidden, and the link reads “Show all 24 connections” with `total="24"` (else “Show all connections”). It is not shown when `total` is set and the list already has that many items. A direct child with `data-show-more-fallback` (the server's own plain link, for visitors without JavaScript) is hidden once the element runs, in either mode. Items hide when the script runs, so the content below moves up once: load the script early (a module script in the `<head>`), or render the short list on the server and use `href`.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `limit` | `number` | `5` | How many items show before Show all. 0 (or not a whole number of at least 1): no limit. |
| `noun` | `string` | `'items'` | What the items are, plural, for “Show all 24 connections”. Never sent to analytics. |
| `expanded` | `boolean` | `false` | Whether the whole list shows. Set it to start open; reflected. |
| `href` | `string \| undefined` |  | Link mode: the control is a plain link to this URL (http(s), relative, mailto or tel) and nothing is hidden. |
| `total` | `number \| undefined` |  | Link mode: how many items there are in all, for “Show all 24 connections”. |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### CSS parts

| Part | Description |
|---|---|
| `controls` | The box around the button (hidden when no button is needed). |
| `button` | The Show all / Show fewer button, or the link in link mode. |

#### Events

| Event | Description |
|---|---|
| `uvalib-show-more-toggle` | `expanded` changed after start: the button, or `expanded` set in script (as `<details>` fires `toggle`). `detail` is `{ expanded }`. Not fired at load, nor in link mode. Bubbles and is composed. |
| `uvalib-analytics-event` | For `<site-analytics>`, on the visitor's clicks only: `['uvalib-show-more', 'show-all'\|'show-fewer', '', <item count>]` (the link counts `total`, else the items shown). Never the noun or the items' text. Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uva-color-link` |  | Dark-mode role token: the button's border and text (else `--uva-brand-blue`, #232d4b). |
| `--uva-color-accent-bg` |  | Dark-mode role token: the button's fill on hover (else `--uva-brand-blue`). |
| `--uva-color-on-accent` |  | Dark-mode role token: the button's text on hover (else #fff). |
| `--uva-color-focus` |  | Dark-mode role token: focus ring (else `--uva-brand-orange`). |

### `<uvalib-slides>`

A presentation in the UVA Library look: each child `<section>` is a slide on a 16:9 stage, letterboxed and scaled to the window (never reflowed). Load `slides.css` with it (the Library look, the layout classes and the rules before the script runs; it may sit beside base.css). The element and slides.css are their own imports: not in the package index, and not installed by `<site-page>`. Keys: → ↓ Space Page Down next; ← ↑ Shift+Space Page Up previous; Home and End; Esc all slides; F full screen; S presenter view; P the pacer; ? the shortcuts. Keys are left alone while focus is in a form field, a contenteditable, an iframe or anything inside `data-slides-keys="ignore"`. Swipe on touch screens; Previous, Next and All slides buttons appear on pointer movement and focus (always on touch screens). Each slide has an id (made from its heading if missing), written to the URL's hash (`history="push"` adds a history entry per slide), so links and Back work. A polite status says "Slide 3 of 22: Heading"; keyboard moves put focus on the slide. `<aside class="notes">` is speaker notes: hidden on the slide, shown in the presenter view (S: a second window kept in step with the deck, with the current and next slide, the notes, the time and the pacer; it is the same page opened with `?view=presenter`, which `openPresenter()` does for you), in the reader view (`?view=read` or `view="read"`: every slide as one page, with a "Show speaker notes" toggle and a Present link) and in print with `?print=notes` or `print="notes"` (one slide a page, landscape, the notes under it). `effects="stage"` moves between slides in 3D (the slides' `data-x`, `data-y`, `data-z`, `data-rotate`, `data-rotate-x`, `data-rotate-y`, `data-scale`), loaded only while presenting, without reduced motion, and only where WebGL 2 runs on a GPU (not in software); otherwise (and always without it) slides change with a View Transition, a crossfade under reduced motion.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `theme` | `string` | `''` | `light` (white slides, navy text) or `navy` (navy slides, white text). Empty follows dark mode. |
| `effects` | `string` | `''` | `stage`: move between slides in 3D (an opt-in module, loaded only when it can run). |
| `pacer` | `string` | `''` | The talk's length for the pacer (P): `30m`, `1h`, `1h15m`, `45` (minutes) or `25:00`. Default 30 minutes. |
| `pacer-advance` | `boolean` | `false` | With the pacer running, go to the next slide when a slide's time is up. |
| `hosted-url` | `string` | `''` | Where the deck is published, for the shortcuts dialog's "These slides online" (and a closing slide's QR code). |
| `view` | `string` | `''` | `read`: every slide as one page. The URL's `?view=read` wins; empty presents. |
| `history` | `string` | `''` | `push`: one history entry per slide (Back steps through them). Default: the hash is replaced. |
| `print` | `string` | `''` | `notes`: print the speaker notes under each slide (also `?print=notes`). |
| `inline` | `boolean` | `false` | In the page's flow at 16:9 (an embedded deck), instead of filling the window. |
| `label` | `string` | `''` | The deck's accessible name. Empty: the first slide's heading. |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### Slots

| Slot | Description |
|---|---|
| (default) | The slides: one `<section>` each (optionally `class="uvalib-slide uvalib-slide--title"` and so on; see slides.css). |

#### CSS parts

| Part | Description |
|---|---|
| `chrome` | The layer over the slides with the controls. |
| `controls` | Previous, the counter, Next, All slides and Keyboard shortcuts. |
| `dialog` | The shortcuts and All slides dialogs. |
| `presenter` | The presenter view. |
| `reader-bar` | The reader view's bar (Present, Show speaker notes). |

#### Events

| Event | Description |
|---|---|
| `uvalib-slides-change` | Another slide is shown. `detail` is `{ index, id, previous }` (indexes from 0). Not fired for the first slide. Bubbles and is composed. |
| `slideenter` | On the slide element when it is shown, the first one included. `detail` is `{ index, id }`. Bubbles. |
| `slideleave` | On the slide element as another one replaces it. `detail` is `{ index, id }`. Bubbles. |
| `uvalib-analytics-event` | For `<site-analytics>`: `['uvalib-slides', 'overview-open' \| 'shortcuts-open' \| 'presenter-open' \| 'fullscreen' \| 'pacer-start' \| 'notes-show']` on the visitor's action. Never a slide title or URL. Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uvalib-slide-width` | `1920px` | A slide's width (set by the element: the window, letterboxed); its height is 9/16 of it and its font size 1/60. |
| `--uvalib-slide-bg` | `#ffffff` | (slides.css) Slide background (navy theme #232d4b). |
| `--uvalib-slide-text` | `#232d4b` | (slides.css) Slide text (navy theme #ffffff). |
| `--uvalib-slide-heading` | `#232d4b` | (slides.css) Headings. |
| `--uvalib-slide-muted` | `#4b5563` | (slides.css) Footers, credits, attributions (7:1 or more). |
| `--uvalib-slide-accent` | `#e57200` | (slides.css) Decoration only: rules, bullets, the code bar. |
| `--uvalib-slide-accent-text` | `#232d4b` | (slides.css) Kickers (navy theme #ffb370). |
| `--uvalib-slide-link` | `#232d4b` | (slides.css) Links (navy theme #91d8f2). |
| `--uvalib-slides-letterbox` | `#0b1020` | (slides.css) Around the 16:9 slide. |
| `--uva-color-surface-raised` |  | Dark-mode role token: the dialogs' background (else #fff). |
| `--uva-color-text` |  | Dark-mode role token: the dialogs' text. |
| `--uva-color-link` |  | Dark-mode role token: links in the dialogs and reader bar. |
| `--uva-color-focus` |  | Dark-mode role token: focus ring in the dialogs and reader bar. |

### `<uvalib-tabs>`

Tabs, as on library.virginia.edu: a row of buttons over one visible panel. Each panel is a child with `data-tab="Events"` (and an `id` when the tab should be linkable). Or put `<button slot="tab">` elements first and one panel element after each; the button text is the label and those buttons are hidden, because the component draws the real tabs. The selected panel stays visible across the upgrade. With `base.css`, later `data-tab` panels stay hidden before the element upgrades, and space is reserved for the tab row so the first panel does not jump. The tab row wraps on a narrow screen. Arrow keys, Home and End move between tabs. Selection follows the arrow unless `activation="manual"`, in which case Enter or Space selects the focused tab. `selected` is the panel id (a label or a 0-based index also selects). It reflects the panel id. `url-param` writes that id into the query string, or into the hash when the page is a hash route (`#/stories?tab=events`). `url-param="hash"` uses the hash itself (`#events`) and leaves a hash route (`#/…`) alone.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `selected` | `string` | `''` | The selected tab. A panel id, the tab label, or a 0-based index. Reflects the panel id once the tabs have been read. Empty selects the first tab. |
| `activation` | `string` | `''` | `manual`: arrow keys move focus and Enter or Space selects. Anything else, including empty, selects as the arrow moves. |
| `url-param` | `string` | `''` | Name of the query parameter that stores the selected panel id, so the tab is linkable and Back restores it. `hash` stores it in the hash (`#panel-id`) instead. Empty does not touch the URL. |
| `label` | `string` | `''` | Accessible name of the tab list. Empty uses “Tabs”. |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### Slots

| Slot | Description |
|---|---|
| (default) | The panels. Each element with `data-tab` is a panel, or each element that is not a `slot="tab"` button. |
| `tab` | A `<button>` whose text labels the panel that follows. Hidden once the tabs are drawn. |

#### Events

| Event | Description |
|---|---|
| `change` | The selected tab changed after the first render, including a script setting `selected` and the Back button. `detail` is `{ id, label, index }` (`id` is the panel id, `index` from 0). Not fired on the first render. Bubbles and is composed. |
| `uvalib-analytics-event` | For `<site-analytics>`: a click or arrow-key selection, `['uvalib-tabs', 'change', '<tab label>']`. The label is cut to 100 characters. Not fired on the first render, when `selected` is set from script, or when Back or the hash restores a tab. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uva-color-button-bg` |  | Dark-mode role token: unselected tab background (else `--uva-blue-alt-base`). |
| `--uva-color-button-text` |  | Text on an unselected tab (else #fff). |
| `--uva-color-button-hover-bg` |  | Dark-mode role token: unselected tab hover (else `--uva-blue-alt-dark`). |
| `--uva-color-accent-bg` |  | Dark-mode role token: selected tab background (else `--uva-brand-blue`). |
| `--uva-color-on-accent` |  | Selected tab text and the selected underline (else #fff). |
| `--uva-color-focus` |  | Dark-mode role token: focus outline (else `--uva-brand-orange`). |
| `--uva-blue-alt-base` | `#007BAC` | Unselected tab when `--uva-color-button-bg` is unset. |
| `--uva-blue-alt-dark` | `#005679` | Unselected hover when `--uva-color-button-hover-bg` is unset. |
| `--uva-brand-blue` | `#232D4B` | Selected tab when `--uva-color-accent-bg` is unset. |
| `--uva-brand-orange` | `#E57200` | Focus outline when `--uva-color-focus` is unset. |

### `<uvalib-tag-list>`

A labelled list of keywords or subjects that wraps: each tag a link (for example a search for that term) or plain text. Link tags are outlined pills in the link colour; plain tags are filled chips (the card chip's colours), so a link never looks like a label. Every tag and the toggle are at least 2rem (34px) tall and wide, 0.5rem apart. Give the tags as children: `<a href>` for a link, any other element (`<span>`) for plain text. A child's `lang` and `dir` are kept, and so is inline markup inside it (`em`, `cite`, `abbr`, `bdi`, a `span lang`…), copied element by element (never parsed as HTML). Or set `href-template` (with `{tag}`, replaced by the URL-encoded text) to make every tag without its own href a link; a blank href counts as none. Apps can set the `items` property (`{ label, href?, lang?, dir? }`) instead; it wins over the children. Children with no text are skipped with one warning. Or wrap base.css's CSS-only list, the no-JavaScript form that frames without the components show as is: a `<ul class="uvalib-tag-list" role="list">` child is read as its items, each `<li>` its `<a class="uvalib-tag" href>` or `<span class="uvalib-tag">` (or, holding anything else, the `<li>` itself as a plain tag). Once defined, the element draws its own copy and the list is not shown. `label` names the list (shown above it, or visually hidden with `hide-label`); without one a console warning is logged. `limit` shows that many tags and a “Show all N” button (`aria-expanded`, `aria-controls`), which reveals the rest in place and keeps focus. Pages can style the list while every tag is shown with `:state(expanded)`. Analytics never sends a tag's text (record tags can be user-submitted or machine-made), and by default not the label either, which a template may fill from a record: the name is the list's place among the tag lists on the page, `list N`. Add `track-label` when the label is fixed text the page author wrote (“Subjects”), to send it instead.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `label` | `string` | `''` | The list's name: shown above the tags (and, with `track-label`, the analytics name). |
| `hide-label` | `boolean` | `false` | Hide the label visually; it still names the list. |
| `track-label` | `boolean` | `false` | Send the label as the analytics name. Only for fixed text the page author wrote, never a label filled from a record. Without it the name is `list N`. |
| `limit` | `number \| undefined` |  | Show this many tags and a “Show all N” button. Zero or empty shows every tag. |
| `href-template` | `string` | `''` | Href for tags without their own, with `{tag}` where the URL-encoded text goes, for example `/search?q={tag}`. Empty: such tags are plain text. |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### CSS states

| State | Description |
|---|---|
| `:state(expanded)` | Show all was pressed: every tag is shown (the toggle's `aria-expanded="true"`). |

#### Events

| Event | Description |
|---|---|
| `uvalib-analytics-event` | For `<site-analytics>`: a primary-button click on a tag link, `['uvalib-tag-list', 'tag-click', '<name>', <n>]` (n from 1, the tag's place in the list), and the toggle, `['uvalib-tag-list', 'show-all'\|'show-fewer', '<name>']`. The name is `list N` (N from 1, the list's place among the tag lists in its document or shadow root), or with `track-label` the list's `label`; never the tag text or URL. Bubbles and is composed. |
| `uvalib-tag-list-navigate` | A plain click on a tag link: `detail` is `{ href, tag, index }` (index from 0). Cancel it (`preventDefault()`) to route in the app; the click's default is then prevented. Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uva-blue-alt-300` | `#BFE7F7` | Plain tag background (the card chip's). |
| `--uva-blue-alt-dark` | `#005679` | Plain tag text. |
| `--uva-color-link` |  | Dark-mode role token: link tag text (else `--uva-brand-blue`). |
| `--uva-color-control-border` |  | Dark-mode role token: link tag outline (else `--uva-grey`). |
| `--uva-color-text` |  | Dark-mode role token: the label (else `--uva-grey-darkest`). |
| `--uva-color-focus` |  | Dark-mode role token: focus ring (else `--uva-brand-orange`). |

### `<uvalib-time-slots>`

A booking availability grid: rows are spaces, equipment or appointment types, columns the day's time slots, each slot free, unknown, taken or not available (outside opening hours, over the person's limits), in words as well as by look. The visitor chooses a run of consecutive free slots on one row, from the rules' minimum to their maximum length; the element reports it in `change` (item id, start, end) and the app confirms the booking. Data comes in as properties (`items`, `rules`); the element makes no requests. Times are shown in America/New_York. Choosing: activate (click, Enter or Space) a free slot to start there (at the minimum length), then a later slot on the same row to set the end; any other slot starts again. Shift with Left or Right (or Shift+click) moves the end; Escape or the Clear button clears. The status line under the grid says what is selected, and why a slot cannot be. Keyboard: the grid is one tab stop (an ARIA data grid with a roving tabindex). Arrow keys move between slots and rows, Home and End to the row's first and last slot, Ctrl+Home and Ctrl+End to the grid's, Page Up and Page Down to the previous and next day. Days: slots are grouped by their New York date and one day is shown (`date`, by default the first). With more than one day, or `request-days`, Previous day and Next day buttons appear. With `request-days`, moving to a day the data does not have fires `uvalib-time-slots-day` with `available: false`: set `loading`, then `items` with that day's slots. Narrow (the element under 36rem wide, a container query, or `view="list"`): a compact list, each row's name above its free times as 44px buttons, with each run of unavailable slots as one line in words (`9am to 11am: taken`). `view="grid"` keeps the grid at any width.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `date` | `string` | `''` | The day shown, `YYYY-MM-DD` in New York. Default: the first day in the data. |
| `label` | `string` | `'Availability'` | The grid's name, before the day (default `Availability`). |
| `item-label` | `string` | `'Space'` | The header of the row-name column (default `Space`). |
| `view` | `'auto' \| 'grid' \| 'list' \| 'summary'` | `'auto'` | `auto` (default: list under 36rem of the element's width), `grid`, `list` or `summary` for several days. |
| `readonly` | `boolean` | `false` | Browse without choosing times. In list view, contiguous free times are grouped. |
| `compact` | `boolean` | `false` | Hide the Eastern Time note and booking hint when the host supplies that context. |
| `request-days` | `boolean` | `false` | Previous day and Next day are always on; a day without data fires `uvalib-time-slots-day`. |
| `review-action` | `boolean` | `false` | Offer a Review selection button for a valid selection on the displayed day. |
| `loading` | `boolean` | `false` | The app is loading slots: the grid is busy and says “Loading times…”. |
| `heading-level` | `number \| undefined` |  | `aria-level` (1–6) of the day heading. Default: one below the heading before the element, or 2. |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### CSS parts

| Part | Description |
|---|---|
| `grid` | The table (`role="grid"`). |
| `slot` | Each slot cell. |
| `status` | The status line under the grid. |

#### Events

| Event | Description |
|---|---|
| `uvalib-time-slots-review` | Explicit Review selection activation. Detail is `{ selection }` for the current valid range. Bubbles and is composed. The host handles review and booking. |
| `change` | The visitor changed the selection (chose, moved the end, cleared). `detail` is `{ selection }`: `{ itemId, start, end, minutes }` (ISO 8601 with New York's offset) or null. Not fired when the app sets `selection` or `items`. Bubbles and is composed. |
| `uvalib-time-slots-before-day` | Before day navigation, with the proposed `{ date, direction, available }`. Cancel synchronously to keep the current grid and focus while loading. Set items and date on success. Bubbles and is composed. |
| `uvalib-time-slots-day` | The visitor moved to another day (the buttons, Page Up or Page Down). `detail` is `{ date, direction, available }` (`available` false: the data has no slots for it, so supply them). Bubbles and is composed. |
| `uvalib-availability-select` | Summary drill-down request with `{ itemId, date }`. Bubbles, composed and cancelable. The host opens the day. |
| `uvalib-analytics-event` | For `<site-analytics>`: `['uvalib-time-slots', 'select', 'grid' \| 'list', <minutes>]` a second after the visitor's last change to a selection, `['uvalib-time-slots', 'clear']` when they clear it, and `['uvalib-time-slots', 'day-change', 'next' \| 'previous']`. Never an item's name or id, a reason or a time. Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uvalib-time-slots-item-width` | `9rem` | The item column's width in the grid view. |
| `--uvalib-time-slots-min-height` | `0` | Height held before the element upgrades (base.css). |
| `--uva-color-table-border` |  | Dark-mode role token: cell borders (else `--uva-color-border`, #dadada). |
| `--uva-color-surface-raised` |  | Dark-mode role token: free slots and buttons (else #fff). |
| `--uva-color-track` |  | Dark-mode role token: taken slots (else #e5e7eb). |
| `--uva-color-accent-bg` |  | Dark-mode role token: selected slots (else `--uva-brand-blue`). |
| `--uva-color-on-accent` |  | Dark-mode role token: the selected slots' mark (else #fff). |
| `--uva-color-text-muted` |  | Dark-mode role token: marks, notes and the unavailable runs (else #4b5563). |
| `--uva-color-link` |  | Dark-mode role token: heading and day buttons (else `--uva-brand-blue`). |
| `--uva-color-focus` |  | Dark-mode role token: focus ring (else `--uva-brand-orange`). |

### `<uvalib-tree>`

A tree view for hierarchical records, first of all archival finding aids (collection, series, box, folder), as the WAI-ARIA APG treeview: one tab stop, arrow keys to move, open and close, type-ahead. Each node shows a label, dates, a detail (a container, an extent), badges (Digitized, Restricted) and, optionally, a link; levels open and close with the caret, in the look of `<uvalib-contents>`'s nested list. Only open branches are drawn, so a tree of thousands of nodes stays fast. Give the nodes as data (`nodes`: `{ id, label, dates?, detail?, badges?, href?, children?, hasChildren?, expanded?, checkable? }`), or as a nested `<ul>` child: each `<li>`'s first `<a href>` (or its text) is the label, `data-id`, `data-dates`, `data-detail`, `data-badges` (`Digitized; Restricted`), `data-has-children`, `data-expanded` and `data-checkable="false"` the rest, a nested list its children. Without JavaScript the list is shown as it is. Replacing `nodes` keeps what is open, checked and focused for the ids that are still there. Children on demand: a node with `hasChildren` and no `children` fires `uvalib-tree-load` when it is opened. The app calls `detail.supply(children or a promise)` (or later `setChildren(id, children)`); meanwhile the node shows a loading line and the change is announced. A rejected promise (or `setLoadError(id, message)`) closes the node, shows the error after its label and announces it; opening it again retries. Cancel the event to keep the node closed. The component never fetches. A node with `href` is an ordinary link: the tree item is the `<a>` itself (the APG navigation treeview), so Enter and a click follow it, and Ctrl/Cmd-click, the context menu and the status bar work as for any link; its description says "Link". Opening and closing stay on the arrow keys and the caret, so they never conflict. Enter on a node without a link (and a click on it) opens or closes a parent; in checkbox mode, it checks a leaf. Every activation fires `uvalib-tree-activate` first: cancel it to route in an app (an MCP App asks its host to open the link) instead of the default. `checkboxes`: each node (but those with `checkable: false`) has a checkbox, for building a reading-room request list. Space (or the box, or a click on a leaf's text) checks it; the tree is multi-selectable with `aria-checked` on its items, a polite count ("3 items selected", `noun`/`singular`) and Clear selection button sit above it, and a closed parent says how many are checked inside. Checks do not cascade: a request names containers at the level the app makes checkable, and children loaded on demand cannot be counted before they load, so a parent never claims (or shows mixed) a selection the app could not send. `selected` (ids, settable; ids not loaded yet are kept) and `selectedNodes` give it. Keys: Up/Down move, Home/End go to the first/last, Right opens a parent or moves to its first child, Left closes it or moves to the parent, `*` opens the siblings whose children are loaded, typing a letter or two moves to the next node starting with them, Enter activates, Space checks (checkbox mode) or opens/closes. `current` marks the record being viewed (`aria-current`, a bar and bold text), opens its parents and is where Tab enters the tree.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `label` | `string` | `'Collection contents'` | The tree's accessible name. |
| `checkboxes` | `boolean` | `false` | Checkbox mode: nodes can be checked for a request list. |
| `current` | `string \| undefined` |  | The id of the node being viewed: marked current, its parents opened, focused first. |
| `noun` | `string` | `'items'` | The selected count's noun, plural and singular: "3 items selected". |
| `singular` | `string` | `'item'` |  |
| `selected-label` | `string` | `'selected'` | The word after the count ("selected"), also in a closed parent's "2 selected". |
| `clear-label` | `string` | `'Clear selection'` |  |
| `loading-label` | `string` | `'Loading…'` |  |
| `loaded-label` | `string` | `'Loaded'` |  |
| `error-label` | `string` | `'Couldn’t load the contents. Open it again to retry.'` |  |
| `empty-label` | `string` | `'Nothing to show.'` |  |
| `link-label` | `string` | `'Link'` | The description of a node that is a link. |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### CSS parts

| Part | Description |
|---|---|
| `tree` | The `role="tree"` list. |
| `row` | A tree item's row (the `<a>` or `<div>` with `role="treeitem"`). |
| `group` | A nested list of children. |
| `caret` | The caret that opens and closes a parent. |
| `checkbox` | A checkbox (checkbox mode). |
| `label` | A node's label. |
| `badge` | A badge. |
| `count` | The selected count (checkbox mode). |
| `clear` | The Clear selection button (checkbox mode). |

#### Events

| Event | Description |
|---|---|
| `type` |  |
| `uvalib-tree-toggle` | A visitor opened or closed a node: `detail` is `{ id, node, expanded }`. Bubbles and is composed. |
| `uvalib-tree-load` | A node with `hasChildren` and no `children` is opening: `detail` is `{ id, node, supply }`; call `supply(children \| promise)` (or `setChildren()` later). Cancelable (it then stays closed). Bubbles and is composed. |
| `uvalib-tree-activate` | Enter on a node, or a plain click on it: `detail` is `{ id, node, href }`. Cancelable: the link is not followed (nor a parent opened, nor a leaf checked). Bubbles and is composed. |
| `uvalib-tree-selection-change` | Checkbox mode, a visitor checked, unchecked or cleared: `detail` is `{ selected, id?, checked }`. Bubbles and is composed. |
| `uvalib-analytics-event` | For `<site-analytics>`: `['uvalib-tree', 'expand' \| 'collapse' \| 'link-click' \| 'check' \| 'uncheck', 'level <N>', <N>]`, `['uvalib-tree', 'expand-all', 'level <N>', <N>]` (`*`), `['uvalib-tree', 'clear']`, and `['uvalib-tree', 'error', 'children-load']` once; never labels, ids or URLs, and nothing for changes made from script. Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uva-color-text` |  | Dark-mode role token: text (else `--uva-grey-darkest`, #2b2b2b). |
| `--uva-color-text-muted` |  | Dark-mode role token: dates, detail and loading text (else #4b5563, 7.5:1 on white). |
| `--uva-color-utility-link` |  | Dark-mode role token: link labels (else `--uva-blue-alt-dark`, #005679). |
| `--uva-color-link` |  | Dark-mode role token: the caret, the current node's bar and the Clear button (else `--uva-brand-blue`). |
| `--uva-color-current` |  | Dark-mode role token: the nested levels' bar (else `--uva-brand-orange`). |
| `--uva-color-border` |  | Dark-mode role token: dividers between top-level nodes (else #dadada). |
| `--uva-color-surface-hover` |  | Dark-mode role token: a hovered row (else #f1f1f1). |
| `--uva-color-control-border` |  | Dark-mode role token: checkbox edge (else #808080). |
| `--uva-color-surface-raised` |  | Dark-mode role token: checkbox background (else #fff). |
| `--uva-color-button-bg` |  | Dark-mode role token: a checked box (else `--uva-blue-alt`, #007bac). |
| `--uva-color-button-text` |  | Dark-mode role token: the check mark (else #fff). |
| `--uva-color-track` |  | Dark-mode role token: a plain badge (else #e5e7eb). |
| `--uva-color-focus` |  | Dark-mode role token: focus ring (else `--uva-brand-orange`). |

### `<website-section>`

The library website's first pages (pages, people, libraries, news) matching `query`, from Drupal's search index, with its excerpt (the matched words marked). The index sends no CORS headers, so this section works on library.virginia.edu (or wherever `BentoBox.endpoints.website` points to a same-origin copy) only.

#### Attributes

| Attribute | Type | Default | Description |
|---|---|---|---|
| `query` | `string` | `''` | The search text. Empty: nothing is fetched and the section is `empty`. |
| `limit` | `number` | `5` | How many results to show (at most). |
| `no-result-describe` | `string` | `'No results found.'` | The message shown when nothing is found. |
| `heading-level` | `number \| undefined` |  | The level of the section's heading, 1 to 6. Unset (the default), it is one below the nearest heading before the element in the page, or 3 when there is none. `<bento-box>` sets it one below its own heading. |
| `no-shadow-dom` | `boolean` | `false` |  |
| `no-style` | `boolean` | `false` |  |

#### Events

| Event | Description |
|---|---|
| `bento-state` | Whenever `state` changes (bubbles, composed); `<bento-box>` listens to announce "Results updated" once every section has settled. |
| `uvalib-analytics-search` | For `<site-analytics>`: once per settled search (results or none, not an error): the query, the section's `analyticsName` as category and its total when known. Bubbles and is composed. |
| `uvalib-analytics-event` | For `<site-analytics>`: `['bento-box', 'result-click', <section>, <1-based position>]` or `['bento-box', 'see-all-click', <section>]`; `['bento-box', 'retry', <section>]` for its Retry button; `['bento-box', 'error', 'section-load: <section>']` once when its results cannot be loaded; never titles or URLs. Bubbles and is composed. |

#### CSS custom properties

| Property | Default | Description |
|---|---|---|
| `--uva-color-text` |  | Dark-mode role token: text (else #2b2b2b). |
| `--uva-color-link` |  | Dark-mode role token: titles, links and buttons (else `--uva-brand-blue`). |
| `--uva-color-border` |  | Dark-mode role token: the block's border and entry rules (else #dadada). |
| `--uva-color-surface-raised` |  | Dark-mode role token: background (else #fff). |
| `--uva-color-surface-hover` |  | Dark-mode role token: the header band (else #dadada). |
| `--uva-color-focus` |  | Dark-mode role token: focus ring (else `--uva-brand-orange`). |

<!-- prettier-ignore-end -->
<!-- components:end -->

## Development

- `pnpm install`
- `pnpm test` builds first (`pnpm build`, then the playground site with `--base /dist-site/`), then runs the Node tests and the browser tests (headless Chromium).
- `pnpm test:node` runs the Node tests alone; it needs a prior `pnpm build`.
- `pnpm test:browser` runs the browser tests alone; it needs a prior `pnpm build` and `pnpm build:site --base /dist-site/`.
- `pnpm test:browser:all` runs the browser tests in Chromium, Firefox and WebKit (Safari's engine), each in parallel. `UVALIB_BROWSERS` picks engines for any of these commands (`firefox`, `webkit`, `chromium,webkit` or `all`; Chromium by default). Install the other engines once with `pnpm exec playwright install firefox webkit`. Pull requests and pushes to `main` test in Chromium only; the npm release and a nightly run on `main` (`.github/workflows/nightly.yml`) test in all three. A test that differs by engine adapts to it (test/helpers/engine.ts: in WebKit, as in Safari's default settings, Tab skips buttons and links, so tests press Option+Tab there); the few that can't run in an engine skip there with the reason in the code.
- **Retries (release and nightly only).** `UVALIB_TEST_RETRIES=1` runs a failing test once more: browser tests through mocha's `retries` (`web-test-runner.config.mjs`), and the Node tests that drive browsers (`test/mcp-app*.test.mjs`, `test/testing.test.mjs`) through `test/helpers/retry.mjs` (node:test has no retries of its own). Only the npm release and the nightly run set it, against one-off timing failures on GitHub's runners; local runs, pull requests and pushes to `main` stay strict (no retries). A test that fails twice still fails the job. A test that passed only on its retry is flaky and is never hidden: the run's log has `[uvalib-retry] passed on retry 1: …` under its file (a failed attempt's error is logged too, for Node tests), `reports/*.json` mark it `retried`, and the step after the tests (`node scripts/report/retries.mjs`) lists every one in the job's summary and as a warning on the run's page. Fix it, or open an issue, before it fails a release twice. Run it locally the same way: `UVALIB_TEST_RETRIES=1 pnpm test:browser:all`, then `node scripts/report/retries.mjs`.
- **A page that hangs (release and nightly only).** A retry can't help when a page stops answering mid-test (WebKit has frozen in `presets.test.ts` a few times on GitHub): Mocha's own timeout never fires, and web-test-runner gives up on the file after its time limit (`testsFinishTimeout`: 10 minutes, or 5 per engine with more than two; `UVALIB_FILE_TIMEOUT` in ms overrides it). The reporter then writes `reports/hung.json` and logs `[uvalib-hung] <file> (<engine>) stopped answering; the last test it started: "…"`. Files that call `reportProgress()` (`test/helpers/progress.ts`; `presets.test.ts` does) tell the server each test as it starts, which is how that test is known. The workflows run `pnpm test || node scripts/rerun-hung.mjs`: if hung files were the only failures, they're run once more in the engines that hung, their results replace the hung ones in `reports/browser.json`, and a warning on the run names them; anything else failing keeps the job failed.
- `pnpm build` builds the npm output (`dist/`, which also regenerates this README's component section and the skill's `reference/components.md`) and the CDN output (`dist-cdn/`).
- `pnpm lint` runs ESLint and Prettier.

### Dependency and release checks

Use Node 24 and the pnpm version in `package.json` for development. Run `pnpm install --frozen-lockfile` to reproduce CI. The [dependency workflow](.github/workflows/dependencies.yml) runs on dependency and audit-policy changes in pull requests and pushes to main, every Monday at 09:23 UTC, and on demand. It uses read-only repository access, disables install scripts and checks process launching on Windows and Linux.

| Local command                            | Scope                            | Failure threshold                                     |
| ---------------------------------------- | -------------------------------- | ----------------------------------------------------- |
| `node scripts/dependency-audit.mjs prod` | Production graph                 | Any advisory, without exceptions                      |
| `node scripts/dependency-audit.mjs full` | Production and development graph | High or critical. Review lower severities in the log. |

The two checks run independently. Exit code 1 means a blocking finding or an expired exception. Code 2 means the audit could not be verified. Check the registry, network and pnpm output, then rerun. Code 3 means the policy configuration needs correction. For the underlying reports run `pnpm audit --prod --json` and `pnpm audit --json`. Counts can include multiple versions of the same package.

Library web components maintainers triage failures. Update the nearest compatible parent dependency first and verify both reports, lint and tests. If a tooling fix must wait, request review of an entry in [audit-exceptions.json](.github/audit-exceptions.json) with the exact GitHub advisory ID (`id`), `package`, installed `version`, accountable `owner`, `reason` including exposure and mitigation, and `expires` (YYYY-MM-DD). Exceptions expire at the start of that UTC date, even if the dependency has disappeared. Remove resolved entries. The production check always runs separately.

The #120 refresh cleared the reported development findings without overrides or exceptions. Lighthouse CI 0.18 removed the legacy download and temporary-file chains. The updated ESLint and test tooling resolve cross-spawn 7.1.2, minimatch 11 and patched ws 7 and 8. The published runtime dependency ranges are unchanged. Registry checks cover known advisories in the lockfile. They do not assess code reachability or separately installed tools.

Dependabot proposes weekly GitHub Actions updates. Review each full commit SHA against the upstream release and check its version comment and requested permissions. The npm environment and tag checks still gate publication. Only the npm publish job and Pages deployment jobs can request an OIDC token. Validate workflow edits with `actionlint` and, from a clean main checkout synced with origin, use `pnpm release minor --dry-run` to inspect the local plan without publishing.

### Quality checks

Three automated checks guard accessibility, best practice and performance. The first two run in `pnpm test`; Lighthouse is slower and runs on its own (`pnpm lhci`, the `lighthouse` job in the `CI` workflow on pull requests, and the `Pages` workflow on `main`). The results of the last build of `main` are in the [test report](#test-results).

- **axe, at every impact level, at least as strict as Lighthouse.** `expectNoAxeViolations` (`test/helpers/axe.ts`) fails on minor, moderate, serious and critical violations, so best-practice rules such as `heading-order`, `region` and the landmark rules count. It runs every axe rule and also turns on the ones Lighthouse's accessibility audit enables that a default axe run leaves off (`target-size`, `identical-links-same-purpose`, `table-fake-caption`, `td-has-header`), so a component that passes here cannot lose Lighthouse accessibility points to axe. Sites built with the components get the same setup for Playwright in the skill's [accessibility testing guide](skills/uvalib-web-components/reference/accessibility-testing.md). Every visual component is audited in shadow and light DOM, and in the states people use: menus and groups open (the header Menu popover at 390px, `site-main-nav` at 1280px and 390px), `uvalib-filter` expanded with a scope pressed and a box checked, `uvalib-date-range` with the sliders on one year and dates typed, the hours elements loading, loaded and failing, and `events-section` loading, loaded, empty and failing, on its own and in home-page markup in light and dark. Full-page tests use `expectNoPageAxeViolations`, which audits the whole document so the rules that only match `<html>` (`landmark-one-main`, `page-has-heading-one`) run too; it gives the test runner's bare page a `<title>` and `lang` first, and disables no rule. Tests never reach the network: `test/helpers/*-intercept.mjs` route the alerts, hours, events and main-nav hosts to fixtures.
- **Page budgets.** CI checks gzip bytes and request counts against `test/scenario-budgets.json`, counting a shared file once per page. See [page measurements](docs/page-delivery.md), [package sizes](docs/package-sizes.md) and [Lit update profiles](docs/lit-updates.md).
- **Bundle-size budgets.** `test/size-budget.test.mjs` gzips (level 9) every entry in `dist-cdn/manifest.json` together with every chunk it imports, statically or with `import()` (site-page's lazy site-footer), each counted once, and fails if one exceeds its budget in `test/size-budgets.json` (about 12% over the sizes below). The entries in `SPLIT` (`scripts/bundle-sizes.mjs`) are budgeted in two parts, the first load and what only `import()` reaches (`<entry> lazy`): `uvalib-slides.js` (its 3D stage) and `uvalib-floorplan.js` (its routing: 55,250 B first, 3,582 B lazy, against 57,751 B all up front in 1.27.0). `node scripts/bundle-sizes.mjs` prints today's sizes against the budgets. When a change has to grow a bundle, raise its budget in the same PR and say why.

  | Entry                     | gzip (bytes) | Budget |
  | ------------------------- | -----------: | -----: |
  | `site-page.js`            |       30,082 | 33,700 |
  | `site-header.js`          |       19,463 | 21,800 |
  | `site-main-nav.js`        |       14,795 | 16,600 |
  | `site-footer.js`          |       15,017 | 16,900 |
  | `site-analytics.js`       |        9,676 | 10,900 |
  | `site-style.js`           |        9,580 | 10,800 |
  | `uvalib-filter.js`        |       12,150 | 13,700 |
  | `uvalib-date-range.js`    |       10,623 | 11,900 |
  | `site-hours-section.js`   |       14,699 | 16,500 |
  | `library-weekly-hours.js` |       14,524 | 16,300 |
  | `library-hours-setup.js`  |       15,128 | 17,000 |
  | `events-section.js`       |       14,513 | 15,700 |

  The three hours entries grew by about 250–410 bytes with `events-section`: the fetch retry loop and the New York date helpers they share with it moved into their own chunks (`src/data/`), whose module wrappers cost a little more than the code inlined.

  | `tokens.css` | 592 | 670 |
  | `base.css` | 226 | 260 |

- **Lighthouse CI** (`pnpm lhci`, `@lhci/cli`, settings and assertions in `lighthouserc.json`). The playground's previews run in a cross-origin sandbox, so `scripts/lhci.mjs` writes each example in `site/src/presets.ts` as a plain page into a temporary folder, next to a copy of the site build's `cdn/` (the local `dist-cdn`) and `data/`, serves it from localhost, compressed as the CDN serves it, and audits it with Playwright's Chromium (Lighthouse's default mobile emulation, three runs per page, about 10 minutes). Assertions use each metric's median over the three runs, since a single run's CLS depends on when the page's first paint lands. Each page must score 1.0 for accessibility, at least 0.95 for best practices and for performance, with CLS at most 0.05 and TBT at most 200 ms. Nothing reaches the network: Typekit and the alerts CDN are blocked (site-page treats both as optional, so the pages fall back to the system font stack and show no alerts, and their font swap is not measured); the header logo and LibCal are answered locally (a same-size stand-in logo through `root-link-domain`, and every library open 8am–10pm), with the library website and LibCal also blocked as a backstop. LibCal's events are stubbed the same way on the events example (18 upcoming events, one a day from tomorrow, one over two days), so the cards render as they do live. `pnpm lhci` builds first; reports are left in `.lighthouseci/`. `LHCI_ONLY=floorplan-app-answer,search-facets pnpm lhci` audits just those examples (by preset id).
- `pnpm floorplans:sync` regenerates the library floor plans (`src/data/libmaps/<library>.json`, each floor's drawing in `src/data/libmaps/<library>/<floor>.json`, and the generated entries `src/floorplans/<library>.ts` (all in one), `src/floorplans/<library>/directory.ts` and `src/floorplans/<library>/<floor>.ts`, `index.json`, and the report [docs/floorplans-data.md](docs/floorplans-data.md), all committed; builds and releases never call LibCal) from LibCal LibMaps: the public maps (`/maps`, each library's building map, its floor maps, each floor's drawing from LibCal's CDN and its hotspots, from the page's `associationsByShapeId`, and the info box of each “other” and holdings hotspot) joined with the LibCal API 1.1 (`/libmaps/locations`, `/libmaps/stacks/{location}`, `/libmaps/collections`, `/libmaps/places`, and the Spaces API's names, capacities and categories). Joins: floor ↔ API zone by name, stack ↔ holdings hotspot by name within the floor, space ↔ hotspot by LibCal id; whatever does not join is printed and kept in the data's `unmatched`. The API credentials come from AWS Secrets Manager (`aws secretsmanager get-secret-value`, secret `LIBCAL_SECRET_ID`, default `library-mcp/staging/libcal`, JSON `client_id` and `client_secret`; sign in to the AWS CLI first), or else from a git-ignored `.env.libcal` (`LIBCAL_CLIENT_ID=…`, `LIBCAL_CLIENT_SECRET=…`); the values are never printed, logged or written. Requests go one at a time, 400 ms apart, and LibCal's answers are cached in the git-ignored `.cache/libmaps/` for re-runs (`--refresh` ignores the cache, `--offline` uses only the cache). `pnpm floorplans:sync --check` reads LibCal afresh, writes nothing, and exits 1 when the committed data differs (2 when the sync itself fails): for a scheduled job, not the release. The sync refuses to write data that fails validation, removes the drawings of floors LibCal no longer has (`--check` lists them), and a new library gets its entries (then add their size budgets in `test/size-budgets.json`). The drawings are slimmed as they are written (whole drawing units for walls and rooms, half units for small curved shapes such as outlined lettering, a tenth for hotspots and anything scaled; values an element would inherit left out, neighbours' shared values grouped, attributes in single quotes so the JSON needs no escapes); checked against the unslimmed drawings rendered side by side, under 0.12% of pixels differ, all on the edges of hairlines. Then, losslessly (issue #96): neighbouring shapes of one presentation whose painted areas cannot meet (or opaque strokes with no fill, or rects of one opaque colour, which overlap safely) become one path, a rect inside another of the same colour goes, a lone shape is written as a path when that is shorter, a curve whose control points lie on its chord is that line, each command is relative or absolute, whichever is shorter, and path data repeats no command letter it need not; checked the same way against the previous drawings, at most 0.021% of pixels differ, on hairline edges (6–24% smaller). The shipped directories leave out what only the sync and its report read: a stack LibCal lists twice; `libcal.name` where it repeats `name` or the shape id; LibCal ids the component never reads (a hotspot's `stackIds`, a space's `categoryId`, `location` and `locationId`, a floor's `zoneIds` and `svgUrl`, the library's `locationId` and `spaceLocationIds`); the report keeps all of it. Nothing shown to people is shortened. Review the diff (the drawings are one JSON string each; the printed summary says what changed) and commit it. Fixture tests (`test/libmaps-sync.test.mjs`, on saved LibCal pages in `test/fixtures/libmaps/`) fail when LibCal's markup changes, and the committed-data tests fail when an item not joined is not a known gap (add it to `scripts/libmaps/known-gaps.json` with its fix) or a label in `scripts/libmaps/labels.json` names no hotspot. `labels.json`'s `$libraries` section sets, per library, `askAt` (the location id of the desk the sentences send people to when the plans can't place a call number: today each library's main Service and information desk, Shannon's on the fourth floor, Clemons' on its main level) and `shortNames` (a floor's name for sentences, where the one made from its label reads wrong). LibCal's hotspot ids change when a map is redrawn: then the sync, and `--check`, fail (exit 2) naming the `askAt` to fix, as they do for a `shortNames` floor that is gone.
- `pnpm sync:main-nav` regenerates the bundled main navigation (`src/components/site-main-nav/main-nav-data.ts`) from the desktop "Main navigation" menu of the live library.virginia.edu home page. `node scripts/sync-main-nav.mjs saved.html` reads a saved page instead. It exits non-zero, writing nothing, if the menu's structure is not found or has fewer than 2 groups or 6 links. Commit the result.
- `pnpm start` runs the Vite dev server for the playground site (`site/`) and the demos (`demo/`), rooted at the repo: open `/site/` for the examples page, or `/demo/` for the demo pages. In dev, `cdn/<tag>.js` is served straight from `src/components/`, so edits show up on reload; `cdn/tokens.css` and `base.css` come from `dist-cdn/` (run `pnpm build` first).
- Previews run on the playground-elements sandbox at unpkg.com (never self-hosted: share links run untrusted code), which needs internet access. Locally, that public origin has to load the components from `http://localhost`; Vite's localhost-only CORS policy and Chrome's local network protections block this, so the components may not render in previews under `pnpm start` or `vite preview`. The editors, plain HTML previews and share links still work. Components render in previews on GitHub Pages, which serves `cdn/` with `Access-Control-Allow-Origin: *`.
- `pnpm build:site` builds the playground site into `dist-site/` for GitHub Pages (base `/reusable-web-library/`). It needs a prior `pnpm build`, and copies `dist-cdn/` to `dist-site/cdn/`. Serve it locally with `npx vite preview -c vite.site.config.ts`.
- The playground deploys from `.github/workflows/pages.yml` on every push to `main` (and on manual dispatch): install, test, `pnpm build && pnpm build:site`, then upload and deploy to GitHub Pages.

## Releasing

From a clean, up-to-date `main`:

```sh
pnpm release <patch|minor|major> --dry-run   # runs the lint/test/build checks, prints the plan; commits, tags and pushes nothing
pnpm release <patch|minor|major>             # lint, test, build, bump, tag vX.Y.Z, push
```

The first release must be `pnpm release major` (0.0.0 → 1.0.0).

Pull requests to `main` run `.github/workflows/ci.yml` in GitHub Actions (install, lint, test, Lighthouse) with a read-only token and no secrets. Pushes to `main` are tested and audited with Lighthouse by `.github/workflows/pages.yml`, which publishes the examples site with the [test report](#test-results) twice: as soon as the tests pass, then again with the Lighthouse results. A Lighthouse failure fails the run but still publishes, so the report shows what is over budget; a newer push cancels an older run. The CI workflow's Lighthouse job can also be started by hand (Actions → CI → Run workflow).

One `v*` tag starts two independent releases. Each can be re-run on its own, and no npm token is stored anywhere:

- **npm:** `.github/workflows/release-npm.yml` (GitHub Actions) publishes `@uvalib/web-components` with npm Trusted Publishing (OIDC), with no secrets. It has two jobs. `verify` has a read-only token and no publish identity: it checks that the tag is `vX.Y.Z`, that its commit is the checked-out commit and is on `main`, and that it matches `package.json`, then installs with `--ignore-scripts` and runs lint and tests. `publish` waits for `verify`, runs in the `npm` GitHub environment with `id-token: write`, repeats the tag checks, installs a pinned npm, installs with `--ignore-scripts`, builds, and runs `npm publish --access public` (provenance is automatic for a public repo). A version already on npm is skipped. To re-run it, use "Re-run jobs" on the tag's workflow run; after GitHub's 30-day retention, push a new patch tag instead. There is no manual trigger.
- **CDN:** an AWS CodePipeline defined in the UVA Library's `terraform-infrastructure` repo (`aws_cicd/pipelines/reusable-web-library/`) runs `pipeline/buildspec-release.yml`:
  - It takes the release tag from the checked-out commit (exactly one `vX.Y.Z` tag), and refuses to publish unless that commit is on `main` and the tag matches `package.json`.
  - After lint and tests it uploads to the CDN: `vX.Y.Z/` (immutable, create-only) and the `vX/` major alias (synced without `--delete`, so hashed chunks from earlier releases stay available to cached entry files), then invalidates `/web-components/vX/*`. The alias is updated and invalidated only when the release is the highest `X.*.*` version present. It never writes the legacy `latest/` or `cdn-v*` prefixes.
  - Its IAM role is tightly scoped on the CDN bucket (list, read and write `web-components/v*` keys only) and explicitly denied the escalation paths the shared pipeline policy would otherwise grant (Secrets Manager, all of SSM, ECR, ECS, CodeCommit, CodeBuild, Terraform state, other pipelines' artifacts). It holds no npm credential.

One-time setup for the repo owner:

1. Apply `aws_cicd/pipelines/reusable-web-library/` in `terraform-infrastructure`, and make sure the GitHub connection's app installation includes this repository.
2. A GitHub tag ruleset restricts creating, updating and deleting `v*` tags, since pushing one releases. _Configured 2026-11-13:_ ruleset "release tags (v*)". Only the repository admin role and org owners can bypass it.
3. A GitHub environment `npm` (Settings > Environments) is required, not optional. _Configured 2026-11-13:_
   - Deployment branches and tags: "Selected", with a single **tag** rule `v*` and no branch rules.
   - Required reviewers: dougchestnut, mikedurbin, nestorw. Self-review is allowed. Administrator bypass is disabled, so every npm release needs one of them to approve.

   Why: npm's trusted publisher checks the repository, workflow filename and environment, but not the ref. The workflow that runs is the tag's own copy, so a write-access user could otherwise push a branch with a modified `release-npm.yml` and publish from it. The environment's tag rule, the reviewers and the tag ruleset are the real controls. The ancestry check inside the workflow catches mistakes, not a malicious maintainer.

4. GitHub Pages uses source "GitHub Actions" (Settings > Pages), so `.github/workflows/pages.yml` can deploy the playground. _Configured._
5. Bootstrap npm for 1.0.0 (below).

### First npm release (1.0.0 bootstrap)

A trusted publisher can only be added from an existing package's settings page, so 1.0.0 needs one manual publish:

1. `pnpm release major` pushes `v1.0.0`. The CDN release runs. The npm workflow's `publish` job waits for environment approval: **reject** it, because no trusted publisher exists yet and 1.0.0 is published by hand.
2. A maintainer publishes 1.0.0 from a clean checkout of the tag, in an interactive `npm login` session with 2FA and no token: `pnpm install --frozen-lockfile --ignore-scripts && pnpm lint && pnpm test && npm publish --access public`. (`pnpm test` builds, which `npm publish` needs.)
3. On npmjs.com, open the package's Settings > Trusted publishing and add a GitHub Actions publisher: organization `uvalib`, repository `reusable-web-library`, workflow `release-npm.yml`, environment `npm`, and allow direct `npm publish`.
4. Set publishing access to "Require two-factor authentication and disallow tokens".

npm expires a new trusted-publisher configuration that has not completed a successful publish within 2 days, and an expired one cannot be used or edited. Re-running the workflow on `v1.0.0` would not help: it skips, because 1.0.0 is already published, so nothing validates the configuration. Plan to ship the next release (for example 1.0.1) within 2 days of step 3. If it has expired, delete the configuration, add it again, and publish within 2 days. `package.json` `repository.url` is `git+https://github.com/uvalib/reusable-web-library.git`, which is npm's normal form and matches the repository as npm requires.

## Migration

Moving from the old `/web-components/latest/` and `cdn-v*` URLs or the old `@uvalib/<pkg>` npm names: see [docs/migration.md](docs/migration.md). Switching library.virginia.edu: the page-by-page table in [Switching library.virginia.edu](skills/uvalib-web-components/reference/migration.md#switching-libraryvirginiaedu).
