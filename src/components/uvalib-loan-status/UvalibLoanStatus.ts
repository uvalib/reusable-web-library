import { css, html, nothing, svg, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { UvalibElement } from '../../base/UvalibElement.js';
import {
  isLoanDate,
  loanStatus,
  loanStatusChangesAt,
  type LoanStatus,
  type LoanStatusInput,
  type LoanStatusKind,
  type LoanStatusTone,
} from '../../loans.js';

const TAG = 'uvalib-loan-status';

/** One glyph per tone (aria-hidden: the words say it), so the badge never relies on colour. */
const GLYPHS: Record<LoanStatusTone, ReturnType<typeof svg>> = {
  // An exclamation mark in a circle: overdue, recalled, lost.
  danger: svg`<circle cx="8" cy="8" r="6.75" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 4.25v4.5" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/><circle cx="8" cy="11.4" r="1.05" fill="currentColor"/>`,
  // A clock: due soon, claims returned.
  warning: svg`<circle cx="8" cy="8" r="6.75" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 4.5V8l2.5 1.75" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`,
  // A tick: ready for pickup.
  success: svg`<path d="M2.75 8.5l3.25 3.25 7.25-7.5" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>`,
  // An arrow: in transit, waiting.
  info: svg`<path d="M2.5 8h10M9 4.5L12.5 8 9 11.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`,
  // A calendar: due later, pickup ended, no date.
  '': svg`<rect x="2.25" y="3.25" width="11.5" height="10.5" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M2.25 6.75h11.5M5.5 1.75v3M10.5 1.75v3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>`,
};

/** Statuses said in bold without the badge (a cue besides colour): those that need attention now. */
const ATTENTION = new Set<LoanStatusKind>(['overdue', 'recalled']);

/** setTimeout's limit (about 24.8 days). */
const MAX_DELAY = 2 ** 31 - 1;

/**
 * A loan's or hold's status in words, for Library account views (checkouts, holds, requests) in
 * pages and MCP Apps: "Due in 3 days, Monday, December 21", "Overdue since December 1",
 * "Recalled: return by January 5, 2027", "Ready for pickup until December 28", "Waiting,
 * number 2 in line". Every date is New York's, in a `<time datetime>`.
 *
 * The words are the content (not a live region), so a screen reader reads the line where it
 * is; the element is inline, for a list item or a table cell, including another component's.
 * `badge` adds a pill with a glyph per tone (never colour alone); overdue and recalled are
 * 7:1 or more (WCAG AAA), as alerts. The same wording, rank and sort are in `loans.js`
 * (`loanStatus`, `loanStatusText`, `loanStatusRank`, `compareLoanStatus`) for apps that sort or
 * word a list without rendering it.
 *
 * Without `now`, the line keeps itself current: it is redrawn at New York midnight, when a
 * deadline passes, and when the page becomes visible again.
 *
 * @tagname uvalib-loan-status
 * @csspart status - The line (the badge with `badge`).
 * @cssprop --uva-color-text - Dark-mode role token: the line's colour without the badge (else `--uva-grey-darkest`).
 * @cssprop --uva-color-alert-text - Dark-mode role token: the badge's text (else `--uva-grey-darkest`).
 * @cssprop --uva-color-alert-critical-bg - Dark-mode role token: overdue, recalled and lost badges (with `--uva-color-alert-critical-border`).
 * @cssprop --uva-color-alert-warning-bg - Dark-mode role token: due-soon and claims-returned badges (with `--uva-color-alert-warning-border`).
 * @cssprop --uva-color-status-success-bg - Dark-mode role token: the ready-for-pickup badge (with `--uva-color-status-success-border`).
 * @cssprop --uva-color-alert-info-bg - Dark-mode role token: in-transit and waiting badges (with `--uva-color-alert-info-border`).
 * @cssprop --uva-color-track - Dark-mode role token: the other badges (due later, pickup ended, no date).
 */
export class UvalibLoanStatus extends UvalibElement {
  static styles = css`
    :host {
      display: inline;
      color: var(--uva-color-text, var(--uva-grey-darkest, #2b2b2b));
    }
    :host([hidden]) {
      display: none;
    }
    .ls--attention:not(.uvalib-badge) {
      font-weight: 600;
    }
    /* base.css's status badge (.uvalib-badge--status and its tones), as the catalog's
       availability badges, so the two look alike. */
    .uvalib-badge {
      display: inline-flex;
      align-items: center;
      gap: 0.3em;
      box-sizing: border-box;
      max-inline-size: 100%;
      margin: 0;
      padding: 0.1rem 0.6rem;
      border: 1px solid transparent;
      border-radius: 999px;
      background: var(--uva-color-track, var(--uva-grey-200, #f1f1f1));
      color: var(--uva-color-text, var(--uva-grey-darkest, #2b2b2b));
      font-size: 0.875rem;
      font-weight: 600;
      line-height: 1.4;
      overflow-wrap: anywhere;
      vertical-align: middle;
    }
    .uvalib-badge:is(
      .uvalib-badge--danger,
      .uvalib-badge--warning,
      .uvalib-badge--success,
      .uvalib-badge--info
    ) {
      color: var(--uva-color-alert-text, var(--uva-grey-darkest, #2b2b2b));
    }
    .uvalib-badge--danger {
      border-color: var(--uva-color-alert-critical-border, var(--uva-red-B, #b30000));
      background: var(--uva-color-alert-critical-bg, var(--uva-red-100, #fbcfda));
    }
    .uvalib-badge--warning {
      border-color: var(--uva-color-alert-warning-border, var(--uva-yellow, #ecc602));
      background: var(--uva-color-alert-warning-bg, var(--uva-yellow-100, #fef6c8));
    }
    .uvalib-badge--success {
      border-color: var(--uva-color-status-success-border, var(--uva-green-A, #4e9737));
      background: var(--uva-color-status-success-bg, var(--uva-green-200, #ddefdc));
    }
    .uvalib-badge--info {
      border-color: var(--uva-color-alert-info-border, var(--uva-blue-alt, #007bac));
      background: var(--uva-color-alert-info-bg, var(--uva-blue-alt-300, #bfe7f7));
    }
    .ls-glyph {
      flex: none;
      inline-size: 1em;
      block-size: 1em;
    }
    .ls-text {
      min-inline-size: 0;
    }
    @media (forced-colors: active) {
      .uvalib-badge {
        border-color: CanvasText;
      }
    }
  `;

  /** When it is due: ISO 8601 (`2027-12-22`, a date alone, due by the end of that New York day; or a date and time). */
  @property({ type: String }) due = '';

  /** `due`, `overdue`, `recalled`, `lost`, `claims-returned`, `in-transit`, `ready` or `waiting`. Without it, a loan (overdue once `due` has passed). */
  @property({ type: String }) state = '';

  /** A recall's return-by date. It wins over `due`, and alone marks the loan recalled. */
  @property({ type: String, attribute: 'recall-due' }) recallDue = '';

  /** With `state="ready"`: the last day (or time) to pick it up. */
  @property({ type: String, attribute: 'pickup-by' }) pickupBy = '';

  /** With `state="waiting"`: the place in line, from 1. */
  @property({ type: Number, attribute: 'queue-position' }) queuePosition?: number;

  /** Pins the clock (ISO 8601 or ms), for tests and for a list worded at one moment. Default: the time now, kept current. */
  @property() now?: string | number;

  /** Due within this many New York days (today is 0, inclusive) is "due soon". Default 7. */
  @property({ type: Number, attribute: 'soon-days' }) soonDays = 7;

  /** Shows the status as a badge: a pill with a glyph, coloured by tone. Off by default: plain words. */
  @property({ type: Boolean, reflect: true }) badge = false;

  private timer?: ReturnType<typeof setTimeout>;
  private readonly warned = new Set<string>();
  private listenedDocument?: Document;
  private readonly onVisibility = () => {
    if (this.listenedDocument?.visibilityState === 'visible') this.requestUpdate();
  };

  /** The fields, as `loans.js` reads them. */
  get input(): LoanStatusInput {
    return {
      due: this.due,
      state: this.state,
      recallDue: this.recallDue,
      pickupBy: this.pickupBy,
      queuePosition: this.queuePosition,
      soonDays: this.soonDays,
    };
  }

  /** The status now (or at `now`): its kind, rank, tone and words. */
  get status(): LoanStatus {
    return loanStatus(this.input, this.now);
  }

  /** Read-only: the sort rank, attention first (see `LOAN_STATUS_RANK` in `loans.js`). */
  get rank(): number {
    return this.status.rank;
  }

  /** Read-only: `overdue`, `recalled`, `lost`, `claims-returned`, `due-soon`, `ready`, `due`, `pickup-expired`, `in-transit`, `waiting` or `none`. */
  get kind(): LoanStatusKind {
    return this.status.kind;
  }

  /** Read-only: the line, as shown. */
  get text(): string {
    return this.status.text;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.listenedDocument = this.ownerDocument;
    this.listenedDocument.addEventListener('visibilitychange', this.onVisibility);
    // Back in a page (moved, or re-added): the clock may have moved on, and the timer was cleared.
    if (this.hasUpdated) this.requestUpdate();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    clearTimeout(this.timer);
    this.timer = undefined;
    this.listenedDocument?.removeEventListener('visibilitychange', this.onVisibility);
    this.listenedDocument = undefined;
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    for (const [name, value] of [
      ['due', this.due],
      ['recall-due', this.recallDue],
      ['pickup-by', this.pickupBy],
      ['now', this.now],
    ] as const) {
      const key = `${name}\u0000${String(value)}`;
      if (isLoanDate(value) || this.warned.has(key)) continue;
      this.warned.add(key);
      console.warn(
        `<${TAG}>: ${name} is not an ISO 8601 date or date and time, so it is ignored${name === 'now' ? ' (the clock is used)' : ''}.`,
      );
    }
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.schedule();
  }

  /** Without `now`, redraw when the words would next change on their own. */
  private schedule(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
    // A valid `now` pins the clock; an invalid one is ignored, so the clock runs.
    const pinned = this.now != null && this.now !== '' && isLoanDate(this.now);
    if (pinned || !this.isConnected) return;
    const at = Date.now();
    const delay = Math.min(Math.max(loanStatusChangesAt(this.input, at) - at, 0) + 50, MAX_DELAY);
    this.timer = setTimeout(() => this.requestUpdate(), delay);
  }

  protected override render() {
    const status = this.status;
    const classes = [
      'ls',
      ATTENTION.has(status.kind) ? 'ls--attention' : '',
      this.badge ? 'uvalib-badge uvalib-badge--status' : '',
      this.badge && status.tone ? `uvalib-badge--${status.tone}` : '',
    ]
      .filter(Boolean)
      .join(' ');
    const words = status.parts.map((p) =>
      typeof p === 'string' ? p : html`<time datetime=${p.datetime}>${p.text}</time>`,
    );
    // No whitespace between the pieces (and none inside the glyph): the text is exactly `status.text`.
    // prettier-ignore
    const glyph = this.badge ? html`<svg class="ls-glyph" viewBox="0 0 16 16" aria-hidden="true" focusable="false">${GLYPHS[status.tone]}</svg>` : nothing;
    // prettier-ignore
    return html`<span class=${classes} part="status" data-kind=${status.kind}>${glyph}<span class="ls-text">${words}</span></span>`;
  }
}
