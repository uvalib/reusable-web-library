---
name: uvalib-web-components
description: Build, migrate or test UVA Library pages, standalone components and MCP App views using @uvalib/web-components, site-page, uvalib-* tags or unpkg.internal.lib.virginia.edu. Covers CDN and npm integration, shadow and light DOM, theming and accessibility. Use the presentations skill for decks and the development skill for changes to the library itself.
---

# UVA Library web components

## Choose the integration first

1. Inspect the host template, package lock or CDN imports, rendering attributes and existing styles. Keep the deployed version and rendering mode unless the task requires a change. Check the installed skill version in `installed.json` when present. Confirm APIs against the site's pinned version.
2. Search the [playground](https://uvalib.github.io/reusable-web-library/) by task or tag. For embedded tools start with the [MCP App catalog](https://uvalib.github.io/reusable-web-library/#mcp). Use synthetic data in examples and share links.
3. Read the relevant guide below. Look up the specific tag heading in the generated [component reference](reference/components.md) for exact attributes, properties, events, slots, parts and tokens. Set structured data as properties after the element is defined. Avoid copying the full reference into context.
4. Prefer the existing component. Follow the Library design system and [Library site](https://www.library.virginia.edu/) for official chrome. Keep native semantic content, labels and useful fallbacks.

### Full website

Use one `site-page` for library chrome. It supplies the skip link, header, main and footer. Put the page content directly inside. Load `base.css` early unless the host owns global styles. For bundled apps import `@uvalib/web-components/site-page.js` and the corresponding stylesheet. For a native CDN page use the following starting point.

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

### Existing shell or standalone component

Keep the host landmarks and navigation. Import only the component entries needed. Preserve shadow DOM by default for components supporting it. Choose `no-shadow-dom` before connecting when host selectors must reach the content. Use `no-style` only when the host provides component styling. Check the specific tag for supported options. Use documented CSS custom properties and parts.

### MCP App

Read the [MCP integration guide](reference/mcp-apps.md) first. Bundle the required entries, styles and data into the sandboxed view. Omit site chrome, analytics and external requests. Use the host bridge for theme, actions and navigation. Include a usable response when the host declines or a request fails.

## Task guides

| Task                                                                                  | Read                                                                               |
| ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| CDN paths, npm entries, version pinning, deferred footer, updating an installed skill | [Installation and performance](reference/installation.md)                          |
| Replace old package names, latest or cdn-v paths                                      | [Migration](reference/migration.md)                                                |
| Header, navigation, alerts, styling modes, tokens, dark mode, sidebar and tables      | [Page chrome and rendering](reference/page-chrome.md)                              |
| Start from an existing layout, custom links, 11ty or a host stylesheet                | [Page examples](reference/pages.md) and [complete snippets](reference/snippets.md) |
| Script origins, Trusted Types, Matomo and private searches                            | [Security and privacy](reference/security-and-privacy.md)                          |
| Cards, paging, metadata, contents, citations and copy                                 | [Records](reference/records.md)                                                    |
| Search results, facets, dialogs, combobox, chips and lists                            | [Search and filters](reference/search-and-filters.md)                              |
| Static-site search, history and URL filters                                           | [Pagefind](reference/pagefind.md)                                                  |
| Decap CMS, edition.css, audio, QR codes, trees and deck handoff                       | [Publishing](reference/publishing.md)                                              |
| Library hours, event feeds, bento search, time slots, busy times and loans            | [Library services](reference/services.md)                                          |
| Galleries, lightboxes, image regions and Leaflet maps                                 | [Images and maps](reference/images.md)                                             |
| Room booking, busyness, call numbers and step-free directions                         | [Floorplans](reference/floorplans.md)                                              |
| Missing component or reproducible issue                                               | [Requests and reporting](reference/requests.md)                                    |

For slide decks use `uvalib-presentations`. For work on this package use `uvalib-web-components-development`. These are separately installable with `npx @uvalib/web-components install-skill --skill NAME`.

## Verify in the actual host

Aim for WCAG 2.2 AA. Run the [accessibility checks](reference/accessibility-testing.md) at desktop and narrow widths, including keyboard interaction, focus, open and error states, and a screen reader spot check. Confirm all used custom elements upgrade, resources load and no unexpected errors or private data appear in logs or requests.

- **Full page** — follow the [page checklist](reference/verification.md). Count landmarks across open shadow roots, check the skip link and verify any enabled navigation, theme switching and analytics.
- **Standalone** — exercise the component in the host's actual CSS and rendering mode. Verify fallback content, accessible names, focus return and the events the host consumes. Preserve existing landmarks.
- **MCP App** — test at 320px and desktop with host theme changes, no network, both success and refusal, and a keyboard-only path. Use the mock host checks in the MCP guide.

Report which configurations and checks ran, any failures and anything left unverified. Automated scores alone cannot establish accessibility.
