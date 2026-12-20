# Cards, paging, contents, citations and record details

For dense results, set `compact` on the grid to tighten its gaps and the padding inside cards, or on an individual card. Text size and checkbox targets stay the same. Measure the rendered content before choosing how many results to show in a short frame. Set `card.hidden` to remove its list item and gap while retaining its position and selection. After rendering more results call `pager.loaded()` with the grid linked by `for`, or pass the first new card. Focus moves to its checkbox or title link, including in shadow DOM.

Use `<uvalib-card href="/record/1" new-tab>` for a title link that opens in a new tab. The notice belongs to the link alone. A selectable card's checkbox still reads “Select” followed by the title. Without a safe link the attribute has no effect.

For an inline file, set `citation.risText` to raw RIS text. It takes precedence over `ris-href` and creates a UTF-8 download named `citation.ris`. In an MCP App, `connectMcpApp` routes the file to the host. Keep `ris-href` for ordinary web URLs. It still rejects `data:` and `javascript:`.

For on-demand citations, keep all formats in the array. Give the initial format content or load it explicitly. A visitor choosing another format emits `uvalib-citation-format`. While a format is unloaded, loading, unavailable or in error, the radio group stays available, the status is announced politely and Copy citation is hidden. Replace the array to update a format. Omit `state` when supplying the result.

Use `{ format: 'APA', state: 'unavailable' }` when the record has no APA citation. The component announces “No APA citation is available.” once in its own status region. Leave that announcement to the component. Reserve `error` for a failed lookup.

- Cards and paging: a collection or photo is a `<uvalib-card>` (`uvalib-card.js`), inside `<uvalib-card-grid>` (`uvalib-card-grid.js`) when there are several. `href` makes the heading the one link for the whole card: never wrap the card in an `<a>`, and do not put another link, button or other control inside a clickable card. The heading needs an accessible name, or the link is hidden. A card with no `href` may contain its own links, including an `actions` slot row (“Read the story”, “Photos (132)”). Do not put that row in a clickable card: the card link covers it, and the component warns. `media-shape="circle"` draws a person or avatar as a circle and keeps the image alt; the count badge still sits on it. An image needs a real alt, or `alt=""` when the heading already names it. Previous/next sections, numbered pages, or `mode="load-more"` (a Load more button and “Showing N of M”, or “Showing N” with no `total`; with an unknown total add `has-more` and remove it, or set `hasMore = false`, after the last page) are one `<uvalib-pager>` (`uvalib-pager.js`); a second pager on the same page needs its own `label`. base.css holds the pager's space from its attributes before it upgrades: write the titles into `prev-label`/`next-label` in the HTML, and `has-more="false"` on a last Load more page. Load more fires `load-more` (`detail: { page }`, the next page). Call `loaded(firstNew)`, or set `for` to the list id and call `loaded()`, so focus moves to the new item. `<uvalib-tabs>` (`uvalib-tabs.js`) is a tab set: each child with `data-tab` is a panel, or pair `<button slot="tab">` with panels. Arrow keys move, Home and End jump, and `activation="manual"` waits for Enter or Space. `url-param` (or `url-param="hash"`) makes the selected tab linkable and Back restores it. In a single-page app, listen for `uvalib-card-navigate` and `uvalib-pager-navigate` and call `preventDefault()` to route in place. To let visitors choose several results (to cite, ask about or request), set `selectable` on `<uvalib-card-grid>` (or on a card): each card gets a real labelled checkbox (“Select <title>”) and its title becomes an ordinary link, never the whole card; give each card an `item-id`; the grid shows “N selected” with Clear selection and fires `uvalib-selection-change` (`detail.selected`, the ids); `selectedIds` reads or sets it. For `.uvalib-result` rows put `<label class="uvalib-result__select"><input type="checkbox" aria-labelledby="…">` first in the row and show the count in `.uvalib-selection-bar` (a `__count` with `role="status"`).
- Sub-navigation and tables of contents: a `<uvalib-contents>` (from `uvalib-contents.js`) holding one `<ol>`/`<ul>` of `<li><a href>` entries, nested lists for sub-entries (plain text in an `<li>` for a group label), never a hand-built `<nav>` list or `<details>` for it. It is the `<nav>` landmark (named and headed by `label`, default "Contents"; set `heading-level` to fit the outline) and marks the current page (`aria-current="page"`) and in-page section (`"location"`, from the hash) itself: do not add `aria-current` by hand unless the route is not the URL, and then prefer `current="<url>"`. It collapses into a disclosure button at 64rem and below (`collapse-below`), closed until opened. In a sidebar add `sticky` (or, in a `.uvalib-sidebar-layout`, the layout's `--sticky`; never both). For a long document's table of contents without a build-time list, `headings-from="#article"` (with `levels="2-3"`, `min`) builds it from the headings and adds ids; a build-time list (children) is better where possible, since it works without JavaScript. Apps can set `items` (`[{ label, href?, children? }]`); with history routing, cancel `uvalib-contents-navigate` to route in place. For a very long contents (hundreds of sections, each a page), write only the entries near the current one (with their parents) and set `full-href` to the full contents and `total` (its entry count): the component draws "Full contents (243 sections)" after the list and tells screen readers the list is partial; never add that link as a last `<li>`. With the whole list in the page, `window="12"` shows the current entry and 12 either side (a Show all button without `full-href`).
- Record details: a `<uvalib-metadata>` (from `uvalib-metadata.js`) around a plain `<dl>` (`<dt>` label, `<dd>` values; lists such as subjects as a `<ul>` in the `<dd>`). Downloads are `<a href download data-size="184 KB">EPUB</a>`. For credit and rights use its attributes, not your own rows: `creator`, `organization`, `rights` (a rightsstatements.org or Creative Commons URL; it shows the short name), `rights-info` (`https://www.library.virginia.edu/policies/use-of-materials`) and `citation` or `citation-title` (the Special Collections citation "<title>, Albert and Shirley Small Special Collections Library, University of Virginia"), which adds a Copy citation button. A long list (30 participants) gets `list-limit="8"` (or `data-limit` on its `<dd>`), not your own Show more script. Do not add icons from rightsstatements.org or creativecommons.org. With `base.css` linked the page does not move when it upgrades, including `list-limit` (or `data-limit`) from 1 to 12; for a larger limit add the page rule from the README ("No jump on upgrade").
- Citations in several formats (a record's Cite dialog or a "Cite this item" block): a `<uvalib-citation>` (from `uvalib-citation.js`), never a hand-built tab set, select, copy script or toast. Give each format as `<blockquote data-format="MLA">…</blockquote>` (keep `<i>` for titles; nothing else is kept as markup), or set `citations` (`[{ format, text, html? }]`) in an app; never fetch HTML into it. It draws a "Citation format" radio group (not tabs), the selected citation as selectable text, a 44px Copy citation button (plain text plus HTML, so italics survive a paste) with a polite "MLA citation copied" status, and with `ris-href` a Download RIS link; more export links go in `slot="actions"`. `format` picks the default; `remember` keeps the visitor's last choice per site. In a dialog, add `hide-label` when the dialog's heading says "Cite this item". With `base.css` linked the page does not move when it upgrades. For one simple citation in a record's details, `<uvalib-metadata citation="…">` remains the right choice. It reports `format`, `copy` and `download` (the format name only) to analytics itself.
- A short value to copy (a call number, record ID, ISBN, permalink): `<uvalib-copy label="Copy call number">PR6029.R8 N63 1982</uvalib-copy>` (`uvalib-copy.js`), or in a record's details a `<uvalib-metadata>` row with `copy: true` (`items`) or `<dd data-copy>`; never a hand-built copy button, clipboard script or toast. `value` copies something other than the text shown (a permalink's full URL). Name the button for what it copies; in a narrow App frame add `short-label="Copy"` (visible text) and keep `label="Copy call number"` as the name and status (the short label must be part of the label, WCAG 2.5.3). It has a polite status that is always in the page ("Call number copied"), checks the frame's permissions policy before touching the clipboard (no console violation in an MCP App frame without `allow="clipboard-write"`), and otherwise selects the value and says "press Ctrl+C (Command+C on a Mac) to copy it". In an MCP App, request `_meta.ui.permissions.clipboardWrite`.
- Long pages (minutes, finding aids, transcriptions, long result lists): a `<uvalib-back-to-top>` (from `uvalib-back-to-top.js`) last in the content inside `<site-page>`, never a hand-built button and scroll script. It stays hidden (`visibility: hidden`, not a tab stop) until the top 400px (`offset`) scroll away, then floats in the bottom corner; activating it scrolls to the top (smooth unless reduced motion) and moves focus to the page's `<h1>` (or `target`, a selector), adding `tabindex="-1"`. The element keeps 4.75rem of space at the end and the button rests there at the bottom, so it never covers the last lines or the footer: do not add your own padding for it. `label` changes its text. `<site-page>` has no attribute for it. It reports `click` to analytics itself.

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
