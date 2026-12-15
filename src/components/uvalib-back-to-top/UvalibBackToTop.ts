import { css, html, svg, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import { trackEvent } from '../../base/analytics.js';
import { UvalibElement } from '../../base/UvalibElement.js';

const TAG = 'uvalib-back-to-top';
const DEFAULT_LABEL = 'Back to top';
const DEFAULT_OFFSET = 400;
/** Natively focusable: no tabindex needed to take focus. */
const FOCUSABLE =
  'a[href], button, input, select, textarea, summary, [tabindex], [contenteditable]';

const squash = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();

const arrow = svg`<svg class="btt-icon" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path d="M8 2.5 2.5 8l1.4 1.4L7 6.3V14h2V6.3l3.1 3.1L13.5 8z" fill="currentColor"/></svg>`;

/**
 * A “Back to top” button for long pages: minutes, finding aids, transcriptions, long result
 * lists.
 *
 * It stays hidden (`visibility: hidden`, so it is neither a tab stop nor in the accessibility
 * tree) until the top `offset` pixels of the page (default 400) have scrolled out of view:
 * its own document's scroll position (`scrollingElement.scrollTop >= offset`), read on load
 * and on scroll and resize (passive listeners, at most once a frame, or within 100ms where a
 * browser holds back an off-screen frame's animation frames). In a frame, that is the
 * frame's own scrolling, wherever the frame sits in its parent page and however its size
 * changes. If it has focus as it hides, focus moves to the target. Activating it
 * scrolls to the top (smoothly unless the visitor prefers reduced motion) and moves focus to
 * the page's `<h1>` (the first in `<main>`, else the first anywhere, else `#top`), or to
 * `target` (a selector), adding `tabindex="-1"` when it is not focusable, so keyboard and
 * screen reader users land at the top too.
 *
 * The button is fixed in the bottom corner (end side), inside the safe-area insets. The
 * element itself is an empty block 4.75rem tall: put it last in the page's main content and
 * that is the space the button needs, so the last lines can always scroll clear of it. When
 * that space comes into view the button sits in it instead of floating, so it never covers
 * the footer either. It is hidden in print.
 *
 * @tagname uvalib-back-to-top
 * @fires uvalib-analytics-event - For `<site-analytics>`: `['uvalib-back-to-top', 'click']` when activated. Bubbles and is composed.
 * @csspart button - The button.
 * @cssprop [--uvalib-back-to-top-space=4.75rem] - The height the element keeps for the button at the end of the content.
 * @cssprop --uva-color-surface-raised - Dark-mode role token: button background (else #fff).
 * @cssprop --uva-color-button-bg - Dark-mode role token: button border and text (else `--uva-blue-alt`, #007bac).
 * @cssprop --uva-color-button-hover-bg - Dark-mode role token: hovered button (else `--uva-blue-alt-A`, #005679).
 * @cssprop --uva-color-focus - Dark-mode role token: focus ring (else `--uva-brand-orange`).
 * @cssprop --uva-color-shadow - Dark-mode role token: the floating button's shadow.
 */
export class UvalibBackToTop extends UvalibElement {
  static styles = css`
    :host {
      display: flex;
      justify-content: flex-end;
      align-items: center;
      box-sizing: border-box;
      block-size: var(--uvalib-back-to-top-space, 4.75rem);
      padding-block: 1rem;
    }
    :host([hidden]) {
      display: none;
    }
    .btt-button {
      position: fixed;
      inset-inline-end: max(1rem, env(safe-area-inset-right));
      inset-block-end: max(1rem, env(safe-area-inset-bottom));
      z-index: 20;
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      box-sizing: border-box;
      min-block-size: 44px;
      min-inline-size: 44px;
      margin: 0;
      padding: 0.5rem 1rem;
      border: 2px solid var(--uva-color-button-bg, var(--uva-blue-alt, #007bac));
      border-radius: 5px;
      background: var(--uva-color-surface-raised, #fff);
      color: var(--uva-color-button-bg, var(--uva-blue-alt, #007bac));
      box-shadow: 0 2px 6px var(--uva-color-shadow, rgb(0 0 0 / 0.2));
      font: inherit;
      font-size: 1rem;
      line-height: 1.2;
      white-space: nowrap;
      cursor: pointer;
      visibility: hidden;
      opacity: 0;
    }
    .btt-button:dir(rtl) {
      inset-inline-end: max(1rem, env(safe-area-inset-left));
    }
    .btt-button.shown {
      visibility: visible;
      opacity: 1;
    }
    .btt-button.docked {
      position: static;
      box-shadow: none;
    }
    .btt-button:hover {
      border-color: var(--uva-color-button-hover-bg, var(--uva-blue-alt-A, #005679));
      color: var(--uva-color-button-hover-bg, var(--uva-blue-alt-A, #005679));
    }
    .btt-button:focus-visible {
      outline: 3px solid var(--uva-color-focus, var(--uva-brand-orange, #e57200));
      outline-offset: 2px;
    }
    .btt-icon {
      flex: none;
    }
    @media (prefers-reduced-motion: no-preference) {
      .btt-button {
        transition:
          opacity 0.2s,
          visibility 0.2s;
      }
    }
    @media (forced-colors: active) {
      .btt-button {
        border-color: ButtonText;
        background: ButtonFace;
        color: ButtonText;
      }
    }
    @media print {
      :host {
        display: none;
      }
    }
  `;

  /** The button's text. */
  @property({ type: String }) label = DEFAULT_LABEL;

  /** How many pixels at the top of the page must scroll out of view before the button shows. */
  @property({ type: Number }) offset = DEFAULT_OFFSET;

  /** A selector for where focus goes (default: the page's `<h1>`, else `#top`). */
  @property({ type: String }) target = '';

  /** Whether the top of the page has scrolled out of view. */
  @state() private shown = false;

  /** Whether the element's own space is fully in view (the button sits in it). */
  @state() private docked = false;

  private dockObserver?: IntersectionObserver;
  /** The window whose scrolling it follows (its own document's), while connected. */
  private view?: Window | null;
  private frame = 0;
  private timer = 0;

  private get button(): HTMLButtonElement | null {
    return (this.renderRoot as ParentNode).querySelector<HTMLButtonElement>('button.btt-button');
  }

  private get px(): number {
    const n = Number(this.offset);
    return Number.isFinite(n) && n > 0 ? n : DEFAULT_OFFSET;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    const doc = this.ownerDocument;
    // Shown from the document's own scroll position, not an IntersectionObserver on a sentinel at
    // the top: WebKit could compute a frame's first intersection before the frame had its size
    // and not compute it again after the frame was resized, so the button showed in a frame
    // that had never scrolled. A scroll position does not depend on the frame's size or where
    // the frame sits in its parent (an embedded or MCP App view below the parent's fold).
    const view = (this.view = doc.defaultView);
    view?.addEventListener('scroll', this.onScroll, { passive: true });
    view?.addEventListener('resize', this.onScroll, { passive: true });
    this.measure();
    // root: the element's own document (not the top-level window, for the same reason).
    this.dockObserver = new IntersectionObserver(
      (entries) => {
        const last = entries[entries.length - 1];
        if (last) this.docked = last.intersectionRatio >= 0.99;
      },
      { root: doc, threshold: [0, 0.99, 1] },
    );
    this.dockObserver.observe(this);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.view?.removeEventListener('scroll', this.onScroll);
    this.view?.removeEventListener('resize', this.onScroll);
    if (this.frame) this.view?.cancelAnimationFrame(this.frame);
    if (this.timer) this.view?.clearTimeout(this.timer);
    this.frame = 0;
    this.timer = 0;
    this.view = null;
    this.dockObserver?.disconnect();
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    if (changed.has('offset') && this.view) this.measure();
  }

  /**
   * At most once a frame: scroll and resize events can come many times in one. A timer backs up
   * the frame callback, which a browser may hold back in a frame outside its parent's viewport
   * (Firefox did, so a frame scrolled while off screen never showed the button).
   */
  private readonly onScroll = (): void => {
    const view = this.view;
    if (this.frame || !view) return;
    const run = () => {
      view.cancelAnimationFrame(this.frame);
      view.clearTimeout(this.timer);
      this.frame = 0;
      this.timer = 0;
      if (this.view === view) this.measure();
    };
    this.frame = view.requestAnimationFrame(run);
    this.timer = view.setTimeout(run, 100);
  };

  /** Shown once the top `offset` pixels of its document have scrolled out of view. */
  private measure(): void {
    const doc = this.ownerDocument;
    const top = doc.scrollingElement?.scrollTop ?? this.view?.scrollY ?? 0;
    this.setShown(top >= this.px);
  }

  private setShown(shown: boolean): void {
    if (shown === this.shown) return;
    const button = this.button;
    const focused =
      !!button &&
      (this.renderRoot instanceof ShadowRoot
        ? this.renderRoot.activeElement === button
        : document.activeElement === button);
    this.shown = shown;
    if (!shown && focused) this.focusTarget();
  }

  /** Where focus goes: `target`, else the page's `<h1>`, else `#top`. */
  private findTarget(): HTMLElement | null {
    const doc = this.ownerDocument;
    const sel = squash(this.target);
    if (sel) {
      try {
        const el = doc.querySelector<HTMLElement>(sel);
        if (el) return el;
      } catch {
        // Not a valid selector: fall back to the heading.
      }
    }
    return (
      doc.querySelector<HTMLElement>('main h1') ??
      doc.querySelector<HTMLElement>('h1') ??
      doc.getElementById('top')
    );
  }

  private focusTarget(): void {
    const el = this.findTarget();
    if (!el) return;
    if (!el.matches(FOCUSABLE)) el.setAttribute('tabindex', '-1');
    el.focus({ preventScroll: true });
  }

  private readonly onClick = (): void => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    this.focusTarget();
    trackEvent(this, [TAG, 'click']);
  };

  protected override render() {
    const label = squash(this.label) || DEFAULT_LABEL;
    return html`<button
      type="button"
      class="btt-button ${this.shown ? 'shown' : ''} ${this.docked ? 'docked' : ''}"
      part="button"
      @click=${this.onClick}
    >
      ${arrow}<span>${label}</span>
    </button>`;
  }
}
