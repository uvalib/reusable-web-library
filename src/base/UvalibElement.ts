import { LitElement, css, type CSSResultGroup, type CSSResultOrNative } from 'lit';
import { property } from 'lit/decorators.js';
import { STYLED_LIGHT, installHiddenRule, installLightDomStyles } from './light-dom-styles.js';
import { listenForLinks, registerLinkOwner } from './navigate.js';

/**
 * Each component's own `color-scheme`: `light` unless the page opted in to dark mode (then
 * the root's `--uva-color-scheme`), so a host page's `color-scheme` never turns a component
 * dark, and native controls, scrollbars and light-dark() colours inside follow the chosen one.
 */
const hostColorScheme = css`
  :host {
    color-scheme: var(--uva-color-scheme, light);
  }
`;

/** Base class for all UVA Library components: optional light DOM, optional style opt-out. */
export class UvalibElement extends LitElement {
  /**
   * Whether the host gets the colour-scheme rule. Off for elements that wrap the site's own
   * content (`<site-page>`, `<site-style>`), which must keep inheriting the page's scheme.
   */
  protected static hostColorScheme = true;

  /**
   * Embedded mode (`<html data-uva-embedded>`): whether links in content given to the element
   * (slotted or light-DOM children) fire `uvalib-navigate` as its own links do. Off for elements
   * that wrap the page's own content (`<site-page>`, a dialog's body…): only their shadow root's
   * links count. See navigate.ts.
   */
  protected static childLinks = true;

  constructor() {
    super();
    registerLinkOwner(this, { childLinks: (this.constructor as typeof UvalibElement).childLinks });
  }

  /** Every component's styles start with the host colour-scheme rule (unless opted out). */
  protected static override finalizeStyles(styles?: CSSResultGroup): CSSResultOrNative[] {
    const own = super.finalizeStyles(styles);
    return own.length && this.hostColorScheme ? [hostColorScheme, ...own] : own;
  }

  static shadowRootOptions: ShadowRootInit = { ...LitElement.shadowRootOptions, mode: 'open' };

  @property({ type: Boolean, attribute: 'no-shadow-dom' }) noShadowDom = false;
  @property({ type: Boolean, attribute: 'no-style' }) noStyle = false;

  /** Fixed at the first createRenderRoot(); later attribute changes have no effect. */
  private _lightDom?: boolean;
  protected get lightDom(): boolean {
    return this._lightDom ?? false;
  }

  /**
   * Light DOM with styles (no `no-style`), fixed at the first connect like the render root.
   * Such a host carries `data-uvalib-styled-light`, which the component's shared light-DOM
   * sheet requires, so a `no-style` instance of the same tag in the same root stays unstyled.
   */
  private _styledLight?: boolean;
  protected get styledLight(): boolean {
    return this._styledLight ?? false;
  }

  protected override createRenderRoot(): HTMLElement | DocumentFragment {
    this._lightDom ??= this.hasAttribute('no-shadow-dom') || this.noShadowDom;
    if (this.lightDom) return this;
    const root = super.createRenderRoot() as ShadowRoot;
    if (this.noStyle) root.adoptedStyleSheets = [];
    return root;
  }

  override connectedCallback(): void {
    super.connectedCallback(); // creates the render root
    // Components with their own light render root (tabs, lightbox, slides) skip createRenderRoot.
    this._styledLight ??=
      (this._lightDom ?? (this.hasAttribute('no-shadow-dom') || this.noShadowDom)) &&
      !(this.hasAttribute('no-style') || this.noStyle);
    // Set or cleared every time: a clone carries the attribute of the element it copied.
    this.toggleAttribute(STYLED_LIGHT, this.styledLight);
    listenForLinks(this.ownerDocument); // adopted into another document
    const node = this.getRootNode();
    const root = node instanceof ShadowRoot || node instanceof Document ? node : undefined;
    // `hidden` hides the host in every mode, `no-style` included (see installHiddenRule).
    if (root) installHiddenRule(this.localName, root);
    if (this.lightDom && this.styledLight) this.installLightStyles(root);
  }

  /** Light mode: install `static styles` into `root`, scoped to the tag. Subclasses may override. */
  protected installLightStyles(root?: Document | ShadowRoot): void {
    installLightDomStyles(
      this.localName,
      (this.constructor as typeof LitElement).elementStyles as CSSResultGroup,
      { root, styled: true },
    );
  }
}
