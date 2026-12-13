# Inside an MCP App (sandboxed frames)

An MCP App is a view an AI assistant shows in the conversation: one HTML file in a sandboxed iframe (often without `allow-same-origin`, so `localStorage` throws), under a CSP such as `default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:`, 320 to 700px wide, its height set by the host to the content, light or dark as the host says. Build Library Apps with `@uvalib/web-components` from npm; do not copy its styles or write look-alike components.

## Checklist

1. **Bundle into one file.** Copy `examples/mcp-app/vite.config.mjs` from the repository (Vite, a ~40-line inline plugin, no new dependency): it inlines the module script and the CSS and fails the build when a lazy chunk is left over. Import the stylesheets in the entry script:

   ```js
   import '@uvalib/web-components/tokens.css';
   import '@uvalib/web-components/base.css';
   import '@uvalib/web-components/uvalib-card.js'; // each element you use
   import { setColorScheme } from '@uvalib/web-components/base.js';
   ```

   Never load the CDN (`unpkg.internal.lib.virginia.edu`) at run time, and never add the Adobe Fonts kit: text is set in `UVA Franklin Fallback` (a `local()` face in `tokens.css` and `base.css`), which is what must render.

2. **No page chrome.** Do not use `<site-page>`, `<site-header>`, `<site-footer>` or `<site-analytics>` in an App: they load Adobe Fonts, the alerts script, Matomo and the dark-mode logo from other hosts. Use the content components (cards, pager, chips, filter, metadata, citation, dialog, tags, results count) and the `base.css` classes (buttons, badges, messages, tables, toolbar).

3. **Root attributes.** `<html lang="en" data-uva-embedded data-uva-color-scheme="system">`. `data-uva-embedded` drops `body { min-height: 100vh }` (a content-sized frame could otherwise never shrink) and holds `--uvalib-embedded-dialog-min-height` (default 32rem) on the body while a `<uvalib-dialog>`, `<uvalib-filter-drawer>` panel or `<uvalib-lightbox>` viewer in the document is open, so the host grows the frame to show the modal; an open `<uvalib-combobox>` list adds `--uvalib-embedded-popup-room` (19rem) below the content and is capped at 18rem (not 60vh). Keep these elements in the document, not inside another shadow root.

4. **The host's theme.** Call `setColorScheme(theme)` whenever the host gives it; it maps `'light'` and `'dark'`, and anything else (`undefined`, `'system'`) follows `prefers-color-scheme`. It stores nothing. With `@modelcontextprotocol/ext-apps`:

   ```js
   app.onhostcontextchanged = (ctx) => {
     if ('theme' in ctx) setColorScheme(ctx.theme);
   };
   await app.connect();
   setColorScheme(app.getHostContext()?.theme);
   ```

   Your own CSS reads the `--uva-color-*` role tokens with light fallbacks, as for dark mode on a site.

5. **Data in, events out.** The hours, events and alerts elements take the upstream JSON as `data` and then never fetch. Put `no-fetch` in the HTML so they wait (loading) for the tool result:

   | Element                  | `data`                                                                                                                |
   | ------------------------ | --------------------------------------------------------------------------------------------------------------------- |
   | `<library-weekly-hours>` | `{ libraries, hours }`: the library website's JSON:API library list (or `LibraryInfo[]`), LibCal's hours answer       |
   | `<site-hours-section>`   | the same, with today in `hours`                                                                                       |
   | `<events-section>`       | LibCal's events answer `{ events }` (or the array); `limit` applies, `category`/`query` do not (filter on the server) |
   | `<site-alerts>`          | `alerts.json` `{ alerts, regional }` (or an array of alerts); every non-`inactive` regional alert shows               |
   - `error` (hours, events): the error state; its Retry fires `uvalib-data-request` `{ reason: 'retry' }`.
   - `uvalib-data-request` `{ reason: 'range', from, to, library? }`: another week (weekly hours) or today (site hours) is not in the data. Call the server tool and set `data` again. Always catch a failure (a throw, or a result with `isError`) and set `error = true` on `e.target`, or the week stays loading until `<library-weekly-hours>` gives up by itself after 30 seconds:

     ```js
     const latest = new WeakMap(); // per element: an older answer (it paged on) is dropped
     document.addEventListener('uvalib-data-request', async (e) => {
       const el = e.target;
       latest.set(el, e.detail);
       let result;
       try {
         result = await app.callServerTool({ name: 'library_hours', arguments: e.detail });
       } catch {
         result = { isError: true };
       }
       if (latest.get(el) !== e.detail) return;
       if (result.isError || !result.structuredContent?.hours) {
         el.error = true; // its Retry fires uvalib-data-request again
         return;
       }
       el.error = false;
       el.data = result.structuredContent.hours;
     });
     ```

   - `<bento-box>` is not for Apps (it uses the page URL and submits to Virgo): show results as `<uvalib-card>`s.

6. **Narrow frames.** Everything above reflows at 320px. Wrap `<library-weekly-hours>` in `<div class="uvalib-table-scroll" role="region" tabindex="0" aria-labelledby="…">` (its week is wider than 320px), and every wide `base.css` table the same way. Give `<main>` your own inline padding.

7. **Links and navigation.** Links stay links, but the frame may not navigate: cancel `uvalib-card-navigate` / `uvalib-pager-navigate` and call `app.openLink({ url: e.detail.href })`. Images must be `data:` URLs under the CSP.

8. **Superseded views.** Each tool call mounts a new view and older ones stay live. When a newer view of the same tool appears (the build-mcp-app skill detects it with a `BroadcastChannel` and a sequence number), set `inert` on the old view's root (`document.querySelector('main').inert = true`), show a note outside it ("A newer version of this view is further down"), and guard your own `sendMessage` / `callServerTool` calls with `if (view.inert) return` (again after each `await`). A `BroadcastChannel` reaches only views of the same origin: in an opaque-origin frame (`sandbox` without `allow-same-origin`) it hears nothing, so let the server refuse a stale view's final action too. Do this for every view with `<uvalib-confirm>`, `<uvalib-time-slots>`, `<uvalib-tree checkboxes>` or selectable cards: under `inert` they take no clicks, keys or focus and fire nothing, and `<uvalib-confirm>` also ignores a scripted `click()` and stays silent if `state` is still set.

9. **Events to App messages.** Selection changes (`uvalib-selection-change`, `uvalib-tree-selection-change`, `<uvalib-time-slots>` `change`) → `app.updateModelContext` (silent context, no chat message) with the view's whole current choice: each call replaces the last. A final action (`uvalib-confirm`) → `app.callServerTool`, then set `state` to `done`, `failed` (a result with `isError`: have the tool return it only when nothing was done) or `unknown` (the call threw: it may have gone through), and `app.sendMessage` when the conversation should go on. Data requests (`uvalib-data-request`, `uvalib-time-slots-day` with `available: false`, `uvalib-tree-load`) → `app.callServerTool` on an app-only helper tool (`_meta.ui.visibility: ['app']`), with `try`/`catch` (`error = true`, `loading = false`, a rejected `supply` promise). Links (`uvalib-navigate`, see the uvalib-navigate section where your version has it; `uvalib-card-navigate`, `uvalib-pager-navigate`, `uvalib-tree-activate` when it has an `href`) → `preventDefault()` and `app.openLink({ url: e.detail.href })`.

10. **`<uvalib-confirm>` is not for a plain yes or no.** Ask that with MCP elicitation (no UI; where the host supports it); use the panel for a rich review (what, where, when, for whom, rules) and a visible outcome.

11. **Size, one view per tool, payload.** `new App(info, caps, { autoResize: true })` so the frame follows the content; keep the view within `hostContext.containerDimensions` (`height`/`maxHeight`, `width`/`maxWidth`), and for the connector directory at most 500px tall inline with no nested vertical scrolling (page with `<uvalib-pager mode="load-more">`); pad the view's root (not `<body>`: base.css uses its padding for an open combobox list) by `hostContext.safeAreaInsets`, in the same single `onhostcontextchanged` handler as the theme. One tool, one focused view (the server side is in the build-mcp-app skill). Hosts cap a tool result (about 150,000 characters in claude.ai and Desktop, about 25,000 tokens in Claude Code; over it `JSON.parse` fails): send `LibraryInfo[]` with only the libraries shown and hours for the week shown (or the simple hours shape where your version has it), not the raw JSON:API list or many weeks of LibCal; fetch more with `callServerTool`.

## Verify

- Load the built file in a sandboxed 320px iframe served with the CSP above: no request beyond the document, no `securitypolicyviolation`, every element defined, `document.fonts` shows `UVA Franklin Fallback` loaded and no `franklin-gothic-urw` face (the repository's `test/mcp-app.test.mjs` does this with Playwright).
- Body height the same in a 200px and a 4000px frame; no sideways scroll at 320px.
- axe in light and dark (`setColorScheme('dark')`), keyboard through every control and the dialog, as in [accessibility-testing.md](accessibility-testing.md).
