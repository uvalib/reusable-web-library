# Floorplans

## Choose a patron task

- **Booking.** Start from the directory. Use `book-href` for a trusted booking destination or `book-action` for host handling. Set `bookableIds` to an array of eligible location IDs for both actions and links. Start with an empty array while loading permissions. Availability is independent. Confirm eligibility and availability with the booking system. The [Shannon example](https://github.com/uvalib/reusable-web-library/tree/main/examples/floorplan-tasks) uses illustrative availability and occupancy.
- **Quiet study.** Show the age of estimates. Keep unknown and stale readings distinct from quiet places. Preserve directory access when filtering and check the result on a narrow screen.
- **Stacks.** Handle all call-number outcomes, including a known floor without a marked shelf. Share stable identifiers, leaving searches and booking details out of links. The [links example](https://github.com/uvalib/reusable-web-library/tree/main/examples/floorplan-links) shows host-owned history.
- **Wayfinding.** Confirm the starting point. Only offer step-free routes with verified corridors and connections. Synced LibCal plans without a graph give floor and landmark context only. Test Previous step, Next step, All steps and Show on map, including the arrival floor on a transition.

Check overview highlights and keep full names in the keyboard-accessible directory even when the drawing hides overlapping labels. Verify the directory, selection and actions in both supported rendering modes.

## Data and events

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
