import { css, html, nothing, unsafeCSS, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import { trackEvent } from '../../base/analytics.js';
import { UvalibElement } from '../../base/UvalibElement.js';
import { installLightDomStyles } from '../../base/light-dom-styles.js';

/** What `uvalib-show-more-toggle` carries. */
export interface ShowMoreToggleDetail {
  /** Whether the whole list is shown now. */
  expanded: boolean;
}

const TAG = 'uvalib-show-more';
/** How long an announcement stays in the live region before it is cleared. */
const CLEAR_MS = 5000;
/**
 * The count is announced this long after focus moves, so a screen reader reads the item it
 * landed on first and the count after it, rather than cutting one off. Tests may shorten it.
 */
export const showMoreTiming = { announce: 150 };
const SAFE_SCHEMES = new Set(['http:', 'https:', 'mailto:', 'tel:']);
/** Where focus may land inside a newly shown item (else the item itself, by tabindex="-1"). */
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';
let uid = 0;

/** A limit: a whole number of at least 1, else 0 (no limit). */
const limitOf = (v: unknown): number => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n >= 1 ? n : 0;
};
const count = (n: number) => n.toLocaleString('en-US');

/**
 * Hidden items stay hidden whatever `display` the page gives them (`li { display: flex }`, a
 * stacked table's `tr { display: block }`): one unlayered sheet per root (document or shadow
 * root), reaching only the direct children of the lists (and table bodies) this element marks.
 * Constructed sheets are not subject to a CSP's style-src. The same sheet draws the focus ring
 * on an item that is focused through the tabindex="-1" this element gives it.
 */
const MARK = 'data-uvalib-show-more';
const FOCUS_MARK = 'data-uvalib-show-more-focus';
const guards = new WeakMap<Document | ShadowRoot, CSSStyleSheet>();
function installGuard(root: Document | ShadowRoot): void {
  let sheet = guards.get(root);
  if (!sheet) {
    const doc = (root as ShadowRoot).ownerDocument ?? (root as Document);
    const Ctor =
      (doc.defaultView as (Window & typeof globalThis) | null)?.CSSStyleSheet ?? CSSStyleSheet;
    sheet = new Ctor();
    sheet.replaceSync(`:where([${MARK}]) > [hidden] { display: none !important; }
@layer uvalib {
  [${FOCUS_MARK}]:focus-visible {
    outline: 3px solid var(--uva-color-focus, var(--uva-brand-orange, #e57200));
    outline-offset: -3px;
  }
  @media (forced-colors: active) { [${FOCUS_MARK}]:focus-visible { outline-color: Highlight; } }
}`);
    guards.set(root, sheet);
  }
  if (!root.adoptedStyleSheets.includes(sheet))
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
}

/**
 * Kept with `no-style`: the 44px target, the gap above it, the visually hidden status and
 * `[hidden]`. `host` is `:host` or the tag.
 */
const structuralRules = (host: string) => `
  ${host} { display: block; }
  ${host} .show-more-controls { margin-block-start: 0.75rem; }
  ${host} .show-more-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    min-block-size: 44px;
    min-inline-size: 44px;
    max-inline-size: 100%;
    margin: 0;
    padding: 0.5rem 1.25rem;
    font: inherit;
    font-size: 1rem;
    line-height: 1.2;
    text-align: center;
    overflow-wrap: anywhere;
    cursor: pointer;
  }
  ${host} .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: -1px;
    padding: 0;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }
  ${host}[hidden], ${host} .show-more-controls[hidden] { display: none !important; }
`;
const shadowStructure = unsafeCSS(structuralRules(':host'));

const LINK = unsafeCSS('var(--uva-color-link, var(--uva-brand-blue, #232d4b))');
const ACCENT = unsafeCSS('var(--uva-color-accent-bg, var(--uva-brand-blue, #232d4b))');
const ON_ACCENT = unsafeCSS('var(--uva-color-on-accent, #ffffff)');

/**
 * Shows the first `limit` items of a long list or table on the page, and a “Show all 24
 * connections” button for the rest: activity logs, connection lists, holdings. The list is
 * the page's own markup, styled by the page and `base.css`, and every item shows until the
 * script runs, so the page works without JavaScript.
 *
 * Wrap one list: `<uvalib-show-more limit="5" noun="connections"><ul>…</ul></uvalib-show-more>`.
 * The list is the first `<ul>`, `<ol>` or `<table>` child (else the first one inside, such as
 * a table in a `.uvalib-table-scroll` wrapper). Its items are the `<li>` children, or for a
 * table the rows of all its bodies (`<tbody>`), in order; header and footer rows always show.
 * Items past the limit get the `hidden` attribute (kept hidden whatever `display` the page
 * gives them; no inline style, so a strict CSP is fine). Items the page hid itself are left
 * alone and not counted; do not also filter the same list with `<uvalib-list-filter>` (both
 * set `hidden`). With `limit` + 1 items or fewer
 * nothing is hidden and there is no button: a button to reveal one item would take as much
 * room as the item.
 *
 * The button (44px, `aria-expanded`, `aria-controls` the list, which gets an id if it has
 * none) reveals the rest in place and moves focus to the first newly shown item: its first
 * link or control, else the item itself (for a table, the row's first cell) through a
 * `tabindex="-1"` removed again when focus leaves it. The button then reads “Show fewer”;
 * collapsing moves focus back to the button and keeps it in view. A polite status announces
 * the change, “Showing all 24 connections” or “Showing 5 of 24 connections”. Items added or
 * removed later (in script, by a server push) are counted again; nothing is announced then.
 *
 * Link mode: with `href` (for example `?activity=all`) the control is a plain link styled as
 * the button, for a page whose server renders only the short list: nothing is hidden, and the
 * link reads “Show all 24 connections” with `total="24"` (else “Show all connections”). It is
 * not shown when `total` is set and the list already has that many items. A direct child
 * with `data-show-more-fallback` (the server's own plain link, for visitors without
 * JavaScript) is hidden once the element runs, in either mode.
 *
 * Items hide when the script runs, so the content below moves up once: load the script early
 * (a module script in the `<head>`), or render the short list on the server and use `href`.
 *
 * @tagname uvalib-show-more
 * @fires uvalib-show-more-toggle - `expanded` changed after start: the button, or `expanded` set in script (as `<details>` fires `toggle`). `detail` is `{ expanded }`. Not fired at load, nor in link mode. Bubbles and is composed.
 * @fires uvalib-analytics-event - For `<site-analytics>`, on the visitor's clicks only: `['uvalib-show-more', 'show-all'|'show-fewer', '', <item count>]` (the link counts `total`, else the items shown). Never the noun or the items' text. Bubbles and is composed.
 * @csspart controls - The box around the button (hidden when no button is needed).
 * @csspart button - The Show all / Show fewer button, or the link in link mode.
 * @cssprop --uva-color-link - Dark-mode role token: the button's border and text (else `--uva-brand-blue`, #232d4b).
 * @cssprop --uva-color-accent-bg - Dark-mode role token: the button's fill on hover (else `--uva-brand-blue`).
 * @cssprop --uva-color-on-accent - Dark-mode role token: the button's text on hover (else #fff).
 * @cssprop --uva-color-focus - Dark-mode role token: focus ring (else `--uva-brand-orange`).
 */
export class UvalibShowMore extends UvalibElement {
  // Embedded mode: links in the list it wraps are the page's (`source: null`), not its own.
  protected static override childLinks = false;
  static styles = [
    shadowStructure,
    css`
      .show-more-button {
        border: 2px solid ${LINK};
        border-radius: 5px;
        background: transparent;
        color: ${LINK};
        font-weight: 600;
        text-decoration: none;
      }
      .show-more-button:visited {
        color: ${LINK};
      }
      .show-more-button:hover,
      .show-more-button:active {
        border-color: ${ACCENT};
        background: ${ACCENT};
        color: ${ON_ACCENT};
      }
      .show-more-button:focus-visible {
        outline: 3px solid var(--uva-color-focus, var(--uva-brand-orange, #e57200));
        outline-offset: 2px;
      }
      @media (forced-colors: active) {
        .show-more-button,
        .show-more-button:visited {
          border-color: ButtonText;
          background: ButtonFace;
          color: ButtonText;
          forced-color-adjust: none;
        }
        a.show-more-button,
        a.show-more-button:visited {
          border-color: LinkText;
          color: LinkText;
        }
        .show-more-button:hover,
        .show-more-button:active {
          border-color: Highlight;
          background: Highlight;
          color: HighlightText;
        }
        .show-more-button:focus-visible {
          outline-color: Highlight;
        }
      }
    `,
  ];

  /** How many items show before Show all. 0 (or not a whole number of at least 1): no limit. */
  @property({ type: Number }) limit = 5;

  /** What the items are, plural, for “Show all 24 connections”. Never sent to analytics. */
  @property({ type: String }) noun = 'items';

  /** Whether the whole list shows. Set it to start open; reflected. */
  @property({ type: Boolean, reflect: true }) expanded = false;

  /** Link mode: the control is a plain link to this URL (http(s), relative, mailto or tel) and nothing is hidden. */
  @property({ type: String }) href?: string;

  /** Link mode: how many items there are in all, for “Show all 24 connections”. */
  @property({ type: Number }) total?: number;

  @state() private itemCount = 0;
  @state() private announcement = '';

  private readonly uid = `${TAG}-${++uid}`;
  private list: HTMLElement | null = null;
  private items: HTMLElement[] = [];
  /** The items (and fallback children) this element hid: only these are shown again. */
  private readonly hid = new Set<HTMLElement>();
  private readonly marked = new Set<HTMLElement>();
  private addedId = false;
  private hostObserver?: MutationObserver;
  private listObserver?: MutationObserver;
  /** The list's parent when that is not the host (a scrolling wrapper): a new list there is followed. */
  private wrapObserver?: MutationObserver;
  /** Light DOM: the box the controls render into, kept after the list. */
  private container?: HTMLElement;
  private clearing?: ReturnType<typeof setTimeout>;
  private announcing?: ReturnType<typeof setTimeout>;
  private warnedHref = false;

  /** How many items the list has. */
  get count(): number {
    return this.itemCount;
  }

  /** How many items show now. */
  get shown(): number {
    return this.items.filter((el) => !el.hidden).length;
  }

  protected override createRenderRoot(): HTMLElement | DocumentFragment {
    const root = super.createRenderRoot();
    if (root === this) {
      // Light DOM: a box of its own, so content swapped into the host (innerHTML, htmx) or a
      // list added later cannot strand the controls; sync() puts it back after the list.
      const box = this.ownerDocument.createElement('div');
      box.className = 'show-more-root';
      this.container = box;
      this.append(box);
      return box;
    }
    if (root instanceof ShadowRoot && this.noStyle) {
      const sheet = shadowStructure.styleSheet;
      if (sheet) root.adoptedStyleSheets = [sheet];
    }
    return root;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (this.lightDom && this.noStyle) {
      const node = this.getRootNode();
      installLightDomStyles(`${TAG}::structure`, unsafeCSS(structuralRules(TAG)), {
        root: node instanceof ShadowRoot || node instanceof Document ? node : undefined,
        scope: false,
      });
    }
    // The list may be replaced, or still arriving while the page parses.
    this.hostObserver ??= new MutationObserver(() => this.sync());
    this.hostObserver.observe(this, { childList: true });
    if (document.readyState === 'loading')
      document.addEventListener('DOMContentLoaded', this.onReady, { once: true });
    this.sync();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    document.removeEventListener('DOMContentLoaded', this.onReady);
    this.hostObserver?.disconnect();
    clearTimeout(this.clearing);
    clearTimeout(this.announcing);
    // Without the button there is no way to see the rest: show the whole list again.
    this.unbind();
    for (const el of this.hid) el.hidden = false;
    this.hid.clear();
  }

  private onReady = (): void => {
    this.sync();
    this.requestUpdate();
  };

  // ---- the list

  /** The list: the first ul, ol or table child, else the first one inside. */
  private findList(): HTMLElement | null {
    return (
      this.querySelector<HTMLElement>(':scope > :is(ul, ol, table)') ??
      this.querySelector<HTMLElement>('ul, ol, table')
    );
  }

  private collect(list: HTMLElement | null): HTMLElement[] {
    if (!list) return [];
    const all: Element[] =
      list instanceof HTMLTableElement
        ? [...list.tBodies].flatMap((b) => [...b.rows])
        : [...list.children].filter((e) => e.localName === 'li');
    // Items the page hid itself are left alone and not counted.
    return all.filter(
      (e): e is HTMLElement => e instanceof HTMLElement && (!e.hidden || this.hid.has(e)),
    );
  }

  /** Find the list and its items again, and hide or show them. */
  private sync(): void {
    if (!this.isConnected) return;
    const list = this.findList();
    if (list !== this.list) {
      this.unbind();
      this.bind(list);
      this.requestUpdate();
    }
    const box = this.container;
    if (
      box &&
      (box.parentNode !== this ||
        (list && list.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_PRECEDING))
    ) {
      this.append(box);
      this.requestUpdate();
    }
    this.markTables();
    this.items = this.collect(list);
    const fallbacks = [...this.querySelectorAll<HTMLElement>(':scope > [data-show-more-fallback]')];
    // Items that left the list (and fallbacks that left the host) are shown again: a script
    // that moves them elsewhere, or puts them back, must not find them hidden.
    for (const el of [...this.hid])
      if (!this.items.includes(el) && !fallbacks.includes(el)) {
        el.hidden = false;
        this.hid.delete(el);
      }
    for (const el of fallbacks) this.hide(el);
    this.itemCount = this.items.length;
    this.apply();
  }

  private bind(list: HTMLElement | null): void {
    this.list = list;
    if (!list) return;
    if (!list.id) {
      list.id = `${this.uid}-list`;
      this.addedId = true;
    }
    const root = list.getRootNode();
    if (root instanceof Document || root instanceof ShadowRoot) installGuard(root);
    this.mark(list);
    this.listObserver ??= new MutationObserver((records) => {
      const l = this.list;
      if (!l) return;
      // Only the list's own children (or a table's bodies and their rows), not lists nested in an item.
      const ours = records.some(
        (r) => r.target === l || (l instanceof HTMLTableElement && r.target.parentNode === l),
      );
      if (ours) this.sync();
    });
    this.listObserver.observe(list, { childList: true, subtree: true });
    const parent = list.parentElement;
    if (parent && parent !== this) {
      this.wrapObserver ??= new MutationObserver(() => this.sync());
      this.wrapObserver.observe(parent, { childList: true });
    }
  }

  private unbind(): void {
    this.listObserver?.disconnect();
    this.wrapObserver?.disconnect();
    for (const el of this.items) this.show(el);
    for (const el of this.marked) el.removeAttribute(MARK);
    this.marked.clear();
    this.clearFocusMark();
    if (this.list && this.addedId) this.list.removeAttribute('id');
    this.addedId = false;
    this.list = null;
    this.items = [];
  }

  private mark(el: HTMLElement): void {
    if (el.hasAttribute(MARK)) return;
    el.setAttribute(MARK, '');
    this.marked.add(el);
  }

  /** A table's bodies are the parents of its items. */
  private markTables(): void {
    if (this.list instanceof HTMLTableElement) for (const b of this.list.tBodies) this.mark(b);
  }

  private hide(el: HTMLElement): void {
    if (el.hidden) return;
    this.hid.add(el);
    el.hidden = true;
  }

  private show(el: HTMLElement): void {
    if (!this.hid.has(el)) return;
    el.hidden = false;
    this.hid.delete(el);
  }

  private get linkMode(): boolean {
    return this.href !== undefined && this.href !== null;
  }

  private get max(): number {
    return limitOf(this.limit);
  }

  /** Whether the list is long enough to shorten (button mode). */
  private get shortened(): boolean {
    const max = this.max;
    return !this.linkMode && max > 0 && this.itemCount >= max + 2;
  }

  private apply(): void {
    const max = this.max;
    const cut = this.shortened && !this.expanded;
    this.items.forEach((el, i) => {
      if (cut && i >= max) this.hide(el);
      else this.show(el);
    });
  }

  /** Where focus was when `expanded` turned false, read before the items hide. */
  private focusAtCollapse: Element | null = null;

  protected override willUpdate(changed: PropertyValues<this>): void {
    if (changed.has('expanded') && changed.get('expanded') === true && !this.expanded) {
      let active = document.activeElement;
      while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
      this.focusAtCollapse = active && this.contains(active) ? active : null;
    }
    if (changed.has('expanded') || changed.has('limit') || changed.has('href')) this.apply();
  }

  protected override updated(changed: PropertyValues<this>): void {
    const button = this.button;
    if (!this.lightDom && button instanceof HTMLButtonElement && 'ariaControlsElements' in button)
      (
        button as HTMLButtonElement & { ariaControlsElements: Element[] | null }
      ).ariaControlsElements = this.list ? [this.list] : null;
    // Closed in script while focus was in an item that is now hidden: focus the button.
    const was = this.focusAtCollapse;
    this.focusAtCollapse = null;
    if (was && was.closest('[hidden]')) button?.focus();
    if (changed.has('expanded') && changed.get('expanded') !== undefined && !this.linkMode)
      this.dispatchEvent(
        new CustomEvent<ShowMoreToggleDetail>('uvalib-show-more-toggle', {
          detail: { expanded: this.expanded },
          bubbles: true,
          composed: true,
        }),
      );
  }

  // ---- what the visitor sees and hears

  private get word(): string {
    return this.noun.trim() || 'items';
  }

  private get button(): HTMLElement | null {
    return (this.renderRoot as ParentNode).querySelector<HTMLElement>('.show-more-button');
  }

  private safeHref(): string | null {
    const href = (this.href ?? '').trim();
    let ok = false;
    try {
      ok = SAFE_SCHEMES.has(new URL(href, this.ownerDocument.baseURI).protocol);
    } catch {
      ok = false;
    }
    if (!ok && !this.warnedHref) {
      this.warnedHref = true;
      console.warn(`<${TAG}>: no link for an href that is not http(s), mailto, tel or relative.`);
    }
    return ok ? href : null;
  }

  private onToggle = async (): Promise<void> => {
    const open = !this.expanded;
    this.expanded = open;
    trackEvent(this, [TAG, open ? 'show-all' : 'show-fewer', '', this.itemCount]);
    await this.updateComplete;
    if (open) this.focusFirstNew();
    else {
      const button = this.button;
      button?.focus({ preventScroll: true });
      button?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    const n = count(this.itemCount);
    this.announce(
      open ? `Showing all ${n} ${this.word}` : `Showing ${count(this.max)} of ${n} ${this.word}`,
    );
  };

  private focusFirstNew(): void {
    const item = this.items[this.max];
    if (!item) return;
    let target = item.querySelector<HTMLElement>(FOCUSABLE);
    if (!target) {
      target = item instanceof HTMLTableRowElement ? (item.cells[0] ?? item) : item;
      if (!target.hasAttribute('tabindex')) {
        this.clearFocusMark();
        target.tabIndex = -1;
        target.setAttribute(FOCUS_MARK, '');
        target.addEventListener('blur', this.onFocusTargetBlur, { once: true });
      }
    }
    target.focus();
  }

  private onFocusTargetBlur = (e: Event): void => {
    const el = e.target as HTMLElement;
    if (!el.hasAttribute(FOCUS_MARK)) return;
    el.removeAttribute(FOCUS_MARK);
    el.removeAttribute('tabindex');
  };

  private clearFocusMark(): void {
    const el = this.list?.querySelector<HTMLElement>(`[${FOCUS_MARK}]`);
    if (!el) return;
    el.removeEventListener('blur', this.onFocusTargetBlur);
    el.removeAttribute(FOCUS_MARK);
    el.removeAttribute('tabindex');
  }

  private announce(text: string): void {
    clearTimeout(this.clearing);
    clearTimeout(this.announcing);
    // Emptied first, so the same words are read again; said after focus has moved.
    this.announcement = '';
    this.announcing = setTimeout(() => {
      this.announcement = text;
      this.clearing = setTimeout(() => (this.announcement = ''), CLEAR_MS);
    }, showMoreTiming.announce);
  }

  private onLinkClick = (e: MouseEvent): void => {
    if (e.button !== 0) return;
    trackEvent(this, [TAG, 'show-all', '', limitOf(this.total) || this.itemCount]);
  };

  private renderControl() {
    const word = this.word;
    if (this.linkMode) {
      const href = this.safeHref();
      const total = limitOf(this.total);
      if (!href || (total && total <= this.itemCount)) return nothing;
      return html`<a class="show-more-button" part="button" href=${href} @click=${this.onLinkClick}
        >Show all ${total ? `${count(total)} ` : ''}${word}</a
      >`;
    }
    if (!this.shortened) return nothing;
    const open = this.expanded;
    return html`<button
      type="button"
      class="show-more-button"
      part="button"
      aria-expanded=${open ? 'true' : 'false'}
      aria-controls=${this.lightDom && this.list?.id ? this.list.id : nothing}
      @click=${this.onToggle}
    >
      ${
        open
          ? html`Show fewer<span class="visually-hidden"> ${word}</span>`
          : `Show all ${count(this.itemCount)} ${word}`
      }
    </button>`;
  }

  protected override render() {
    const control = this.renderControl();
    // One stable wrapper: in light DOM, Lit then never adds or removes the host's children.
    return html`${this.lightDom ? nothing : html`<slot></slot>`}
      <div class="show-more-controls" part="controls" ?hidden=${control === nothing}>
        ${control}
      </div>
      <span class="visually-hidden" role="status" aria-live="polite" aria-atomic="true"
        >${this.announcement}</span
      >`;
  }
}
