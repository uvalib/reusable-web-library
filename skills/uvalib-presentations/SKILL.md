---
name: uvalib-presentations
description: Use when building, presenting, hosting or converting a UVA Library slide deck, presentation or talk with <uvalib-slides> and slides.css from @uvalib/web-components - deck markup (sections, speaker notes in <aside class="notes">, the title, section, two-column, quote, image and code layouts, the light and navy themes), presenting (keyboard shortcuts, presenter view, pacer), the opt-in 3D stage (effects="stage") and reduced motion, and after the talk (reader view, print or PDF with notes, a <uvalib-qr> link to the slides, static hosting). Also when converting an impress.js deck or another HTML slide deck (reveal.js, Slidy, hand-built) to <uvalib-slides> - steps to sections, data-x/y/z/scale/rotate positions kept, notes from a SPEAKER-NOTES.md, the deck's own demos on the slide events, Font Awesome icons to inline SVG. Covers loading it as its own import (not part of the main bundle), CDN vs npm, version pinning, WCAG 2.2 AA accessibility and a verification checklist.
---

# UVA Library presentations with `<uvalib-slides>`

> Skeleton. Each section says what it will cover; the maintainer fills it in after `<uvalib-slides>`
> lands. Until then, use the component's own documentation (the README and docs/usage.md of
> @uvalib/web-components) and the `uvalib-web-components` skill for everything else on the page.

## 1. When to use

TODO: filled in after `<uvalib-slides>` lands. Will cover: which requests this skill is for (a new
talk, a deck for an event or class, presenting or hosting an existing deck, converting an impress.js
or other HTML deck), when to use the `uvalib-web-components` skill instead (ordinary pages, an event
poster with `<uvalib-qr>`), and when a deck is better left in PowerPoint or Google Slides.

## 2. Load it

TODO: filled in after `<uvalib-slides>` lands. Will cover: `uvalib-slides.js` and `slides.css` are their
own import, not part of the main bundle, `<site-page>` or `<site-style>`; whether slides.css needs
base.css; the CDN URLs (`https://unpkg.internal.lib.virginia.edu/web-components/v1/…`) vs npm imports;
pinning an exact version for a deck that must look the same years later; `<uvalib-qr>` as its own
import.

This skill is a copy stamped with its package version (`installed.json` next to this file). Check it
with `npx @uvalib/web-components@latest install-skill --check --skill uvalib-presentations` (add the
options it was installed with, such as `--global`), and update it with the same command and `--force`
instead of `--check`.

## 3. Deck markup

TODO: filled in after `<uvalib-slides>` lands. Will cover: one `<section>` per slide inside
`<uvalib-slides>`, ids and headings, `<aside class="notes">` for speaker notes, the layout classes
(`uvalib-slide--title`, `--section`, `--two-column`, `--quote`, `--image`, `--code`) and utilities
(`uvalib-slide__lede`, `__kicker`, `__footer`), the `theme` attribute (`light`, `navy`), images with
alt text and credits, icons as inline SVG or emoji, base.css classes inside slides, and the Library
logo rules.

## 4. Presenting

TODO: filled in after `<uvalib-slides>` lands. Will cover: the keyboard shortcuts (next, previous,
Home/End, Esc overview, F fullscreen, S presenter view, P pacer, `?` help), touch and mouse, deep links
(`#slide-id`), the presenter view window (notes, next slide, timer), the `pacer` attribute, keeping keys
inside embedded demos and iframes (`data-slides-keys="ignore"`), and a rehearsal checklist (projector,
second screen, an offline copy).

## 5. The 3D stage

TODO: filled in after `<uvalib-slides>` lands. Will cover: `effects="stage"` (loaded only when asked
for), the `data-x`, `data-y`, `data-z`, `data-rotate`, `data-rotate-x`, `data-rotate-y` and
`data-scale` positions, the overview, what happens under `prefers-reduced-motion: reduce` or without
WebGL (the ordinary transitions), and when not to use it (motion sensitivity, slow machines).

## 6. After the talk

TODO: filled in after `<uvalib-slides>` lands. Will cover: the reader view (`?view=read`) as the link
to share, printing or saving a PDF (one slide per page; `?print=notes` adds the notes), a closing slide
with `<uvalib-qr>` and `hosted-url`, and static hosting (GitHub Pages, static.lib.virginia.edu) with a
pinned CDN version.

## 7. Converting an impress.js deck

TODO: filled in after `<uvalib-slides>` lands. Will cover, step by step:

- each `.step` becomes a `<section>`, keeping its `id` (so old links still work) and its `data-x`,
  `data-y`, `data-z`, `data-scale` and `data-rotate*` values for the stage; an overview step gives way
  to the built-in overview (Esc);
- speaker notes from a separate SPEAKER-NOTES.md moved into each slide's `<aside class="notes">`,
  matched by slide title or number, and the mapping checked by hand;
- the deck's own navigation bar, counter, progress bar and pacer replaced by the component's;
- the deck's own demos kept as page scripts, started and stopped on the slide events (`slideenter`,
  `slideleave`, `uvalib-slides-change`) instead of impress's `impress:stepenter` / `stepleave`;
- embedded sites kept as iframes with titles;
- Font Awesome icons replaced by inline SVG (`aria-hidden="true"`, or a label when the icon carries
  meaning), and the deck's own theme replaced by `theme="navy"` or `light`, keeping only what the
  layouts lack;
- other HTML decks (reveal.js, Slidy, hand-built): the same mapping, slide by slide.

## 8. Accessibility checklist

TODO: filled in after `<uvalib-slides>` lands. Will cover: one heading per slide, in order; alt text and
credits; contrast on both themes (body text AAA); no meaning in colour or motion alone; reduced motion;
captions or transcripts for media; presenting and reading by keyboard alone; the reader view as the
accessible copy; and axe checks on the deck and the reader view.

## 9. Verification checklist

TODO: filled in after `<uvalib-slides>` lands. Will cover: the deck loads from a pinned version; every
slide is reachable by keyboard and by deep link; notes appear in the presenter view and not on the
slides; the presenter view stays in sync; reader view and print (with and without notes) work; the
stage falls back under reduced motion; demos start and stop with their slides; no console errors; and
at phone width (320px) the deck letterboxes without scrolling.
