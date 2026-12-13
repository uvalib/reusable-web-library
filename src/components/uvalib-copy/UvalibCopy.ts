import { css, html, nothing, unsafeCSS, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import { trackEvent } from '../../base/analytics.js';
import { copyMessages, copyNoun, CopyStatus } from '../../base/clipboard.js';
import { UvalibElement } from '../../base/UvalibElement.js';
import { installLightDomStyles } from '../../base/light-dom-styles.js';
import { inlineCopy } from '../../base/inline-copy.js';
import { normalize, SourceChildren } from '../../base/source-children.js';
import { accessible } from '../../styles/accessible.js';

const TAG = 'uvalib-copy';
let uid = 0;

/**
 * Kept with `no-style`: the row that wraps, the 44px button, the visually hidden text and
 * `[hidden]`. `host` is `:host` or the tag.
 */
const structuralRules = (host: string) => `
  ${host} { display: block; min-width: 0; }
  ${host} .wrap { display: flex; flex-wrap: wrap; align-items: center; min-width: 0; }
  ${host} .value, ${host} .status { min-width: 0; overflow-wrap: anywhere; }
  ${host} .uvalib-button { box-sizing: border-box; min-height: 44px; }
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
  ${host}[hidden], ${host} [hidden] { display: none !important; }
`;
const shadowStructure = unsafeCSS(structuralRules(':host'));
const LINK = unsafeCSS('var(--uva-color-link, var(--uva-brand-blue, #232d4b))');

/**
 * A short value (a call number, a record ID, an ISBN, a permalink) with a button that copies
 * it, for record pages and MCP App views.
 *
 * The value is the element's text, `<uvalib-copy label="Copy call number">PR6029.R8 N63
 * 1982</uvalib-copy>` (readable before the script loads; inline elements such as `<code>` are
 * kept, others reduced to their text), or `value`. With both, the children are what is shown
 * and `value` what is copied ("Permalink" shown, its URL copied). `label` is the button's text
 * and name; "Copy call number" makes the status say "Call number copied". In a narrow frame,
 * `short-label="Copy"` shows "Copy" while the name and the status still use `label` (the
 * short label must be part of the label, WCAG 2.5.3).
 *
 * The status is a polite `role="status"` region next to the button, always in the page, in
 * the text colour; no toast. When the clipboard cannot be used (refused, missing, or blocked
 * by the frame's permissions policy, which is checked first so that Chromium logs no
 * violation in an MCP App frame without `allow="clipboard-write"`), the value is written in
 * the status and selected there, and the status says how to copy it: "Could not copy. The
 * call number, PR6029.R8 N63 1982, is selected: press Ctrl+C (Command+C on a Mac) to copy it."
 *
 * @tagname uvalib-copy
 * @fires uvalib-analytics-event - For `<site-analytics>`, on a press of the button: `['uvalib-copy', 'copy']`. Never the value or the label. Bubbles and is composed.
 * @cssprop --uva-color-text - Dark-mode role token: value and status colour (else `--uva-grey-darkest`).
 * @cssprop --uva-color-surface-raised - Dark-mode role token: the button's background (else #fff).
 * @cssprop --uva-color-link - Dark-mode role token: the button's text and border (else `--uva-brand-blue`).
 * @cssprop --uva-color-focus - Dark-mode role token: focus ring (else `--uva-brand-orange`).
 */
export class UvalibCopy extends UvalibElement {
  static styles = [
    accessible,
    shadowStructure,
    css`
      :host {
        line-height: 1.5;
        color: var(--uva-color-text, var(--uva-grey-darkest, #2b2b2b));
      }
      .wrap {
        gap: 0.25rem 0.75rem;
      }
      .uvalib-button {
        display: inline-flex;
        align-items: center;
        padding: 0.25rem 0.75rem;
        border: 1px solid ${LINK};
        border-radius: 0.3rem;
        background: var(--uva-color-surface-raised, #fff);
        color: ${LINK};
        font: inherit;
        text-align: start;
        cursor: pointer;
      }
      .uvalib-button:hover {
        text-decoration: underline;
      }
      .status {
        font-weight: 600;
      }
      .copy-value {
        font-weight: 400;
      }
      @media (forced-colors: active) {
        .uvalib-button {
          border-color: ButtonText;
          color: ButtonText;
        }
      }
    `,
  ];

  /** What is copied. Default: the element's text, whitespace collapsed. */
  @property({ type: String }) value = '';

  /** The button's text and accessible name: "Copy call number" (default "Copy"). It names the status ("Call number copied"). */
  @property({ type: String }) label = 'Copy';

  /**
   * Shorter visible text for the button in a narrow frame ("Copy"), while `label` stays its
   * accessible name and names the status. It must be part of `label` ("Copy" or "call number"
   * in "Copy call number"; case, spacing and the punctuation around words aside, symbols such as "<" kept), so that what is seen is in the name
   * (label in name, WCAG 2.5.3); otherwise it is ignored, the label is shown, and the console
   * says so.
   */
  @property({ type: String, attribute: 'short-label' }) shortLabel = '';

  @state() private shown: Node[] = [];
  @state() private childText = '';
  private sourceKey = '';
  private lastText?: string;
  private readonly uid = `${TAG}-${++uid}`;
  private readonly copies = new CopyStatus(this);
  private warned = '';

  constructor() {
    super();
    new SourceChildren(
      this,
      () => this.lightDom,
      (nodes) => this.read(nodes),
    );
  }

  protected override createRenderRoot(): HTMLElement | DocumentFragment {
    const root = super.createRenderRoot();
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
  }

  /** The children: a safe copy to show, and their text. */
  private read(nodes: Node[]): void {
    const copy = inlineCopy(nodes, this.ownerDocument);
    const text = normalize(nodes.map((n) => n.textContent ?? '').join(''));
    const key = `${copy.key}\u0000${text}`;
    if (key === this.sourceKey) return;
    this.sourceKey = key;
    this.shown = text ? copy.nodes : [];
    this.childText = text;
  }

  /** What the button copies. */
  private get text(): string {
    return (this.value ?? '').trim() || this.childText;
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    // Another value (attribute or children): an old status, or a copy under way, no longer applies.
    const text = this.text;
    if (this.lastText !== undefined && text !== this.lastText) this.copies.clear();
    this.lastText = text;
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.toggleAttribute('data-empty', !this.text);
  }

  private get statusId(): string {
    return `${this.uid}-status`;
  }

  private copy(): void {
    const text = this.text;
    if (!text) return;
    trackEvent(this, [TAG, 'copy']);
    const noun = copyNoun(normalize(this.label));
    void this.copies.copy({
      text,
      ...copyMessages(noun, text),
      target: () => this.renderRoot.querySelector(`#${this.statusId} .copy-value`),
    });
  }

  /**
   * `short-label`, when it is part of `label` (label in name, WCAG 2.5.3, as in ACT rule
   * 2ee8b8): compared in Unicode NFC, case aside, whitespace collapsed, ignoring only the
   * punctuation around each word; symbols ("<", "+") and combining marks count. Checked against
   * `label` alone, never the value, which a bare "Copy" adds to the name. '' when there is no
   * short label or it is not part of the label (then one console warning, which names neither).
   */
  private visibleLabel(label: string): string {
    const short = normalize(this.shortLabel ?? '').normalize('NFC');
    if (!short) return '';
    const words = (v: string) =>
      v
        .normalize('NFC')
        .toLowerCase()
        .split(/\s+/)
        .map((w) => w.replace(/^\p{P}+|\p{P}+$/gu, ''))
        .filter(Boolean)
        .join(' ');
    const want = words(short);
    if (want && ` ${words(label)} `.includes(` ${want} `)) return short;
    const key = `${short}\u0000${label}`;
    if (this.warned !== key) {
      this.warned = key;
      console.warn(
        `<${TAG}>: short-label is not part of label (WCAG 2.5.3, label in name), so the label is shown instead.`,
      );
    }
    return '';
  }

  protected override render() {
    const text = this.text;
    if (!text) return nothing;
    const label = normalize(this.label) || 'Copy';
    // A bare "Copy" is named with its value (the visible word first, WCAG 2.5.3), so that
    // several are told apart; any other label is the name as it is.
    const fullName = /^copy$/i.test(label) ? `${label} ${text}` : label;
    const shown = this.visibleLabel(label) || label;
    const name = fullName === shown ? nothing : fullName;
    return html`<span class="wrap">
      <span class="value">${this.shown.length ? this.shown : text}</span>
      <button type="button" class="uvalib-button" aria-label=${name} @click=${this.copy}>
        ${shown}
      </button>
      <span class="status" id=${this.statusId} role="status" aria-atomic="true"
        >${this.copies.message()}</span
      >
    </span>`;
  }
}
