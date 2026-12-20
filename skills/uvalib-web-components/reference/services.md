# Hours, reservations, occupancy, loans and events

## Library hours

Use these only on library.virginia.edu (or with the data endpoints repointed): the library list is the site's own same-origin Drupal JSON:API, so on any other origin they show "Hours are unavailable right now.".

- Home page: `<site-hours-section limited no-shadow-dom no-style>` from `site-hours-section.js`. `limited` keeps libraries with a priority placement; `place-type` (`Library`, `space`, `other-professional`) keeps one type. It fires `got-library-hours` then `got-libraries` (`detail: { message }`).
- /hours: keep Drupal's `<div type="library-weekly-hours" library-slug="…" no-shadow-dom no-style>` placeholders and add one `<library-hours-setup>` from `library-hours-setup.js` (it also registers `<library-weekly-hours>`). Do not hand-convert the placeholders.
- `<library-weekly-hours>` attributes: `library-slug`, `week-count` (0 is this week), `hide-building-hours`, `heading-level` (`headinglevelstart` is an old alias), `refresh-every` (ms). Harrison is a special case: the setup element adds `hide-building-hours` for `library-slug="harrison"` because its building calendar is also one of its spaces.
- Dates are America/New_York; today's column has `aria-current="date"`. Do not compute dates yourself.
- Inside an MCP App (no fetching allowed), pass the data in instead: `no-fetch` in the HTML, then `data = { libraries, hours }` (the upstream JSON:API and LibCal answers) or the simple shape `{ libraries: [{ id, name, url, days: [{ date, status, open, close }] }] }`; see [reference/mcp-apps.md](mcp-apps.md). `<events-section>` and `<site-alerts>` take `data` the same way. Answer a `uvalib-data-request` with `el.supply(e.detail.request, { data } | { error: true })`, never by setting `data`/`error` from it: `supply` ignores an answer the element no longer wants (the visitor paged on or back, issue #89).
- Off library.virginia.edu (local development, another origin), repoint the data before the define script runs with `window.uvalibHoursEndpoints = { libraries: '…', hours: '…' }`, or afterwards by assigning the class's static `endpoints`. Do not copy the hours data into the page.
- Migrating Drupal: `…/web-components/cdn-vX.Y.Z/@uvalib/site-hours/<file>.js` becomes `https://unpkg.internal.lib.virginia.edu/web-components/v1/<file>.js` for `site-hours-section`, `library-weekly-hours` and `library-hours-setup`; the markup stays. `library-daily-hours` is not migrated.

```html
<script
  type="module"
  src="https://unpkg.internal.lib.virginia.edu/web-components/v1/library-hours-setup.js"
></script>
<div type="library-weekly-hours" library-slug="clemons" no-shadow-dom no-style></div>
<library-hours-setup></library-hours-setup>
```

## Booking time slots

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

A grid of bookable times (study rooms, equipment, consultations; LibCal-style) is `<uvalib-time-slots>` (`uvalib-time-slots.js`), never a hand-built table of buttons or a grid of checkboxes.

```html
<uvalib-time-slots id="rooms" label="Study room availability" item-label="Room"></uvalib-time-slots>
<script type="module">
  const el = document.querySelector('#rooms');
  el.rules = { slotMinutes: 30, minMinutes: 60, maxMinutes: 180 };
  el.items = [
    {
      id: 'room-314',
      name: 'Room 314',
      details: 'Seats 6',
      slots: [
        { start: '2026-12-14T10:00:00-05:00', status: 'free' },
        { start: '2026-12-14T10:30:00-05:00', status: 'taken' },
        { start: '2026-12-14T11:00', status: 'not-allowed', reason: 'outside opening hours' },
      ],
    },
  ];
  el.addEventListener('change', (e) => console.log(e.detail.selection)); // { itemId, start, end, minutes } or null
</script>
```

- Data in by property only (`items`, `rules`); it fetches nothing. Fetch availability in the host. Treat `change` as an edit only. Set `review-action` to open your review dialog on `uvalib-time-slots-review` using `event.detail.selection`. Return focus on Cancel and revalidate on the server before booking. `status` is `free`, `unknown`, `taken` or `not-allowed` with an optional `reason` in words (never a person's name). Times without an offset are New York times; everything is shown in America/New_York: do not convert times yourself.
- It is an ARIA data grid with one tab stop (arrows, Home/End, Page Up/Down for days), each slot's state in words and a mark, a visible summary and its own polite live region: do not add keyboard handling, live regions or colour-only states. Under 36rem of its own width (or `view="list"`) it lays itself out as a list of free times.
- For free windows only, import `slotsFromFreeWindows` from `@uvalib/web-components/time-slots.js`. Assign `el.items = slotsFromFreeWindows(date, 15, rows)` and `el.rules = { slotMinutes: 15 }`. Supply a New York date and rows with `id`, `name` and `windows` containing ISO start and end with offsets. Unreported intervals stay unknown and unselectable.
- Several days: put them all in `items` (one shows, with Previous/Next day), or set `request-days` and answer `uvalib-time-slots-day` (`available: false`) by setting `loading`, then `items`. `selection` and `clearSelection()` set it from script without an event. README: "Time slots (booking)".

## Popular times

How busy a library (or a floor, a space) usually is, hour by hour for each weekday, with now marked and a live comparison, is `<uvalib-popular-times>` (`uvalib-popular-times.js`), never a hand-drawn bar chart or a chart library.

```html
<uvalib-popular-times id="busy" label="Popular times at Clemons Library"></uvalib-popular-times>
<script type="module">
  const el = document.querySelector('#busy');
  el.days = {
    mon: {
      hours: [
        { hour: 7, value: 8 },
        { hour: 14, value: 100 },
        { hour: 25, value: 10 },
      ],
    }, // 25: 1am, after midnight
    fri: {
      hours: [
        { hour: 9, level: 'a-little-busy' },
        { hour: 10, level: 'busy' },
      ],
    },
    sat: { closed: true },
  };
  el.now = { comparison: 'busier', value: 92, updated: '2026-12-15T14:25:00-05:00' };
  // Today so far (optional): past hours only are drawn; the current one is the live bar.
  el.today = {
    date: '2026-12-15',
    hours: [
      { hour: 7, value: 5 },
      { hour: 13, level: 'very-busy' },
    ],
  };
</script>
```

- Data in by property only (`days`, `now`, `today`, `labels`); it fetches nothing. `value` is 0–100 of the place's own busiest hour; `level` is `not-busy`, `a-little-busy`, `busy` or `very-busy` (floorplan busyness ids). A level gives the words, a value the height; values alone get words by fixed thresholds (under 25 Not busy, 25–49 A little busy, 50–74 Busy, 75+ Very busy). Hours 24–29 are after midnight, part of that day's opening. Closed days say "Closed on Saturday" in words.
- It renders its own heading (`label`, `heading-level`), the day buttons (one tab stop, `aria-pressed`, today marked), the chart as one image named by a sentence, a "Show as a table" toggle and the live line ("Live: busier than usual, updated 5 minutes ago", its age kept current each minute, never announced): do not add a table, a live region, keyboard handling or a timer. `day` picks the day (default today in New York); `view="table"` starts on the table; `labels` changes the comparison words; `stale-after` (minutes, default 120) is when the live reading is said to be possibly out of date (“…, updated 3 hours ago, may be out of date”, the live bar outlined only). The table's caption says the times are Eastern Time.
- Under 308px of its own width (an MCP App's padded 288px) the days become one 44px row by themselves, "Previous day", the day's name ("Tuesday, today") and "Next day" (Enter, Space, Left/Right step; Home Monday, End Sunday; wraps), and the live age is short on screen ("5 min ago", "3 hr ago"; full words for screen readers). `day-control="stepper"` or `"buttons"` forces either form; leave it unset in an App. Don't build your own day picker or shorten the age yourself.
- `today` (`{ hours: [{ hour, value?, level? }], date?, summary? }`, same rules as `days`; levels or relative values, never counts) draws today's past hours as narrow hollow bars over the usual ones, on today's chart only (later hours ignored; a `date` other than today's opening day, `YYYY-MM-DD` New York, drops it). The table gains a Today column (the live reading on the current hour), and the chart's name a sentence by a fixed rule ("Quieter than usual in the morning.", "Busier than usual most of the afternoon.", "About as busy as usual today so far."; nothing under two hours) or your `today.summary`. Don't draw today's curve or write that sentence yourself.
- A key under the bars ("Usually", "Now" when the live bar is drawn, "Today so far" when today's marks are) is on by default, one row at 288px, inside the chart's image (not read twice; the name says the same). `hide-key` removes it; `labels.usually` / `now` / `todaySoFar` / `today` reword the key and the table for a floor or a room. Don't add your own legend.
- About 220px tall at 320px and at 288px of its own width (the stepper and the short age), of which the key is about 20px; up to about 245px with base.css's 17px root and a stale reading (`hide-key`: 20px less); the table view grows. `--uvalib-popular-times-min-height` holds room before it upgrades (about 14rem, 13rem with `hide-key`).
- Listen for `uvalib-popular-times-day-change` (`detail: { day }`). It reports `day-change` (the day number, 1–7) and `show-table`/`show-chart` itself, never the place's name.

## Loans and holds

A loan's or hold's status in an account view (checkouts, holds, requests; a page or an MCP App) is `<uvalib-loan-status>` (`uvalib-loan-status.js`), never your own date text, "overdue" logic or coloured badge.

```html
<ul>
  <li>Middlemarch <uvalib-loan-status due="2026-12-01"></uvalib-loan-status></li>
  <li>Persuasion <uvalib-loan-status badge due="2026-12-21"></uvalib-loan-status></li>
  <li>
    Bleak House <uvalib-loan-status recall-due="2026-12-22" due="2027-01-20"></uvalib-loan-status>
  </li>
  <li>Beloved <uvalib-loan-status state="ready" pickup-by="2026-12-28"></uvalib-loan-status></li>
  <li>Wolf Hall <uvalib-loan-status state="waiting" queue-position="2"></uvalib-loan-status></li>
</ul>
```

- Attributes: `due` (ISO 8601; a date alone is due by the end of that New York day), `state` (`due`, `overdue`, `recalled`, `lost`, `claims-returned`, `in-transit`, `ready`, `waiting`; omit it for a loan: a past `due` says overdue by itself), `recall-due` (wins over `due`; alone it marks a recall), `pickup-by` (with `ready`), `queue-position` (with `waiting`), `soon-days` (default 7, inclusive), `now` (pins the clock; without it the line keeps itself current) and `badge` (opt-in pill with a glyph per tone; AAA text).
- Words, New York dates in `<time datetime>`, the year only when it is not this year: "Due December 22, 2027", "Due today at 3pm", "Due tomorrow, Saturday, December 19", "Due in 3 days, Monday, December 21", "Overdue since December 1" / "since yesterday" / "since 9am today", "Recalled: return by January 5, 2027", "Recalled: overdue since December 15", "Marked lost", "Reported as returned", "Ready for pickup until December 28", "Ready for pickup, last day today", "Pickup ended yesterday", "In transit to the pickup location", "Waiting, number 2 in line" / "next in line", "No due date". New York 00:00 and 23:59 count as the whole day; other times are shown. `Z` is UTC (`T00:00:00Z` is 7pm the day before in New York): send a date alone for a date.
- Inline, no role, not a live region: put it in your own `<li>` or table cell, or in another component's list item; do not wrap it in `role="status"` or `aria-live`.
- Sort with the read-only `rank` (0 overdue, 1 recalled, 2 lost, 3 claims returned, 4 due soon, 5 ready, 6 due later, 7 pickup ended, 8 in transit, 9 waiting, 10 no date), or without the element with `loans.js` (CDN `…/web-components/v1/loans.js`, npm `@uvalib/web-components/loans.js`; not in the package root; no imports): `list.sort((a, b) => compareLoanStatus(a, b, now))` (rank, then the earliest date), `loanStatusText(item, now)`, `loanStatusRank(item, now)`, `loanStatus(item, now)` (`{ kind, rank, tone, text, parts }`), with `item` `{ due, state, recallDue, pickupBy, queuePosition, soonDays }`.
- It reports no analytics (it is not interactive).

## Library events

- `<events-section>` from `events-section.js`: upcoming events from LibCal (`cal.lib.virginia.edu`, which allows any origin, so it works on any site) as cards. Attributes: `limit` (default 8), `category` (LibCal category id), `query` (search), `heading-level` (1 to 6; leave it unset: it defaults to one below the nearest preceding heading in the page, or 3), `max-title-length` (old pages only: titles already clamp to three lines). Read `state` (`loading`, `ready`, `empty`, `error`). Dates and times are America/New_York; do not compute them yourself.
- On library.virginia.edu use `no-shadow-dom no-style`: the Drupal theme styles its classes (`event-container`, `event-url`, `event-title`, `event-date`, `event-time`). In light DOM the element installs one unlayered rule giving `.event-title` a 1rem top margin, so the theme's `h3` margin does not change the cards; do not override it or restyle the headings to compensate. Repoint the data with `window.uvalibEventsEndpoints = { events: '…', search: '…' }` before the define script, or the class's static `endpoints`.
- Migrating Drupal: `…/web-components/cdn-v2.0.8/@uvalib/bento-box/events-section.js` (or `https://unpkg.com/@uvalib/cdn-builds@1.0.2/build/events-section.js`) becomes `https://unpkg.internal.lib.virginia.edu/web-components/v1/events-section.js`; the markup stays (card headings follow the page's own headings, so no `heading-level` is needed), and drop the inline script that set `max-title-length`.

## Search results

- `<bento-box>` from `bento-box.js`: library.virginia.edu/search, a search bar and result sections from the Virgo catalog and articles, the subject guides and the library website. Attributes: `limit` (default 5, per section), `boxes` (default `catalog,articles,libguides,website`; a comma list or a JSON array), `search-describe`, `no-result-describe`, `placeholder`, `query` (used only when the URL has no `?q=` / `?query=`), `heading-level` (leave it unset: `<h2>` then `<h3>` under the page's `<h1>`). The query comes from `?q=`; searching pushes `?q=` and Back restores it; with no query nothing is fetched. Each section has a read-only `state` (`loading`, `ready`, `empty`, `error`).
- The website section reads Drupal's `/jsonapi/index/default_index`, which sends no CORS headers: off library.virginia.edu use `boxes="catalog,articles,libguides"`. Repoint sources with `window.uvalibBentoEndpoints = { authorize, catalog, articles, guides, website }` before the define script, or the class's static `endpoints`. Never render the sources' HTML yourself; the element already shows it as text.
- On library.virginia.edu use `no-shadow-dom no-style` inside the page's `.uvalib-bento-search` body class: the Drupal theme styles its classes (`bento-search-bar`, `bs-header`, `bs-results-container`, `bs-results--block`, `bs-results--header`, `bs-results--list`, `ul-0`, `ul-1`, …).
- Migrating Drupal: `…/web-components/cdn-v2.2.38/@uvalib/bento-box/bento-box.js` becomes `https://unpkg.internal.lib.virginia.edu/web-components/v1/bento-box.js`; the markup stays (`<bento-box no-style no-shadow-dom limit="3">`).
