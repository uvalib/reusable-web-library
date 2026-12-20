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
  /** Whether this is Try again after `failed` (list mode: after `failed` or `unknown`; see `retry`). */
  retry: boolean;
  /** List mode only: the ids to act on (all the items left, or, on Try again, those not done; with `retry="failed"`, those that failed). */
  ids?: string[];
}

/** List mode: one item to act on. Plain text only (no HTML). */
export interface ConfirmItem {
  /** Unique in the list: given back in `detail.ids` and used as the key of `results`. */
  id: string;
  /** The item's title (and the end of its Remove button's name). */
  title: string;
  /** A short secondary line: an author, a call number, a pickup location. */
  detail?: string;
  /** A status line in plain text ("Due 15 January"). */
  status?: string;
  /** A status line the app provides: the name of a slot its child fills (`<uvalib-loan-status slot="loan-1">`). */
  statusSlot?: string;
}

/** List mode: one item's outcome. */
export interface ConfirmResult {
  status: 'done' | 'failed' | 'unknown';
  /** What was done, why not, or what to check. Plain text. */
  message?: string;
  /**
   * Whether Try again may send this item again. When a boolean it decides for the item (`false`:
   * never resend it); otherwise the panel's `retry` does. A done item is never resent.
   */
  retry?: boolean;
}

/** List mode: results by item id. Set a new object (and a new object per fresh result). */
export type ConfirmResults = Record<string, ConfirmResult | undefined>;

export interface ConfirmRemoveDetail {
  /** The removed item's id. */
  id: string;
  /** The ids left after it. */
  remaining: string[];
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
type FilledRegions = Partial<Record<Region, boolean>>;

const squash = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
const hasContent = (n: Node): boolean =>
  n instanceof Element || (n.nodeType === Node.TEXT_NODE && !!squash(n.textContent));
/** Each `{name}` in `template` replaced by its value. */
const fill = (template: string, values: Record<string, string>) =>
  squash(template.replace(/\{(\w+)\}/g, (m, k: string) => values[k] ?? m));
const KINDS = ['done', 'failed', 'unknown'] as const;
type Kind = (typeof KINDS)[number];

/** The result icons (decorative: the words say it), each its own shape. */
const ICONS: Record<Kind, ReturnType<typeof html>> = {
  done: html`<svg class="icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
    <path d="M2.5 8.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" stroke-width="2.2" />
  </svg>`,
  failed: html`<svg class="icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
    <path d="M3.5 3.5l9 9m0-9l-9 9" fill="none" stroke="currentColor" stroke-width="2.2" />
  </svg>`,
  unknown: html`<svg class="icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
    <path
      d="M5.2 5.8a2.8 2.8 0 1 1 3.9 2.6c-.7.3-1.1.9-1.1 1.6v.8"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
    />
    <circle cx="8" cy="13.6" r="1.2" fill="currentColor" />
  </svg>`,
};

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
 * List mode (`items`, issue #114): several items at once (renew three loans, cancel two holds),
 * with a result per item. Setting `items` (an array, even empty) lists them in the panel: a
 * title, a secondary line (`detail`) and a status line (`status` text, or a child of the app's
 * in the slot named by `statusSlot`), each with a 44px Remove button named "Remove <title>"
 * (before Confirm, and after `failed` or `unknown` on the items not done; focus moves to the
 * next item's Remove, else the previous, else Cancel, or after an outcome Try again or Close,
 * and the removal is announced politely, never the summary again). `{count}` in `heading`, `confirm-label` and `retry-label`
 * becomes "3 books" (`noun`, `noun-plural`); Confirm gets the count appended when its label has
 * none, and cannot be pressed with no items. Confirm fires `uvalib-confirm` with
 * `detail.ids`. The app sets `results` (`{ [id]: { status, message } }`, a new object each
 * time); each shows in place, in words with an icon. When every id sent has one, the panel sets
 * `state` itself (any failed: `failed`; else any unknown: `unknown`; else `done`) and announces
 * a summary once, politely ("2 done, 1 not done."). Setting an outcome `state` instead gives
 * the ids without a result that status, and that state stands. Try again (after `failed` or
 * `unknown`) sends only the ids not done, with `retry: true`; the done ones stay shown. The
 * secondary button is then Close (`uvalib-confirm-close`) when anything may have gone through,
 * else Cancel. The panel never writes `items` or `results`. Without `items`, nothing changes.
 *
 * Not safe to repeat (issue #116): `retry="failed"` makes Try again send only the items that
 * failed, never one that may have gone through (`unknown`), for renewals, holds, bookings and
 * payments. A result's own boolean `retry` decides for its item either way (`false`: never resend
 * it); an item without a result has the panel's outcome state. While others are in Try again, an
 * unknown item left out of it says "Check before trying again." (`result-unknown-hint`) when it has
 * no `message`; with nothing left to try again, Close replaces Try again (focus goes to the
 * outcome) and the summary ends "Check what went through before trying again." (`no-retry-label`,
 * said once, in place of `unknown-hint`). Such items can still be removed.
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
 * @slot [statusSlot] - List mode: an item's status line (an element of the app's), in the slot its item's `statusSlot` names.
 * @fires uvalib-confirm - The visitor pressed Confirm (or Try again): `detail` is `{ attempt, retry }`, and in list mode `ids` (the items to act on). `state` is already `busy`. Do the action, then set `state`. Cancel it (`preventDefault()`) to go back to the state before. Bubbles, is composed and cancelable.
 * @fires uvalib-confirm-cancel - Cancel (or, modal, Escape or the backdrop) before the action ran or after it failed: `detail` is `{ reason }`. By default the panel hides and focus returns; cancel the event to keep it (a modal already closed by Escape stays closed). Bubbles and is composed.
 * @fires uvalib-confirm-close - Close after done or unknown (or, modal, Escape or the backdrop then): `detail` is `{ reason }`. By default the panel hides and focus returns; cancel the event to keep it. Bubbles and is composed.
 * @fires uvalib-confirm-remove - List mode: Remove pressed: `detail` is `{ id, remaining }`. Update your own list; cancel it (`preventDefault()`) to keep the item. Bubbles, is composed and cancelable.
 * @fires uvalib-analytics-event - For `<site-analytics>`: `['uvalib-confirm', 'confirm']`, `['uvalib-confirm', 'retry']` or `['uvalib-confirm', 'cancel']` when a visitor does that (not when the page cancels the event); list mode: `['uvalib-confirm', 'confirm' | 'retry', 'items', count]`, and when the results are in `['uvalib-confirm', 'results', 'done' | 'failed' | 'unknown', count]` (each count over 0). Never the heading, summary, message, titles or ids. Bubbles and is composed.
 * @cssstate busy - The action is running.
 * @cssstate done - The outcome is done.
 * @cssstate failed - The outcome is failed.
 * @cssstate unknown - The outcome is unknown.
 * @csspart panel - The panel.
 * @csspart heading - The heading (inline only; modal, the dialog's heading).
 * @csspart summary - The list of terms.
 * @csspart rules - The rules box.
 * @csspart outcome - Each outcome box.
 * @csspart items - List mode: the list.
 * @csspart item - List mode: each item.
 * @csspart remove - List mode: each Remove button.
 * @csspart result - List mode: each item's result line.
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
 * @cssprop --uva-color-status-success-border - List mode: the done icon (else `--uva-green-A`).
 * @cssprop --uva-color-alert-critical-border - List mode: the failed icon (else `--uva-red-B`).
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
      .summary,
      .extra {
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
      @container (width >= 28rem) {
        .row {
          display: grid;
          grid-template-columns: 6rem minmax(0, 1fr);
          gap: 1rem;
          align-items: baseline;
        }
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
      .items {
        margin: 0 0 1rem;
        padding: 0;
        list-style: none;
      }
      .item {
        display: flex;
        align-items: flex-start;
        gap: 0.75rem;
        padding-block: 0.375rem;
        border-block-end: 1px solid var(--uva-color-border, #dadada);
      }
      .item:first-child {
        border-block-start: 1px solid var(--uva-color-border, #dadada);
      }
      .item-text {
        display: flex;
        flex: 1;
        flex-direction: column;
        min-inline-size: 0;
        line-height: 1.4;
      }
      .item-title {
        font-weight: 600;
        line-height: 1.3;
      }
      .item-detail,
      .item-status,
      .result {
        font-size: 0.875rem;
      }
      .item-detail {
        color: var(--uva-color-text-muted, #4b5563);
      }
      .result {
        display: flex;
        gap: 0.35em;
      }
      .icon {
        flex: none;
        inline-size: 1em;
        block-size: 1em;
        margin-block-start: 0.2em;
      }
      .result-done .icon {
        color: var(--uva-color-status-success-border, var(--uva-green-A, #4e9737));
      }
      .result-failed .icon {
        color: var(--uva-color-alert-critical-border, var(--uva-red-B, #b30000));
      }
      .empty {
        margin: 0 0 1rem;
        color: var(--uva-color-text-muted, #4b5563);
      }
      .remove {
        flex: none;
        box-sizing: border-box;
        min-block-size: 44px;
        min-inline-size: 44px;
        margin: 0;
        padding: 0.25rem 0.75rem;
        border: 2px solid var(--uva-color-button-bg, var(--uva-blue-alt, #007bac));
        border-radius: 5px;
        background: transparent;
        color: var(--uva-color-button-bg, var(--uva-blue-alt, #007bac));
        font: inherit;
        font-size: 0.875rem;
        cursor: pointer;
      }
      .remove:hover {
        color: var(--uva-color-button-hover-bg, var(--uva-blue-alt-A, #005679));
        border-color: var(--uva-color-button-hover-bg, var(--uva-blue-alt-A, #005679));
      }
      .remove:focus-visible {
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
        .btn:focus-visible,
        .remove:focus-visible {
          outline-color: Highlight;
        }
        .remove {
          border-color: ButtonText;
        }
        .result .icon {
          color: CanvasText;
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

  /**
   * List mode: the items to act on (`{ id, title, detail?, status?, statusSlot? }`). Any array,
   * even empty, switches the panel to list mode; `null` (the default) is the single action.
   * Property only (Vue: `:items.prop`). The panel never changes it: Remove hides an item and
   * fires `uvalib-confirm-remove`; a new array shows every item in it again.
   */
  @property({ attribute: false }) items: ConfirmItem[] | null = null;

  /**
   * List mode: the results by id, `{ [id]: { status: 'done' | 'failed' | 'unknown', message } }`.
   * Set a new object, with a new object for each fresh result (`{ ...el.results, ...fresh }`):
   * after Confirm or Try again, a result that was already there for an id sent is not counted.
   * A `status` that is none of the three counts as `unknown`.
   */
  @property({ attribute: false }) results: ConfirmResults = {};

  /** List mode: what an item is, for "3 books" (`{count}`). */
  @property({ type: String }) noun = 'item';
  /** List mode: the plural (default: `noun` and "s"). */
  @property({ type: String, attribute: 'noun-plural' }) nounPlural = '';
  /** List mode: the Remove button's visible word; its name adds the title ("Remove The Lost World"). */
  @property({ type: String, attribute: 'remove-label' }) removeLabel = 'Remove';
  /** List mode: announced on removal (`{title}`). */
  @property({ type: String, attribute: 'removed-label' }) removedLabel = 'Removed {title}.';
  /** List mode: announced after a removal (`{count}`). */
  @property({ type: String, attribute: 'left-label' }) leftLabel = '{count} left.';
  /** List mode: announced after removing an item that failed or is unknown (`{count}`, those left to try again). */
  @property({ type: String, attribute: 'retry-left-label' }) retryLeftLabel =
    '{count} to try again.';
  /** List mode: shown, and announced, when no item is left. */
  @property({ type: String, attribute: 'empty-label' }) emptyLabel = 'Nothing left to confirm.';
  /** List mode: a done item's word. */
  @property({ type: String, attribute: 'result-done-label' }) resultDoneLabel = 'Done.';
  /** List mode: a failed item's word (its `message` says why). */
  @property({ type: String, attribute: 'result-failed-label' }) resultFailedLabel = 'Not done.';
  /** List mode: an unknown item's word. */
  @property({ type: String, attribute: 'result-unknown-label' }) resultUnknownLabel =
    'May have gone through.';
  /** List mode: an unknown item's second line, when it has no `message` and Try again leaves it out (others are in it). */
  @property({ type: String, attribute: 'result-unknown-hint' }) resultUnknownHint =
    'Check before trying again.';
  /**
   * List mode: which items Try again sends. `all` (the default): every item not done. `failed`:
   * only those that failed, never one that may have gone through (`unknown`): for an action that
   * is not safe to repeat (a renewal, a hold, a booking, a payment). A result's own boolean
   * `retry` decides for that item either way. Set it before Confirm. Single mode never offers Try
   * again after `unknown`, so it changes nothing there.
   */
  @property({ type: String }) retry: 'all' | 'failed' = 'all';
  /** List mode: added to the summary when nothing is left to try again and an item may have gone through. */
  @property({ type: String, attribute: 'no-retry-label' }) noRetryLabel =
    'Check what went through before trying again.';
  /** List mode: the summary's part for done items (`{count}`, a number). */
  @property({ type: String, attribute: 'done-count-label' }) doneCountLabel = '{count} done';
  /** List mode: the summary's part for failed items. */
  @property({ type: String, attribute: 'failed-count-label' }) failedCountLabel =
    '{count} not done';
  /** List mode: the summary's part for unknown items. */
  @property({ type: String, attribute: 'unknown-count-label' }) unknownCountLabel =
    '{count} may have gone through';

  /** Inline: whether the panel is showing (it is until Cancel, Close or `hide()`). */
  @state() private shown = true;
  /** Which regions have content, to drop empty rows and boxes. */
  @state() private filled: FilledRegions = {};
  /** Live text: [polite, assertive], inside the panel and on the host outside it. */
  @state() private live = { inner: ['', ''], outer: ['', ''] };

  private readonly uid = `${TAG}-${++instances}`;
  private readonly internals = attachStateInternals(this);
  private attempt = 0;
  private opener: Element | null = null;
  /** Whether focus was in the panel just before the state changed (and the buttons with it). */
  private focusWasIn = false;
  private retryGuardUntil = 0;
  private readonly warned = new Set<string>();

  private warnOnce(message: string) {
    if (this.warned.has(message)) return;
    this.warned.add(message);
    console.warn(TAG + ': ' + message);
  }
  private liveTimer?: ReturnType<typeof setTimeout>;
  private modalAtRender = false;
  /** Light DOM: author nodes captured before the first render, and nodes this element rendered. */
  private saved: Node[] = [];
  private captured = false;
  private own = new WeakSet<Node>();
  private observer?: MutationObserver;
  /** List mode: ids removed from `items` (until a new array). */
  private removed = new Set<string>();
  /** List mode: the results taken, by id (those of `results` that count). */
  private taken = new Map<string, ConfirmResult>();
  /** List mode: the ids sent and not yet answered, and each one's result object when sent. */
  private pending: string[] = [];
  private stale = new Map<string, unknown>();
  /** List mode: set while the panel itself sets `state`; and counts to report once updated. */
  private deriving = false;
  private report: Partial<Record<Kind, number>> | null = null;
  /** List mode, light DOM: the list changed, so park the status children first. */
  private moved = false;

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

  /** List mode: whether `items` is set. */
  private get listMode(): boolean {
    return Array.isArray(this.items);
  }

  /** List mode: the items shown: each id once (a repeat is left out, with one warning), not removed. */
  private get list(): ConfirmItem[] {
    const seen = new Set<string>();
    const out: ConfirmItem[] = [];
    for (const it of this.items ?? []) {
      const id = it && typeof it === 'object' ? String(it.id ?? '') : '';
      if (!id) continue;
      if (seen.has(id)) {
        this.warnOnce('Duplicate item id ignored.');
        continue;
      }
      seen.add(id);
      if (!this.removed.has(id)) out.push(it);
    }
    return out;
  }

  private get ids(): string[] {
    return this.list.map((i) => String(i.id));
  }

  /** "3 books", "1 book". */
  private countText(n: number): string {
    const one = squash(this.noun) || 'item';
    return `${n} ${n === 1 ? one : squash(this.nounPlural) || `${one}s`}`;
  }

  /** The heading, with `{count}` filled in list mode. */
  private get headingText(): string {
    const h = squash(this.heading) || 'Review and confirm';
    return this.listMode ? fill(h, { count: this.countText(this.list.length) }) : h;
  }

  /** List mode: an item's status (one without a result has the panel's outcome, if any). */
  private kindOf(id: string): Kind | undefined {
    const now = this.current;
    return this.taken.get(id)?.status ?? (OUTCOMES.has(now) ? (now as Kind) : undefined);
  }

  /** List mode: whether Try again sends an item: not done, and its `retry`, else the panel's. */
  private canRetry(id: string): boolean {
    const r = this.taken.get(id);
    const k = this.kindOf(id);
    if (k === 'done') return false;
    return typeof r?.retry === 'boolean' ? r.retry : this.retry !== 'failed' || k === 'failed';
  }

  /** List mode: the ids Try again sends. */
  private get retryIds(): string[] {
    return this.ids.filter((id) => this.canRetry(id));
  }

  /** List mode: nothing to try again while an item left may have gone through (say to check). */
  private get held(): boolean {
    const now = this.current;
    return (
      this.listMode &&
      (now === 'failed' || now === 'unknown') &&
      !this.retryIds.length &&
      this.ids.some((id) => this.kindOf(id) === 'unknown')
    );
  }

  /** Whether the primary button is Close: done; single mode unknown; list mode nothing to try again. */
  private get ended(): boolean {
    const now = this.current;
    return (
      now === 'done' ||
      (!this.listMode && now === 'unknown') ||
      (this.listMode && OUTCOMES.has(now) && !this.retryIds.length)
    );
  }

  /** Whether the secondary button closes (something may have gone through) rather than cancels. */
  private get closes(): boolean {
    const now = this.current;
    if (!OUTCOMES.has(now)) return false;
    if (!this.listMode || now === 'done') return now !== 'failed';
    return this.ids.some((id) => {
      const k = this.taken.get(id)?.status;
      return !!k && k !== 'failed';
    });
  }

  /** List mode: the summary, "2 done, 1 not done." (empty with no results). */
  private get summary(): string {
    const n: Record<Kind, number> = { done: 0, failed: 0, unknown: 0 };
    for (const id of this.ids) {
      const k = this.taken.get(id)?.status;
      if (k) n[k]++;
    }
    const label = {
      done: this.doneCountLabel,
      failed: this.failedCountLabel,
      unknown: this.unknownCountLabel,
    };
    const parts = KINDS.filter((k) => n[k]).map((k) => fill(label[k], { count: String(n[k]) }));
    return parts.length ? `${parts.join(', ')}.` : '';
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
    const list = this.listMode;
    // List mode: all the items, or on Try again those not done.
    const ids = !list ? [] : now === 'idle' ? this.ids : this.retryIds;
    if (this.ended) {
      this.dismiss('uvalib-confirm-close', 'button');
      return;
    }
    if (list && !ids.length) return; // nothing to confirm
    const retry = now !== 'idle';
    if (retry && performance.now() < this.retryGuardUntil) return; // the same press, held
    this.attempt += 1;
    const { taken, pending, stale } = this;
    if (list) {
      // The ids sent wait for a fresh result: one already in `results` does not count.
      this.taken = new Map(taken);
      for (const id of ids) this.taken.delete(id);
      this.pending = ids;
      this.stale = new Map(ids.map((id) => [id, this.results?.[id]]));
    }
    this.state = 'busy';
    const detail: ConfirmDetail = { attempt: this.attempt, retry };
    if (list) detail.ids = [...ids];
    const ok = this.dispatchEvent(
      new CustomEvent<ConfirmDetail>('uvalib-confirm', {
        detail,
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    );
    if (!ok) {
      this.attempt -= 1; // a canceled press is not an attempt
      Object.assign(this, { taken, pending, stale });
      this.state = now;
      return;
    }
    trackEvent(
      this,
      list
        ? [TAG, retry ? 'retry' : 'confirm', 'items', ids.length]
        : [TAG, retry ? 'retry' : 'confirm'],
    );
  };

  /** List mode: Remove. Unless the page cancels the event, hide the item, move focus and say so. */
  /** List mode: whether an item can be removed: any while idle; after failed or unknown, those not done. */
  private removable(id: string): boolean {
    const now = this.current;
    return (
      now === 'idle' ||
      ((now === 'failed' || now === 'unknown') && this.taken.get(id)?.status !== 'done')
    );
  }

  private onRemove(item: ConfirmItem): void {
    const id = String(item.id);
    if (!this.removable(id) || isInert(this)) return;
    const idle = this.current === 'idle';
    const ids = this.ids;
    // Its place among the Remove buttons (after an outcome, done items have none).
    const at = ids.filter((x) => this.removable(x)).indexOf(id);
    const remaining = ids.filter((x) => x !== id);
    const had = this.retryIds.length;
    const ok = this.dispatchEvent(
      new CustomEvent<ConfirmRemoveDetail>('uvalib-confirm-remove', {
        detail: { id, remaining },
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    );
    if (!ok) return;
    this.removed.add(id);
    this.moved = true;
    this.requestUpdate();
    void this.updateComplete.then(() => {
      const buttons = this.root.querySelectorAll<HTMLElement>('.remove');
      // The next item's Remove, else the previous one's, else Cancel (an empty list: Confirm
      // cannot be pressed) or, after an outcome, Try again (or Close, with nothing to retry).
      (
        buttons[at] ??
        buttons[at - 1] ??
        this.root.querySelector<HTMLElement>(idle ? '.btn.secondary' : '.btn.primary')
      )?.focus(VISIBLE);
      // After an outcome the summary is not said again: only the removal and what is left to try.
      const retry = this.retryIds.length;
      const left = idle
        ? remaining.length
          ? fill(this.leftLabel, { count: this.countText(remaining.length) })
          : squash(this.emptyLabel)
        : retry
          ? fill(this.retryLeftLabel, { count: this.countText(retry) })
          : had && this.held
            ? squash(this.noRetryLabel)
            : '';
      this.clearLive();
      this.say(
        squash(`${fill(this.removedLabel, { title: squash(item.title) || id })} ${left}`),
        false,
      );
    });
  }

  /** A held Enter or Space repeats: never let a repeat press the primary button (or a Remove). */
  private readonly onPrimaryKey = (e: KeyboardEvent): void => {
    if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault();
  };

  private readonly onCancel = (): void => {
    if (this.current === 'busy' || isInert(this)) return;
    this.dismiss(this.closes ? 'uvalib-confirm-close' : 'uvalib-confirm-cancel', 'button');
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
    const type = this.closes ? 'uvalib-confirm-close' : 'uvalib-confirm-cancel';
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
    if (!this.hasUpdated) {
      this.modalAtRender = this.modal;
      this.filled = this.initialFilled();
    }
    if (changed.has('state')) {
      if (!STATES.includes(this.state)) {
        // Not a state: keep the one before, so a typo can never re-enable Confirm mid-request.
        this.warnOnce('Invalid state ignored.');
        this.state = (changed.get('state') as ConfirmState | undefined) ?? 'idle';
      }
    }
    if (changed.has('retry') && !['all', 'failed'].includes(this.retry)) {
      this.warnOnce('Invalid retry. Using all.');
    }
    if (this.listMode) this.listUpdate(changed);
    else if (this.lightDom && Array.isArray(changed.get('items'))) {
      // Back to single mode: the app's status lines leave the list before it goes (into the
      // default region, as any other child with a slot of its own in light DOM).
      const dest = this.root.querySelector('[data-region="default"]');
      if (dest) for (const n of this.statusKids()) dest.appendChild(n);
    }
    // Anywhere in the component: the panel, slotted content, the modal's heading.
    if (changed.has('state')) {
      this.focusWasIn = within(this, deepActive());
      const before = changed.get('state');
      if (before !== undefined && before !== this.current) this.clearLive();
    }
  }

  /** List mode, before each render: take results, and set `state` when they are all in. */
  private listUpdate(changed: PropertyValues<this>): void {
    const waiting = this.pending.length > 0;
    if (changed.has('items')) {
      this.removed.clear();
      if (waiting) {
        // A host may remove skipped items before or alongside the remaining results.
        const listed = new Set(this.ids);
        this.pending = this.pending.filter((id) => listed.has(id));
        for (const id of this.taken.keys()) if (!listed.has(id)) this.taken.delete(id);
      }
      this.moved = true;
    }
    if (this.moved && this.lightDom && this.hasUpdated) this.park();
    if (changed.has('results') || changed.has('items')) this.take();
    const now = this.current;
    if (changed.has('state')) {
      if (now === 'idle') {
        this.pending = [];
        this.taken.clear();
      } else if (now !== 'busy' && this.pending.length) {
        // The app's own outcome: the ids still without a result take it, and the state stands.
        for (const id of this.pending)
          if (!this.taken.has(id)) this.taken.set(id, { status: now as Kind });
        this.complete();
      }
    }
    // Restored busy: wait for the items without a result (none: the outcome at once).
    const restored = now === 'busy' && !this.attempt && !this.pending.length;
    if (restored) this.pending = this.ids.filter((id) => !this.taken.has(id));
    if (now === 'busy' && (restored || waiting) && this.pending.every((id) => this.taken.has(id))) {
      const kinds = this.ids.map((id) => this.taken.get(id)?.status);
      this.state = kinds.includes('failed')
        ? 'failed'
        : kinds.includes('unknown')
          ? 'unknown'
          : 'done';
      this.complete();
    }
  }

  /** List mode: take the results that count (all of them before any Confirm: a restored panel). */
  private take(): void {
    const all = !this.attempt;
    if (all) this.taken = new Map();
    for (const id of all ? this.ids : this.pending) {
      const r = this.results?.[id];
      if (!r || typeof r !== 'object' || (!all && r === this.stale.get(id))) continue;
      // A status that is not one: unknown (it may have gone through), never a stalled panel.
      this.taken.set(id, {
        status: KINDS.includes(r.status) ? r.status : 'unknown',
        message: r.message,
        retry: r.retry,
      });
    }
  }

  /** List mode: the ids sent are answered; report their counts (not for a restored panel). */
  private complete(): void {
    const counts: Partial<Record<Kind, number>> = {};
    for (const id of this.pending) {
      const k = this.taken.get(id)?.status;
      if (k) counts[k] = (counts[k] ?? 0) + 1;
    }
    this.pending = [];
    this.report = this.attempt ? counts : null;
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
    if (this.listMode && this.lightDom) this.place();
    const report = this.report;
    this.report = null;
    if (report && !isInert(this))
      for (const k of KINDS) if (report[k]) trackEvent(this, [TAG, 'results', k, report[k]]);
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
    if (now === 'idle') return;
    if (now === 'busy') {
      this.say(squash(this.busyLabel) || 'Working…', false);
      return;
    }
    const list = this.listMode;
    const box = this.root.querySelector<HTMLElement>(`.outcome-${now}`);
    if (now === 'failed' || (list && now === 'unknown'))
      this.retryGuardUntil = performance.now() + RETRY_GUARD_MS;
    if (this.visible && this.focusWasIn && (now !== 'failed' || this.ended) && box) {
      // Read on focus; a live copy as well would be read twice.
      box.focus(VISIBLE);
      return;
    }
    // List mode: the summary, once, politely.
    this.say(this.outcomeText(now as Kind), !list && now !== 'done');
  }

  /** An outcome's lines: its first (the summary in list mode), then why not retried, the message or the unknown hint. */
  private outcomeLines(kind: Kind): [string, string] {
    const held = kind === this.current && this.held;
    const lead =
      (this.listMode && this.summary) ||
      { done: this.doneLabel, failed: this.failedLabel, unknown: this.unknownLabel }[kind];
    const msg = squash(this.message) || (kind === 'unknown' && !held ? this.unknownHint : '');
    return [squash(lead), squash(`${held ? this.noRetryLabel : ''} ${msg}`)];
  }

  /** The plain text of an outcome. */
  private outcomeText(now: Kind): string {
    return this.outcomeLines(now).join(' ').trim();
  }

  private clearLive(): void {
    clearTimeout(this.liveTimer);
    if (this.live.inner.some(Boolean) || this.live.outer.some(Boolean))
      this.live = { inner: ['', ''], outer: ['', ''] };
  }

  /** Write `text` to the polite or assertive region where it will be heard: in the panel, or on the host when the panel is hidden. */
  private say(text: string, assertive: boolean): void {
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
    if (slot && (REGIONS as readonly string[]).includes(slot)) return slot as Region;
    // List mode: a status line of the app's, held until its item is shown.
    return slot && this.listMode ? ('held' as Region) : 'default';
  }

  /** Light DOM: move author nodes into their regions. */
  private distribute(nodes: Node[]): void {
    for (const n of nodes) {
      const region = this.regionOf(n);
      if (!region) continue;
      const dest = this.root.querySelector(`[data-region="${region}"]`);
      if (dest) dest.appendChild(n);
    }
    if (this.listMode) this.place();
    this.syncFilled();
  }

  /** Light DOM, list mode: the app's status children (with a slot that is not the panel's own). */
  private statusKids(): Element[] {
    return [
      ...this.root.querySelectorAll('[data-region] > [slot], [data-status-host] > [slot]'),
    ].filter((n) => !(REGIONS as readonly string[]).includes(n.getAttribute('slot')!));
  }

  /** Before the list changes: hold the status children, so an item's removal cannot take one. */
  private park(): void {
    const held = this.root.querySelector('[data-region="held"]');
    if (held) for (const n of this.statusKids()) if (n.parentNode !== held) held.appendChild(n);
  }

  /** After a render: each status child into its item. */
  private place(): void {
    this.moved = false;
    for (const n of this.statusKids()) {
      const host = this.root.querySelector(
        `[data-status-host="${CSS.escape(n.getAttribute('slot')!)}"]`,
      );
      const dest = host ?? this.root.querySelector('[data-region="held"]');
      if (dest && n.parentNode !== dest) dest.appendChild(n);
    }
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

  /** Set row visibility for the first render from the original children, before slotting. */
  private initialFilled(): FilledRegions {
    const filled: FilledRegions = {};
    const source = this.lightDom ? this.saved : this.childNodes;
    for (const n of source) {
      const slot = n instanceof Element ? n.getAttribute('slot') : null;
      if (!this.lightDom && slot && !(REGIONS as readonly string[]).includes(slot)) continue;
      const region = this.lightDom ? this.regionOf(n) : ((slot || 'default') as Region);
      const nodes =
        !this.lightDom && n instanceof HTMLSlotElement && n.getRootNode() instanceof ShadowRoot
          ? n.assignedNodes({ flatten: true })
          : [n];
      if (region && nodes.some(hasContent)) filled[region] = true;
    }
    return filled;
  }

  private syncFilled(): void {
    const next: FilledRegions = {};
    for (const region of this.root.querySelectorAll<HTMLElement>('[data-region]')) {
      const name = region.dataset.region as Region;
      const slot = region.querySelector('slot');
      const nodes = slot ? slot.assignedNodes({ flatten: true }) : [...region.childNodes];
      next[name] = nodes.some(hasContent);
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
    const [lead, msg] = this.outcomeLines(kind);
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
        <strong class="uvalib-message__label">${lead}</strong>${msg ? html` ${msg}` : nothing}
      </p>
      <div data-region=${kind} ?hidden=${!this.filled[kind]}>${this.slotEl(kind)}</div>
    </div>`;
  }

  /** List mode: the items (each with Remove while idle, and its result after Confirm). */
  private renderList() {
    const list = this.list;
    const idle = this.current === 'idle';
    // An unknown item left out of Try again while others are in it (or being sent): say to check it first.
    const mixed = this.current === 'busy' || this.retryIds.length > 0;
    const words = {
      done: this.resultDoneLabel,
      failed: this.resultFailedLabel,
      unknown: this.resultUnknownLabel,
    };
    return html`<ul class="items" part="items" ?hidden=${!list.length}>
        ${list.map(
          // Unkeyed (no repeat directive): light DOM parks the app's status lines before the
          // list changes, so an item's row may be reused for the next one.
          (i) => {
            const title = squash(i.title) || String(i.id);
            const r = idle ? undefined : this.taken.get(String(i.id));
            const slot =
              i.statusSlot && !(REGIONS as readonly string[]).includes(i.statusSlot)
                ? i.statusSlot
                : '';
            return html`<li class="item" part="item">
              <div class="item-text">
                <span class="item-title">${title}</span>
                ${squash(i.detail) ? html`<span class="item-detail">${squash(i.detail)}</span>` : nothing}
                ${squash(i.status) ? html`<span class="item-status">${squash(i.status)}</span>` : nothing}
                ${
                  slot
                    ? this.lightDom
                      ? html`<span class="item-status" data-status-host=${slot}></span>`
                      : html`<span class="item-status"><slot name=${slot}></slot></span>`
                    : nothing
                }
                ${
                  r
                    ? html`<span class="result result-${r.status}" part="result"
                        >${ICONS[r.status]}<span
                          ><strong>${squash(words[r.status])}</strong>${((m) =>
                            m ? ` ${m}` : nothing)(
                            squash(r.message) ||
                              (mixed && r.status === 'unknown' && !this.canRetry(String(i.id))
                                ? squash(this.resultUnknownHint)
                                : ''),
                          )}</span
                        ></span
                      >`
                    : nothing
                }
              </div>
              ${
                this.removable(String(i.id))
                  ? html`<button
                      type="button"
                      class="remove"
                      part="remove"
                      @click=${() => this.onRemove(i)}
                      @keydown=${this.onPrimaryKey}
                    >
                      ${squash(this.removeLabel) || 'Remove'}<span class="uvalib-visually-hidden">
                        ${title}</span
                      >
                    </button>`
                  : nothing
              }
            </li>`;
          },
        )}
      </ul>
      <p class="empty" ?hidden=${!!list.length}>${squash(this.emptyLabel)}</p>
      ${this.lightDom ? html`<div hidden data-region="held"></div>` : nothing}`;
  }

  private renderPanel(modal: boolean) {
    const now = this.current;
    const busy = now === 'busy';
    const listMode = this.listMode;
    // List mode: after failed or unknown with nothing left to try again, Close.
    const ended = this.ended;
    const empty = listMode && now === 'idle' && !this.list.length;
    const headingId = `${this.uid}-heading`;
    const level = Math.min(6, Math.max(1, Math.trunc(this.headingLevel) || 2));
    const h = unsafeStatic(`h${level}`);
    const retrying = now === 'failed' || (listMode && now === 'unknown');
    let primary = ended
      ? squash(this.closeLabel) || 'Close'
      : retrying
        ? squash(this.retryLabel) || 'Try again'
        : squash(this.confirmLabel) || 'Confirm';
    if (listMode && !ended) {
      // "{count}" filled; Confirm names the count even when its label does not ask for it.
      const count = this.countText(retrying ? this.retryIds.length : this.list.length);
      primary =
        retrying || primary.includes('{count}') ? fill(primary, { count }) : `${primary} ${count}`;
    }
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
          : staticHtml`<${h} class="heading" part="heading" id=${headingId} tabindex="-1">${this.headingText}</${h}>`
      }
      ${listMode ? this.renderList() : nothing}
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
          aria-disabled=${busy || empty ? 'true' : 'false'}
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
        >${listMode && this.closes ? squash(this.closeLabel) || 'Close' : squash(this.cancelLabel) || 'Cancel'}</button>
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
        label=${this.headingText}
        heading-level=${Math.min(6, Math.max(1, Math.trunc(this.headingLevel) || 2))}
        ?persistent=${this.current === 'busy'}
        ?no-style=${this.noStyle}
        .returnFocus=${this.returnFocus}
        @uvalib-dialog-close=${this.onDialogClose}
        >${this.renderPanel(true)}</uvalib-dialog
      >`;
  }
}
