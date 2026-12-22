# Facets, dialogs and filtering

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

## Chips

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

## Combobox

A person, place or subject picker, or any text field that suggests values as you type, is one `<uvalib-combobox>` (`uvalib-combobox.js`), never a hand-built ARIA combobox or a bare `<datalist>` restyled with `.uvalib-input`.

- `label` (required) is the visible label; `description` a hint read with the field; `name` makes it a form field (it submits the chosen suggestion's `value`, else the typed text, and resets with the form). `required` and `must-choose` (only a suggestion is valid) validate like an input.
- Suggestions: the `items` property (`[{ value, label?, description?, disabled? }]` or strings; 16,000 is fine, `max-results` caps what is shown), `<option>` children (in a `<datalist>` or directly), or `src="/api/people?q={q}"` (debounced, stale requests aborted; `transform` maps a response that is not an array). Matching ignores case and accents.
- Listen for `change` (`detail: { value, item }`, the committed text and the chosen object or null) and `select` (`detail: { item }`). Free text is kept unless the visitor chooses. Set `selected` or `value` to show a value; that fires nothing.
- Keys follow the APG example (Down/Up open and move, Enter chooses without submitting, Escape closes then clears); do not add your own key handlers. It announces the count itself and has its own clear button.
- For no-JavaScript visitors, put `<input name list aria-label>` and its `<datalist>` inside: base.css shows the label and the field before the script runs.
- It reports `select` (the label and position) and `clear` to analytics itself, never what was typed: do not add your own tracking.

## List filter

A field that narrows a long list already on the page (a collection's texts, a directory, a table of databases) is one `<uvalib-list-filter>` (`uvalib-list-filter.js`), never your own `input` listener that toggles `hidden`.

- `for="list-id"` names the list: its children are the items (`ul`/`ol`, a `dl` of `div` rows, a card grid; a `<table>`'s body rows). Or `selector` for the items. Put the words to match in `data-filter-text` on each item when its text is not enough (title, author, date); otherwise its text is used. Every typed word must match, in any order, ignoring case and accents.
- `label` (default "Filter"; `hide-label` when a heading says it), `placeholder`, `noun`/`singular` ("Showing 12 of 473 texts"). It has its own 44px Clear button, Escape, a polite count announced after typing settles, and a "No texts match …" message: do not add your own live region or empty-state text.
- Headed groups: wrap each heading and its list in an element with `data-filter-group` and use `selector` for the items; empty groups hide.
- `query-param` (bare: `?filter=`) keeps the filter in the URL. `results-count="id"` drives a `<uvalib-results-count total="473" noun="texts">` placed elsewhere instead of its own count.
- Listen for `uvalib-list-filter-change` (`detail: { query, shown, total }`). After changing an item's text in script call `refresh()`.
- With `base.css` linked nothing moves when it upgrades, and the whole list shows without the script. It reports `filter` (the match count) and `clear` itself, never the typed text.

## Show more

A long list or table on the page shown as its first few items and a "Show all 24 sign-ins" button (an activity log, connections, holdings) is one `<uvalib-show-more>` around your own `<ul>`, `<ol>` or `<table>` (`uvalib-show-more.js`), never your own script that toggles items or a CSS `nth-child` trick.

- `<uvalib-show-more limit="5" noun="sign-ins"><ul>…</ul></uvalib-show-more>`. The items are the `<li>` children, or a table's body rows (all `<tbody>`s; the header stays). With `limit` + 1 items or fewer there is no button. `noun` is plural.
- It only sets `hidden` (strict CSP is fine) and every item shows without JavaScript; keep the list's styles your own. Items the page hid are not counted. Never wrap a list that `<uvalib-list-filter>` also filters (both set `hidden`). The button has `aria-expanded`/`aria-controls`, moves focus to the first new item and back on Show fewer, and announces "Showing all 24 sign-ins" itself: do not add a live region, focus code or a second toggle.
- A server that renders only the short list: `href="?activity=all" total="212"` makes the button a plain link, and a child `<a data-show-more-fallback href="?activity=all">` is the no-JavaScript link it hides. `expanded` (reflected) starts it open. Items added or removed later are recounted.
- Listen for `uvalib-show-more-toggle` (`detail: { expanded }`). It reports `show-all`/`show-fewer` with the item count itself, never the noun or the items.
- Items hide when the script runs, so load it early (a module script in the `<head>`) to keep content below from moving.

## Results toolbar, badges and tags

For a results list of your own (a collection, a Virgo-like listing, a photo archive), use these instead of hand-made pills, counts and spinners. Classes are in `base.css`; the two elements load from `uvalib-tag-list.js` and `uvalib-results-count.js`.

- Badges: `.uvalib-badge` (neutral) with `--category` (the card chip), `--count` (on media, inside `.uvalib-media`; several in `.uvalib-media__badges`), `--status` plus `--success` / `--warning` / `--danger` / `--info`, `--new`, and `--body` for body size. A status badge always says its state in words; an icon in it gets `aria-hidden="true"`. Inside `<uvalib-card>` use its `badge` and `chip` slots instead.
- Catalog records (Virgo, an MCP App's item view): import `catalog.js` (CDN `…/web-components/v1/catalog.js`, npm `@uvalib/web-components/catalog.js`; not in the package root), never hand-written name or title clean-up. `uniqueAuthors(record)` lists each person once (`authors`, then the joined `author` field; inverted and direct order, dates and trailing punctuation compared, different dates kept apart), `extraCredits(record)` is the statement of responsibility only when it adds a name (show it as “Credits”), `tidyTitle(title)` drops MARC's ` :` spacing and trailing ` /`, and `availabilityStatus({ availability, status, library, location })` gives `{ state, tone, label, className }` for the badge (`uvalib-badge--on-shelf`, `--online`, `--reading-room`, `--unavailable`): set `className`, and `label` with `textContent` (the words are the state); no badge when `label` is empty. A “Checked out” location makes a physical copy unavailable, but never an item the record says is online. Virgo's bare “Request” is labelled “By Request”, or “Checked out” when the location says so. Where an item is: `floorplanFor({ library, location, callNumber })` (one item's holding) gives `{ slug, collection, callNumber, floor }` for `<uvalib-floorplan>` (`library`/`floorplans/<slug>.js`, `call-number-collection`, `call-number`, `floor`), or `null` when no plan shows it (Law, Health Sciences, Darden, Ivy, “By Request”, “Internet materials”, a location in another library): never pass a Virgo record's call number to the floorplan without it, since a call number alone puts Music's `ML410` or Fine Arts' `N6537` on Shannon's third floor. The answer in words: `answerSentence(directory, detail)` (the floorplan's own sentence for any call-number status, or `{ locationId }`), and `floorPhrase(floor)` (“the fourth floor”). Plans: Shannon (Alderman) `shannon`, Clemons, Brown Science and Engineering `brown`, Fine Arts `fine-arts`, Music, Special Collections `harrison-small`. Only Shannon's stacks have ranges, so `callNumber` is `''` elsewhere and for Shannon's rooms (Weinstein Room, Balcony); its collections (Graphic Novels, Graphic Novels Oversize, Government Documents, Current Periodicals, Reference, UVA, Local, and Virginia History Reference, Tibetan Stacks, Staff Picks, New Books) come from Virgo's location, and the general stacks are `''` (not “Stacks”). The table is in the README's “Catalog records”.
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
