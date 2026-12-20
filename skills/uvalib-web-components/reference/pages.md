# Page examples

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

More complete pages (host-CSS `no-shadow-dom`, page with a sidebar and its own `<main>`, vendor header, analytics) are in [reference/snippets.md](snippets.md).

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
