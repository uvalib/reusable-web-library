import { expect, fixture, nextFrame, waitUntil } from '@open-wc/testing';
import { css } from 'lit';
import { installLightDomStyles } from '../src/base.js';
import '../src/components/uvalib-card/uvalib-card.js';
import '../src/components/uvalib-breadcrumbs/uvalib-breadcrumbs.js';
import '../src/components/uvalib-tag-list/uvalib-tag-list.js';
import '../src/components/uvalib-pager/uvalib-pager.js';
import '../src/components/uvalib-tabs/uvalib-tabs.js';
import '../src/components/uvalib-lightbox/uvalib-lightbox.js';
import '../src/components/uvalib-slides/uvalib-slides.js';
import '../src/components/uvalib-copy/uvalib-copy.js';
import '../src/components/uvalib-qr/uvalib-qr.js';
import '../src/components/uvalib-image-regions/uvalib-image-regions.js';
import '../src/components/library-weekly-hours/library-weekly-hours.js';
import '../src/components/site-hours-section/site-hours-section.js';
import '../src/components/site-style/site-style.js';
import '../src/components/site-page/site-page.js';
import type { UvalibCard } from '../src/components/uvalib-card/UvalibCard.js';
import type { LitElement } from 'lit';
import { resetHours, setClock, settled } from './helpers/hours.js';

/*
 * #117: a `no-style` light-DOM instance stays unstyled next to a styled light-DOM instance
 * of the same tag (the shared sheet matches only hosts marked `data-uvalib-styled-light`).
 * #119: the shared sheet is re-adopted on reconnect after the root's list was replaced.
 */

const MARK = 'data-uvalib-styled-light';
const LIST = `<ol><li data-xywh="percent:10,20,30,40">One</li><li data-xywh="percent:50,50,20,20">Two</li></ol>`;
const IMG = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

/** Decorative and structural properties of every element of an instance, host first. */
const PROPS = [
  'border-top-width',
  'border-top-style',
  'border-top-left-radius',
  'background-color',
  'color',
  'font-weight',
  'font-size',
  'padding-top',
  'padding-left',
  'margin-top',
  'box-shadow',
  'text-decoration-line',
  'display',
  'position',
] as const;
const snap = (host: Element) =>
  [host, ...host.querySelectorAll('*')].map((e) => {
    const cs = getComputedStyle(e);
    return `${e.localName}.${e.getAttribute('class') ?? ''}|${PROPS.map((p) => cs.getPropertyValue(p)).join('|')}`;
  });

const border = (card: ParentNode) => getComputedStyle(card.querySelector('.card')!).borderTopWidth;

async function add<T extends Element = LitElement>(parent: ParentNode, markup: string): Promise<T> {
  const tpl = document.createElement('template');
  tpl.innerHTML = markup;
  const el = tpl.content.firstElementChild as T;
  parent.appendChild(el);
  await (el as unknown as LitElement).updateComplete;
  await nextFrame();
  return el;
}

const cardHtml = (attrs: string) =>
  `<uvalib-card ${attrs}><h3 slot="heading">T</h3><p>Body</p></uvalib-card>`;

/** A fresh shadow root (its own installed sheets), in a div appended to the body. */
function shadowRoot(): { root: ShadowRoot; done: () => void } {
  const div = document.createElement('div');
  document.body.append(div);
  return { root: div.attachShadow({ mode: 'open' }), done: () => div.remove() };
}

const CASES: Array<[string, string, string]> = [
  ['uvalib-card', '<h3 slot="heading">T</h3><p>Body</p>', ''],
  [
    'uvalib-breadcrumbs',
    '<a href="/">Home</a><a href="research">Research</a><span>Writing</span>',
    '',
  ],
  ['uvalib-tag-list', '<a href="/s?q=a">Rotunda</a><span>Lawn</span>', 'label="Subjects"'],
  ['uvalib-pager', '', 'prev-href="#p" prev-label="Preface" next-href="#n" next-label="Next"'],
  [
    'uvalib-tabs',
    '<section data-tab="Events" id="events"><p>Events</p></section><section data-tab="News" id="news"><p>News</p></section>',
    '',
  ],
  ['uvalib-lightbox', `<a href="${IMG}"><img alt="One" src="${IMG}"></a>`, ''],
  [
    'uvalib-slides',
    '<section id="title" class="uvalib-slide--title"><h1>Deck</h1></section><section><h2>Two</h2></section>',
    '',
  ],
  ['uvalib-copy', 'ABC-123', 'label="Call number"'],
  ['uvalib-qr', '', 'value="https://www.library.virginia.edu/" show-link'],
];

describe('#117 no-style light DOM next to styled light DOM', () => {
  it('confines the unlayered navigation focus ring to styled instances', async () => {
    const { root, done } = shadowRoot();
    try {
      const plain = await add(root, '<site-main-nav no-shadow-dom no-style></site-main-nav>');
      const styled = await add(root, '<site-main-nav no-shadow-dom></site-main-nav>');
      // Check the unlayered selectors independently of the browser's current input modality.
      const rules = root.adoptedStyleSheets
        .flatMap((sheet) => [...sheet.cssRules])
        .filter(
          (rule): rule is CSSStyleRule =>
            rule instanceof CSSStyleRule && rule.selectorText.includes('.toggle:focus-visible'),
        );
      expect(rules.length).to.be.greaterThan(0);
      for (const rule of rules) {
        const selector = rule.selectorText.replaceAll(':focus-visible', '');
        expect(styled.querySelector('.toggle')!.matches(selector)).to.equal(true);
        expect(plain.querySelector('.toggle')!.matches(selector)).to.equal(false);
      }
    } finally {
      done();
    }
  });

  it('card in the document (the issue’s case): connect, add styled, remove styled', async () => {
    const wrap = await fixture<HTMLElement>('<div></div>');
    const plain = await add<UvalibCard>(wrap, cardHtml('no-shadow-dom no-style'));
    const shadowPlain = await add<UvalibCard>(wrap, cardHtml('no-style'));
    expect(border(plain)).to.equal('0px');
    const styled = await add<UvalibCard>(wrap, cardHtml('no-shadow-dom'));
    expect(border(styled)).to.equal('1px');
    expect(border(plain)).to.equal('0px');
    expect(border(shadowPlain.shadowRoot!)).to.equal('0px');
    styled.remove();
    expect(border(plain)).to.equal('0px');
    expect(plain.hasAttribute(MARK)).to.equal(false);
    expect(shadowPlain.hasAttribute(MARK)).to.equal(false);
  });

  for (const [tag, inner, attrs] of CASES) {
    it(`${tag}: both connection orders, removal and reconnect, in a shadow root`, async () => {
      const markup = (mode: string) => `<${tag} ${attrs} ${mode}>${inner}</${tag}>`;
      // Unstyled first.
      const a = shadowRoot();
      try {
        const plain = await add(a.root, markup('no-shadow-dom no-style'));
        const alone = snap(plain);
        const styled = await add(a.root, markup('no-shadow-dom'));
        expect(styled.hasAttribute(MARK), 'marker').to.equal(true);
        expect(plain.hasAttribute(MARK)).to.equal(false);
        expect(snap(plain), 'with a styled sibling').to.deep.equal(alone);
        const parts = (e: Element) =>
          [...e.querySelectorAll('[part]')].map((n) => n.getAttribute('part'));
        expect(parts(plain), 'parts').to.deep.equal(parts(styled));
        expect(snap(styled), 'the styled one is styled').to.not.deep.equal(alone);
        styled.remove();
        expect(snap(plain), 'styled sibling removed').to.deep.equal(alone);
        plain.remove();
        a.root.append(styled, plain);
        await nextFrame();
        expect(snap(plain), 'both reconnected').to.deep.equal(alone);
        expect(styled.hasAttribute(MARK)).to.equal(true);
        // Styled first, in a fresh root.
        const b = shadowRoot();
        try {
          await add(b.root, markup('no-shadow-dom'));
          const late = await add(b.root, markup('no-shadow-dom no-style'));
          expect(snap(late), 'styled connected first').to.deep.equal(alone);
        } finally {
          b.done();
        }
      } finally {
        a.done();
      }
    });
  }

  it('property-only setup marks and styles the same as attributes', async () => {
    const wrap = await fixture<HTMLElement>('<div></div>');
    const styled = document.createElement('uvalib-card') as UvalibCard;
    styled.noShadowDom = true;
    styled.innerHTML = '<h3 slot="heading">S</h3>';
    const plain = document.createElement('uvalib-card') as UvalibCard;
    plain.noShadowDom = true;
    plain.noStyle = true;
    plain.innerHTML = '<h3 slot="heading">P</h3>';
    wrap.append(styled, plain);
    await Promise.all([styled.updateComplete, plain.updateComplete]);
    expect(styled.hasAttribute('no-shadow-dom')).to.equal(false);
    expect(styled.hasAttribute(MARK)).to.equal(true);
    expect(plain.hasAttribute(MARK)).to.equal(false);
    expect(border(styled)).to.equal('1px');
    expect(border(plain)).to.equal('0px');
  });

  it('the marker follows the mode fixed at the first connect; a copied marker is cleared', async () => {
    const wrap = await fixture<HTMLElement>('<div></div>');
    const styled = await add<UvalibCard>(wrap, cardHtml('no-shadow-dom'));
    const plain = await add<UvalibCard>(wrap, cardHtml(`no-shadow-dom no-style ${MARK}`));
    expect(plain.hasAttribute(MARK), 'copied marker removed').to.equal(false);
    expect(border(plain)).to.equal('0px');
    // Later changes keep the first-connect mode, as the render root does.
    styled.setAttribute('no-style', '');
    plain.removeAttribute('no-style');
    styled.remove();
    plain.remove();
    wrap.append(styled, plain);
    await Promise.all([styled.updateComplete, plain.updateComplete]);
    expect(border(styled)).to.equal('1px');
    expect(border(plain)).to.equal('0px');
    // A page that strips the marker gets it back at the next connect.
    styled.removeAttribute(MARK);
    expect(border(styled)).to.equal('0px');
    styled.remove();
    wrap.append(styled);
    expect(styled.hasAttribute(MARK)).to.equal(true);
    expect(border(styled)).to.equal('1px');
  });

  it('nested instances: an outer card’s rules stop at an inner card of the other mode', async () => {
    const wrap = await fixture<HTMLElement>('<div></div>');
    const outer = await add<UvalibCard>(
      wrap,
      `<uvalib-card no-shadow-dom><h3 slot="heading">Outer</h3>
        <div><uvalib-card no-shadow-dom no-style><h4 slot="heading">Inner</h4></uvalib-card></div>
      </uvalib-card>`,
    );
    const inner = outer.querySelector<UvalibCard>('uvalib-card')!;
    await inner.updateComplete;
    expect(border(outer)).to.equal('1px');
    expect(border(inner)).to.equal('0px');
    const title = inner.querySelector('.title-link, .title')!;
    expect(getComputedStyle(title).color).to.equal(
      getComputedStyle(inner.querySelector('.card')!).color,
    );

    const outer2 = await add<UvalibCard>(
      wrap,
      `<uvalib-card no-shadow-dom no-style><h3 slot="heading">Outer</h3>
        <div><uvalib-card no-shadow-dom><h4 slot="heading">Inner</h4></uvalib-card></div>
      </uvalib-card>`,
    );
    const inner2 = outer2.querySelector<UvalibCard>('uvalib-card')!;
    await inner2.updateComplete;
    expect(border(outer2)).to.equal('0px');
    expect(border(inner2)).to.equal('1px');
  });

  it('host CSS still wins over the look, and tokens still theme it', async () => {
    const wrap = await fixture<HTMLElement>('<div></div>');
    const styled = await add<UvalibCard>(wrap, cardHtml('no-shadow-dom'));
    const plain = await add<UvalibCard>(wrap, cardHtml('no-shadow-dom no-style'));
    styled.style.setProperty('--uva-color-border', 'rgb(1, 2, 3)');
    expect(getComputedStyle(styled.querySelector('.card')!).borderTopColor).to.equal(
      'rgb(1, 2, 3)',
    );
    const style = document.createElement('style');
    style.textContent = 'uvalib-card .card { border-top: 5px solid red; }';
    document.head.append(style);
    try {
      expect(border(styled)).to.equal('5px');
      expect(border(plain), 'host CSS reaches every instance').to.equal('5px');
    } finally {
      style.remove();
    }
    const ours = document.adoptedStyleSheets
      .map((s) => s.cssRules[0]?.cssText ?? '')
      .find((t) => t.includes(`uvalib-card:where([${MARK}])`));
    expect(ours, 'look in the uvalib layer, behind the marker').to.match(/^@layer uvalib/);
  });

  it('keeps named slots, child identity, focus and composed events', async () => {
    const { root, done } = shadowRoot();
    try {
      const plain = await add<UvalibCard>(
        root,
        `<uvalib-card no-shadow-dom no-style href="#x"><h3 slot="heading" id="h">P</h3><p id="b">Body</p></uvalib-card>`,
      );
      const h = plain.querySelector('#h')!;
      const body = plain.querySelector('#b')!;
      await add(root, cardHtml('no-shadow-dom href="#y"'));
      expect(plain.querySelector('#h')).to.equal(h);
      expect(plain.querySelector('#b')).to.equal(body);
      expect(h.closest('.title, .card')).to.not.equal(null);
      const link = plain.querySelector<HTMLAnchorElement>('a.title-link')!;
      link.focus();
      expect(root.activeElement).to.equal(link);
      let seen: Event | undefined;
      document.addEventListener('uvalib-card-navigate', (e) => (seen = e), { once: true });
      plain.addEventListener('uvalib-card-navigate', (e) => e.preventDefault(), { once: true });
      link.click();
      expect(seen?.composed).to.equal(true);
    } finally {
      done();
    }
  });

  it('image-regions: a styled shadow host’s entry sheet skips a no-style sibling’s list', async () => {
    const { root, done } = shadowRoot();
    const regions = (attrs: string) => `<uvalib-image-regions ${attrs}>
      <img src="${IMG}" alt="A photo" width="100" height="100">
      ${LIST}
    </uvalib-image-regions>`;
    try {
      const plain = await add(root, regions('no-style'));
      const alone = snap(plain);
      const styled = await add(root, regions(''));
      expect(styled.hasAttribute('data-uvalib-styled-entries')).to.equal(true);
      expect(plain.hasAttribute('data-uvalib-styled-entries')).to.equal(false);
      expect(snap(plain)).to.deep.equal(alone);
      const lightPlain = await add(root, regions('no-shadow-dom no-style'));
      const light = snap(lightPlain);
      const entry = lightPlain.querySelector('li')!;
      expect(entry.hasAttribute('data-uvalib-region')).to.equal(true);
      expect(getComputedStyle(entry).paddingTop).to.not.equal('8px');
      expect(snap(lightPlain)).to.deep.equal(light);
      const styledEntry = styled.querySelector('li')!;
      expect(getComputedStyle(styledEntry).paddingTop, 'styled host’s entries').to.equal('8px');
    } finally {
      done();
    }
  });

  it('image-regions: an outside (slotted) list’s entry sheet skips a no-style sibling’s list', async () => {
    const wrap = await fixture<HTMLElement>('<div></div>');
    const plain = await add(
      wrap,
      `<uvalib-image-regions no-shadow-dom no-style><img src="${IMG}" alt="A photo" width="100" height="100">${LIST}</uvalib-image-regions>`,
    );
    const alone = snap(plain);
    const outer = document.createElement('div');
    outer.innerHTML = LIST;
    wrap.append(outer);
    outer.attachShadow({ mode: 'open' }).innerHTML =
      `<uvalib-image-regions><img src="${IMG}" alt="A photo" width="100" height="100"><slot></slot></uvalib-image-regions>`;
    const styled = outer.shadowRoot!.querySelector<LitElement>('uvalib-image-regions')!;
    await styled.updateComplete;
    const outside = outer.querySelector('ol')!;
    await waitUntil(
      () => outside.hasAttribute('data-uvalib-styled-entries'),
      'outside list marked',
    );
    expect(getComputedStyle(outside.querySelector('li')!).paddingTop).to.equal('8px');
    expect(snap(plain)).to.deep.equal(alone);
  });
});

describe('#117 Drupal hours placeholders and the legacy site-style', () => {
  before(() => setClock('2026-11-14T17:00:00Z'));
  beforeEach(resetHours);
  after(resetHours);

  for (const tag of ['library-weekly-hours', 'site-hours-section'] as const) {
    it(`${tag} no-shadow-dom no-style stays unstyled next to a styled one`, async () => {
      const { root, done } = shadowRoot();
      const attrs = tag === 'library-weekly-hours' ? 'library-slug="clemons"' : 'limited';
      try {
        const plain = await add(root, `<${tag} ${attrs} no-shadow-dom no-style></${tag}>`);
        await settled(plain as never);
        const alone = snap(plain);
        const styled = await add(root, `<${tag} ${attrs} no-shadow-dom></${tag}>`);
        await settled(styled as never);
        expect(styled.hasAttribute(MARK)).to.equal(true);
        expect(snap(plain)).to.deep.equal(alone);
        expect(snap(styled)).to.not.deep.equal(alone);
      } finally {
        done();
      }
    });
  }

  it('site-style: light mode still installs the page styles, no-style none', async () => {
    const prior = [...document.adoptedStyleSheets];
    try {
      const plain = await fixture('<site-style no-shadow-dom no-style><p>x</p></site-style>');
      expect(plain.hasAttribute(MARK)).to.equal(false);
      const styled = await fixture('<site-style no-shadow-dom><p>x</p></site-style>');
      expect(styled.hasAttribute(MARK)).to.equal(true);
      expect(
        getComputedStyle(document.documentElement).getPropertyValue('--uva-brand-blue').trim(),
      ).to.equal('#232D4B');
    } finally {
      document.adoptedStyleSheets = prior;
    }
  });
});

describe('#119 re-adopting the shared sheet', () => {
  for (const where of ['document', 'shadow root'] as const) {
    it(`restores the sheet on reconnect after the ${where}’s list was replaced`, async () => {
      const outer = document.createElement('div');
      document.body.append(outer);
      const root: Document | ShadowRoot =
        where === 'document' ? document : outer.attachShadow({ mode: 'open' });
      const parent = where === 'document' ? outer : (root as ShadowRoot);
      const prior = [...root.adoptedStyleSheets];
      try {
        const el = await add<UvalibCard>(parent, cardHtml('no-shadow-dom'));
        const plain = await add<UvalibCard>(parent, cardHtml('no-shadow-dom no-style'));
        expect(border(el)).to.equal('1px');
        const host = new CSSStyleSheet();
        host.replaceSync('.host-rule { color: red; }');
        el.remove();
        root.adoptedStyleSheets = [host];
        parent.appendChild(el);
        await el.updateComplete;
        expect(border(el)).to.equal('1px');
        expect(border(plain)).to.equal('0px');
        expect(root.adoptedStyleSheets[0], 'host sheet kept, first').to.equal(host);
        // Repeated reconnects never duplicate a sheet.
        const count = root.adoptedStyleSheets.length;
        for (let i = 0; i < 5; i++) {
          el.remove();
          plain.remove();
          parent.append(el, plain);
        }
        expect(root.adoptedStyleSheets.length).to.equal(count);
        expect(new Set(root.adoptedStyleSheets).size).to.equal(count);
      } finally {
        outer.remove();
        if (where === 'document') document.adoptedStyleSheets = prior;
      }
    });
  }

  it('intentional removal holds until an instance of that tag connects again', async () => {
    const { root, done } = shadowRoot();
    try {
      const el = await add<UvalibCard>(root, cardHtml('no-shadow-dom'));
      const look = root.adoptedStyleSheets.find((s) =>
        s.cssRules[0]?.cssText.includes(`uvalib-card:where([${MARK}])`),
      )!;
      root.adoptedStyleSheets = root.adoptedStyleSheets.filter((s) => s !== look);
      el.requestUpdate();
      await el.updateComplete;
      expect(border(el), 'removed: stays removed while connected').to.equal('0px');
      el.remove();
      root.append(el);
      expect(border(el), 'back on the next connect').to.equal('1px');
    } finally {
      done();
    }
  });

  it('re-adopts every missing sheet of the root in install order, after the host’s', () => {
    const { root, done } = shadowRoot();
    try {
      const rule = (n: number) => css`
        p {
          z-index: ${n};
        }
      `;
      installLightDomStyles('x-order-a', rule(1), { root, scope: false });
      installLightDomStyles('x-order-b', rule(2), { root, scope: false });
      const [a, b] = root.adoptedStyleSheets;
      const host = new CSSStyleSheet();
      root.adoptedStyleSheets = [host];
      expect(installLightDomStyles('x-order-b', rule(2), { root, scope: false })).to.equal(false);
      expect(root.adoptedStyleSheets).to.deep.equal([host, a, b]);
      expect(installLightDomStyles('x-order-a', rule(1), { root, scope: false })).to.equal(false);
      expect(root.adoptedStyleSheets).to.deep.equal([host, a, b]);
    } finally {
      done();
    }
  });

  it('a no-style instance’s reconnect does not style it', async () => {
    const { root, done } = shadowRoot();
    try {
      await add(root, cardHtml('no-shadow-dom'));
      const plain = await add<UvalibCard>(root, cardHtml('no-shadow-dom no-style'));
      root.adoptedStyleSheets = [];
      plain.remove();
      root.append(plain);
      await plain.updateComplete;
      expect(border(plain)).to.equal('0px');
    } finally {
      done();
    }
  });

  it('site-page re-adopts its global sheets; no-global-styles adopts none', async () => {
    const prior = [...document.adoptedStyleSheets];
    try {
      const page = await fixture<LitElement>('<site-page no-alerts></site-page>');
      const count = document.adoptedStyleSheets.length;
      const parent = page.parentElement!;
      document.adoptedStyleSheets = [];
      page.remove();
      parent.append(page);
      await waitUntil(() => document.adoptedStyleSheets.length > 0);
      const text = document.adoptedStyleSheets.map((s) => s.cssRules[0]?.cssText ?? '').join();
      expect(text).to.contain('--uva-brand-blue');
      expect(document.adoptedStyleSheets.length).to.be.at.most(count);
      page.remove();

      document.adoptedStyleSheets = [];
      const bare = await fixture<LitElement>('<site-page no-alerts no-global-styles></site-page>');
      bare.remove();
      document.body.append(bare);
      const text2 = document.adoptedStyleSheets.map((s) => s.cssRules[0]?.cssText ?? '').join();
      expect(text2).to.not.contain('--uva-brand-blue');
      bare.remove();
    } finally {
      document.adoptedStyleSheets = prior;
    }
  });

  it('a shadow root moved into another document gets sheets built there', async () => {
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    const div = document.createElement('div');
    document.body.append(div);
    try {
      const sr = div.attachShadow({ mode: 'open' });
      const el = await add<UvalibCard>(sr, cardHtml('no-shadow-dom'));
      expect(border(el)).to.equal('1px');
      const doc = iframe.contentDocument!;
      doc.body.append(doc.adoptNode(div));
      await el.updateComplete;
      const Ctor = (doc.defaultView as Window & typeof globalThis).CSSStyleSheet;
      expect(sr.adoptedStyleSheets.some((s) => s instanceof Ctor)).to.equal(true);
      expect(doc.defaultView!.getComputedStyle(el.querySelector('.card')!).borderTopWidth).to.equal(
        '1px',
      );
    } finally {
      div.remove();
      iframe.remove();
    }
  });
});

describe('#117 the styled rewrite', () => {
  it('marks the host at zero specificity and stops descendants at an unmarked instance', () => {
    const { root, done } = shadowRoot();
    try {
      installLightDomStyles(
        'x-mark::look',
        css`
          :host,
          :host([open]) .a,
          :host::before {
            a: b;
          }
          .t::after,
          .u > [data-x='a b'] {
            c: d;
          }
          @media (min-width: 1px) {
            :host(:not([hidden])) .v {
              e: f;
            }
          }
        `,
        { root, styled: true },
      );
      const text = root.adoptedStyleSheets.at(-1)!.cssRules[0].cssText;
      const H = `x-mark:where([${MARK}])`;
      const stop = `:where(:not(${H} x-mark:not([${MARK}]) *))`;
      expect(text).to.contain(`${H}, ${H}[open] .a${stop}, ${H}::before {`);
      expect(text).to.contain(`${H} .t${stop}::after, ${H} .u > [data-x="a b"]${stop} {`);
      expect(text).to.contain(`${H}:not([hidden]) .v${stop} {`);
    } finally {
      done();
    }
  });
});
