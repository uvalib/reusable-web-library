---
name: uvalib-presentations
description: Build, present, rehearse, host, share or print UVA Library slide decks with uvalib-slides and slides.css. Convert impress.js, reveal.js, Slidy or other HTML presentations.
---

# UVA Library presentations

Use this skill for web presentations built with `<uvalib-slides>` from `@uvalib/web-components`.
Use the `uvalib-web-components` skill for ordinary Library pages. Slide apps handle collaborative
editing, PowerPoint files and per-bullet builds.

## Build or edit a deck

- For a standalone deck, put `<uvalib-slides>` inside the page's single `<main>` without Library page
  chrome. Load `uvalib-slides.js` and `slides.css` directly. They are separate from the package index,
  `base.css` and `<site-page>`. For the working HTML shell, npm imports, pinned CDN URLs, integrity,
  or offline rehearsal, read [Deck setup](reference/deck-setup.md).
- Use one direct child `<section>` per slide with a stable ID for deep links, an `<h1>` on the first
  slide and an `<h2>` on each subsequent slide. Put speaker notes in an `<aside class="notes">`
  inside the matching section. Set `theme="navy"` or `theme="light"` explicitly.
- Use the built-in layouts before writing deck CSS. The presentation scales a fixed 16:9 stage, so
  use em for slide styling and split overcrowded slides. The reader view reflows the content.
  For markup, layout examples, tables, images and per-slide themes, read
  [Slide layouts](reference/slide-layouts.md).

## Present, share or convert

- For presenter view (S), keyboard controls (?), pacing, live demos, the opt-in 3D stage, or
  publishing with reader view, notes, PDF and a QR link, read
  [Present and share a deck](reference/present-and-share.md). Serve the deck over HTTP(S) and
  share its `?view=read` link for the accessible reading copy.
- For an existing HTML deck, preserve slide order, stable IDs, notes and working demos. Read
  [Convert an HTML deck](reference/impress-conversion.md) for the migration steps, coordinate
  scaling, compatibility with old links, and the worked Hoo Helper example.

## Verify the result

UVA Library decks meet WCAG 2.2 AA and aim for AAA. Confirm that the affected paths work in the
browser, including keyboard navigation, visible focus, and reader layout at 320px. For changed
features, check notes and print, presenter-window sync, demos online and offline, or stage motion
and its reduced-motion fallback as applicable. Use the
[accessibility and verification guide](reference/verification.md) for the full checks and report
any checks you could not run.
