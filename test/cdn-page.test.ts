import { expect } from '@open-wc/testing';

// Runs against the built output: `pnpm test` builds dist-cdn in the node tests first.
describe('CDN build in a page', () => {
  it('loads site-page with a header and fetches each chunk once', async () => {
    await import(/* @vite-ignore */ '/dist-cdn/site-page.js');
    await import(/* @vite-ignore */ '/dist-cdn/site-header.js');
    const page = document.createElement('site-page');
    document.body.append(page);
    await customElements.whenDefined('site-footer');
    await (page as unknown as { updateComplete: Promise<unknown> }).updateComplete;
    const root = page.shadowRoot ?? page;
    expect(root.querySelector('site-header')).to.not.equal(null);
    const urls = performance
      .getEntriesByType('resource')
      .map((e) => e.name)
      .filter((n) => n.includes('/dist-cdn/chunks/'));
    expect(urls.length).to.be.greaterThan(0);
    expect(new Set(urls).size).to.equal(urls.length);
    page.remove();
  });

  it('links the favicon beside site-page.js with favicon (issue #110)', async () => {
    await import(/* @vite-ignore */ '/dist-cdn/site-page.js');
    document.querySelectorAll('link[rel~="icon" i]').forEach((l) => l.remove());
    const page = document.createElement('site-page');
    page.setAttribute('no-alerts', '');
    page.setAttribute('favicon', '');
    document.body.append(page);
    await (page as unknown as { updateComplete: Promise<unknown> }).updateComplete;
    const links = [...document.querySelectorAll<HTMLLinkElement>('link[rel~="icon" i]')];
    expect(links).to.have.length(1);
    expect(links[0].href).to.equal(new URL('/dist-cdn/icons/favicon.ico', location.href).href);
    // A query: Playwright treats any URL ending in /favicon.ico as the tab's icon request, which
    // fails while the test contexts route requests (test/helpers/*-intercept.mjs).
    const res = await fetch(`${links[0].href}?check`);
    expect(res.status).to.equal(200);
    expect((await res.arrayBuffer()).byteLength).to.equal(15086);
    page.remove();
    links[0].remove();
  });

  it('tolerates a CDN copy loading after an npm copy and keeps the first definition', async () => {
    await import('../src/components/site-header/site-header.js');
    const first = customElements.get('site-header');
    expect(first).to.not.equal(undefined);
    let error: unknown;
    try {
      await import(/* @vite-ignore */ '/dist-cdn/site-header.js');
    } catch (e) {
      error = e;
    }
    expect(error).to.equal(undefined);
    expect(customElements.get('site-header')).to.equal(first);
  });
});
