# Slide layouts (slides.css)

Markup for each layout class. Every slide is a direct child `<section>` of `<uvalib-slides>`; the
element adds `class="uvalib-slide"` itself, so only the layout class is needed. Sizes on a slide are
in em of the slide (32px on the 1920×1080 design stage): write your own sizes in em too, never px or
rem, or they will not scale with the stage.

## Title: `uvalib-slide--title`

The opening slide: content centred vertically, a large `<h1>` with an orange rule under it. The
deck's accessible name comes from the first slide's heading (or the deck's `label`).

```html
<section id="title" class="uvalib-slide--title">
  <p class="uvalib-slide__kicker">UVA Library · Staff day 2027</p>
  <h1>Hoo Helper: asking the library in plain words</h1>
  <p class="uvalib-slide__lede">
    How an assistant reads the catalog, the hours and the events for you
  </p>
  <p class="uvalib-slide__footer">Library IT · March 2027</p>
  <aside class="notes"><p>Welcome. Questions at the end.</p></aside>
</section>
```

The Library logo may go here or in a footer, unaltered, with clear space, using the same files
`<site-header>` uses: `https://www.library.virginia.edu/sites/default/files/2022-09/library_rgb.png`
on light slides, the reversed
`https://static.lib.virginia.edu/files/downloads/LibraryLogos/UVALIB_primary_color_white_web.png`
on navy ones.

```html
<p class="uvalib-slide__footer">
  <img
    class="uvalib-slide__logo"
    src="https://static.lib.virginia.edu/files/downloads/LibraryLogos/UVALIB_primary_color_white_web.png"
    alt="University of Virginia Library"
  />
</p>
```

Never the Rotunda mark, never a recoloured, cropped or boxed logo.

## Section divider: `uvalib-slide--section`

A navy slide (in either theme) that opens a part of the talk. One `<h2>`.

```html
<section id="part-2" class="uvalib-slide--section">
  <p class="uvalib-slide__kicker">Part 2</p>
  <h2>Meet Hoo Helper</h2>
</section>
```

## Two columns: `uvalib-slide--two-column`

The heading (and any kicker, lede, footer or notes) spans both columns; every other direct child is
a column, in source order. In the reader view the columns stack on a narrow screen.

```html
<section id="before-after" class="uvalib-slide--two-column">
  <h2>Before and after</h2>
  <div>
    <h3>Before</h3>
    <ul>
      <li>Five sites to search</li>
      <li>Hours on another page</li>
    </ul>
  </div>
  <div>
    <h3>After</h3>
    <ul>
      <li>One question</li>
      <li>Answers that link to their source</li>
    </ul>
  </div>
</section>
```

Three or four cards in a row are not a layout class: write a small grid of your own in the deck's
stylesheet (`display: grid; grid-template-columns: repeat(3, 1fr); gap: 1em`), in em.

## Quote: `uvalib-slide--quote`

The theme's blockquote: upright (not italic), an orange rule at the start, the attribution in a
`<footer>` or `<cite>`. Give it a heading too (it may be short, "In their words"): the heading
names the slide in the outline, the overview and the "Slide 4 of 7: …" announcement.

```html
<section id="quote" class="uvalib-slide--quote">
  <h2>In their words</h2>
  <blockquote>
    <p>I asked when Clemons closes tonight and which study rooms are free, and got both at once.</p>
    <footer>A second-year student, fall 2026</footer>
  </blockquote>
</section>
```

## Full-bleed image: `uvalib-slide--image`

A `<figure>` fills the slide (`object-fit: cover`), the caption on a dark band under it, the credit
in `uvalib-slide__credit`. Add `uvalib-slide__contain` to the image (or the figure) to fit the
whole image instead of filling, for maps, charts and screenshots.

```html
<section id="grounds" class="uvalib-slide--image">
  <h2 class="visually-hidden">The Lawn in 1910</h2>
  <figure>
    <img
      src="https://…/full/!1920,1080/0/default.jpg"
      alt="The Rotunda and the Lawn, seen from the south, about 1910"
      width="5820"
      height="4668"
    />
    <figcaption>
      The Rotunda and Lawn, about 1910
      <span class="uvalib-slide__credit"
        >Holsinger Studio Collection, Albert and Shirley Small Special Collections Library</span
      >
    </figcaption>
  </figure>
</section>
```

Neither slides.css nor base.css defines `visually-hidden` for the page: add the usual clip rule to
the deck's own stylesheet (`position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden;
clip-path: inset(50%); white-space: nowrap`). Positioned that way, the heading stays out of the
image's grid. Alt text describes the picture; the caption and credit do not replace it.

## Code: `uvalib-slide--code`

A monospace block that takes the slide's remaining height, with an orange bar at the start.

```html
<section id="ask" class="uvalib-slide--code">
  <h2>Asking it from code</h2>
  <pre><code>const res = await fetch('/ask', {
  method: 'POST',
  body: JSON.stringify({ q: 'Is Shannon open on Sunday?' }),
});</code></pre>
</section>
```

## Utilities

- `uvalib-slide__kicker`: a small uppercase line above a heading, with an orange dash.
- `uvalib-slide__lede`: the larger sentence under a title or heading.
- `uvalib-slide__footer`: a muted line pushed to the bottom of the slide (date, venue, logo).
- `uvalib-slide__credit`: a muted credit line (in or out of a caption).
- `uvalib-slide__contain`: fit an image rather than fill (image layout).
- `uvalib-slide__logo`: the Library logo, at the size slides.css gives it.

## Per-slide theme

`uvalib-slide--navy` or `uvalib-slide--light` on one section overrides the deck's `theme` for that
slide. Retheme a deck (rarely needed) through `--uvalib-slide-bg`, `--uvalib-slide-text`,
`--uvalib-slide-heading`, `--uvalib-slide-muted`, `--uvalib-slide-accent` (decoration only),
`--uvalib-slide-accent-text`, `--uvalib-slide-link` and `--uvalib-slides-letterbox`, keeping body
text at 7:1.

## A closing slide

```html
<section id="thanks" class="uvalib-slide--title">
  <h2>Thank you</h2>
  <p class="uvalib-slide__lede">Questions? Get these slides:</p>
  <uvalib-qr
    value="https://static.lib.virginia.edu/talks/hoo-helper/"
    size="9em"
    show-link
  ></uvalib-qr>
</section>
```

`size` in em scales the code with the slide; a pixel `size` does not. Load `uvalib-qr.js` (its own
script) for it.
