import { css, html, nothing, unsafeCSS, type PropertyValues, type TemplateResult } from 'lit';
import { property } from 'lit/decorators.js';
import { trackError, trackEvent } from '../../base/analytics.js';
import { installLightDomStyles } from '../../base/light-dom-styles.js';
import { normalize, safeHref, SourceChildren } from '../../base/source-children.js';
import { UvalibElement } from '../../base/UvalibElement.js';
import { accessible } from '../../styles/accessible.js';

const TAG = 'uvalib-tree';

/** A badge's colour, as base.css's `.uvalib-badge--*` (the text always says what it means). */
export type TreeBadgeTone = 'info' | 'success' | 'warning' | 'danger';
export interface TreeBadge {
  label: string;
  tone?: TreeBadgeTone;
}

/** One node of the tree: a collection, series, box, folder… */
export interface TreeNode {
  /** Unique in the tree: events, `selected`, `expanded` and `current` use it. */
  id: string;
  /** The visible text; with `dates`, the node's accessible name. */
  label: string;
  /** Dates, shown after the label (`1850–1900`). */
  dates?: string;
  /** A muted detail: a container (`Box 3, Folder 12`) or an extent (`12 boxes`). */
  detail?: string;
  /** Badges such as `Digitized` or `Restricted`. */
  badges?: (string | TreeBadge)[];
  /** The node's link: an ordinary link (http(s), relative, mailto, tel; others are shown as text). */
  href?: string;
  /** The children, when they are known. */
  children?: TreeNode[];
  /** The node has children that are not loaded yet: expanding it fires `uvalib-tree-load`. */
  hasChildren?: boolean;
  /** Open when first shown. */
  expanded?: boolean;
  /** Checkbox mode: `false` gives this node no checkbox (a collection or series, say). */
  checkable?: boolean;
}

export interface TreeToggleDetail {
  id: string;
  node: TreeNode;
  expanded: boolean;
}
export interface TreeLoadDetail {
  id: string;
  node: TreeNode;
  /** Give the children, or a promise of them; a rejected promise shows the error. Only the first call counts. */
  supply: (children: TreeNode[] | Promise<TreeNode[]>) => void;
}
export interface TreeActivateDetail {
  id: string;
  node: TreeNode;
  href?: string;
}
export interface TreeSelectionDetail {
  selected: string[];
  /** The node checked or unchecked; absent when the selection was cleared. */
  id?: string;
  checked: boolean;
}

/** A node as indexed: its place in the tree, and its children as records once known. */
interface Rec {
  node: TreeNode;
  id: string;
  key: string;
  label: string;
  href?: string;
  parent?: Rec;
  level: number;
  pos: number;
  size: number;
  /** Undefined while a lazy node's children are not loaded. */
  kids?: Rec[];
}

const TONES = new Set(['info', 'success', 'warning', 'danger']);
const TYPE_AHEAD_MS = 500;
let instances = 0;

/** Rules kept with `no-style`: unmarked lists, hidden things hidden, a nested level indented. */
const structuralRules = (host: string) => `
  ${host} { display: block; }
  ${host} :is(.tree, .group) { list-style: none; margin: 0; padding: 0; }
  ${host} .group { padding-inline-start: 1.5rem; }
  ${host} .visually-hidden {
    position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0;
    overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0;
  }
  ${host}[hidden], ${host} [hidden] { display: none !important; }
`;
const shadowStructure = unsafeCSS(structuralRules(':host'));

/**
 * Whether `href` may be a link: http(s), mailto, tel or relative. A relative href is kept as
 * written. In an `about:srcdoc` frame (an MCP App) the browser resolves it against the parent
 * document's base, which is not the library's; in embedded mode `uvalib-navigate` resolves it
 * against the library site instead (base/navigate.ts), and `uvalib-tree-activate` lets an app
 * decide what it opens.
 */
const linkable = (href: string): boolean =>
  safeHref(href, document.baseURI) ||
  // Read as the URL parser does: leading spaces and control characters dropped, and tabs and
  // line breaks removed anywhere, so "\u0001javascript:" and "java\tscript:" name a scheme.
  !/^([a-z][\w+.-]*:|[\\/]{2})/i.test(
    href.replace(/^[\u0000-\u0020]+/, '').replace(/[\t\n\r]/g, ''),
  );

const isElement = (n: Node, ...names: string[]): n is HTMLElement =>
  n.nodeType === Node.ELEMENT_NODE && names.includes((n as Element).localName);

/** The text of `li` without its nested lists. */
function ownText(li: Element): string {
  let text = '';
  for (const n of li.childNodes) if (!isElement(n, 'ul', 'ol')) text += n.textContent ?? '';
  return normalize(text);
}

/** Nodes from a nested `<ul>`/`<ol>`: the first link (or the text) of each `<li>`, its `data-*`. */
function parseList(list: Element, path: string): TreeNode[] {
  return [...list.children]
    .filter((li) => li.localName === 'li')
    .map((li, i) => {
      const d = (li as HTMLElement).dataset;
      const sub = [...li.children].find((c) => isElement(c, 'ul', 'ol'));
      const a = [...li.children].find((c) => c.localName === 'a' && c.hasAttribute('href'));
      const id = d.id || `${path}${i + 1}`;
      const node: TreeNode = { id, label: a ? normalize(a.textContent) : ownText(li) };
      if (a) node.href = a.getAttribute('href')!;
      if (d.dates) node.dates = d.dates;
      if (d.detail) node.detail = d.detail;
      if (d.badges) node.badges = d.badges.split(';').map(normalize).filter(Boolean);
      if ('hasChildren' in d) node.hasChildren = true;
      if ('expanded' in d) node.expanded = true;
      if (d.checkable === 'false') node.checkable = false;
      if (sub) node.children = parseList(sub, `${id}.`);
      return node;
    });
}

/**
 * A tree view for hierarchical records, first of all archival finding aids (collection,
 * series, box, folder), as the WAI-ARIA APG treeview: one tab stop, arrow keys to move, open
 * and close, type-ahead. Each node shows a label, dates, a detail (a container, an extent),
 * badges (Digitized, Restricted) and, optionally, a link; levels open and close with the
 * caret, in the look of `<uvalib-contents>`'s nested list. Only open branches are drawn, so a
 * tree of thousands of nodes stays fast.
 *
 * Give the nodes as data (`nodes`: `{ id, label, dates?, detail?, badges?, href?, children?,
 * hasChildren?, expanded?, checkable? }`), or as a nested `<ul>` child: each `<li>`'s first
 * `<a href>` (or its text) is the label, `data-id`, `data-dates`, `data-detail`,
 * `data-badges` (`Digitized; Restricted`), `data-has-children`, `data-expanded` and
 * `data-checkable="false"` the rest, a nested list its children. Without JavaScript the list
 * is shown as it is. Replacing `nodes` keeps what is open, checked and focused for the ids
 * that are still there.
 *
 * Children on demand: a node with `hasChildren` and no `children` fires `uvalib-tree-load`
 * when it is opened. The app calls `detail.supply(children or a promise)` (or later
 * `setChildren(id, children)`); meanwhile the node shows a loading line and the change is
 * announced. A rejected promise (or `setLoadError(id, message)`) closes the node, shows the
 * error after its label and announces it; opening it again retries. Cancel the event to keep
 * the node closed. The component never fetches.
 *
 * A node with `href` is an ordinary link: the tree item is the `<a>` itself (the APG
 * navigation treeview), so Enter and a click follow it, and Ctrl/Cmd-click, the context menu
 * and the status bar work as for any link; its description says "Link". Opening and closing
 * stay on the arrow keys and the caret, so they never conflict. Enter on a node without a
 * link (and a click on it) opens or closes a parent; in checkbox mode, it checks a leaf.
 * Every activation fires `uvalib-tree-activate` first: cancel it to route in an app (an MCP
 * App asks its host to open the link) instead of the default.
 *
 * `checkboxes`: each node (but those with `checkable: false`) has a checkbox, for building a
 * reading-room request list. Space (or the box, or a click on a leaf's text) checks it; the
 * tree is multi-selectable with `aria-checked` on its items, a polite count ("3 items
 * selected", `noun`/`singular`) and Clear selection button sit above it, and a closed parent
 * says how many are checked inside. Checks do not cascade: a request names containers at the
 * level the app makes checkable, and children loaded on demand cannot be counted before they
 * load, so a parent never claims (or shows mixed) a selection the app could not send.
 * `selected` (ids, settable; ids not loaded yet are kept) and `selectedNodes` give it.
 *
 * Keys: Up/Down move, Home/End go to the first/last, Right opens a parent or moves to its first
 * child, Left closes it or moves to the parent, `*` opens the siblings whose children are
 * loaded, typing a letter or two moves to the next node starting with them, Enter activates,
 * Space checks (checkbox mode) or opens/closes. `current` marks the record being viewed
 * (`aria-current`, a bar and bold text), opens its parents and is where Tab enters the tree.
 *
 * @tagname uvalib-tree
 * @fires uvalib-tree-toggle - A visitor opened or closed a node: `detail` is `{ id, node, expanded }`. Bubbles and is composed.
 * @fires uvalib-tree-load - A node with `hasChildren` and no `children` is opening: `detail` is `{ id, node, supply }`; call `supply(children | promise)` (or `setChildren()` later). Cancelable (it then stays closed). Bubbles and is composed.
 * @fires uvalib-tree-activate - Enter on a node, or a plain click on it: `detail` is `{ id, node, href }`. Cancelable: the link is not followed (nor a parent opened, nor a leaf checked). Bubbles and is composed.
 * @fires uvalib-tree-selection-change - Checkbox mode, a visitor checked, unchecked or cleared: `detail` is `{ selected, id?, checked }`. Bubbles and is composed.
 * @fires uvalib-analytics-event - For `<site-analytics>`: `['uvalib-tree', 'expand' | 'collapse' | 'link-click' | 'check' | 'uncheck', 'level <N>', <N>]`, `['uvalib-tree', 'expand-all', 'level <N>', <N>]` (`*`), `['uvalib-tree', 'clear']`, and `['uvalib-tree', 'error', 'children-load']` once; never labels, ids or URLs, and nothing for changes made from script. Bubbles and is composed.
 * @csspart tree - The `role="tree"` list.
 * @csspart row - A tree item's row (the `<a>` or `<div>` with `role="treeitem"`).
 * @csspart group - A nested list of children.
 * @csspart caret - The caret that opens and closes a parent.
 * @csspart checkbox - A checkbox (checkbox mode).
 * @csspart label - A node's label.
 * @csspart badge - A badge.
 * @csspart count - The selected count (checkbox mode).
 * @csspart clear - The Clear selection button (checkbox mode).
 * @cssprop --uva-color-text - Dark-mode role token: text (else `--uva-grey-darkest`, #2b2b2b).
 * @cssprop --uva-color-text-muted - Dark-mode role token: dates, detail and loading text (else #4b5563, 7.5:1 on white).
 * @cssprop --uva-color-utility-link - Dark-mode role token: link labels (else `--uva-blue-alt-dark`, #005679).
 * @cssprop --uva-color-link - Dark-mode role token: the caret, the current node's bar and the Clear button (else `--uva-brand-blue`).
 * @cssprop --uva-color-current - Dark-mode role token: the nested levels' bar (else `--uva-brand-orange`).
 * @cssprop --uva-color-border - Dark-mode role token: dividers between top-level nodes (else #dadada).
 * @cssprop --uva-color-surface-hover - Dark-mode role token: a hovered row (else #f1f1f1).
 * @cssprop --uva-color-control-border - Dark-mode role token: checkbox edge (else #808080).
 * @cssprop --uva-color-surface-raised - Dark-mode role token: checkbox background (else #fff).
 * @cssprop --uva-color-button-bg - Dark-mode role token: a checked box (else `--uva-blue-alt`, #007bac).
 * @cssprop --uva-color-button-text - Dark-mode role token: the check mark (else #fff).
 * @cssprop --uva-color-track - Dark-mode role token: a plain badge (else #e5e7eb).
 * @cssprop --uva-color-focus - Dark-mode role token: focus ring (else `--uva-brand-orange`).
 */
export class UvalibTree extends UvalibElement {
  static styles = [
    accessible,
    shadowStructure,
    css`
      :host {
        font-size: 1rem;
        line-height: 1.5;
        color: var(--uva-color-text, var(--uva-grey-darkest, #2b2b2b));
        overflow-wrap: anywhere;
      }
      .tree {
        border-block: 1px solid var(--uva-color-border, var(--uva-grey-100, #dadada));
      }
      .tree > li + li {
        border-block-start: 1px solid var(--uva-color-border, var(--uva-grey-100, #dadada));
      }
      .group {
        margin-inline-start: 0.75rem;
        padding: 0;
        border-inline-start: 2px solid var(--uva-color-current, var(--uva-brand-orange, #e57200));
      }
      .tree > li > .group {
        margin-block-end: 0.5rem;
      }
      .row {
        position: relative;
        display: flex;
        align-items: flex-start;
        box-sizing: border-box;
        min-block-size: 44px;
        color: inherit;
        text-decoration: none;
        cursor: default;
      }
      a.row {
        cursor: pointer;
      }
      .row:hover {
        background: var(--uva-color-surface-hover, #f1f1f1);
      }
      .row:focus {
        outline: none;
      }
      .row:focus-visible {
        outline: 3px solid var(--uva-color-focus, var(--uva-brand-orange, #e57200));
        outline-offset: -3px;
      }
      .caret,
      .box,
      .spacer {
        flex: none;
        display: grid;
        place-items: center;
        inline-size: 44px;
        block-size: 44px;
      }
      .caret,
      .box {
        cursor: pointer;
      }
      .caret {
        color: var(--uva-color-link, var(--uva-brand-blue, #232d4b));
      }
      .caret::before {
        content: '';
        inline-size: 0.5rem;
        block-size: 0.5rem;
        border-right: 2px solid currentColor;
        border-bottom: 2px solid currentColor;
        transform: translateX(-2px) rotate(-45deg);
      }
      .caret:dir(rtl)::before {
        transform: translateX(2px) rotate(135deg);
      }
      [aria-expanded='true'] > .caret::before {
        transform: translateY(-2px) rotate(45deg);
      }
      .box::before,
      .box::after {
        content: '';
        grid-area: 1 / 1;
        box-sizing: border-box;
      }
      .box::before {
        inline-size: 1.25rem;
        block-size: 1.25rem;
        border: 2px solid var(--uva-color-control-border, var(--uva-grey, #808080));
        border-radius: 3px;
        background: var(--uva-color-surface-raised, #fff);
      }
      [aria-checked='true'] > .box::before {
        border-color: var(--uva-color-button-bg, var(--uva-blue-alt, #007bac));
        background: var(--uva-color-button-bg, var(--uva-blue-alt, #007bac));
      }
      [aria-checked='true'] > .box::after {
        inline-size: 0.4rem;
        block-size: 0.75rem;
        margin-block-start: -0.15rem;
        /* Longhands: a var() shorthand with an override is lost when light DOM re-scopes it. */
        border-style: solid;
        border-color: var(--uva-color-button-text, #fff);
        border-width: 0 2px 2px 0;
        transform: rotate(45deg);
      }
      .body {
        flex: 1 1 auto;
        min-inline-size: 0;
        padding-block: 0.625rem;
        padding-inline: 0 0.75rem;
      }
      .row > .body:first-child {
        padding-inline-start: 0.75rem;
      }
      a.row .name {
        color: var(--uva-color-utility-link, var(--uva-blue-alt-dark, #005679));
        text-decoration: underline;
        text-decoration-thickness: 1px;
        text-underline-offset: 0.2em;
      }
      a.row:hover .name {
        text-decoration-thickness: 2px;
      }
      .dates,
      .detail,
      .inside,
      .msg {
        color: var(--uva-color-text-muted, #4b5563);
      }
      .dates {
        display: inline-block;
      }
      /* A dot between the dates and the detail, left out of the accessible name. */
      .detail::before {
        content: '·';
        content: '·' / '';
        margin-inline-end: 0.375em;
      }
      .meta:empty {
        display: none;
      }
      .meta > * {
        margin-inline-end: 0.5rem;
      }
      .badge {
        display: inline-block;
        padding: 0 0.5rem;
        border: 1px solid transparent;
        border-radius: 999px;
        background: var(--uva-color-track, #e5e7eb);
        color: var(--uva-color-text, var(--uva-grey-darkest, #2b2b2b));
        font-size: 0.875rem;
        line-height: 1.4;
      }
      .badge--success {
        border-color: var(--uva-color-status-success-border, var(--uva-green-A, #4e9737));
        background: var(--uva-color-status-success-bg, var(--uva-green-200, #ddefdc));
      }
      .badge--warning {
        border-color: var(--uva-color-alert-warning-border, var(--uva-yellow, #ecc602));
        background: var(--uva-color-alert-warning-bg, var(--uva-yellow-100, #fef6c8));
      }
      .badge--danger {
        border-color: var(--uva-color-alert-critical-border, var(--uva-red-B, #b30000));
        background: var(--uva-color-alert-critical-bg, var(--uva-red-100, #fbcfda));
      }
      .badge--info {
        border-color: var(--uva-color-alert-info-border, var(--uva-blue-alt, #007bac));
        background: var(--uva-color-alert-info-bg, var(--uva-blue-alt-300, #bfe7f7));
      }
      .badge:is(.badge--success, .badge--warning, .badge--danger, .badge--info) {
        color: var(--uva-color-alert-text, var(--uva-grey-darkest, #2b2b2b));
      }
      .error {
        display: block;
        padding-block: 0 0.625rem;
        padding-inline: 44px 0.75rem;
        font-weight: 700;
      }
      [aria-current]::before {
        content: '';
        position: absolute;
        inset-block: 0;
        inset-inline-start: 0;
        inline-size: 4px;
        background: var(--uva-color-link, var(--uva-brand-blue, #232d4b));
      }
      [aria-current] .name {
        font-weight: 700;
      }
      .msg {
        display: block;
        box-sizing: border-box;
        min-block-size: 44px;
        padding: 0.625rem 0.75rem;
      }
      .bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0 1rem;
        margin-block-end: 0.25rem;
      }
      .count {
        font-weight: 700;
      }
      .clear {
        box-sizing: border-box;
        min-block-size: 44px;
        min-inline-size: 44px;
        margin: 0;
        padding: 0.5rem 0.25rem;
        border: 0;
        background: none;
        color: var(--uva-color-link, var(--uva-brand-blue, #232d4b));
        font: inherit;
        text-decoration: underline;
        text-underline-offset: 0.2em;
        cursor: pointer;
      }
      .empty {
        margin: 0;
        color: var(--uva-color-text-muted, #4b5563);
      }
      @media (prefers-reduced-motion: no-preference) {
        .caret::before {
          transition: transform 0.15s ease-out;
        }
      }
      @media (forced-colors: active) {
        .box::before,
        .badge {
          border-color: CanvasText;
        }
        [aria-checked='true'] > .box::after {
          border-color: CanvasText;
        }
        [aria-current]::before {
          background: CanvasText;
          forced-color-adjust: none;
        }
        .row:focus-visible {
          outline-color: Highlight;
        }
      }
    `,
  ];

  /** The tree's accessible name. */
  @property({ type: String }) label = 'Collection contents';

  /** The top-level nodes. Wins over a child list while set. */
  @property({ attribute: false }) nodes?: TreeNode[];

  /** Checkbox mode: nodes can be checked for a request list. */
  @property({ type: Boolean, reflect: true }) checkboxes = false;

  /** The id of the node being viewed: marked current, its parents opened, focused first. */
  @property({ type: String }) current?: string;

  /** The selected count's noun, plural and singular: "3 items selected". */
  @property({ type: String }) noun = 'items';
  @property({ type: String }) singular = 'item';
  /** The word after the count ("selected"), also in a closed parent's "2 selected". */
  @property({ type: String, attribute: 'selected-label' }) selectedLabel = 'selected';
  @property({ type: String, attribute: 'clear-label' }) clearLabel = 'Clear selection';
  @property({ type: String, attribute: 'loading-label' }) loadingLabel = 'Loading…';
  @property({ type: String, attribute: 'loaded-label' }) loadedLabel = 'Loaded';
  @property({ type: String, attribute: 'error-label' }) errorLabel =
    'Couldn’t load the contents. Open it again to retry.';
  @property({ type: String, attribute: 'empty-label' }) emptyLabel = 'Nothing to show.';
  /** The description of a node that is a link. */
  @property({ type: String, attribute: 'link-label' }) linkLabel = 'Link';

  private readonly uid = `${TAG}-${++instances}`;
  private roots: Rec[] = [];
  private index = new Map<string, Rec>();
  private byKey = new Map<string, Rec>();
  private keys = new Map<string, string>();
  private keyCount = 0;
  /** Ids seen before: `expanded: true` opens a node only the first time it is seen. */
  private seen = new Set<string>();
  private builtFrom?: TreeNode[];
  private open = new Set<string>();
  private checked = new Set<string>();
  /** Children supplied for lazy nodes, by id. */
  private loaded = new Map<string, TreeNode[]>();
  /** Loads in progress: id → token (a later load or setChildren wins). */
  private loading = new Map<string, number>();
  private loadCount = 0;
  private errors = new Map<string, string>();
  private active?: string;
  private said = '';
  private typed = '';
  private typedAt = 0;
  /** Children read from a nested list child, and their JSON to compare reads. */
  private source?: TreeNode[];
  private sourceKey = '';
  /** The `current` record whose parents were last opened (it may arrive later, loaded). */
  private shownCurrent?: string;
  /** Focus the active row after the next render (it was focused, or focus was inside what closed). */
  private refocus = false;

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

  // ------------------------------------------------------------------ public API

  /** The ids of the checked nodes (checkbox mode), in the order they were checked. */
  get selected(): string[] {
    return [...this.checked];
  }
  set selected(ids: string[]) {
    this.checked = new Set((ids ?? []).map(String));
    this.requestUpdate();
  }

  /** The checked nodes that are loaded. */
  get selectedNodes(): TreeNode[] {
    return this.selected.flatMap((id) => this.index.get(id)?.node ?? []);
  }

  /** The ids of the open nodes. Settable (opening a lazy node this way loads it). */
  get expanded(): string[] {
    return [...this.open];
  }
  set expanded(ids: string[]) {
    this.open = new Set();
    for (const id of ids ?? []) this.expand(String(id));
    this.requestUpdate();
  }

  /** Open a node (from script: no analytics, no toggle event). */
  expand(id: string): void {
    const r = this.index.get(id);
    if (r) this.openRec(r, false);
    else this.open.add(id);
  }

  /** Close a node (from script). */
  collapse(id: string): void {
    const r = this.index.get(id);
    if (r) this.closeRec(r, false);
    else this.open.delete(id);
  }

  /** Give a lazy node its children (after `uvalib-tree-load`). `[]` makes it a leaf. */
  setChildren(id: string, children: TreeNode[]): void {
    const kids = Array.isArray(children) ? children : [];
    this.loaded.set(id, kids);
    const r = this.index.get(id);
    const wasLoading = this.loading.delete(id);
    this.errors.delete(id);
    if (!r) return;
    this.unindex(r.kids);
    r.kids = this.recs(kids, r);
    if (!kids.length) this.open.delete(id);
    if (wasLoading) this.say(`${r.label}: ${normalize(this.loadedLabel)}`);
    this.requestUpdate();
  }

  /** A lazy node's children could not be loaded: close it, show and announce `message`. */
  setLoadError(id: string, message = ''): void {
    const r = this.index.get(id);
    this.loading.delete(id);
    if (!r) return;
    const text = normalize(message);
    this.errors.set(id, text);
    this.closeRec(r, false);
    this.say(`${r.label}: ${normalize(this.errorLabel)}${text ? ` ${text}` : ''}`);
    trackError(this, TAG, 'children-load');
    this.requestUpdate();
  }

  /** Move focus to a node (its parents are opened). */
  focusNode(id: string): void {
    const r = this.index.get(id);
    if (!r) return;
    for (let p = r.parent; p; p = p.parent) this.openRec(p, false);
    this.active = r.id;
    this.refocus = true;
    this.requestUpdate();
  }

  /** Uncheck everything (from script: no event). */
  clearSelection(): void {
    this.selected = [];
  }

  // ------------------------------------------------------------------ model

  private get list(): TreeNode[] {
    return this.nodes ?? this.source ?? [];
  }

  private read(nodes: Node[]): void {
    const list = nodes.find((n) => isElement(n, 'ul', 'ol'));
    const parsed = list ? parseList(list, '') : undefined;
    const key = JSON.stringify(parsed ?? null);
    if (key === this.sourceKey) return;
    this.sourceKey = key;
    this.source = parsed;
    this.builtFrom = undefined;
    this.requestUpdate();
  }

  private build(): void {
    this.builtFrom = this.list;
    this.index = new Map();
    this.byKey = new Map();
    this.roots = this.recs(this.list, undefined);
    // A load or error is only kept for a node still waiting for its children.
    for (const map of [this.loading, this.errors])
      for (const id of map.keys()) if (this.index.get(id)?.kids) map.delete(id);
  }

  private recs(list: TreeNode[], parent: Rec | undefined): Rec[] {
    const ids = new Set<string>();
    const ok = (Array.isArray(list) ? list : []).filter((n) => {
      const id = String(n?.id);
      const good = n && n.id != null && normalize(n.label) && !this.index.has(id) && !ids.has(id);
      ids.add(id);
      if (!good && n)
        console.warn(`${TAG}: a node without an id or label, or a repeated id, is left out.`, n);
      return good;
    });
    return ok.map((node, i) => {
      const id = String(node.id);
      let key = this.keys.get(id);
      if (!key) this.keys.set(id, (key = `${this.uid}-${++this.keyCount}`));
      const href = node.href && linkable(node.href) ? node.href : undefined;
      const r: Rec = {
        node,
        id,
        key,
        label: normalize(node.label),
        href,
        parent,
        level: (parent?.level ?? 0) + 1,
        pos: i + 1,
        size: ok.length,
      };
      this.index.set(id, r);
      this.byKey.set(key, r);
      if (!this.seen.has(id)) {
        this.seen.add(id);
        if (node.expanded) this.open.add(id);
      }
      const kids = node.children ?? this.loaded.get(id);
      r.kids = kids ? this.recs(kids, r) : node.hasChildren ? undefined : [];
      return r;
    });
  }

  private unindex(recs?: Rec[]): void {
    for (const r of recs ?? []) {
      this.index.delete(r.id);
      this.byKey.delete(r.key);
      this.unindex(r.kids);
    }
  }

  private isParent(r: Rec): boolean {
    return r.kids ? r.kids.length > 0 : !!r.node.hasChildren;
  }

  private checkable(r: Rec): boolean {
    return this.checkboxes && r.node.checkable !== false;
  }

  /** The nodes shown, in order. */
  private visible(): Rec[] {
    const out: Rec[] = [];
    const walk = (rs: Rec[]) => {
      for (const r of rs) {
        out.push(r);
        if (r.kids && this.open.has(r.id)) walk(r.kids);
      }
    };
    walk(this.roots);
    return out;
  }

  /** `r`, or the closed ancestor that hides it. */
  private shown(r: Rec): Rec {
    let out = r;
    for (let p = r.parent; p; p = p.parent) if (!this.open.has(p.id)) out = p;
    return out;
  }

  private openRec(r: Rec, user: boolean): boolean {
    if (!this.isParent(r) || this.open.has(r.id)) return false;
    if (!r.kids && !this.load(r)) return false;
    this.open.add(r.id);
    this.requestUpdate();
    if (user) this.toggled(r, true);
    return true;
  }

  private closeRec(r: Rec, user: boolean): void {
    if (!this.open.has(r.id)) return;
    this.open.delete(r.id);
    const a = this.active ? this.index.get(this.active) : undefined;
    for (let p = a?.parent; p; p = p.parent) {
      if (p !== r) continue;
      this.refocus ||= this.hasFocus();
      this.active = r.id;
    }
    this.requestUpdate();
    if (user) this.toggled(r, false);
  }

  private toggled(r: Rec, expanded: boolean): void {
    trackEvent(this, [TAG, expanded ? 'expand' : 'collapse', `level ${r.level}`, r.level]);
    this.emit<TreeToggleDetail>('uvalib-tree-toggle', { id: r.id, node: r.node, expanded });
  }

  /** Ask the app for a lazy node's children; false when it cancels. */
  private load(r: Rec): boolean {
    if (this.loading.has(r.id)) return true;
    const token = ++this.loadCount;
    let done = false;
    let dispatching = true;
    let now: TreeNode[] | undefined;
    const supply = (children: TreeNode[] | Promise<TreeNode[]>) => {
      if (done) return;
      done = true;
      // An array given while the event is dispatched: shown at once, nothing to announce.
      if (dispatching && Array.isArray(children)) {
        now = children;
        return;
      }
      Promise.resolve(children).then(
        (kids) => {
          if (this.loading.get(r.id) === token) this.setChildren(r.id, kids);
        },
        (err: unknown) => {
          if (this.loading.get(r.id) !== token) return;
          this.setLoadError(r.id, err instanceof Error ? err.message : String(err ?? ''));
        },
      );
    };
    const go = this.emit<TreeLoadDetail>(
      'uvalib-tree-load',
      { id: r.id, node: r.node, supply },
      true,
    );
    dispatching = false;
    if (!go) return false;
    if (now) {
      this.setChildren(r.id, now);
      return this.isParent(r);
    }
    this.errors.delete(r.id);
    this.loading.set(r.id, token);
    this.say(`${r.label}: ${normalize(this.loadingLabel)}`);
    return true;
  }

  private check(r: Rec): void {
    if (!this.checkable(r)) return;
    const on = !this.checked.has(r.id);
    if (on) this.checked.add(r.id);
    else this.checked.delete(r.id);
    this.requestUpdate();
    trackEvent(this, [TAG, on ? 'check' : 'uncheck', `level ${r.level}`, r.level]);
    this.emit<TreeSelectionDetail>('uvalib-tree-selection-change', {
      selected: this.selected,
      id: r.id,
      checked: on,
    });
  }

  /** Fire `uvalib-tree-activate`; false when the app cancels it. */
  private activates(r: Rec): boolean {
    return this.emit<TreeActivateDetail>(
      'uvalib-tree-activate',
      { id: r.id, node: r.node, href: r.href },
      true,
    );
  }

  /** The default action of a node without a link: open/close a parent, check a leaf. */
  private activate(r: Rec): void {
    if (!this.activates(r)) return;
    if (this.isParent(r)) this.toggle(r);
    else this.check(r);
  }

  private toggle(r: Rec): void {
    if (this.open.has(r.id)) this.closeRec(r, true);
    else this.openRec(r, true);
  }

  private emit<T>(type: string, detail: T, cancelable = false): boolean {
    return this.dispatchEvent(
      new CustomEvent<T>(type, { detail, bubbles: true, composed: true, cancelable }),
    );
  }

  private say(text: string): void {
    // The same words again still change the region, so they are read again.
    this.said = text === this.said ? `${text} ` : text;
    this.requestUpdate();
  }

  // ------------------------------------------------------------------ focus

  private get tree(): HTMLElement | null {
    return (this.renderRoot as ParentNode).querySelector<HTMLElement>('.tree');
  }

  private rowOf(r?: Rec): HTMLElement | null {
    return r ? (this.renderRoot as ParentNode).querySelector<HTMLElement>(`#${r.key}`) : null;
  }

  private hasFocus(): boolean {
    return !!this.tree?.matches(':focus-within');
  }

  /** Make `r` the tab stop (and focus it), at once: no render per key press. */
  private moveTo(r: Rec, focus: boolean): void {
    const prev = this.active ? this.index.get(this.active) : undefined;
    this.active = r.id;
    const row = this.rowOf(r);
    if (prev && prev !== r) {
      const old = this.rowOf(prev);
      if (old) old.tabIndex = -1;
    }
    if (row) {
      row.tabIndex = 0;
      if (focus && row !== this.focused()) row.focus();
    }
  }

  private focused(): Element | null {
    const root = this.renderRoot;
    return root instanceof ShadowRoot ? root.activeElement : document.activeElement;
  }

  private recOf(el: EventTarget | null): Rec | undefined {
    const row = el instanceof Element ? el.closest('[role="treeitem"]') : null;
    return row && this.tree?.contains(row) ? this.byKey.get(row.id) : undefined;
  }

  // ------------------------------------------------------------------ events

  private readonly onFocusIn = (e: FocusEvent): void => {
    const r = this.recOf(e.target);
    if (r && r.id !== this.active) this.moveTo(r, false);
  };

  private readonly onClick = (e: MouseEvent): void => {
    const t = e.target as Element;
    const r = this.recOf(t);
    if (!r || e.button !== 0) return;
    this.moveTo(r, true);
    if (t.closest('.caret')) {
      e.preventDefault();
      this.toggle(r);
    } else if (t.closest('.box')) {
      e.preventDefault();
      this.check(r);
    } else if (r.href) {
      // The row is the link: a plain click (or Enter) may be taken over by the app.
      const plain = !(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey);
      if (plain && !this.activates(r)) e.preventDefault();
      trackEvent(this, [TAG, 'link-click', `level ${r.level}`, r.level]);
    } else {
      this.activate(r);
    }
  };

  /** A middle click on the caret or a checkbox of a link row opens nothing. */
  private readonly onAuxClick = (e: MouseEvent): void => {
    if ((e.target as Element).closest('.caret, .box')) e.preventDefault();
  };

  private readonly onKeydown = (e: KeyboardEvent): void => {
    const r = this.recOf(e.target);
    if (!r || e.altKey || e.ctrlKey || e.metaKey) return;
    let key = e.key;
    if (getComputedStyle(this.tree!).direction === 'rtl')
      key = key === 'ArrowRight' ? 'ArrowLeft' : key === 'ArrowLeft' ? 'ArrowRight' : key;
    const vis = this.visible();
    const i = vis.indexOf(r);
    let to: Rec | undefined;
    switch (key) {
      case 'ArrowDown':
        to = vis[i + 1];
        break;
      case 'ArrowUp':
        to = vis[i - 1];
        break;
      case 'Home':
        to = vis[0];
        break;
      case 'End':
        to = vis[vis.length - 1];
        break;
      case 'ArrowRight':
        if (this.open.has(r.id) && r.kids) to = r.kids[0];
        else this.openRec(r, true);
        break;
      case 'ArrowLeft':
        if (this.open.has(r.id) && this.isParent(r)) this.closeRec(r, true);
        else to = r.parent;
        break;
      case 'Enter':
        if (r.href) return; // the link's own Enter: a click, handled above
        this.activate(r);
        break;
      case ' ':
        if (this.checkable(r)) this.check(r);
        else if (this.isParent(r)) this.toggle(r);
        break;
      case '*': {
        let n = 0;
        for (const s of r.parent?.kids ?? this.roots)
          if (s.kids?.length && !this.open.has(s.id) && this.openRec(s, false)) {
            n++;
            this.emit<TreeToggleDetail>('uvalib-tree-toggle', {
              id: s.id,
              node: s.node,
              expanded: true,
            });
          }
        if (n) trackEvent(this, [TAG, 'expand-all', `level ${r.level}`, r.level]);
        break;
      }
      default:
        if (e.key.length !== 1 || !e.key.trim()) return;
        to = this.typeAhead(e.key, vis, i);
    }
    e.preventDefault();
    if (to) this.moveTo(to, true);
  };

  /** APG type-ahead: the next shown node whose label starts with the letters typed (500ms apart at most). */
  private typeAhead(ch: string, vis: Rec[], i: number): Rec | undefined {
    const now = Date.now();
    this.typed = now - this.typedAt > TYPE_AHEAD_MS ? ch : this.typed + ch;
    this.typedAt = now;
    const q = this.typed.toLowerCase();
    const repeat = [...q].every((c) => c === q[0]);
    const find = repeat ? q[0]! : q;
    const start = repeat ? i + 1 : i;
    for (let n = 0; n < vis.length; n++) {
      const c = vis[(start + n) % vis.length]!;
      if (c.label.toLowerCase().startsWith(find)) return c;
    }
    return undefined;
  }

  private readonly onClear = (): void => {
    this.checked.clear();
    this.refocus = true;
    this.requestUpdate();
    trackEvent(this, [TAG, 'clear']);
    this.emit<TreeSelectionDetail>('uvalib-tree-selection-change', {
      selected: [],
      checked: false,
    });
  };

  // ------------------------------------------------------------------ render

  protected override willUpdate(changed: PropertyValues<this>): void {
    if (this.builtFrom !== this.list) {
      this.build();
      // Rows are reused by position: the focused one may now draw another node.
      this.refocus ||= this.hasFocus();
    }
    const cur = this.current ? this.index.get(this.current) : undefined;
    if (cur && (changed.has('current') || !this.active || this.shownCurrent !== cur.id)) {
      this.shownCurrent = cur.id;
      for (let p = cur.parent; p; p = p.parent) this.openRec(p, false);
      if (!this.hasFocus()) this.active = cur.id;
    }
    // Open lazy nodes asked for (expanded: true, expand()) load now.
    for (const id of this.open) {
      const r = this.index.get(id);
      if (r && !r.kids && !this.loading.has(id) && !this.load(r)) this.open.delete(id);
    }
    const a = this.active ? this.index.get(this.active) : undefined;
    const next = a ? this.shown(a) : this.roots[0];
    if (next?.id !== this.active) {
      this.refocus ||= !!this.active && this.hasFocus();
      this.active = next?.id;
    }
  }

  /**
   * The roving tab stop is set here and in moveTo(), never by the template: keys move it
   * without a render, and rows are reused by position.
   */
  protected override updated(): void {
    const row = this.rowOf(this.active ? this.index.get(this.active) : undefined);
    for (const el of (this.renderRoot as ParentNode).querySelectorAll<HTMLElement>(
      '[role="treeitem"][tabindex="0"]',
    ))
      if (el !== row) el.tabIndex = -1;
    if (row) row.tabIndex = 0;
    if (!this.refocus) return;
    this.refocus = false;
    row?.focus();
  }

  /** How many checked nodes a closed parent holds (loaded ones), by id. */
  private insideCounts(): Map<string, number> {
    const counts = new Map<string, number>();
    for (const id of this.checked)
      for (let p = this.index.get(id)?.parent; p; p = p.parent)
        counts.set(p.id, (counts.get(p.id) ?? 0) + 1);
    return counts;
  }

  protected override render() {
    const n = this.checked.size;
    const noun = normalize(n === 1 ? this.singular : this.noun);
    const sel = normalize(this.selectedLabel);
    const counts = this.checkboxes && n ? this.insideCounts() : undefined;
    return html`${
        this.checkboxes
          ? html`<div class="bar">
              <span class="count" part="count" role="status">${n} ${noun} ${sel}</span>
              <button type="button" class="clear" part="clear" ?hidden=${!n} @click=${this.onClear}>
                ${normalize(this.clearLabel)}
              </button>
            </div>`
          : nothing
      }${
        this.roots.length
          ? html`<ul
              class="tree"
              part="tree"
              role="tree"
              aria-label=${normalize(this.label) || 'Tree'}
              aria-multiselectable=${this.checkboxes ? 'true' : nothing}
              @keydown=${this.onKeydown}
              @click=${this.onClick}
              @auxclick=${this.onAuxClick}
              @focusin=${this.onFocusIn}
            >
              ${this.items(this.roots, counts)}
            </ul>`
          : html`<p class="empty">${normalize(this.emptyLabel)}</p>`
      }
      <div class="visually-hidden" role="status">${this.said}</div>
      <span id="${this.uid}-link" hidden>${normalize(this.linkLabel)}</span>`;
  }

  private items(rs: Rec[], counts?: Map<string, number>): TemplateResult[] {
    const pad = rs.some((r) => this.isParent(r));
    return rs.map((r) => this.item(r, pad, counts));
  }

  private item(r: Rec, pad: boolean, counts?: Map<string, number>): TemplateResult {
    const k = r.key;
    const parent = this.isParent(r);
    const open = parent && this.open.has(r.id);
    const loading = this.loading.has(r.id);
    const err = this.errors.get(r.id);
    const inside = !open && counts?.get(r.id);
    const node = r.node;
    const badges = (node.badges ?? []).flatMap((b) => {
      const { label, tone } = typeof b === 'string' ? { label: b, tone: undefined } : (b ?? {});
      const text = normalize(label);
      return text
        ? [
            html`<span class="badge ${tone && TONES.has(tone) ? `badge--${tone}` : ''}" part="badge"
              >${text}</span
            > `,
          ]
        : [];
    });
    const detail = normalize(node.detail);
    const dates = normalize(node.dates);
    const describedBy = [err !== undefined ? `${k}-e` : '', r.href ? `${this.uid}-link` : '']
      .filter(Boolean)
      .join(' ');
    const content = html`${
        parent
          ? html`<span class="caret" part="caret" aria-hidden="true"></span>`
          : pad
            ? html`<span class="spacer"></span>`
            : nothing
      }${
        this.checkable(r)
          ? html`<span class="box" part="checkbox" aria-hidden="true"></span>`
          : nothing
      }<span class="body"
        ><span id="${k}-l"
          ><span class="name" part="label">${r.label}</span>${
            dates ? html` <span class="dates">${dates}</span>` : nothing
          }</span
        >
        <span class="meta" id="${k}-d"
          >${detail ? html`<span class="detail">${detail}</span> ` : nothing}${badges}${
            inside
              ? html`<span class="inside">${inside} ${normalize(this.selectedLabel)}</span>`
              : nothing
          }</span
        ></span
      >`;
    const common = {
      expanded: parent ? String(open) : undefined,
      checked: this.checkable(r) ? String(this.checked.has(r.id)) : undefined,
    };
    const row = r.href
      ? html`<a
          class="row"
          part="row"
          role="treeitem"
          id=${k}
          href=${r.href}
          tabindex="-1"
          aria-level=${r.level}
          aria-setsize=${r.size}
          aria-posinset=${r.pos}
          aria-expanded=${common.expanded ?? nothing}
          aria-checked=${common.checked ?? nothing}
          aria-busy=${loading ? 'true' : nothing}
          aria-current=${r.id === this.current ? 'true' : nothing}
          aria-owns=${open ? `${k}-g` : nothing}
          aria-labelledby="${k}-l ${k}-d"
          aria-describedby=${describedBy || nothing}
          >${content}</a
        >`
      : html`<div
          class="row"
          part="row"
          role="treeitem"
          id=${k}
          tabindex="-1"
          aria-level=${r.level}
          aria-setsize=${r.size}
          aria-posinset=${r.pos}
          aria-expanded=${common.expanded ?? nothing}
          aria-checked=${common.checked ?? nothing}
          aria-busy=${loading ? 'true' : nothing}
          aria-current=${r.id === this.current ? 'true' : nothing}
          aria-owns=${open ? `${k}-g` : nothing}
          aria-labelledby="${k}-l ${k}-d"
          aria-describedby=${describedBy || nothing}
        >
          ${content}
        </div>`;
    return html`<li role="none">
      ${row}${
        err !== undefined
          ? html`<span class="error" id="${k}-e"
              >${normalize(this.errorLabel)}${err ? ` ${err}` : ''}</span
            >`
          : nothing
      }${
        open
          ? html`<ul class="group" part="group" role="group" id="${k}-g">
              ${
                r.kids
                  ? this.items(r.kids, counts)
                  : html`<li role="none" class="msg" aria-hidden="true">
                      ${normalize(this.loadingLabel)}
                    </li>`
              }
            </ul>`
          : nothing
      }
    </li>`;
  }
}
