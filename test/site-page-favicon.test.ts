// <site-page favicon> (issue #110): the Library favicon link it adds to the <head>, and when not.
import { expect, fixture, nextFrame } from '@open-wc/testing';
import '../src/components/site-page/site-page.js';
import {
  FAVICON_CDN_URL,
  FAVICON_SIZES,
  type SitePage,
} from '../src/components/site-page/SitePage.js';
import { expectNoPageAxeViolations } from './helpers/axe.js';

const icons = () => [...document.querySelectorAll<HTMLLinkElement>('link[rel~="icon" i]')];
const removeIcons = () => icons().forEach((l) => l.remove());

for (const mode of ['shadow', 'light'] as const) {
  describe(`site-page favicon (${mode})`, function () {
    this.timeout(20000);
    const make = (attrs = ''): Promise<SitePage> =>
      fixture<SitePage>(
        `<site-page no-alerts ${mode === 'light' ? 'no-shadow-dom' : ''} ${attrs}><h1>Page</h1></site-page>`,
      );

    beforeEach(removeIcons);
    afterEach(() => {
      removeIcons();
      document.documentElement.removeAttribute('data-uva-embedded');
    });

    it('adds nothing without the attribute', async () => {
      await make();
      expect(icons()).to.have.length(0);
    });

    it('adds exactly one icon link to the head, for the Library favicon', async () => {
      await make('favicon');
      const links = icons();
      expect(links).to.have.length(1);
      const [link] = links;
      expect(link.parentNode).to.equal(document.head);
      expect(link.getAttribute('rel')).to.equal('icon');
      // Run from source (the npm build), it links the CDN's v1 copy.
      expect(link.href).to.equal(FAVICON_CDN_URL);
      expect(link.getAttribute('sizes')).to.equal(FAVICON_SIZES);
      expect(link.hasAttribute('type')).to.equal(false);
    });

    it("keeps the page's own icon and adds none", async () => {
      const own = document.createElement('link');
      own.rel = 'shortcut icon';
      own.href = '/own-icon.ico';
      document.head.append(own);
      await make('favicon');
      expect(icons()).to.deep.equal([own]);
    });

    it('counts an icon link in any case (REL="Icon")', async () => {
      const own = document.createElement('link');
      own.setAttribute('rel', 'Icon');
      own.href = '/own-icon.png';
      document.head.append(own);
      await make('favicon');
      expect(icons()).to.deep.equal([own]);
    });

    it('still adds one when the page has only an apple-touch-icon', async () => {
      const touch = document.createElement('link');
      touch.rel = 'apple-touch-icon';
      touch.href = '/touch.png';
      document.head.append(touch);
      try {
        await make('favicon');
        expect(icons()).to.have.length(1);
        expect(icons()[0].href).to.equal(FAVICON_CDN_URL);
      } finally {
        touch.remove();
      }
    });

    it('does nothing in an embedded view (the host owns the tab)', async () => {
      document.documentElement.setAttribute('data-uva-embedded', '');
      await make('favicon');
      expect(icons()).to.have.length(0);
    });

    it('adds no second link on reconnect, and keeps its link when disconnected', async () => {
      const el = await make('favicon');
      const parent = el.parentNode!;
      el.remove();
      expect(icons()).to.have.length(1);
      parent.append(el);
      await el.updateComplete;
      await nextFrame();
      expect(icons()).to.have.length(1);
    });

    it('adds one link for two pages that both ask', async () => {
      await make('favicon');
      await make('favicon');
      expect(icons()).to.have.length(1);
    });

    it('turning the attribute on later adds it; off removes only its own link', async () => {
      const el = await make();
      expect(icons()).to.have.length(0);
      el.favicon = true;
      await el.updateComplete;
      expect(icons()).to.have.length(1);
      el.favicon = false;
      await el.updateComplete;
      expect(icons()).to.have.length(0);
      el.setAttribute('favicon', '');
      await el.updateComplete;
      expect(icons()).to.have.length(1);
      el.removeAttribute('favicon');
      await el.updateComplete;
      expect(icons()).to.have.length(0);

      const own = document.createElement('link');
      own.rel = 'icon';
      own.href = '/own-icon.ico';
      document.head.append(own);
      el.favicon = true;
      await el.updateComplete;
      el.favicon = false;
      await el.updateComplete;
      expect(icons()).to.deep.equal([own]);
    });

    it('has no axe violations with the favicon', async () => {
      await make('favicon');
      await expectNoPageAxeViolations();
    });
  });
}
