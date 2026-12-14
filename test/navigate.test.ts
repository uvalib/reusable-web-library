// Issue #72: embedded mode's one `uvalib-navigate` event. With `<html data-uva-embedded>`, a
// click on any link a component renders fires a cancelable, bubbling, composed
// `uvalib-navigate` { href, download, source } before the browser follows it; canceled, the
// frame does not navigate. Every component that renders links is covered, in shadow and light
// DOM: each of its links is clicked, the App's one listener cancels the event, and the click's
// default must be prevented (by the event, or by the component itself when the link is one of
// its controls, as a lightbox's thumbnail is).
import { expect, fixture, waitUntil } from '@open-wc/testing';
import * as L from 'leaflet/dist/leaflet-src.esm.js';
import type * as Leaflet from 'leaflet';
import '../src/components/site-header/site-header.js';
import '../src/components/site-footer/site-footer.js';
import '../src/components/site-main-nav/site-main-nav.js';
import '../src/components/site-page/site-page.js';
import '../src/components/site-alerts/site-alerts.js';
import '../src/components/site-hours-section/site-hours-section.js';
import '../src/components/library-weekly-hours/library-weekly-hours.js';
import '../src/components/events-section/events-section.js';
import '../src/components/bento-box/bento-box.js';
import '../src/components/uvalib-breadcrumbs/uvalib-breadcrumbs.js';
import '../src/components/uvalib-card/uvalib-card.js';
import '../src/components/uvalib-card-grid/uvalib-card-grid.js';
import '../src/components/uvalib-pager/uvalib-pager.js';
import '../src/components/uvalib-contents/uvalib-contents.js';
import '../src/components/uvalib-metadata/uvalib-metadata.js';
import '../src/components/uvalib-citation/uvalib-citation.js';
import '../src/components/uvalib-tag-list/uvalib-tag-list.js';
import '../src/components/uvalib-chip-group/uvalib-chip-group.js';
import '../src/components/uvalib-tree/uvalib-tree.js';
import '../src/components/uvalib-image-regions/uvalib-image-regions.js';
import '../src/components/uvalib-photo-grid/uvalib-photo-grid.js';
import '../src/components/uvalib-lightbox/uvalib-lightbox.js';
import '../src/components/uvalib-audio/uvalib-audio.js';
import '../src/components/uvalib-qr/uvalib-qr.js';
import '../src/components/uvalib-slides/uvalib-slides.js';
import '../src/components/uvalib-map/uvalib-map.js';
import '../src/components/uvalib-dialog/uvalib-dialog.js';
import { LINK_BASE, resolveLink, type NavigateDetail } from '../src/base/navigate.js';
import type { MetadataItem } from '../src/components/uvalib-metadata/UvalibMetadata.js';
import type { TreeNode } from '../src/components/uvalib-tree/UvalibTree.js';
import type { UvalibMap } from '../src/components/uvalib-map/UvalibMap.js';
import { resetHours, setClock } from './helpers/hours.js';
import { resetEvents } from './helpers/events.js';
import { resetBento } from './helpers/bento.js';
import { wavUrl } from './helpers/wav.js';

const PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAEUlEQVR4AWP4z8Dwn4Hh/38AD/kD/dtv74kAAAAASUVORK5CYII=';
// Saturday 14 November 2026, noon in Charlottesville (the hours and events fixtures' week).
const NOW = '2026-11-14T17:00:00Z';
const root = document.documentElement;
const START = location.href;

/** Every `<a href>` in `node`'s tree, into every shadow root, in-page (`#…`) links left out. */
function links(node: ParentNode): HTMLAnchorElement[] {
  const out: HTMLAnchorElement[] = [];
  const walk = (n: ParentNode) => {
    for (const el of n.querySelectorAll('*')) {
      // By name, not instanceof: a frame's anchors are another realm's.
      if (el.localName === 'a' && el.hasAttribute('href')) {
        if (!el.getAttribute('href')!.trim().startsWith('#')) out.push(el as HTMLAnchorElement);
      }
      if (el.shadowRoot) walk(el.shadowRoot);
    }
  };
  walk(node);
  const own = (node as Element).shadowRoot;
  if (own) walk(own);
  return [...new Set(out)];
}

interface Case {
  markup: string;
  /** Run once it is in the document (set properties). */
  setup?: (el: HTMLElement) => void | Promise<void>;
  /** At least this many links before it counts as rendered. */
  min?: number;
}

const TREE: TreeNode[] = [
  {
    id: 'c',
    label: 'Carr family papers',
    href: 'https://search.lib.virginia.edu/c',
    children: [{ id: 'f1', label: 'Folder 1', href: '/f1' }],
  },
];

const ITEMS: MetadataItem[] = [
  { label: 'Online', value: { label: 'View online', href: 'https://search.lib.virginia.edu/x' } },
  { label: 'File', value: { label: 'PDF', href: '/files/x.pdf', download: 'x.pdf', size: '1 MB' } },
];

const CASES: Record<string, Case> = {
  'site-header': { markup: '<site-header></site-header>', min: 3 },
  'site-footer': { markup: '<site-footer></site-footer>', min: 3 },
  'site-main-nav': { markup: '<site-main-nav></site-main-nav>', min: 3 },
  'site-page': { markup: '<site-page><p>Content</p></site-page>', min: 3 },
  'site-alerts': {
    markup: '<site-alerts show="list" no-fetch></site-alerts>',
    setup: (el) => {
      (el as HTMLElement & { data: unknown }).data = [
        {
          uuid: 'a1',
          title: 'Closed',
          body: '<p>See <a href="https://www.library.virginia.edu/news">the news</a>.</p>',
          severity: 'alert1',
        },
      ];
    },
  },
  'site-hours-section': { markup: '<site-hours-section></site-hours-section>' },
  'library-weekly-hours': {
    markup: '<library-weekly-hours library-slug="clemons"></library-weekly-hours>',
  },
  'events-section': { markup: '<events-section></events-section>' },
  'bento-box': { markup: '<bento-box></bento-box>', min: 4 },
  'uvalib-breadcrumbs': {
    markup:
      '<uvalib-breadcrumbs><a href="/">Home</a><a href="research">Research</a><span>Writing</span></uvalib-breadcrumbs>',
    min: 2,
  },
  'uvalib-card': {
    markup: '<uvalib-card href="/a"><span slot="heading">A</span>Text</uvalib-card>',
  },
  'uvalib-card-grid': {
    markup: `<uvalib-card-grid><uvalib-card href="https://example.edu/a"><span slot="heading">A</span>x</uvalib-card>
      <uvalib-card href="/b"><span slot="heading">B</span>y</uvalib-card></uvalib-card-grid>`,
    min: 2,
  },
  'uvalib-pager': {
    markup: '<uvalib-pager pages="9" page="5" href-template="?page={page}"></uvalib-pager>',
    min: 3,
  },
  'uvalib-contents': {
    markup:
      '<uvalib-contents label="On this site"><ul><li><a href="/a">A</a></li><li><a href="https://example.edu/b">B</a></li></ul></uvalib-contents>',
    min: 2,
  },
  'uvalib-metadata': {
    markup:
      '<uvalib-metadata rights="http://rightsstatements.org/vocab/NoC-US/1.0/"></uvalib-metadata>',
    setup: (el) => {
      (el as HTMLElement & { items: MetadataItem[] }).items = ITEMS;
    },
    min: 3,
  },
  'uvalib-citation': {
    markup: `<uvalib-citation ris-href="/x.ris"><p data-format="MLA">A citation.</p>
      <a slot="actions" href="/x.enw" download>EndNote</a></uvalib-citation>`,
    min: 2,
  },
  'uvalib-tag-list': {
    markup:
      '<uvalib-tag-list label="Subjects"><a href="/search?q=Rotunda">Rotunda</a><span>Lawn</span></uvalib-tag-list>',
  },
  'uvalib-chip-group': {
    markup:
      '<uvalib-chip-group label="Year" links><a href="?y=2000">2000</a><a href="?y=2001">2001</a></uvalib-chip-group>',
    min: 2,
  },
  'uvalib-tree': {
    markup: '<uvalib-tree label="Finding aid"></uvalib-tree>',
    setup: (el) => {
      (el as HTMLElement & { nodes: TreeNode[] }).nodes = TREE;
    },
  },
  'uvalib-image-regions': {
    markup: `<uvalib-image-regions><img src="${PNG}" alt="Two people" width="400" height="300">
      <ol><li data-xywh="percent:10,20,30,40"><a href="/people/1">Person 1</a></li></ol></uvalib-image-regions>`,
  },
  'uvalib-photo-grid': {
    markup: `<uvalib-photo-grid><a href="https://example.edu/1"><img alt="Lawn" width="80" height="40" src="${PNG}"></a></uvalib-photo-grid>`,
  },
  'uvalib-lightbox': {
    markup: `<uvalib-lightbox><a href="${PNG}" data-caption="One"><img alt="One" width="80" height="48"></a></uvalib-lightbox>`,
    // Open the viewer, for its "Full size" link (the thumbnail is a control: it opens it).
    setup: async (el) => {
      await (el as HTMLElement & { updateComplete: Promise<unknown> }).updateComplete;
      const stop = (e: Event) => e.preventDefault();
      window.addEventListener('click', stop);
      el.querySelector('a')!.click();
      window.removeEventListener('click', stop);
    },
    min: 2,
  },
  'uvalib-audio': {
    markup: `<uvalib-audio><ol><li><a href="${wavUrl(0.6, 300)}" data-duration="0:01">Chapter 1</a></li></ol></uvalib-audio>`,
  },
  'uvalib-qr': {
    markup: '<uvalib-qr value="https://www.library.virginia.edu/" show-link></uvalib-qr>',
  },
  'uvalib-slides': {
    markup:
      '<uvalib-slides hosted-url="https://example.org/talk/"><section><h2>One</h2><p><a href="/a">A link</a></p></section></uvalib-slides>',
  },
  'uvalib-map': {
    markup: `<uvalib-map label="Libraries"><ul><li><a href="/a" data-lat="38.0364" data-lng="-78.5054">Alderman Library</a></li></ul></uvalib-map>`,
    setup: (el) => {
      (el as UvalibMap).leaflet = L as unknown as typeof Leaflet;
    },
  },
  'uvalib-dialog': {
    markup: '<uvalib-dialog label="Help"><p><a href="/help">Help pages</a></p></uvalib-dialog>',
  },
};

/** The App's one listener: cancels every `uvalib-navigate` and records it. */
function app() {
  const seen: { detail: NavigateDetail; target: EventTarget | null }[] = [];
  const on = (e: CustomEvent<NavigateDetail>) => {
    e.preventDefault();
    seen.push({ detail: e.detail, target: e.composedPath()[0] ?? null });
  };
  document.addEventListener('uvalib-navigate', on);
  return { seen, stop: () => document.removeEventListener('uvalib-navigate', on) };
}

/**
 * The last thing a click meets (window, bubble phase): records whether its default was
 * prevented, then prevents it, so the test page itself never navigates.
 */
function guard() {
  const clicks: boolean[] = [];
  const on = (e: Event) => {
    clicks.push(e.defaultPrevented);
    e.preventDefault();
  };
  window.addEventListener('click', on);
  return { clicks, stop: () => window.removeEventListener('click', on) };
}

describe('uvalib-navigate (embedded mode)', () => {
  before(() => setClock(NOW));
  beforeEach(() => {
    resetHours();
    resetEvents();
    resetBento();
    root.setAttribute('data-uva-embedded', '');
  });
  afterEach(() => {
    root.removeAttribute('data-uva-embedded');
    root.removeAttribute('data-uva-link-base');
    history.replaceState(null, '', START);
  });

  for (const [tag, c] of Object.entries(CASES)) {
    for (const mode of ['shadow', 'light'] as const) {
      it(`${tag} (${mode}): no link navigates the frame when the event is canceled`, async () => {
        if (tag === 'bento-box') {
          const url = new URL(START);
          url.searchParams.set('q', 'jefferson');
          history.replaceState(null, '', url);
        }
        const markup =
          mode === 'light' ? c.markup.replace(`<${tag}`, `<${tag} no-shadow-dom`) : c.markup;
        const wrap = await fixture<HTMLElement>(`<div>${markup}</div>`);
        const el = wrap.querySelector<HTMLElement>(tag)!;
        await c.setup?.(el);
        await waitUntil(() => links(el).length >= (c.min ?? 1), `${tag}: no links`, {
          timeout: 5000,
        });
        await new Promise((r) => setTimeout(r, 50));
        const found = links(el);
        const a = app();
        const g = guard();
        try {
          for (const link of found) {
            if (!link.isConnected) continue;
            const before = a.seen.length;
            link.click();
            const prevented = g.clicks.at(-1);
            if (prevented !== true)
              throw new Error(`${tag}: ${link.outerHTML.slice(0, 160)} navigated`);
            // Prevented by the event (one, for this link), or by the component itself.
            expect(a.seen.length - before).to.be.at.most(1);
            const ev = a.seen[before];
            if (ev) {
              expect(ev.target).to.equal(link);
              // A component's link, and any relative one, resolves against the library site;
              // the page's own absolute links as usual (issue #79).
              const written = link.getAttribute('href')!;
              const relative = !/^[a-z][a-z\d+.-]*:/i.test(written.trim());
              expect(ev.detail.href).to.equal(
                ev.detail.source === null && !relative ? link.href : resolveLink(written),
              );
              expect(ev.detail.relative).to.equal(relative ? true : undefined);
              expect(ev.detail.download).to.equal(link.getAttribute('download'));
              if (ev.detail.source !== null)
                expect(ev.detail.source).to.match(/^(site|uvalib|library|events|bento)-|-section$/);
            }
            // A dialog or a lightbox a link opened is closed again for the next one.
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
          }
          expect(a.seen.length, `${tag}: no uvalib-navigate`).to.be.greaterThan(0);
          // Its own links, or (for a page or a grid of cards) those of the components in it.
          const sources = new Set(a.seen.map((s) => s.detail.source));
          if (tag === 'uvalib-card-grid') expect([...sources]).to.deep.equal(['uvalib-card']);
          // A dialog's content (and, in light DOM, everything a slide deck holds) is the page's.
          else if (tag === 'uvalib-dialog' || (tag === 'uvalib-slides' && mode === 'light'))
            expect([...sources]).to.deep.equal([null]);
          else if (!['site-page', 'bento-box'].includes(tag))
            expect(sources.has(tag)).to.equal(true);
        } finally {
          a.stop();
          g.stop();
        }
      });
    }
  }

  it('resolves relative links against the library site, or data-uva-link-base', async () => {
    expect(resolveLink('/hours')).to.equal(`${LINK_BASE}hours`);
    expect(resolveLink('https://example.edu/x')).to.equal('https://example.edu/x');
    root.setAttribute('data-uva-link-base', 'https://staging.example.edu/lib/');
    expect(resolveLink('hours')).to.equal('https://staging.example.edu/lib/hours');
    root.setAttribute('data-uva-link-base', 'https://staging.example.edu/lib');
    expect(resolveLink('hours')).to.equal('https://staging.example.edu/lib/hours');
    root.setAttribute('data-uva-link-base', 'not a url');
    expect(resolveLink('/hours')).to.equal(`${LINK_BASE}hours`);
  });

  it("fixes site-hours-section's /hours: the event's href is the library's hours page", async () => {
    const el = await fixture<HTMLElement>('<site-hours-section></site-hours-section>');
    await waitUntil(() => links(el).length > 0, 'no links', { timeout: 5000 });
    const a = app();
    const g = guard();
    try {
      links(el).at(-1)!.click();
      expect(a.seen[0].detail).to.deep.equal({
        href: 'https://www.library.virginia.edu/hours',
        download: null,
        source: 'site-hours-section',
        relative: true,
      });
    } finally {
      a.stop();
      g.stop();
    }
  });

  it('not canceled: the link is followed, a relative one pointed at the link base first', async () => {
    const el = await fixture<HTMLElement>(
      '<uvalib-breadcrumbs><a href="/hours">Hours</a><a href="https://example.edu/x">X</a><span>Here</span></uvalib-breadcrumbs>',
    );
    const [rel, abs] = links(el);
    let fired = 0;
    const count = () => fired++;
    document.addEventListener('uvalib-navigate', count);
    const g = guard();
    try {
      rel.click();
      abs.click();
      expect(fired).to.equal(2);
      expect(g.clicks).to.deep.equal([false, false]);
      expect(rel.getAttribute('href')).to.equal('https://www.library.virginia.edu/hours');
      expect(abs.getAttribute('href')).to.equal('https://example.edu/x');
    } finally {
      document.removeEventListener('uvalib-navigate', count);
      g.stop();
    }
  });

  it('nothing without data-uva-embedded, for in-page links, or for an already canceled click', async () => {
    const el = await fixture<HTMLElement>(
      '<uvalib-breadcrumbs><a href="/a">A</a><a href="#here">Here</a><span>Now</span></uvalib-breadcrumbs>',
    );
    const all = [...(el.shadowRoot ?? el).querySelectorAll('a[href]')] as HTMLAnchorElement[];
    const a = app();
    const g = guard();
    const cancel = (e: Event) => e.preventDefault();
    try {
      root.removeAttribute('data-uva-embedded');
      all[0].click();
      expect(a.seen).to.have.length(0);
      root.setAttribute('data-uva-embedded', '');
      all[1].click(); // #here
      expect(a.seen).to.have.length(0);
      el.addEventListener('uvalib-breadcrumbs-navigate', cancel);
      all[0].click();
      expect(a.seen).to.have.length(0);
      expect(g.clicks.at(-1)).to.equal(true);
      el.removeEventListener('uvalib-breadcrumbs-navigate', cancel);
      all[0].click();
      expect(a.seen).to.have.length(1);
    } finally {
      a.stop();
      g.stop();
    }
  });

  it('cards and the pager fire their own event first, then uvalib-navigate', async () => {
    const wrap = await fixture<HTMLElement>(`<div>
      <uvalib-card href="https://example.edu/a"><span slot="heading">A</span>x</uvalib-card>
      <uvalib-pager pages="3" page="2" href-template="/p/{page}"></uvalib-pager></div>`);
    const order: string[] = [];
    const rec = (e: Event) => order.push(e.type);
    const types = ['uvalib-card-navigate', 'uvalib-pager-navigate', 'uvalib-navigate'];
    for (const t of types) document.addEventListener(t, rec);
    const g = guard();
    try {
      for (const host of wrap.children) {
        await (host as HTMLElement & { updateComplete: Promise<unknown> }).updateComplete;
        links(host)[0].click();
      }
      expect(order).to.deep.equal([
        'uvalib-card-navigate',
        'uvalib-navigate',
        'uvalib-pager-navigate',
        'uvalib-navigate',
      ]);
    } finally {
      for (const t of types) document.removeEventListener(t, rec);
      g.stop();
    }
  });

  it('one event for a link in a nested component, from the innermost', async () => {
    const wrap = await fixture<HTMLElement>(`<uvalib-dialog label="Results" open>
      <uvalib-card href="https://example.edu/a"><span slot="heading">A</span>x</uvalib-card></uvalib-dialog>`);
    const card = wrap.querySelector('uvalib-card')!;
    await (card as HTMLElement & { updateComplete: Promise<unknown> }).updateComplete;
    const a = app();
    const g = guard();
    try {
      links(card)[0].click();
      expect(a.seen.map((s) => s.detail.source)).to.deep.equal(['uvalib-card']);
    } finally {
      a.stop();
      g.stop();
    }
  });

  it("links in content site-page or a dialog wraps are the page's: source null, a relative href on the link base", async () => {
    const page = await fixture<HTMLElement>(`<site-page><p><a id="mine" href="/mine">Mine</a></p>
      <uvalib-card-grid><uvalib-card href="/c"><span slot="heading">C</span>x</uvalib-card></uvalib-card-grid>
      </site-page>`);
    const card = page.querySelector<HTMLElement & { updateComplete: Promise<unknown> }>(
      'uvalib-card',
    )!;
    await card.updateComplete;
    const a = app();
    const g = guard();
    try {
      page.querySelector<HTMLAnchorElement>('#mine')!.click();
      links(card)[0].click();
      expect(a.seen.map((s) => s.detail)).to.deep.equal([
        { href: `${LINK_BASE}mine`, download: null, source: null, relative: true },
        { href: `${LINK_BASE}c`, download: null, source: 'uvalib-card', relative: true },
      ]);
      expect(g.clicks).to.deep.equal([true, true]);
    } finally {
      a.stop();
      g.stop();
    }
  });

  it('modified and middle clicks fire it too; a card fires only uvalib-navigate for a ctrl-click', async () => {
    const card = await fixture<HTMLElement & { updateComplete: Promise<unknown> }>(
      '<uvalib-card href="https://example.edu/a"><span slot="heading">A</span>x</uvalib-card>',
    );
    await card.updateComplete;
    const link = links(card)[0];
    let cardEvents = 0;
    const onCard = () => cardEvents++;
    card.addEventListener('uvalib-card-navigate', onCard);
    const a = app();
    const prevented: boolean[] = [];
    const stop = (e: Event) => {
      prevented.push(e.defaultPrevented);
      e.preventDefault();
    };
    window.addEventListener('click', stop);
    window.addEventListener('auxclick', stop);
    try {
      link.dispatchEvent(
        new MouseEvent('click', { bubbles: true, composed: true, cancelable: true, ctrlKey: true }),
      );
      link.dispatchEvent(
        new MouseEvent('auxclick', { bubbles: true, composed: true, cancelable: true, button: 1 }),
      );
      link.dispatchEvent(
        new MouseEvent('auxclick', { bubbles: true, composed: true, cancelable: true, button: 2 }),
      );
      expect(a.seen).to.have.length(2);
      expect(prevented).to.deep.equal([true, true, false]);
      expect(cardEvents).to.equal(0);
    } finally {
      card.removeEventListener('uvalib-card-navigate', onCard);
      window.removeEventListener('click', stop);
      window.removeEventListener('auxclick', stop);
      a.stop();
    }
  });

  it('a dialog opener link still opens its dialog; script, empty and in-page links fire nothing; mailto does', async () => {
    const wrap = await fixture<HTMLElement>(`<div>
      <a id="open" href="/help" data-uvalib-dialog="d">Help</a>
      <uvalib-dialog id="d" label="Help"><p>Help text</p></uvalib-dialog>
      <uvalib-tag-list label="Odd"><a href="javascript:void 0">J</a><a href="">E</a><a href="mailto:lib@virginia.edu">M</a></uvalib-tag-list>
    </div>`);
    const dialog = wrap.querySelector<
      HTMLElement & { open: boolean; updateComplete: Promise<unknown> }
    >('uvalib-dialog')!;
    const tags = wrap.querySelector<HTMLElement & { updateComplete: Promise<unknown> }>(
      'uvalib-tag-list',
    )!;
    await Promise.all([dialog.updateComplete, tags.updateComplete]);
    const a = app();
    const g = guard();
    try {
      wrap.querySelector<HTMLAnchorElement>('#open')!.click();
      await dialog.updateComplete;
      expect(dialog.open).to.equal(true);
      expect(a.seen).to.have.length(0);
      dialog.open = false;
      await dialog.updateComplete;
      for (const link of (tags.shadowRoot ?? tags).querySelectorAll<HTMLAnchorElement>('a[href]'))
        link.click();
      expect(a.seen.map((s) => s.detail.href)).to.deep.equal(['mailto:lib@virginia.edu']);
    } finally {
      a.stop();
      g.stop();
    }
  });

  it('a canceled event leaves the link as written', async () => {
    const el = await fixture<HTMLElement>(
      '<uvalib-breadcrumbs><a href="/hours">Hours</a><span>Here</span></uvalib-breadcrumbs>',
    );
    const a = app();
    const g = guard();
    try {
      const [link] = links(el);
      link.click();
      expect(a.seen[0].detail.href).to.equal('https://www.library.virginia.edu/hours');
      expect(link.getAttribute('href')).to.equal('/hours');
    } finally {
      a.stop();
      g.stop();
    }
  });

  it('target="_blank" and download links fire it too: openLink for one, downloadFile for the other', async () => {
    const wrap = await fixture<HTMLElement>(`<div>
      <uvalib-lightbox><a href="${PNG}" data-caption="One"><img alt="One" width="80" height="48"></a></uvalib-lightbox>
      <uvalib-metadata></uvalib-metadata>
      <uvalib-citation ris-href="/x.ris"><p data-format="MLA">A citation.</p></uvalib-citation></div>`);
    const box = wrap.querySelector<HTMLElement & { updateComplete: Promise<unknown> }>(
      'uvalib-lightbox',
    )!;
    const meta = wrap.querySelector<
      HTMLElement & { items: MetadataItem[]; updateComplete: Promise<unknown> }
    >('uvalib-metadata')!;
    const cite = wrap.querySelector<HTMLElement & { updateComplete: Promise<unknown> }>(
      'uvalib-citation',
    )!;
    meta.items = ITEMS;
    await Promise.all([box.updateComplete, meta.updateComplete, cite.updateComplete]);
    const a = app();
    const g = guard();
    try {
      box.querySelector('a')!.click(); // opens the viewer (a control, no event)
      await waitUntil(() => links(box).some((l) => l.target === '_blank'), 'no full-size link');
      links(box)
        .find((l) => l.target === '_blank')!
        .click();
      links(meta)
        .find((l) => l.hasAttribute('download'))!
        .click();
      links(cite)
        .find((l) => l.hasAttribute('download'))!
        .click();
      expect(a.seen.map((s) => s.detail)).to.deep.equal([
        { href: PNG, download: null, source: 'uvalib-lightbox' },
        {
          href: `${LINK_BASE}files/x.pdf`,
          download: 'x.pdf',
          source: 'uvalib-metadata',
          relative: true,
        },
        { href: `${LINK_BASE}x.ris`, download: '', source: 'uvalib-citation', relative: true },
      ]);
      expect(g.clicks.slice(1)).to.deep.equal([true, true, true]);
    } finally {
      a.stop();
      g.stop();
    }
  });

  it("uvalib-qr's download() is a data: link with download set, from uvalib-qr", async () => {
    const qr = await fixture<
      HTMLElement & { download(name?: string): void; updateComplete: Promise<unknown> }
    >('<uvalib-qr value="https://www.library.virginia.edu/"></uvalib-qr>');
    await qr.updateComplete;
    const a = app();
    const g = guard();
    try {
      qr.download();
      expect(a.seen).to.have.length(1);
      const { href, download, source } = a.seen[0].detail;
      expect([download, source]).to.deep.equal(['qr-code.svg', 'uvalib-qr']);
      expect(href.startsWith('data:image/svg+xml;base64,')).to.equal(true);
      expect(atob(href.split(',')[1])).to.contain('<svg');
      expect(g.clicks).to.deep.equal([true]);
    } finally {
      a.stop();
      g.stop();
    }
  });

  it("in a srcdoc frame, the hours elements' relative links are the library's, not the parent's", async function () {
    this.timeout(20000);
    const o = location.origin;
    const iframe = document.createElement('iframe');
    iframe.srcdoc = `<!doctype html><html lang="en" data-uva-embedded><body>
      <site-hours-section no-fetch></site-hours-section>
      <script type="module" src="${o}/src/components/site-hours-section/site-hours-section.ts"></script></body></html>`;
    document.body.append(iframe);
    try {
      await waitUntil(
        () => iframe.contentDocument?.querySelector('site-hours-section')?.shadowRoot,
        'no element',
        {
          timeout: 5000,
        },
      );
      const doc = iframe.contentDocument!;
      const el = doc.querySelector('site-hours-section') as HTMLElement & {
        data: unknown;
        error: boolean;
      };
      // Host data (an MCP App): the website's internal: links as relative site links, no hours.
      el.data = {
        libraries: [
          {
            id: 'a',
            title: 'Clemons',
            calId: 1,
            priorityPlacement: 1,
            siteLink: '/libraries/clemons',
          },
          {
            id: 'b',
            title: 'Brown Science',
            priorityPlacement: 2,
            placeType: 'Library',
            siteLink: '/node/12',
          },
        ],
        hours: [],
      };
      await waitUntil(() => links(el).length > 0, 'no links', { timeout: 10000 });
      const seen: string[] = [];
      doc.addEventListener('uvalib-navigate', (e) => {
        e.preventDefault();
        seen.push(e.detail.href);
      });
      const found = links(el);
      // The browser would resolve them against the parent page.
      expect(found.some((l) => l.href.startsWith(o))).to.equal(true);
      for (const l of found) l.click();
      expect(seen).to.have.length(found.length);
      for (const href of seen) expect(href.startsWith(o)).to.equal(false);
      expect(seen).to.include('https://www.library.virginia.edu/hours');
      expect(seen).to.include('https://www.library.virginia.edu/node/12');
    } finally {
      iframe.remove();
    }
  });

  it("a wrapper's content stays the page's inside an outer component", async () => {
    const wrap = await fixture<HTMLElement>(`<uvalib-card-grid><uvalib-card>
      <span slot="heading">A</span>
      <uvalib-dialog label="More" open><p><a id="in" href="/more">More</a></p></uvalib-dialog>
      </uvalib-card></uvalib-card-grid>`);
    const dialog = wrap.querySelector<HTMLElement & { updateComplete: Promise<unknown> }>(
      'uvalib-dialog',
    )!;
    await dialog.updateComplete;
    const a = app();
    const g = guard();
    try {
      wrap.querySelector<HTMLAnchorElement>('#in')!.click();
      expect(a.seen.map((s) => s.detail)).to.deep.equal([
        { href: `${LINK_BASE}more`, download: null, source: null, relative: true },
      ]);
    } finally {
      a.stop();
      g.stop();
    }
  });

  // Issue #79: the App's own relative links resolve against the link base, as components' do, and
  // say they were relative; absolute ones are unchanged (no `relative` key).
  it("the App's own relative links: on the link base, relative: true; absolute ones as written", async () => {
    const wrap = await fixture<HTMLElement>(`<p>
      <a id="root" href="/help">Help</a><a id="bare" href="faq">FAQ</a><a id="query" href="?q=x">Q</a>
      <a id="scheme" href="//example.edu/x">S</a><a id="same" href="https:faq">F</a><a id="abs" href="https://search.lib.virginia.edu/x">Virgo</a>
      <a id="mail" href="mailto:lib@virginia.edu">Mail</a></p>`);
    const a = app();
    const g = guard();
    const click = (id: string) => wrap.querySelector<HTMLAnchorElement>(`#${id}`)!.click();
    try {
      for (const id of ['root', 'bare', 'query', 'scheme', 'same', 'abs', 'mail']) click(id);
      root.setAttribute('data-uva-link-base', 'https://staging.example.edu/lib/');
      click('root');
      click('bare');
      expect(a.seen.map((s) => s.detail)).to.deep.equal([
        { href: `${LINK_BASE}help`, download: null, source: null, relative: true },
        { href: `${LINK_BASE}faq`, download: null, source: null, relative: true },
        { href: `${LINK_BASE}?q=x`, download: null, source: null, relative: true },
        { href: 'https://example.edu/x', download: null, source: null, relative: true },
        // a special scheme without "//" is relative to a base of the same scheme
        { href: `${LINK_BASE}faq`, download: null, source: null, relative: true },
        { href: 'https://search.lib.virginia.edu/x', download: null, source: null },
        { href: 'mailto:lib@virginia.edu', download: null, source: null },
        { href: 'https://staging.example.edu/help', download: null, source: null, relative: true },
        {
          href: 'https://staging.example.edu/lib/faq',
          download: null,
          source: null,
          relative: true,
        },
      ]);
      expect(g.clicks.every(Boolean)).to.equal(true);
      // Canceled: the links are left as written.
      expect(wrap.querySelector('#root')!.getAttribute('href')).to.equal('/help');
    } finally {
      a.stop();
      g.stop();
    }
  });

  it("not canceled, the App's own relative link is pointed at the link base first", async () => {
    const wrap = await fixture<HTMLElement>('<p><a id="own" href="/help">Help</a></p>');
    const g = guard();
    try {
      wrap.querySelector<HTMLAnchorElement>('#own')!.click();
      expect(wrap.querySelector('#own')!.getAttribute('href')).to.equal(`${LINK_BASE}help`);
    } finally {
      g.stop();
    }
  });

  it("in a srcdoc frame, the App's own relative links are the library's, not the parent page's", async function () {
    this.timeout(20000);
    const o = location.origin;
    const iframe = document.createElement('iframe');
    iframe.srcdoc = `<!doctype html><html lang="en" data-uva-embedded><body>
      <a id="own" href="/help">Help</a>
      <script type="module" src="${o}/src/base/navigate.ts" onload="window.__navReady = true"></script></body></html>`;
    document.body.append(iframe);
    try {
      // Wait for the module itself: a click before it runs follows the link in the frame (Firefox).
      await waitUntil(
        () => (iframe.contentWindow as (Window & { __navReady?: boolean }) | null)?.__navReady,
        'navigate.ts never loaded in the frame',
        { timeout: 5000 },
      );
      const doc = iframe.contentDocument!;
      const seen: NavigateDetail[] = [];
      doc.addEventListener('uvalib-navigate', (e) => {
        e.preventDefault();
        seen.push(e.detail);
      });
      const own = doc.querySelector<HTMLAnchorElement>('#own')!;
      // The browser would resolve it against the parent page.
      expect(own.href.startsWith(o)).to.equal(true);
      own.click();
      await waitUntil(() => seen.length > 0, 'no uvalib-navigate', { timeout: 5000 });
      expect(seen[0]).to.deep.equal({
        href: `${LINK_BASE}help`,
        download: null,
        source: null,
        relative: true,
      });
    } finally {
      iframe.remove();
    }
  });
});
