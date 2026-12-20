# Publishing, reading, audio and finding aids

## Git-based CMS editors (Decap CMS)

For a static site edited in Decap CMS (or a similar Git-based editor), follow the README's "Git-based CMS editors" section; do not hand-style Decap or copy a logo.

- `admin/index.html`: the Typekit kit and `cms-decap.css` (CDN `…/web-components/v1/cms-decap.css`, npm `@uvalib/web-components/cms-decap.css`) in `<head>`; Decap's script (a pinned version) in `<body>`. The stylesheet gives the editor the Library font, the orange-and-navy focus ring, an underlined current link, AA text, navy main buttons and the Library's dark alert colours for notifications. Its button and grey-text rules use Decap's undocumented component names: after a Decap upgrade, check the editor.
- Sign-in logo: `logo: { src: https://static.lib.virginia.edu/files/downloads/LibraryLogos/UVALIB_primary_color_web.png }` in `config.yml` (the primary horizontal logo, unaltered; `UVALIB_primary_color_white_web.png` only on a blue background).
- Preview pane: `CMS.registerPreviewStyle` the Typekit kit, `tokens.css` and `base.css`, then the site's CSS. The components are not defined in the preview frame: a preview template writes base.css's no-JavaScript forms (`ul.uvalib-tag-list` of `.uvalib-tag`, `.uvalib-message`, `.uvalib-table`…). To run one there, add its module to the template's `this.props.document` and wrap the same markup in the element (default shadow mode).

## Reading texts (edition.css)

For a TEI text converted to class-annotated HTML (the class is the TEI element name, as in ETC, TEI Boilerplate and most converters), link `edition.css` (npm `@uvalib/web-components/edition.css`) and put the text in `<div class="uvalib-edition" lang="…">`. Do not copy a facsimile's serif or write your own reading CSS: the rules are zero-specificity (`:where()`), so override only what the site needs.

- Classes: `div`/`div-*`, `head`, `p`, `ab`, `seg-*`, `lb`, `pb` (`pb-n`, `a.pb-image`), `lg`, `l` (`data-n`), `sp`, `speaker`, `stage`, `opener`, `closer`, `dateline`, `salute`, `signed`, `postscript`, `epigraph`, `argument`, `trailer`, `byline`, `bibl`, `cit`, `figure`, `figDesc`, `add`, `del`, `sic`, `orig`, `reg`, `unclear`, `gap`, `noteref`, `footnotes`, `note`, `note-inline`, `ornament`, `textbreak`, `titlepage`/`titlePage`, `list`, `rend-*` (italic, smallcaps, center, right, indent, indent2, indent3, hang, underline…).
- Keep whitespace before each `<br class="lb">` (CSS cannot space a `<br>`), or write `<span class="lb"></span>`. Line breaks: a `<label class="uvalib-edition__lines"><input type="checkbox"> Show original line breaks</label>` before or inside the edition (or the class `uvalib-edition--lines`); readings in `title`: `.uvalib-edition__readings` (a title alone is hover-only).
- Additions and deletions are announced by generated text; do not add your own. Many unclear readings: `uvalib-edition--unclear-underline` on the edition (or `<body>` in an EPUB) gives a dotted underline, read as "(unclear)", instead of "[?]". Quotations are upright and epigraphs italic (don't restyle them); notes inside verse lines need no site CSS. Page images: `<uvalib-lightbox selector=".uvalib-edition a.pb-image">`. README: "Reading texts (edition.css)".
- EPUB and PDF downloads of the same text: link `edition-epub.css` in each EPUB content document (copy it into the EPUB; no `.uvalib-edition` wrapper needed), and `edition-epub.css` then `edition-print.css` (page margins and numbers, print rules) in the HTML a PDF is printed from. Generated from edition.css, same classes and look, in CSS reading systems handle; don't keep a hand-made download stylesheet. No toggles there (prose reflows).

## Audio by chapter

An audiobook's chapters or an oral history's sessions are one `<uvalib-audio>` (`uvalib-audio.js`) around a plain list of links to the files, never a native `<audio controls>` per chapter or your own player.

```html
<uvalib-audio
  label="Alice’s Adventures in Wonderland"
  download-href="alice.m4b"
  download-label="Download the whole book"
  download-size="161234567"
>
  <ol>
    <li>
      <a href="ch01.mp3" data-duration="12:31">1. Down the Rabbit-Hole</a>
      <a href="../text.html#ch1">Read the text</a>
    </li>
    <li data-download data-size="9800000">
      <a href="ch02.mp3" data-duration="10:02">2. The Pool of Tears</a>
    </li>
  </ol>
</uvalib-audio>
```

- The first link in each item is the chapter (`data-duration` as `12:31`, `1:02:03` or seconds); other links stay links. `data-download` (+ `data-size`) on an item adds that chapter's download.
- It draws a Play button per chapter, `aria-current` and "Now playing", one player (Back 15 s, Play/Pause, Forward 30 s, a position slider, the time, a speed select 0.75–2×) and one polite status: do not add controls, live regions or keyboard shortcuts of your own. Nothing preloads or autoplays; `continuous` plays on to the next chapter.
- It remembers the chapter, position and speed per page in localStorage and offers "Resume … at 12:30" (`storage-key` when a page has two recordings; `no-resume` to turn it off).
- A cast or credits table goes after it as a `.uvalib-table`. With `base.css` the player's space is held. It reports its own analytics by chapter number. README: "Audio by chapter".

## QR codes

A QR code for a link (an event's page on a slide, a poster, a room sign) is `<uvalib-qr>` (`uvalib-qr.js`), never a QR image from an online generator, `<lean-qr>` or a hand-drawn canvas.

```html
<uvalib-qr
  value="https://scholarslab.lib.virginia.edu/events/mapping-the-book-trade/"
  show-link
></uvalib-qr>
```

- It is an inline `<svg role="img">` named "QR code for scholarslab.lib.virginia.edu/events/mapping-the-book-trade" (`label` to name it yourself): UVA navy modules on a white tile with the quiet zone, rounded eyes and a thin orange frame. `variant="plain"` is a square black code with no frame. `size` (pixels or a CSS length, default 10rem) or `--uvalib-qr-size`; `error-correction` L/M/Q/H (default M).
- The image is not a link and must not be wrapped in one: `show-link` (or `link-label="…"`) adds the address under it as a real link for people who cannot scan. Give each code's link different text when there are several.
- No logo by default, and never a University or Library logo you have not been cleared to use: the marks may not be boxed or cut apart. With approved artwork, `logo-src` and `logo-alt` clear the centre (`logo-size`, default 20% of the side, at most 31%) and use level H.
- Do not invert it or recolour it light for dark mode: it stays dark on white in dark mode and forced colors, and prints without the frame. `toSvgString()`, `toDataURL()` and `download('name.svg')` give the code for print. With `base.css` its square is held. README: "QR codes".

## Finding aids and other trees

A hierarchy of records (a finding aid's collection, series, boxes and folders; nested collections) is `<uvalib-tree>` (`uvalib-tree.js`), never a hand-built `role="tree"`, nested `<details>` or a jQuery tree plugin.

```html
<uvalib-tree label="Papers of the Carr family" checkboxes noun="folders" singular="folder">
  <ul>
    <li data-id="s1" data-expanded data-dates="1780–1860" data-checkable="false">
      Series I: Correspondence
      <ul>
        <li data-id="b1" data-has-children data-detail="Folders 1–4" data-checkable="false">
          Box 1
        </li>
      </ul>
    </li>
    <li data-id="s3" data-checkable="false"><a href="/photographs/">Series III: Photographs</a></li>
  </ul>
</uvalib-tree>
```

- Data in by the `nodes` property (`{ id, label, dates?, detail?, badges?, href?, children?, hasChildren?, expanded?, checkable? }`) or a nested `<ul>` child as above (shown as a plain list without JavaScript). It never fetches.
- Children on demand: a node with `hasChildren` (`data-has-children`) and no children fires `uvalib-tree-load` when opened; call `event.detail.supply(promiseOfChildren)` (or `setChildren(id, children)` later). Loading and failures are shown and announced by the tree; a rejected promise shows the error and opening again retries. Do not add spinners or live regions.
- Keys are the APG treeview's (one tab stop, arrows, Home/End, type-ahead, `*`). A node's `href` is an ordinary link: Enter and a click follow it after `uvalib-tree-activate`, which an app (an MCP App, a router) cancels to open it itself. `current="<id>"` marks the record being viewed.
- `checkboxes`: Space or the box checks a node (`checkable: false` for the levels that cannot be requested), with a polite "3 folders selected" and Clear selection; checks do not cascade. Read `selected` (ids) or `selectedNodes` on `uvalib-tree-selection-change`.
- Only open branches are drawn, so thousands of nodes are fine. With `base.css` the open rows' height is held before it upgrades. It reports its own analytics by level. README: "Trees".

## Presentations

A slide deck in the Library look is `<uvalib-slides>` with `slides.css` (their own import: not in the index, not installed by `<site-page>`); to build or convert a talk, use the `uvalib-presentations` skill (`npx @uvalib/web-components install-skill --skill uvalib-presentations`).
