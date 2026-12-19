// Issue #118: every navigation destination the page chrome renders (main navigation from
// markup, the `items` property or `items-src` JSON; the header's site name, site links, logo
// and utility links; the footer's links; breadcrumbs) is checked as a final URL against the
// document's base URI. http(s), mailto, tel, relative and fragment links are kept as written;
// anything else (javascript:, data:, vbscript:, …) is never rendered as a link.
import { expect, fixture, nextFrame, oneEvent } from '@open-wc/testing';
import '../src/components/site-main-nav/site-main-nav.js';
import '../src/components/site-header/site-header.js';
import '../src/components/site-footer/site-footer.js';
import '../src/components/site-page/site-page.js';
import '../src/components/uvalib-breadcrumbs/uvalib-breadcrumbs.js';
import type { SiteMainNav, MainNavItem } from '../src/components/site-main-nav/SiteMainNav.js';
import { mainNavTiming } from '../src/components/site-main-nav/main-nav-items.js';
import { safeHref } from '../src/base/source-children.js';
import { MAIN_NAV_TEST_HOST } from './helpers/main-nav-intercept.mjs';
import { expectNoAxeViolations } from './helpers/axe.js';
import './helpers/engine.js';

const W = 'https://www.library.virginia.edu';
const SAFE = new Set(['http:', 'https:', 'mailto:', 'tel:']);
const root = (el: Element): ParentNode => el.shadowRoot ?? el;

/** Hrefs (as written) with a scheme other than http(s), mailto or tel, once a browser parses them. */
const PAYLOADS = [
  'javascript:alert(1)',
  'JaVaScRiPt:alert(1)',
  ' javascript:alert(1)',
  '\tjavascript:alert(1)',
  '\u0001javascript:alert(1)',
  '\u0000javascript:alert(1)',
  'java\tscript:alert(1)',
  'java\nscript:alert(1)',
  'javascript\t:alert(1)',
  'data:text/html,<script>alert(1)</script>',
  'DATA:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==',
  'vbscript:msgbox(1)',
  'blob:https://example.edu/0000',
  'file:///etc/passwd',
  'about:blank',
];
/** The same in markup: entity-encoded schemes and whitespace, as a CMS might emit them. */
const MARKUP_PAYLOADS = [
  'javascript:alert(1)',
  '&#106;avascript:alert(1)',
  '&#x6A;&#x61;&#x76;&#x61;&#x73;&#x63;&#x72;&#x69;&#x70;&#x74;&#x3A;alert(1)',
  'javascript&colon;alert(1)',
  '&#x20;javascript:alert(1)',
  '&#x01;javascript:alert(1)',
  'java&#x09;script:alert(1)',
  'java&NewLine;script:alert(1)',
  'jav&#x0D;ascript:alert(1)',
  'data:text/html,x',
  'vbscript:x',
];

/**
 * Whether the main navigation reads `p` as a path rather than a scheme: it collapses
 * whitespace first, so `java\tscript:` is the path "java script:", joined to the root.
 */
const joined = (p: string) => !/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(p.replace(/\s+/g, ' ').trim());

/** Every link a component renders, through shadow roots, but not its (hidden) source markup. */
function renderedLinks(el: Element): HTMLAnchorElement[] {
  const out: HTMLAnchorElement[] = [];
  const walk = (r: ParentNode) => {
    for (const a of r.querySelectorAll<HTMLAnchorElement>('a[href]')) {
      if (a.closest('[slot], [class$="-source"]')) continue;
      out.push(a);
    }
    for (const n of r.querySelectorAll('*')) if (n.shadowRoot) walk(n.shadowRoot);
  };
  walk(root(el));
  return out;
}
const unsafeLinks = (el: Element) =>
  renderedLinks(el)
    .filter((a) => !SAFE.has(new URL(a.href).protocol))
    .map((a) => JSON.stringify(a.getAttribute('href')));

async function settle(el: Element): Promise<void> {
  for (let i = 0; i < 3; i++) {
    await nextFrame();
    await (el as SiteMainNav).updateComplete;
    for (const n of root(el).querySelectorAll<SiteMainNav>('site-main-nav')) await n.updateComplete;
  }
}

async function warnings(fn: () => Promise<void>): Promise<string[]> {
  const warn = console.warn;
  const calls: string[] = [];
  console.warn = (...args: unknown[]) => void calls.push(args.map(String).join(' '));
  try {
    await fn();
  } finally {
    console.warn = warn;
  }
  return calls;
}

type Tree = { label: string; href?: string; items?: { label: string; href: string }[] }[];
function tree(el: Element): Tree {
  const nav = root(el).querySelector('nav.main-nav')!;
  return [...nav.querySelectorAll(':scope > ul > li')].map((li) => {
    const b = li.querySelector(':scope > button');
    if (!b) {
      const a = li.querySelector(':scope > a')!;
      return { label: a.textContent!.trim(), href: a.getAttribute('href')! };
    }
    return {
      label: b.textContent!.trim(),
      items: [...li.querySelectorAll(':scope > ul > li > a')].map((a) => ({
        label: a.textContent!.trim(),
        href: a.getAttribute('href')!,
      })),
    };
  });
}
const topLabels = (el: Element) => tree(el).map((t) => t.label);
const SNAPSHOT_GROUPS = ['About', 'Using the Library', 'Research & teaching support', 'Get help'];

describe('safeHref (#118)', () => {
  const base = 'https://example.edu/dir/page.html';
  it('rejects every payload', () => {
    for (const p of PAYLOADS) expect(safeHref(p, base), JSON.stringify(p)).to.equal(false);
  });
  it('keeps http(s), mailto, tel, relative, query, fragment and protocol-relative links', () => {
    for (const ok of [
      'https://example.edu/x',
      'HTTP://EXAMPLE.EDU/',
      'mailto:a@b.c',
      'tel:+14349243021',
      '/hours',
      'hours',
      '../up',
      '?q=x',
      '#top',
      '#/route/1',
      '//cdn.example/x',
      '',
    ])
      expect(safeHref(ok, base), ok).to.equal(true);
  });
});

for (const mode of ['shadow', 'light'] as const) {
  const light = mode === 'light' ? 'no-shadow-dom' : '';

  describe(`navigation link validation, site-main-nav (${mode})`, () => {
    const make = async (attrs = '', children = ''): Promise<SiteMainNav> => {
      const el = await fixture<SiteMainNav>(
        `<site-main-nav ${light} ${attrs}>${children}</site-main-nav>`,
      );
      await settle(el);
      return el;
    };
    const mixed = (p: string): MainNavItem[] => [
      { label: 'Bad direct', href: p },
      {
        label: 'Group',
        items: [
          { label: 'Bad nested', href: p },
          { label: 'Good nested', href: '/good' },
        ],
      },
      { label: 'Bad group', items: [{ label: 'Bad only', href: p }] },
      { label: 'Good direct', href: 'https://example.edu/good' },
    ];
    const MIXED_SAFE: Tree = [
      { label: 'Group', items: [{ label: 'Good nested', href: `${W}/good` }] },
      { label: 'Good direct', href: 'https://example.edu/good' },
    ];

    it('drops unsafe direct and nested links from .items, and empty groups, with one warning', async () => {
      for (const p of PAYLOADS) {
        let el!: SiteMainNav;
        const warned = await warnings(async () => {
          el = await make();
          el.items = mixed(p);
          await settle(el);
        });
        expect(unsafeLinks(el), JSON.stringify(p)).to.deep.equal([]);
        if (joined(p)) {
          // No scheme once whitespace is collapsed: a path on the library site, which is safe.
          for (const a of renderedLinks(el).filter((x) => x.textContent!.includes('Bad')))
            expect(a.getAttribute('href'), JSON.stringify(p)).to.match(/^https:\/\/www\./);
          continue;
        }
        expect(tree(el), JSON.stringify(p)).to.deep.equal(MIXED_SAFE);
        expect(warned.filter((w) => w.includes('invalid')).length, JSON.stringify(p)).to.equal(1);
      }
    });

    it('falls back to the snapshot when no .items destination is safe', async () => {
      const el = await make();
      await warnings(async () => {
        el.items = [
          { label: 'A', href: 'javascript:alert(1)' },
          { label: 'G', items: [{ label: 'B', href: 'data:text/html,x' }] },
        ];
        await settle(el);
      });
      expect(topLabels(el)).to.deep.equal(SNAPSHOT_GROUPS);
      expect(unsafeLinks(el)).to.deep.equal([]);
    });

    it('drops unsafe links in slot="main-nav" markup, entity-encoded or not', async () => {
      for (const p of MARKUP_PAYLOADS) {
        let el!: SiteMainNav;
        await warnings(async () => {
          el = await make(
            '',
            `<nav slot="main-nav"><ul>
              <li><a href="${p}">Bad direct</a></li>
              <li><span>Group</span><ul><li><a href="${p}">Bad nested</a></li><li><a href="/good">Good nested</a></li></ul></li>
              <li><span>Bad group</span><ul><li><a href="${p}">Bad only</a></li></ul></li>
              <li><a href="https://example.edu/good">Good direct</a></li>
            </ul></nav>`,
          );
        });
        expect(unsafeLinks(el), p).to.deep.equal([]);
        if (
          !joined(
            new DOMParser()
              .parseFromString(`<a href="${p}">`, 'text/html')
              .querySelector('a')!
              .getAttribute('href')!,
          )
        )
          expect(tree(el), p).to.deep.equal(MIXED_SAFE);
      }
    });

    it('re-checks markup changed to an unsafe href', async () => {
      const el = await make(
        '',
        '<nav slot="main-nav"><ul><li><a href="/a">A</a></li><li><a href="/b">B</a></li></ul></nav>',
      );
      await warnings(async () => {
        const holder = light ? el.querySelector('.main-nav-source')! : el;
        holder.querySelector('a[href="/a"]')!.setAttribute('href', 'javascript:alert(1)');
        await settle(el);
      });
      expect(tree(el)).to.deep.equal([{ label: 'B', href: `${W}/b` }]);
      expect(unsafeLinks(el)).to.deep.equal([]);
    });

    it('drops unsafe links from items-src JSON, and reports a feed with none safe', async () => {
      const el = await make(`items-src="https://${MAIN_NAV_TEST_HOST}/unsafe.json"`);
      for (let i = 0; i < 20 && topLabels(el)[0] === 'About'; i++) await settle(el);
      expect(tree(el)).to.deep.equal([
        { label: 'Mixed group', items: [{ label: 'Safe nested', href: `${W}/safe-nested` }] },
        { label: 'Safe direct', href: 'https://example.edu/safe' },
      ]);
      expect(unsafeLinks(el)).to.deep.equal([]);

      const saved = { ...mainNavTiming };
      Object.assign(mainNavTiming, { attempts: 1, retryDelay: 0 });
      try {
        const bad = await make();
        const error = oneEvent(bad, 'site-main-nav-error');
        bad.itemsSrc = `https://${MAIN_NAV_TEST_HOST}/all-unsafe.json`;
        const e = (await error) as CustomEvent<{ src: string; message: string }>;
        expect(e.detail.message).to.match(/no valid main navigation entries/);
        await settle(bad);
        expect(topLabels(bad)).to.deep.equal(SNAPSHOT_GROUPS);
        expect(unsafeLinks(bad)).to.deep.equal([]);
      } finally {
        Object.assign(mainNavTiming, saved);
      }
    });

    it('ignores an unsafe root-link-domain, with a warning, and keeps a safe one', async () => {
      let el!: SiteMainNav;
      const warned = await warnings(async () => {
        el = await make('root-link-domain="javascript:alert(1)//"');
      });
      expect(unsafeLinks(el)).to.deep.equal([]);
      expect(tree(el)[0].items![0].href).to.equal(`${W}/about-uva-library`);
      expect(warned.some((w) => w.includes('root-link-domain'))).to.equal(true);

      el.rootLinkDomain = 'https://staging.example.edu/';
      await settle(el);
      expect(tree(el)[0].items![0].href).to.equal('https://staging.example.edu/about-uva-library');
      // An empty root keeps links on this site.
      el.rootLinkDomain = '';
      await settle(el);
      expect(tree(el)[0].items![0].href).to.equal('/about-uva-library');
    });

    it('keeps permitted links as written: custom routes, fragments, queries, mailto, tel', async () => {
      const el = await make();
      const items: MainNavItem[] = [
        { label: 'Hash route', href: '#/catalog/search' },
        { label: 'Fragment', href: '#top' },
        { label: 'Query', href: '?q=maps' },
        { label: 'Mail', href: 'mailto:library@virginia.edu' },
        { label: 'Phone', href: 'tel:+14349243021' },
        { label: 'Upper', href: 'HTTPS://Example.edu/Path' },
        { label: 'Protocol relative', href: '//cdn.example.edu/x' },
        { label: 'Scheme-like path', href: 'https-faq' },
      ];
      el.items = items;
      await settle(el);
      expect(tree(el)).to.deep.equal([
        { label: 'Hash route', href: '#/catalog/search' },
        { label: 'Fragment', href: '#top' },
        { label: 'Query', href: `${W}/?q=maps` },
        { label: 'Mail', href: 'mailto:library@virginia.edu' },
        { label: 'Phone', href: 'tel:+14349243021' },
        { label: 'Upper', href: 'HTTPS://Example.edu/Path' },
        { label: 'Protocol relative', href: '//cdn.example.edu/x' },
        { label: 'Scheme-like path', href: `${W}/https-faq` },
      ]);
    });

    it('marks the current page among the safe links only, and keeps accessible names', async () => {
      const el = await make('current="https://example.edu/good"');
      await warnings(async () => {
        el.items = [
          { label: 'Bad', href: 'javascript:alert(1)' },
          {
            label: 'Group',
            items: [
              { label: 'Bad nested', href: 'javascript://example.edu/good' },
              { label: 'Good', href: 'https://example.edu/good' },
            ],
          },
        ];
        await settle(el);
      });
      const nav = root(el).querySelector('nav.main-nav')!;
      expect(nav.getAttribute('aria-label')).to.equal('Main');
      const current = nav.querySelector('a[aria-current="page"]')!;
      expect(current.textContent!.trim()).to.equal('Good');
      expect(nav.querySelector('button')!.getAttribute('aria-current')).to.equal('true');
      await expectNoAxeViolations(el);
    });

    it('in an embedded view, drops unsafe links and routes safe ones through uvalib-navigate', async () => {
      const html = document.documentElement;
      html.setAttribute('data-uva-embedded', '');
      try {
        const el = await make();
        await warnings(async () => {
          el.items = [
            { label: 'Bad', href: 'javascript:alert(1)' },
            { label: 'Good', href: '/hours' },
          ];
          await settle(el);
        });
        expect(unsafeLinks(el)).to.deep.equal([]);
        expect(tree(el)).to.deep.equal([{ label: 'Good', href: `${W}/hours` }]);
        const a = root(el).querySelector<HTMLAnchorElement>('nav.main-nav a')!;
        const seen = new Promise<CustomEvent<{ href: string }>>((resolve) =>
          document.addEventListener(
            'uvalib-navigate',
            (e) => {
              e.preventDefault();
              resolve(e as CustomEvent<{ href: string }>);
            },
            { once: true },
          ),
        );
        a.click();
        expect((await seen).detail.href).to.equal(`${W}/hours`);
      } finally {
        html.removeAttribute('data-uva-embedded');
      }
    });
  });

  describe(`navigation link validation, site-header (${mode})`, () => {
    const make = async (attrs = '', children = '') => {
      let el!: HTMLElement;
      const warned = await warnings(async () => {
        el = await fixture<HTMLElement>(`<site-header ${light} ${attrs}>${children}</site-header>`);
        await settle(el);
      });
      return { el, warned };
    };

    it('drops unsafe site links, keeping the safe ones and their names', async () => {
      for (const p of MARKUP_PAYLOADS) {
        const { el, warned } = await make(
          '',
          `<a slot="site-links" href="${p}">Bad</a><a slot="site-links" href="/good" aria-current="page">Good</a>`,
        );
        expect(unsafeLinks(el), p).to.deep.equal([]);
        const inline = root(el).querySelector('nav.inline')!;
        expect(inline.getAttribute('aria-label')).to.equal('Site');
        const links = [...inline.querySelectorAll('a')];
        expect(
          links.map((a) => a.textContent!.trim()),
          p,
        ).to.deep.equal(['Good']);
        expect(links[0].getAttribute('href')).to.equal('/good');
        expect(links[0].getAttribute('aria-current')).to.equal('page');
        expect(
          warned.some((w) => w.includes('site-links')),
          p,
        ).to.equal(true);
      }
    });

    it('shows the utility links when no site link is safe', async () => {
      const { el } = await make(
        '',
        '<a slot="site-links" href="javascript:alert(1)">Bad</a><a slot="site-links" href="data:,x">Bad 2</a>',
      );
      expect(unsafeLinks(el)).to.deep.equal([]);
      expect(root(el).querySelector('nav.inline')!.getAttribute('aria-label')).to.equal('Utility');
    });

    it('links the site name home when site-name-href is unsafe', async () => {
      for (const p of PAYLOADS) {
        const { el, warned } = await make(`site-name="E-Text"`);
        await warnings(async () => {
          el.setAttribute('site-name-href', p);
          await settle(el);
        });
        const a = root(el).querySelector('a.site-name')!;
        expect(a.getAttribute('href'), JSON.stringify(p)).to.equal('/');
        expect(a.getAttribute('aria-label')).to.equal('E-Text home');
        expect(unsafeLinks(el), JSON.stringify(p)).to.deep.equal([]);
        void warned;
      }
      const { el } = await make(`site-name="E-Text" site-name-href="/etext/#/home"`);
      expect(root(el).querySelector('a.site-name')!.getAttribute('href')).to.equal('/etext/#/home');
    });

    it('keeps the logo, utility and main-nav links on the library site with an unsafe root-link-domain', async () => {
      const { el, warned } = await make('root-link-domain="javascript:alert(1)//"');
      expect(unsafeLinks(el)).to.deep.equal([]);
      expect(root(el).querySelector('a.logo')!.getAttribute('href')).to.equal(`${W}/`);
      expect(root(el).querySelector('a.logo img')!.getAttribute('src')).to.match(/^https:/);
      expect(warned.some((w) => w.includes('root-link-domain'))).to.equal(true);
    });

    it('drops unsafe slot="main-nav" links in both navs', async () => {
      const { el } = await make(
        '',
        `<nav slot="main-nav"><ul><li><a href="javascript:alert(1)">Bad</a></li><li><a href="/good">Good</a></li></ul></nav>`,
      );
      expect(unsafeLinks(el)).to.deep.equal([]);
      const navs = [...root(el).querySelectorAll('site-main-nav')];
      expect(navs.length).to.equal(2);
      for (const n of navs) expect(tree(n)).to.deep.equal([{ label: 'Good', href: `${W}/good` }]);
    });
  });

  describe(`navigation link validation, site-footer and site-page (${mode})`, () => {
    it('keeps footer links on the library site with an unsafe root-link-domain', async () => {
      let el!: HTMLElement;
      const warned = await warnings(async () => {
        el = await fixture<HTMLElement>(
          `<site-footer ${light} root-link-domain="javascript:alert(1)//"></site-footer>`,
        );
        await settle(el);
      });
      expect(renderedLinks(el).length).to.be.greaterThan(5);
      expect(unsafeLinks(el)).to.deep.equal([]);
      expect(warned.some((w) => w.includes('root-link-domain'))).to.equal(true);
    });

    it('site-page: forwards nothing unsafe to its header, nav, footer and breadcrumbs', async () => {
      let el!: HTMLElement;
      await warnings(async () => {
        el = await fixture<HTMLElement>(
          `<site-page ${light} no-alerts root-link-domain="JaVaScRiPt:alert(1)//" site-name="E-Text" site-name-href="vbscript:x">
            <a slot="site-links" href="data:text/html,x">Bad</a>
            <a slot="site-links" href="/ok">OK</a>
            <nav slot="main-nav"><ul><li><a href="&#106;avascript:alert(1)">Bad</a></li><li><a href="/good">Good</a></li></ul></nav>
            <uvalib-breadcrumbs slot="breadcrumbs" ${light}><a href="javascript:alert(1)">Home</a><span>Here</span></uvalib-breadcrumbs>
            <p>Body</p>
          </site-page>`,
        );
        for (let i = 0; i < 3; i++) {
          await settle(el);
          for (const n of [...document.querySelectorAll('*')].flatMap((x) =>
            x.shadowRoot ? [...x.shadowRoot.querySelectorAll('site-header')] : [],
          ))
            await settle(n);
        }
      });
      expect(unsafeLinks(el)).to.deep.equal([]);
      expect(renderedLinks(el).some((a) => a.textContent!.trim() === 'OK')).to.equal(true);
      expect(renderedLinks(el).some((a) => a.textContent!.trim() === 'Good')).to.equal(true);
    });

    it('breadcrumbs: JSON items with an unsafe scheme are text', async () => {
      const el = await fixture<HTMLElement & { items: unknown }>(
        `<uvalib-breadcrumbs ${light}></uvalib-breadcrumbs>`,
      );
      await warnings(async () => {
        el.items = [
          { label: 'Home', href: 'JaVaScRiPt:alert(1)' },
          { label: 'Up', href: '/up' },
          { label: 'Here' },
        ];
        await settle(el);
      });
      expect(unsafeLinks(el)).to.deep.equal([]);
      expect(renderedLinks(el).map((a) => a.getAttribute('href'))).to.deep.equal(['/up']);
    });
  });
}
