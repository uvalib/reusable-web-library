# Present and share a deck

Use [deck setup](deck-setup.md) for dependencies and local serving, and the [verification guide](verification.md) to check the finished deck.

## Presenting and rehearsal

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
      frame rate when using the 3D stage.
- [ ] Presenter view on the laptop screen, deck full screen on the projector, both in step.
- [ ] Every live demo and embedded site with the venue's network, and its offline fallback without.
- [ ] The pacer set to the slot you have; a run-through against it.
- [ ] A [local copy](deck-setup.md) and the `?view=read` link ready if the projector machine fails.

## The 3D stage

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

## Reader view, print and hosting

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

Before sharing:

- [ ] `hosted-url` is the real published address; the QR code scans to it from the back of a room.
- [ ] The `?view=read` link is in the event page, the email and the recording's description.
- [ ] The PDF (with and without notes) has one slide a page and nothing cut off.
