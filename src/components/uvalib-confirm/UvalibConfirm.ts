import { css, html, nothing, type PropertyValues } from 'lit';
import { html as staticHtml, unsafeStatic } from 'lit/static-html.js';
import { property, state } from 'lit/decorators.js';
import { trackEvent } from '../../base/analytics.js';
import { attachStateInternals, setState } from '../../base/states.js';
import { UvalibElement } from '../../base/UvalibElement.js';
import { message } from '../../styles/message.js';
import { visuallyHidden } from '../../styles/visually-hidden.js';
import type { UvalibDialog } from '../uvalib-dialog/UvalibDialog.js';

const TAG = 'uvalib-confirm';

/** Where the panel is: `idle` (review), `busy` (the app is doing it), then an outcome. */
export type ConfirmState = 'idle' | 'busy' | 'done' | 'failed' | 'unknown';
const STATES: readonly ConfirmState[] = ['idle', 'busy', 'done', 'failed', 'unknown'];
const OUTCOMES = new Set<ConfirmState>(['done', 'failed', 'unknown']);

export interface ConfirmDetail {
  /** 1 for the first Confirm, 2 for the next (a retry), and so on. */
  attempt: number;
  /** Whether this is Try again after `failed`. */
  retry: boolean;
}

export interface ConfirmDismissDetail {
  /** `button` (Cancel or Close), `escape` (the modal's Escape or backdrop). */
  reason: 'button' | 'escape';
}

/** The summary rows, in order: slot name and the attribute holding its term. */
const ROWS = [
  ['item', 'itemLabel'],
  ['place', 'placeLabel'],
  ['time', 'timeLabel'],
  ['for', 'forLabel'],
] as const;
/** Every named region (light DOM moves the author's children into these). */
const REGIONS = ['item', 'place', 'time', 'for', 'rules', 'done', 'failed', 'unknown'] as const;
type Region = (typeof REGIONS)[number] | 'default';

const squash = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();

let instances = 0;

/** Programmatic focus that still draws the ring (the headings ring only on :focus-visible). */
const VISIBLE = { focusVisible: true } as FocusOptions;
/** After a failure, presses on Try again are ignored this long (a held or doubled Enter). */
const RETRY_GUARD_MS = 500;

/** The focused element, through open shadow roots. */
function deepActive(): Element | null {
  let a = document.activeElement;
  while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement;
  return a;
}

/** Whether `node` is `host` or inside it, across shadow roots. */
function within(host: Element, node: Node | null): boolean {
  for (let n = node; n;) {
    if (n === host) return true;
    const parent: Node | null = n.parentNode;
    n = parent instanceof ShadowRoot ? parent.host : parent;
  }
  return false;
}

/**
 * Whether `el` is inside an `inert` subtree (across shadow roots): an MCP App makes a view
 * that a newer one superseded inert. The browser already keeps clicks and keys out; this also
 * stops a scripted `click()` and the panel's announcements.
 */
function isInert(el: Element): boolean {
  // The flat tree: a slotted element is inert when its slot's ancestors are.
  for (let n: Node | null = el; n;) {
    if (n instanceof HTMLElement && n.inert) return true;
    const parent: Node | null = (n as Element).assignedSlot ?? n.parentNode;
    n = parent instanceof ShadowRoot ? parent.host : parent;
  }
  return false;
}

/**
 * A review-and-confirm panel for an action that matters: booking a room, reserving equipment,
 * registering for an event, placing, renewing or cancelling a hold. It shows what will happen
 * (`item`, `place`, `time` and `for` slots, as a list of terms; any other markup in the default
 * slot), the rules or obligations (`slot="rules"`), and Confirm and Cancel. The app does the
 * action; the panel only presents it.
 *
 * The app drives it with events and `state`: pressing Confirm sets `state="busy"` at once (so a
 * second press does nothing, before the app has even heard of the first) and fires
 * `uvalib-confirm`; the app does the action and sets `state` to `done`, `failed` (with the
 * reason in `message`) or `unknown` (the system did not answer in time: it may have gone
 * through; `message` says what to check). Cancel the event to stay where it was. Events rather
 * than an async callback: they work the same from any framework or none, an MCP App can relay
 * them across its frame (a promise cannot cross it), the app owns its timeouts (only it knows
 * when an answer is `unknown`), and a panel re-rendered from saved data can be put straight
 * into its outcome.
 *
 * The buttons follow the state: Confirm and Cancel (idle); both inert while busy (focusable,
 * `aria-disabled`); Try again and Cancel (failed); Close (done, unknown: trying again could do it
 * twice). The outcome is a base.css message box (`.uvalib-message`: success, error, warning)
 * whose text is 7:1 or more on its background in light and dark (WCAG AAA), and which says what
 * happened in words, never by colour alone.
 *
 * The app must not set `failed` after `done`: Close would become Try again and could repeat
 * an action that succeeded. A value that is not a state is ignored (one warning).
 *
 * Focus and announcements: `show(opener)` shows the panel and focuses its heading (modal too,
 * even when the content has an `[autofocus]` control: a review starts at its title); Cancel and
 * Close hide it and return focus to the opener (or `return-focus`). Busy is announced politely.
 * An outcome that arrives while focus is in the panel moves focus to the outcome box, which is
 * then read (so a stray Enter cannot press Close); `failed` leaves focus on Try again and is
 * announced assertively; with focus elsewhere, `done` is announced politely and `failed` and
 * `unknown` assertively. Nothing is announced on the first render.
 *
 * `modal` shows the same panel in a `<uvalib-dialog>` (the page is inert behind it; Escape and
 * the backdrop dismiss it as Cancel or Close would, but never while busy for the backdrop;
 * Escape while busy only hides it, and the outcome is still announced). Inline (the default)
 * suits an MCP App, whose frame grows with its content; a modal is clipped to the frame.
 *
 * Inside an `inert` subtree (an MCP App view that a newer one superseded) it does nothing:
 * Confirm, Cancel and Close cannot be pressed (by pointer, keyboard or a scripted `click()`), no
 * event fires, and nothing is announced, even when the app still sets `state`.
 *
 * @tagname uvalib-confirm
 * @slot item - What it is: the room, the item, the event.
 * @slot place - Where: a library, a branch, a pickup location.
 * @slot time - When: a date and time range (in `<time>`).
 * @slot for - For whom: the person's name, or a group.
 * @slot rules - Rules or obligations that apply (a list, or a short paragraph), shown before the buttons.
 * @slot done - More for the done outcome, after its line (a link to My Account, say).
 * @slot failed - More for the failed outcome, after its line.
 * @slot unknown - More for the unknown outcome: where to check.
 * @slot - Any other summary markup, under the list of terms.
 * @fires uvalib-confirm - The visitor pressed Confirm (or Try again): `detail` is `{ attempt, retry }`. `state` is already `busy`. Do the action, then set `state`. Cancel it (`preventDefault()`) to go back to the state before. Bubbles, is composed and cancelable.
 * @fires uvalib-confirm-cancel - Cancel (or, modal, Escape or the backdrop) before the action ran or after it failed: `detail` is `{ reason }`. By default the panel hides and focus returns; cancel the event to keep it (a modal already closed by Escape stays closed). Bubbles and is composed.
 * @fires uvalib-confirm-close - Close after done or unknown (or, modal, Escape or the backdrop then): `detail` is `{ reason }`. By default the panel hides and focus returns; cancel the event to keep it. Bubbles and is composed.
 * @fires uvalib-analytics-event - For `<site-analytics>`: `['uvalib-confirm', 'confirm']`, `['uvalib-confirm', 'retry']` or `['uvalib-confirm', 'cancel']` when a visitor does that (not when the page cancels the event). Never the heading, summary or message. Bubbles and is composed.
 * @cssstate busy - The action is running.
 * @cssstate done - The outcome is done.
 * @cssstate failed - The outcome is failed.
 * @cssstate unknown - The outcome is unknown.
 * @csspart panel - The panel.
 * @csspart heading - The heading (inline only; modal, the dialog's heading).
 * @csspart summary - The list of terms.
 * @csspart rules - The rules box.
 * @csspart outcome - Each outcome box.
 * @csspart actions - The button row.
 * @csspart confirm - The primary button (Confirm, Try again, Close).
 * @csspart cancel - Cancel.
 * @cssprop --uva-color-surface-raised - Dark-mode role token: panel background (else #fff).
 * @cssprop --uva-color-border - Dark-mode role token: panel edge (else #dadada).
 * @cssprop --uva-color-text - Dark-mode role token: text (else `--uva-grey-darkest`).
 * @cssprop --uva-color-text-muted - Dark-mode role token: the terms and the busy line (else #4b5563, 7.5:1 on white).
 * @cssprop --uva-color-button-bg - Dark-mode role token: the primary button and Cancel's outline (else `--uva-blue-alt`).
 * @cssprop --uva-color-button-text - Dark-mode role token: the primary button's text (else #fff).
 * @cssprop --uva-color-button-hover-bg - Dark-mode role token: hovered buttons (else `--uva-blue-alt-A`).
 * @cssprop --uva-color-focus - Dark-mode role token: focus ring (else `--uva-brand-orange`).
 * @cssprop --uva-color-alert-text - Dark-mode role token: outcome text (else `--uva-grey-darkest`; 7:1 or more on each outcome background).
 */
export class UvalibConfirm extends UvalibElement {
  // Embedded mode: links in the content it holds are the page's (`source: null`), not its own.
  protected static override childLinks = false;
  static styles = [
    message,
    visuallyHidden,
    css`
      :host {
        display: block;
        max-inline-size: 40rem;
        color: var(--uva-color-text, var(--uva-grey-darkest, #2b2b2b));
      }
      :host([modal]) {
        display: contents;
      }
      [hidden] {
        display: none !important;
      }
      .panel {
        box-sizing: border-box;
        min-inline-size: 0;
        padding: 1rem 1.25rem 1.25rem;
        border: 1px solid var(--uva-color-border, #dadada);
        border-radius: 0.3rem;
        background: var(--uva-color-surface-raised, #fff);
        line-height: 1.5;
        overflow-wrap: anywhere;
        container-type: inline-size;
      }
      :host([modal]) .panel {
        padding: 0;
        border: 0;
        background: transparent;
      }
      .heading {
        margin: 0 0 0.75rem;
        font-size: 1.25rem;
        line-height: 1.3;
        text-wrap: balance;
      }
      .heading:focus {
        outline: none;
      }
      .heading:focus-visible,
      .outcome:focus {
        outline: 3px solid var(--uva-color-focus, var(--uva-brand-orange, #e57200));
        outline-offset: 2px;
      }
      .summary {
        margin: 0 0 1rem;
      }
      .row {
        margin: 0 0 0.5rem;
      }
      .row dt {
        color: var(--uva-color-text-muted, #4b5563);
        font-size: 0.875rem;
        font-weight: 600;
      }
      .row dd {
        margin: 0;
      }
      /* Wide enough: each term beside its value. */
      @container (width >= 28rem) {
        .row {
          display: grid;
          grid-template-columns: 6rem minmax(0, 1fr);
          gap: 1rem;
          align-items: baseline;
        }
      }
      .extra {
        margin: 0 0 1rem;
      }
      .rules {
        margin: 0 0 1rem;
        padding: 0.5rem 0 0.5rem 0.75rem;
        border-inline-start: 4px solid var(--uva-color-border, #dadada);
      }
      .extra > ::slotted(*),
      .rules > ::slotted(*) {
        margin-block: 0 0.5rem;
      }
      .outcome {
        margin-block: 0 1rem;
      }
      .outcome p {
        margin: 0;
      }
      .actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.75rem;
      }
      .btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        box-sizing: border-box;
        min-block-size: 44px;
        min-inline-size: 44px;
        margin: 0;
        padding: 0.5rem 1.25rem;
        border: 2px solid var(--uva-color-button-bg, var(--uva-blue-alt, #007bac));
        border-radius: 5px;
        background: var(--uva-color-button-bg, var(--uva-blue-alt, #007bac));
        color: var(--uva-color-button-text, #fff);
        font: inherit;
        font-size: 1rem;
        line-height: 1.2;
        cursor: pointer;
      }
      .btn.secondary {
        background: transparent;
        color: var(--uva-color-button-bg, var(--uva-blue-alt, #007bac));
      }
      .btn:not([aria-disabled='true']):hover {
        border-color: var(--uva-color-button-hover-bg, var(--uva-blue-alt-A, #005679));
        background: var(--uva-color-button-hover-bg, var(--uva-blue-alt-A, #005679));
      }
      .btn.secondary:not([aria-disabled='true']):hover {
        background: transparent;
        color: var(--uva-color-button-hover-bg, var(--uva-blue-alt-A, #005679));
      }
      .btn[aria-disabled='true'] {
        border-color: var(--uva-color-track, #dadada);
        background: var(--uva-color-track, #dadada);
        color: var(--uva-color-text-muted, #4b5563);
        cursor: not-allowed;
      }
      .btn:focus-visible {
        outline: 3px solid var(--uva-color-focus, var(--uva-brand-orange, #e57200));
        outline-offset: 2px;
      }
      .busy {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        color: var(--uva-color-text-muted, #4b5563);
      }
      .spinner {
        inline-size: 1em;
        block-size: 1em;
        border: 2px solid currentColor;
        border-inline-end-color: transparent;
        border-radius: 50%;
        animation: uvalib-confirm-spin 0.8s linear infinite;
      }
      @keyframes uvalib-confirm-spin {
        to {
          transform: rotate(1turn);
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .spinner {
          animation: none;
          border-inline-end-color: currentColor;
          border-style: dotted;
        }
      }
      uvalib-dialog::part(close) {
        display: none;
      }
      @media (forced-colors: active) {
        .panel {
          border-color: CanvasText;
        }
        .btn {
          border-color: ButtonText;
        }
        .btn[aria-disabled='true'] {
          border-color: GrayText;
          color: GrayText;
        }
        .heading:focus-visible,
        .outcome:focus,
        .btn:focus-visible {
          outline-color: Highlight;
        }
      }
    `,
  ];

  /** The panel's heading (and, modal, the dialog's name). */
  @property({ type: String }) heading = 'Review and confirm';

  /** The heading's level, 1 to 6 (default 2). */
  @property({ type: Number, attribute: 'heading-level' }) headingLevel = 2;

  /** `idle`, `busy`, `done`, `failed` or `unknown`. Reflected. The app sets the outcome. */
  @property({ type: String, reflect: true }) state: ConfirmState = 'idle';

  /** The outcome's detail: why it failed, what to check, or what was done (a confirmation number). Plain text. */
  @property({ type: String }) message = '';

  /** Show the panel in a modal `<uvalib-dialog>`. Read once, at the first render. */
  @property({ type: Boolean, reflect: true }) modal = false;

  /** Modal: whether the dialog is open (as `show()` and `hide()`). Reflected. */
  @property({ type: Boolean, reflect: true }) open = false;

  /** Where focus goes when the panel hides and the opener is gone: a selector or an element. */
  @property({ attribute: 'return-focus' }) returnFocus: string | HTMLElement | null = null;

  @property({ type: String, attribute: 'confirm-label' }) confirmLabel = 'Confirm';
  @property({ type: String, attribute: 'cancel-label' }) cancelLabel = 'Cancel';
  @property({ type: String, attribute: 'retry-label' }) retryLabel = 'Try again';
  @property({ type: String, attribute: 'close-label' }) closeLabel = 'Close';
  /** Shown and announced while busy. */
  @property({ type: String, attribute: 'busy-label' }) busyLabel = 'Working…';
  @property({ type: String, attribute: 'item-label' }) itemLabel = 'What';
  @property({ type: String, attribute: 'place-label' }) placeLabel = 'Where';
  @property({ type: String, attribute: 'time-label' }) timeLabel = 'When';
  @property({ type: String, attribute: 'for-label' }) forLabel = 'For';
  /** The done outcome's first line. */
  @property({ type: String, attribute: 'done-label' }) doneLabel = 'Done.';
  /** The failed outcome's first line. */
  @property({ type: String, attribute: 'failed-label' }) failedLabel = 'That did not go through.';
  /** The unknown outcome's first line. */
  @property({ type: String, attribute: 'unknown-label' }) unknownLabel =
    'We could not tell whether that went through.';
  /** The unknown outcome's second line when there is no `message`. */
  @property({ type: String, attribute: 'unknown-hint' }) unknownHint =
    'Check before you try again, so it is not done twice.';

  /** Inline: whether the panel is showing (it is until Cancel, Close or `hide()`). */
  @state() private shown = true;
  /** Which regions have content, to drop empty rows and boxes. */
  @state() private filled: Partial<Record<Region, boolean>> = {};
  /** Live text: [polite, assertive], inside the panel and on the host outside it. */
  @state() private live = { inner: ['', ''], outer: ['', ''] };

  private readonly uid = `${TAG}-${++instances}`;
  private readonly internals = attachStateInternals(this);
  private attempt = 0;
  private opener: Element | null = null;
  /** Whether focus was in the panel just before the state changed (and the buttons with it). */
  private focusWasIn = false;
  private retryGuardUntil = 0;
  private warnedState = false;
  private liveTimer?: ReturnType<typeof setTimeout>;
  private modalAtRender = false;
  /** Light DOM: author nodes captured before the first render, and nodes this element rendered. */
  private saved: Node[] = [];
  private captured = false;
  private own = new WeakSet<Node>();
  private observer?: MutationObserver;

  private get root(): ParentNode {
    return this.renderRoot as ParentNode;
  }
  private get dialog(): UvalibDialog | null {
    return this.root.querySelector<UvalibDialog>('uvalib-dialog');
  }
  private get panel(): HTMLElement | null {
    return this.root.querySelector<HTMLElement>('.panel');
  }

  /** The current state, or `idle` for anything not a state. */
  private get current(): ConfirmState {
    return STATES.includes(this.state) ? this.state : 'idle';
  }

  /** Whether the panel can be seen (inline: not hidden; modal: the dialog is open). */
  private get visible(): boolean {
    return this.modalAtRender ? this.open : this.shown && !this.hidden;
  }

  override connectedCallback(): void {
    const light = this.hasAttribute('no-shadow-dom') || this.noShadowDom;
    if (light && !this.hasUpdated && !this.captured) {
      this.captured = true;
      this.saved = [...this.childNodes];
      for (const n of this.saved) n.parentNode?.removeChild(n);
    }
    super.connectedCallback();
    if (this.lightDom && this.hasUpdated) this.watch();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.observer?.disconnect();
    clearTimeout(this.liveTimer);
  }

  /**
   * Show the panel and focus its heading. Focus returns to `opener` (default: the element
   * focused now) when it hides. Modal: opens the dialog.
   */
  show(opener?: Element | null): void {
    const from = opener ?? deepActive();
    this.opener = from && !within(this, from) ? from : null;
    if (this.modalAtRender || (!this.hasUpdated && this.modal)) {
      this.open = true;
      void this.updateComplete.then(() => {
        const dlg = this.dialog;
        if (!dlg || dlg.open) return;
        if (this.opener) dlg.openFrom(this.opener);
        else dlg.show();
        // The review starts at its title, even when the content has an [autofocus] control.
        dlg.shadowRoot?.querySelector<HTMLElement>('.dlg-heading')?.focus(VISIBLE);
      });
      return;
    }
    this.shown = true;
    void this.updateComplete.then(() => {
      this.root.querySelector<HTMLElement>('.heading')?.focus(VISIBLE);
    });
  }

  /** Hide the panel (modal: close the dialog). Focus returns to the opener. */
  hide(): void {
    if (this.modalAtRender) {
      this.open = false;
      this.dialog?.close();
      this.opener = null;
      return;
    }
    const restore = within(this, deepActive());
    this.shown = false;
    void this.updateComplete.then(() => {
      if (restore) this.restoreFocus();
      this.opener = null;
    });
  }

  private restoreFocus(): void {
    for (const c of [this.opener, this.returnTarget()]) {
      if (!(c instanceof HTMLElement) || !c.isConnected) continue;
      c.focus();
      if (deepActive() === c) return;
    }
  }

  private returnTarget(): Element | null {
    const r = this.returnFocus;
    if (r instanceof Element) return r;
    const sel = squash(typeof r === 'string' ? r : '');
    if (!sel) return null;
    try {
      const root = this.getRootNode() as Document | ShadowRoot;
      return root.querySelector(sel) ?? document.querySelector(sel);
    } catch {
      return null;
    }
  }

  // ------------------------------------------------------------------ actions

  private readonly onPrimary = (): void => {
    if (isInert(this)) return; // a superseded view
    const now = this.current;
    if (now === 'busy') return; // a second press: nothing
    if (now === 'done' || now === 'unknown') {
      this.dismiss('uvalib-confirm-close', 'button');
      return;
    }
    const retry = now === 'failed';
    if (retry && performance.now() < this.retryGuardUntil) return; // the same press, held
    this.attempt += 1;
    this.state = 'busy';
    const ok = this.dispatchEvent(
      new CustomEvent<ConfirmDetail>('uvalib-confirm', {
        detail: { attempt: this.attempt, retry },
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    );
    if (!ok) {
      this.attempt -= 1; // a canceled press is not an attempt
      this.state = now;
      return;
    }
    trackEvent(this, [TAG, retry ? 'retry' : 'confirm']);
  };

  /** A held Enter or Space repeats: never let a repeat press the primary button. */
  private readonly onPrimaryKey = (e: KeyboardEvent): void => {
    if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault();
  };

  private readonly onCancel = (): void => {
    if (this.current === 'busy' || isInert(this)) return;
    this.dismiss('uvalib-confirm-cancel', 'button');
  };

  /** Fire cancel or close; unless the page cancels it, hide and return focus. */
  private dismiss(
    type: 'uvalib-confirm-cancel' | 'uvalib-confirm-close',
    reason: ConfirmDismissDetail['reason'],
  ): void {
    const ok = this.dispatchEvent(
      new CustomEvent<ConfirmDismissDetail>(type, {
        detail: { reason },
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    );
    if (type === 'uvalib-confirm-cancel' && ok) trackEvent(this, [TAG, 'cancel']);
    if (ok) this.hide();
  }

  /** Modal: the dialog closed itself (Escape, the backdrop) or was closed. */
  private readonly onDialogClose = (e: Event): void => {
    const reason = (e as CustomEvent<{ reason: string }>).detail?.reason;
    this.open = false;
    if (reason === 'api' || reason === 'removed' || isInert(this)) return;
    const now = this.current;
    if (now === 'busy') return; // hidden only: the action goes on, and its outcome is announced
    const type =
      OUTCOMES.has(now) && now !== 'failed' ? 'uvalib-confirm-close' : 'uvalib-confirm-cancel';
    const ok = this.dispatchEvent(
      new CustomEvent<ConfirmDismissDetail>(type, {
        detail: { reason: 'escape' },
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    );
    if (type === 'uvalib-confirm-cancel' && ok) trackEvent(this, [TAG, 'cancel']);
    this.opener = null;
  };

  // ------------------------------------------------------------------ state changes

  protected override willUpdate(changed: PropertyValues<this>): void {
    if (!this.hasUpdated) this.modalAtRender = this.modal;
    if (changed.has('state')) {
      if (!STATES.includes(this.state)) {
        // Not a state: keep the one before, so a typo can never re-enable Confirm mid-request.
        if (!this.warnedState) {
          this.warnedState = true;
          console.warn(
            `${TAG}: state "${String(this.state)}" is not idle, busy, done, failed or unknown; ignored.`,
          );
        }
        this.state = (changed.get('state') as ConfirmState | undefined) ?? 'idle';
      }
      // Anywhere in the component: the panel, slotted content, the modal's heading.
      this.focusWasIn = within(this, deepActive());
    }
  }

  protected override firstUpdated(): void {
    if (this.lightDom) {
      for (const n of this.childNodes) this.own.add(n);
      if (this.saved.length) {
        this.distribute(this.saved);
        this.saved = [];
      }
      this.watch();
    }
    this.syncFilled();
  }

  protected override updated(changed: PropertyValues<this>): void {
    const now = this.current;
    for (const s of ['busy', 'done', 'failed', 'unknown'] as const)
      setState(this.internals, s, now === s);
    if (changed.has('open') && this.modalAtRender) {
      const dlg = this.dialog;
      if (dlg && this.open && !dlg.open) this.show(this.opener);
      else if (dlg && !this.open && dlg.open) dlg.close();
    }
    const before = changed.get('state') as ConfirmState | undefined;
    if (!changed.has('state') || before === undefined || before === now) return;
    this.stateChanged(now);
  }

  /** Announce a change of state, and move focus to an outcome that arrives while focus is in the panel. */
  private stateChanged(now: ConfirmState): void {
    if (now === 'idle') {
      this.say('', false);
      return;
    }
    if (now === 'busy') {
      this.say(squash(this.busyLabel) || 'Working…', false);
      return;
    }
    const box = this.root.querySelector<HTMLElement>(`.outcome-${now}`);
    if (this.visible && this.focusWasIn && now !== 'failed' && box) {
      // Read on focus; a live copy as well would be read twice.
      this.say('', false);
      box.focus(VISIBLE);
      return;
    }
    if (now === 'failed') this.retryGuardUntil = performance.now() + RETRY_GUARD_MS;
    this.say(this.outcomeText(now), now !== 'done');
  }

  /** The plain text of an outcome: its first line and the message (or the unknown hint). */
  private outcomeText(now: ConfirmState): string {
    const msg = squash(this.message);
    if (now === 'done') return squash(`${this.doneLabel} ${msg}`);
    if (now === 'failed') return squash(`${this.failedLabel} ${msg}`);
    return squash(`${this.unknownLabel} ${msg || this.unknownHint}`);
  }

  /** Write `text` to the polite or assertive region where it will be heard: in the panel, or on the host when the panel is hidden. */
  private say(text: string, assertive: boolean): void {
    clearTimeout(this.liveTimer);
    this.live = { inner: ['', ''], outer: ['', ''] };
    if (!text || isInert(this)) return; // an inert view is out of the accessibility tree
    // Cleared first, then written: the same words twice in a row are still read. Where is
    // decided when it is written, so a panel hidden meanwhile speaks from the host.
    this.liveTimer = setTimeout(() => {
      if (isInert(this)) return;
      const where = this.visible ? 'inner' : 'outer';
      const pair: [string, string] = assertive ? ['', text] : [text, ''];
      this.live = { inner: ['', ''], outer: ['', ''], [where]: pair };
    }, 50);
  }

  // ------------------------------------------------------------------ slots and light DOM

  private regionOf(n: Node): Region | null {
    if (n.nodeType === Node.COMMENT_NODE) return null;
    if (n.nodeType === Node.TEXT_NODE && !squash(n.textContent)) return null;
    const slot = n instanceof Element ? n.getAttribute('slot') : null;
    return slot && (REGIONS as readonly string[]).includes(slot) ? (slot as Region) : 'default';
  }

  /** Light DOM: move author nodes into their regions. */
  private distribute(nodes: Node[]): void {
    for (const n of nodes) {
      const region = this.regionOf(n);
      if (!region) continue;
      const dest = this.root.querySelector(`[data-region="${region}"]`);
      if (dest) dest.appendChild(n);
    }
    this.syncFilled();
  }

  private watch(): void {
    this.observer ??= new MutationObserver(() => {
      const incoming = [...this.childNodes].filter((n) => !this.own.has(n));
      if (incoming.length) this.distribute(incoming);
      else this.syncFilled();
    });
    this.observer.observe(this, { childList: true });
    for (const r of this.root.querySelectorAll('[data-region]'))
      this.observer.observe(r, { childList: true, characterData: true, subtree: true });
  }

  private syncFilled(): void {
    const next: Partial<Record<Region, boolean>> = {};
    for (const region of this.root.querySelectorAll<HTMLElement>('[data-region]')) {
      const name = region.dataset.region as Region;
      const slot = region.querySelector('slot');
      const nodes = slot ? slot.assignedNodes({ flatten: true }) : [...region.childNodes];
      next[name] = nodes.some(
        (n) => n instanceof Element || (n.nodeType === Node.TEXT_NODE && !!squash(n.textContent)),
      );
    }
    if (
      REGIONS.some((r) => !!next[r] !== !!this.filled[r]) ||
      !!next.default !== !!this.filled.default
    )
      this.filled = next;
  }

  private readonly onSlotChange = (): void => this.syncFilled();

  private slotEl(name?: string) {
    if (this.lightDom) return nothing;
    return name
      ? html`<slot name=${name} @slotchange=${this.onSlotChange}></slot>`
      : html`<slot @slotchange=${this.onSlotChange}></slot>`;
  }

  // ------------------------------------------------------------------ render

  private renderOutcome(kind: 'done' | 'failed' | 'unknown') {
    const now = this.current;
    const cls = { done: 'success', failed: 'error', unknown: 'warning' }[kind];
    const lead = { done: this.doneLabel, failed: this.failedLabel, unknown: this.unknownLabel }[
      kind
    ];
    const msg = squash(this.message) || (kind === 'unknown' ? squash(this.unknownHint) : '');
    const textId = `${this.uid}-${kind}`;
    return html`<div
      class="outcome outcome-${kind} uvalib-message uvalib-message--${cls}"
      part="outcome"
      role="group"
      aria-labelledby=${textId}
      tabindex="-1"
      ?hidden=${now !== kind}
    >
      <p id=${textId}>
        <strong class="uvalib-message__label">${squash(lead)}</strong
        >${msg ? html` ${msg}` : nothing}
      </p>
      <div data-region=${kind} ?hidden=${!this.filled[kind]}>${this.slotEl(kind)}</div>
    </div>`;
  }

  private renderPanel(modal: boolean) {
    const now = this.current;
    const busy = now === 'busy';
    const ended = now === 'done' || now === 'unknown';
    const headingId = `${this.uid}-heading`;
    const level = Math.min(6, Math.max(1, Math.trunc(this.headingLevel) || 2));
    const h = unsafeStatic(`h${level}`);
    const primary = ended
      ? squash(this.closeLabel) || 'Close'
      : now === 'failed'
        ? squash(this.retryLabel) || 'Try again'
        : squash(this.confirmLabel) || 'Confirm';
    const anyRow = ROWS.some(([slot]) => this.filled[slot]);
    const [polite, assertive] = this.live.inner;
    return staticHtml`<section
      class="panel"
      part="panel"
      aria-labelledby=${modal ? nothing : headingId}
      ?hidden=${!modal && !this.shown}
    >
      ${
        modal
          ? nothing
          : staticHtml`<${h} class="heading" part="heading" id=${headingId} tabindex="-1">${squash(this.heading) || 'Review and confirm'}</${h}>`
      }
      <dl class="summary" part="summary" ?hidden=${!anyRow}>
        ${ROWS.map(
          ([slot, label]) =>
            html`<div class="row" ?hidden=${!this.filled[slot]}>
              <dt>${squash(this[label])}</dt>
              <dd data-region=${slot}>${this.slotEl(slot)}</dd>
            </div>`,
        )}
      </dl>
      <div class="extra" data-region="default" ?hidden=${!this.filled.default}>${this.slotEl()}</div>
      <div class="rules" part="rules" data-region="rules" ?hidden=${!this.filled.rules}>${this.slotEl('rules')}</div>
      ${this.renderOutcome('done')} ${this.renderOutcome('failed')} ${this.renderOutcome('unknown')}
      <div class="uvalib-visually-hidden" role="status" aria-atomic="true">${polite}</div>
      <div class="uvalib-visually-hidden" role="alert" aria-atomic="true">${assertive}</div>
      <div class="actions" part="actions">
        <button
          type="button"
          class="btn primary"
          part="confirm"
          aria-disabled=${busy ? 'true' : 'false'}
          @click=${this.onPrimary}
          @keydown=${this.onPrimaryKey}
        >${primary}</button>
        <button
          type="button"
          class="btn secondary"
          part="cancel"
          aria-disabled=${busy ? 'true' : 'false'}
          ?hidden=${ended}
          @click=${this.onCancel}
        >${squash(this.cancelLabel) || 'Cancel'}</button>
        <span class="busy" ?hidden=${!busy}><span class="spinner" aria-hidden="true"></span>${squash(this.busyLabel) || 'Working…'}</span>
      </div>
    </section>`;
  }

  protected override render() {
    const modal = this.hasUpdated ? this.modalAtRender : this.modal;
    const [polite, assertive] = this.live.outer;
    const outer = html`<div class="uvalib-visually-hidden" role="status" aria-atomic="true">
        ${polite}
      </div>
      <div class="uvalib-visually-hidden" role="alert" aria-atomic="true">${assertive}</div>`;
    if (!modal) return html`${outer}${this.renderPanel(false)}`;
    return html`${outer}<uvalib-dialog
        no-analytics
        size="small"
        label=${squash(this.heading) || 'Review and confirm'}
        heading-level=${Math.min(6, Math.max(1, Math.trunc(this.headingLevel) || 2))}
        ?persistent=${this.current === 'busy'}
        ?no-style=${this.noStyle}
        .returnFocus=${this.returnFocus}
        @uvalib-dialog-close=${this.onDialogClose}
        >${this.renderPanel(true)}</uvalib-dialog
      >`;
  }
}
