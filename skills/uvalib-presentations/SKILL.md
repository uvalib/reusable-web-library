---
name: uvalib-presentations
description: Use when building, presenting, hosting or converting a UVA Library slide deck, presentation or talk with <uvalib-slides> and slides.css from @uvalib/web-components - deck markup (sections, speaker notes in <aside class="notes">, the title, section, two-column, quote, image and code layouts, the light and navy themes), presenting (keyboard shortcuts, presenter view, pacer, full screen, demos on slide events), the opt-in 3D stage (effects="stage") and reduced motion, and after the talk (reader view, print or PDF with notes, a <uvalib-qr> link to the slides, static hosting). Also when converting an impress.js or other HTML slide deck (reveal.js, Slidy, hand-built) to <uvalib-slides> - steps to sections, data-x/y/z/scale/rotate positions rescaled, notes from a SPEAKER-NOTES.md, the deck's own demos on the slide events, Font Awesome icons to inline SVG. Covers loading it as its own import (not part of the main bundle), CDN vs npm, version pinning, WCAG 2.2 AA accessibility and a verification checklist.
---

# UVA Library presentations with `<uvalib-slides>`

`<uvalib-slides>` is a talk in the UVA Library look: each direct child `<section>` is a slide on a
16:9 stage, letterboxed and scaled to the window (it never reflows). It brings the keys, the
controls, the URL per slide, the presenter view, the pacer, the reader view and print. `slides.css`
holds the Library look (Franklin Gothic, UVA navy and orange), the layout classes and the rules
that apply before the script runs.

Accessibility rule: a deck meets **WCAG 2.2 AA at minimum and aims for AAA**, like every Library
page. The element is built and tested to that bar; the slides' content, the deck's own CSS and its
demos must keep it (section 8).

For everything else on a Library page (and the full attribute lists of every component), use the
`uvalib-web-components` skill. Markup for each layout: [reference/slide-layouts.md](reference/slide-layouts.md).
A worked conversion of a real impress.js deck: [reference/impress-conversion.md](reference/impress-conversion.md).

## 1. When to use

- A new talk, a class session or an event deck that should look like the Library and live on the web.
- Presenting, rehearsing, hosting or sharing an existing `<uvalib-slides>` deck.
- Converting an impress.js deck (section 7) or another HTML deck (reveal.js, Slidy, hand-built: the
  same mapping, slide by slide).

Not this skill:

- An ordinary page, an event page or a poster with a QR code: `uvalib-web-components` (`<site-page>`,
  `<uvalib-qr>`).
- A deck that will be edited by several people in a slide app, handed out as a .pptx, or that leans on
  animations per bullet: keep it in PowerPoint or Google Slides. `<uvalib-slides>` has no builds
  (bullets appearing one by one) and no slide editor.

## 2. Load it

A deck is a page of its own: no `<site-page>`, no header or footer. `uvalib-slides.js` and
`slides.css` are **their own import**: not in the package index, not in `base.css`, never loaded by
`<site-page>` or `<site-style>`. Never expect the main bundle to bring them.

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Hoo Helper and the Library's MCP servers</title>
    <script>
      if (/[?&]view=read(&|$)/.test(location.search))
        document.documentElement.dataset.uvalibSlidesView = 'read';
    </script>
    <link rel="stylesheet" href="https://use.typekit.net/oym8nvz.css" />
    <link
      rel="stylesheet"
      href="https://unpkg.internal.lib.virginia.edu/web-components/vX.Y.Z/base.css"
    />
    <link
      rel="stylesheet"
      href="https://unpkg.internal.lib.virginia.edu/web-components/vX.Y.Z/slides.css"
    />
    <script
      type="module"
      src="https://unpkg.internal.lib.virginia.edu/web-components/vX.Y.Z/uvalib-slides.js"
    ></script>
  </head>
  <body>
    <main>
      <uvalib-slides
        theme="navy"
        pacer="30m"
        hosted-url="https://static.lib.virginia.edu/talks/hoo-helper/"
      >
        <section id="title" class="uvalib-slide--title">
          <h1>Hoo Helper</h1>
          <aside class="notes"><p>Welcome; questions at the end.</p></aside>
        </section>
      </uvalib-slides>
    </main>
  </body>
</html>
```

- The deck goes inside `<main>`, the only one on the page.
- The inline `<head>` script is the README's reader-view snippet: copy it exactly. It lays a
  `?view=read` page out before the module runs, so the page does not shift.
- The Typekit kit (`https://use.typekit.net/oym8nvz.css`) brings Franklin Gothic: `<site-page>`
  normally loads it, and a deck has no `<site-page>`. `base.css` holds the "UVA Franklin Fallback"
  faces (no reflow when the kit arrives) and the `.uvalib-button`, `.uvalib-table` and badge classes.
  `tokens.css` (same prefix) is needed only if the deck's own CSS reads `--uva-*` tokens.
- **Pin an exact version** (`/web-components/vX.Y.Z/`, the release you rehearsed with), not `v1`: a
  talk given again next year must look the same. Never `/web-components/latest/` or `/cdn-v…/`.
- Optional, for a pinned version only (never `v1`): Subresource Integrity, so a changed file is
  refused. `npx @uvalib/web-components sri X.Y.Z base.css slides.css uvalib-slides` prints the
  `<head>` tags below with the hashes from that version's `manifest.json` (releases after 1.14.0).
  Keep `crossorigin="anonymous"` with every `integrity`. The import map goes before the module
  script and covers the chunks `uvalib-slides.js` imports, the 3D stage's three.js chunk included;
  Chromium checks it, other browsers may load those chunks unchecked (check before relying on it).
  A deck run from a local copy of `dist-cdn/` keeps the same hashes (change only the URLs).

  ```html
  <script type="importmap">
    {
      "integrity": {
        "https://unpkg.internal.lib.virginia.edu/web-components/vX.Y.Z/chunks/stage-….js": "sha384-…"
      }
    }
  </script>
  <link
    rel="stylesheet"
    href="https://unpkg.internal.lib.virginia.edu/web-components/vX.Y.Z/slides.css"
    integrity="sha384-…"
    crossorigin="anonymous"
  />
  <script
    type="module"
    src="https://unpkg.internal.lib.virginia.edu/web-components/vX.Y.Z/uvalib-slides.js"
    integrity="sha384-…"
    crossorigin="anonymous"
  ></script>
  ```

- npm (a deck built with Vite or similar): `import '@uvalib/web-components/uvalib-slides.js'` and
  `@uvalib/web-components/slides.css` (and `/base.css`), never from the package root.
- `<uvalib-qr>` for a closing slide is its own script too: `…/vX.Y.Z/uvalib-qr.js`.
- Serve the deck over http(s) even when rehearsing (`python3 -m http.server`): the presenter view is
  a second window that talks to the deck on the same origin.
- No Wi-Fi at the venue? The npm package ships the CDN build in `dist-cdn/`: copy that folder next to
  the deck and point the URLs at it, so nothing but the font kit needs the network.

This skill is a copy stamped with its package version (`installed.json` next to this file). Check it
with `npx @uvalib/web-components@latest install-skill --check --skill uvalib-presentations` (add the
options it was installed with, such as `--global`), and update it with the same command and `--force`
instead of `--check`.

## 3. Deck markup

- One `<section>` per slide, **direct children** of `<uvalib-slides>`. The element adds
  `class="uvalib-slide"`; add only a layout class.
- Give every slide an `id` (it is the URL's hash: `#what-is-mcp`). Without one, an id is made from the
  first heading ("Hoo Helper: what's new?" becomes `hoo-helper-whats-new`).
- One heading per slide: the first slide's `<h1>`, `<h2>` on the others (`<h3>` inside). The
  heading names the slide in the announcement ("Slide 3 of 22: What is MCP?"), the overview and the
  reader view. Do not put `aria-label` or `role` on the sections: the element sets them ("slide",
  "3 of 22") and leaves alone any you set.
- Speaker notes: `<aside class="notes">` inside the slide. Hidden on the slide; shown in the presenter
  view, in the reader view behind "Show speaker notes", and in print with notes.
- Layouts (markup in [reference/slide-layouts.md](reference/slide-layouts.md)): `uvalib-slide--title`,
  `--section` (a navy divider), `--two-column`, `--quote`, `--image` (a full-bleed `<figure>`;
  `uvalib-slide__contain` to fit), `--code`; utilities `uvalib-slide__kicker`, `__lede`, `__footer`,
  `__credit`, `__logo`. No class: a plain slide (heading, then content top to bottom).
- Text-heavy slides: a row of cards `uvalib-slide__grid` (`--2` to `--6`) of `uvalib-slide__card`,
  a callout `uvalib-slide__callout`, numbered steps `<ol class="uvalib-slide__steps">`, a labelled
  list `uvalib-slide__rules` with a `uvalib-slide__label` per item, a chat mock-up
  `uvalib-slide__chat`, and `uvalib-slide--dense` for a slide that holds a lot (card text 0.9em of
  the slide, never smaller; tighter tables). Also linked boxes without numbers
  `uvalib-slide__steps--flow` (two-way arrows; `uvalib-slide__step--focus` marks one box), a big
  number `uvalib-slide__stat`, a count badge `uvalib-slide__count`, a row of labels
  `uvalib-slide__labels`, and an embedded site `uvalib-slide--embed` (an iframe with a `title`,
  `loading="lazy"` and a visible "(new tab)" link to the site; the UX team discourages iframes). Use them before writing a deck class; nested blocks have no margins
  (gaps space them), and `uvalib-slide__stack` stacks any wrapper. Hidden headings and status text:
  base.css's `uvalib-visually-hidden`.
- Themes: `theme="navy"` (navy slides, white text, orange accents; best on projectors) or
  `theme="light"` (white slides, navy text). Always set one: without it the deck follows the opt-in
  dark mode, which only a `<site-page>` or `<site-header>` with `color-scheme-switch` turns on. `uvalib-slide--navy` or
  `uvalib-slide--light` on one section overrides the deck's theme.
- Sizes: everything on a slide is in em (32px on the 1920×1080 design stage), so a slide looks the
  same at any size. Write the deck's own CSS in em too. base.css classes (`.uvalib-button`,
  `.uvalib-badge`, `.uvalib-table`) are sized in rem: they work on a slide but do not grow with it,
  so check them at projector size or use a deck class in em.
- Tables: a plain `<table>` with `<th scope>` and a caption. Wrap any that may not fit a phone in
  base.css's `<div class="uvalib-table-scroll" role="region" tabindex="0" aria-labelledby="…">`,
  so the reader view reflows at 320px (markup in `reference/slide-layouts.md`, Tables).
- Too much for one slide? Use `uvalib-slide--dense`, or split it. A slide that overflows scrolls inside itself (so zoomed text is
  still reachable); it never shrinks to fit.
- Images: real `alt` (or `alt=""` when the caption says it all), `width` and `height`, a credit line.
  Icons: inline SVG with `aria-hidden="true"` (decorative) or `role="img"` and a label, or emoji with
  a text alternative. No Font Awesome or other icon font.
- Logo: the Library logo only, unaltered, with clear space, on a title slide or footer
  (`uvalib-slide__logo`, the files `<site-header>` uses). Never the Rotunda.
- Positions for the 3D stage (section 5): `data-x`, `data-y`, `data-z`, `data-rotate`,
  `data-rotate-x`, `data-rotate-y`, `data-scale` on each section. Without the stage they do nothing.
- Other attributes on the deck: `label` (its accessible name, when the first heading is not right),
  `history="push"` (a history entry per slide, so Back steps through slides; default replaces the
  hash), `inline` (a 16:9 deck in a page's flow instead of filling the window), `id` (needed when one
  page holds two decks).
- Without JavaScript the deck is an ordinary article of sections, readable and printable.

## 4. Presenting

| Key                     | Does                                                      |
| ----------------------- | --------------------------------------------------------- |
| → ↓ Space Page Down     | Next slide                                                |
| ← ↑ Shift+Space Page Up | Previous slide                                            |
| Home, End               | First, last slide                                         |
| Esc                     | All slides (a dialog of slide buttons; the 3D map)        |
| F                       | Full screen (the deck element)                            |
| S                       | Presenter view (a second window)                          |
| P                       | Start or pause the pacer                                  |
| ?                       | Keyboard shortcuts, with Read as a page, Print with notes |

- Mouse and touch: Previous, the counter, Next, All slides and Keyboard shortcuts (44px) appear on
  pointer movement and focus, always on touch screens. Swipe left or right on touch screens.
- Keys are never taken while focus is in a form field, a contenteditable, an iframe or anything
  inside `data-slides-keys="ignore"`; Space and Enter stay with a focused button or link, arrows with
  a slider, listbox, tab list or media player. Mark a demo `data-slides-keys="ignore"` only when it
  uses keys or horizontal drags itself; to get the deck's keys back, click the slide outside it.
- Presenter view (S, or the button in the `?` dialog): the current and next slide, the notes, the
  elapsed time, the pacer, Previous and Next. Either window drives the other. If pop-ups are blocked,
  the deck says so: allow pop-ups for the site and press S again. Move it to the laptop screen and
  the deck to the projector, then F in the deck window. Arrows, Space, Page keys, Home, End and P
  work in the presenter window too.
- Pacer: `pacer="30m"` (`1h`, `1h15m`, `45` minutes, `25:00`; default 30 minutes). P starts it: the
  time left is shared over the slides left, recomputed on every slide (never under 5 seconds); the
  presenter view says "On track", "Move along" or "Speed up". `pacer-advance` moves on when a slide's
  time is up (P pauses it).
- URL: the hash is the slide's id, so `deck.html#toolbox` opens on that slide, links between slides
  (`<a href="#toolbox">`) work, and reloading keeps your place.
- Screen readers hear "Slide 3 of 22: Heading"; a keyboard move puts focus on the slide.
- For demos: `slideenter` and `slideleave` fire on the section (they bubble; `detail` is
  `{ index, id }`; the first slide gets a `slideenter` as the deck starts), `uvalib-slides-change` on
  the deck (`{ index, id, previous }`, not for the first slide). Methods: `goTo(idOrIndex)`, `next()`,
  `prev()` (each resolves when the move ends), `index`, `slides`, `openPresenter()` (false when
  blocked), `openOverview()`, `openShortcuts()`, `togglePacer()`. Start timers, animations and live
  calls on `slideenter` and stop them on `slideleave`.
- Iframes: keep them, with a `title`, `loading="lazy"` and a visible link to the site that says
  "(new tab)", on a `uvalib-slide--embed` slide. Those on other slides get `loading="lazy"` unless
  they set `loading`. The presenter view and overview show an iframe as a labelled box, not live;
  the reader view and print show the link instead of the frame.

Rehearsal checklist:

- [ ] On the machine and projector you will use: resolution, contrast in the room, the stage's
      frame rate (section 5).
- [ ] Presenter view on the laptop screen, deck full screen on the projector, both in step.
- [ ] Every live demo and embedded site with the venue's network, and its offline fallback without.
- [ ] The pacer set to the slot you have; a run-through against it.
- [ ] A local copy (section 2) and the `?view=read` link ready if the projector machine fails.

## 5. The 3D stage

`effects="stage"` moves between slides in 3D, as impress.js did: the camera flies from slide to
slide (about 0.8 s to a neighbour, up to 1.2 s for long trips) over a calm background scene. The
current slide is always fully visible and in front; the others are dimmed, and are inert and hidden
from screen readers while the stage runs. Esc pulls back to show every slide on the map; Esc or
Enter returns. Keys, the URL, announcements, focus and the presenter view work as without it.

- Positions are px on the 1920×1080 design stage: `data-x`, `data-y` (down is positive), `data-z`,
  `data-rotate` (degrees, in the screen's plane), `data-rotate-x`, `data-rotate-y`, `data-scale`
  (3 is a slide three times as large, so the camera pulls back for it). As in impress.js, once any
  slide has a position every missing value is 0 (scale 1): a slide with only `data-y` sits at x 0, one
  with none at the origin, so zero defaults can be dropped. A deck with no positions at all is laid out
  in a row.
- It is a lazy chunk of `uvalib-slides.js` (three.js, about 143 kB gzipped), loaded only when all of
  these hold: `effects="stage"`, the deck is presenting (not `?view=read`, the presenter window or
  print), `prefers-reduced-motion` is not `reduce`, and WebGL 2 runs on a GPU (not in software). Otherwise slides change with a
  View Transition (a slide by direction, a crossfade under reduced motion), with a console info
  message and no error shown. Turning on reduced motion during the talk drops the stage at once.
- Text is sharpest at rest; the flight is motion across the whole screen. Prefer the plain
  transitions for long talks, motion-sensitive audiences and slow machines.
- **Test on the projector machine**: frame rate during flights, text sharpness at rest, the overview.
  If it stutters on the day, turn on the operating system's Reduce motion setting: the deck falls
  back to plain transitions without a reload.

## 6. After the talk

- Share `?view=read` (or set `view="read"`): every slide as one page at a readable width, headings in
  order, a "Show speaker notes" toggle, a Present link back, and "These slides online" when
  `hosted-url` is set. It is the accessible copy of the talk and the link to post.
- Print or save as PDF: one slide a page, landscape, backgrounds kept. With notes: `?print=notes`,
  `print="notes"` on the deck, or "Print with notes" in the `?` dialog. The stage is never printed.
- Closing slide: `hosted-url` on the deck, and on the last slide a `<uvalib-qr value="…" show-link>`
  ("Get these slides"; `size` in em, such as `size="9em"`, scales it with the slide). The link under
  the code serves people who cannot scan.
- Hosting: any static host. GitHub Pages (a repo per talk or a `talks/` folder) or
  static.lib.virginia.edu. Keep the CDN version pinned, keep old slide ids (links to `#id` still
  work), and keep the demos' offline fallbacks.

Checklist:

- [ ] `hosted-url` is the real published address; the QR code scans to it from the back of a room.
- [ ] The `?view=read` link is in the event page, the email and the recording's description.
- [ ] The PDF (with and without notes) has one slide a page and nothing cut off.

## 7. Converting an impress.js deck

Mapping, for the Hoo Helper deck (`ai-images-pres`; worked example and full position table in
[reference/impress-conversion.md](reference/impress-conversion.md)):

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

Procedure:

1. Copy the deck to a branch or folder; the original stays until the new one passes section 9.
2. Write the `<head>` from section 2 (pinned version, the reader-view snippet, Typekit, base.css,
   slides.css, the element, `uvalib-qr.js` if needed) and `<main><uvalib-slides …>`. Replace
   `<meta name="viewport" content="width=1024…">` with `width=device-width, initial-scale=1`. Drop
   `impress.js`, the `impress-not-supported` body class, Font Awesome and the Google Fonts import.
3. Turn each `.step` into a `<section>` in the same order, keeping its id. Rescale its position
   (table above), drop zero defaults, delete the overview step.
4. Give each slide one heading (the embedded-site slides have only a `<div>` title), rebuild the
   content with layout classes (cards, steps, callouts, labelled lists, chats), and delete inline
   styles. A slide that held a lot gets `uvalib-slide--dense`; split any slide whose text would
   still fall below its sizes.
5. Move each `## N.` section of SPEAKER-NOTES.md into slide N's `<aside class="notes">`; put "Before
   you start" and "If something goes wrong" in the title slide's notes. Check every pairing by eye.
6. Replace each Font Awesome icon with inline SVG or nothing, in the markup and in the scripts.
7. In `js/presentation.js`, delete impress and the nav, counter, progress and pacer code (and its P
   key handler); move every `impress:stepenter` / `stepleave` listener to `slideenter` /
   `slideleave`, registered in a plain script at the end of `<body>`, with the "already current"
   check from the reference. Make clickable `<div>`s into buttons.
8. Keep `js/recorded-responses.js` and the live calls; check the fallback with the network off.
9. Add the `#/` redirect, a closing slide with `<uvalib-qr>`, and `hosted-url`.

After converting, verify: the slide count (21 without the overview) and every id; old `#/id` links;
each slide's notes against SPEAKER-NOTES.md; each demo starts on its slide, stops when you leave
and works offline; the stage's map has the old deck's shape; then sections 8 and 9.

## 8. Accessibility checklist

- [ ] Every slide has one heading, in order (`<h1>` on the first, `<h2>` after); the reader view's
      outline reads as a document.
- [ ] Every image has alt text that says what it shows (no two identical alts for different
      photos), or `alt=""` if decorative; meaningful icons have a label.
- [ ] Contrast: body text 7:1 on both themes, everything else at least 4.5:1 (3:1 for large text and
      UI). The theme colours pass; the deck's own colours, badges and screenshots must too. Check the
      slides in `theme="light"` and `theme="navy"` if both are used.
- [ ] Nothing flashes more than three times a second; looping animations stop under
      `prefers-reduced-motion: reduce`, and demos that animate show their end state instead.
- [ ] Notes are not the only place for content: anything the audience needs is on the slide or in
      the reader view's text, not only in `<aside class="notes">`.
- [ ] Links that open a new window or tab say so in their text ("(new tab)").
- [ ] Embedded video has captions; audio has a transcript; iframes have a `title`.
- [ ] Interactive demo parts are buttons, links and form fields with labels (no clickable `<div>`);
      status messages ("Copied") are in a `role="status"` element.
- [ ] Colour is never the only way to tell things apart.
- [ ] A keyboard-only run-through: every slide, every demo, the dialogs (Esc, ?), the presenter view
      and the reader view, with visible focus throughout.

## 9. Verification checklist

1. The page loads `uvalib-slides.js` and `slides.css` from one pinned `vX.Y.Z` (no `v1`, `latest`
   or `cdn-v`), with no console errors and no failed requests.
2. A full run-through with the keyboard only: → to the end, ← back, Home, End, Esc and Enter, F,
   ?, and a reload on a deep link (`#toolbox`) opens that slide.
3. Presenter view in two windows: S opens it; moving in either window moves the other; notes appear
   there and never on the slides; the pacer runs in both.
4. Reader view (`?view=read`): all slides in order, "Show speaker notes" shows them, Present returns
   to the slide; at 320px wide it reflows with no horizontal scroll. The presenting deck at 320px
   stays 16:9 and letterboxed.
5. Print preview: one slide a page, landscape, backgrounds kept; `?print=notes` adds the notes.
6. The stage on and off: with `effects="stage"` the flights and the Esc map work; with reduced
   motion emulated (or the attribute removed) slides change without it and nothing breaks.
7. Demos start on their slide's `slideenter`, stop on `slideleave`, and fall back offline.
8. axe (as in the `uvalib-web-components` skill's accessibility testing) reports no violations on the
   deck, the `?` and All slides dialogs, and the reader view with notes shown, in `theme="light"` and
   `theme="navy"`.
9. Section 8's checklist is done; report anything you could not test (a projector, a screen reader).
