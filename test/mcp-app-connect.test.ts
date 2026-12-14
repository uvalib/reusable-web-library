// connectMcpApp (issues #77, #78, #79): an App view wired to a fake SDK `App` in a frame that links
// only the built stylesheets, as a bundled App would. Theme and safe-area insets from the host
// context, every uvalib-navigate routed (pages opened, files saved with the MCP Apps request),
// refusals said in a status region, javascript: links never followed, and disconnect() undoing it.
// Modelled on the UVA Library MCP server team's item-details tests (uvalib/mcp-server,
// apps/test/item-details.test.mjs).
import { expect, waitUntil } from '@open-wc/testing';
import { expectNoAxeViolations } from './helpers/axe.js';
import type {
  ConnectMcpAppOptions,
  LinkRefused,
  McpAppConnection,
  McpAppLike,
  McpDownloadRequest,
  McpHostContext,
} from '../src/mcp-app.js';

type Answer = 'ok' | 'declined' | 'error' | 'throw' | Promise<unknown>;

/** A stand-in for the SDK's App: records requests, answers as told. */
class FakeApp implements McpAppLike {
  links: string[] = [];
  downloads: McpDownloadRequest[] = [];
  context: McpHostContext | undefined;
  caps: { openLinks?: object; downloadFile?: object } | undefined = {
    openLinks: {},
    downloadFile: {},
  };
  answer: Answer = 'ok';
  handlers = new Set<(ctx: McpHostContext) => void>();
  resultListeners = new Set<(result: unknown) => void>();
  ontoolresult: ((result: unknown) => void) | undefined;
  private reply(): Promise<{ isError?: boolean }> {
    const a = this.answer;
    if (a === 'throw') throw new Error('no transport');
    if (a === 'declined') return Promise.resolve({ isError: true });
    if (a === 'error') return Promise.reject(new Error('refused'));
    if (a === 'ok') return Promise.resolve({});
    return a as Promise<{ isError?: boolean }>;
  }
  openLink({ url }: { url: string }) {
    this.links.push(url);
    return this.reply();
  }
  downloadFile(params: McpDownloadRequest) {
    this.downloads.push(params);
    return this.reply();
  }
  getHostContext() {
    return this.context;
  }
  getHostCapabilities() {
    return this.caps;
  }
  addEventListener(event: 'hostcontextchanged' | 'toolresult', h: (ctx: McpHostContext) => void) {
    (event === 'toolresult' ? this.resultListeners : this.handlers).add(h as never);
  }
  removeEventListener(
    event: 'hostcontextchanged' | 'toolresult',
    h: (ctx: McpHostContext) => void,
  ) {
    (event === 'toolresult' ? this.resultListeners : this.handlers).delete(h as never);
  }
  /** The host sends a tool result: the App's ontoolresult, then the listeners (as ext-apps 2 does). */
  toolResult(result: unknown = { content: [] }) {
    this.ontoolresult?.(result);
    for (const h of [...this.resultListeners]) h(result);
  }
  /** The host changes its context (merged first, as the SDK does). */
  change(params: McpHostContext) {
    this.context = { ...this.context, ...params };
    for (const h of this.handlers) h(params);
  }
}

type Connect = (app: McpAppLike, options?: ConnectMcpAppOptions) => McpAppConnection;
interface AppWindow extends Window {
  connectMcpApp?: Connect;
}

const o = location.origin;
const frames: HTMLIFrameElement[] = [];

/** A bundled App's page: tokens.css and base.css, a card, the App's own links. */
async function appFrame({ embedded = true } = {}) {
  const iframe = document.createElement('iframe');
  iframe.style.cssText = 'width: 320px; height: 600px; border: 0';
  iframe.srcdoc = `<!doctype html><html lang="en" ${embedded ? 'data-uva-embedded' : ''}>
    <head><title>UVA Library App</title>
    <link rel="stylesheet" href="${o}/dist-cdn/tokens.css" />
    <link rel="stylesheet" href="${o}/dist-cdn/base.css" /></head>
    <body><main class="app"><h1>Item</h1>
      <uvalib-card href="https://search.lib.virginia.edu/sources/uva_library/items/u1"><span slot="heading">A record</span>Book</uvalib-card>
      <p><a id="virgo" href="https://search.lib.virginia.edu/x">Virgo</a>
      <a id="help" href="/help">Help</a>
      <a id="mail" href="mailto:lib@virginia.edu">Email</a>
      <a id="ris" download="../citation.ris" href="data:text/plain;charset=utf-8,TY%20-%20BOOK">RIS</a>
      <a id="png" download="qr.png" href="data:image/png;base64,iVBO">QR</a>
      <a id="blob" download="x.txt" href="blob:${o}/1">Blob</a>
      <a id="js" href="javascript:document.title='ran'">Script</a>
      <a id="js2" href="java&#9;script:document.title='ran'">Script 2</a>
      <a id="in-page" href="#virgo">Top</a></p></main>
    <script type="module">
      import { connectMcpApp } from '${o}/src/mcp-app.ts';
      import '${o}/src/components/uvalib-card/uvalib-card.ts';
      window.connectMcpApp = connectMcpApp;
    </script></body></html>`;
  document.body.append(iframe);
  frames.push(iframe);
  await waitUntil(() => (iframe.contentWindow as AppWindow | null)?.connectMcpApp, 'no module', {
    timeout: 10000,
  });
  const win = iframe.contentWindow as AppWindow;
  const doc = iframe.contentDocument!;
  // The test page never navigates: the last thing a click meets cancels it (after recording).
  const clicks: boolean[] = [];
  win.addEventListener('click', (e) => {
    clicks.push(e.defaultPrevented);
    e.preventDefault();
  });
  const card = doc.querySelector('uvalib-card') as HTMLElement & {
    updateComplete: Promise<unknown>;
  };
  await card.updateComplete;
  return { win, doc, connect: win.connectMcpApp!, clicks, card };
}

const click = (doc: Document, id: string) => doc.getElementById(id)!.click();
const statusText = (doc: Document) =>
  (doc.querySelector('[data-uva-link-status]')?.textContent ?? '').replace(/\s+/g, ' ').trim();
const settle = () => new Promise((r) => setTimeout(r, 120));

describe('connectMcpApp', () => {
  afterEach(() => {
    for (const f of frames.splice(0)) f.remove();
  });

  it('follows the host theme: the system first, then the context once ready, then changes', async () => {
    const { doc, connect } = await appFrame();
    const app = new FakeApp();
    let connected!: () => void;
    const ready = new Promise<void>((r) => (connected = r));
    const seen: McpHostContext[] = [];
    connect(app, { ready, onHostContext: (ctx) => seen.push(ctx) });
    const root = doc.documentElement;
    expect(root.getAttribute('data-uva-color-scheme')).to.equal('system');
    app.context = { theme: 'dark', locale: 'en-US' };
    connected();
    await waitUntil(() => root.getAttribute('data-uva-color-scheme') === 'dark', 'not dark');
    app.change({ theme: 'light' });
    expect(root.getAttribute('data-uva-color-scheme')).to.equal('light');
    // the whole context, not only what changed
    expect(seen.map((c) => [c.theme, c.locale])).to.deep.equal([
      ['dark', 'en-US'],
      ['light', 'en-US'],
    ]);
  });

  it('refuses links until ready resolves (no host yet), then sends them', async () => {
    const { doc, connect } = await appFrame();
    const app = new FakeApp();
    let connected!: () => void;
    const ready = new Promise<void>((r) => (connected = r));
    const refused: LinkRefused[] = [];
    connect(app, { ready, onLinkRefused: (info) => refused.push(info) });
    click(doc, 'virgo');
    expect(app.links).to.deep.equal([]);
    expect(refused.map((r) => r.reason)).to.deep.equal(['unsupported']);
    connected();
    await ready;
    await settle();
    click(doc, 'virgo');
    expect(app.links).to.deep.equal(['https://search.lib.virginia.edu/x']);
  });

  it('applies the context at once when called after connect; chains an older SDK handler', async () => {
    const { doc, connect } = await appFrame();
    const own: string[] = [];
    const old = {
      context: { theme: 'dark' } as McpHostContext,
      getHostContext() {
        return this.context;
      },
      onhostcontextchanged: (ctx: McpHostContext) => own.push(String(ctx.theme)),
    };
    const disconnect = connect(old);
    const root = doc.documentElement;
    expect(root.getAttribute('data-uva-color-scheme')).to.equal('dark');
    (old.onhostcontextchanged as (c: McpHostContext) => void)({ theme: 'light' });
    expect(own).to.deep.equal(['light'], "the App's own handler still runs");
    expect(root.getAttribute('data-uva-color-scheme')).to.equal('light');
    disconnect();
    expect(typeof old.onhostcontextchanged).to.equal('function');
    old.onhostcontextchanged({ theme: 'dark' });
    expect(root.getAttribute('data-uva-color-scheme')).to.equal('light', 'no longer followed');
    expect(own).to.deep.equal(['light', 'dark'], 'its own handler is back');
  });

  it("puts the host's safe-area insets on <html> as CSS variables, and follows changes", async () => {
    const { doc, connect } = await appFrame();
    const app = new FakeApp();
    app.context = { safeAreaInsets: { top: 40, right: 12, bottom: 24, left: 8 } };
    const disconnect = connect(app);
    const vars = () => {
      const s = getComputedStyle(doc.documentElement);
      return ['top', 'right', 'bottom', 'left'].map((k) =>
        s.getPropertyValue(`--uva-safe-area-${k}`).trim(),
      );
    };
    expect(vars()).to.deep.equal(['40px', '12px', '24px', '8px']);
    app.change({ safeAreaInsets: { top: 0, right: -3, bottom: Number.NaN, left: 2 } });
    expect(vars()).to.deep.equal(['0px', '0px', '0px', '2px']);
    disconnect();
    expect(vars()).to.deep.equal(['', '', '', '']);
  });

  it("opens pages through the host: components' links, the App's own, relative ones on the link base (#79)", async () => {
    const { doc, connect, clicks, card } = await appFrame();
    const app = new FakeApp();
    connect(app);
    (card.shadowRoot!.querySelector('a[href]') as HTMLAnchorElement).click();
    for (const id of ['virgo', 'help', 'mail', 'in-page']) click(doc, id);
    expect(app.links).to.deep.equal([
      'https://search.lib.virginia.edu/sources/uva_library/items/u1',
      'https://search.lib.virginia.edu/x',
      'https://www.library.virginia.edu/help',
    ]);
    // every link but the in-page one is canceled: the frame stays put
    expect(clicks).to.deep.equal([true, true, true, true, false]);
    expect(doc.getElementById('help')!.getAttribute('href')).to.equal('/help');
    doc.documentElement.setAttribute('data-uva-link-base', 'https://staging.example.edu/');
    click(doc, 'help');
    expect(app.links.at(-1)).to.equal('https://staging.example.edu/help');
  });

  it('saves files the App holds with the MCP Apps request (an embedded resource)', async () => {
    const { doc, connect } = await appFrame();
    const app = new FakeApp();
    connect(app);
    click(doc, 'ris');
    click(doc, 'png');
    expect(app.downloads).to.deep.equal([
      {
        contents: [
          {
            type: 'resource',
            resource: { uri: 'file:///citation.ris', mimeType: 'text/plain', text: 'TY - BOOK' },
          },
        ],
      },
      {
        contents: [
          {
            type: 'resource',
            resource: { uri: 'file:///qr.png', mimeType: 'image/png', blob: 'iVBO' },
          },
        ],
      },
    ]);
    expect(app.links).to.deep.equal([]);
    await settle();
    expect(statusText(doc)).to.equal('');
  });

  for (const answer of ['declined', 'error', 'throw'] as const) {
    it(`a page the host won't open (${answer}) shows its address in a status region`, async () => {
      const { doc, connect } = await appFrame();
      const app = new FakeApp();
      app.answer = answer;
      connect(app);
      const region = doc.querySelector('[data-uva-link-status]')!;
      expect([region.getAttribute('role'), region.getAttribute('aria-atomic')]).to.deep.equal([
        'status',
        'true',
      ]);
      expect(region.textContent).to.equal('', 'there before it speaks');
      click(doc, 'virgo');
      await waitUntil(() => statusText(doc) !== '', 'no message');
      expect(statusText(doc)).to.equal(
        "The link couldn't be opened from here. Its address: https://search.lib.virginia.edu/x",
      );
      expect(
        doc.activeElement === doc.getElementById('virgo') || doc.activeElement === doc.body,
      ).to.equal(true, 'focus is not moved');
      // the next link clears it
      app.answer = 'ok';
      click(doc, 'help');
      expect(statusText(doc)).to.equal('');
    });
  }

  it("a file the host won't save, or that can't be sent, says so (never the data: URL)", async () => {
    const { doc, connect } = await appFrame();
    const app = new FakeApp();
    app.answer = 'declined';
    connect(app);
    click(doc, 'ris');
    await waitUntil(() => statusText(doc) !== '', 'no message');
    expect(statusText(doc)).to.equal("The file couldn't be saved from here.");
    // a blob: URL can't be sent: no request, the same message
    app.answer = 'ok';
    click(doc, 'blob');
    await waitUntil(() => statusText(doc) !== '', 'no message');
    expect(statusText(doc)).to.equal("The file couldn't be saved from here.");
    expect(app.downloads).to.have.length(1);
    expect(doc.querySelector('[data-uva-link-status]')!.innerHTML).not.to.contain('data:');
  });

  it('a host without the capability is not asked; onLinkRefused replaces the message', async () => {
    const { doc, connect } = await appFrame();
    const app = new FakeApp();
    app.caps = {};
    const refused: LinkRefused[] = [];
    connect(app, { onLinkRefused: (info) => refused.push(info) });
    click(doc, 'virgo');
    click(doc, 'png');
    await settle();
    expect(app.links.length + app.downloads.length).to.equal(0);
    expect(refused).to.deep.equal([
      {
        kind: 'open',
        url: 'https://search.lib.virginia.edu/x',
        download: null,
        reason: 'unsupported',
      },
      { kind: 'download', url: null, download: 'qr.png', reason: 'unsupported' },
    ]);
    expect(doc.querySelector('[data-uva-link-status]')).to.equal(null, 'no built-in region');
  });

  it("only the latest link's refusal is shown; the App's own listener can take over", async () => {
    const { doc, win, connect } = await appFrame();
    const app = new FakeApp();
    let late!: (v: unknown) => void;
    app.answer = new Promise((r) => (late = r));
    connect(app);
    click(doc, 'virgo'); // waits
    app.answer = 'ok';
    click(doc, 'help'); // opened
    late({ isError: true }); // the first link's answer arrives late
    await settle();
    expect(statusText(doc)).to.equal('');
    // An App listener on document runs first; canceling the event takes the link over.
    const mine = (e: Event) => e.preventDefault();
    doc.addEventListener('uvalib-navigate', mine);
    click(doc, 'virgo');
    doc.removeEventListener('uvalib-navigate', mine);
    expect(app.links).to.deep.equal([
      'https://search.lib.virginia.edu/x',
      'https://www.library.virginia.edu/help',
    ]);
    expect(win.location.href).to.equal('about:srcdoc');
  });

  it('javascript: links never run, however they are spelled', async () => {
    const { doc, connect, clicks } = await appFrame();
    connect(new FakeApp());
    const title = doc.title;
    click(doc, 'js');
    click(doc, 'js2');
    doc
      .getElementById('js')!
      .dispatchEvent(new MouseEvent('auxclick', { button: 1, bubbles: true, cancelable: true }));
    await settle();
    expect(clicks).to.deep.equal([true, true]);
    expect(doc.title).to.equal(title);
  });

  it('a handler that turns a link into javascript: on the way is still stopped', async () => {
    const { doc, win, connect } = await appFrame();
    connect(new FakeApp());
    const last: boolean[] = []; // after the helper's own window listener
    win.addEventListener('click', (e) => last.push(e.defaultPrevented));
    const a = doc.getElementById('mail')!;
    a.addEventListener('click', () => a.setAttribute('href', "javascript:document.title='ran'"));
    const title = doc.title;
    a.click();
    await settle();
    expect(last).to.deep.equal([true]);
    expect(doc.title).to.equal(title);
  });

  it("leaves the App's own messages in a shared status region; ignored links clear nothing", async () => {
    const { doc, connect } = await appFrame();
    const region = doc.createElement('div');
    region.setAttribute('data-uva-link-status', '');
    region.textContent = 'Sample data.';
    doc.body.prepend(region);
    const app = new FakeApp();
    app.answer = 'declined';
    connect(app);
    click(doc, 'mail'); // ignored: nothing sent, nothing cleared
    expect(region.textContent).to.equal('Sample data.');
    click(doc, 'virgo');
    await waitUntil(() => /Its address/.test(region.textContent!), 'no message');
    app.answer = 'ok';
    region.append(doc.createTextNode(' The App says this.'));
    click(doc, 'help'); // takes out only the helper's own message
    expect(region.textContent).to.equal(' The App says this.');
  });

  it('adds data-uva-embedded when missing; disconnect() removes what it added and stops routing', async () => {
    const { doc, connect, clicks } = await appFrame({ embedded: false });
    const app = new FakeApp();
    const disconnect = connect(app);
    const root = doc.documentElement;
    expect(root.hasAttribute('data-uva-embedded')).to.equal(true);
    click(doc, 'virgo');
    disconnect();
    expect(root.hasAttribute('data-uva-embedded')).to.equal(false);
    expect(doc.querySelector('[data-uva-link-status]')).to.equal(null);
    expect(app.handlers.size).to.equal(0);
    click(doc, 'virgo');
    click(doc, 'js');
    expect(app.links).to.deep.equal(['https://search.lib.virginia.edu/x']);
    expect(clicks).to.deep.equal([true, false, false]);
  });

  it("hostStyles: the host's styles at first and on change; 'check-only' keeps UVA's colours", async () => {
    const { doc, connect } = await appFrame();
    const root = doc.documentElement;
    root.setAttribute('data-uva-transparent', '');
    const styles = (bg: string) => ({
      variables: {
        '--color-background-primary': bg,
        '--color-text-primary': 'light-dark(#1f1f1f, #f5f5f5)',
      },
    });
    const app = new FakeApp();
    app.context = { theme: 'light', styles: styles('light-dark(#ffffff, #1f1f1f)') };
    const disconnect = connect(app, { hostStyles: true });
    const inline = (name: string) => root.style.getPropertyValue(name).trim();
    expect(inline('--uva-color-text')).to.contain('31 31 31');
    expect(inline('--uvalib-page-background')).to.contain('transparent');
    // a change of styles is followed; 'check-only' takes no colours
    app.change({ styles: styles('light-dark(#fafafa, #202020)') });
    expect(inline('--uva-color-surface')).to.contain('250 250 250');
    disconnect();
    expect(inline('--uva-color-text')).to.equal('');
    connect(app, { hostStyles: 'check-only' });
    expect(inline('--uva-color-text')).to.equal('');
    expect(inline('--uvalib-page-background')).to.contain('transparent');
  });

  it("resetLinkStatus() drops pending answers and removes only the helper's message (#86)", async () => {
    const { doc, connect } = await appFrame();
    const region = doc.createElement('div');
    region.setAttribute('data-uva-link-status', '');
    doc.body.prepend(region);
    const app = new FakeApp();
    const connection = connect(app);
    // the returned function is disconnect(), with both as properties
    const { disconnect, resetLinkStatus } = connection;
    expect(disconnect).to.equal(connection);
    // a pending answer: declined after the reset, never said
    let late!: (v: unknown) => void;
    app.answer = new Promise((r) => (late = r));
    click(doc, 'virgo');
    resetLinkStatus();
    late({ isError: true });
    await settle();
    expect(statusText(doc)).to.equal('');
    // a message shown: removed, the App's own text kept
    app.answer = 'declined';
    click(doc, 'virgo');
    await waitUntil(() => /Its address/.test(region.textContent!), 'no message');
    region.append(doc.createTextNode('Record B.'));
    resetLinkStatus();
    expect(region.textContent).to.equal('Record B.');
    // a message queued (the 50 ms announcement delay): never lands
    app.caps = {};
    click(doc, 'virgo');
    resetLinkStatus();
    await settle();
    expect(region.textContent).to.equal('Record B.');
    // links afterwards: as usual
    app.caps = { openLinks: {}, downloadFile: {} };
    click(doc, 'png');
    await waitUntil(() => /couldn't be saved/.test(region.textContent!), 'no message after reset');
    disconnect();
    resetLinkStatus(); // nothing to do after disconnect
    disconnect();
  });

  it('resetLinkStatus() drops a pending answer before onLinkRefused, for files too', async () => {
    const { doc, connect } = await appFrame();
    const app = new FakeApp();
    const refused: LinkRefused[] = [];
    const { resetLinkStatus } = connect(app, { onLinkRefused: (info) => refused.push(info) });
    let late!: (v: unknown) => void;
    app.answer = new Promise((r) => (late = r));
    click(doc, 'ris');
    resetLinkStatus();
    late({ isError: true });
    await settle();
    expect(app.downloads.length).to.equal(1, 'the request was still sent');
    expect(refused).to.deep.equal([]);
    app.answer = 'error';
    click(doc, 'ris');
    await settle();
    expect(refused.map((r) => [r.kind, r.reason])).to.deep.equal([['download', 'failed']]);
  });

  it("resetOnToolResult: each tool result starts over, with the App's ontoolresult set before or after", async () => {
    const { doc, connect } = await appFrame();
    const app = new FakeApp();
    const rendered: string[] = [];
    app.ontoolresult = () => rendered.push('before');
    const disconnect = connect(app, { resetOnToolResult: true });
    expect(app.resultListeners.size).to.equal(1);
    let late!: (v: unknown) => void;
    app.answer = new Promise((r) => (late = r));
    click(doc, 'virgo'); // record A's link
    app.toolResult(); // record B
    late({ isError: true });
    await settle();
    expect(statusText(doc)).to.equal('');
    app.ontoolresult = () => rendered.push('after');
    app.answer = 'declined';
    click(doc, 'virgo');
    await waitUntil(() => /Its address/.test(statusText(doc)), 'no message');
    app.toolResult();
    expect(statusText(doc)).to.equal('', 'a shown message goes with its record');
    expect(rendered).to.deep.equal(['before', 'after']);
    // a second call replaces the first: one listener; disconnect removes it
    const again = connect(app, { resetOnToolResult: true });
    expect(app.resultListeners.size).to.equal(1);
    again();
    disconnect();
    expect(app.resultListeners.size).to.equal(0);
  });

  it('resetOnToolResult with an older SDK: ontoolresult chained, and kept when the App sets it later', async () => {
    const { doc, connect } = await appFrame();
    const seen: string[] = [];
    // a plain object, read by the "host" at each result
    const plain: McpAppLike & { ontoolresult?: unknown } = {
      openLink: () => Promise.resolve({ isError: true }),
      ontoolresult: (r: unknown) => seen.push(`plain before ${String(r)}`),
    };
    const deliver = (a: { ontoolresult?: unknown }, r: string) =>
      (a.ontoolresult as (r: string) => void)(r);
    let disconnect = connect(plain, { resetOnToolResult: true });
    click(doc, 'virgo');
    deliver(plain, 'B'); // before the answer is read: dropped
    await settle();
    expect(statusText(doc)).to.equal('');
    plain.ontoolresult = (r: unknown) => seen.push(`plain after ${String(r)}`);
    deliver(plain, 'C');
    disconnect();
    expect(seen).to.deep.equal(['plain before B', 'plain after C']);
    deliver(plain, 'D');
    expect(seen.at(-1)).to.equal('plain after D', "the App's latest handler is back");
    expect(Object.getOwnPropertyDescriptor(plain, 'ontoolresult')).to.have.property(
      'writable',
      true,
    );

    // an SDK whose ontoolresult is a setter on its prototype (it dispatches to what it was given)
    class OldSdk implements McpAppLike {
      #handler: ((r: unknown) => void) | undefined;
      set ontoolresult(h: unknown) {
        this.#handler = h as (r: unknown) => void;
      }
      get ontoolresult() {
        return this.#handler;
      }
      openLink() {
        return Promise.resolve({ isError: true });
      }
      send(r: string) {
        this.#handler?.(r);
      }
    }
    const old = new OldSdk();
    disconnect = connect(old, { resetOnToolResult: true });
    old.ontoolresult = (r: unknown) => seen.push(`old after ${String(r)}`); // set later
    click(doc, 'virgo');
    old.send('E');
    await settle();
    expect(statusText(doc)).to.equal('');
    expect(seen.at(-1)).to.equal('old after E');
    disconnect();
    expect(Object.getOwnPropertyDescriptor(old, 'ontoolresult')).to.equal(undefined);
    click(doc, 'virgo'); // no longer routed
    old.send('F');
    expect(seen.at(-1)).to.equal('old after F');
    // an App that wraps the handler it reads: no loop, each handler once
    const composed: McpAppLike & { ontoolresult?: unknown } = {
      openLink: () => Promise.resolve({}),
      ontoolresult: () => seen.push('first'),
    };
    disconnect = connect(composed, { resetOnToolResult: true });
    const prev = composed.ontoolresult as (r: unknown) => void;
    composed.ontoolresult = (r: unknown) => {
      prev(r);
      seen.push('second');
    };
    deliver(composed, 'G');
    expect(seen.slice(-2)).to.deep.equal(['first', 'second']);
    disconnect();

    // a getter-only handler on the prototype, and an addEventListener without 'toolresult'
    class Strict implements McpAppLike {
      get ontoolresult() {
        return undefined;
      }
      openLink() {
        return Promise.resolve({ isError: true });
      }
      addEventListener(event: string) {
        if (event !== 'hostcontextchanged') throw new Error(`no ${event}`);
      }
      removeEventListener() {}
    }
    const strict = new Strict();
    disconnect = connect(strict, { resetOnToolResult: true });
    click(doc, 'virgo');
    deliver(strict, 'H'); // chained instead
    await settle();
    expect(statusText(doc)).to.equal('');
    disconnect(); // no throw, and the rest undone
    expect(Object.getOwnPropertyDescriptor(strict, 'ontoolresult')).to.equal(undefined);
    expect(doc.documentElement.style.getPropertyValue('--uva-safe-area-top')).to.equal('');

    // not configurable: left alone, and resetLinkStatus() still there
    const fixed: McpAppLike = { openLink: () => Promise.resolve({}) };
    const theirs = () => seen.push('fixed');
    Object.defineProperty(fixed, 'ontoolresult', { value: theirs, writable: true });
    const connection = connect(fixed, { resetOnToolResult: true });
    expect(fixed.ontoolresult).to.equal(theirs);
    expect(typeof connection.resetLinkStatus).to.equal('function');
    connection();
  });

  it('a second call on the same document replaces the first', async () => {
    const { doc, connect } = await appFrame();
    const first = new FakeApp();
    const second = new FakeApp();
    connect(first);
    connect(second);
    click(doc, 'virgo');
    expect([first.links.length, second.links.length]).to.deep.equal([0, 1]);
    expect(first.handlers.size).to.equal(0);
    expect(doc.querySelectorAll('[data-uva-link-status]')).to.have.length(1);
  });

  for (const theme of ['light', 'dark'] as const) {
    it(`${theme}: the refusal message passes axe at 320px, with no sideways scroll`, async () => {
      const { doc, connect } = await appFrame();
      const app = new FakeApp();
      app.context = { theme };
      app.answer = 'declined';
      connect(app);
      // a long address wraps
      const a = doc.getElementById('virgo')!;
      a.setAttribute('href', `https://search.lib.virginia.edu/${'x'.repeat(120)}`);
      a.click();
      await waitUntil(() => statusText(doc) !== '', 'no message');
      expect(doc.documentElement.scrollWidth - doc.documentElement.clientWidth).to.equal(0);
      await expectNoAxeViolations(doc.documentElement);
    });
  }
});
