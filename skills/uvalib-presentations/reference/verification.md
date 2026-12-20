# Accessibility and verification

Check the paths affected by the change. For a new or converted deck, run a complete pass
through the presentation, reader view and any configured presenter, print, stage or demo workflow.
For rehearsal and publication checks, see [Present and share a deck](present-and-share.md).

## Accessibility checklist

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

## Browser and output checks

1. The page loads `uvalib-slides.js` and `slides.css` directly, with no console errors or failed
   requests. Use one CDN version throughout. Pin the rehearsed version for reproducible decks and check npm resolution for bundled decks.
2. A full run-through with the keyboard only: → to the end, ← back, Home, End, Esc and Enter, F,
   ?, and a reload on a deep link (`#toolbox`) opens that slide.
3. Presenter view in two windows: S opens it; moving in either window moves the other; notes appear
   there and never on the slides; the pacer runs in both.
4. Reader view (`?view=read`): all slides in order, "Show speaker notes" shows them, Present returns
   to the slide; at 320px wide it reflows with no horizontal scroll. The presenting deck at 320px
   stays 16:9 and letterboxed.
5. Print preview: one slide a page, landscape, backgrounds kept; `?print=notes` adds the notes.
6. For decks using the stage: with `effects="stage"` the flights and the Esc map work; with reduced
   motion emulated (or the attribute removed) slides change without it and nothing breaks.
7. If the deck contains demos, they start on their slide's `slideenter`, stop on `slideleave`, and
   fall back offline.
8. axe (as in the `uvalib-web-components` skill's accessibility testing) reports no violations on the
   deck, the `?` and All slides dialogs, and the reader view with notes shown. Check each theme
   the deck uses.
9. Complete the accessibility checks above. Report anything you could not test, such as a
   projector, a screen reader or the venue network.
