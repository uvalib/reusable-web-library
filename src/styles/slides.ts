import { css, unsafeCSS } from 'lit';

// <uvalib-slides>' styles, in three parts:
//
// - `slidesProperty` (unlayered): `--uvalib-slide-width`, a registered length, so a slide's
//   width is computed once on the slide (against the deck's container query units) and its
//   children inherit pixels; and the named page every slide prints on (landscape).
// - `slidesStructure` (the element installs it into the document, in @layer uvalib, even with
//   `no-style`): the 16:9 stage, letterboxed and scaled with container query units (never
//   reflowed), one slide shown at a time, the presenter view's and overview's previews, the
//   reader view's flow, print (one slide per page, notes under it with print="notes"), the
//   hidden speaker notes and the slide transitions (View Transitions, in the document because
//   the transition pseudo-elements live there).
// - `slidesLook` (slides.css only, with `slidesProperty`): the Library look (Franklin Gothic,
//   UVA navy and orange, the heading scale on a 1920×1080 design stage), the light and navy
//   themes (auto: navy in the opt-in dark mode), the layout classes, and the rules before the
//   element upgrades (with scripting: the first slide, or the :target one, as it will look;
//   without: an ordinary article of sections). Every look rule is inside :where(), so any rule
//   of the deck's own wins.
//
// Sizes: a slide is `--uvalib-slide-width` wide (1920px unless the deck sets it) and 9/16 of
// that tall; its font size is 1/60 of the width (32px on the design stage), and everything in
// it is in em, so a slide looks the same at any size. The 3D stage (effects="stage") lays the
// slides out at 1920px in its own layer, where the registered initial value applies.

/** A slide, before or after upgrade, and wherever the element or the stage put it. */
const S = ':where(uvalib-slides > section, uvalib-slides .uvalib-slide)';
/** A slide while the deck presents (the element's own rules). */
const P = "uvalib-slides[data-view='present'] > .uvalib-slide";

export const slidesProperty = css`
  @property --uvalib-slide-width {
    syntax: '<length>';
    inherits: true;
    initial-value: 1920px;
  }
  @page uvalib-slide {
    size: landscape;
    margin: 0.4in;
  }
`;

export const slidesStructure = unsafeCSS(`
  uvalib-slides {
    display: block;
    position: relative;
    box-sizing: border-box;
  }
  uvalib-slides .uvalib-slide {
    box-sizing: border-box;
    inline-size: var(--uvalib-slide-width);
    block-size: calc(var(--uvalib-slide-width) * 9 / 16);
    font-size: calc(var(--uvalib-slide-width) / 60);
    container-type: inline-size;
    overflow: hidden;
  }
  uvalib-slides[data-view='present'] {
    container-type: size;
    inline-size: auto;
    block-size: 100vh;
    block-size: 100dvh;
    overflow: hidden;
    touch-action: pan-y pinch-zoom;
  }
  uvalib-slides[data-view='present'][inline] {
    block-size: auto;
    aspect-ratio: 16 / 9;
  }
  uvalib-slides[data-view='present']:fullscreen {
    block-size: 100%;
    aspect-ratio: auto;
  }
  ${P} {
    --uvalib-slide-width: min(100cqi, 100cqb * 16 / 9);
    position: absolute;
    inset: 0;
    margin: auto;
    /* Text spacing or a zoomed-in font may not fit: the slide scrolls, it never reflows. */
    overflow: auto;
  }
  /* Not shown: display none, except under the 3D stage, which projects every slide in place
     (the element makes the others inert and aria-hidden instead). */
  @media not print {
    uvalib-slides[data-view='present']:not([data-stage]) > .uvalib-slide:not([data-current]) {
      display: none !important;
    }
  }
  uvalib-slides[data-view='present'] {
    isolation: isolate;
  }
  ${P}:focus {
    outline: none;
  }
  uvalib-slides[data-view='presenter'] > .uvalib-slide {
    display: none !important;
  }
  uvalib-slides .uvalib-slides__preview {
    display: block;
    position: relative;
    container-type: size;
    aspect-ratio: 16 / 9;
    overflow: hidden;
  }
  uvalib-slides .uvalib-slides__preview > .uvalib-slide {
    --uvalib-slide-width: 100cqi;
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  uvalib-slides .uvalib-slide aside.notes,
  uvalib-slides > .uvalib-slides__print-notes {
    display: none;
  }
  uvalib-slides .uvalib-slides__notes aside.notes {
    display: block;
  }
  uvalib-slides .uvalib-slides__stage {
    position: absolute;
    inset: 0;
  }
  uvalib-slides .uvalib-slides__overview-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 14rem), 1fr));
    gap: 1rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  uvalib-slides .uvalib-slides__thumb {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    inline-size: 100%;
    min-block-size: 44px;
    padding: 0.4rem;
    border: 2px solid #7a84a0;
    border-radius: 0.3rem;
    background: #ffffff;
    color: #232d4b;
    font: inherit;
    text-align: start;
    cursor: pointer;
  }
  uvalib-slides .uvalib-slides__thumb:hover {
    border-color: #232d4b;
  }
  uvalib-slides .uvalib-slides__thumb:focus-visible {
    outline: 3px solid #e57200;
    outline-offset: 2px;
  }
  uvalib-slides .uvalib-slides__thumb[aria-current='true'] {
    border: 4px solid #e57200;
    padding: 0.275rem;
  }
  uvalib-slides .uvalib-slides__thumb-label {
    font-size: 0.95rem;
    line-height: 1.3;
  }
  uvalib-slides .uvalib-slides__thumb[aria-current='true'] .uvalib-slides__thumb-label::after {
    content: ' (current)';
    font-weight: 700;
  }
  uvalib-slides[data-view='read'] {
    container-type: inline-size;
    max-inline-size: 60rem;
    margin-inline: auto;
    padding: 1rem;
  }
  uvalib-slides[data-view='read'] > .uvalib-slide {
    inline-size: auto;
    block-size: auto;
    font-size: 1rem;
    overflow: visible;
    margin-block: 0 2.5rem;
  }
  uvalib-slides[data-view='read'][data-notes] .uvalib-slide aside.notes {
    display: block;
  }
  @media (forced-colors: active) {
    uvalib-slides .uvalib-slides__thumb[aria-current='true'] {
      border-color: Highlight;
    }
  }
  @media print {
    uvalib-slides[data-view]:not([data-view='read']) {
      container-type: inline-size;
      block-size: auto;
      aspect-ratio: auto;
      overflow: visible;
      background: none;
    }
    /* No display here: the not-shown rule above is screen-only, and a layered !important
       display would beat slides.css's unlayered flex and grid layouts (issue #52). */
    uvalib-slides[data-view]:not([data-view='read']) > .uvalib-slide {
      --uvalib-slide-width: 100cqi;
      position: relative;
      inset: auto;
      margin: 0 auto;
      overflow: hidden;
      page: uvalib-slide;
      break-inside: avoid;
      break-after: page;
    }
    uvalib-slides[data-print='notes']:not([data-view='read']) > .uvalib-slide {
      --uvalib-slide-width: 80cqi;
      break-after: auto;
    }
    uvalib-slides[data-print='notes']:not([data-view='read']) > .uvalib-slides__print-notes {
      display: block;
      inline-size: 80cqi;
      margin: 0.75rem auto 0;
      page: uvalib-slide;
      break-after: page;
    }
    uvalib-slides[data-view='read'][data-print='notes'] .uvalib-slide aside.notes {
      display: block;
    }
    uvalib-slides .uvalib-slides__stage {
      display: none;
    }
  }
  @media (prefers-reduced-motion: no-preference) {
    ::view-transition-old(uvalib-slide) {
      animation: 0.4s cubic-bezier(0.4, 0, 0.2, 1) both uvalib-slides-out-start;
    }
    ::view-transition-new(uvalib-slide) {
      animation: 0.4s cubic-bezier(0.4, 0, 0.2, 1) both uvalib-slides-in-end;
    }
    :root[data-uvalib-slides-direction='back']::view-transition-old(uvalib-slide) {
      animation-name: uvalib-slides-out-end;
    }
    :root[data-uvalib-slides-direction='back']::view-transition-new(uvalib-slide) {
      animation-name: uvalib-slides-in-start;
    }
  }
  @keyframes uvalib-slides-out-start {
    to {
      translate: -12% 0;
      opacity: 0;
    }
  }
  @keyframes uvalib-slides-out-end {
    to {
      translate: 12% 0;
      opacity: 0;
    }
  }
  @keyframes uvalib-slides-in-end {
    from {
      translate: 12% 0;
      opacity: 0;
    }
  }
  @keyframes uvalib-slides-in-start {
    from {
      translate: -12% 0;
      opacity: 0;
    }
  }
`);

/** The navy palette (the navy theme, a section divider, a slide's own `uvalib-slide--navy`). */
const NAVY = `
    --uvalib-slide-bg: #232d4b;
    --uvalib-slide-text: #ffffff;
    --uvalib-slide-heading: #ffffff;
    --uvalib-slide-muted: #c8cdd9;
    --uvalib-slide-accent: #e57200;
    --uvalib-slide-accent-text: #ffb370;
    --uvalib-slide-link: #91d8f2;
    --uvalib-slide-code-bg: #141e3c;
    --uvalib-slide-rule: #4f5a7a;`;
const LIGHT = `
    --uvalib-slide-bg: #ffffff;
    --uvalib-slide-text: #232d4b;
    --uvalib-slide-heading: #232d4b;
    --uvalib-slide-muted: #4b5563;
    --uvalib-slide-accent: #e57200;
    --uvalib-slide-accent-text: #232d4b;
    --uvalib-slide-link: #232d4b;
    --uvalib-slide-code-bg: #f1f1f1;
    --uvalib-slide-rule: #dadada;`;
/** Auto (no `theme`) in the opt-in dark mode: each colour follows the deck's color-scheme. */
const AUTO = `
    --uvalib-slide-bg: light-dark(#ffffff, #232d4b);
    --uvalib-slide-text: light-dark(#232d4b, #ffffff);
    --uvalib-slide-heading: light-dark(#232d4b, #ffffff);
    --uvalib-slide-muted: light-dark(#4b5563, #c8cdd9);
    --uvalib-slide-accent-text: light-dark(#232d4b, #ffb370);
    --uvalib-slide-link: light-dark(#232d4b, #91d8f2);
    --uvalib-slide-code-bg: light-dark(#f1f1f1, #141e3c);
    --uvalib-slide-rule: light-dark(#dadada, #4f5a7a);
    --uvalib-slide-section-bg: light-dark(#232d4b, #141e3c);`;

const FONT =
  "var(--uva-font-family, franklin-gothic-urw, 'UVA Franklin Fallback', Arial, Helvetica, sans-serif)";
const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace";

/** Before upgrade, with scripting: the deck as it will look (see slidesStructure). */
const PRE = 'uvalib-slides:not(:defined)';
const PRE_READ = ":root[data-uvalib-slides-view='read'] uvalib-slides:not(:defined)";
/** Reader view: upgraded, or before upgrade with view="read" or the reader-view snippet. */
/** Before upgrade, presenting (not the reader view). */
const PRE_DECK = `:root:not([data-uvalib-slides-view='read']) ${PRE}:not([view='read'])`;
const READ = `:where(uvalib-slides[data-view='read'], ${PRE_READ}, ${PRE}[view='read'])`;

/** The boxes whose text is set a little smaller than a slide's body text (issue #49, #50). */
const BOXES =
  '.uvalib-slide__card, .uvalib-slide__callout, .uvalib-slide__steps, .uvalib-slide__rules, .uvalib-slide__chat';
const TEXT = 'p, li, dd, dt, td, th, figcaption, blockquote';

/** The chat mock-up's palette outside a deck (on an ordinary page): the light theme's, or the
 * opt-in dark mode's. Inside a deck it takes the deck's (or the slide's) theme. */
const CHAT_PAGE = '.uvalib-slide__chat:not(uvalib-slides *)';

// Layouts for text-heavy slides (issue #49): a grid of cards, a callout, numbered steps, a
// labelled list and the dense variant; and the chat mock-up (issue #50). All in em, coloured
// only through --uvalib-slide-*, so both themes and the reader view work; borders, not
// backgrounds, carry the shapes, so they stay visible in forced colors. The orange
// (--uvalib-slide-accent) is decoration only: text uses --uvalib-slide-accent-text.
const LAYOUTS = `
  :where(.uvalib-slide__card, .uvalib-slide__callout, .uvalib-slide__steps > li, .uvalib-slide__chat) :where(ul) {
    list-style-type: disc;
  }
  :where(${S}) :where(${BOXES}) {
    font-size: 1.1em;
  }
  :where(${S}) :where(${BOXES}) :where(${BOXES}) {
    font-size: 1em;
  }
  :where(${S}) :where(${BOXES}) :where(${TEXT}) {
    font-size: 1em;
  }
  :where(${S}) :where(.uvalib-slide__card, .uvalib-slide__callout, .uvalib-slide__steps) :is(h3, h4) {
    font-size: 1.15em;
  }
  :where(.uvalib-slide__chat) :is(h3, h4) {
    font-size: 1.05em;
    font-weight: 700;
    line-height: 1.2;
  }
  :where(${S}) :where(.uvalib-slide__grid, .uvalib-slide__steps) {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: minmax(0, 1fr);
    gap: 0.8em;
    padding: 0;
    list-style: none;
  }
${[2, 3, 4, 5, 6]
  .map(
    (n) => `  :where(${S}) :where(.uvalib-slide__grid--${n}) {
    grid-auto-flow: row;
    grid-template-columns: repeat(${n}, minmax(0, 1fr));
  }`,
  )
  .join('\n')}
  :where(${S}) :where(.uvalib-slide__card, .uvalib-slide__callout, .uvalib-slide__steps > li) {
    display: flex;
    flex-direction: column;
    gap: 0.4em;
    min-inline-size: 0;
    padding: 0.7em 0.9em;
    border: 0.04em solid var(--uvalib-slide-rule);
    background: var(--uvalib-slide-code-bg);
  }
  :where(${S}) :where(.uvalib-slide__card) {
    border-block-start: 0.15em solid var(--uvalib-slide-accent);
  }
  :where(${S}) :where(.uvalib-slide__callout) {
    border-inline-start: 0.2em solid var(--uvalib-slide-accent);
  }
  :where(${S}) :where(.uvalib-slide__steps) {
    counter-reset: uvalib-step;
  }
  :where(${S}) :where(.uvalib-slide__steps) > li {
    position: relative;
    counter-increment: uvalib-step;
  }
  :where(${S}) :where(.uvalib-slide__steps) > li::before {
    content: counter(uvalib-step);
    content: counter(uvalib-step) / '';
    color: var(--uvalib-slide-accent-text);
    font-size: 1.5em;
    font-weight: 700;
    line-height: 1;
    font-variant-numeric: tabular-nums;
  }
  :where(${S}) :where(.uvalib-slide__steps:not([class*='uvalib-slide__grid--'])) > li:not(:last-child)::after {
    content: '\\2192';
    content: '\\2192' / '';
    position: absolute;
    inset-block-start: 50%;
    inset-inline-end: -0.8em;
    inline-size: 0.8em;
    translate: 0 -50%;
    color: var(--uvalib-slide-accent-text);
    font-weight: 700;
    text-align: center;
  }
  :where(${S}) :where(.uvalib-slide__steps--flow) {
    column-gap: 1.4em;
  }
  :where(${S}) :where(.uvalib-slide__steps--flow) > li {
    justify-content: center;
    text-align: center;
  }
  :where(${S}) :where(.uvalib-slide__steps--flow) > li::before {
    content: none;
  }
  :where(${S}) :where(.uvalib-slide__steps--flow:not([class*='uvalib-slide__grid--'])) > li:not(:last-child)::after {
    content: '\\2194';
    content: '\\2194' / '';
    inset-inline-end: -1.4em;
    inline-size: 1.4em;
  }
  :where(${S}) :where(.uvalib-slide__steps) > li:is(.uvalib-slide__step--focus, [aria-current]:not([aria-current='false'])) {
    /* The accent border, thicker (not colour alone), drawn as an outline inside it so the box
       doesn't move when a demo marks another step. */
    border-color: var(--uvalib-slide-accent);
    outline: 0.11em solid var(--uvalib-slide-accent);
    outline-offset: -0.13em;
  }
  :where(${S}) :where(.uvalib-slide__rules) {
    gap: 0.45em;
    padding: 0;
    list-style: none;
  }
  /* The label floats in the item's start padding: the space after it then begins the line and
     collapses, so every line of the text starts at the same edge (issue #56). A grid would make
     each inline element of the text (a link, code) a cell of its own. */
  :where(${S}) :where(.uvalib-slide__rules) > li {
    padding-inline-start: 6.4em;
  }
  :where(${S}) :where(.uvalib-slide__rules) > li > .uvalib-slide__label:first-child {
    float: inline-start;
    margin-block-start: 0.15em;
    margin-inline-start: -8em;
  }
  .uvalib-slide__label {
    display: inline-block;
    box-sizing: border-box;
    min-inline-size: 7.5em;
    margin-inline-end: 0.5em;
    padding: 0.05em 0.4em;
    border: 0.08em solid;
    color: var(--uvalib-slide-accent-text);
    font-size: 0.8em;
    font-weight: 700;
    line-height: 1.3;
    text-align: center;
    text-indent: 0;
  }
  :where(${S}) :where(.uvalib-slide__labels) {
    flex-direction: row;
    flex-wrap: wrap;
    gap: 0.5em;
    padding: 0;
    list-style: none;
  }
  :where(.uvalib-slide__labels) .uvalib-slide__label {
    margin-inline-end: 0;
  }
  .uvalib-slide__stat > strong {
    display: block;
    color: var(--uvalib-slide-accent-text);
    font-size: 1.75em;
    font-weight: 700;
    line-height: 1.1;
    font-variant-numeric: tabular-nums;
  }
  .uvalib-slide__count {
    display: inline-block;
    box-sizing: content-box;
    min-inline-size: calc(var(--uvalib-slide-count-digits, 2) * 1ch);
    margin-inline-start: 0.3em;
    padding: 0 0.3em;
    border: 0.06em solid var(--uvalib-slide-accent-text);
    border-radius: 0.3em;
    background: var(--uvalib-slide-accent-text);
    color: var(--uvalib-slide-bg);
    font-size: 0.8em;
    font-weight: 700;
    line-height: 1.25;
    text-align: center;
    vertical-align: 0.1em;
    font-variant-numeric: tabular-nums;
  }
  :where(${S}) :where(.uvalib-slide__card, .uvalib-slide__chat) :where(td, th) {
    padding-block: 0.15em;
    font-size: 0.9em;
  }
  ${S}:where(.uvalib-slide--dense) {
    row-gap: 0.45em;
    padding: 2em 3em;
  }
  ${S}:where(.uvalib-slide--dense) :where(${TEXT}) {
    font-size: 1em;
  }
  ${S}:where(.uvalib-slide--dense) :where(${BOXES}) {
    font-size: 0.9em;
  }
  ${S}:where(.uvalib-slide--dense) :where(${BOXES}) :where(${BOXES}) {
    font-size: 1em;
  }
  ${S}:where(.uvalib-slide--dense) :where(td, th) {
    padding-block: 0.15em;
    font-size: 0.9em;
  }
  ${S}:where(.uvalib-slide--dense) :where(${BOXES}) :where(td, th) {
    font-size: 1em;
  }
  ${S}:where(.uvalib-slide--dense) h2 {
    font-size: 1.75em;
  }
  ${S}:where(.uvalib-slide--dense) .uvalib-slide__lede {
    font-size: 1.25em;
  }
  :where(${CHAT_PAGE}) {${LIGHT}
  }
  @supports (color: light-dark(#000, #fff)) {
    :root[data-uva-color-scheme] :where(${CHAT_PAGE}) {${AUTO}
    }
  }
  :where(.uvalib-slide__chat) {
    display: flex;
    flex-direction: column;
    gap: 0.6em;
    min-inline-size: 0;
    padding: 0.6em 0.9em;
    border: 0.04em solid var(--uvalib-slide-rule);
    border-radius: 0.3em;
    background: var(--uvalib-slide-code-bg);
    color: var(--uvalib-slide-text);
  }
  :where(.uvalib-slide__chat) :where(p, ul, ol, h3, h4, figure, blockquote, pre) {
    margin: 0;
  }
  .uvalib-slide__chat-header {
    padding-block-end: 0.3em;
    border-block-end: 0.04em solid var(--uvalib-slide-rule);
    color: var(--uvalib-slide-muted);
    font-size: 0.85em;
    font-weight: 700;
  }
  :where(.uvalib-slide__chat-msg) {
    display: grid;
    grid-template-columns: 1.6em minmax(0, 1fr);
    align-items: start;
    gap: 0.5em;
  }
  :where(.uvalib-slide__chat-msg) > :not(.uvalib-slide__chat-avatar) {
    display: flex;
    flex-direction: column;
    grid-column: 2;
    gap: 0.25em;
    min-inline-size: 0;
  }
  .uvalib-slide__chat-avatar {
    display: grid;
    place-items: center;
    box-sizing: border-box;
    inline-size: 1.6em;
    block-size: 1.6em;
    border: 0.04em solid transparent;
    border-radius: 0.25em;
    background: var(--uvalib-slide-rule);
    color: var(--uvalib-slide-text);
    font-weight: 700;
    line-height: 1;
  }
  :where(.uvalib-slide__chat-msg--bot) .uvalib-slide__chat-avatar {
    background: var(--uvalib-slide-accent-text);
    color: var(--uvalib-slide-bg);
  }
  .uvalib-slide__chat-author {
    font-weight: 700;
  }
  .uvalib-slide__chat-time,
  .uvalib-slide__chat-badge {
    margin-inline-start: 0.3em;
    color: var(--uvalib-slide-muted);
    font-size: 0.8em;
    font-weight: 400;
  }
  .uvalib-slide__chat-badge {
    padding: 0 0.3em;
    border: 0.06em solid;
    border-radius: 0.2em;
    letter-spacing: 0.04em;
  }
  .uvalib-slide__chat-note {
    align-self: flex-start;
    padding: 0.05em 0.4em;
    border: 0.06em dashed;
    color: var(--uvalib-slide-muted);
    font-size: 0.85em;
  }
`;

/** Reader view's rules for the decks `r` matches: each slide at a readable width, in the page's
 * text size, not a 16:9 box. */
const reader = (r: string) => `
  ${r} {${LIGHT}
  }
  @supports (color: light-dark(#000, #fff)) {
    :root[data-uva-color-scheme] ${r} {${AUTO}
    }
  }
  ${r} > :where(section, .uvalib-slide) {
    padding: 1.5rem 0 0;
    border-block-start: 3px solid var(--uvalib-slide-accent);
    background: none;
    color: inherit;
    font-size: 1.0625rem;
  }
  ${r} > :where(section, .uvalib-slide):where(.uvalib-slide--section) {
    padding: 1.5rem;
    background: var(--uvalib-slide-section-bg);
    color: var(--uvalib-slide-text);
  }
  ${r} > :where(section, .uvalib-slide) h1 {
    font-size: 2.2em;
  }
  ${r} > :where(section, .uvalib-slide) h2 {
    font-size: 1.6em;
  }
  ${r} > :where(section, .uvalib-slide) h3 {
    font-size: 1.25em;
  }
  ${r} > :where(section, .uvalib-slide) :where(p, li, dd, dt, td, th, figcaption, blockquote) {
    font-size: 1.0625em;
    line-height: 1.5;
  }
  ${r} > :where(section, .uvalib-slide):where(.uvalib-slide--title) h1 {
    font-size: 2.6em;
  }
  ${r} > :where(section, .uvalib-slide):where(.uvalib-slide--image) :where(img, video) {
    block-size: auto;
    object-fit: contain;
  }
  ${r} > :where(section, .uvalib-slide):where(.uvalib-slide--quote) blockquote {
    font-size: 1.35em;
  }
  ${r} :where(.uvalib-slide--two-column > *, .uvalib-slide__stack) {
    gap: 1em;
  }
  ${r} :where(${BOXES}) {
    font-size: 1em;
  }
  ${r} :where(.uvalib-slide__grid, .uvalib-slide__steps) {
    grid-auto-flow: row;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 13rem), 1fr));
  }
  ${r} :where(.uvalib-slide__steps) > li:not(:last-child)::after {
    content: none;
  }
  ${r} :where(.uvalib-slide--embed) > iframe {
    display: none;
  }
  @container (width < 40rem) {
    ${r} > :where(section, .uvalib-slide):where(.uvalib-slide--two-column) {
      grid-template-columns: 1fr;
    }
    ${r} :where(.uvalib-slide__rules) > li {
      padding-inline-start: 0;
    }
    ${r} :where(.uvalib-slide__rules) > li > .uvalib-slide__label:first-child {
      margin-inline-start: 0;
    }
    /* Reflow (issue #62): a table's long words may break, so a few columns still fit a
       phone. A table too wide even so scrolls inside base.css's .uvalib-table-scroll region
       (the layouts reference); without one, its slide scrolls sideways, never the page. The
       table stays display: table, so screen readers keep reading it as a table. */
    ${r} > :where(section, .uvalib-slide) :where(td, th) {
      overflow-wrap: anywhere;
      hyphens: auto;
    }
    ${r} > :where(section, .uvalib-slide) {
      min-inline-size: 0;
      max-inline-size: 100%;
      overflow-x: auto;
      /* Room for focus outlines at the edges, which a scroll container would clip. */
      padding-inline: 4px;
      margin-inline: -4px;
    }
  }
`;

export const slidesLook = unsafeCSS(`
  :where(uvalib-slides) {${LIGHT}
    --uvalib-slide-section-bg: #232d4b;
    --uvalib-slides-letterbox: #0b1020;
    font-family: ${FONT};
  }
  :where(uvalib-slides[theme='navy'], uvalib-slides .uvalib-slide--navy) {${NAVY}
    --uvalib-slide-section-bg: #141e3c;
  }
  :where(uvalib-slides .uvalib-slide--light) {${LIGHT}
  }
  @supports (color: light-dark(#000, #fff)) {
    :root[data-uva-color-scheme] :where(uvalib-slides:not([theme='light'], [theme='navy'])) {${AUTO}
    }
  }
  /* Screen only: unlayered, it would beat the element's layered print reset (issue #52). */
  @media screen {
    :where(uvalib-slides[data-view='present'], ${PRE_DECK}) {
      background: var(--uvalib-slides-letterbox);
    }
  }
  ${S} {
    display: flex;
    flex-direction: column;
    justify-content: flex-start;
    gap: 0.6em;
    padding: 2.5em 3.5em;
    background: var(--uvalib-slide-bg);
    color: var(--uvalib-slide-text);
    font-family: ${FONT};
    line-height: 1.35;
    text-align: start;
  }
  :where(${S}) > * {
    margin: 0;
  }
  /* Blocks nested in a slide lose the browser's margins too (issue #47): spacing comes from
     gaps, as between a slide's own children. A dd keeps its indent. */
  :where(${S}) :where(p, ul, ol, dl, h1, h2, h3, h4, h5, h6, figure, blockquote, table, pre, hr, form, fieldset, details, address, menu) {
    margin: 0;
  }
  /* base.css's table scroll region sets a margin in rem (a fixed 16px on the stage); in a
     slide the gaps space it like any other block (issue #62). One class above base.css's rule
     (both are unlayered), so it wins whichever file loads first. */
  uvalib-slides .uvalib-table-scroll.uvalib-table-scroll {
    margin-block: 0;
  }
  :where(${S}) :where(h1, h2, h3, h4) {
    margin: 0;
    color: var(--uvalib-slide-heading);
    font-weight: 700;
    line-height: 1.1;
    text-wrap: balance;
  }
  :where(${S}) h1 {
    font-size: 2.75em;
  }
  :where(${S}) h2 {
    font-size: 2em;
  }
  :where(${S}) h3 {
    font-size: 1.375em;
  }
  :where(${S}) :where(p, li, dd, dt, td, th, figcaption, blockquote) {
    font-size: 1.25em;
  }
  :where(${S}) :where(li, dd, dt, td, th, figcaption, blockquote) :where(p, li, ul, ol) {
    font-size: 1em;
  }
  :where(${S}) :where(ul, ol) {
    display: flex;
    flex-direction: column;
    gap: 0.35em;
    padding-inline-start: 1.25em;
  }
  :where(${S}) li::marker {
    color: var(--uvalib-slide-accent);
  }
  :where(${S}) a {
    color: var(--uvalib-slide-link);
    text-decoration-thickness: 0.06em;
    text-underline-offset: 0.15em;
  }
  /* <uvalib-qr show-link> on a slide (issue #63): the slide's link colour (light on navy), in em
     so it scales, and wider than a small code. Set on each slide, so a slide's own theme
     (uvalib-slide--navy / --light) gives its own colour. */
  :where(${S}) {
    --uvalib-qr-link: var(--uvalib-slide-link);
    --uvalib-qr-link-size: 0.75em;
    --uvalib-qr-link-width: 24em;
    /* From the code's left edge, inside the slide's padding (issue #64); set center for a code
       centred on its slide. */
    --uvalib-qr-link-align: start;
  }
  :where(${S}) :where(a, button, input, select, textarea, summary, [tabindex='0']):focus-visible {
    outline: 0.1em solid var(--uvalib-slide-accent);
    outline-offset: 0.08em;
  }
  :where(${S}) :where(img, video, svg, canvas, iframe) {
    max-inline-size: 100%;
  }
  :where(${S}) :where(code, kbd, samp) {
    font-family: ${MONO};
    font-size: 0.9em;
  }
  :where(${S}) :where(pre) {
    overflow: auto;
    padding: 0.75em 1em;
    border-inline-start: 0.12em solid var(--uvalib-slide-accent);
    background: var(--uvalib-slide-code-bg);
    font-family: ${MONO};
    font-size: 0.85em;
    line-height: 1.45;
    tab-size: 2;
  }
  :where(${S}) pre code {
    font-size: 1em;
  }
  :where(${S}) table {
    border-collapse: collapse;
  }
  :where(${S}) :where(th, td) {
    padding: 0.3em 0.6em;
    border-block-end: 0.04em solid var(--uvalib-slide-rule);
    text-align: start;
  }
  :where(${S}) .uvalib-slide__kicker {
    display: flex;
    align-items: center;
    gap: 0.5em;
    color: var(--uvalib-slide-accent-text);
    font-size: 0.875em;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  :where(${S}) .uvalib-slide__kicker::before {
    content: '';
    inline-size: 1.5em;
    block-size: 0.15em;
    background: var(--uvalib-slide-accent);
  }
  :where(${S}) .uvalib-slide__lede {
    max-inline-size: 36em;
    color: var(--uvalib-slide-text);
    font-size: 1.5em;
    line-height: 1.3;
  }
  :where(${S}) .uvalib-slide__footer {
    display: flex;
    align-items: center;
    gap: 1em;
    margin-block-start: auto;
    color: var(--uvalib-slide-muted);
    font-size: 0.75em;
  }
  :where(${S}) .uvalib-slide__footer :where(p, li) {
    font-size: 1em;
  }
  :where(${S}) .uvalib-slide__logo {
    display: block;
    inline-size: auto;
    block-size: 2.5em;
    margin: 0.5em;
  }
  :where(${S}) .uvalib-slide__credit {
    color: var(--uvalib-slide-muted);
    font-size: 0.75em;
  }
  ${S}:where(.uvalib-slide--title) {
    justify-content: center;
    gap: 0.8em;
  }
  ${S}:where(.uvalib-slide--title) h1 {
    max-inline-size: 18em;
    font-size: 3.5em;
  }
  ${S}:where(.uvalib-slide--title) h1::after {
    content: '';
    display: block;
    inline-size: 2.5em;
    block-size: 0.08em;
    margin-block-start: 0.3em;
    background: var(--uvalib-slide-accent);
  }
  ${S}:where(.uvalib-slide--section) {${NAVY}
    justify-content: center;
    background: var(--uvalib-slide-section-bg);
    color: var(--uvalib-slide-text);
  }
  ${S}:where(.uvalib-slide--section) h2 {
    font-size: 3em;
  }
  ${S}:where(.uvalib-slide--two-column) {
    display: grid;
    grid-template-columns: 1fr 1fr;
    grid-auto-rows: min-content;
    align-content: start;
    gap: 0.75em 2em;
  }
  ${S}:where(.uvalib-slide--two-column) > :where(h1, h2, h3, .uvalib-slide__kicker, .uvalib-slide__lede, .uvalib-slide__footer, aside.notes) {
    grid-column: 1 / -1;
  }
  /* A column (a <div>, <section> or <article>) and uvalib-slide__stack stack their children
     with the slide's own gap. Wrap running text in a <p>: each child is a flex item. */
  ${S}:where(.uvalib-slide--two-column) > :where(div, section, article),
  :where(${S}) :where(.uvalib-slide__stack) {
    display: flex;
    flex-direction: column;
    gap: 0.6em;
  }
  ${S}:where(.uvalib-slide--quote) {
    justify-content: center;
  }
  :where(${S}) blockquote {
    margin: 0;
    padding-inline-start: 0.75em;
    border-inline-start: 0.1em solid var(--uvalib-slide-accent);
    font-style: normal;
  }
  ${S}:where(.uvalib-slide--quote) blockquote {
    max-inline-size: 26em;
    font-size: 1.75em;
    line-height: 1.3;
  }
  ${S}:where(.uvalib-slide--quote) blockquote :where(footer, cite) {
    display: block;
    margin-block-start: 0.6em;
    color: var(--uvalib-slide-muted);
    font-size: 0.6em;
    font-style: normal;
  }
  ${S}:where(.uvalib-slide--image) {
    display: grid;
    padding: 0;
  }
  ${S}:where(.uvalib-slide--image) > :where(img, figure, video) {
    grid-area: 1 / 1;
    inline-size: 100%;
    block-size: 100%;
    min-block-size: 0;
    margin: 0;
  }
  ${S}:where(.uvalib-slide--image) :where(figure) {
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto;
  }
  ${S}:where(.uvalib-slide--image) :where(img, video) {
    inline-size: 100%;
    block-size: 100%;
    max-inline-size: none;
    object-fit: cover;
  }
  ${S}:where(.uvalib-slide--image) :where(img.uvalib-slide__contain, .uvalib-slide__contain img) {
    object-fit: contain;
  }
  ${S}:where(.uvalib-slide--image) figcaption {
    padding: 0.6em 1.5em;
    background: #10172b;
    color: #ffffff;
    font-size: 0.9em;
  }
  ${S}:where(.uvalib-slide--image) figcaption .uvalib-slide__credit {
    display: block;
    color: #c8cdd9;
    font-size: 0.8em;
  }
  ${S}:where(.uvalib-slide--code) pre {
    flex: 1 1 auto;
    min-block-size: 0;
    font-size: 0.95em;
  }
  ${S}:where(.uvalib-slide--embed) {
    gap: 0.5em;
    padding: 2em 3em;
  }
  ${S}:where(.uvalib-slide--embed) h2 {
    font-size: 1.6em;
  }
  ${S}:where(.uvalib-slide--embed) .uvalib-slide__lede {
    max-inline-size: none;
    font-size: 1.1em;
  }
  ${S}:where(.uvalib-slide--embed) > :where(iframe, .uvalib-slides__frame) {
    box-sizing: border-box;
    flex: 1 1 auto;
    inline-size: 100%;
    block-size: auto;
    min-block-size: 0;
    border: 0.04em solid var(--uvalib-slide-rule);
    background: #ffffff;
  }
${LAYOUTS}
  :where(uvalib-slides) .uvalib-slides__notes,
  :where(uvalib-slides) .uvalib-slides__print-notes,
  :where(uvalib-slides[data-view='read'][data-notes], uvalib-slides[data-print='notes']) aside.notes {
    color: #2b2b2b;
    font-family: ${FONT};
    font-size: 1rem;
    line-height: 1.5;
  }
  :where(uvalib-slides[data-view='read'][data-notes], uvalib-slides[data-print='notes']) .uvalib-slide aside.notes {
    margin-block-start: 1em;
    padding: 0.75em 1em;
    border-inline-start: 3px solid #e57200;
    background: #f1f1f1;
    color: #2b2b2b;
  }
  :where(uvalib-slides[data-view='read'][data-notes]) .uvalib-slide aside.notes::before,
  :where(uvalib-slides) .uvalib-slides__print-notes::before {
    content: 'Speaker notes';
    display: block;
    margin-block-end: 0.25em;
    font-size: 0.8em;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }
${reader(READ)}
  @media (forced-colors: active) {
    :where(${S}) :where(h1, .uvalib-slide__kicker)::after,
    :where(${S}) .uvalib-slide__kicker::before {
      background: CanvasText;
    }
  }
  @media print {
    ${S} {
      print-color-adjust: exact;
    }
    :where(uvalib-slides) .uvalib-slide__logo {
      print-color-adjust: exact;
    }
    :where(uvalib-slides) .uvalib-slides__print-notes {
      background: #ffffff;
    }
    :where(${S}) :where(.uvalib-slide--embed iframe, .uvalib-slide--embed .uvalib-slides__frame) {
      display: none;
    }
    :where(${S}):where(.uvalib-slide--embed) a[href^='http']::after {
      content: ' (' attr(href) ')';
    }
  }

  /* Before the element upgrades, with scripting: the first slide (or the :target one),
     exactly where and as large as it will be, so nothing moves when the script runs. */
  @media (scripting: enabled) {
    ${PRE_DECK} {
      display: block;
      position: relative;
      box-sizing: border-box;
      container-type: size;
      block-size: 100vh;
      block-size: 100dvh;
      overflow: hidden;
    }
    ${PRE_DECK}[inline] {
      block-size: auto;
      aspect-ratio: 16 / 9;
    }
    ${PRE_DECK} > section {
      --uvalib-slide-width: min(100cqi, 100cqb * 16 / 9);
      box-sizing: border-box;
      position: absolute;
      inset: 0;
      inline-size: var(--uvalib-slide-width);
      block-size: calc(var(--uvalib-slide-width) * 9 / 16);
      margin: auto;
      font-size: calc(var(--uvalib-slide-width) / 60);
      container-type: inline-size;
      overflow: hidden;
    }
    ${PRE_DECK}:not(:has(> section:target)) > section:not(:first-of-type),
    ${PRE_DECK}:has(> section:target) > section:not(:target),
    ${PRE} aside.notes {
      display: none;
    }
    ${PRE_READ}, ${PRE}[view='read'] {
      display: block;
      block-size: auto;
      max-inline-size: 60rem;
      margin-inline: auto;
      padding: 1rem;
      background: none;
      container-type: normal;
    }
  }
  /* Without scripting (or the reader-view snippet): an ordinary article of sections. */
  @media (scripting: none) {
    ${PRE} {
      display: block;
      max-inline-size: 60rem;
      margin-inline: auto;
      padding: 1rem;
      background: none;
    }
    ${PRE} aside.notes {
      display: none;
    }
    ${reader(PRE)}
  }

  /* base.css's buttons and badges are sized in rem for pages. On a slide everything is in em
     (the slide's font size is a sixtieth of its width), so they scale with the stage like the
     text around them. The 44px minimum stays on screen-sized decks: at 1920px wide a slide's
     em is 32px, and 1.375em is 44px. Both files are unlayered, so these are one step more specific
     than base.css's rules (.uvalib-button:not(…) is 0,1,1; its size variants 0,2,1) and win
     whichever file loads first. */
  uvalib-slides .uvalib-button.uvalib-button {
    gap: 0.5em;
    min-block-size: 1.375em;
    padding: 0.5em 1.25em;
    font-size: 1em;
  }
  uvalib-slides .uvalib-button.uvalib-button--small.uvalib-button--small {
    min-block-size: 1em;
    padding: 0.25em 0.875em;
    font-size: 0.85em;
  }
  uvalib-slides .uvalib-button.uvalib-button--large.uvalib-button--large {
    min-block-size: 1.625em;
    padding: 0.75em 1.5em;
    font-size: 1.33em;
  }
  uvalib-slides .uvalib-badge.uvalib-badge {
    padding: 0.1em 0.6em;
    font-size: 0.875em;
  }
`);
