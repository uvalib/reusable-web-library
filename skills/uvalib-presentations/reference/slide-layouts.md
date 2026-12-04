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
a column, in source order. A `<div>`, `<section>` or `<article>` column stacks its children with the
slide's own gap (0.6em), so wrap running text in a `<p>`. In the reader view the columns stack on a
narrow screen.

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

Blocks nested anywhere in a slide (`p`, lists, headings, `figure`, `blockquote`, `table`, `pre`,
`hr`) have no browser margins: space comes from gaps. Any other wrapper that should stack its
children the same way takes `uvalib-slide__stack`.

## Cards: `uvalib-slide__grid` and `uvalib-slide__card`

A row of 2 to 6 static cards, each with an orange rule on top (decoration) and an `<h3>`. Without a
count the grid puts every child in one row; `uvalib-slide__grid--2` to `--6` fix the number of
columns and wrap the rest. `role="list"` keeps the list's semantics in Safari, which drops them
when the markers are hidden. In the reader view the grid reflows (one column on a phone).

```html
<section id="sources">
  <h2>What Hoo Helper reads</h2>
  <ul class="uvalib-slide__grid" role="list">
    <li class="uvalib-slide__card">
      <h3>The catalog</h3>
      <p>Books, journals, maps and recordings in Virgo.</p>
    </li>
    <li class="uvalib-slide__card">
      <h3>Hours and spaces</h3>
      <p>Today's hours, and the study rooms free right now.</p>
    </li>
    <li class="uvalib-slide__card">
      <h3>Events</h3>
      <p>Workshops, talks and exhibitions.</p>
    </li>
  </ul>
</section>
```

A card is not a link. A slide card that must lead somewhere gets a link in its text ("Read the
guide"); never wrap a card in `<a>` (the UX team's card rule: a clickable card uses the
stretched-link pattern of `<uvalib-card href>`, which belongs on a page, not a slide). The grid can
also be a `<div>` of `<div class="uvalib-slide__card">`, or hold callouts. A slide with cards and no
visible heading for the group can name it with an `<h2 class="uvalib-visually-hidden">`.

## Callout: `uvalib-slide__callout`

A takeaway box: an orange rule at the start, a heading or a sentence.

```html
<div class="uvalib-slide__callout">
  <h3>Every answer links to its source</h3>
  <p>If a system is down, it says so instead of guessing.</p>
</div>
```

## Numbered steps: `uvalib-slide__steps`

An `<ol>` laid out in one row, a box per step, its number above its heading and an arrow between
the boxes. The numbers and arrows are drawn by CSS and hidden from screen readers (the list already
says "1 of 4"); the arrows go in the reader view. With `uvalib-slide__grid--2` to `--6` the steps
wrap in that many columns, without arrows.

```html
<ol class="uvalib-slide__steps" role="list">
  <li>
    <h3>Ask</h3>
    <p>In plain words, in a chat or a direct message.</p>
  </li>
  <li>
    <h3>Choose</h3>
    <p>The assistant picks the tools that can answer.</p>
  </li>
  <li>
    <h3>Look up</h3>
    <p>Each tool asks a library system for live data.</p>
  </li>
  <li>
    <h3>Answer</h3>
    <p>One reply, with a link to every source.</p>
  </li>
</ol>
```

## Labelled list: `uvalib-slide__rules` and `uvalib-slide__label`

A list whose items start with a short label in a box ("Replies", "Stays quiet"); wrapped lines hang
under the text. The label is a word, never a colour or an icon alone, so it reads the same in
forced colors and to a screen reader. `uvalib-slide__label` also works on its own, in a card or a
sentence.

```html
<ul class="uvalib-slide__rules" role="list">
  <li><strong class="uvalib-slide__label">Replies</strong> when someone mentions it by name</li>
  <li><strong class="uvalib-slide__label">Asks itself</strong> otherwise: is this aimed at me?</li>
  <li><strong class="uvalib-slide__label">Stays quiet</strong> for chit-chat and thanks</li>
</ul>
```

## Dense slides: `uvalib-slide--dense`

For a slide that holds a lot (an impress.js slide converted as it was): tighter spacing, body text
at 1em of the slide (32px on the 1920×1080 stage, 1.25em normally), and the text in cards, callouts,
steps, labelled lists and chats at **0.9em of the slide (29px), never smaller**. Small labels
(times, badges, label chips, credits) stay at 0.7em or more. Don't shrink a dense slide's text in
your own CSS: split the slide instead.

```html
<section id="servers" class="uvalib-slide--dense">
  <h2>Four servers, about forty tools</h2>
  <ul class="uvalib-slide__grid uvalib-slide__grid--3" role="list">
    <li class="uvalib-slide__card">
      <h3>Catalog</h3>
      <p>Search Virgo, read a record.</p>
    </li>
    …
  </ul>
</section>
```

## Chat mock-up: `uvalib-slide__chat`

A sample conversation as text (never a screenshot): it scales with the slide, reads in the reader
view and to a screen reader. A header names the channel or person; each message is the avatar's
initial (`aria-hidden`), then the author and time, then the text, so the author is read first. A
bot's message adds `uvalib-slide__chat-msg--bot` and an "APP" badge as text. Notes about what
happens (`uvalib-slide__chat-note`, a dashed box) are words, not colours. It is a generic chat look,
not any product's: use made-up names, no product logos or colours.

```html
<div class="uvalib-slide__chat">
  <p class="uvalib-slide__chat-header"># events-team</p>
  <div class="uvalib-slide__chat-msg">
    <span class="uvalib-slide__chat-avatar" aria-hidden="true">A</span>
    <div>
      <p class="uvalib-slide__chat-author">
        Alex <span class="uvalib-slide__chat-time">2:14 PM</span>
      </p>
      <p>@Hoo Helper is the Rotunda Room free on Thursday afternoon?</p>
    </div>
  </div>
  <div class="uvalib-slide__chat-msg uvalib-slide__chat-msg--bot">
    <span class="uvalib-slide__chat-avatar" aria-hidden="true">H</span>
    <div>
      <p class="uvalib-slide__chat-author">
        Hoo Helper <span class="uvalib-slide__chat-badge">APP</span>
        <span class="uvalib-slide__chat-time">2:14 PM</span>
      </p>
      <p>Yes: it is free from 1 to 5 PM.</p>
      <p class="uvalib-slide__chat-note">Mentioned by name: replies</p>
    </div>
  </div>
</div>
```

It also works outside a deck, on an ordinary page that links slides.css (a help page about the
assistant): there it takes the light theme's colours (the opt-in dark mode's under
`data-uva-color-scheme`) and the page's text size. On a slide it takes the slide's theme.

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
  <h2 class="uvalib-visually-hidden">The Lawn in 1910</h2>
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

`uvalib-visually-hidden` is base.css's screen-reader-only class (the usual clip rule): the heading
names the slide in the outline and the announcement, and stays out of the image's grid. Use it for
hidden headings over card groups, table captions and an empty `role="status"` region for a demo's
"Copied" message too. Alt text describes the picture; the caption and credit do not replace it.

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
- `uvalib-slide__stack`: stack a wrapper's children with the slide's gap.
- `uvalib-visually-hidden` (base.css): text for screen readers only.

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
