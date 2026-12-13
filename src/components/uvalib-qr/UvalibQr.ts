import { css, html, nothing, svg, unsafeCSS, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { correction, generate } from 'lean-qr/nano';
import { toSvgPath } from 'lean-qr/extras/svg';
import { trackEvent } from '../../base/analytics.js';
import { installLightDomStyles } from '../../base/light-dom-styles.js';
import { UvalibElement } from '../../base/UvalibElement.js';
import { isEmbedded } from '../../base/navigate.js';

const TAG = 'uvalib-qr';
const SVG_NS = 'http://www.w3.org/2000/svg';

/** UVA navy, the default module colour (13.1:1 on white). */
const NAVY = '#232d4b';
const WHITE = '#ffffff';
const BLACK = '#000000';

/** Error-correction levels: the share of the symbol that can be lost and still read. */
export type QrErrorCorrection = 'L' | 'M' | 'Q' | 'H';
const LEVELS: readonly QrErrorCorrection[] = ['L', 'M', 'Q', 'H'];

/** Default `logo-size`: the cleared centre's side, in % of the symbol's side. */
export const QR_LOGO_SIZE = 20;
/**
 * The cleared centre may cover at most this share of the symbol's area (with level H): 10%, about
 * 31% of the side. 20% did not decode at every size in testing (version 13 failed from 11%).
 */
export const QR_LOGO_MAX_AREA = 0.1;

/** Schemes the visible link may point to; anything else (`javascript:`, `data:`, …) is text. */
const SAFE_SCHEMES = new Set(['http:', 'https:', 'mailto:', 'tel:']);

const squash = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();

/** The encoded symbol: its module grid (without the quiet zone) and how it was made. */
export interface QrCode {
  /** Modules per side (21 for version 1, up to 177). */
  readonly size: number;
  /** The error-correction level used (H whenever there is a logo). */
  readonly level: QrErrorCorrection;
  /** Whether the module at column `x`, row `y` is dark, as encoded (before any logo). */
  get(x: number, y: number): boolean;
  /** The square of modules cleared for the logo, in module units, if there is one. */
  readonly clear: { readonly x: number; readonly y: number; readonly size: number } | null;
}

/** `https://www.example.org/a/b/?q#h` → `example.org/a/b`; null when `value` is not such a URL. */
export function shortUrl(value: string): string | null {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol === 'mailto:' || url.protocol === 'tel:') return url.pathname || null;
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  const host = url.hostname.replace(/^www\./, '');
  const path = decodeURI(url.pathname).replace(/\/+$/, '');
  return host + path;
}

/** A rounded square, in module units: `M` … `z`, clockwise. */
const rounded = (x: number, y: number, s: number, r: number): string => {
  const e = s - 2 * r;
  const arc = (dx: number, dy: number) => `a${r} ${r} 0 0 1 ${dx} ${dy}`;
  return `M${x + r} ${y}h${e}${arc(r, r)}v${e}${arc(-r, r)}h${-e}${arc(-r, -r)}v${-e}${arc(r, -r)}z`;
};

/** The three finder patterns ("eyes") with rounded corners: a ring, then the centre square. */
const roundedEyes = (n: number): string =>
  [
    [0, 0],
    [n - 7, 0],
    [0, n - 7],
  ]
    .map(
      ([x, y]) =>
        rounded(x!, y!, 7, 2) + rounded(x! + 1, y! + 1, 5, 1) + rounded(x! + 2, y! + 2, 3, 1),
    )
    .join('');

const inEye = (n: number, x: number, y: number) =>
  (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);

/** The modules as one path (even-odd fill), with rounded eyes unless `plain`. */
export function qrPath(code: QrCode, plain: boolean): string {
  const n = code.size;
  const c = code.clear;
  const inClear = (x: number, y: number) =>
    !!c && x >= c.x && x < c.x + c.size && y >= c.y && y < c.y + c.size;
  const modules = toSvgPath({
    size: n,
    get: (x, y) =>
      x >= 0 &&
      y >= 0 &&
      x < n &&
      y < n &&
      !inClear(x, y) &&
      (plain || !inEye(n, x, y)) &&
      code.get(x, y),
  });
  return plain ? modules : modules + roundedEyes(n);
}

/**
 * The side of the cleared centre, in modules: odd (so it is centred), about `percent` of the
 * side, and never more than `QR_LOGO_MAX_AREA` of the symbol's area.
 */
export function clearSide(n: number, percent: number): { side: number; limited: boolean } {
  let s = Math.max(1, Math.round((n * percent) / 100));
  if (s % 2 === 0) s += 1;
  while (s > 1 && s * s > QR_LOGO_MAX_AREA * n * n) s -= 2;
  return { side: s, limited: percent > 100 * Math.sqrt(QR_LOGO_MAX_AREA) };
}

/** An address that may wrap after each slash and dot (a long one under a small code). */
const breakable = (text: string) =>
  text.split(/(?<=[/.])/).map((part, i) => (i ? html`<wbr />${part}` : part));

const esc = (s: string) =>
  s.replace(
    /[&<>"]/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch] ?? ch,
  );

/**
 * Kept with `no-style`: the element is a block as wide as `--uvalib-qr-size` (at most its
 * container), the code a square that fills it, and the white tile. The code's own colours are
 * presentation attributes on the SVG, so it still reads without any style.
 */
const structuralRules = (host: string) => `
  ${host} {
    display: block;
    inline-size: var(--uvalib-qr-size, 10rem);
    max-inline-size: 100%;
  }
  ${host} .qr-tile { box-sizing: border-box; aspect-ratio: 1; background: #fff; }
  ${host} .qr-svg { display: block; inline-size: 100%; block-size: 100%; }
`;
const shadowStructure = unsafeCSS(structuralRules(':host'));

const LINK = unsafeCSS('var(--uva-color-link, var(--uva-brand-blue, #232d4b))');
const LINK_HOVER = unsafeCSS('var(--uva-color-link-hover, var(--uva-blue-alt-A, #005679))');
const FOCUS = unsafeCSS('var(--uva-color-focus, var(--uva-brand-orange, #e57200))');

/**
 * A QR code for a link (an event's page on a slide or a poster), styled for UVA Library:
 * modules in UVA navy on a white tile, the three "eyes" with rounded corners, and a thin orange
 * frame around the tile that carries no part of the code. `variant="plain"` is a square black
 * code with no frame, for the oldest scanners.
 *
 * It is an inline `<svg role="img">` whose `<title>` names it (`label`, else "QR code for
 * example.org/path"), crisp at any size and in print. The code stays dark on its white tile in
 * dark mode and in forced colors (scanners need that), and the quiet zone (`quiet-zone`, 4
 * modules) is part of the tile. The image is not a link; `show-link` (or `link-label`) adds the
 * address as a real link under it, for people who cannot scan.
 *
 * No logo is drawn by default (the University's marks may not be cut apart or boxed). A site
 * with approved artwork gives `logo-src` (and `logo-alt`): the modules under the centre are
 * cleared (`logo-size`, 20% of the side; at most 10% of the area), and level H is used.
 *
 * A value that cannot be encoded (empty, or too long) shows "QR code unavailable" in the tile,
 * with a console warning.
 *
 * @tagname uvalib-qr
 * @fires uvalib-analytics-event - For `<site-analytics>`: `['uvalib-qr', 'link-click']` when the visible link is followed (never the URL). Bubbles and is composed.
 * @csspart tile - The white tile (the code and its quiet zone), with the frame.
 * @csspart svg - The code's `<svg>`.
 * @csspart link - The visible link under the code (`show-link`).
 * @csspart fallback - The "QR code unavailable" text.
 * @cssprop [--uvalib-qr-size=10rem] - The tile's width and height (the `size` attribute sets it). At most the container's width.
 * @cssprop [--uvalib-qr-color=#232d4b] - The modules (else `--uva-brand-blue`). Keep it dark: at least 7:1 on white.
 * @cssprop [--uvalib-qr-frame=#e57200] - The frame (else `--uva-brand-orange`). It is decoration: never needed to scan.
 * @cssprop --uva-color-link - Dark-mode role token: the visible link (else `--uva-brand-blue`).
 * @cssprop --uvalib-qr-link - The visible link's colour, over `--uva-color-link` (slides.css sets it to the slide's link colour).
 * @cssprop [--uvalib-qr-link-size=0.875rem] - The visible link's text size (slides.css: 0.75em, so it scales with the slide).
 * @cssprop --uvalib-qr-link-width - A width for the visible link when it may be wider than the tile (slides.css: 24em).
 * @cssprop [--uvalib-qr-link-align=center] - `center` (under the code) or `start` (from the code's start edge, running to the end side; slides.css sets `start`, as slide content starts at the left).
 * @cssprop --uva-color-focus - Dark-mode role token: focus ring (else `--uva-brand-orange`).
 */
export class UvalibQr extends UvalibElement {
  static styles = [
    shadowStructure,
    css`
      .qr-tile {
        overflow: hidden;
        border: 3px solid var(--uvalib-qr-frame, var(--uva-brand-orange, #e57200));
        border-radius: 8px;
        /* The code is an image: it keeps its colours in forced colors (dark on light). */
        forced-color-adjust: none;
      }
      :host([variant='plain']) .qr-tile {
        border: 0;
        border-radius: 0;
      }
      .qr-modules {
        fill: var(--uvalib-qr-color, var(--uva-brand-blue, #232d4b));
      }
      :host([variant='plain']) .qr-modules {
        fill: #000;
      }
      .qr-tile.invalid {
        display: grid;
        place-items: center;
        padding: 0.5rem;
        border: 2px dashed #6b7280;
        border-radius: 8px;
        color: #2b2b2b;
        font-size: 0.875rem;
        line-height: 1.4;
        text-align: center;
      }
      .qr-fallback {
        margin: 0;
      }
      /* The address may run wider than a small tile (--uvalib-qr-link-width), centred under it
         (the default) or from the tile's start edge (--uvalib-qr-link-align: start), so it
         lines up with content that starts at the left, as on a slide (issues #63, #64). */
      :host {
        display: flex;
        flex-direction: column;
        align-items: stretch;
      }
      .qr-link {
        align-self: var(--uvalib-qr-link-align, center);
        inline-size: var(--uvalib-qr-link-width, auto);
        max-inline-size: var(--uvalib-qr-link-width, 100%);
        margin: 0.5rem 0 0;
        font-size: var(--uvalib-qr-link-size, 0.875rem);
        line-height: 1.7;
        text-align: var(--uvalib-qr-link-align, center);
        overflow-wrap: break-word;
      }
      .qr-link a {
        color: var(--uvalib-qr-link, ${LINK});
        text-decoration: underline;
        text-underline-offset: 0.15em;
      }
      .qr-link a:hover {
        color: var(--uvalib-qr-link, ${LINK_HOVER});
        text-decoration-thickness: 2px;
      }
      .qr-link a:focus-visible {
        outline: 3px solid ${FOCUS};
        outline-offset: 2px;
        border-radius: 2px;
      }
      @media (forced-colors: active) {
        .qr-tile {
          /* Kept as an image, but outlined so the tile's edge shows on any theme. */
          outline: 2px solid CanvasText;
        }
        .qr-tile.invalid {
          forced-color-adjust: auto;
          border-color: CanvasText;
        }
        .qr-link a {
          color: LinkText;
        }
      }
      @media print {
        .qr-tile {
          border-color: transparent;
          print-color-adjust: exact;
        }
        .qr-link a {
          color: #000;
        }
      }
    `,
  ];

  /** The text encoded: usually a URL (required). */
  @property({ type: String }) value = '';

  /** The code's accessible name (default "QR code for example.org/path"). */
  @property({ type: String }) label = '';

  /** The tile's width and height: a number of pixels, or a CSS length (default 10rem). */
  @property({ type: String }) size = '';

  /** `L`, `M`, `Q` or `H` (default `M`; always `H` with a logo). */
  @property({ type: String, attribute: 'error-correction' }) errorCorrection = '';

  /** White modules around the code: 4 is the standard minimum (0 to 16). */
  @property({ type: Number, attribute: 'quiet-zone' }) quietZone = 4;

  /** `plain`: square black modules, no frame, for maximum compatibility. Default: branded. */
  @property({ type: String, reflect: true }) variant = '';

  /** Show the address as a link under the code (http, https, mailto and tel only). */
  @property({ type: Boolean, attribute: 'show-link' }) showLink = false;

  /** The visible link's text (default the address without its scheme); implies `show-link`. */
  @property({ type: String, attribute: 'link-label' }) linkLabel = '';

  /** Approved logo artwork for the centre (an image URL). Off by default. */
  @property({ type: String, attribute: 'logo-src' }) logoSrc = '';

  /** The logo's text alternative, added to the code's name; empty means decorative. */
  @property({ type: String, attribute: 'logo-alt' }) logoAlt = '';

  /** The cleared centre's side, in % of the symbol's side (default 20; at most about 31). */
  @property({ type: Number, attribute: 'logo-size' }) logoSize = QR_LOGO_SIZE;

  private _code: QrCode | null = null;
  private _path = '';
  private warned = new Set<string>();

  /** The encoded symbol, or null when the value could not be encoded. */
  get code(): QrCode | null {
    return this._code;
  }

  private warn(message: string): void {
    if (this.warned.has(message)) return;
    this.warned.add(message);
    console.warn(`${TAG}: ${message}`);
  }

  private get hasLogo(): boolean {
    return !!squash(this.logoSrc);
  }

  private get quiet(): number {
    const q = Math.round(Number(this.quietZone));
    return Number.isFinite(q) ? Math.min(16, Math.max(0, q)) : 4;
  }

  private get plain(): boolean {
    return this.variant === 'plain';
  }

  private level(): QrErrorCorrection {
    if (this.hasLogo) return 'H';
    const asked = squash(this.errorCorrection).toUpperCase();
    if (!asked) return 'M';
    if ((LEVELS as readonly string[]).includes(asked)) return asked as QrErrorCorrection;
    this.warn(`error-correction="${this.errorCorrection}" is not L, M, Q or H; using M.`);
    return 'M';
  }

  private encode(): void {
    this._code = null;
    this._path = '';
    const value = this.value ?? '';
    if (!value) {
      this.warn('no value to encode.');
      return;
    }
    const level = this.level();
    let bitmap: { size: number; get(x: number, y: number): boolean };
    try {
      bitmap = generate(value, { minCorrectionLevel: correction[level] });
    } catch {
      this.warn(`the value (${value.length} characters) is too long for a QR code.`);
      return;
    }
    const n = bitmap.size;
    let clear: QrCode['clear'] = null;
    if (this.hasLogo) {
      const asked = Number(this.logoSize);
      const percent = Number.isFinite(asked) && asked > 0 ? asked : QR_LOGO_SIZE;
      const { side, limited } = clearSide(n, percent);
      if (limited)
        this.warn(
          `logo-size="${this.logoSize}" is too big to scan reliably; the logo is limited to ${Math.round((100 * side) / n)}% of the side.`,
        );
      const at = (n - side) / 2;
      clear = { x: at, y: at, size: side };
    }
    this._code = { size: n, level, get: (x, y) => bitmap.get(x, y), clear };
    this._path = qrPath(this._code, this.plain);
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    if (
      changed.has('value') ||
      changed.has('errorCorrection') ||
      changed.has('logoSrc') ||
      changed.has('logoSize') ||
      changed.has('variant') ||
      !this.hasUpdated
    )
      this.encode();
    if (changed.has('size')) this.applySize();
  }

  /** `size` sets `--uvalib-qr-size` on the element (a number is pixels). */
  private applySize(): void {
    const raw = squash(this.size);
    const length = /^\d+(\.\d+)?$/.test(raw) ? `${raw}px` : raw;
    const valid = !!raw && CSS.supports('width', length);
    if (raw && !valid) this.warn(`size="${this.size}" is not a number of pixels or a CSS length.`);
    // The page's own inline --uvalib-qr-size is kept, and put back when `size` goes.
    if (valid) {
      this.ownSize ??= this.style.getPropertyValue('--uvalib-qr-size');
      this.style.setProperty('--uvalib-qr-size', length);
    } else if (this.ownSize !== undefined) {
      if (this.ownSize) this.style.setProperty('--uvalib-qr-size', this.ownSize);
      else this.style.removeProperty('--uvalib-qr-size');
      this.ownSize = undefined;
    }
  }

  /** The page's inline `--uvalib-qr-size` from before `size` set it ('' for none). */
  private ownSize?: string;

  override createRenderRoot(): HTMLElement | DocumentFragment {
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

  /** The visible address, or null when `value` is not a URL. */
  private get short(): string | null {
    return shortUrl(squash(this.value));
  }

  /** The code's accessible name, as the `<title>` gives it. */
  get accessibleName(): string {
    const own = squash(this.label);
    let name = own;
    if (!name) {
      const short = this.short;
      const text = squash(this.value);
      name = short
        ? `QR code for ${short}`
        : text.length <= 60
          ? `QR code for “${text}”`
          : `QR code for “${text.slice(0, 57)}…”`;
    }
    const alt = squash(this.logoAlt);
    return this.hasLogo && alt ? `${name} (${alt})` : name;
  }

  /** The href of the visible link, if the value is a URL with a safe scheme. */
  private get href(): string | null {
    const value = squash(this.value);
    try {
      return SAFE_SCHEMES.has(new URL(value).protocol) ? value : null;
    } catch {
      return null;
    }
  }

  private readonly onLinkClick = (): void => {
    trackEvent(this, [TAG, 'link-click']);
  };

  /** The colours the code is drawn in now (resolved from the page's styles). */
  private colors(): { on: string; off: string } {
    const path = (this.renderRoot as ParentNode).querySelector?.('.qr-modules');
    const fill = path ? getComputedStyle(path).fill : '';
    const on =
      fill && fill !== 'none' && !fill.startsWith('url') ? fill : this.plain ? BLACK : NAVY;
    return { on, off: WHITE };
  }

  /**
   * The code as a standalone SVG document (for a poster or a print shop): the modules in the
   * colour they are drawn in, on white, with the quiet zone and the logo (by its URL), at
   * `scale` pixels per module (default 10). The frame is the page's and is not included.
   * Empty when the value could not be encoded.
   */
  toSvgString({ scale = 10 }: { scale?: number } = {}): string {
    const code = this._code;
    if (!code) return '';
    const q = this.quiet;
    const side = code.size + 2 * q;
    const px = side * (scale > 0 ? scale : 10);
    const { on, off } = this.colors();
    return (
      `<svg xmlns="${SVG_NS}" viewBox="${-q} ${-q} ${side} ${side}" width="${px}" height="${px}" role="img">` +
      `<title>${esc(this.accessibleName)}</title>` +
      `<rect x="${-q}" y="${-q}" width="${side}" height="${side}" fill="${esc(off)}"/>` +
      `<path fill="${esc(on)}" fill-rule="evenodd" d="${this._path}"/>` +
      this.logoMarkup() +
      `</svg>`
    );
  }

  /** `toSvgString()` as a `data:image/svg+xml` URL. Empty when the value could not be encoded. */
  toDataURL(options?: { scale?: number }): string {
    const source = this.toSvgString(options);
    return source ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}` : '';
  }

  /**
   * Save `toSvgString()` as a file (default `qr-code.svg`). Call it from a visitor's click. In
   * an embedded view (`<html data-uva-embedded>`, whose sandbox blocks downloads) the link it
   * clicks is a base64 `data:` URL inside the element, so it fires `uvalib-navigate` with
   * `download` set and `source: 'uvalib-qr'`: the App passes it to its host's `downloadFile`.
   */
  download(filename = 'qr-code.svg'): void {
    const source = this.toSvgString();
    if (!source) return;
    const doc = this.ownerDocument;
    const embedded = isEmbedded(doc);
    let bytes = '';
    if (embedded) for (const b of new TextEncoder().encode(source)) bytes += String.fromCharCode(b);
    const url = embedded
      ? `data:image/svg+xml;base64,${btoa(bytes)}`
      : URL.createObjectURL(new Blob([source], { type: 'image/svg+xml' }));
    const a = doc.createElement('a');
    a.href = url;
    a.download = filename;
    a.hidden = true;
    (embedded ? this.renderRoot : doc.body).append(a);
    a.click();
    a.remove();
    if (!embedded) setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  private logoBox(): { x: number; y: number; size: number } | null {
    const c = this._code?.clear;
    // Half a module of clear space inside the cleared square.
    return c && this.hasLogo ? { x: c.x + 0.5, y: c.y + 0.5, size: c.size - 1 } : null;
  }

  private logoMarkup(): string {
    const box = this.logoBox();
    if (!box) return '';
    return `<image href="${esc(squash(this.logoSrc))}" x="${box.x}" y="${box.y}" width="${box.size}" height="${box.size}" preserveAspectRatio="xMidYMid meet"/>`;
  }

  protected override render() {
    const code = this._code;
    const href = this.href;
    const wantsLink = this.showLink || !!squash(this.linkLabel);
    const link =
      wantsLink && href
        ? html`<p class="qr-link">
            <a href=${href} part="link" @click=${this.onLinkClick}
              >${squash(this.linkLabel) || breakable(this.short || href)}</a
            >
          </p>`
        : nothing;
    if (!code)
      return html`<div class="qr-tile invalid" part="tile">
          <p class="qr-fallback" part="fallback">QR code unavailable</p>
        </div>
        ${link}`;
    const q = this.quiet;
    const side = code.size + 2 * q;
    const box = this.logoBox();
    const plain = this.plain;
    return html`<div class="qr-tile" part="tile">
        <svg
          class="qr-svg"
          part="svg"
          role="img"
          viewBox="${-q} ${-q} ${side} ${side}"
          width="100%"
          height="100%"
          preserveAspectRatio="xMidYMid meet"
        >
          <title>${this.accessibleName}</title>
          ${svg`<rect x=${-q} y=${-q} width=${side} height=${side} fill=${WHITE} />
          <path class="qr-modules" fill=${plain ? BLACK : NAVY} fill-rule="evenodd" d=${this._path} />
          ${
            box
              ? svg`<image href=${squash(this.logoSrc)} x=${box.x} y=${box.y} width=${box.size} height=${box.size} preserveAspectRatio="xMidYMid meet" />`
              : nothing
          }`}
        </svg>
      </div>
      ${link}`;
  }
}
