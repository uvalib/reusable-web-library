# Convert an HTML deck

Use the workflow for impress.js, reveal.js, Slidy, or hand-built HTML decks. The mapping and worked
example below cover impress.js details.

## Migration workflow

1. Identify the original slide order, fragment IDs, notes, themes, controls and demos. Keep the
   original available for comparison until the conversion passes verification.
2. Start with the [deck setup](deck-setup.md), including the viewport and pre-upgrade reader
   snippet. Load the dedicated slide module and stylesheet. Replace the old framework scripts,
   viewport settings, and theme with the deck assets and remove unused dependencies.
3. Convert slides to direct child sections in the same order, preserving each ID. For an impress.js
   stage, rescale x and z by the new-to-old width ratio and y by the height ratio. Preserve rotation
   and scale. Remove a synthetic overview step when the built-in overview serves the same purpose.
4. Match speaker notes to the slide heading and order, preserving timings where available. Use
   [slide layouts](slide-layouts.md) for the presentation, with deck CSS in em for any gaps. Give
   each slide a heading. Replace icon fonts with inline SVG or text and use buttons for actions.
5. Replace framework-specific navigation and pacer logic with the built-in features. Bind demos
   to the new slide events and keep offline fallbacks. Preserve old fragment formats where needed
   with a redirect, and add the reader or QR link if the publishing workflow calls for it.
6. Compare slide count and IDs, saved links, notes, demos online and offline, and the map shape
   if using the stage. Complete the [deck verification checks](verification.md).

## Impress.js mapping

| impress.js deck                                                   | `<uvalib-slides>`                                                                                                                       |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `<div id="impress" data-width="1160" data-height="720" …>`        | `<main><uvalib-slides theme="navy" effects="stage" pacer="30m" hosted-url="…">`; `data-width`, `-height`, `-perspective`, `-*-scale` go |
| `<div id="…" class="step">`                                       | `<section id="…">`, same id, plus a layout class                                                                                        |
| `data-x`, `data-y`, `data-z`, `data-scale`, `data-rotate(-x/-y)`  | kept; on a 1160×720 canvas, x and z × 1920/1160 (≈1.655), y × 1080/720 (1.5), rounded; scale and rotations unchanged                    |
| the `overview` step (`data-scale="5.2"`)                          | deleted: Esc shows the map; its links move to the closing slide                                                                         |
| `impress:stepenter` / `impress:stepleave` on a step               | `slideenter` / `slideleave` on the section                                                                                              |
| `impress:stepenter` on `#impress`                                 | `uvalib-slides-change` on the deck (or `slideenter`, which bubbles)                                                                     |
| `.step.active`                                                    | `deck.slides[deck.index] === el`                                                                                                        |
| `api.next()`, `api.prev()`, `api.goto(id)`                        | `deck.next()`, `deck.prev()`, `deck.goTo(id)`; `api.goto("overview")` becomes `deck.openOverview()`                                     |
| `#impress-nav`: prev/next, counter, progress bar, overview button | deleted: built in                                                                                                                       |
| the auto-pacer (P, duration select, auto-advance, status pill)    | deleted: `pacer="30m"`, `pacer-advance`, the presenter view's status                                                                    |
| `SPEAKER-NOTES.md`, `## N. Title (m:ss)`                          | `<aside class="notes">` in slide N, matched by heading and order; time as its first line                                                |
| Font Awesome (`<i class="fa-…">`, also in scripts)                | inline SVG (`aria-hidden="true"`) or text; the cdnjs link goes                                                                          |
| the dark glass theme (`css/presentation.css`, Google Fonts)       | `theme="navy"`, layout classes, a small `deck.css` in em for what they lack                                                             |
| inline `style=""` (172 of them)                                   | layout classes and deck classes                                                                                                         |
| demos (sandbox, live toolbox, flow, copy cards, recorded answers) | kept as page scripts, started and stopped on the slide events                                                                           |
| embedded sites (`<iframe … loading="lazy">`)                      | `uvalib-slide--embed`: kept, with `title`, an `<h2>` and a "(new tab)" link on the slide                                                |
| `#/id` links                                                      | `#id`; a one-line `<head>` redirect keeps old links                                                                                     |

## Hoo Helper worked example

The deck in `ai-images-pres` (`index.html`, with `speaking-in-code.html`, the older technical talk,
built the same way) is impress.js: 22 `.step` divs inside `#impress` (`data-width="1160"`
`data-height="720"`), a dark glass theme in `css/presentation.css`, Font Awesome from cdnjs, demos in
`js/presentation.js` with offline answers in `js/recorded-responses.js`, and notes in
`SPEAKER-NOTES.md`. Work on a copy or a branch; the original stays as it is until the new one has
passed the [verification checks](verification.md).

### Positions on the 1920×1080 stage

The old canvas is 1160×720 (not 16:9). Multiply `data-x` (and `data-z`) by 1920 / 1160 ≈ 1.655 and
`data-y` by 1080 / 720 = 1.5, rounded, so the gaps between slides keep their proportions. Keep
`data-scale` and every `data-rotate*` as they are. `data-z="0"` and `data-scale="1"` are the
defaults: drop them.

| #   | id                  | impress x, y | new `data-x`, `data-y` |
| --- | ------------------- | ------------ | ---------------------- |
| 1   | `title`             | 0, 0         | 0, 0                   |
| 2   | `ai-disclosure`     | 1400, 0      | 2317, 0                |
| 3   | `how-it-started`    | 2100, -950   | 3476, -1425            |
| 4   | `the-question`      | 2800, 0      | 4634, 0                |
| 5   | `what-is-mcp`       | 4200, 0      | 6952, 0                |
| 6   | `mcp-provides`      | 5600, 0      | 9269, 0                |
| 7   | `toolbox`           | 0, 950       | 0, 1425                |
| 8   | `knowledge-bases`   | 700, 1425    | 1159, 2138             |
| 9   | `ask-sandbox`       | 1400, 950    | 2317, 1425             |
| 10  | `not-just-ai`       | 2800, 950    | 4634, 1425             |
| 11  | `meet-hoo-helper`   | 4200, 950    | 6952, 1425             |
| 12  | `how-it-works`      | 5600, 950    | 9269, 1425             |
| 13  | `example-room`      | 0, 1900      | 0, 2850                |
| 14  | `example-bus-excel` | 1400, 1900   | 2317, 2850             |
| 15  | `live-buses`        | 2800, 1900   | 4634, 2850             |
| 16  | `group-threads`     | 4200, 1900   | 6952, 2850             |
| 17  | `slack-search`      | 5600, 1900   | 9269, 2850             |
| 18  | `keeping-honest`    | 0, 2850      | 0, 4275                |
| 19  | `model-choice`      | 2100, 2375   | 3476, 3563             |
| 20  | `whats-next`        | 1400, 2850   | 2317, 4275             |
| 21  | `try-it-qa`         | 2800, 2850   | 4634, 4275             |
| 22  | `overview`          | 2800, 1425   | removed (see below)    |

Step 22, `overview` (`data-z="4400" data-scale="5.2"`), is impress's map. Esc gives the map now
(the stage's overview with `effects="stage"`, else the All slides dialog), so delete the step. Its
four links ("Back to title", "Live sandbox", …) are ordinary `#id` links and still work; move them
to a closing slide if you want them, next to a `<uvalib-qr>` for the hosted copy.

### Notes: SPEAKER-NOTES.md to `<aside class="notes">`

`## 1. Title (0:30)` to `## 21. Your turn (3:00+)` are the 21 slides in DOM order (the overview
step has none). Match by the heading's words, not by the HTML comments in `index.html`, whose
numbers repeat ("4. THE QUESTION", "4. WHAT IS MCP"). Keep the time and the _(live)_ /
_(embedded site)_ marks as the first line of the notes. "Before you start" and "If something goes
wrong" are not slide notes: put them in the title slide's notes (the presenter view shows them
before the talk) and keep a copy in the repo's README. The notes refer to slides by number ("the
sandbox (slide 9)", "slides 10 and 15"): check those numbers against the converted deck.

#### Before and after: the title slide

Before (impress, inline styles, Font Awesome):

```html
<div id="title" class="step title-slide" data-x="0" data-y="0" data-z="0" data-scale="1">
  <div class="institution-pill">
    <i class="fa-solid fa-building-columns" style="color: var(--accent-cyan);"></i>
    UVA Library Staff Presentation &nbsp;|&nbsp; October 2026
  </div>
  <h1 style="font-size: 3.3rem;">Hoo Helper &amp; the Library's MCP Servers</h1>
  <p class="hero-subtitle">How an AI assistant in Slack gets <em>real</em> answers …</p>
  <div
    style="display: flex; gap: 12px; justify-content: center; margin-top: 10px; flex-wrap: wrap;"
  >
    <span class="tag cyan"><i class="fa-solid fa-plug"></i> What MCP is</span>
    …
  </div>
  <div style="margin-top: 36px; font-size: 0.9rem; color: var(--text-muted);">
    Press <kbd>Space</kbd> or <kbd>→</kbd> to begin &nbsp;|&nbsp; 30 minutes, questions welcome
  </div>
</div>
```

After (layout class, utilities, no inline styles; the topic list is a list, styled by the deck's
own `deck.css` in em):

```html
<section id="title" class="uvalib-slide--title">
  <p class="uvalib-slide__kicker">UVA Library staff presentation · October 2026</p>
  <h1>Hoo Helper &amp; the Library's MCP Servers</h1>
  <p class="uvalib-slide__lede">
    How an AI assistant in Slack gets <em>real</em> answers from library systems, and why the
    plumbing behind it matters more than the bot
  </p>
  <ul class="deck-topics">
    <li>What MCP is</li>
    <li>The library's toolbox</li>
    <li>Meet Hoo Helper</li>
    <li>Try it live</li>
  </ul>
  <p class="uvalib-slide__footer">Doug Chestnut · 30 minutes, questions welcome</p>
  <aside class="notes">
    <p>0:30</p>
    <ul>
      <li>MCP is the plumbing; Hoo Helper is the faucet we built to test it.</li>
    </ul>
  </aside>
</section>
```

The "Press Space or → to begin" line goes: the deck's own controls and the `?` dialog say it. The
presenter's name moves from a tag into the footer.

## Before and after: an embedded site

Before: the slide's title is a `<div>` (no heading), the link opens a new tab without saying so in
words the screen reader hears first, and the size is fixed in px.

```html
<div id="not-just-ai" class="step live-search-step" data-x="2800" data-y="950" data-z="0">
  <div class="live-search-header">
    <div class="live-search-title">
      <i class="fa-solid fa-chart-line" style="color: var(--accent-emerald);"></i>
      MCP without AI: the occupancy site uses the same tools
    </div>
    <div class="live-search-actions">
      <span class="tag emerald"><i class="fa-solid fa-bolt"></i> no AI in the loop</span>
      <a href="https://occupancy.library.virginia.edu" target="_blank" class="btn-link cyan" …>
        <i class="fa-solid fa-external-link"></i> Open in new tab
      </a>
    </div>
  </div>
  <div class="live-iframe-wrapper">
    <iframe
      src="https://occupancy.library.virginia.edu"
      class="live-search-frame"
      title="UVA Library occupancy site"
      loading="lazy"
    ></iframe>
  </div>
</div>
```

After:

```html
<section id="not-just-ai" class="uvalib-slide--embed" data-x="4634" data-y="1425">
  <h2>MCP without AI: the occupancy site uses the same tools</h2>
  <p class="uvalib-slide__lede">
    No AI in the loop.
    <a href="https://occupancy.library.virginia.edu" target="_blank" rel="noopener"
      >Open the occupancy site (new tab)</a
    >
  </p>
  <iframe
    src="https://occupancy.library.virginia.edu"
    title="UVA Library occupancy site"
    loading="lazy"
  ></iframe>
  <aside class="notes">
    <p>1:00 (embedded site)</p>
    <ul>
      <li>occupancy.library.virginia.edu is built from the same gate-count tools, no AI at all.</li>
      <li>One fix to the counting logic improves both the website and the bot.</li>
      <li>If the frame is blank, use the link.</li>
    </ul>
  </aside>
</section>
```

`uvalib-slide--embed` (see [slide-layouts.md](slide-layouts.md)) sizes the frame to the rest of the
slide, with a border and a white background while it loads; the reader view and print show the
link instead of the frame.

The element lazy-loads iframes on slides that are not current (it adds `loading="lazy"` where
there is none). Keys typed while the frame has focus stay in the frame: click the slide outside it
to get the deck's keys back.

### Demos on slide events

impress fired `impress:stepenter` / `impress:stepleave` on the step and marked it `.active`. Now
`slideenter` and `slideleave` fire on the `<section>` (they bubble; `detail` is `{ index, id }`),
and `uvalib-slides-change` on the deck for every move after the first. The first `slideenter`
fires as the element starts, which can be before `DOMContentLoaded`, so attach the listeners in a plain script
at the end of `<body>` (not in a `DOMContentLoaded` handler), and cover the case where the slide is
already current:

```html
<script>
  const deck = document.querySelector('uvalib-slides');
  /** Run enter() when slide `id` is shown (once per visit) and leave() when it goes. */
  function onSlide(id, enter, leave) {
    const el = document.getElementById(id);
    if (!el) return;
    let on = false;
    const start = () => {
      if (!on) {
        on = true;
        enter();
      }
    };
    el.addEventListener('slideenter', start);
    el.addEventListener('slideleave', () => {
      on = false;
      leave?.();
    });
    customElements.whenDefined('uvalib-slides').then(() => {
      if (deck.slides[deck.index] === el) start();
    });
  }
</script>
```

`initHowFlow` then becomes `onSlide('how-it-works', play, () => clearInterval(timer))`, replacing
its `impress:stepenter` / `impress:stepleave` listeners and the `classList.contains("active")`
check; the old `onStepEnter(stepId, fn)` helper becomes `onSlide(stepId, fn)`. Under
`prefers-reduced-motion: reduce`, light every step at once instead of one every 1.4 s.

What else changes in `js/presentation.js`:

- Delete `impress()`, `api.init()`, the counter and progress code, the `navPrev` / `navNext` /
  `navOverview` handlers and all of `initSmartAutoPacer` (its P key handler too, or P toggles twice).
  Where a demo still needs to move the deck: `deck.next()`, `deck.prev()`, `deck.goTo('toolbox')`,
  `deck.openOverview()` for `api.goto("overview")`.
- The pacer's duration select (20 to 40 min, 30 selected) becomes `pacer="30m"` on the deck, and
  its auto-advance `pacer-advance`. Its "On track" pill is in the presenter view now.
- `initLiveToolbox`, `initAskSandbox` and the recorded fallback stay as they are: they fill the
  toolbox and sandbox slides on load and fall back to `RECORDED_RESPONSES`, with the "recorded"
  badge in words. Keep `js/recorded-responses.js`.
- Icons written by script (the sandbox presets' `icon: "fa-clock"`, the copy hint's `fa-check`)
  need the same inline SVG (or no icon) as the markup.
- Clickable `<div>`s (the `hoo-query-card` copy cards, the `flow-step` boxes) become
  `<button type="button">`, so they work by keyboard; the deck leaves Space and Enter to a focused
  button. "Copied!" goes in a `role="status"` element as well as on the card.
- `initMCPSandbox` and `initPromptRecipeSwitcher` find nothing in `index.html` and return early:
  their slides are in `speaking-in-code.html`. `initVectorCanvas` finds no `#vectorCanvas` in
  either deck. Keep each only in the deck that has its slide.

None of these demos takes arrow keys or horizontal drags, so none needs
`data-slides-keys="ignore"`: the deck already leaves keys alone in fields, buttons and iframes.

### Old links

impress wrote the hash as `#/id`; the deck reads `#id`, so a saved `…/#/ask-sandbox` link would
open the first slide. One line in `<head>` keeps old links working:

```html
<script>
  if (location.hash.startsWith('#/')) history.replaceState(null, '', '#' + location.hash.slice(2));
</script>
```

### The theme

- Delete the Google Fonts import (Inter, Outfit, Fira Code): Franklin Gothic comes from the Typekit
  kit, code uses slides.css's monospace stack.
- Delete the `body` gradients and grid, `.step`'s glass (`backdrop-filter`, translucent background,
  shadow), `#impress-nav` and its CSS. `theme="navy"` gives the projector look.
- The six accents (cyan, violet, blue, amber, rose, emerald) become the navy theme's colours:
  orange for decoration, text in `--uvalib-slide-text` / `--uvalib-slide-heading`. Where a colour
  sorted cards (the six systems, the disclosure cards), the card's own heading already says which
  is which; keep it that way, not colour alone.
- The 172 inline `style=""` attributes go: layout classes first, then a few classes in `deck.css`.
  Old sizes were rem on a 1160px canvas: 1rem there is about 0.83em of a slide. Text set at
  0.8rem to 0.9rem (most lists and footnotes here) would be about 0.7em: below the slide's 1.25em
  body text, which is the sign of a slide holding too much. Split it rather than shrink it.
- The `pulseGlow` and `live-pulse` animations loop forever: put them under
  `@media (prefers-reduced-motion: no-preference)` or drop them.
- The three photos on `example-room` all have `alt="Alderman Library"`: write an alt for each.
