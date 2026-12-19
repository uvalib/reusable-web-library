import { expect, nextFrame, waitUntil } from '@open-wc/testing';
import '../src/components/site-header/site-header.js';
import '../src/components/uvalib-confirm/uvalib-confirm.js';
import '../src/components/uvalib-lightbox/uvalib-lightbox.js';
import type { UvalibConfirm } from '../src/components/uvalib-confirm/UvalibConfirm.js';
import type { UvalibLightbox } from '../src/components/uvalib-lightbox/UvalibLightbox.js';

const make = <T extends HTMLElement>(tag: string, light: boolean, content: string) => {
  const el = document.createElement(tag) as T;
  el.toggleAttribute('no-shadow-dom', light);
  el.innerHTML = content;
  return el;
};
const root = (el: HTMLElement) => el.shadowRoot ?? el;
const active = (el: HTMLElement) => el.shadowRoot?.activeElement ?? document.activeElement;

/** Count commits across observer callbacks as well as Lit's own update chain. */
function commits(el: HTMLElement) {
  const observed = el as HTMLElement & { performUpdate(): void };
  const performUpdate = observed.performUpdate;
  let count = 0;
  observed.performUpdate = () => {
    performUpdate.call(el);
    count++;
  };
  return () => count;
}

const IMAGE =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAEUlEQVR4AWP4z8Dwn4Hh/38AD/kD/dtv74kAAAAASUVORK5CYII=';
const VERSIONS = `[{"label":"Original"},{"label":"Restored","href":"${IMAGE}"}]`;
const comparer = (light: boolean) =>
  make<UvalibLightbox>(
    'uvalib-lightbox',
    light,
    `<a href="${IMAGE}" data-versions='${VERSIONS}'>First image</a>
     <a href="${IMAGE}" data-versions='${VERSIONS}'>Second image</a>`,
  );
const versions = (el: UvalibLightbox) => root(el).querySelector('[part="compare"]');

describe('Lit commits', () => {
  let container: HTMLDivElement;

  before(async () => {
    // An actual viewer initializes the shared lazy module. Each test below still creates
    // a fresh instance and requires its own controller on the first open commit.
    const first = comparer(false);
    document.body.append(first);
    try {
      first.open(0);
      await waitUntil(() => versions(first), 'the comparison loads');
    } finally {
      first.close();
      first.remove();
    }
  });

  beforeEach(() => {
    container = document.createElement('div');
    document.body.append(container);
  });

  afterEach(() => container.remove());

  for (const light of [false, true]) {
    const mode = light ? 'light' : 'shadow';

    it(`renders custom header links once and ignores an equivalent source edit (${mode})`, async () => {
      const el = make('site-header', light, '<a slot="site-links" href="#hours">Hours</a>');
      el.setAttribute('no-main-nav', '');
      el.setAttribute('site-name', 'Reading Room');
      const count = commits(el);
      container.append(el);
      await nextFrame();
      const link = () => root(el).querySelector('nav.inline a');
      expect(link()?.textContent).to.equal('Hours');
      expect(count()).to.equal(1);

      const source = el.querySelector('[slot="site-links"]')!;
      source.textContent = ' Hours ';
      await nextFrame();
      expect(count()).to.equal(1);
      source.textContent = 'New hours';
      await nextFrame();
      expect(link()?.textContent).to.equal('New hours');
      expect(count()).to.equal(2);
    });

    it(`reads navigation forwarded after connection in the first commit (${mode})`, async () => {
      const el = make('site-header', light, '');
      const count = commits(el);
      container.append(el);
      el.insertAdjacentHTML(
        'beforeend',
        '<nav slot="main-nav"><ul><li><a href="/hours">Hours</a></li></ul></nav>',
      );
      await nextFrame();
      const nav = root(el).querySelector<HTMLElement>('site-main-nav')!;
      expect(root(nav).querySelector('nav.main-nav a')?.textContent?.trim()).to.equal('Hours');
      expect(count()).to.equal(1);
    });

    it(`renders confirm content and clears the previous announcement with the outcome (${mode})`, async () => {
      const el = make<UvalibConfirm>(
        'uvalib-confirm',
        light,
        '<span slot="item">Seminar room</span><span slot="done">It is booked.</span>',
      );
      const count = commits(el);
      container.append(el);
      await nextFrame();
      expect(
        root(el).querySelector('[data-region="item"]')?.closest('.row')?.hasAttribute('hidden'),
      ).to.equal(false);
      expect(count()).to.equal(1);

      el.state = 'busy';
      const polite = () => root(el).querySelector('.panel [role="status"]')?.textContent?.trim();
      await waitUntil(() => polite(), 'busy message is announced');
      root(el).querySelector<HTMLElement>('.heading')!.focus();
      const before = count();
      el.state = 'done';
      expect(await el.updateComplete).to.equal(true);
      await nextFrame();
      expect(active(el)?.classList.contains('outcome-done')).to.equal(true);
      expect(polite()).to.equal('');
      expect(count()).to.equal(before + 1);
    });

    it(`opens a warmed lightbox comparison in its first commit and preserves arrow keys (${mode})`, async () => {
      const el = comparer(light);
      container.append(el);
      await nextFrame();
      const opener = el.querySelector('a')!;
      opener.focus();
      el.open(0);
      expect(await el.updateComplete).to.equal(true);
      expect(versions(el)).to.be.instanceOf(HTMLElement);
      expect(active(el)?.matches('button.close')).to.equal(true);

      const dialog = root(el).querySelector('dialog')!;
      dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      await el.updateComplete;
      expect(dialog.querySelector('.caption')?.textContent).to.equal('Second image');
      expect(dialog.querySelector('.count')?.textContent).to.equal('2 of 2');
      el.close();
      await el.updateComplete;
      expect(document.activeElement).to.equal(el.querySelectorAll('a')[1]);
    });
  }
});
