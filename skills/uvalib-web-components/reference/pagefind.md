# Static-site search with Pagefind

Await `element.ready` for the UI. If the URL contains filters, allow up to ten seconds for the checkboxes before the component applies the latest URL. Read `ready` again after reconnecting. Test Back and Forward while the index loads. See [runtime policies](security-and-privacy.md).

## Private collections in an existing site

For sensitive collections use `analytics-count-only query-param=""` and omit `filter-params` and `filter-flags`. For no component reporting use `no-analytics` with the same URL controls. Page views can still include query strings already present in the URL. Treat script origins as deployment configuration. The document root accepts `data-uvalib-pagefind-origins="self"` or a space-separated list of exact origins, including every merged index. Strict Trusted Types requires a compatible preloaded UI. Pagefind 1.5.2's stock renderer uses HTML string assignments.

Set `data-uvalib-pagefind-origins="self"` on the existing document root before startup. Load `pagefind.css` and `uvalib-pagefind-search.js` as shown below. Keep the site's own landmarks. Put this element inside the existing main content.

```html
<uvalib-pagefind-search
  bundle-path="/pagefind/"
  analytics-count-only
  query-param=""
></uvalib-pagefind-search>
```

Count-only applies to search and filter activity. Fixed error codes can still be reported. Check the analytics destination with synthetic queries, including a failed search.

## General search with shareable URL state

The full page below enables URL syncing. Omit its filter options and use the settings above for private collections.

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
