# Changelog

## v1.37.1 — 2026-12-21

- Label Virgo's bare “Request” availability as “By Request”, or “Checked out” when the location says the copy is checked out, in `availabilityStatus()` from `catalog.js`. A status that already says “By Request” is shown as written. The state and tone are unchanged (#159).

### Fixes

- label Virgo's "Request" as By Request or Checked out (#159)

## v1.37.0 — 2026-12-21

- Add `state: 'unavailable'` to `uvalib-citation` so visitors can distinguish a missing citation from a failed lookup and choose another format (#158).

### Features

- distinguish unavailable formats from failed lookups (#158)

## v1.36.0 — 2026-12-20

- Finish list confirmations when the host removes skipped items during a request. Exclude them from retries and outcome counts (#155).
- Mark free slots with a ring, filter the key, and group free ranges in read-only lists. Use `compact` when the host supplies the instructions and time zone (#156).
- Compare several days with `view="summary"` on `uvalib-time-slots`. A space and day can open a detailed view through `uvalib-availability-select` (#157).

### Features

- compare room availability across days and handle skipped confirmations (#155–157)

## v1.35.0 — 2026-12-20

- Let hosts cancel time-slot day navigation before the date changes (#148).
- Hide grid rows with their cards, move Load more focus into card controls, and offer compact layouts and a new-tab notice separate from the checkbox label (#149, #150, #152, #154).
- Export inline RIS text through the host and load citation formats on demand without copying placeholder text (#151, #153).

### Features

- support async day requests and compact accessible catalog results (#148–154)

### Other

- poll the stepper's status instead of fixed waits

## v1.34.1 — 2026-12-20

- Keep focus on Review selection and the day buttons when `uvalib-time-slots` switches between list and grid, for example after being hidden and shown. A focused time the list hides still moves to the time that stands for it (#147).

### Fixes

- keep focus on controls when the layout switches (#147)

### Other

- poll the day picker's status instead of fixed waits
- use past dates so free-time day names never become "today"

## v1.34.0 — 2026-12-19

- Distinguish unknown availability and convert free windows into New York day grids with the optional `time-slots.js` helper (#143, #145).
- Restrict floorplan booking controls by location with `bookableIds` and let visitors request a review explicitly with `review-action` on time slots (#144, #146).

### Features

- support partial room availability, booking eligibility and explicit review (#143–146)

## v1.33.0 — 2026-12-19

- Organize the web component and presentation skills by task. Add `uvalib-web-components-development` for library maintainers. The default install still selects only `uvalib-web-components`.

### Features

- add maintainer guidance and organize consumer and deck guides by task

## v1.32.1 — 2026-12-19

### Other

- an unstyled bento-box's page has the Drupal theme's button rules

## v1.32.0 — 2026-12-19

- Sort filter buckets with `toSorted` where available, preserving caller arrays and the existing order of ties (#132).
- Preserve the original WebGL error as the slides stage error’s `cause` while keeping the accessible fallback (#133).
- Support Pagefind readiness and filter loading without `Promise.withResolvers`. Restore the latest URL when filters arrive and cancel stale waits on disconnect (#134).

- Limit runtime alerts, Pagefind and Matomo requests with opt-in origin lists. The loaders reject URLs with credentials and non-HTTP(S) schemes (#123).
- Build Pagefind placeholders with DOM methods and use safe citation parsing with a plain-text fallback under Trusted Types (#124).
- Add `analytics-count-only` to Pagefind search. Sites can disable URL syncing independently with `query-param=""` and no filter URL attributes (#125).

- Compact CDN modules and check byte and request budgets for common page combinations. Footerless pages can opt into `site-page.js#defer-footer` to skip the footer download until needed (#126, #128, #129).
- Avoid follow-up renders for custom header links, confirmation content and focused outcomes, and lightbox comparisons with the module already loaded (#131).
- `<uvalib-floorplan library="…">` holds the plan's room while its library loads, so nothing below it moves when the data arrives (an empty, hidden copy of the plan's boxes, sized from each library's shape, which the floor plan sync now writes). New `--uvalib-floorplan-min-height` holds an exact height while loading and, with base.css, before upgrade.

- Floorplans now prioritize readable labels, distinguish synced places by outline, and show floor highlights and estimate ages. Keyboard users can move from the directory to booking and directions. Routes have step controls and a collapsible list. The examples cover patron tasks and shareable destinations (#115, #135–142).

### Features

- restrict runtime script origins and add private Pagefind reporting (#123–125)
- the sync writes each library's shape for the loading layout
- add searchable example catalog and MCP App collection
- improve labels, accessible wayfinding and floor comparison, add task and link examples (#115, #135–#142)
- retry="failed" and a result's retry, so Try again never resends what may have gone through (#116)

### Fixes

- modernize filter sorting, preserve WebGL causes and guard Pagefind waits (#132–134)
- the loading layout after review: wayfinding list, names, library list
- hold the plan's room while a library loads (no layout shift)
- clear development advisories and match Lighthouse 13 accessibility checks (#120)
- isolate the light DOM focus ring and keep combined bundles within budget
- carry Unreleased notes into the next version
- a scheme hidden by control characters, tabs or line breaks is never a link (#118)
- validate navigation destinations from every menu source (#118)
- an outside list's entry sheet needs the styled marker (#117)
- scope a component's look to styled hosts; re-adopt sheets on reconnect (#117, #119)
- an unknown item left out keeps its check line while Try again is busy; docs follow (#116)

### Performance

- compact modules, budget page loads and defer opted-in footers (#126–129)
- derive header, confirm and lightbox state before render (#131)
- budgets for the shared base's light-DOM isolation (#117, #119)

### Other

- Merge branch 'fix/floorplan-loading-cls': the floorplan holds the plan's room while a library loads (no layout shift)
- the floorplan scenario's measured size after review
- Merge remote-tracking branch 'origin/main' into fix/floorplan-loading-cls
- check production and tooling advisories with expiring exceptions (#121)
- pin release and CI actions to verified commits and track updates (#122)
- exercise day changes even on Saturdays
- Merge branch 'feat/confirm-retry-failed' into codex/audit-116-119
- Merge branch 'fix/nav-link-validation' into codex/audit-116-119
- Merge branch 'fix/light-dom-styles' into codex/audit-116-119
- model the Drupal theme's real event rules; unskip the heading-level case (#117)
- Merge remote-tracking branch 'origin/main' into feat/confirm-retry-failed
- Merge remote-tracking branch 'origin/main' into fix/light-dom-styles
- find the marked light-DOM sheets; skip two Drupal 4-column layout cases that relied on the leak (#117)
- the header snapshot ignores the styled-light marker (#117)
- Merge remote-tracking branch 'origin/main' into fix/nav-link-validation
- Merge remote-tracking branch 'origin/main' into fix/light-dom-styles
- a smaller subject rewrite; test the styled rewrite (#117)
- Merge remote-tracking branch 'origin/main' into feat/confirm-retry-failed
- unsafe destinations in markup, property, JSON, root and header links, shadow and light DOM (#118)
- no-style next to styled light DOM, re-adoption on reconnect (#117, #119)

## v1.31.0 — 2026-12-18

### Features

- Remove on the items that failed or are unknown; an empty list focuses Cancel (#114)
- <uvalib-loan-status>, a loan's or hold's status in words, and loans.js to word and sort without it (#113)
- list mode: several items, removal, a result per item, retry of failed and unknown (#114)

### Fixes

- review findings in list mode (#114)
- the clock keeps running after a move or with an invalid now; the autumn repeated hour is its first occurrence; the badge's text is the line (#113)

### Performance

- no repeat directive; a tighter list; budget 25,200 (#114)

### Other

- Merge branch 'feat/confirm-list' into integrate/round-113-114
- Merge branch 'feat/confirm-list' into integrate/round-113-114
- Merge branch 'feat/loan-status' into integrate/round-113-114
- list mode in a narrow frame, the analytics catalogue, an MCP App under strict CSP; a Renew several loans example (#114)

## v1.30.0 — 2026-12-18

### Features

- a visible key, and today so far over the usual bars (#112)

### Fixes

- today's marks on open hours only; the current hour's Today cell empty; "most of" when parts differ (#112)

### Other

- Merge branch 'feat/popular-times-key-today': a visible key, and today so far over the usual bars, in popular times (#112)
- the current hour keeps (now) without a live reading (#112)

## v1.29.0 — 2026-12-18

### Features

- the stepper at most 20rem wide, at the inline start (#111)
- a one-row day stepper and short live age under 308px (#111)

### Fixes

- the short age always on screen when narrow; a held Enter steps once (#111)

### Other

- Merge branch 'feat/popular-times-stepper': a one-row day stepper and short live age for narrow popular times (#111); narrow-frame tests size the frame as the MCP Apps SDK does
- size the frame as the MCP Apps SDK does

## v1.28.0 — 2026-12-17

### Features

- cms-decap.css and guidance for Git-based CMS editors (Decap CMS) (#108)
- CSS-only tags, the no-JavaScript form of <uvalib-tag-list> (#109)
- opt-in favicon attribute adds the Library favicon link (#110)
- ship the Library favicon unaltered at icons/favicon.ico (#110)
- busyness-size="small", a compact busyness summary for narrow App frames (#107)

### Fixes

- small busyness docs and tests after the second review (#107)
- small busyness map at 204px; the fit tested with base.css (#107)
- small busyness after review: comparison, stale and focus (#107)

### Other

- Merge branch 'feat/library-favicon' into integrate/round-107-110
- Merge branch 'feat/css-tag-and-decap'
- Merge branch 'feat/floorplan-busyness-small'
- toggle the property without reflection; fetch past Playwright's favicon handling (#110)

## v1.27.1 — 2026-12-17

### Fixes

- a waiting route keeps its given start; clearing an endpoint cancels it
- review fixes for the lazy parts
- one-file App builds keep the lazy parts working; no retry loop on a failed chunk

### Performance

- lazy routing only; call-number lookups and sentences back in the first load
- load routing, call-number lookups and answer sentences on first use

### Other

- Merge branch 'perf/floorplan-lazy': the floorplan loads its routing on first use; the example App config keeps lazy parts working

## v1.27.0 — 2026-12-17

### Features

- the How busy toggles only with a reading of a known level (#106)
- busyness for each place (busyness.spaces), Not busy only and Quieter first (#106)

### Fixes

- places' busyness removed in place, and focus on a How busy toggle that goes (#106)
- a place given before its data opens on its own floor (#106)

### Other

- Merge branch 'feat/floorplan-space-busyness': busyness for each place, Not busy only and Quieter first, and the answered place's own floor (#106)

## v1.26.1 — 2026-12-17

### Other

- the height limits allow Linux fonts (1.26.0 release check)

## v1.26.0 — 2026-12-17

### Features

- stale-after for live readings, and Eastern Time in the table's caption (#105)
- <uvalib-popular-times>, typical busyness by hour for each weekday with now and a live comparison (#105)

### Fixes

- the live line stays beside the toggle at 288px (#105)
- review fixes: today without a current hour, gap hours never now, days read again, two rows of days, RTL toggle (#105)

### Other

- Merge branch 'feat/popular-times': <uvalib-popular-times>, typical busyness by hour with now and a live comparison (#105)

## v1.25.0 — 2026-12-16

### Features

- library and floor busyness summaries (#103)

### Fixes

- an unknown floor badge or pill reads "Busyness unknown" (#103)
- busyness review fixes (#103)

### Other

- Merge branch 'feat/floorplan-busyness': library and floor busyness summaries in uvalib-floorplan (#103)
- busyness in forced colours on Firefox, the small answer's 6rem in the page's rem (#103)
- Merge branch 'feat/show-more-server-example': a server-rendered show-more example, with and without JavaScript (#102)
- Merge branch 'fix/webkit-hang': a page that hangs is named and rerun once on CI
- a page that hangs is named and rerun once on CI (the WebKit presets.test.ts hang)

## v1.24.0 — 2026-12-16

### Features

- <uvalib-show-more>, the first N items of a list or table, then Show all (#101)

### Fixes

- review fixes: light-DOM controls kept after a swapped or late list, page-hidden items not counted, removed items shown again, a table replaced in its wrapper followed, focus kept on a script collapse

### Other

- Merge branch 'feat/show-more': <uvalib-show-more>, the first N items of a list or table, then Show all (#101)

## v1.23.2 — 2026-12-16

### Fixes

- no 3D stage on software WebGL (Lighthouse TBT on slides-stage)

### Other

- Merge branch 'fix/slides-stage-tbt': no 3D stage on software WebGL (Lighthouse TBT on slides-stage)

## v1.23.1 — 2026-12-16

### Other

- the room answer is checked against the fit rule, not a flat 500px

## v1.23.0 — 2026-12-15

### Features

- a small answer to sit under other content, answer-size="small" (#100)
- a sentence for every call-number status, and the desk to ask at (#98)
- a short floor name for sentences, shortName (#99)

### Fixes

- the focused skip link stays inside the component's box (#97)
- the search-facets example holds each facet's height until it loads (Lighthouse CLS)

### Other

- Merge branch 'feat/floorplan-97-100': skip link inside the box (#97), short floor names (#99), a sentence for every call-number status and the desk to ask at (#98), a small answer (#100)
- Merge branch 'fix/search-facets-cls': the search-facets example holds each facet's height until it loads (Lighthouse CLS)

## v1.22.1 — 2026-12-15

### Fixes

- an answer keeps its room while its plan loads (Lighthouse CLS)

### Other

- the audio case no longer waits on the media clock
- Merge branch 'fix/lighthouse-answer-cls': an answer keeps its room while its plan loads (Lighthouse CLS); LHCI_ONLY

## v1.22.0 — 2026-12-15

### Features

- a floor's map has its own bar only with hide-floor-buttons; taller floor list
- choose the library and the floor in the map itself; hide-floor-buttons

### Fixes

- review fixes for the in-map controls

### Other

- Merge branch 'feat/floorplan-inmap-select': choose the floor and the library in the map itself; hide-floor-buttons

## v1.21.5 — 2026-12-15

### Fixes

- one visible retry in release and nightly runs; back-to-top from scroll position; two timing-sensitive tests

### Other

- the skill snippets' error probe gets its missing outside resources as local 404s (no waiting on the network)

## v1.21.4 — 2026-12-14

### Features

- every directory + floor under 100,000 characters (#96)
- JSON exports, a directory and any floor under 100 KB, App guidance (#96)

### Fixes

- alpha colours are not opaque, arc bounds widened, the 100 KB figure in bytes (review)

### Other

- Merge branch 'feat/floorplan-json': JSON exports of the floor plan data, every directory + floor under 100,000 characters, In an MCP App guidance (issue #96)

## v1.21.3 — 2026-12-14

### Other

- two Linux-only assumptions: the answer map may start at its minimum; WebKit scrolls a focused slot a frame later

## v1.21.2 — 2026-12-14

### Other

- the answer view's fit is checked as its rule, not as fixed pixels (GitHub's Linux fonts wrap ~75px more)

## v1.21.1 — 2026-12-14

### Fixes

- re-observe the answer view after a move; reset the fit's history per view
- the answer view's map takes what a 500px budget leaves

## v1.21.0 — 2026-12-14

### Features

- keep floorplans/<library>.js all in one; add <library>/directory.js (#93)
- data checklist and report, readable hotspot names, known gaps (#94)
- slimmer drawings, one module per floor, loaded only when shown (#93)
- an App-sized answer view (#90)
- floorplanFor, from a Virgo holding to the floor plan (#95)
- a booking action the App handles (#91)
- availability for a chosen time, with free times (#92)

### Fixes

- review fixes for the App view (#90, #91, #92)

### Other

- Merge branch 'integrate/floorplan-round2': answer view (issue #90), booking action (issue #91), availability windows (issue #92), slimmer per-floor data (issue #93), data checklist (issue #94), floorplanFor (issue #95)
- Merge branch 'feat/floorplan-data-slim' (floorplan round 2)
- Merge branch 'feat/floorplan-app-view' (floorplan round 2)
- Merge branch 'feat/catalog-floorplan' (floorplan round 2)

## v1.20.2 — 2026-12-14

### Other

- chip-group's dropped-change test no longer races Back's popstate (Firefox under load)

## v1.20.1 — 2026-12-14

### Other

- floorplan pin-size checks allow float rounding (WebKit on GitHub measured 43.99997px)

## v1.20.0 — 2026-12-14

### Features

- LibCal floor plans: library picker, drawings, availability, call numbers
- LibCal LibMaps sync and the synced data for six libraries
- mcp-app/jitless.js sets zod jitless before the SDK loads, documented with the sideEffects pitfall (issue #88)
- request ids, isCurrent() and supply() so a stale answer never replaces the week shown (issue #89)

### Fixes

- review fixes for the LibCal floor plans
- harden the drawing sanitiser and the token parse (review)
- review fixes for issues #88 and #89 (codex)

### Other

- Merge branch 'feat/libmaps-floorplan': <uvalib-floorplan> bound to LibCal LibMaps (libraries, floors, spaces, stacks, amenities), with pnpm floorplans:sync and floorplans/<library>.js data entries
- chip-group waits for focus to scroll the last chip into view (Linux WebKit scrolls a frame later)
- Merge branch 'fix/mcp-requests': request ids and supply() for data requests (issue #89), mcp-app/jitless.js (issue #88)

## v1.19.0 — 2026-12-14

### Features

- 3D stacked overview with orbit controls, curved SVG footprints, floor summaries
- resetLinkStatus() and resetOnToolResult for a new view (issue #86)
- fakeMcpHost paints its page from the host context (issue #87)

### Fixes

- second-opinion fixes (codex code and 3D overview reviews)
- screen-space place buttons, no re-render on pan, App frames, events and analytics
- step-free routing, tours, per-visit route lines, walking steps, call-number bounds
- review fixes for issue #86
- the transparent check covers the colours buttons draw on the page (issue #85)

### Other

- Merge branch 'integrate/mcp-round4': transparent check covers button colours (issue #85), resetLinkStatus (issue #86), fakeMcpHost paints like a host (issue #87), and <uvalib-floorplan> back with its 3D overview and every review finding fixed
- the srcdoc navigate test waits for the module before clicking (Firefox followed an early click)
- Merge branch 'fix/floorplan': <uvalib-floorplan> with the 3D overview and every review finding fixed
- Revert "Revert \"feat(floorplan): …\"": bring <uvalib-floorplan> back
- focus-ring test uses keyboard focus (Firefox and WebKit)
- Merge branch 'fix/link-status-reset' (MCP Apps round 4)
- Merge branch 'fix/transparent-check' (MCP Apps round 4)
- fakeMcpHost paints the theme's colour for a host value that is no colour (issue #87)

## v1.18.0 — 2026-12-13

### Features

- hostStyles option for applyHostStyles and transparent mode (issue #77, with #80)
- refuse links until the host has answered; test connectMcpApp in fakeMcpHost (issues #77, #78, #79)
- connectMcpApp, one call that wires an MCP App (issues #77, #78)
- the App's own relative links resolve on the link base, with relative: true (issue #79)
- transparent embedded mode, checked against the host's backgrounds (issue #80)
- short-label, shorter visible text with label as the name (issue #83)
- strictAxe backdrop for a transparent App in its frame (issue #81)
- fakeMcpHost, and examples/mcp-app wired to the MCP Apps SDK (issue #76)
- add <uvalib-floorplan> component, call-number indexing, routing, playground presets and tests

### Fixes

- review fixes for issues #82 and #83
- review fixes from codex (issues #77, #78, #79)
- review fixes for transparent Apps and the strictAxe backdrop (issues #80, #81)
- an online record stays online whatever its location says (issue #82)

### Other

- Merge branch 'integrate/mcp-round3': connectMcpApp (issue #77), downloadFile request (issue #78), App's own relative links (issue #79), transparent Apps (issue #80), strictAxe backdrop (issue #81), Online wins over location (issue #82), short-label on uvalib-copy (issue #83)
- catalog.js budget after the #82 review fixes
- Merge branch 'fix/catalog-copy': review fixes for issues #82 and #83
- Merge branch 'fix/catalog-copy': an online record stays online (issue #82), short-label on uvalib-copy (issue #83)
- Merge branch 'feat/mcp-app-helper': connectMcpApp (issue #77), downloadFile request (issue #78), App's own relative links (issue #79), transparent Apps (issue #80), strictAxe backdrop (issue #81)
- Merge pull request #84: fakeMcpHost, and examples/mcp-app wired to the MCP Apps SDK (issue #76)
- Merge branch 'feat/transparent-apps' into feat/mcp-app-helper
- Merge branch 'pr-84' (fakeMcpHost, the example on the MCP Apps SDK) into feat/mcp-app-helper
- Revert "feat(floorplan): add <uvalib-floorplan> component, call-number indexing, routing, playground presets and tests"

## v1.17.0 — 2026-12-13

### Features

- <uvalib-copy> and Copy buttons on <uvalib-metadata> rows (issue #71)
- one copy helper that checks the frame's permissions policy first (issue #71)
- strictAxe and waitForUpgrade look inside an App's frame (issue #76)
- one uvalib-navigate event for every link in an embedded view (issue #72)
- applyHostStyles, an opt-in for an MCP host's neutral colours (issue #75)
- accept a simple, documented hours shape as host data (issue #73)
- availability badge states (issue #74)
- catalog.js, catalog display helpers (issue #74)

### Fixes

- cap the combobox list at 18rem only while the room for it is held
- inert through the flat tree (slotted panels); no dismissal from an inert modal
- a week that ran out shows once covering data arrives, also after a reconnect
- render every result row in a content-sized App frame
- LibCal's free-text days show their text, not the word "text"
- an inert (superseded) panel does nothing; document inert superseded App views
- content-sized frames grow for the filter drawer, lightbox and combobox list
- seal a wrapper's content, treat data-uva-link-base as a folder, middle-click on dialog openers (issue #72)
- a host-data week that never comes gives up after 30s; Apps catch failed data requests
- resolve the hours elements' links in srcdoc frames; route uvalib-qr's download() and cross-realm clicks (issue #72)
- frame audits target the frame's document; SVG names ignored (issue #76)
- applyHostStyles review fixes, no-argument form; App docs (issue #75)
- simple shape review fixes (issue #73)
- review fixes for catalog.js (issue #74)

### Other

- ignore .claude/settings.json (per-project Claude Code settings)
- Merge branch 'integrate/mcp-round2': copy control (issue #71), uvalib-navigate (issue #72), simple hours shape (issue #73), catalog.js (issue #74), applyHostStyles (issue #75), strictAxe in frames (issue #76), and fixes from the build-mcp-app skill audit
- Merge branch 'fix/mcp-audit': fixes from auditing the MCP App support against the build-mcp-app skill
- the srcdoc test requires each storage/history control and checks its result
- confirm, tree, time slots, selectable cards and result rows in App frames; srcdoc variant
- size budgets for round 2's entries together (issues #71-#76)
- Merge branch 'feat/navigate' (MCP Apps round 2)
- Merge branch 'feat/copy' (MCP Apps round 2)
- Merge branch 'feat/app-helpers' (MCP Apps round 2)
- Merge branch 'feat/catalog' (MCP Apps round 2)
- the example App uses catalog.js under the strict CSP (issue #74)

## v1.16.2 — 2026-12-13

### Fixes

- measure against its own document, so a frame below its parent's fold doesn't show the button

## v1.16.1 — 2026-12-13

### Other

- the MCP App test waits for each theme's colour (Linux Firefox applied it a frame late)

## v1.16.0 — 2026-12-13

### Features

- <uvalib-confirm>, a review-and-confirm panel for consequential actions (issue #70)
- <uvalib-tree>, an ARIA tree for finding aids with lazy children and checkboxes (issue #68)
- selectable cards, card grids and result rows for choosing several results (issue #69)
- an MCP App example bundled into one HTML file, tested in a sandboxed frame under a strict CSP, and 320px fixes (issue #66)
- <uvalib-time-slots>, a booking availability grid with a compact list view (issue #67)
- host data for the hours, events and alerts elements, and setColorScheme for a host's theme (issue #66)

### Fixes

- review fixes from grok's code review (issue #70)
- the grid's scroll box is no tab stop of its own in Firefox
- review fixes: repeated refusals, day keys at the ends, DST times, focus ring
- the roving tab stop is set after each render and by the keys, not bound in the template
- review fixes: one tab stop after new nodes, repeated sibling ids, light no-style structure, RTL padding
- hidden hides the selectable row's checkbox label and the selection bar (issue #69)
- selectable mode review fixes (issue #69)
- host data review fixes (issue #66)

### Other

- Merge branch 'integrate/mcp-apps': MCP App frames (issue #66), uvalib-time-slots (issue #67), uvalib-tree (issue #68), selectable cards and rows (issue #69), uvalib-confirm (issue #70)
- one engine-helper import in uvalib-confirm's tests (both branches added it)
- Merge branch 'feat/select-confirm': uvalib-confirm review fixes (issue #70)
- uvalib-tree's mouse test clicks whole pixels (Linux rows land on half pixels)
- Merge branch 'feat/time-slots': uvalib-time-slots (issue #67)
- uvalib-confirm's keyboard test uses the engine's Tab (Option+Tab in WebKit)
- one description for the tree, confirm, selectable cards and MCP App frames
- Merge branch 'feat/select-confirm': selectable cards and result rows (issue #69), uvalib-confirm (issue #70)
- Merge branch 'feat/tree': uvalib-tree (issue #68)
- Merge branch 'feat/mcp-apps': components inside MCP App frames (issue #66)
- Finding aid tree with a request list example (lazy boxes, a retried failure, checked folders)
- register uvalib-tree (vite, manifest, exports, index, size budget, base.css pre-upgrade rows, catalogue tests)
- a Time slots example, booking a study room (today and tomorrow in New York)
- register uvalib-time-slots (vite, manifest, exports, index, size budget, base.css, catalogue tests)

## v1.15.6 — 2026-12-06

### Other

- the npm release gates on Chromium, Firefox and WebKit again, with a null audio sink for Linux Firefox
- Merge branch 'test/linux-engines': Firefox and WebKit pass on Linux CI; Linux WebKit loads the bold and italic font fallbacks
- Firefox and WebKit pass on Linux (CI) as on macOS

## v1.15.5 — 2026-12-05

### Other

- the npm release gates on Chromium; Firefox and WebKit run nightly only

## v1.15.4 — 2026-12-05

### Fixes

- Safari's select height and focus after widening
- return focus to the opener in WebKit after a script close

### Other

- Merge branch 'test/firefox-webkit': browser tests in Firefox and WebKit, six cross-browser fixes, release and nightly runs in all three engines
- the npm release and a nightly run on main test in Chromium, Firefox and WebKit
- results-count waits for the second announcement; the run limit scales with the engines
- Merge branch 'test/browsers-last-15' into test/firefox-webkit
- axe the framed viewer once its fades have finished
- coalesce fast typing by the delay each key sets, not by key timing
- 15s for the four-level match-and-decode tests under a three-engine run
- events-section waits out a removed element's own fetch attempts before counting; site-page alerts waits for the previous test's shared element to go
- deterministic events refetch and lightbox slider-settle tests under load (Firefox flakes)
- answer the Adobe Fonts stylesheet locally; site-page waits for it before reading host styles
- WebKit/Firefox load and timing fixes
- a 300ms limit for Firefox and WebKit in the 3,000-item timing; Chromium keeps 150
- engine-neutral computed-value checks (edition print content and page boxes, fallback font name, link outline colour)
- one engine helper for Tab keys (test/helpers/engine.ts); slides budgets get their headroom back
- Merge branch 'test/browsers-nav-slides' into test/firefox-webkit
- Merge branch 'test/browsers-media-inputs' into test/firefox-webkit
- Merge branch 'test/browsers-chrome-pages' into test/firefox-webkit
- Firefox and WebKit triage for page chrome, data and stylesheet tests
- media and input components pass in Firefox and WebKit
- make the nav, dialog and slides tests engine-neutral for Firefox and WebKit
- run the browser tests in Firefox and WebKit too, opt-in (UVALIB_BROWSERS, pnpm test:browser:all)

## v1.15.3 — 2026-12-05

### Fixes

- on a slide the address starts at the code's left edge, inside the slide's padding (issue #64)

### Other

- Merge branch 'fix/qr-link-align': the QR address on a slide starts at the code's left edge (issue #64)

## v1.15.2 — 2026-12-04

### Fixes

- show-link on a slide takes the slide's link colour, scales and runs wider (issue #63); decode with jsQR too
- tables never make the reader view scroll sideways on a phone (issue #62)

### Other

- Merge branch 'fix/slides-62': reader-view tables (issue #62), QR address on slides and jsQR decoding (issue #63), a 10-minute test-run limit
- add jsqr 1.4.0 (dev) to decode <uvalib-qr> in tests on every platform
- a 10-minute limit for the whole browser run (the 2-minute default is now too short)

## v1.15.1 — 2026-12-04

### Fixes

- print, dense gaps, chat headings, rule labels, nested markers; flow steps, stat, count, labels, embed (issues #52 to #61)

### Other

- Merge branch 'fix/slides-52-61': print, dense gaps, chat headings, rule labels, nested markers; flow steps, stat and count, labels, embed (issues #52 to #61)

## v1.15.0 — 2026-12-03

### Features

- nested margins, card/steps/rules/dense layouts, chat mock-up; base.css visually-hidden
- Subresource Integrity hashes in manifest.json and an `sri` helper (issue #51)

### Fixes

- once any slide has a position, missing values are 0 (issue #46)

### Other

- Merge branch 'fix/slides-positions': slide positions (issue #46), nested margins (#47), visually-hidden (#48), slide layouts (#49), chat mock-up (#50), SRI hashes (#51)
- Merge branch 'feat/cdn-integrity' into fix/slides-positions
- Merge branch 'feat/slides-layouts' into fix/slides-positions

## v1.14.0 — 2026-12-03

### Features

- <uvalib-slides> and slides.css, a presentation in the Library look
- the 3D stage effect (createStage), three.js camera journeys between slides
- skeleton uvalib-presentations skill for <uvalib-slides>
- install-skill --skill <names> installs other shipped skills

### Fixes

- pin slides that are still hidden where the shown one is
- the 3D stage pins each slide where it was laid out (no layout shift)
- the overview never lifts the current slide over the others; it outlines it
- decks without site-page.js; buttons, badges and the QR code scale with the slide; document openShortcuts and ?view=presenter
- the 3D stage never lets another slide cover the current one
- no ": " in the main skill's description, and a test for YAML-unsafe frontmatter

### Other

- ignore .mwgrc (modern-web-guidance's local settings)
- Merge branch 'feat/uvalib-slides': <uvalib-slides>, slides.css, the opt-in 3D stage, install-skill --skill and the uvalib-presentations skill
- decks load uvalib-slides.js and no page chrome; compare page buttons with the root size
- slides.css budget for the em-sized buttons and badges on slides
- Merge branch 'fix/slides-stage-occlusion' into feat/uvalib-slides
- Merge branch 'docs/skill-presentations' into feat/uvalib-slides
- Merge branch 'feat/skill-presentations' into feat/uvalib-slides
- Merge branch 'feat/slides-stage' into feat/uvalib-slides
- Merge branch 'feat/slides-core' into feat/uvalib-slides
- register uvalib-slides.js and slides.css as their own import
- add three 0.187.0 (and its types) for <uvalib-slides>' opt-in 3D stage

## v1.13.0 — 2026-12-02

### Features

- <uvalib-qr>, a QR code styled for UVA Library

### Fixes

- the visible address may wrap after each slash and dot

### Other

- Merge branch 'feat/uvalib-qr': <uvalib-qr>, a QR code styled for UVA Library
- Event cards with a QR code example, as Scholars' Lab's event slides
- register uvalib-qr (vite, manifest, exports, index, size budgets, base.css pre-upgrade hold, catalogue tests)
- add lean-qr 2.7.4 for <uvalib-qr>

## v1.12.1 — 2026-11-30

### Features

- uvalib-edition--unclear-underline, a dotted underline for unclear text (issue #45)

### Fixes

- notes inside verse lines flush with the stanza; quotations upright (issues #43, #44)

### Other

- Merge branch 'fix/edition-43-45': notes in verse lines (issue #43), upright quotations (issue #44), unclear-underline (issue #45); repair SKILL.md frontmatter from 1.12.0
- one key per frontmatter line, and no merge-conflict markers in shipped text

## v1.12.0 — 2026-11-30

### Features

- <uvalib-audio>, a long recording played by chapter (issue #41)
- edition-epub.css and edition-print.css for EPUB and PDF downloads (issue #42)
- filter-flags for one-value filters linked as ?x=1 (issue #40)

### Fixes

- allow a blob: URL for download-href (a recording made in the page)

### Other

- Merge branch 'integrate/xtf2': filter-flags (issue #40), <uvalib-audio> (issue #41), edition-epub.css and edition-print.css (issue #42)
- Merge branch 'feat/uvalib-audio' into integrate/xtf2
- Merge branch 'feat/edition-epub' into integrate/xtf2
- Merge branch 'feat/pagefind-filter-flags' into integrate/xtf2
- Audiobook by chapter example, with chapters made in the page as WAV tones (issue #41)
- register uvalib-audio (vite, manifest, exports, index, size budgets, base.css pre-upgrade hold, catalogue tests)

## v1.11.1 — 2026-11-26

### Fixes

- hold <uvalib-pager>'s space before it upgrades (issue #39)

### Other

- Merge branch 'fix/pager-preupgrade': hold <uvalib-pager>'s space before it upgrades (issue #39)

## v1.11.0 — 2026-11-25

### Features

- hold the page still while a search from the URL loads (issue #37)
- full-contents link, partial-list line and window for long contents

### Other

- Merge branch 'integrate/xtf': Pagefind searching hold (issue #37), contents window and full-contents link (issue #38)
- Merge branch 'feat/contents-window' into integrate/xtf
- Merge branch 'feat/pagefind-hold' into integrate/xtf

## v1.10.0 — 2026-11-25

### Features

- install per project or globally, for Claude Code and the shared Agent Skills folder
- edition.css, reading styles for converted TEI texts
- .uvalib-sidebar-layout, a sidebar beside the main content
- <uvalib-list-filter>, filter a long static list on the page as you type
- filter-params reads and writes Pagefind filters in the URL

### Fixes

- the same words in any order are one query for analytics; literal event name for the manifest
- hold <uvalib-contents>'s upgraded layout before it is defined

### Other

- Merge branch 'integrate/etc': edition.css, uvalib-list-filter, Pagefind filter-params, sidebar layout
- Merge branch 'feat/edition-css' into integrate/etc
- demo preset and tests for edition.css
- keep both the list-filter and sidebar-layout blocks after the merge
- Merge branch 'feat/sidebar-layout' into integrate/etc
- Merge branch 'feat/list-filter' into integrate/etc
- Merge branch 'feat/pagefind-filter-params' into integrate/etc
- register uvalib-list-filter (vite, manifest, exports, index, size budget, base.css pre-upgrade hold, catalogue tests)

## v1.9.0 — 2026-11-24

### Features

- hide uvalib-dialog before it upgrades; .uvalib-help and .uvalib-required field text in AAA contrast
- <uvalib-dialog>, a general modal dialog for Virgo's search tips, Cite and forms
- uvalib-citation, one record's citation in several formats with Copy citation
- data tables (.uvalib-table, scroll and stack wrappers)
- opt-in filter-group features for <uvalib-filter>

### Other

- Merge branch 'integrate/virgo': uvalib-dialog, .uvalib-table, uvalib-citation, filter groups
- budgets after the Virgo round merge (site-page.js, site-main-nav.js)
- Merge branch 'feat/filter-groups' into integrate/virgo
- Merge branch 'feat/uvalib-citation' into integrate/virgo
- Merge branch 'feat/uvalib-dialog' into integrate/virgo
- Merge branch 'feat/uvalib-table' into integrate/virgo
- register uvalib-dialog (vite, manifest, exports, index, size budget, catalogue tests)
- share the copy and select-for-copy helpers
- filter-group tests, analytics catalogue entry, collapsed pre-upgrade hold

## v1.8.5 — 2026-11-23

### Fixes

- load the Franklin Gothic fallback faces up front (issue #35)

### Other

- Merge pull request #36 from uvalib/fix/font-fallback-eager

## v1.8.4 — 2026-11-23

### Fixes

- hold the upgraded layout before <uvalib-metadata> is defined (issue #34)

### Other

- Merge branch 'fix/metadata-preupgrade': hold <uvalib-metadata>'s layout before it upgrades (issue #34)

## v1.8.3 — 2026-11-23

### Other

- Merge pull request #33 from uvalib/fix/font-test-tolerance
- measure the fallback scale at 1000px within 1%

## v1.8.2 — 2026-11-22

### Other

- Merge branch 'fix/font-test-linux': measure the font fallback against an unscaled twin
- measure the fallback against an unscaled twin, not "Arial"

## v1.8.1 — 2026-11-22

### Fixes

- a metric-matched fallback for Franklin Gothic URW (issue #32)

### Other

- Merge branch 'fix/font-fallback': a metric-matched fallback for Franklin Gothic (issue #32)
- a longer debounce for the typing-fast step

## v1.8.0 — 2026-11-22

### Features

- text-wrap balance on short headings, pretty on longer text
- container queries for the toolbar, result list and photo grid; text-wrap in base.css
- custom states for the filter drawer, lightbox and tag list; CSS states in the reference
- the popup in the top layer, anchored to the field, where supported
- data-version, a link's starting version, issue #31

### Fixes

- a version's frame may start left of or above it (crops), issue #30

### Other

- Merge branch 'integrate/modern-web': combobox top layer, custom states, container queries, text-wrap, ES2024
- ES2024 lib; toSorted and Promise.withResolvers for the copy-sorts and the ready deferred
- Merge branch 'feat/container-queries-text-wrap' into integrate/modern-web
- Merge branch 'feat/combobox-top-layer-states' into integrate/modern-web
- Merge branch 'fix/version-frame-start': crop frames (#30), a link's starting version (#31)
- uvalib-lightbox.js budget to about 12% over its measured size

## v1.7.0 — 2026-11-22

### Features

- details stay in the page; open(), close() and open/close events (issues #27, #26)
- versions with a different framing: frame says where the original sits (issue #28)

### Other

- Merge branch 'integrate/lightbox-1.7': lightbox open()/close() and events (#26), details kept in the page (#27), version framing (#28), React docs (#29)
- Merge branch 'feat/version-framing' into integrate/lightbox-1.7
- Merge branch 'feat/lightbox-api-details' into integrate/lightbox-1.7

## v1.6.0 — 2026-11-22

### Features

- versions of an image compared over the photo: switch, reveal, fade (issue #25)

### Fixes

- changing the comparison mode never moves the photo
- version-param without parsing the URL (an iframe srcdoc), analytics catalogue entry (issue #25)

### Other

- Merge branch 'feat/lightbox-versions': image versions compared in the lightbox (issue #25)

## v1.5.0 — 2026-11-21

### Features

- a cancelable activate event when an outline is clicked (issue #24)

### Other

- Merge branch 'feat/regions-activate': image-regions activate event (issue #24)

## v1.4.0 — 2026-11-21

### Features

- group markers whose targets would overlap; zoom or ring to part them
- data-regions-list lends the page's own region list to the viewer (issue #22)

### Fixes

- group only markers that would overlap, not ones within 24px

### Other

- Merge branch 'integrate/addison-followups': lightbox page region lists (#22), map marker groups (#23)
- Merge branch 'feat/map-colocated' into integrate/addison-followups
- Merge branch 'feat/lightbox-regions-list' into integrate/addison-followups
- no this-alias in lendList (issue #22)

## v1.3.0 — 2026-11-21

### Features

- uvalib-back-to-top, shown once the top of the page scrolls away (issue #14)
- shorten long value lists with list-limit / data-limit (issue #16)
- uvalib-filter-drawer, a sidebar on wide screens and a modal panel on narrow ones (issue #12)
- headings-from builds the list from a document's headings (issue #15)
- a description under the chips, tied to the group (issue #11)
- data-return-from links a step back to the search the visitor came from (issue #17)
- print styles that leave out the chrome, issue #20
- results list rows and the highlight role tokens, issue #13
- .uvalib-message inline messages, issue #8
- ship the strict axe setup and a Matomo stub as @uvalib/web-components/testing
- granularity="decade" and "auto" for long spans
- downloads="event" counts downloads without their URLs
- createSearchTracker for settled site searches in a page's own search UI
- number badges above their outline, inside at the top edge
- add <uvalib-map>, a map of places over the page's Leaflet with a linked list
- a wrapping flex layout that base.css gives the children before upgrade
- regions on the open image (data-regions or a regions callback)
- add <uvalib-image-regions>, an image with region outlines and their list
- an optional colour swatch per chip, for a colour key (issue #6)
- load-more without a known total, and has-more (issue #4)
- add <uvalib-combobox>, an editable combobox with list autocomplete

### Fixes

- hold the filter drawer's button on phones before it upgrades
- hidden hides every component's host once upgraded, in every mode
- hidden hides every base.css class, issue #7
- follow a linked date range set in script; never write a rounded value back
- fit the places as closely as the markers allow, in half zoom steps
- document the label default and image-height
- a scrolling list passes axe's scrollable-region-focusable

### Other

- Merge branch 'integrate/bov-issues': BOV requests #7-#21, hidden on every component, Lighthouse harness
- raise the performance floor to 0.95
- serve text compressed, as the CDN and GitHub Pages do
- step through the examples in equal parts of at most 40
- size budgets after the BOV issues merge
- lockfile for the optional @axe-core/playwright peer dependency
- Merge branch 'feat/filter-drawer-back-to-top' into integrate/bov-issues
- Merge branch 'feat/breadcrumbs-contents' into integrate/bov-issues
- Merge branch 'feat/chip-desc-metadata-limit' into integrate/bov-issues
- Merge branch 'feat/analytics-testing' into integrate/bov-issues
- Merge branch 'feat/histogram-decades' into integrate/bov-issues
- Merge branch 'fix/styles-batch' into integrate/bov-issues
- prettier for the filter drawer and back-to-top sources and tests
- filter-drawer and back-to-top examples, analytics catalogue entries and size budgets (issues #12, #14)
- register uvalib-filter-drawer and uvalib-back-to-top (vite, manifest, exports, index)
- raise the uvalib-breadcrumbs.js and uvalib-contents.js budgets (issues #17, #15)
- size budgets for analytics.js and the larger site-analytics.js
- Merge branch 'integrate/issues': pager without a total (#4), chip swatches (#6), image regions (#2), map (#1)
- step through the examples in halves, each on a fresh page
- a 20s timeout, as mounting a document is slow in the full parallel run
- allow a 2px rounding difference in the search-results height check
- raise the site-page.js and site-style.js budgets for the merged base styles
- raise the uvalib-pager.js budget to about 12% over its size with has-more
- Merge branch 'feat/uvalib-map' into integrate/issues
- Merge branch 'feat/image-regions' into integrate/issues
- Merge branch 'feat/chip-swatches' into integrate/issues
- Merge branch 'feat/pager-unknown-total' into integrate/issues
- record uvalib-map.js at 18,009 B with the opening-view fit
- audit the real map: a local Leaflet copy and stub tiles
- load only leaflet.js in the Maps example; the element needs no Leaflet CSS
- add a Maps example, places on Grounds over Leaflet from unpkg
- size-budget notes with the final image-regions and lightbox sizes
- add an Image regions example (a Holsinger photograph, with the lightbox option)
- add uvalib-map to the analytics catalogue
- register uvalib-map, its size budget and base.css pre-upgrade rule
- leaflet as an optional peer dependency, and a dev dependency for tests and examples
- add uvalib-image-regions to the analytics catalogue
- raise the site-page.js budget for the image-regions pre-upgrade rules in base styles
- register uvalib-image-regions and its size budget
- the Chips example has a fifth group, the colour key
- a colour-keyed category set in the Chips example
- set the swatch colour in updated(), without styleMap
- add a Load more example with an unknown total and has-more
- Merge branch 'feat/combobox': <uvalib-combobox> (issue #5)
- add a Combobox example with person and subject pickers
- add uvalib-combobox to the analytics catalogue
- the combobox holds its label and field before it upgrades
- register uvalib-combobox, its size budget and base.css pre-upgrade rule

## v1.2.0 — 2026-11-20

### Features

- publish test results with the examples site, with README badges
- load-more mode
- thumbnail badges
- circle media and actions slot
- register the element in the package and CDN build
- add the bar chart for date counts
- add uvalib-tabs
- hold uvalib-chip-group's row before it upgrades
- Results toolbar & badges example
- a Chips example with a year rail, a sort toggle, filters and suggestions
- a results summary with a debounced polite announcement
- a labelled, wrapping list of keyword links or plain tags
- badges, a results toolbar, an empty state and loading skeletons
- segmented controls, filter chips and suggestion chips

### Fixes

- describe the person-card portraits in their alt
- keep selection stable and reserve the tab row
- read the badge after the caption
- focus the new load-more item
- center circle avatars in shadow
- correct focus, selection, sync, and parsing
- keep the table caption to its label
- review round — focus, disabled, history, links, overflow
- source children, lang/dir and inline copies, 2rem targets, positional analytics names
- re-announce a recurring count; No … for 0 shown; blank attributes unset
- hidden hides the results classes; phone toolbar wins; opaque count badge in forced colors
- keep the toggle's words on one line in its text
- edge fades for the scrolling row, a one-row segmented bar
- real Library images in the photo grid, page images and photo card examples

### Other

- poll for the two-second reveal instead of a fixed wait
- Merge branch 'feat/report-split'
- deploy as soon as the tests pass, then again with Lighthouse
- Merge branch 'feat/test-report'
- give the full-page axe suites 20s under a parallel run
- Merge branch 'integrate/addison2': chips, results bar, date histogram, tabs and card extras
- open a fresh page for the 390px menu test
- Merge branch 'feat/tabs-card-extras' into integrate/addison2
- Merge branch 'feat/date-histogram' into integrate/addison2
- Merge branch 'feat/badges-results' into integrate/addison2
- Merge branch 'feat/chip-group'
- register the chip group
- register uvalib-tag-list and uvalib-results-count
- Merge branch 'fix/example-images'

## v1.1.1 — 2026-11-19

### Features

- request components, features and fixes through GitHub issues

### Other

- Merge branch 'feat/skill-issue-requests'
- Merge branch 'docs/skill-prompts'

## v1.1.0 — 2026-11-19

### Features

- a Pagefind search example on a demo index
- pagefind.css, a library theme for Pagefind's search UI, and <uvalib-pagefind-search>
- Images examples for the photo grid and page images
- justified rows of real thumbnail links
- an accessible dialog image viewer over plain links
- add uvalib-contents and uvalib-metadata
- library buttons, toggles and search forms for host content
- site-name and site-name-href, also on site-page
- add uvalib-card, uvalib-card-grid and uvalib-pager
- events, hours, filter, date range and bento report actions and failures
- the page chrome reports its links, the Menu and the skip link
- privacy signals, data-uvalib-track, spa="auto", download types
- one opt-out helper for every track* helper, names capped, trackError
- Information alerts stay listed until closed, as on library.virginia.edu
- the alerts example describes <site-alerts>
- report impressions, dismissals, link clicks and load errors
- trackContent and content impressions in <site-analytics>
- show alerts with <site-alerts>; dark alert role tokens
- the library's alerts UI on a shared headless <uvalib-alerts>
- test at least as strictly as Lighthouse; accessibility-first skill
- Breadcrumbs examples, in site-page and from JavaScript
- a breadcrumbs slot between the header and <main>
- a breadcrumb trail at body size

### Fixes

- the Analytics example's log appends entries, so it never shifts the page
- review round — details restore, history, images, and names
- review fixes
- forced-colors outlines for tags and loading results; hold the field's height
- audit and serve the Pagefind example outside the built site
- keep searching where the URL cannot change
- real component tags, disabled, pressed and forced-colors states, dark tokens
- the site name moves under the logo when the links would not fit
- query-aware matching, valid author marks, lang, dir and inline markup
- unsafe links as text, one size, fresh copies, lang and dir
- never adopt an element's own later output
- match hash-only links against the page URL
- keep grid children, name card links, and honor color tokens
- review round — replaceState is never a page view; live privacy checks
- the page's off switch stops page views too
- a moved element keeps the shared headless source; no stale focus move
- review round — safe hrefs, SPA navigate event, list semantics
- library.virginia.edu's link colour; no flash before upgrade

### Performance

- the shared state in its own module; budgets for the reporting components

### Other

- Merge branch 'feat/lightbox' into integrate/etext
- Merge branch 'feat/pagefind-theme'
- Pagefind theme and element against a real index built at test start
- add pagefind 1.5.2 as a devDependency for the search theme's test index
- register the lightbox and the photo grid
- Merge branch 'feat/site-name-buttons'
- Merge branch 'feat/contents-metadata' into integrate/etext
- Merge branch 'feat/cards-pager'
- Merge branch 'feat/analytics-v2'
- alerts follow the opt-outs (no-analytics, the page's off switch)
- Merge branch 'feat/site-alerts'
- register site-alerts.js, budgets, reference
- cancel the modified-click check so CI's page never navigates
- Merge branch 'feat/a11y-testing'
- Merge branch 'feat/breadcrumbs'
- register uvalib-breadcrumbs.js, budget, reference

## v1.0.1 — 2026-11-17

### Fixes

- one-line titles sit right above their author

### Other

- Merge branch 'release/1.0.1'

## v1.0.0 — 2026-11-17

### Features

- Analytics example, a live log of the components' events
- matomo-id (and matomo-url) adds one <site-analytics>
- bento-box, main nav and header report to analytics
- one tracker per page through _paq, and <uvalib-analytics>
- Search results example (bento-box) in the Search group
- migrate <bento-box> and its four sections from bento-box
- search data module, fixtures and test intercept
- infer the week heading's level from the page
- infer the heading level from the page
- Events example in a new Events group
- migrate <events-section> from bento-box
- LibCal events data module, fixtures and test intercept
- dogfood dark mode on the examples page
- the examples menu is the header's main navigation
- Dark mode playground example, audited by Lighthouse CI as System and as Dark
- opt-in dark mode with a Light / Dark / System control
- dark-mode role tokens, with light mode unchanged
- forward no-main-nav, main-nav-label, main-nav-src and the main-nav slot
- show the library main navigation by default
- <site-main-nav> with a bundled snapshot of the library main menu
- version-stamp installs and add install-skill --check
- one examples page with a grouped menu beside a single editor
- group the examples by component and drop Preset.height
- put the alert list in a full-bleed band above <main>
- make the alerts row full-bleed at the top of <header>
- add a Library hours playground preset
- home-page today's hours on the shared data module
- upgrade Drupal's hours placeholders on connect
- weekly hours table on the shared data module
- shared hours data module with test fixtures and routing
- add a Library alerts playground preset
- show live UVA Library alerts by default
- add an alerts slot inside <header>
- add no-footer and leave the footer off the playground
- wrap the playground pages in site-page with site links
- let a site override the utility links with its own site links
- add uvalib-filter and uvalib-date-range search components
- playground site with playground-elements and GitHub Pages workflow
- agent skill for using the components, generated reference, install-skill bin
- port site-page and site-style with single main landmark and light-DOM content handling
- port site-footer with current address, live year, absolute links
- port site-header with accessible utility nav, popover menu, vendor variant
- port site-analytics and site registry
- add UvalibElement base with once-per-document light-DOM styles
- add design tokens synced from Drupal theme and shared styles

### Fixes

- keep early analytics events while site-analytics loads; defer to an existing element
- a reload for the same query is not a new site search
- no global Window._paq declaration in the types
- keep a subject guide's byline line when it has no author
- review round — reload after a mid-load move, escape braces, Label in Name
- events example uses heading-level=2 under its h1
- styled time line keeps two lines; align reservations
- refetch events after an hour; keep override URLs whole
- one card row on error; Retry keeps keyboard focus
- keep the Drupal card geometry with h3 titles
- no layout shift before <site-page> upgrades (link base.css in <head>)
- keep the status line one line tall
- hold the table's height while the hours load
- support hash-routed single-page apps
- keep components inert while dark mode is off
- readable pre-footer links, input text and palette grey in Light
- keep the Theme control on the utility row with long site links
- own the root scheme together, clean up a stray one, and keep the header markup byte-identical
- the site's own content keeps the page's colour scheme
- keep the Theme legend below the Menu popover's rule
- keep the list's height while the hours load
- add heading-level so the section fits under a page h1
- deterministic output and stricter parsing
- raw no-main-nav markup identical to main; main-nav-current
- focus contrast, forced colors, state after changes, SPA current page
- scroll the example menu to the current example
- show the weekly hours table in the gallery
- no midnight flash, per-library info nodes, quieter errors
- recoverable errors, no flash, quieter announcements
- fetch timeout, URL-keyed caches, pre-define endpoint override
- never re-request an alerts URL that already failed
- retry failed alert loads, normalise alerts-src, respect a page's own build
- lay the header out as a grid so the logo row never wraps
- size the playground IDE from its measured top
- give the logo img width and height to stop layout shift
- ignore site links with no text
- restore focus when a uvalib-filter control moves; unstick stacked date-range thumbs
- keep uvalib-filter expansion and focus across filter updates; review fixes
- keep tokens layered, document base-style trade-off, fix publish-cdn flake
- unlayered page-level base styles; skip link inside header landmark (shadow)
- alias sync no longer deletes; first release must be major
- centre footer columns, lint scripts, ignore baseline capture dirs
- restore old page padding, header link colour/offset, footer icon sizes and italic address
- bound share-link decoding, shared page probe, test robustness
- wire push-failure recovery hint into release via runCommands
- export header and footer parts from site-page, run analytics snippet safely, split skill snippets
- keep header define in the CDN site-page entry
- keep SitePage side-effect free and move header/footer imports to the define file
- adopt late pre-footer children in light mode and strip svg ids
- drop unused firstUpdated parameter
- gate anchor() behind @supports and flatten menu wrapper nav
- keep vendor link visible on mobile and anchor popover menu to toggle
- siteLink schemes and site-analytics listener cleanup
- drop unused eslint directives
- silence lint for ported analytics code
- scope and layer light-DOM styles, make installer realm-safe

### Other

- Merge branch 'feat/uvalib-analytics'
- register uvalib-analytics.js, budgets, reference
- Merge branch 'feat/bento-box'
- axe and contrast in a whole page, light and dark
- register bento-box.js and regenerate the reference
- one smaller fetchJson for JSON and text
- all-day and multi-day in Tokyo too; forced colors
- axe and contrast in a whole page, light and dark
- move fetchJson and the New York date helpers to src/data
- include the hidden .lighthouseci folder in the failure artifact
- keep the Lighthouse reports when the Lighthouse job fails
- let Lighthouse's Chrome keep its sandbox on Ubuntu 24.04 runners
- run Lighthouse on pushes to main and on demand
- Lighthouse CI over a standalone page per playground example
- gzip size budgets for every CDN entry
- audit uvalib-filter, uvalib-date-range and the header menu in use
- fail axe runs on every impact level and audit whole pages
- alerts stacking with the main nav; history checks via the Navigation API
- keep agent worktrees under .claude/ out of lint and git
- register site-main-nav as a CDN and npm entry, export SiteMainNav
- update the header snapshot for the default main navigation
- type the alert show values instead of an unused array
- give browser tests a 5s default timeout
- real hours in the 2027-03-07 fixture week
- register the three hours entries
- New York and Tokyo time-zone runs at day and DST edges
- block service workers in test browsers and stub alerts in baselines
- add the alerts slot to the shadow header snapshots
- route the alerts CDN to a local stub in every browser context
- make page-probe errors name their URL and skip third-party blips
- assert the vendor header matches main's markup with site links
- use the image's n in the release build (standard:7.0 already ships it)
- capture npm view stdout and stderr separately in release skip-check
- split npm release into verify and publish jobs and drop manual dispatch
- drop npm publishing and the SSM token from the CDN release build
- publish npm from GitHub Actions with trusted publishing
- check for repo tokens before any install-phase code runs
- fail closed on injected repo tokens and document the npm token exposure
- move releases to the Terraform CodePipeline and PR CI to GitHub Actions
- bump Pages workflow actions to Node 24 majors
- left-edge stacked thumbs drag
- drop stale BOV baseline axe/meta; controlled A/B replaces it
- add compare-baseline script (pixelmatch) and --node-fetch capture flag
- guard empty builds, release only tags on main, pin n, push-failure hint
- split CI/release projects, create-only resumable CDN publish, annotated release tag
- release script, CodeBuild buildspec, CloudFormation template
- CDN build with shared chunks and manifest.json
- npm package exports, css emit, custom-elements manifest
- scaffold project and capture BOV baseline
