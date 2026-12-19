import { css, html, nothing, svg, unsafeCSS, type PropertyValues, type TemplateResult } from 'lit';
import { property, state } from 'lit/decorators.js';
import { trackEvent } from '../../base/analytics.js';
import { installLightDomStyles } from '../../base/light-dom-styles.js';
import { UvalibElement } from '../../base/UvalibElement.js';
import { slidesProperty, slidesStructure } from '../../styles/slides.js';
import {
  DEFAULT_TALK_SECONDS,
  PACE_LABELS,
  durationWords,
  formatClock,
  paceStatus,
  parseDuration,
  slideTarget,
} from './pacer.js';
import type { SlidePosition, Stage, StageOptions } from './stage.js';
import { isSoftwareRenderer } from './webgl.js';

export type { SlidePosition, Stage, StageOptions } from './stage.js';

const TAG = 'uvalib-slides';

/** What the deck shows: the slides one at a time, all of them as a page, or the presenter view. */
export type SlidesView = 'present' | 'read' | 'presenter';

/** `uvalib-slides-change`'s detail. */
export interface SlidesChangeDetail {
  /** The slide now shown, from 0. */
  index: number;
  /** Its id (the URL's hash). */
  id: string;
  /** The slide before, from 0. */
  previous: number;
}

/** What started a move: it decides focus, the URL and whether the other window is told. */
type Source = 'key' | 'button' | 'api' | 'history' | 'remote' | 'pacer' | 'swipe';

/**
 * WebGL 2 on a GPU, not a software renderer (see webgl.ts)? The probe's context is released at
 * once; the answer is kept for the page.
 */
let hardwareGL: boolean | undefined;
function hardwareWebGL(): boolean {
  if (hardwareGL !== undefined) return hardwareGL;
  try {
    const gl = document
      .createElement('canvas')
      .getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    hardwareGL = Boolean(gl) && !isSoftwareRenderer(gl!);
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    hardwareGL = false;
  }
  return hardwareGL;
}

/** The stage module, as `import('./stage.js')` gives it. */
export interface StageModule {
  createStage(options: StageOptions): Promise<Stage>;
}

/** Messages between the deck and its presenter view (BroadcastChannel). */
type Message =
  | { type: 'go'; index: number }
  | { type: 'hello' }
  | { type: 'state'; index: number; pacer: PacerShared }
  | { type: 'pacer'; pacer: PacerShared };

interface PacerShared {
  active: boolean;
  /** When the talk started (ms since the epoch), null before the pacer was first started. */
  start: number | null;
}

/** A slide's place on the 1920×1080 design stage, from data-x … data-scale (the 3D stage uses it). */
/** The dataset keys of a slide's position (data-x … data-scale). */
const POSITION_KEYS = ['x', 'y', 'z', 'rotate', 'rotateZ', 'rotateX', 'rotateY', 'scale'] as const;

export function readPositions(slides: readonly HTMLElement[]): SlidePosition[] {
  const num = (el: HTMLElement, name: string, fallback: number) => {
    const v = parseFloat(el.dataset[name] ?? '');
    return Number.isFinite(v) ? v : fallback;
  };
  // As impress.js: once any slide has a position, every missing value is 0 (scale 1), so a slide
  // with only data-y sits at x 0 and one with none sits at the origin (issue #46). Only a deck with
  // no positions at all is laid out in a row.
  const positioned = slides.some((el) =>
    POSITION_KEYS.some((k) => el.dataset[k] !== undefined && el.dataset[k] !== ''),
  );
  return slides.map((el, i) => ({
    x: num(el, 'x', positioned ? 0 : i * 2200),
    y: num(el, 'y', 0),
    z: num(el, 'z', 0),
    rotate: num(el, 'rotate', num(el, 'rotateZ', 0)),
    rotateX: num(el, 'rotateX', 0),
    rotateY: num(el, 'rotateY', 0),
    scale: num(el, 'scale', 1),
  }));
}

/** `Hoo Helper: what's new?` → `hoo-helper-whats-new` (at most 60 characters). */
export function slugify(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '');
}

const squash = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();

/** The slide's first heading, as text (notes left out). */
function headingOf(slide: Element): HTMLElement | null {
  for (const h of slide.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6'))
    if (!h.closest('aside.notes')) return h;
  return null;
}
const titleOf = (slide: Element) =>
  squash(headingOf(slide)?.textContent) || squash(slide.getAttribute('aria-label'));

/** Keys are left alone while focus is in one of these, or in anything inside `IGNORE`. */
const TEXT_ENTRY =
  'input, textarea, select, iframe, [contenteditable]:not([contenteditable="false"])';
const IGNORE = '[data-slides-keys="ignore"]';
/** Space and Enter belong to these (a button's own Space is a click). */
const ACTIVATES =
  'button, a[href], summary, audio, video, [role="button"], [role="link"], [role="checkbox"], [role="switch"], [role="tab"], [role="menuitem"], [role="option"]';
/** Arrow keys belong to these widgets. */
const ARROWS =
  '[role="slider"], [role="listbox"], [role="menu"], [role="menubar"], [role="tablist"], [role="radiogroup"], [role="grid"], [role="tree"], [role="treegrid"], [role="spinbutton"], audio, video';

const PREVIEW = 'uvalib-slides__preview';

/** The chrome's look: controls, dialogs, the presenter view and the reader bar. */
const chromeStructure = css`
  .uvalib-slides__mount {
    display: contents;
  }
  .visually-hidden {
    position: absolute;
    inline-size: 1px;
    block-size: 1px;
    margin: -1px;
    padding: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
    border: 0;
  }
  /* The slides' own stacking context (the stage's z-index values stay inside it). In light DOM
     the slides are the host's children, so the chrome sits far above them instead. */
  .uvalib-slides__slides {
    position: absolute;
    inset: 0;
    z-index: 0;
    isolation: isolate;
  }
  .uvalib-slides__chrome {
    position: absolute;
    inset: 0;
    z-index: 2;
    pointer-events: none;
  }
  .uvalib-slides__chrome > * {
    pointer-events: auto;
  }
  .uvalib-slides__mount > .uvalib-slides__chrome {
    z-index: 100000;
  }
  .uvalib-slides__controls {
    position: absolute;
    inset-inline-end: 1rem;
    inset-block-end: 1rem;
    display: flex;
    align-items: center;
  }
  .uvalib-slides__progress,
  .uvalib-slides__pacer-bar {
    position: absolute;
    inset-inline: 0;
    block-size: 4px;
    pointer-events: none;
  }
  .uvalib-slides__progress {
    inset-block-end: 0;
  }
  .uvalib-slides__pacer-bar {
    inset-block-start: 0;
  }
  .uvalib-slides__progress > span,
  .uvalib-slides__pacer-bar > span {
    display: block;
    block-size: 100%;
  }
  .uvalib-slides__toast {
    position: absolute;
    inset-block-start: 1rem;
    inset-inline: 1rem;
    margin: 0 auto;
    max-inline-size: 40rem;
  }
  .uvalib-slides__toast[hidden],
  .uvalib-slides__controls [hidden] {
    display: none;
  }
`;

const FOCUS_DARK = unsafeCSS('#ffb370');
const FONT = unsafeCSS(
  "var(--uva-font-family, franklin-gothic-urw, 'UVA Franklin Fallback', Arial, Helvetica, sans-serif)",
);
const SURFACE = unsafeCSS('var(--uva-color-surface-raised, #ffffff)');
const TEXT = unsafeCSS('var(--uva-color-text, var(--uva-grey-darkest, #2b2b2b))');
const LINK = unsafeCSS('var(--uva-color-link, var(--uva-brand-blue, #232d4b))');
const FOCUS = unsafeCSS('var(--uva-color-focus, var(--uva-brand-orange, #e57200))');
const ACCENT_BG = unsafeCSS('var(--uva-color-accent-bg, var(--uva-brand-blue, #232d4b))');
const ON_ACCENT = unsafeCSS('var(--uva-color-on-accent, #ffffff)');
const BORDER = unsafeCSS('var(--uva-color-control-border, var(--uva-grey, #808080))');

const look = css`
  :host {
    font-family: ${FONT};
  }
  .uvalib-slides__controls {
    gap: 0.125rem;
    padding: 0.25rem;
    border-radius: 0.5rem;
    background: rgba(11, 16, 32, 0.9);
    color: #ffffff;
    font-family: ${FONT};
    font-size: 1rem;
    line-height: 1.2;
    opacity: 0;
    transition: opacity 0.2s;
  }
  :host([data-active]) .uvalib-slides__controls,
  .uvalib-slides__controls:hover,
  .uvalib-slides__controls:focus-within,
  :host([data-active]) .uvalib-slides__progress {
    opacity: 1;
  }
  .uvalib-slides__progress {
    opacity: 0;
    transition: opacity 0.2s;
  }
  @media (hover: none) {
    .uvalib-slides__controls,
    .uvalib-slides__progress {
      opacity: 1;
    }
  }
  .uvalib-slides__btn {
    display: inline-grid;
    place-items: center;
    min-inline-size: 44px;
    min-block-size: 44px;
    margin: 0;
    padding: 0 0.5rem;
    border: 0;
    border-radius: 0.35rem;
    background: transparent;
    color: inherit;
    font: inherit;
    cursor: pointer;
    touch-action: manipulation;
  }
  .uvalib-slides__btn:hover {
    background: rgba(255, 255, 255, 0.16);
  }
  .uvalib-slides__btn:focus-visible {
    outline: 3px solid ${FOCUS_DARK};
    outline-offset: 1px;
  }
  .uvalib-slides__btn[aria-disabled='true'] {
    opacity: 0.55;
    cursor: default;
  }
  .uvalib-slides__btn svg {
    inline-size: 1.25rem;
    block-size: 1.25rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.25;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .uvalib-slides__counter,
  .uvalib-slides__pacer-time {
    padding-inline: 0.4rem;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .uvalib-slides__counter {
    min-inline-size: 4.5em;
    text-align: center;
  }
  .uvalib-slides__pacer-time {
    border-inline-start: 1px solid rgba(255, 255, 255, 0.4);
  }
  .uvalib-slides__progress > span {
    background: #e57200;
  }
  .uvalib-slides__pacer-bar > span {
    background: #e57200;
    transition: inline-size 1s linear;
  }
  @media (prefers-reduced-motion: reduce) {
    .uvalib-slides__pacer-bar > span {
      transition: none;
    }
  }
  .uvalib-slides__toast {
    padding: 0.75rem 1rem;
    border-inline-start: 4px solid #e57200;
    border-radius: 0.3rem;
    background: #10172b;
    color: #ffffff;
    font-size: 1rem;
    line-height: 1.4;
  }
  .uvalib-slides__dialog {
    box-sizing: border-box;
    inline-size: min(56rem, calc(100% - 2rem));
    max-block-size: calc(100% - 2rem);
    padding: 1.5rem;
    border: 1px solid ${BORDER};
    border-radius: 0.5rem;
    background: ${SURFACE};
    color: ${TEXT};
    font-family: ${FONT};
    font-size: 1rem;
    line-height: 1.5;
  }
  .uvalib-slides__dialog::backdrop {
    background: rgba(11, 16, 32, 0.75);
  }
  .uvalib-slides__dialog h2 {
    margin: 0 0 1rem;
    font-size: 1.5rem;
    line-height: 1.2;
  }
  .uvalib-slides__keys {
    display: grid;
    grid-template-columns: minmax(0, max-content) minmax(0, 1fr);
    gap: 0.5rem 1.5rem;
    margin: 0 0 1.25rem;
  }
  .uvalib-slides__keys dt,
  .uvalib-slides__keys dd {
    margin: 0;
  }
  @media (width < 30rem) {
    .uvalib-slides__keys {
      grid-template-columns: minmax(0, 1fr);
      gap: 0.15rem;
    }
    .uvalib-slides__keys dd {
      margin-block-end: 0.5rem;
    }
  }
  kbd {
    display: inline-block;
    min-inline-size: 1.4em;
    padding: 0 0.35em;
    border: 1px solid ${BORDER};
    border-radius: 0.25rem;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 0.9em;
    text-align: center;
  }
  .uvalib-slides__actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem 1rem;
    align-items: center;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .uvalib-slides__action {
    display: inline-flex;
    align-items: center;
    min-block-size: 44px;
    padding: 0.4rem 1rem;
    border: 2px solid ${ACCENT_BG};
    border-radius: 0.3rem;
    background: ${ACCENT_BG};
    color: ${ON_ACCENT};
    font: inherit;
    text-decoration: none;
    cursor: pointer;
  }
  .uvalib-slides__action--secondary {
    background: transparent;
    color: ${LINK};
  }
  .uvalib-slides__action:hover {
    text-decoration: underline;
  }
  .uvalib-slides__dialog a:not(.uvalib-slides__action),
  .uvalib-slides__reader-bar a:not(.uvalib-slides__action) {
    color: ${LINK};
  }
  .uvalib-slides__dialog :is(a, button):focus-visible,
  .uvalib-slides__reader-bar :is(a, button, input):focus-visible {
    outline: 3px solid ${FOCUS};
    outline-offset: 2px;
  }
  .uvalib-slides__dialog-close {
    margin-block-start: 1.25rem;
  }
  .uvalib-slides__reader-bar {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem 1.5rem;
    align-items: center;
    margin-block-end: 1.5rem;
    padding-block: 0.75rem;
    border-block-end: 1px solid ${BORDER};
    font-family: ${FONT};
    font-size: 1rem;
  }
  .uvalib-slides__reader-bar label {
    display: inline-flex;
    gap: 0.5rem;
    align-items: center;
    min-block-size: 44px;
    cursor: pointer;
  }
  .uvalib-slides__reader-bar input {
    inline-size: 1.25rem;
    block-size: 1.25rem;
    margin: 0;
    accent-color: ${ACCENT_BG};
  }
  .uvalib-slides__presenter {
    box-sizing: border-box;
    display: grid;
    grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
    grid-template-areas:
      'head head'
      'current next'
      'current notes'
      'controls notes';
    grid-template-rows: auto auto minmax(0, 1fr) auto;
    gap: 1rem 1.5rem;
    min-block-size: 100vh;
    min-block-size: 100dvh;
    padding: 1rem 1.5rem;
    background: #10172b;
    color: #ffffff;
    font-family: ${FONT};
    font-size: 1rem;
    line-height: 1.4;
  }
  @media (width < 48rem) {
    .uvalib-slides__presenter {
      grid-template-columns: minmax(0, 1fr);
      grid-template-areas: 'head' 'current' 'controls' 'next' 'notes';
      grid-template-rows: auto;
    }
  }
  .uvalib-slides__p-head {
    grid-area: head;
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem 2rem;
    align-items: center;
  }
  .uvalib-slides__presenter h1 {
    margin: 0 auto 0 0;
    font-size: 1.25rem;
  }
  .uvalib-slides__presenter h2 {
    margin: 0 0 0.5rem;
    color: #c8cdd9;
    font-size: 0.9rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }
  .uvalib-slides__p-current {
    grid-area: current;
  }
  .uvalib-slides__p-next {
    grid-area: next;
  }
  .uvalib-slides__p-notes {
    grid-area: notes;
    display: flex;
    flex-direction: column;
    min-block-size: 12rem;
  }
  .uvalib-slides__p-controls {
    grid-area: controls;
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    align-items: center;
  }
  .uvalib-slides__p-controls .uvalib-slides__btn,
  .uvalib-slides__p-head .uvalib-slides__btn {
    border: 2px solid #c8cdd9;
  }
  .uvalib-slides__clock,
  .uvalib-slides__pace {
    margin: 0;
    font-variant-numeric: tabular-nums;
  }
  .uvalib-slides__clock strong {
    font-size: 1.75rem;
  }
  .uvalib-slides__pace strong {
    color: ${FOCUS_DARK};
  }
  .uvalib-slides__end {
    margin: 0;
    padding: 1rem;
    border: 2px dashed #7a84a0;
    color: #c8cdd9;
  }
  ::slotted(.uvalib-slides__notes),
  .uvalib-slides__notes {
    flex: 1 1 auto;
    overflow: auto;
    padding: 1rem 1.25rem;
    border-radius: 0.3rem;
    background: #ffffff;
    color: #2b2b2b;
    font-size: 1.375rem;
    line-height: 1.5;
  }
  ::slotted(.uvalib-slides__preview) {
    outline: 1px solid #7a84a0;
  }
  @media (forced-colors: active) {
    .uvalib-slides__controls,
    .uvalib-slides__toast {
      border: 1px solid CanvasText;
    }
    .uvalib-slides__progress > span,
    .uvalib-slides__pacer-bar > span {
      background: CanvasText;
    }
  }
  @media print {
    .uvalib-slides__slides {
      position: static;
    }
    .uvalib-slides__chrome,
    .uvalib-slides__reader-bar,
    .uvalib-slides__presenter {
      display: none;
    }
  }
`;

const icon = (d: string) =>
  html`<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${svg`<path d=${d} />`}</svg>`;
const ICONS = {
  prev: 'M15 5 8 12l7 7',
  next: 'm9 5 7 7-7 7',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
};

/** The shortcuts the dialog lists, in order. */
const SHORTCUTS: [keys: string[], what: string][] = [
  [['→', '↓', 'Space', 'Page Down'], 'Next slide'],
  [['←', '↑', 'Shift + Space', 'Page Up'], 'Previous slide'],
  [['Home', 'End'], 'First or last slide'],
  [['Esc'], 'All slides (overview)'],
  [['F'], 'Full screen'],
  [['S'], 'Presenter view (a second window)'],
  [['P'], 'Start or pause the pacer'],
  [['?'], 'This list'],
];

let seq = 0;

/**
 * A presentation in the UVA Library look: each child `<section>` is a slide on a 16:9 stage,
 * letterboxed and scaled to the window (never reflowed). Load `slides.css` with it (the
 * Library look, the layout classes and the rules before the script runs; it may sit beside
 * base.css). The element and slides.css are their own imports: not in the package index, and
 * not installed by `<site-page>`.
 *
 * Keys: → ↓ Space Page Down next; ← ↑ Shift+Space Page Up previous; Home and End; Esc all
 * slides; F full screen; S presenter view; P the pacer; ? the shortcuts. Keys are left alone
 * while focus is in a form field, a contenteditable, an iframe or anything inside
 * `data-slides-keys="ignore"`. Swipe on touch screens; Previous, Next and All slides buttons
 * appear on pointer movement and focus (always on touch screens).
 *
 * Each slide has an id (made from its heading if missing), written to the URL's hash
 * (`history="push"` adds a history entry per slide), so links and Back work. A polite status
 * says "Slide 3 of 22: Heading"; keyboard moves put focus on the slide. `<aside class="notes">`
 * is speaker notes: hidden on the slide, shown in the presenter view (S: a second window kept
 * in step with the deck, with the current and next slide, the notes, the time and the pacer; it
 * is the same page opened with `?view=presenter`, which `openPresenter()` does for you),
 * in the reader view (`?view=read` or `view="read"`: every slide as one page, with a
 * "Show speaker notes" toggle and a Present link) and in print with `?print=notes` or
 * `print="notes"` (one slide a page, landscape, the notes under it).
 *
 * `effects="stage"` moves between slides in 3D (the slides' `data-x`, `data-y`, `data-z`,
 * `data-rotate`, `data-rotate-x`, `data-rotate-y`, `data-scale`), loaded only while
 * presenting, without reduced motion, and only where WebGL 2 runs on a GPU (not in software);
 * otherwise (and always without it) slides change with a View Transition, a crossfade under
 * reduced motion.
 *
 * @tagname uvalib-slides
 * @slot - The slides: one `<section>` each (optionally `class="uvalib-slide uvalib-slide--title"` and so on; see slides.css).
 * @fires uvalib-slides-change - Another slide is shown. `detail` is `{ index, id, previous }` (indexes from 0). Not fired for the first slide. Bubbles and is composed.
 * @fires slideenter - On the slide element when it is shown, the first one included. `detail` is `{ index, id }`. Bubbles.
 * @fires slideleave - On the slide element as another one replaces it. `detail` is `{ index, id }`. Bubbles.
 * @fires uvalib-analytics-event - For `<site-analytics>`: `['uvalib-slides', 'overview-open' | 'shortcuts-open' | 'presenter-open' | 'fullscreen' | 'pacer-start' | 'notes-show']` on the visitor's action. Never a slide title or URL. Bubbles and is composed.
 * @csspart chrome - The layer over the slides with the controls.
 * @csspart controls - Previous, the counter, Next, All slides and Keyboard shortcuts.
 * @csspart dialog - The shortcuts and All slides dialogs.
 * @csspart presenter - The presenter view.
 * @csspart reader-bar - The reader view's bar (Present, Show speaker notes).
 * @cssprop [--uvalib-slide-width=1920px] - A slide's width (set by the element: the window, letterboxed); its height is 9/16 of it and its font size 1/60.
 * @cssprop [--uvalib-slide-bg=#ffffff] - (slides.css) Slide background (navy theme #232d4b).
 * @cssprop [--uvalib-slide-text=#232d4b] - (slides.css) Slide text (navy theme #ffffff).
 * @cssprop [--uvalib-slide-heading=#232d4b] - (slides.css) Headings.
 * @cssprop [--uvalib-slide-muted=#4b5563] - (slides.css) Footers, credits, attributions (7:1 or more).
 * @cssprop [--uvalib-slide-accent=#e57200] - (slides.css) Decoration only: rules, bullets, the code bar.
 * @cssprop [--uvalib-slide-accent-text=#232d4b] - (slides.css) Kickers (navy theme #ffb370).
 * @cssprop [--uvalib-slide-link=#232d4b] - (slides.css) Links (navy theme #91d8f2).
 * @cssprop [--uvalib-slides-letterbox=#0b1020] - (slides.css) Around the 16:9 slide.
 * @cssprop --uva-color-surface-raised - Dark-mode role token: the dialogs' background (else #fff).
 * @cssprop --uva-color-text - Dark-mode role token: the dialogs' text.
 * @cssprop --uva-color-link - Dark-mode role token: links in the dialogs and reader bar.
 * @cssprop --uva-color-focus - Dark-mode role token: focus ring in the dialogs and reader bar.
 */
export class UvalibSlides extends UvalibElement {
  // Embedded mode: links in the content it holds are the page's (`source: null`), not its own.
  protected static override childLinks = false;
  static styles = [chromeStructure, look];

  /**
   * Loads the 3D stage (`effects="stage"`), only where WebGL 2 runs on a GPU: in software (no GPU,
   * a blocked driver, most virtual machines) each frame takes hundreds of milliseconds, so the
   * slides change with View Transitions instead and three.js is never downloaded. Tests replace
   * it with a stub; anything else should leave it alone.
   */
  static loadStage: () => Promise<StageModule> = async () => {
    if (!hardwareWebGL()) throw new Error('WebGL 2 is unavailable or runs in software');
    return import('./stage.js');
  };

  /** `light` (white slides, navy text) or `navy` (navy slides, white text). Empty follows dark mode. */
  @property({ reflect: true }) theme = '';
  /** `stage`: move between slides in 3D (an opt-in module, loaded only when it can run). */
  @property() effects = '';
  /** The talk's length for the pacer (P): `30m`, `1h`, `1h15m`, `45` (minutes) or `25:00`. Default 30 minutes. */
  @property() pacer = '';
  /** With the pacer running, go to the next slide when a slide's time is up. */
  @property({ type: Boolean, attribute: 'pacer-advance' }) pacerAdvance = false;
  /** Where the deck is published, for the shortcuts dialog's "These slides online" (and a closing slide's QR code). */
  @property({ attribute: 'hosted-url' }) hostedUrl = '';
  /** `read`: every slide as one page. The URL's `?view=read` wins; empty presents. */
  @property() view = '';
  /** `push`: one history entry per slide (Back steps through them). Default: the hash is replaced. */
  @property({ attribute: 'history' }) historyMode = '';
  /** `notes`: print the speaker notes under each slide (also `?print=notes`). */
  @property() print = '';
  /** In the page's flow at 16:9 (an embedded deck), instead of filling the window. */
  @property({ type: Boolean, reflect: true }) inline = false;
  /** The deck's accessible name. Empty: the first slide's heading. */
  @property() label = '';

  @state() private current = 0;
  @state() private notesShown = false;
  @state() private announcement = '';
  @state() private toast = '';
  @state() private pacerOn = false;
  @state() private tick = 0;

  private readonly uid = `uvalib-slides-${++seq}`;
  private slideEls: HTMLElement[] = [];
  private positions: SlidePosition[] = [];
  private urlView: SlidesView | null = null;
  private urlPrint = false;
  private booted = false;
  private entered = false;
  private isLight = false;
  private observer?: MutationObserver;
  private channel: BroadcastChannel | null = null;
  private stage: Stage | null = null;
  private stageLoading = false;
  private stageOverview = false;
  private stageSuspended = false;
  private vt: ViewTransition | null = null;
  private activeTimer?: ReturnType<typeof setTimeout>;
  private toastTimer?: ReturnType<typeof setTimeout>;
  private ticker?: ReturnType<typeof setInterval>;
  private pointer: { x: number; y: number; id: number } | null = null;
  private reduced?: MediaQueryList;
  private filledPreview = -1;
  private ours = new WeakSet<Element>();
  /** The talk's start (ms), shared with the other window. */
  private talkStart: number | null = null;
  private slideStart = 0;
  private slideSeconds = 0;
  private readonly openedAt = Date.now();
  /** The clock, in ms. Tests may replace it. */
  protected now: () => number = () => Date.now();

  /** The slide shown, from 0. */
  get index(): number {
    return this.current;
  }

  /** The slide elements, in order. */
  get slides(): HTMLElement[] {
    return [...this.slideEls];
  }

  /** What the deck shows now. */
  get currentView(): SlidesView {
    if (this.urlView) return this.urlView;
    const v = this.view.trim().toLowerCase();
    return v === 'read' || v === 'presenter' ? v : 'present';
  }

  /** Show slide `target` (an index from 0, or a slide id). Resolves when the move has ended. */
  goTo(target: number | string): Promise<void> {
    const i = typeof target === 'number' ? target : this.indexOfId(target);
    if (i < 0 || !Number.isFinite(i)) return Promise.resolve();
    return this.navigate(Math.trunc(i), 'api');
  }

  /** The next slide (nothing on the last one). */
  next(): Promise<void> {
    return this.navigate(this.current + 1, 'api');
  }

  /** The previous slide (nothing on the first one). */
  prev(): Promise<void> {
    return this.navigate(this.current - 1, 'api');
  }

  /** Open the presenter view in a second window. False when the browser blocked it. */
  openPresenter(): boolean {
    const url = new URL(location.href);
    url.searchParams.set('view', 'presenter');
    url.hash = this.slideEls[this.current]?.id ?? '';
    const w = window.open(url.href, `${TAG}-presenter`, 'popup,width=1200,height=780');
    trackEvent(this, [TAG, 'presenter-open']);
    if (!w) {
      this.showToast(
        'The presenter view was blocked. Allow pop-ups for this site, then press S again.',
      );
      return false;
    }
    return true;
  }

  // ---- lifecycle -------------------------------------------------------------------------

  protected override createRenderRoot(): HTMLElement | DocumentFragment {
    this.isLight = this.hasAttribute('no-shadow-dom') || this.noShadowDom;
    if (!this.isLight) {
      const root = super.createRenderRoot();
      if (root instanceof ShadowRoot && this.noStyle && chromeStructure.styleSheet)
        root.adoptedStyleSheets = [chromeStructure.styleSheet];
      return root;
    }
    const mount = this.ownerDocument.createElement('div');
    mount.className = 'uvalib-slides__mount';
    this.prepend(mount);
    return mount;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    const doc = this.ownerDocument;
    installLightDomStyles(`${TAG}::property`, slidesProperty, {
      root: doc,
      scope: false,
      layer: false,
    });
    installLightDomStyles(`${TAG}::structure`, slidesStructure, { root: doc, scope: false });
    const node = this.getRootNode();
    if (node instanceof ShadowRoot)
      installLightDomStyles(`${TAG}::structure`, slidesStructure, { root: node, scope: false });
    if (this.isLight) {
      const root = node instanceof Document || node instanceof ShadowRoot ? node : undefined;
      const styled = this.styledLight;
      installLightDomStyles(
        styled ? TAG : `${TAG}::chrome`,
        styled ? (this.constructor as typeof UvalibSlides).elementStyles : chromeStructure,
        { root, styled },
      );
    }
    if (!this.booted) {
      this.booted = true;
      const params = new URLSearchParams(location.search);
      const v = params.get('view');
      this.urlView = v === 'read' || v === 'presenter' ? v : null;
      this.urlPrint = params.get('print') === 'notes';
      this.collect();
      const fromHash = this.indexOfHash();
      if (fromHash >= 0) this.current = fromHash;
      this.slideSeconds = Math.round(this.talkSeconds / Math.max(1, this.slideEls.length));
      this.slideStart = this.now();
    } else this.collect();
    this.applyView();
    this.observer = new MutationObserver(() => this.collect());
    this.observer.observe(this, { childList: true });
    this.listen(true);
    this.openChannel();
    void this.startStage();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.observer?.disconnect();
    this.listen(false);
    this.channel?.close();
    this.channel = null;
    this.stopTicker();
    clearTimeout(this.activeTimer);
    clearTimeout(this.toastTimer);
    this.dropStage();
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (changed.has('view') || changed.has('print') || changed.has('label')) this.applyView();
    if (changed.has('effects') && this.booted) {
      if (this.wantsStage()) void this.startStage();
      else this.dropStage();
    }
    if (changed.has('theme') && this.stage) this.stage.setTheme(this.stageTheme(), this.colors());
  }

  protected override updated(): void {
    if (this.currentView === 'presenter') this.fillPresenter();
    if (!this.entered && this.slideEls.length) {
      this.entered = true;
      const s = this.slideEls[this.current]!;
      s.dispatchEvent(
        new CustomEvent('slideenter', { bubbles: true, detail: { index: this.current, id: s.id } }),
      );
    }
  }

  // ---- slides ----------------------------------------------------------------------------

  /** Read the child sections: class, id, roles, lazy iframes; the print notes; the host's role. */
  private collect(): void {
    const found = [...this.children].filter(
      (c): c is HTMLElement => c instanceof HTMLElement && c.localName === 'section',
    );
    const same =
      found.length === this.slideEls.length && found.every((s, i) => s === this.slideEls[i]);
    if (same && this.booted && this.slideEls.length) return;
    this.slideEls = found;
    const used = new Set<string>();
    found.forEach((s, i) => {
      s.classList.add('uvalib-slide');
      if (!s.id) {
        const base = slugify(titleOf(s)) || `slide-${i + 1}`;
        let id = base;
        for (let n = 2; used.has(id) || this.ownerDocument.getElementById(id); n++)
          id = `${base}-${n}`;
        s.id = id;
      }
      used.add(s.id);
      if (i !== this.current)
        for (const f of s.querySelectorAll('iframe:not([loading])'))
          f.setAttribute('loading', 'lazy');
    });
    this.positions = readPositions(found);
    if (this.current >= found.length) this.current = Math.max(0, found.length - 1);
    this.applyView();
    this.requestUpdate();
  }

  /** Attributes for the current view: data-view, roles and labels, which slide is shown. */
  private applyView(): void {
    if (!this.booted) return;
    const view = this.currentView;
    this.dataset.view = view;
    const n = this.slideEls.length;
    const deck = view !== 'read';
    this.ownAttr(this, 'role', deck ? 'region' : null);
    this.ownAttr(this, 'aria-roledescription', deck ? 'slide deck' : null);
    const first = this.slideEls[0] && headingOf(this.slideEls[0]);
    if (first && !first.id) first.id = `${this.uid}-title`;
    const label = this.label.trim();
    this.ownAttr(this, 'aria-label', deck && label ? label : null);
    this.ownAttr(this, 'aria-labelledby', deck && !label && first ? first.id : null);
    this.slideEls.forEach((s, i) => {
      this.ownAttr(s, 'role', deck ? 'group' : null);
      this.ownAttr(s, 'aria-roledescription', deck ? 'slide' : null);
      this.ownAttr(s, 'aria-label', deck ? `${i + 1} of ${n}` : null);
      this.ownAttr(s, 'tabindex', view === 'present' ? '-1' : null);
      s.toggleAttribute('data-current', i === this.current);
    });
    const printNotes = this.print.trim().toLowerCase() === 'notes' || this.urlPrint;
    this.toggleAttribute('data-notes', view === 'read' && this.notesShown);
    if (printNotes) this.dataset.print = 'notes';
    else delete this.dataset.print;
    this.printCopies(printNotes && view !== 'read');
  }

  /**
   * Set an attribute the element owns, unless the author set it first; null removes it (only
   * if it was the element's).
   */
  private ownAttr(el: Element, name: string, value: string | null): void {
    const key = `${name}`;
    const mine = (el as unknown as Record<symbol, Set<string>>)[OWN] ?? new Set<string>();
    (el as unknown as Record<symbol, Set<string>>)[OWN] = mine;
    if (el.hasAttribute(name) && !mine.has(key)) return;
    if (value === null) {
      if (mine.has(key)) el.removeAttribute(name);
      mine.delete(key);
      return;
    }
    mine.add(key);
    if (el.getAttribute(name) !== value) el.setAttribute(name, value);
  }

  /** Print with notes: a copy of each slide's notes after it (shown only in print). */
  private printCopies(on: boolean): void {
    for (const old of this.querySelectorAll(':scope > .uvalib-slides__print-notes')) old.remove();
    if (!on) return;
    for (const s of this.slideEls) {
      const notes = [...s.querySelectorAll('aside.notes')];
      if (!notes.length) continue;
      const box = this.ownerDocument.createElement('div');
      box.className = 'uvalib-slides__print-notes';
      box.setAttribute('aria-hidden', 'true');
      for (const n of notes) {
        const c = n.cloneNode(true) as HTMLElement;
        stripIds(c);
        box.append(...c.childNodes);
      }
      this.ours.add(box);
      s.after(box);
    }
  }

  private indexOfId(id: string): number {
    if (!id) return -1;
    const i = this.slideEls.findIndex((s) => s.id === id);
    if (i >= 0) return i;
    let el: Element | null = null;
    try {
      el = this.querySelector(`#${CSS.escape(id)}`);
    } catch {
      return -1;
    }
    return el ? this.slideEls.findIndex((s) => s.contains(el)) : -1;
  }

  private indexOfHash(): number {
    let id = location.hash.slice(1);
    try {
      id = decodeURIComponent(id);
    } catch {
      // keep it as it is
    }
    return this.indexOfId(id);
  }

  /** Mark slide `i` as the one shown. */
  private show(i: number): void {
    const staged = !!this.stage;
    this.slideEls.forEach((s, j) => {
      s.toggleAttribute('data-current', j === i);
      // Under the stage every slide stays laid out: the others are inert and hidden from
      // assistive technology instead of display: none.
      const hide = staged && j !== i;
      if (hide !== this.ours.has(s)) {
        if (hide) this.ours.add(s);
        else this.ours.delete(s);
        s.inert = hide;
        if (hide) s.setAttribute('aria-hidden', 'true');
        else s.removeAttribute('aria-hidden');
      }
    });
  }

  private async navigate(target: number, source: Source): Promise<void> {
    const n = this.slideEls.length;
    if (!n) return;
    const i = Math.max(0, Math.min(n - 1, target));
    const previous = this.current;
    if (i === previous) return;
    const oldEl = this.slideEls[previous]!;
    const newEl = this.slideEls[i]!;
    const direction: 1 | -1 = i > previous ? 1 : -1;
    const active = this.ownerDocument.activeElement;
    const focusInside = !!active && oldEl.contains(active);
    oldEl.dispatchEvent(
      new CustomEvent('slideleave', { bubbles: true, detail: { index: previous, id: oldEl.id } }),
    );
    this.current = i;
    let updated: Promise<unknown>;
    let finished: Promise<unknown>;
    if (this.stage) {
      if (this.stageOverview) {
        this.stageOverview = false;
        await this.stage.overview(false).catch(() => {});
      }
      this.show(i);
      updated = Promise.resolve();
      finished = this.stage.goTo(i, { direction }).catch(() => {});
    } else ({ updated, finished } = this.transition(oldEl, newEl, direction, () => this.show(i)));
    if (source !== 'history') this.writeHash(newEl.id);
    if (source !== 'remote') this.post({ type: 'go', index: i });
    this.announce(`Slide ${i + 1} of ${n}${titleOf(newEl) ? `: ${titleOf(newEl)}` : ''}`);
    this.enterPacer();
    await updated;
    if (this.currentView === 'present' && (source === 'key' || source === 'swipe' || focusInside))
      newEl.focus({ preventScroll: true });
    newEl.dispatchEvent(
      new CustomEvent('slideenter', { bubbles: true, detail: { index: i, id: newEl.id } }),
    );
    this.dispatchEvent(
      new CustomEvent<SlidesChangeDetail>('uvalib-slides-change', {
        detail: { index: i, id: newEl.id, previous },
        bubbles: true,
        composed: true,
      }),
    );
    await finished;
  }

  /** A same-document View Transition, or the change at once where there is none. */
  private transition(
    oldEl: HTMLElement,
    newEl: HTMLElement,
    direction: 1 | -1,
    update: () => void,
  ): { updated: Promise<unknown>; finished: Promise<unknown> } {
    const doc = this.ownerDocument;
    if (this.currentView !== 'present' || typeof doc.startViewTransition !== 'function') {
      update();
      return { updated: Promise.resolve(), finished: Promise.resolve() };
    }
    this.vt?.skipTransition();
    const root = doc.documentElement;
    root.dataset.uvalibSlidesDirection = direction > 0 ? 'forward' : 'back';
    oldEl.style.viewTransitionName = 'uvalib-slide';
    const callback = () => {
      oldEl.style.viewTransitionName = '';
      update();
      newEl.style.viewTransitionName = 'uvalib-slide';
    };
    let t: ViewTransition;
    try {
      t = doc.startViewTransition({
        update: callback,
        types: [direction > 0 ? 'uvalib-slides-forward' : 'uvalib-slides-back'],
      } as unknown as () => void);
    } catch {
      t = doc.startViewTransition(callback);
    }
    this.vt = t;
    t.ready.catch(() => {});
    const finished = t.finished
      .catch(() => {})
      .finally(() => {
        newEl.style.viewTransitionName = '';
        oldEl.style.viewTransitionName = '';
        if (this.vt === t) {
          this.vt = null;
          delete root.dataset.uvalibSlidesDirection;
        }
      });
    return { updated: t.updateCallbackDone.catch(() => {}), finished };
  }

  private writeHash(id: string): void {
    if (this.currentView === 'read' || !id) return;
    const url = new URL(location.href);
    url.hash = id;
    if (url.href === location.href) return;
    if (this.historyMode.trim().toLowerCase() === 'push') history.pushState(null, '', url.href);
    else history.replaceState(history.state, '', url.href);
  }

  private announce(text: string): void {
    // The same text twice in a row would not be announced again.
    this.announcement = this.announcement === text ? `${text} ` : text;
  }

  private showToast(text: string): void {
    this.toast = text;
    this.announce(text);
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => (this.toast = ''), 8000);
  }

  // ---- input -----------------------------------------------------------------------------

  private listen(on: boolean): void {
    const doc = this.ownerDocument;
    const m = on ? 'addEventListener' : 'removeEventListener';
    doc[m]('keydown', this.onKey as EventListener);
    window[m]('hashchange', this.onHash);
    window[m]('popstate', this.onHash);
    window[m]('resize', this.onResize);
    window[m]('beforeprint', this.onBeforePrint);
    window[m]('afterprint', this.onAfterPrint);
    doc[m]('uvalib-color-scheme-change', this.onScheme);
    this[m]('pointerdown', this.onPointerDown as EventListener);
    this[m]('pointerup', this.onPointerUp as EventListener);
    this[m]('pointermove', this.onPointerMove as EventListener);
    if (on) {
      this.reduced ??= window.matchMedia('(prefers-reduced-motion: reduce)');
      this.reduced.addEventListener('change', this.onMotion);
    } else this.reduced?.removeEventListener('change', this.onMotion);
  }

  /** Whether a key event on the document is this deck's: inside it, or on the page itself. */
  private owns(e: Event): boolean {
    const path = e.composedPath();
    if (path.includes(this)) return true;
    const t = path[0];
    const doc = this.ownerDocument;
    const pageLevel =
      !t || t === doc.body || t === doc.documentElement || t === doc || t === window;
    return pageLevel && doc.querySelector(TAG) === this;
  }

  /** Whether the key belongs to what has focus (a field, a widget, a demo). */
  private leaveAlone(e: KeyboardEvent): boolean {
    for (const n of e.composedPath()) {
      if (!(n instanceof Element)) continue;
      if (n === this) return false;
      if (n.matches(IGNORE) || n.matches(TEXT_ENTRY)) return true;
      if ((n as HTMLElement).isContentEditable) return true;
      if ((e.key === ' ' || e.key === 'Enter') && n.matches(ACTIVATES)) return true;
      if (e.key.startsWith('Arrow') && n.matches(ARROWS)) return true;
    }
    return false;
  }

  private readonly onKey = (e: KeyboardEvent): void => {
    if (e.defaultPrevented || e.isComposing || e.altKey || e.ctrlKey || e.metaKey) return;
    const view = this.currentView;
    if (view === 'read' || !this.owns(e) || this.leaveAlone(e)) return;
    if (this.dialogOpen()) return;
    const k = e.key;
    let handled = true;
    if (['ArrowRight', 'ArrowDown', 'PageDown'].includes(k) || (k === ' ' && !e.shiftKey))
      void this.navigate(this.current + 1, 'key');
    else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(k) || (k === ' ' && e.shiftKey))
      void this.navigate(this.current - 1, 'key');
    else if (k === 'Home') void this.navigate(0, 'key');
    else if (k === 'End') void this.navigate(this.slideEls.length - 1, 'key');
    else if (k === 'p' || k === 'P') this.togglePacer();
    else if (view !== 'present') handled = false;
    else if (k === 'Escape') void this.toggleOverview();
    else if (k === 'f' || k === 'F') void this.toggleFullscreen();
    else if (k === 's' || k === 'S') this.openPresenter();
    else if (k === '?') this.openShortcuts();
    else if (k === 'Enter' && this.stageOverview) void this.toggleOverview();
    else handled = false;
    if (handled) e.preventDefault();
  };

  private dialogOpen(): boolean {
    return [...this.renderRoot.querySelectorAll('dialog')].some((d) => d.open);
  }

  private readonly onHash = (): void => {
    const i = this.indexOfHash();
    if (i >= 0 && i !== this.current) void this.navigate(i, 'history');
  };

  private readonly onResize = (): void => this.stage?.resize();

  private readonly onScheme = (): void => {
    if (this.stage)
      requestAnimationFrame(() => this.stage?.setTheme(this.stageTheme(), this.colors()));
  };

  private readonly onMotion = (): void => {
    if (this.wantsStage()) void this.startStage();
    else this.dropStage();
  };

  private readonly onBeforePrint = (): void => {
    if (!this.stage) return;
    this.stageSuspended = true;
    this.dropStage();
  };

  private readonly onAfterPrint = (): void => {
    if (!this.stageSuspended) return;
    this.stageSuspended = false;
    void this.startStage();
  };

  private readonly onPointerMove = (): void => {
    if (this.currentView !== 'present') return;
    this.toggleAttribute('data-active', true);
    clearTimeout(this.activeTimer);
    this.activeTimer = setTimeout(() => this.removeAttribute('data-active'), 3000);
  };

  private readonly onPointerDown = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse' || this.currentView !== 'present') return;
    this.pointer = { x: e.clientX, y: e.clientY, id: e.pointerId };
  };

  private readonly onPointerUp = (e: PointerEvent): void => {
    const p = this.pointer;
    this.pointer = null;
    if (!p || p.id !== e.pointerId) return;
    const path = e.composedPath();
    if (
      path.some(
        (n) =>
          n instanceof Element &&
          (n.matches(IGNORE) || n.matches(TEXT_ENTRY) || n.matches('.uvalib-slides__chrome *')),
      )
    )
      return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    void this.navigate(this.current + (dx < 0 ? 1 : -1), 'swipe');
  };

  // ---- overview, shortcuts, full screen --------------------------------------------------

  private dialog(name: 'overview' | 'shortcuts'): HTMLDialogElement | null {
    return this.renderRoot.querySelector<HTMLDialogElement>(`dialog[data-dialog="${name}"]`);
  }

  /** Esc: the stage's own overview while it runs, else the All slides dialog. */
  private async toggleOverview(): Promise<void> {
    if (this.stage) {
      this.stageOverview = !this.stageOverview;
      this.announce(
        this.stageOverview
          ? 'All slides. Press Escape or Enter to return to the slide.'
          : `Slide ${this.current + 1} of ${this.slideEls.length}`,
      );
      if (this.stageOverview) trackEvent(this, [TAG, 'overview-open']);
      await this.stage.overview(this.stageOverview).catch(() => {});
      return;
    }
    this.openOverview();
  }

  /** The All slides dialog: a button per slide, with a picture of it. */
  openOverview(): void {
    const d = this.dialog('overview');
    if (!d || d.open) return;
    const grid = this.box('overview', 'uvalib-slides__overview-grid');
    grid.setAttribute('role', 'list');
    grid.replaceChildren(
      ...this.slideEls.map((s, i) => {
        const item = this.ownerDocument.createElement('div');
        item.setAttribute('role', 'listitem');
        const b = this.ownerDocument.createElement('button');
        b.type = 'button';
        b.className = 'uvalib-slides__thumb';
        if (i === this.current) b.setAttribute('aria-current', 'true');
        const pic = this.ownerDocument.createElement('span');
        pic.className = PREVIEW;
        pic.setAttribute('aria-hidden', 'true');
        pic.append(cloneSlide(s));
        const label = this.ownerDocument.createElement('span');
        label.className = 'uvalib-slides__thumb-label';
        label.textContent = `${i + 1}. ${titleOf(s) || `Slide ${i + 1}`}`;
        b.append(pic, label);
        b.addEventListener('click', () => {
          d.close();
          void this.navigate(i, 'key').then(() => {
            if (i === this.current) this.slideEls[i]?.focus({ preventScroll: true });
          });
        });
        item.append(b);
        return item;
      }),
    );
    d.showModal();
    grid.querySelector<HTMLButtonElement>('[aria-current="true"]')?.focus();
    trackEvent(this, [TAG, 'overview-open']);
  }

  /** The keyboard shortcuts dialog. */
  openShortcuts(): void {
    const d = this.dialog('shortcuts');
    if (!d || d.open) return;
    d.showModal();
    trackEvent(this, [TAG, 'shortcuts-open']);
  }

  private onDialogClose = (e: Event): void => {
    const d = e.target as HTMLDialogElement;
    if (d.dataset.dialog === 'overview')
      this.box('overview', 'uvalib-slides__overview-grid').replaceChildren();
  };

  private async toggleFullscreen(): Promise<void> {
    const doc = this.ownerDocument;
    try {
      if (doc.fullscreenElement) await doc.exitFullscreen();
      else if (typeof this.requestFullscreen === 'function') {
        await this.requestFullscreen();
        trackEvent(this, [TAG, 'fullscreen']);
      } else throw new Error('no fullscreen');
    } catch {
      this.showToast('Full screen is not available here.');
    }
  }

  private printWithNotes(): void {
    const had = this.dataset.print === 'notes';
    if (!had) {
      this.dataset.print = 'notes';
      this.printCopies(true);
    }
    const restore = () => {
      if (!had) this.applyView();
    };
    window.addEventListener('afterprint', restore, { once: true });
    this.dialog('shortcuts')?.close();
    window.print();
  }

  // ---- boxes for clones (light DOM, so slides.css styles them) -----------------------------

  /**
   * The light-DOM element a named part of the chrome holds: in shadow DOM a child of the host
   * with `slot=<name>`, in light DOM the placeholder the template drew.
   */
  private box(name: string, cls: string): HTMLElement {
    if (this.isLight) {
      const el = this.renderRoot.querySelector<HTMLElement>(`[data-box="${name}"]`);
      if (el) return el;
    }
    let el = this.querySelector<HTMLElement>(`:scope > [slot="${name}"]`);
    if (!el) {
      el = this.ownerDocument.createElement('div');
      el.className = cls;
      el.slot = name;
      this.ours.add(el);
      this.append(el);
    }
    return el;
  }

  private slotFor(name: string, cls: string): TemplateResult {
    return this.isLight
      ? html`<div class=${cls} data-box=${name}></div>`
      : html`<slot name=${name}></slot>`;
  }

  // ---- presenter view and the other window ----------------------------------------------

  private channelName(): string {
    return `${TAG}:${location.pathname}:${this.id}`;
  }

  private openChannel(): void {
    if (this.channel || typeof BroadcastChannel !== 'function') return;
    if (this.currentView === 'read') return;
    this.channel = new BroadcastChannel(this.channelName());
    this.channel.onmessage = (e: MessageEvent<Message>) => this.receive(e.data);
    if (this.currentView === 'presenter') {
      this.post({ type: 'hello' });
      this.startTicker();
    }
  }

  private post(m: Message): void {
    this.channel?.postMessage(m);
  }

  private receive(m: Message): void {
    if (!m || typeof m !== 'object') return;
    if (m.type === 'go' && Number.isInteger(m.index)) void this.navigate(m.index, 'remote');
    else if (m.type === 'hello' && this.currentView === 'present')
      this.post({ type: 'state', index: this.current, pacer: this.pacerShared() });
    else if (m.type === 'state' && Number.isInteger(m.index)) {
      this.setPacer(m.pacer);
      void this.navigate(m.index, 'remote');
    } else if (m.type === 'pacer') this.setPacer(m.pacer);
  }

  private fillPresenter(): void {
    const i = this.current;
    if (this.filledPreview === i) return;
    this.filledPreview = i;
    const s = this.slideEls[i];
    const next = this.slideEls[i + 1];
    this.box('current', PREVIEW).replaceChildren(...(s ? [cloneSlide(s)] : []));
    this.box('next', PREVIEW).replaceChildren(...(next ? [cloneSlide(next)] : []));
    const notes = this.box('notes', 'uvalib-slides__notes');
    const asides = s ? [...s.querySelectorAll('aside.notes')] : [];
    if (asides.length)
      notes.replaceChildren(
        ...asides.map((a) => {
          const c = a.cloneNode(true) as HTMLElement;
          stripIds(c);
          return c;
        }),
      );
    else {
      const p = this.ownerDocument.createElement('p');
      p.textContent = 'No notes for this slide.';
      notes.replaceChildren(p);
    }
  }

  // ---- pacer -----------------------------------------------------------------------------

  private get talkSeconds(): number {
    return parseDuration(this.pacer) ?? DEFAULT_TALK_SECONDS;
  }

  private pacerShared(): PacerShared {
    return { active: this.pacerOn, start: this.talkStart };
  }

  /** P: start or pause the pacer (the talk clock keeps running from its first start). */
  togglePacer(): void {
    this.setPacer({ active: !this.pacerOn, start: this.talkStart ?? this.now() });
    this.post({ type: 'pacer', pacer: this.pacerShared() });
    if (this.pacerOn) {
      trackEvent(this, [TAG, 'pacer-start']);
      this.announce(
        `Pacer on: ${durationWords(this.talkSeconds)} for ${this.slideEls.length} slides, ${durationWords(this.slideSeconds)} for this slide.`,
      );
    } else this.announce('Pacer paused.');
  }

  private setPacer(p: PacerShared | undefined): void {
    if (!p) return;
    this.pacerOn = !!p.active;
    this.talkStart = typeof p.start === 'number' ? p.start : null;
    this.enterPacer();
    if (this.pacerOn || this.currentView === 'presenter') this.startTicker();
    else this.stopTicker();
  }

  /** A slide starts: its share of the time left. */
  private enterPacer(): void {
    this.slideStart = this.now();
    const n = this.slideEls.length;
    if (this.pacerOn && this.talkStart !== null) {
      const left = this.talkSeconds - (this.now() - this.talkStart) / 1000;
      this.slideSeconds = slideTarget(left, n - this.current);
    } else this.slideSeconds = Math.round(this.talkSeconds / Math.max(1, n));
  }

  private startTicker(): void {
    if (this.ticker) return;
    this.ticker = setInterval(() => this.onTick(), 1000);
  }

  private stopTicker(): void {
    clearInterval(this.ticker);
    this.ticker = undefined;
  }

  /** Once a second: redraw the times; with `pacer-advance`, move on when the slide's time is up. */
  protected onTick(): void {
    this.tick++;
    if (!this.pacerOn || !this.pacerAdvance || this.currentView !== 'present') return;
    if (this.slideLeft() > 0) return;
    if (this.current < this.slideEls.length - 1) void this.navigate(this.current + 1, 'pacer');
    else {
      this.setPacer({ active: false, start: this.talkStart });
      this.post({ type: 'pacer', pacer: this.pacerShared() });
      this.announce('Pacer: the last slide.');
    }
  }

  private slideLeft(): number {
    return this.slideSeconds - (this.now() - this.slideStart) / 1000;
  }

  private talkLeft(): number {
    return this.talkStart === null
      ? this.talkSeconds
      : this.talkSeconds - (this.now() - this.talkStart) / 1000;
  }

  // ---- 3D stage --------------------------------------------------------------------------

  private wantsStage(): boolean {
    const effects = this.effects.toLowerCase().split(/[\s,]+/);
    return (
      this.isConnected &&
      effects.includes('stage') &&
      this.currentView === 'present' &&
      !this.stageSuspended &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches &&
      this.slideEls.length > 0
    );
  }

  private stageTheme(): 'light' | 'navy' {
    const t = this.theme.trim().toLowerCase();
    if (t === 'navy' || t === 'light') return t;
    const bg = getComputedStyle(this.slideEls[this.current] ?? this).backgroundColor;
    const [r = 255, g = 255, b = 255] = (bg.match(/[\d.]+/g) ?? []).map(Number);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b < 96 ? 'navy' : 'light';
  }

  private colors(): StageOptions['colors'] {
    const s = getComputedStyle(this.slideEls[this.current] ?? this);
    return { navy: '#232d4b', orange: '#e57200', background: s.backgroundColor, text: s.color };
  }

  private async startStage(): Promise<void> {
    if (this.stage || this.stageLoading || !this.wantsStage()) return;
    this.stageLoading = true;
    let container: HTMLElement | null = null;
    try {
      const mod = await UvalibSlides.loadStage();
      if (!this.wantsStage()) return;
      container = this.box('stage', 'uvalib-slides__stage');
      container.replaceChildren();
      const stage = await mod.createStage({
        host: this,
        container,
        slides: [...this.slideEls],
        positions: this.positions,
        theme: this.stageTheme(),
        colors: this.colors(),
      });
      if (!this.wantsStage()) {
        stage.destroy();
        return;
      }
      this.stage = stage;
      this.dataset.stage = '';
      this.show(this.current);
      await stage.goTo(this.current, { direction: 1, instant: true });
    } catch (err) {
      console.info(`${TAG}: the 3D stage is not available here; using slide transitions.`, err);
      this.dropStage();
    } finally {
      this.stageLoading = false;
    }
  }

  private dropStage(): void {
    const stage = this.stage;
    this.stage = null;
    this.stageOverview = false;
    delete this.dataset.stage;
    try {
      stage?.destroy();
    } catch (err) {
      console.info(`${TAG}: the 3D stage did not close cleanly.`, err);
    }
    this.querySelector(':scope > [slot="stage"]')?.remove();
    if (this.isLight) this.renderRoot.querySelector('[data-box="stage"]')?.replaceChildren();
    this.show(this.current);
  }

  // ---- render ----------------------------------------------------------------------------

  protected override render(): TemplateResult {
    const view = this.currentView;
    if (view === 'read') return this.renderReader();
    if (view === 'presenter') return this.renderPresenter();
    return this.renderPresent();
  }

  private presentUrl(): string {
    const url = new URL(location.href);
    url.searchParams.delete('view');
    url.hash = this.slideEls[this.current]?.id ?? '';
    return url.href;
  }

  private readUrl(): string {
    const url = new URL(location.href);
    url.searchParams.set('view', 'read');
    url.hash = '';
    return url.href;
  }

  private renderReader(): TemplateResult {
    const hasNotes = this.slideEls.some((s) => s.querySelector('aside.notes'));
    return html`<div class="uvalib-slides__reader-bar" part="reader-bar">
        <a class="uvalib-slides__action" href=${this.presentUrl()}>Present</a>
        ${
          hasNotes
            ? html`<label
                ><input
                  type="checkbox"
                  .checked=${this.notesShown}
                  @change=${(e: Event) => {
                    this.notesShown = (e.target as HTMLInputElement).checked;
                    this.toggleAttribute('data-notes', this.notesShown);
                    if (this.notesShown) trackEvent(this, [TAG, 'notes-show']);
                  }}
                />Show speaker notes</label
              >`
            : nothing
        }
        ${this.hostedUrl ? html`<a href=${this.hostedUrl}>These slides online</a>` : nothing}
      </div>
      ${this.isLight ? nothing : html`<slot></slot>`}`;
  }

  private renderPresent(): TemplateResult {
    const n = this.slideEls.length;
    const i = this.current;
    const pct = n ? ((i + 1) / n) * 100 : 0;
    void this.tick;
    const slideLeft = Math.max(0, this.slideLeft());
    const pacerPct = this.slideSeconds ? Math.min(100, (slideLeft / this.slideSeconds) * 100) : 0;
    const helpId = `${this.uid}-shortcuts`;
    const allId = `${this.uid}-all`;
    return html`<div class="uvalib-slides__chrome" part="chrome">
        <div
          class="uvalib-slides__controls"
          part="controls"
          role="group"
          aria-label="Slide controls"
        >
          <button
            type="button"
            class="uvalib-slides__btn"
            aria-label="Previous slide"
            aria-disabled=${i === 0 ? 'true' : 'false'}
            @click=${() => this.navigate(i - 1, 'button')}
          >
            ${icon(ICONS.prev)}
          </button>
          <span class="uvalib-slides__counter">${n ? `${i + 1} / ${n}` : ''}</span>
          <button
            type="button"
            class="uvalib-slides__btn"
            aria-label="Next slide"
            aria-disabled=${i >= n - 1 ? 'true' : 'false'}
            @click=${() => this.navigate(i + 1, 'button')}
          >
            ${icon(ICONS.next)}
          </button>
          <button
            type="button"
            class="uvalib-slides__btn"
            aria-label="All slides"
            aria-haspopup="dialog"
            @click=${() => this.openOverview()}
          >
            ${icon(ICONS.grid)}
          </button>
          <button
            type="button"
            class="uvalib-slides__btn"
            aria-label="Keyboard shortcuts"
            aria-haspopup="dialog"
            @click=${() => this.openShortcuts()}
          >
            <span aria-hidden="true">?</span>
          </button>
          ${
            this.pacerOn
              ? html`<span class="uvalib-slides__pacer-time"
                  >${formatClock(this.talkLeft())} left</span
                >`
              : nothing
          }
        </div>
        <div class="uvalib-slides__progress" aria-hidden="true">
          <span style="inline-size: ${pct}%"></span>
        </div>
        ${
          this.pacerOn
            ? html`<div class="uvalib-slides__pacer-bar" aria-hidden="true">
                <span style="inline-size: ${pacerPct}%"></span>
              </div>`
            : nothing
        }
        <p class="uvalib-slides__toast" aria-hidden="true" ?hidden=${!this.toast}>${this.toast}</p>
        <div class="visually-hidden" role="status">${this.announcement}</div>
      </div>
      ${this.slotFor('stage', 'uvalib-slides__stage')}
      ${this.isLight ? nothing : html`<div class="uvalib-slides__slides"><slot></slot></div>`}
      <dialog
        class="uvalib-slides__dialog"
        part="dialog"
        data-dialog="shortcuts"
        aria-labelledby=${helpId}
        @close=${this.onDialogClose}
      >
        <h2 id=${helpId}>Keyboard shortcuts</h2>
        <dl class="uvalib-slides__keys">
          ${SHORTCUTS.map(
            ([keys, what]) =>
              html`<dt>${keys.map((k, j) => html`${j ? ' ' : ''}<kbd>${k}</kbd>`)}</dt>
                <dd>${what}</dd>`,
          )}
        </dl>
        <ul class="uvalib-slides__actions">
          <li><a class="uvalib-slides__action" href=${this.readUrl()}>Read as a page</a></li>
          <li>
            <button
              type="button"
              class="uvalib-slides__action uvalib-slides__action--secondary"
              @click=${() => this.openPresenter()}
            >
              Presenter view
            </button>
          </li>
          <li>
            <button
              type="button"
              class="uvalib-slides__action uvalib-slides__action--secondary"
              @click=${() => this.printWithNotes()}
            >
              Print with notes
            </button>
          </li>
          ${
            this.hostedUrl
              ? html`<li><a href=${this.hostedUrl}>These slides online</a></li>`
              : nothing
          }
        </ul>
        <form method="dialog" class="uvalib-slides__dialog-close">
          <button class="uvalib-slides__action">Close</button>
        </form>
      </dialog>
      <dialog
        class="uvalib-slides__dialog"
        part="dialog"
        data-dialog="overview"
        aria-labelledby=${allId}
        @close=${this.onDialogClose}
      >
        <h2 id=${allId}>All slides</h2>
        ${this.slotFor('overview', 'uvalib-slides__overview-grid')}
        <form method="dialog" class="uvalib-slides__dialog-close">
          <button class="uvalib-slides__action">Close</button>
        </form>
      </dialog>`;
  }

  private renderPresenter(): TemplateResult {
    const n = this.slideEls.length;
    const i = this.current;
    void this.tick;
    const elapsed = (this.now() - (this.talkStart ?? this.openedAt)) / 1000;
    const status = paceStatus(this.slideSeconds, this.talkSeconds, n);
    const deck = this.label.trim() || (this.slideEls[0] ? titleOf(this.slideEls[0]) : '');
    const curId = `${this.uid}-current`;
    return html`<div class="uvalib-slides__presenter" part="presenter">
        <div class="uvalib-slides__p-head">
          <h1>Presenter view${deck ? html`: ${deck}` : nothing}</h1>
          <p class="uvalib-slides__clock">Elapsed <strong>${formatClock(elapsed)}</strong></p>
          <p class="uvalib-slides__pace">
            ${
              this.pacerOn
                ? html`Talk <strong>${formatClock(this.talkLeft())}</strong> left · this slide
                    <strong>${formatClock(Math.max(0, this.slideLeft()))}</strong> of
                    ${formatClock(this.slideSeconds)} · <strong>${PACE_LABELS[status]}</strong>`
                : html`Pacer paused · ${durationWords(this.talkSeconds)} talk,
                  ${formatClock(this.slideSeconds)} a slide`
            }
          </p>
          <button type="button" class="uvalib-slides__btn" @click=${() => this.togglePacer()}>
            ${this.pacerOn ? 'Pause pacer' : 'Start pacer'}
          </button>
        </div>
        <section class="uvalib-slides__p-current" aria-labelledby=${curId}>
          <h2 id=${curId}>Slide ${n ? i + 1 : 0} of ${n}</h2>
          ${this.slotFor('current', PREVIEW)}
        </section>
        <section class="uvalib-slides__p-next" aria-labelledby="${this.uid}-next">
          <h2 id="${this.uid}-next">Next</h2>
          ${
            i < n - 1
              ? this.slotFor('next', PREVIEW)
              : html`<p class="uvalib-slides__end">End of the slides</p>`
          }
        </section>
        <section class="uvalib-slides__p-notes" aria-labelledby="${this.uid}-notes">
          <h2 id="${this.uid}-notes">Notes</h2>
          ${this.slotFor('notes', 'uvalib-slides__notes')}
        </section>
        <div class="uvalib-slides__p-controls" role="group" aria-label="Slide controls">
          <button
            type="button"
            class="uvalib-slides__btn"
            aria-disabled=${i === 0 ? 'true' : 'false'}
            @click=${() => this.navigate(i - 1, 'button')}
          >
            ${icon(ICONS.prev)} Previous
          </button>
          <button
            type="button"
            class="uvalib-slides__btn"
            aria-disabled=${i >= n - 1 ? 'true' : 'false'}
            @click=${() => this.navigate(i + 1, 'button')}
          >
            Next ${icon(ICONS.next)}
          </button>
        </div>
        <div class="visually-hidden" role="status">${this.announcement}</div>
      </div>
      ${this.isLight ? nothing : html`<slot></slot>`}`;
  }
}

const OWN = Symbol('uvalib-slides-own');

function stripIds(el: Element): void {
  el.removeAttribute('id');
  for (const n of el.querySelectorAll('[id]')) n.removeAttribute('id');
}

/**
 * A still copy of a slide for a preview: no ids, nothing focusable or playing, iframes as a
 * labelled box, inert and hidden from assistive technology (the preview's label names it).
 */
function cloneSlide(slide: HTMLElement): HTMLElement {
  const c = slide.cloneNode(true) as HTMLElement;
  stripIds(c);
  for (const a of ['role', 'aria-roledescription', 'aria-label', 'aria-labelledby', 'tabindex'])
    c.removeAttribute(a);
  c.style.viewTransitionName = '';
  c.setAttribute('data-current', '');
  c.setAttribute('data-uvalib-slides-clone', '');
  c.inert = true;
  for (const n of c.querySelectorAll('aside.notes, script')) n.remove();
  for (const f of c.querySelectorAll('iframe')) {
    const box = slide.ownerDocument.createElement('div');
    box.className = 'uvalib-slides__frame';
    box.textContent = f.title || 'Embedded page';
    box.style.cssText =
      'display:grid;place-items:center;inline-size:100%;block-size:100%;min-block-size:3em;border:0.06em dashed currentColor;';
    f.replaceWith(box);
  }
  for (const a of c.querySelectorAll('a[href]')) a.removeAttribute('href');
  for (const n of c.querySelectorAll('[tabindex], [contenteditable]')) {
    n.removeAttribute('tabindex');
    n.removeAttribute('contenteditable');
  }
  for (const n of c.querySelectorAll<HTMLButtonElement>('button, input, select, textarea'))
    n.disabled = true;
  for (const m of c.querySelectorAll<HTMLMediaElement>('audio, video')) {
    m.removeAttribute('controls');
    m.removeAttribute('autoplay');
    m.preload = 'none';
  }
  return c;
}

declare global {
  interface HTMLElementTagNameMap {
    'uvalib-slides': UvalibSlides;
  }
  interface HTMLElementEventMap {
    'uvalib-slides-change': CustomEvent<SlidesChangeDetail>;
    slideenter: CustomEvent<{ index: number; id: string }>;
    slideleave: CustomEvent<{ index: number; id: string }>;
  }
}
