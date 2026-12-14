# Inside an MCP App (sandboxed frames)

An MCP App is a view an AI assistant shows in the conversation: one HTML file in a sandboxed iframe (often without `allow-same-origin`, so `localStorage` throws), under a CSP such as `default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:`, 320 to 700px wide, its height set by the host to the content, light or dark as the host says. Build Library Apps with `@uvalib/web-components` from npm; do not copy its styles or write look-alike components. This reference is the component side; for the server side (`registerAppTool` / `registerAppResource`, `RESOURCE_MIME_TYPE`, the `App` class, inlining the ext-apps bundle) use the `build-mcp-app` skill.

## Checklist

1. **Bundle into one file.** Copy `examples/mcp-app/vite.config.mjs` from the repository (Vite, a ~40-line inline plugin, no new dependency): it inlines the module script and the CSS and fails the build when a lazy chunk is left over. Import the stylesheets in the entry script:

   ```js
   import '@uvalib/web-components/mcp-app/jitless.js'; // FIRST: before the MCP Apps SDK (below)
   import '@uvalib/web-components/tokens.css';
   import '@uvalib/web-components/base.css';
   import '@uvalib/web-components/uvalib-card.js'; // each element you use
   import { connectMcpApp } from '@uvalib/web-components/mcp-app.js'; // point 4
   import { App } from '@modelcontextprotocol/ext-apps';
   ```

   **zod jitless before the SDK (issue #88).** The SDK validates with zod 4, which tries `new Function('')` while the SDK's modules load, before the `App` constructor turns that off: under the App's CSP that is a `securitypolicyviolation` (`script-src eval`) even though it is caught, so a no-violation test fails and hosts may log it. `@uvalib/web-components/mcp-app/jitless.js`, imported before the SDK and anything else that uses zod, sets zod's `jitless` (on `globalThis.__zod_globalConfig`, so it imports nothing; zod 4.6 as ext-apps 2.0 resolves it; an older zod 4 that keeps it in the module needs `import { config } from 'zod/v4'; config({ jitless: true })` in your own first module, resolving the same zod as the SDK) and warns if zod loaded first. The `sideEffects` pitfall: bundlers drop a bare `import './file.js'` when the package's `"sideEffects"` leaves the file out; this package lists `mcp-app/jitless.js`, but a module of your own must be listed in yours, or imported through a used binding (`import { JITLESS } from './zod-jitless.js'`). `connectMcpApp` warns only when zod is still not jitless when it runs (`allowUnsafeEval: true`); a missing or late `jitless.js` it cannot see (the constructor has set `jitless` by then), so assert `await host.violations()` is empty in a `fakeMcpHost` test (Chromium and Firefox report the attempt; WebKit blocks it silently).

   Never load the CDN (`unpkg.internal.lib.virginia.edu`) at run time, and never add the Adobe Fonts kit: text is set in `UVA Franklin Fallback` (a `local()` face in `tokens.css` and `base.css`), which is what must render.

2. **No page chrome.** Do not use `<site-page>`, `<site-header>`, `<site-footer>` or `<site-analytics>` in an App: they load Adobe Fonts, the alerts script, Matomo and the dark-mode logo from other hosts. Use the content components (cards, pager, chips, filter, metadata, citation, dialog, tags, results count) and the `base.css` classes (buttons, badges, messages, tables, toolbar). A catalog record's view uses `@uvalib/web-components/catalog.js` (`uniqueAuthors`, `extraCredits`, `tidyTitle`, `availabilityStatus` for the availability badge): pure functions, bundled like the rest. A floor plan view imports its library's data, `@uvalib/web-components/floorplans/<library>.js` (synced from LibCal, bundled: the App never calls LibCal; drawings sanitised, presentation attributes only), and passes live availability by LibCal space id from its own tool results.

3. **Root attributes.** `<html lang="en" data-uva-embedded data-uva-color-scheme="system">`. `data-uva-embedded` drops `body { min-height: 100vh }` (a content-sized frame could otherwise never shrink) and holds `--uvalib-embedded-dialog-min-height` (default 32rem) on the body while a `<uvalib-dialog>`, `<uvalib-filter-drawer>` panel or `<uvalib-lightbox>` viewer in the document is open, so the host grows the frame to show the modal; an open `<uvalib-combobox>` list adds `--uvalib-embedded-popup-room` (19rem) below the content and is capped at 18rem (not 60vh). Keep these elements in the document, not inside another shadow root.

4. **Wire the App with `connectMcpApp`** (`@uvalib/web-components/mcp-app.js`, npm only, where your version has it): one call that does what every App needs, taking the SDK's `App` (the package imports no SDK):

   ```js
   import { App } from '@modelcontextprotocol/ext-apps';
   import { connectMcpApp } from '@uvalib/web-components/mcp-app.js';

   const app = new App(
     { name: 'UVA Library: Item details', version: '1.0.0' },
     {},
     { autoResize: true },
   );
   app.ontoolresult = (result) => render(result.structuredContent); // handlers before connect
   const { disconnect, resetLinkStatus } = connectMcpApp(app, {
     ready: app.connect(),
     resetOnToolResult: true, // each tool result is a new view (issue #86)
   });
   ```

   It calls `setColorScheme('system')`, then `setColorScheme(theme)` with the host's first context (when `ready` resolves; without `ready`, call it after `await app.connect()`) and every change; writes `hostContext.safeAreaInsets` as `--uva-safe-area-top|right|bottom|left` (px) on `<html>` (`root` option); adds `data-uva-embedded` if missing; routes every `uvalib-navigate` (point 7); cancels any `javascript:` link click; and when the host refuses a link or a file, says so in a status region (`[data-uva-link-status]` in your markup, else one added at the end of `<body>`) — or calls `onLinkRefused({ kind, url, download, reason })` instead. `hostStyles: true` runs `applyHostStyles(ctx.styles)` (below) at first and on each styles or theme change, `'check-only'` the same with `{ colors: false }` (for `data-uva-transparent` without the host's colours); `onHostContext(ctx)` gets the whole context at first and on each change. `disconnect()` undoes it. When the App renders a new record, call `resetLinkStatus()` (where your version has it; or pass `resetOnToolResult: true` for every tool result): pending answers are dropped and the helper's message removed, so a late refusal of the last record's link never shows under the new one. The return value is `disconnect()` itself with `disconnect` and `resetLinkStatus` as properties. Without the helper: `setColorScheme(theme)` maps `'light'` and `'dark'`, and anything else follows `prefers-color-scheme`; it stores nothing.

   Your own CSS reads the `--uva-color-*` role tokens with light fallbacks, as for dark mode on a site.

   **The UVA look on a transparent page** (decided, issue #80; replaces #75's "keep the opaque background"): keep UVA's colours, accents and font (brand recognition, the library's design rules), and you may paint no background, as the connector directory asks (`build-mcp-app`'s directory checklist: `html, body { background: transparent }`, `<meta name="color-scheme" content="light dark">`, the host's tokens). Do it with the library, not your own `background: transparent`: put `data-uva-transparent` on `<html>` and call `applyHostStyles(ctx.styles)` with `setColorScheme` on connect and on every host-context change (`{ colors: false }` as a second argument to keep UVA's neutral colours too). The page is then transparent in each scheme only where UVA's text, muted text, links, the outline buttons' label and border blues at rest, hover and pressed (`--uva-color-button-bg`, `-button-hover-bg`, `-accent-bg`; 4.5:1, issue #85), focus ring, current marker and control borders (3:1) meet WCAG AA on each of the host's opaque `--color-background-primary`/`-secondary`/`-tertiary`; elsewhere (or with no host background in a cross-origin frame, or before the first call) base.css paints the opaque surface, with one console warning naming every failing pair; in light UVA's darker shades come first (focus ring and current marker #b35900; button blue #005679, hover #141e3c, so a cream `#f5f4ef` stays see-through). The result's `transparent` `{ light, dark }` and `opaque` (reasons) say what it decided. Audit with `strictAxe(page, { frame: 'iframe', backdrop: 'host' })` on light and dark test hosts, on each host background (`fakeMcpHost`'s `paint: 'styles'`, `surface`). Do not restyle components with the host's variables yourself. To also take the host's neutral colours, opt in with `applyHostStyles(ctx.styles)` from the same module, called with `setColorScheme` on connect and on every host-context change: it maps only the host's neutral colours (`--color-background-primary`/`-secondary` → surface, raised surface; `--color-text-primary`/`-secondary` → text, muted text; `--color-border-primary` → control borders; `--color-border-secondary` → decorative borders) onto the `--uva-color-*` role tokens, keeps UVA's links, focus ring, accents, buttons, alerts and font, and skips any host colour that would fail WCAG AA in that scheme (4.5:1 text, 3:1 control borders, UVA's kept links and focus on a host surface) with a console warning. `applyHostStyles()` with no argument reads the variables the SDK's `applyHostStyleVariables` already put on `<html>`; `applyHostStyles(null)` undoes it.

5. **Data in, events out.** The hours, events and alerts elements take the upstream JSON as `data` and then never fetch. Put `no-fetch` in the HTML so they wait (loading) for the tool result:

   | Element                  | `data`                                                                                                                |
   | ------------------------ | --------------------------------------------------------------------------------------------------------------------- |
   | `<library-weekly-hours>` | `{ libraries, hours }`: the library website's JSON:API library list (or `LibraryInfo[]`), LibCal's hours answer       |
   | `<site-hours-section>`   | the same, with today in `hours`                                                                                       |
   | `<events-section>`       | LibCal's events answer `{ events }` (or the array); `limit` applies, `category`/`query` do not (filter on the server) |
   | `<site-alerts>`          | `alerts.json` `{ alerts, regional }` (or an array of alerts); every non-`inactive` regional alert shows               |
   - The hours elements also take a simple, documented shape, for a server that returns its own records: `{ libraries: [{ id: 'clemons', name, url, parent?, shortName?, priority?, type?, hoursInfo?, days: [{ date: 'YYYY-MM-DD', status: 'open' | 'closed' | 'by appointment' | '24 hours', open: '07:00', close: '02:00', note? }] }] }` (`id` is the slug `library-slug` matches; dates in America/New_York; 24-hour times, a close at or before the open is after midnight; `ranges: [{ open, close }]` for several spans; leave `days` out for a library with no calendar). Same output and states; use absolute `url`s. See the README's MCP App section.
   - `error` (hours, events): the error state; its Retry fires `uvalib-data-request` `{ reason: 'retry' }`.
   - `uvalib-data-request` `{ reason: 'range', from, to, library? }`: another week (weekly hours) or today (site hours) is not in the data. Call the server tool, then answer with `e.target.supply(e.detail.request, { data })`, or `{ error: true }` on a failure (a throw, or a result with `isError`; otherwise the week stays loading until `<library-weekly-hours>` gives up by itself after 30 seconds). Never set `data`/`error` from a request's answer directly (issue #89): `supply` applies it only while the element still wants it (`isCurrent(request)`: not after the visitor paged on, or back to a week the data covers), so a slow answer never replaces the week shown. `request` is not enumerable (passing `e.detail` as the arguments sends no id; a spread drops it):

     ```js
     document.addEventListener('uvalib-data-request', async (e) => {
       const el = e.target;
       const { request, reason, from, to, library } = e.detail;
       let answer;
       try {
         const result = await app.callServerTool({
           name: 'library_hours',
           arguments: { reason, from, to, library },
         });
         const data = result.isError ? undefined : result.structuredContent?.hours;
         answer = data ? { data } : { error: true }; // the error state; its Retry asks again
       } catch {
         answer = { error: true };
       }
       el.supply(request, answer); // false: stale, ignored
     });
     ```

   - `<bento-box>` is not for Apps (it uses the page URL and submits to Virgo): show results as `<uvalib-card>`s.
   - `<uvalib-floorplan>` works offline inside sandboxed App frames (inline vector SVG, zero tile requests, responsive at 320px, supports `locate()`, `findCallNumber()`, `showDirections()`, `uvalib-navigate`, and `inert`). Under `<html data-uva-embedded>` it fetches nothing: pass `data` (its `src` is ignored) and give backdrops as `data:` PNG, JPEG, GIF or WebP images (any other backdrop is not drawn).

6. **Narrow frames.** Create the `App` with `{ autoResize: true }` (the frame's height follows the content, with `data-uva-embedded` above) and pad `<main>` by the safe-area insets (`padding: calc(1rem + var(--uva-safe-area-top, 0px)) …` with `connectMcpApp`). Everything above reflows at 320px. Wrap `<library-weekly-hours>` in `<div class="uvalib-table-scroll" role="region" tabindex="0" aria-labelledby="…">` (its week is wider than 320px), and every wide `base.css` table the same way. Give `<main>` your own inline padding.

7. **Links and navigation.** Links stay links, but the frame may not navigate. With `data-uva-embedded`, every link click fires one cancelable, bubbling, composed `uvalib-navigate` `{ href, download, source, relative? }` (`href` absolute; `download` the attribute or `null`; `source` the component's tag, or `null` for your own markup; `relative: true` when the href as written was relative). `connectMcpApp` routes them all: a file the App holds (`download` set, a `data:` URL) to `app.downloadFile`, an http(s) URL (pages, `target="_blank"`, files on a server) to `app.openLink`, nothing else (`mailto:`, the frame's own origin, a URL with a user name). A listener of your own on `document` runs first: cancel the event there to take a link over. Routing yourself, `downloadFile` takes an MCP embedded resource, not a name and content (issue #78); `downloadRequest(href, download)` from the same module builds it, reading `data:` URLs with parameters (`;charset=utf-8;base64`) and percent-encoded text:

   ```js
   // { contents: [{ type: 'resource', resource: { uri: 'file:///citation.ris', mimeType: 'text/plain', text } }] }
   // base64 data gives `blob` instead of `text`; the file name loses any folder part
   const { isError } = await app.downloadFile(downloadRequest(href, download));
   // on isError or a thrown request, say the file couldn't be saved; never show the data: URL
   ```

   The sandbox blocks `window.open()`, `<a target="_blank">` and `<a download>`: those links fire the event too.

   Relative links resolve against https://www.library.virginia.edu/, or `<html data-uva-link-base="https://…/">`: a component's (`/hours` and the hours elements' library and space links included) and, where your version has `relative`, your own markup's too (issue #79; in a frame the browser would resolve them against the sandbox's address, or the host's page in a `srcdoc` frame). Write absolute URLs for anything not on the library site. Cancel `uvalib-pager-navigate` (or a card's, breadcrumbs', contents' or tag list's event) only to route inside the App: then no `uvalib-navigate` fires for that click. In-page `#…` links, `javascript:` and `data-uvalib-dialog` openers fire nothing. Modified and middle clicks fire it too; `<uvalib-qr>`'s `download()` arrives as a `data:` link with `download` set. Images must be `data:` URLs under the CSP.

8. **Copying.** Use `<uvalib-copy>` or a `<uvalib-metadata>` row's `copy` (and `<uvalib-citation>`'s Copy citation), never a hand-written clipboard script. Ask the host for `_meta.ui.permissions.clipboardWrite` in the App resource; not every host supports it and a host may refuse it, so expect the fallback. The components check the frame's permissions policy first (no "Permissions policy violation" in Chromium's console), and when they cannot copy they select the value and say how to copy it with the keyboard, in a status that is always in the page. At 320px, where "Copy call number" beside a long call number wraps, give `<uvalib-copy short-label="Copy" label="Copy call number">`: the button shows "Copy", its accessible name and the status still say "call number" (label in name, WCAG 2.5.3).

9. **Superseded views.** Each tool call mounts a new view and older ones stay live. When a newer view of the same tool appears (the build-mcp-app skill detects it with a `BroadcastChannel` and a sequence number), set `inert` on the old view's root (`document.querySelector('main').inert = true`), show a note outside it ("A newer version of this view is further down"), and guard your own `sendMessage` / `callServerTool` calls with `if (view.inert) return` (again after each `await`). A `BroadcastChannel` reaches only views of the same origin: in an opaque-origin frame (`sandbox` without `allow-same-origin`) it hears nothing, so let the server refuse a stale view's final action too. Do this for every view with `<uvalib-confirm>`, `<uvalib-time-slots>`, `<uvalib-tree checkboxes>` or selectable cards: under `inert` they take no clicks, keys or focus and fire nothing, and `<uvalib-confirm>` also ignores a scripted `click()` and stays silent if `state` is still set.

10. **Events to App messages.** Selection changes (`uvalib-selection-change`, `uvalib-tree-selection-change`, `<uvalib-time-slots>` `change`) → `app.updateModelContext` (silent context, no chat message) with the view's whole current choice: each call replaces the last. A final action (`uvalib-confirm`) → `app.callServerTool`, then set `state` to `done`, `failed` (a result with `isError`: have the tool return it only when nothing was done) or `unknown` (the call threw: it may have gone through), and `app.sendMessage` when the conversation should go on. Data requests (`uvalib-data-request`, `uvalib-time-slots-day` with `available: false`, `uvalib-tree-load`) → `app.callServerTool` on an app-only helper tool (`_meta.ui.visibility: ['app']`), with `try`/`catch` (`supply(request, { error: true })`, `loading = false`, a rejected `supply` promise). Links (`uvalib-navigate`: `connectMcpApp` routes it; `uvalib-card-navigate`, `uvalib-pager-navigate`, `uvalib-tree-activate` when it has an `href`) → `preventDefault()` and `app.openLink({ url: e.detail.href })`.

11. **`<uvalib-confirm>` is not for a plain yes or no.** Ask that with MCP elicitation (no UI; where the host supports it); use the panel for a rich review (what, where, when, for whom, rules) and a visible outcome.

12. **Size, one view per tool, payload.** `new App(info, caps, { autoResize: true })` so the frame follows the content; keep the view within `hostContext.containerDimensions` (`height`/`maxHeight`, `width`/`maxWidth`), and for the connector directory at most 500px tall inline with no nested vertical scrolling (page with `<uvalib-pager mode="load-more">`); pad the view's root (not `<body>`: base.css uses its padding for an open combobox list) by `hostContext.safeAreaInsets` (`connectMcpApp`'s `--uva-safe-area-*` variables). One tool, one focused view (the server side is in the build-mcp-app skill). Hosts cap a tool result (about 150,000 characters in claude.ai and Desktop, about 25,000 tokens in Claude Code; over it `JSON.parse` fails): send `LibraryInfo[]` with only the libraries shown and hours for the week shown (or the simple hours shape where your version has it), not the raw JSON:API list or many weeks of LibCal; fetch more with `callServerTool`.

## Verify

- Run the built App in a host: `fakeMcpHost(page, { html, theme, toolResult })` from `@uvalib/web-components/testing` serves it in a sandboxed 320px iframe under an App's strict CSP and speaks the MCP Apps protocol (handshake, tool input and result, `notify('ui/notifications/host-context-changed', { theme })`; the host page follows each change: `paint: 'styles'` paints it with the `--color-background-<surface>` its `hostContext.styles` sends, in its theme, `surface: 'primary' | 'secondary' | 'tertiary'`, and `colorScheme: 'follow'` sets its `color-scheme` as a real host page does, so a transparent App's `strictAxe(page, { frame: 'iframe', backdrop: 'host' })` checks the colour its transparency decision used; test each surface the App may sit on; `notify('ui/notifications/tool-result', result)` sends a new record, `holdAnswers: true` keeps link and file answers until `release()`, and `holdTools: true` keeps `tools/call` answers until `releaseTools(answer?)`: page on and back before an answer arrives, then check the week shown did not change), and `state()` records the App's `ui/open-link`, `ui/download-file` (rejecting a request without the spec's `contents`), `ui/update-model-context`, `tools/call` and size changes. `test/mcp-app-host.test.mjs` runs `examples/mcp-app` this way.
- Load the built file in a sandboxed 320px iframe served with the CSP above: no request beyond the document, no `securitypolicyviolation`, every element defined, `document.fonts` shows `UVA Franklin Fallback` loaded and no `franklin-gothic-urw` face (the repository's `test/mcp-app.test.mjs` does this with Playwright).
- Body height the same in a 200px and a 4000px frame; no sideways scroll at 320px.
- axe on the App in its frame: `strictAxe(page, { frame: 'iframe' })` from `@uvalib/web-components/testing` waits for the frame's custom elements and audits only the frame (a plain `strictAxe(page)` mixes in the test page and compares landmarks across both documents); give the App's document `lang` and a `<title>`, which axe does not check inside a frame. A transparent App: add `backdrop: 'host'` (the test page's background behind the frame) or a colour, so contrast is checked on the host's light and dark backgrounds, not white.
- axe in light and dark (`setColorScheme('dark')`), keyboard through every control and the dialog, as in [accessibility-testing.md](accessibility-testing.md).
