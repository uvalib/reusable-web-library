import { css, html, unsafeCSS } from 'lit';
import { property, state } from 'lit/decorators.js';
import { trackEvent } from '../../base/analytics.js';
import { selectionBarRules } from '../../styles/selection-bar.js';
import { UvalibElement } from '../../base/UvalibElement.js';
import { installLightDomStyles } from '../../base/light-dom-styles.js';

/**
 * A length `min-card-width` may be. Anything else (including a value with extra CSS) is
 * ignored, so the attribute cannot inject declarations.
 */
const MIN_WIDTH = /^\d+(\.\d+)?(px|rem|em|ch|%)$/;

/**
 * Kept with `no-style`: a list of equal-height cards, four columns until the grid is
 * 992px wide, two until 767px, then one. `min-card-width` switches that to
 * `auto-fill` / `minmax`. `host` is `:host` or the tag.
 */
/** `:host([data-min-width])` in shadow, `uvalib-card-grid[data-min-width]` in a document sheet. */
const hostFn = (host: string, pseudo: string) =>
  host === ':host' ? `:host(${pseudo})` : `${host}${pseudo}`;

const structuralRules = (host: string) => `
  ${host} {
    display: block;
    container-type: inline-size;
    min-width: 0;
  }
  ${hostFn(host, '[compact]')} { --uvalib-card-padding: 0.5rem 0.75rem; --uvalib-card-gap: 0.25rem; }
  ${hostFn(host, '[compact]')} ul { gap: 0.5rem; }
  ${host} ul {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 1.5rem;
    align-items: stretch;
    list-style: none;
    margin: 0;
    padding: 0;
  }
  @container (width <= 992px) {
    ${host} ul { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
  @container (width <= 767px) {
    ${host} ul { grid-template-columns: minmax(0, 1fr); }
  }
  ${hostFn(host, '[data-min-width]')} ul {
    grid-template-columns: repeat(auto-fill, minmax(min(100%, var(--uvalib-card-min)), 1fr));
  }
  ${host} li { display: flex; min-width: 0; }
  /* The slot is the flex item in shadow DOM; the card is, in light DOM. Stretch either
     so a short card matches the tallest in the row. No ::slotted(): it is invalid in a
     document sheet and would drop the light-DOM rules. */
  ${host} li > slot, ${host} li > uvalib-card {
    display: flex;
    flex: 1 1 auto;
    min-width: 0;
    width: 100%;
  }
  ${host} .grid-rest { display: none !important; }
  ${host}[hidden], ${host} [hidden] { display: none !important; }
`;
const shadowStructure = unsafeCSS(structuralRules(':host'));

/** The selection bar's look (base.css's .uvalib-selection-bar) and its Clear button (base.css's outline button). */
const barLook = css`
  ${unsafeCSS(selectionBarRules('.selection-bar'))}
  .selection-clear {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    min-block-size: 44px;
    margin: 0;
    padding: 0.5rem 1.25rem;
    border: 2px solid var(--uva-color-button-bg, var(--uva-blue-alt, #007bac));
    border-radius: 5px;
    background: transparent;
    color: var(--uva-color-button-bg, var(--uva-blue-alt, #007bac));
    font: inherit;
    font-size: 1rem;
    line-height: 1.2;
    cursor: pointer;
  }
  .selection-clear:not([aria-disabled='true']):hover {
    border-color: var(--uva-color-button-hover-bg, var(--uva-blue-alt-A, #005679));
    color: var(--uva-color-button-hover-bg, var(--uva-blue-alt-A, #005679));
  }
  .selection-clear[aria-disabled='true'] {
    border-color: var(--uva-color-track, var(--uva-grey-100, #dadada));
    color: var(--uva-color-text-muted, var(--uva-grey-A, #4f4f4f));
    cursor: not-allowed;
  }
  .selection-clear:focus-visible {
    outline: 3px solid var(--uva-color-focus, var(--uva-brand-orange, #e57200));
    outline-offset: 2px;
  }
  @media (forced-colors: active) {
    .selection-bar {
      border-color: CanvasText;
    }
    .selection-clear {
      border-color: ButtonText;
      color: ButtonText;
    }
    .selection-clear[aria-disabled='true'] {
      border-color: GrayText;
      color: GrayText;
    }
    .selection-clear:focus-visible {
      outline-color: Highlight;
    }
  }
`;

/** What a grid needs of a card in selectable mode (the card element's public API). */
type SelectableCard = HTMLElement & { selectable: boolean; selected: boolean; selectionId: string };

/** `detail` of `uvalib-selection-change`. */
export interface SelectionChangeDetail {
  /** The selected cards' ids, in grid order. */
  selected: string[];
  /** `toggle` (a card's checkbox) or `clear` (the bar's Clear). */
  reason: 'toggle' | 'clear';
  /** With `toggle`: the id of the card that changed. */
  id?: string;
}

/**
 * A grid of `<uvalib-card>` elements. It is a list, so a screen reader announces how many
 * cards there are. Safari drops that list when markers are removed, so the list role is
 * set as well as the `<ul>`.
 *
 * Columns follow the theme’s breakpoints on the grid’s own width (a container query, so a
 * sidebar collapses the grid too): four above 992px, two through 767px, then one. Cards in
 * a row match the height of the tallest.
 *
 * Set `min-card-width` (a length: `16rem`, `240px`, …) to use
 * `repeat(auto-fill, minmax(min(100%, <width>), 1fr))` instead. An invalid value is
 * ignored, with one console warning, and the 4/2/1 columns stay.
 *
 * Only `<uvalib-card>` children are listed. Anything else is left in the tree (hidden in
 * light DOM) and warned about once. The grid gives each card a `slot` while it is inside;
 * that attribute is removed when the card leaves, so it is not hidden by another shadow root.
 *
 * `selectable` makes every card in the grid selectable (a labelled checkbox on each; see
 * `<uvalib-card>`) and draws a selection bar above the list: “N selected” (“None selected”),
 * a polite status, with a Clear selection button. The bar is always there while the grid is
 * selectable, so the list does not move when the count changes; `no-selection-bar` leaves
 * it out for an app that shows the count elsewhere. `selectedIds` reads or sets the
 * selection; `uvalib-selection-change` reports a visitor's change.
 *
 * @tagname uvalib-card-grid
 * @slot - `<uvalib-card>` elements, one per cell.
 * @fires uvalib-selection-change - A visitor changed the selection (a card's checkbox, or Clear selection): `detail` is `{ selected, reason, id? }`, `selected` the selected cards' ids in grid order, `reason` `toggle` or `clear`, `id` the card that changed (toggle). Not fired when `selectedIds`, `clearSelection()` or a card's `selected` is set from script. Bubbles and is composed.
 * @fires uvalib-analytics-event - For `<site-analytics>`: `['uvalib-card-grid', 'selection-clear']` when a visitor clears the selection. Never ids or titles. Bubbles and is composed.
 * @csspart selection-bar - The selection bar.
 * @csspart selection-count - The “N selected” status.
 * @csspart selection-clear - The Clear selection button.
 * @cssprop --uva-color-button-bg - Dark-mode role token: the Clear button's border and text (else `--uva-blue-alt`).
 * @cssprop [--uvalib-card-min] - Set from `min-card-width` when that value is a length. The grid uses it as the `auto-fill` minimum.
 */
export class UvalibCardGrid extends UvalibElement {
  static styles = [shadowStructure, barLook];

  /** Reduce grid gaps and card padding for compact results. */
  @property({ type: Boolean, reflect: true }) compact = false;

  /**
   * When a length (`16rem`, `240px`, `20ch`, `40%`), the grid fills by that minimum
   * instead of the fixed 4/2/1 columns. Any other value is ignored.
   */
  @property({ type: String, attribute: 'min-card-width' }) minCardWidth?: string;

  /** Every card is selectable, and a selection bar shows the count with Clear. Reflected. */
  @property({ type: Boolean, reflect: true }) selectable = false;

  /** With `selectable`: no selection bar (the app shows the count and Clear itself). */
  @property({ type: Boolean, attribute: 'no-selection-bar' }) noSelectionBar = false;

  /** The Clear button's text. */
  @property({ type: String, attribute: 'clear-label' }) clearLabel = 'Clear selection';

  /** How many cards are selected, for the bar. */
  @state() private count = 0;
  /** Cards this grid made selectable, so turning `selectable` off undoes only those. */
  private madeSelectable = new Set<SelectableCard>();
  private selectionObserver?: MutationObserver;

  /** The selected cards' ids, in grid order. Set it to select exactly those cards (no event). */
  get selectedIds(): string[] {
    return this.cards()
      .filter((c) => c.selected)
      .map((c) => c.selectionId);
  }
  set selectedIds(ids: string[]) {
    const want = new Set(ids);
    for (const c of this.cards()) c.selected = want.has(c.selectionId);
    this.recount();
  }

  /** Clear every card's selection (no event). */
  clearSelection(): void {
    for (const c of this.cards()) c.selected = false;
    this.recount();
  }

  /** This grid's cards in order: its direct children, or (light DOM, laid out) in its list. */
  private cards(): SelectableCard[] {
    // Light DOM: laid-out cards are in the list, and a card just appended is still a child.
    return [
      ...this.querySelectorAll(':scope > uvalib-card, :scope > ul > li > uvalib-card'),
    ] as SelectableCard[];
  }

  private recount(): void {
    const n = this.cards().filter((c) => c.selected).length;
    if (n !== this.count) this.count = n;
  }

  /** Make the cards selectable (or undo it) to match the grid. */
  private syncSelectable(): void {
    // A card this grid made selectable that has left it goes back to how it was.
    for (const c of this.madeSelectable) {
      if (this.contains(c)) continue;
      c.selectable = false;
      this.madeSelectable.delete(c);
    }
    for (const c of this.cards()) {
      if (this.selectable && !c.selectable) {
        c.selectable = true;
        this.madeSelectable.add(c);
      } else if (!this.selectable && this.madeSelectable.has(c)) {
        c.selectable = false;
        this.madeSelectable.delete(c);
      }
    }
    this.recount();
  }

  /** A card's checkbox changed. Report it once the event has finished, unless it was canceled. */
  private readonly onCardSelect = (e: Event): void => {
    if (!this.selectable) return;
    const card = e.target as SelectableCard;
    // Only this grid's own cards (not those of a grid inside one of them).
    if (!this.cards().includes(card)) return;
    queueMicrotask(() => {
      this.recount();
      if (e.defaultPrevented) return;
      this.report({ selected: this.selectedIds, reason: 'toggle', id: card.selectionId });
    });
  };

  private readonly onClear = (): void => {
    if (this.count === 0) return;
    this.clearSelection();
    trackEvent(this, ['uvalib-card-grid', 'selection-clear']);
    this.report({ selected: [], reason: 'clear' });
  };

  private report(detail: SelectionChangeDetail): void {
    this.dispatchEvent(
      new CustomEvent<SelectionChangeDetail>('uvalib-selection-change', {
        detail,
        bubbles: true,
        composed: true,
      }),
    );
  }

  /** Cards selected or cleared from script, added or removed: keep the count right. */
  private watchSelection(): void {
    this.selectionObserver ??= new MutationObserver(() => {
      if (this.selectable) this.syncSelectable();
    });
    this.selectionObserver.observe(this, {
      attributes: true,
      attributeFilter: ['selected'],
      childList: true,
      subtree: true,
    });
  }

  /** Shadow DOM: one named slot per card, so each card is its own grid cell. */
  private hiddenCards: boolean[] = [];
  private observer?: MutationObserver;
  private warnedOther = false;
  private warnedWidth = false;
  /** Author nodes captured before the first light-DOM render. */
  private stash: Node[] = [];
  /** Set once those nodes have been lifted off the host, including a reconnect before the first render. */
  private captured = false;
  private own = new WeakSet<Node>();
  private placing = false;

  protected override createRenderRoot(): HTMLElement | DocumentFragment {
    const root = super.createRenderRoot();
    if (root instanceof ShadowRoot && this.noStyle) {
      const sheet = shadowStructure.styleSheet;
      if (sheet) root.adoptedStyleSheets = [sheet];
    }
    return root;
  }

  override connectedCallback(): void {
    const light = this.hasAttribute('no-shadow-dom') || this.noShadowDom;
    // A parent (for example `<site-page no-shadow-dom>`) can move this grid, and so
    // disconnect and reconnect it, before the first update. Capturing again would
    // replace `stash` with an empty child list and drop the cards.
    if (light && !this.hasUpdated && !this.captured) {
      this.captured = true;
      this.stash = [...this.childNodes];
      for (const n of this.stash) n.parentNode?.removeChild(n);
    }
    super.connectedCallback();
    this.applyMinWidth();
    if (this.lightDom && this.noStyle) {
      const node = this.getRootNode();
      installLightDomStyles(
        `${this.localName}::structure`,
        unsafeCSS(structuralRules(this.localName)),
        {
          root: node instanceof ShadowRoot || node instanceof Document ? node : undefined,
          scope: false,
        },
      );
    }
    if (!this.lightDom) this.assignSlots(true);
    this.addEventListener('uvalib-card-select', this.onCardSelect);
    this.watchSelection();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.observer?.disconnect();
    this.selectionObserver?.disconnect();
    this.removeEventListener('uvalib-card-select', this.onCardSelect);
  }

  /** A valid `min-card-width` wins over the breakpoint columns, via `--uvalib-card-min`. */
  private applyMinWidth(): void {
    const raw = this.minCardWidth?.trim() ?? '';
    const ok = raw !== '' && MIN_WIDTH.test(raw);
    if (raw && !ok && !this.warnedWidth) {
      this.warnedWidth = true;
      console.warn(
        `${this.localName}: ignoring min-card-width "${raw}"; expected a length such as 16rem.`,
      );
    }
    if (ok) {
      this.style.setProperty('--uvalib-card-min', raw);
      this.toggleAttribute('data-min-width', true);
    } else {
      this.style.removeProperty('--uvalib-card-min');
      this.toggleAttribute('data-min-width', false);
    }
  }

  private warnOthers(has: boolean): void {
    if (!has || this.warnedOther) return;
    this.warnedOther = true;
    console.warn(
      `${this.localName}: only <uvalib-card> children are listed; other children are left in place.`,
    );
  }

  /**
   * Point each direct card at `card-N`. A `<slot>` is one grid item, so the cards cannot
   * share a default slot. `fromUpdate` skips requesting another render.
   */
  private assignSlots(fromUpdate: boolean): void {
    const cards: Element[] = [];
    let others = false;
    for (const child of this.children) {
      if (child.localName === 'uvalib-card') cards.push(child);
      else others = true;
    }
    this.warnOthers(others);
    cards.forEach((card, i) => {
      const name = `card-${i}`;
      card.setAttribute('data-grid-slot', '');
      if (card.getAttribute('slot') !== name) card.setAttribute('slot', name);
    });
    const hidden = cards.map((card) => card.hasAttribute('hidden'));
    if (
      hidden.length !== this.hiddenCards.length ||
      hidden.some((value, i) => value !== this.hiddenCards[i])
    ) {
      this.hiddenCards = hidden;
      if (!fromUpdate && this.hasUpdated) this.requestUpdate();
    }
  }

  private collectLight(): { cards: Element[]; others: Node[] } {
    const cards: Element[] = [];
    const others: Node[] = [];
    const seen = new Set<Node>();
    const visit = (n: Node): void => {
      if (seen.has(n)) return;
      if (n instanceof Element && n.localName === 'ul' && this.own.has(n)) {
        seen.add(n);
        for (const li of n.children) {
          const card = [...li.children].find((c) => c.localName === 'uvalib-card');
          if (card && !seen.has(card)) {
            seen.add(card);
            cards.push(card);
          }
        }
        return;
      }
      if (n instanceof Element && n.classList.contains('grid-rest')) {
        seen.add(n);
        for (const c of [...n.childNodes]) visit(c);
        return;
      }
      if (this.own.has(n)) return;
      seen.add(n);
      if (n instanceof Element && n.localName === 'uvalib-card') cards.push(n);
      else if (n instanceof Element || (n.nodeType === Node.TEXT_NODE && !!n.textContent?.trim()))
        others.push(n);
    };
    for (const n of this.stash) visit(n);
    this.stash = [];
    for (const n of [...this.childNodes]) visit(n);
    return { cards, others };
  }

  /** Wrap each card in an `<li>` inside the template’s list. Leave the list when unchanged. */
  private layoutLight(): void {
    const ul = this.renderRoot.querySelector('ul');
    const rest = this.renderRoot.querySelector('.grid-rest');
    if (!ul || !rest) return;
    this.observer?.disconnect();
    this.placing = true;
    try {
      const { cards, others } = this.collectLight();
      this.warnOthers(others.length > 0);
      if (others.length) rest.append(...others);
      const current = [...ul.querySelectorAll(':scope > li > uvalib-card')];
      // An empty <li> (its card was removed) must go too, not only a change of order.
      const same =
        ul.children.length === cards.length &&
        current.length === cards.length &&
        current.every((card, i) => card === cards[i]);
      if (!same) {
        ul.replaceChildren(
          ...cards.map((card) => {
            const parent = card.parentElement;
            if (parent?.localName === 'li' && parent.parentElement === ul) return parent;
            const li = this.ownerDocument.createElement('li');
            li.setAttribute('role', 'listitem');
            li.append(card);
            return li;
          }),
        );
      }
      cards.forEach((card, i) =>
        ul.children[i]!.toggleAttribute('hidden', card.hasAttribute('hidden')),
      );
    } finally {
      this.placing = false;
      this.arm();
    }
  }

  private arm(): void {
    if (this.placing) return;
    this.observer ??= new MutationObserver((records) => {
      if (
        this.placing ||
        !records.some((r) =>
          r.type === 'attributes'
            ? (r.target as Element).localName === 'uvalib-card'
            : this.lightDom || r.target === this,
        )
      )
        return;
      if (this.lightDom) this.layoutLight();
      else this.assignSlots(false);
    });
    this.observer.observe(
      this,
      this.lightDom
        ? { childList: true }
        : { childList: true, subtree: true, attributeFilter: ['hidden'] },
    );
    // subtree: a card lives in an <li>, so removing it does not change the <ul>'s own children.
    const ul = this.lightDom ? this.renderRoot.querySelector('ul') : null;
    if (ul)
      this.observer.observe(ul, { childList: true, subtree: true, attributeFilter: ['hidden'] });
  }

  protected override willUpdate(): void {
    this.applyMinWidth();
    if (!this.lightDom) this.assignSlots(true);
    this.syncSelectable();
  }

  protected override firstUpdated(): void {
    if (this.lightDom) for (const n of this.childNodes) this.own.add(n);
  }

  protected override updated(): void {
    if (!this.lightDom) {
      this.arm();
      return;
    }
    if (this.placing) return;
    this.layoutLight();
  }

  /** Always rendered (hidden when unused), so light DOM never sees it as new author content. */
  private renderBar() {
    const n = this.count;
    const off = n === 0;
    return html`<div
      class="selection-bar"
      part="selection-bar"
      ?hidden=${!this.selectable || this.noSelectionBar}
    >
      <p class="selection-bar__count" part="selection-count" role="status">
        ${off ? 'None selected' : `${n} selected`}
      </p>
      <button
        type="button"
        class="selection-clear"
        part="selection-clear"
        aria-disabled=${off ? 'true' : 'false'}
        @click=${this.onClear}
      >
        ${(this.clearLabel ?? '').trim() || 'Clear selection'}
      </button>
    </div>`;
  }

  protected override render() {
    if (this.lightDom)
      return html`<div class="grid-rest" hidden></div>
        ${this.renderBar()}
        <ul role="list"></ul>`;
    return html`${this.renderBar()}
      <ul role="list">
        ${this.hiddenCards.map((hidden, i) => html`<li role="listitem" ?hidden=${hidden}><slot name=${`card-${i}`}></slot></li>`)}
      </ul>`;
  }
}
