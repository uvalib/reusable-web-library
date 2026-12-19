import { html, css } from 'lit';
import { property } from 'lit/decorators.js';
import { trackEvent } from '../../base/analytics.js';
import { UvalibElement } from '../../base/UvalibElement.js';
import { linkRoot, siteLink } from '../link.js';
import { accessible } from '../../styles/accessible.js';
import { facebookIcon, instagramIcon, fdlpLogo } from './icons.js';

type FooterLink = { label: string; path: string };

const USING: FooterLink[] = [
  { label: 'Search, borrow, request', path: '/services' },
  { label: 'Research & teaching', path: '/research-and-teaching' },
  { label: 'Library spaces', path: '/spaces' },
  { label: 'Equipment & technology', path: '/equipment-and-tech' },
  { label: 'Get help', path: '/help' },
];

const ABOUT: FooterLink[] = [
  { label: 'About UVA Library', path: '/about-uva-library' },
  { label: 'Jobs and fellowships', path: '/jobs/' },
  { label: 'Staff directory', path: '/staff/' },
  { label: 'Library policies', path: '/policies' },
  { label: 'Status dashboard', path: '/status' },
];

/**
 * UVA Library site footer: link columns, contact details and copyright.
 *
 * @tagname site-footer
 * @slot pre-footer - Optional content shown in a band above the footer links.
 * @fires uvalib-analytics-event - For `<site-analytics>`: a click on one of the footer's own links (not the pre-footer's), `['site-footer', 'link-click', '<Column>: <Link>']`, for example `Using the Library: Get help`; the phone and email links are `Contact us: Phone` and `Contact us: Email`, the social links `Social: Facebook` and `Social: Instagram`. Never a URL. Bubbles and is composed.
 * @csspart footer - The `<footer>` element.
 * @cssprop [--uva-brand-blue=#232d4b] - Main footer background (also the skip-link background in the shared accessibility sheet, which the footer does not render).
 * @cssprop [--uva-blue-alt-300=#bfe7f7] - Pre-footer band background.
 * @cssprop [--uva-blue-alt-darkest=#141e3c] - Copyright bar background.
 * @cssprop [--uva-brand-orange=#e57200] - Social icon hover colour and focus-visible outline. Footer link and text colours are fixed white.
 * @cssprop --uva-color-pre-footer-bg - Dark-mode role token: pre-footer band background (else `--uva-blue-alt-300`).
 * @cssprop --uva-color-pre-footer-text - Dark-mode role token: pre-footer band text (else inherited). The footer itself is the same in both schemes.
 */
export class SiteFooter extends UvalibElement {
  /**
   * Only the footer's own blocks follow the library's scheme (below): the pre-footer band
   * holds the site's content, which keeps the page's scheme.
   */
  protected static override hostColorScheme = false;
  @property({ type: String, attribute: 'root-link-domain' }) rootLinkDomain =
    'https://www.library.virginia.edu';

  static styles = [
    accessible, // focus rings on the dark background
    css`
      :host {
        display: block;
        width: 100%;
      }
      footer {
        display: flex;
        flex-direction: column;
        width: 100%;
      }
      .footer--pre {
        display: none;
        background-color: var(--uva-color-pre-footer-bg, var(--uva-blue-alt-300, #bfe7f7));
        /* No fallback: without dark mode the band inherits the page's text colour, as before. */
        color: var(--uva-color-pre-footer-text);
      }
      .footer--pre.has-content {
        display: block;
      }
      .footer--pre ::slotted([slot='pre-footer']),
      .footer--pre [slot='pre-footer'] {
        text-align: center;
        padding-top: 0.5rem;
        padding-bottom: 0.5rem;
      }
      .footer--main {
        background-color: var(--uva-brand-blue, #232d4b);
        color: #fff;
        /* Already dark: unchanged in dark mode, focus ring included. */
        --uva-color-focus: initial;
        color-scheme: var(--uva-color-scheme, light);
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        padding-top: 2rem;
      }
      /* Old layout: each column's content is centred within its 300px block. */
      .footer--main > .block {
        display: flex;
        justify-content: space-around;
        width: 300px;
        box-sizing: border-box;
      }
      .footer--main h2,
      .footer--main a,
      .footer--main address {
        color: #fff;
      }
      .footer--main ul {
        list-style-type: none;
        padding-left: 0;
      }
      /* Its own line height (as the page's base styles give it), so stacked links stay 24px
         apart (WCAG 2.2 target size) even on a page with line-height: normal. */
      .footer--main .block-content {
        line-height: 1.5;
      }
      .footer--main address {
        font-style: italic;
      }
      /* Old shared sheet sized every inline svg at 17px, nudged by the same offsets. */
      .footer--main svg,
      .footer--post svg {
        display: inline-block;
        width: 17px;
        height: 17px;
        position: relative;
        top: 4px;
        left: -5px;
      }
      .footer--main .social-media {
        display: flex;
      }
      .footer--main .social-media a {
        display: inline-block;
        height: 2rem;
        width: 2rem;
        margin-right: 1rem;
        fill: #fff;
      }
      .footer--main .social-media a:hover,
      .footer--main .social-media a:focus {
        fill: var(--uva-brand-orange, #e57200);
      }
      .footer--post {
        background-color: var(--uva-blue-alt-darkest, #141e3c);
        color: #fff;
        --uva-color-focus: initial;
        color-scheme: var(--uva-color-scheme, light);
        padding: 1rem 2rem;
      }
      .footer--post .post-footer {
        display: flex;
        justify-content: center;
        align-items: center;
        gap: 1.5rem;
        margin: 0 auto;
      }
      .footer--post p {
        margin: 0;
      }
      .footer--post a {
        display: inline-flex;
      }
      @media screen and (max-width: 767px) {
        .footer--main > .block {
          justify-content: flex-start;
          padding: 1rem;
        }
      }
    `,
  ];

  private get preFooter(): HTMLElement | null {
    return this.renderRoot.querySelector('.footer--pre');
  }

  private observer?: MutationObserver;

  /** Light DOM has no slots: move host children marked slot="pre-footer" into the wrapper. */
  private adoptPreFooterChildren(): void {
    const wrapper = this.preFooter;
    if (!wrapper) return;
    const moved = [...this.children].filter(
      (c) => c.getAttribute('slot') === 'pre-footer' && !wrapper.contains(c),
    );
    wrapper.append(...moved);
    if (moved.length) wrapper.classList.add('has-content');
  }

  constructor() {
    super();
    this.addEventListener('click', this.trackClick);
  }

  /** Analytics: which of the footer's own links, by column and label (never contact details). */
  private trackClick = (e: Event): void => {
    const a = e.composedPath().find((n): n is HTMLAnchorElement => n instanceof HTMLAnchorElement);
    if (!a || !this.renderRoot.contains(a) || a.closest('.footer--pre')) return;
    const href = a.getAttribute('href')!;
    const label = a.getAttribute('aria-label') ?? a.textContent!.trim();
    const name = href.startsWith('tel:')
      ? 'Contact us: Phone'
      : href.startsWith('mailto:')
        ? 'Contact us: Email'
        : a.closest('.social-media')
          ? `Social: ${label.replace('UVA Library on ', '')}`
          : `${a.closest('.block-content')?.querySelector('h2')?.textContent ?? 'Footer'}: ${label}`;
    trackEvent(this, ['site-footer', 'link-click', name]);
  };

  private observe(): void {
    this.observer ??= new MutationObserver(() => this.adoptPreFooterChildren());
    this.observer.observe(this, { childList: true });
  }

  protected override firstUpdated(): void {
    if (!this.lightDom) return;
    this.adoptPreFooterChildren();
    this.observe();
  }

  override connectedCallback(): void {
    super.connectedCallback();
    // Reconnect after a disconnect; the first connect starts observing in firstUpdated.
    if (this.lightDom && this.hasUpdated) this.observe();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.observer?.disconnect();
  }

  private onPreSlotChange(e: Event): void {
    const slot = e.target as HTMLSlotElement;
    // flatten: a forwarded <slot> with nothing assigned must not count as content.
    const has = slot.assignedElements({ flatten: true }).length > 0;
    this.preFooter?.classList.toggle('has-content', has);
  }

  private links(links: FooterLink[]) {
    return html`<ul>
      ${links.map((l) => html`<li><a href=${siteLink(this.root, l.path)}>${l.label}</a></li>`)}
    </ul>`;
  }

  /** `root-link-domain`, or the library site when it is not an http(s) URL or a path (with a warning). */
  private get root(): string {
    return linkRoot(this, this.rootLinkDomain);
  }

  protected override render() {
    const root = this.root;
    return html`
      <footer part="footer">
        <div class="footer--pre">
          ${this.lightDom ? null : html`<slot name="pre-footer" @slotchange=${this.onPreSlotChange}></slot>`}
        </div>
        <div class="footer--main">
          <div class="block">
            <div class="block-content">
              <h2>Using the Library</h2>
              ${this.links(USING)}
            </div>
          </div>
          <div class="block">
            <div class="block-content">
              <h2>About</h2>
              ${this.links(ABOUT)}
            </div>
          </div>
          <div class="block">
            <div class="block-content">
              <h2>Contact us</h2>
              <address>
                <a href="tel:+14349243021">(434) 924-3021</a><br />
                <a href="mailto:library@virginia.edu">library@virginia.edu</a><br />
                UVA Shannon Library<br />
                P.O. Box 400113<br />
                160 McCormick Road<br />
                Charlottesville, VA 22904
              </address>
              <ul>
                <li><a href=${siteLink(root, '/askalibrarian')}>Ask a Librarian</a></li>
                <li><a href=${siteLink(root, '/site-feedback')}>Site feedback</a></li>
              </ul>
              <ul class="social-media">
                <li>
                  <a
                    href="https://www.facebook.com/UVALibrary/"
                    aria-label="UVA Library on Facebook"
                    >${facebookIcon}</a
                  >
                </li>
                <li>
                  <a href="https://instagram.com/uvalibrary" aria-label="UVA Library on Instagram"
                    >${instagramIcon}</a
                  >
                </li>
              </ul>
            </div>
          </div>
        </div>
        <div class="footer--post">
          <div class="post-footer">
            <p>
              Copyright ${new Date().getFullYear()} by the Rector and Visitors of the University of
              Virginia
            </p>
            <a
              href="https://guides.lib.virginia.edu/findinggovinfo"
              aria-label="Federal Depository Library Program"
              >${fdlpLogo}</a
            >
          </div>
        </div>
      </footer>
    `;
  }
}
