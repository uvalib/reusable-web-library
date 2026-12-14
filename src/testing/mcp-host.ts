/**
 * A fake MCP Apps host for Playwright tests (issue #76): it serves a built App (one HTML file) in a sandboxed iframe
 * (scripts only, no same-origin) under an MCP App frame's strict CSP, answers the App's `ui/initialize` with a host
 * context, sends the tool input and result after `ui/notifications/initialized`, and records what the App asks for
 * (`ui/open-link`, `ui/download-file`, `ui/update-model-context`, `ui/message`, `tools/call`, size changes). Every
 * other request is aborted and listed, so a test can assert the App loads nothing. Like the other helpers here it
 * takes your test's `page` and imports nothing from Playwright.
 *
 * The protocol is the MCP Apps extension (io.modelcontextprotocol/ui, 2026-01-26) as the official
 * `@modelcontextprotocol/ext-apps` SDK speaks it: JSON-RPC 2.0 over `postMessage` between the frame and its parent.
 */

/** A request the host page routes: Playwright's `Route` (the parts used here). */
export interface HostRoute {
  request(): { url(): string };
  fulfill(response: {
    status?: number;
    contentType?: string;
    headers?: Record<string, string>;
    body?: string;
  }): Promise<void>;
  abort(): Promise<void>;
}

/** The App's frame: Playwright's `Frame` (the parts used here). */
export interface HostFrame {
  evaluate<R, A>(fn: (arg: A) => R | Promise<R>, arg: A): Promise<R>;
  waitForFunction<A>(
    fn: (arg: A) => unknown,
    arg: A,
    options?: { timeout?: number },
  ): Promise<unknown>;
}

/** The test's page: Playwright's `Page` (the parts used here). `F` is its frame type, so `host.frame` is
 * Playwright's own `Frame` (with `locator`, `click`…) in a TypeScript test. */
export interface HostPage<F extends HostFrame = HostFrame> {
  route(url: string, handler: (route: HostRoute) => unknown): Promise<unknown>;
  goto(url: string): Promise<unknown>;
  waitForSelector(selector: string): Promise<{ contentFrame(): Promise<F | null> } | null>;
  evaluate<R, A>(fn: (arg: A) => R | Promise<R>, arg: A): Promise<R>;
  waitForFunction<A>(
    fn: (arg: A) => unknown,
    arg: A,
    options?: { timeout?: number },
  ): Promise<unknown>;
  /** When present (a Playwright `Page` has it), the CSP recorder is installed with it, before any script of the
   * App and whatever its CSP allows; else it is an inline script at the top of the App's `<head>`. */
  addInitScript?(script: { content: string }): Promise<unknown>;
}

/** What a host serves an App whose `_meta.ui.csp` allows no outside origin. */
export const MCP_APP_CSP =
  "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'";

/** A tool's answer to the App's `tools/call`: a `CallToolResult`, or `{ error }` to answer with a JSON-RPC error. */
export type FakeToolAnswer = Record<string, unknown> | { error: string };

export interface FakeMcpHostOptions {
  /** The built App: one HTML file. */
  html: string;
  /** The host's theme in its context (default `light`); the host page is painted to match (see `paint`). */
  theme?: 'light' | 'dark';
  /**
   * How the host page behind the frame is painted (issue #87), following every
   * `ui/notifications/host-context-changed` the test sends:
   * - `'theme'` (default): a fixed colour per theme, `#ffffff` in light and `#1f1f1e` in dark.
   * - `'styles'`: the colour the host tells the App about, `--color-background-<surface>` from
   *   `hostContext.styles.variables`, resolved in the current theme (`light-dark()` and `var()` of
   *   the host's other variables included); the theme's colour where the host sends none. Then
   *   `strictAxe(page, { frame: 'iframe', backdrop: 'host' })` checks a transparent App on the very
   *   colour its transparency decision used.
   */
  paint?: 'theme' | 'styles';
  /** With `paint: 'styles'`: which of the host's backgrounds the frame sits on (default `primary`). */
  surface?: 'primary' | 'secondary' | 'tertiary';
  /**
   * The host page's own `color-scheme` (issue #87): `'none'` (default) leaves it unset, so an App
   * that ignores the protocol's theme fails in dark; `'follow'` sets it from the theme the host
   * sends, and updates it on changes, as a real host page does. Where the frame's used colour scheme
   * differs from its embedder's, browsers paint an opaque canvas behind the frame (CSS Color
   * Adjustment), so a see-through App needs this to show it is see-through.
   */
  colorScheme?: 'follow' | 'none';
  /** More host context (`safeAreaInsets`, `containerDimensions`, `styles`, `locale`…), merged over the defaults. */
  hostContext?: Record<string, unknown>;
  /** The tool's arguments, sent as `ui/notifications/tool-input` after the handshake (default `{}`). */
  toolInput?: Record<string, unknown>;
  /** The tool's result (a `CallToolResult`), sent as `ui/notifications/tool-result` after the input. */
  toolResult?: Record<string, unknown>;
  /** Answers to the App's `tools/call`, by tool name; any other tool gets a JSON-RPC error. */
  tools?: Record<string, FakeToolAnswer>;
  /** How the host answers `ui/open-link` and `ui/download-file`: `false` (done), `'declined'` (`{ isError: true }`,
   * as a host does when the person declines) or `'error'` (a JSON-RPC error). Default `false`. */
  refuse?: false | 'declined' | 'error';
  /** Keep the answers to `ui/open-link` and `ui/download-file` until `host.release()` (default `false`): a person
   * still deciding, so a test can send another tool result before a link's answer arrives. */
  holdAnswers?: boolean;
  /** Keep the answers to the App's `tools/call` until `host.releaseTools()` (default `false`, issue #89): a slow
   * server, so a test can page on (or back) before an answer arrives, with no timing. */
  holdTools?: boolean;
  /** The frame's CSP (default `MCP_APP_CSP`). */
  csp?: string;
  /** The frame's `allow` attribute, e.g. `clipboard-write` (default none). */
  allow?: string;
  /** The frame's width and height in px (default 320 × 600). */
  width?: number;
  height?: number;
  /** Milliseconds before the host answers `ui/initialize` (default 0): a slow host. */
  initializeDelay?: number;
  /** The host page's and the App's addresses (default `https://host.test/` and `https://app.test/`). */
  hostUrl?: string;
  appUrl?: string;
}

/** What the App asked the host for, in order. */
export interface FakeMcpHostState {
  /** Every method the App sent (`'response'` for answers to the host's requests). */
  messages: string[];
  /** Whether the App sent `ui/notifications/initialized`. */
  initialized: boolean;
  /** The App's `appInfo` and `appCapabilities` from `ui/initialize`. */
  app: { appInfo?: unknown; appCapabilities?: unknown } | null;
  links: string[];
  /** `ui/download-file` params with the MCP Apps shape (`{ contents: [EmbeddedResource | ResourceLink] }`). */
  downloads: unknown[];
  /** `ui/download-file` params without it (answered with a JSON-RPC error). */
  badDownloads: unknown[];
  modelContext: unknown[];
  messagesToChat: unknown[];
  toolCalls: { name: string; arguments?: unknown }[];
  sizes: { width?: number; height?: number }[];
  /** Messages a real host would reject: not JSON-RPC 2.0, `initialized` before `ui/initialize`, unknown requests
   * (answered with a JSON-RPC -32601 error). A well-behaved App leaves this empty. */
  protocolErrors: string[];
}

export interface FakeMcpHost<F extends HostFrame = HostFrame> {
  /** The App's frame (Playwright's `Frame`). */
  frame: F;
  /** Outside requests the App made (each aborted): `[]` when it loads nothing. */
  requests: string[];
  /** What the App has asked for so far. */
  state(): Promise<FakeMcpHostState>;
  /** Send the App a notification, e.g. `ui/notifications/host-context-changed` with `{ theme: 'dark' }`. */
  notify(method: string, params?: unknown): Promise<void>;
  /** Wait until the App has finished the handshake. */
  ready(options?: { timeout?: number }): Promise<void>;
  /** The frame's CSP violations (`<directive> <blocked URI>`). */
  violations(): Promise<string[]>;
  /** With `holdAnswers`: answer every held `ui/open-link` and `ui/download-file` now, as `refuse` says (or as
   * `refuse` given here says); resolves with how many were answered. */
  release(refuse?: false | 'declined' | 'error'): Promise<number>;
  /** With `holdTools`: answer every held `tools/call` now, oldest first, as `tools` says, or with `answer` given here
   * (a `CallToolResult`, or `{ error }` for a JSON-RPC error); resolves with how many were answered. */
  releaseTools(answer?: FakeToolAnswer): Promise<number>;
}

const HOST_BACKGROUND = { light: '#ffffff', dark: '#1f1f1e' };

/** The host page's script: the host side of the MCP Apps protocol. Runs in the test page. */
function hostScript(config: {
  theme: string;
  paint: 'theme' | 'styles';
  surface: 'primary' | 'secondary' | 'tertiary';
  colorScheme: 'follow' | 'none';
  backgrounds: { light: string; dark: string };
  hostContext: Record<string, unknown>;
  toolInput: Record<string, unknown>;
  toolResult: Record<string, unknown> | null;
  tools: Record<string, FakeToolAnswer>;
  refuse: false | 'declined' | 'error';
  holdAnswers: boolean;
  holdTools: boolean;
  initializeDelay: number;
}): string {
  return `(() => {
  const config = ${JSON.stringify(config).replace(/</g, '\\u003c')};
  const state = { messages: [], initialized: false, app: null, links: [], downloads: [], badDownloads: [],
    modelContext: [], messagesToChat: [], toolCalls: [], sizes: [], protocolErrors: [] };
  let initializeSeen = false;
  window.__fakeMcpHost = state;
  // The host context as it stands: the first one, with each change the test sends merged in.
  const context = { theme: config.theme, ...config.hostContext };
  // Paint the host page as the context says (the theme's colour, or the host's own background
  // in its theme), and set its color-scheme with colorScheme: 'follow'.
  const paint = () => {
    const theme = context.theme === 'dark' ? 'dark' : 'light';
    if (config.colorScheme === 'follow') document.documentElement.style.colorScheme = theme;
    if (!document.body) return;
    let color = config.backgrounds[theme];
    const variables = context.styles && typeof context.styles === 'object' ? context.styles.variables : null;
    const name = '--color-background-' + config.surface;
    if (config.paint === 'styles' && variables && typeof variables[name] === 'string' && variables[name].trim()) {
      // Resolved in the theme on a hidden probe, whatever the page's own scheme; a value that is
      // no colour leaves the sentinel its parent gives it, and the theme's colour is painted.
      const SENTINEL = 'rgb(1, 2, 3)';
      const outer = document.createElement('span');
      const probe = document.createElement('span');
      for (const [k, v] of [['position', 'absolute'], ['visibility', 'hidden'], ['forced-color-adjust', 'none'], ['color', SENTINEL]])
        outer.style.setProperty(k, v);
      probe.style.colorScheme = theme;
      for (const [k, v] of Object.entries(variables))
        if (k.startsWith('--') && typeof v === 'string') probe.style.setProperty(k, v);
      probe.style.setProperty('color', 'var(' + name + ')');
      outer.append(probe);
      document.documentElement.append(outer);
      const resolved = getComputedStyle(probe).color;
      outer.remove();
      if (resolved && resolved !== SENTINEL) color = resolved;
    }
    document.body.style.setProperty('background-color', color);
  };
  paint();
  if (!document.body) document.addEventListener('DOMContentLoaded', paint);
  const frame = () => document.querySelector('iframe').contentWindow;
  const send = (msg) => frame().postMessage({ jsonrpc: '2.0', ...msg }, '*');
  window.__fakeMcpHostNotify = (method, params) => {
    if (method === 'ui/notifications/host-context-changed' && params && typeof params === 'object') {
      Object.assign(context, params);
      paint();
    }
    send(params === undefined ? { method } : { method, params });
  };
  const answerWith = (id, refuse) => {
    if (refuse === 'declined') send({ id, result: { isError: true } });
    else if (refuse === 'error') send({ id, error: { code: -32000, message: 'refused' } });
    else send({ id, result: {} });
  };
  const held = [];
  const answerRefusable = (id) => (config.holdAnswers ? held.push(id) : answerWith(id, config.refuse));
  window.__fakeMcpHostRelease = (refuse) => {
    const ids = held.splice(0);
    for (const id of ids) answerWith(id, refuse === undefined ? config.refuse : refuse);
    return ids.length;
  };
  const answerTool = (id, name, answer) => {
    if (!answer) send({ id, error: { code: -32601, message: 'no such tool in this test: ' + name } });
    else if ('error' in answer && typeof answer.error === 'string') send({ id, error: { code: -32000, message: answer.error } });
    else send({ id, result: answer });
  };
  const heldTools = [];
  window.__fakeMcpHostReleaseTools = (answer) => {
    const calls = heldTools.splice(0);
    for (const { id, name } of calls) answerTool(id, name, answer || config.tools[name]);
    return calls.length;
  };
  // the SDK's McpUiDownloadFileRequestSchema: EmbeddedResource (uri and text or blob) or ResourceLink (uri and name)
  const validDownload = (params) => {
    const contents = params && params.contents;
    return Array.isArray(contents) && contents.every((c) =>
      (c && c.type === 'resource' && c.resource && typeof c.resource.uri === 'string'
        && (typeof c.resource.blob === 'string' || typeof c.resource.text === 'string'))
      || (c && c.type === 'resource_link' && typeof c.uri === 'string' && typeof c.name === 'string'));
  };
  const protocolError = (what) => state.protocolErrors.push(what);
  window.addEventListener('message', (event) => {
    if (event.source !== frame()) return;
    const msg = event.data;
    if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0') return protocolError('not JSON-RPC 2.0');
    state.messages.push(msg.method || 'response');
    const { id, method, params } = msg;
    if (method === 'ui/initialize') {
      if (id === undefined) return protocolError('ui/initialize without an id');
      initializeSeen = true;
      state.app = { appInfo: params && params.appInfo, appCapabilities: params && params.appCapabilities };
      setTimeout(() => send({ id, result: {
        protocolVersion: '2026-01-26',
        hostInfo: { name: 'fake-mcp-host', version: '1.0.0' },
        hostCapabilities: { openLinks: {}, serverTools: {}, downloadFile: {}, updateModelContext: {}, message: {} },
        hostContext: { displayMode: 'inline',
          containerDimensions: { maxHeight: 6000, width: document.querySelector('iframe').clientWidth },
          ...context },
      } }), config.initializeDelay);
    } else if (method === 'ui/notifications/initialized') {
      if (!initializeSeen) return protocolError('ui/notifications/initialized before ui/initialize');
      state.initialized = true;
      send({ method: 'ui/notifications/tool-input', params: { arguments: config.toolInput } });
      if (config.toolResult) send({ method: 'ui/notifications/tool-result', params: config.toolResult });
    } else if (method === 'ui/open-link') {
      state.links.push(params && params.url);
      answerRefusable(id);
    } else if (method === 'ui/download-file') {
      if (!validDownload(params)) {
        state.badDownloads.push(params);
        send({ id, error: { code: -32602, message: 'ui/download-file: params.contents must be EmbeddedResource or ResourceLink items' } });
      } else {
        state.downloads.push(params);
        answerRefusable(id);
      }
    } else if (method === 'ui/update-model-context') {
      state.modelContext.push(params);
      send({ id, result: {} });
    } else if (method === 'ui/message') {
      state.messagesToChat.push(params);
      send({ id, result: {} });
    } else if (method === 'tools/call') {
      const name = params && params.name;
      state.toolCalls.push({ name, arguments: params && params.arguments });
      if (config.holdTools) heldTools.push({ id, name });
      else answerTool(id, name, config.tools[name]);
    } else if (method === 'ui/notifications/size-changed') {
      state.sizes.push(params);
    } else if (method === 'ping') {
      send({ id, result: {} });
    } else if (method === 'ui/request-display-mode') {
      send({ id, result: { mode: 'inline' } });
    } else if (id !== undefined && method) {
      // a request this host doesn't know (a typo, or a method the test doesn't cover): fail it, as a host would
      protocolError('unknown request: ' + method);
      send({ id, error: { code: -32601, message: 'Method not found: ' + method } });
    }
  });
})();`;
}

/**
 * Open `options.html` as an MCP App in a fake host on `page`: returns once the host page has loaded (the App's
 * handshake may still be running: `await host.ready()`).
 *
 * ```js
 * const host = await fakeMcpHost(page, { html, theme: 'dark', toolResult: { content: [], structuredContent: data } });
 * await host.ready();
 * await host.notify('ui/notifications/host-context-changed', { theme: 'light' });
 * expect((await host.state()).links).toEqual([]);
 * expect(host.requests).toEqual([]);
 * ```
 *
 * A transparent App on the host's own colours (issue #87): the host page is painted with the
 * background it sends, in its theme, as a real host page with its own `color-scheme`; strict axe
 * then checks the App on that colour.
 *
 * ```js
 * const styles = { variables: { '--color-background-secondary': 'light-dark(#f5f4ef, #262624)' } };
 * const host = await fakeMcpHost(page, { html, hostContext: { styles }, paint: 'styles',
 *   surface: 'secondary', colorScheme: 'follow' });
 * await host.ready();
 * const { violations } = await strictAxe(page, { frame: 'iframe', backdrop: 'host' });
 * ```
 */
export async function fakeMcpHost(
  page: HostPage,
  options: FakeMcpHostOptions,
): Promise<FakeMcpHost> {
  const {
    html,
    theme = 'light',
    paint = 'theme',
    surface = 'primary',
    colorScheme = 'none',
    hostContext = {},
    toolInput = {},
    toolResult,
    tools = {},
    refuse = false,
    holdAnswers = false,
    holdTools = false,
    csp = MCP_APP_CSP,
    allow,
    width = 320,
    height = 600,
    initializeDelay = 0,
  } = options;
  for (const [name, value, allowed] of [
    ['paint', paint, ['theme', 'styles']],
    ['surface', surface, ['primary', 'secondary', 'tertiary']],
    ['colorScheme', colorScheme, ['follow', 'none']],
  ] as const)
    if (!(allowed as readonly string[]).includes(value))
      throw new Error(`fakeMcpHost: ${name} is one of ${allowed.join(', ')}, not ${String(value)}`);
  // as the browser reports them ('https://app.test' and 'https://app.test/' are the same page)
  const hostUrl = new URL(options.hostUrl ?? 'https://host.test/').href;
  const appUrl = new URL(options.appUrl ?? 'https://app.test/').href;
  const attr = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const hostPage = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Fake MCP host</title>
<script>${hostScript({ theme, paint, surface, colorScheme, backgrounds: HOST_BACKGROUND, hostContext, toolInput, toolResult: toolResult ?? null, tools, refuse, holdAnswers, holdTools, initializeDelay })}</script></head>
<body style="margin:0;background:${HOST_BACKGROUND[theme]}"><h1 style="position:absolute;left:-9999px">Fake MCP host</h1>
<iframe title="MCP App" sandbox="allow-scripts"${allow ? ` allow="${attr(allow)}"` : ''} src="${attr(appUrl)}"
 style="width:${width}px;height:${height}px;border:0;display:block"></iframe></body></html>`;
  // Before any of the App's own scripts: record every CSP violation it meets. With addInitScript the recorder runs
  // whatever the App's CSP allows; without it, it is an inline script at the top of <head> (a CSP that blocks inline
  // scripts then leaves it out, and violations() says so rather than reporting none).
  const record =
    "window.__violations=[];document.addEventListener('securitypolicyviolation',e=>__violations.push(e.violatedDirective+' '+e.blockedURI))";
  let app = html;
  if (page.addInitScript) {
    await page.addInitScript({
      content: `if (location.href === ${JSON.stringify(appUrl)} && !window.__violations) { ${record} }`,
    });
  } else {
    const recorder = `<script>${record}</script>`;
    app = /<head(\s[^>]*)?>/i.test(html)
      ? html.replace(/<head(\s[^>]*)?>/i, (head) => head + recorder)
      : recorder + html;
  }
  const requests: string[] = [];
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (url === hostUrl)
      return route.fulfill({
        status: 200,
        contentType: 'text/html; charset=utf-8',
        body: hostPage,
      });
    if (url === appUrl)
      return route.fulfill({
        status: 200,
        contentType: 'text/html; charset=utf-8',
        headers: { 'content-security-policy': csp },
        body: app,
      });
    requests.push(url);
    return route.abort();
  });
  await page.goto(hostUrl);
  const element = await page.waitForSelector('iframe');
  const frame = element && (await element.contentFrame());
  if (!frame) throw new Error('fakeMcpHost: the App frame did not load');
  return {
    frame,
    requests,
    state: () =>
      page.evaluate(
        () =>
          JSON.parse(
            JSON.stringify(
              (window as unknown as { __fakeMcpHost: FakeMcpHostState }).__fakeMcpHost,
            ),
          ),
        null,
      ),
    notify: (method, params) =>
      page.evaluate(
        ([m, p]) =>
          (
            window as unknown as { __fakeMcpHostNotify: (m: string, p: unknown) => void }
          ).__fakeMcpHostNotify(m, p),
        [method, params] as [string, unknown],
      ),
    ready: async ({ timeout } = {}) => {
      await page.waitForFunction(
        () => (window as unknown as { __fakeMcpHost: FakeMcpHostState }).__fakeMcpHost.initialized,
        null,
        timeout === undefined ? {} : { timeout },
      );
    },
    release: (refuseNow) =>
      page.evaluate(
        (r) =>
          (
            window as unknown as {
              __fakeMcpHostRelease: (r?: false | 'declined' | 'error') => number;
            }
          ).__fakeMcpHostRelease(r ?? undefined),
        refuseNow ?? null,
      ),
    releaseTools: (answer) =>
      page.evaluate(
        (a) =>
          (
            window as unknown as { __fakeMcpHostReleaseTools: (a?: FakeToolAnswer) => number }
          ).__fakeMcpHostReleaseTools(a ?? undefined),
        answer ?? null,
      ),
    violations: async () => {
      const recorded = await frame.evaluate(
        () => (window as unknown as { __violations?: string[] }).__violations ?? null,
        null,
      );
      if (!Array.isArray(recorded))
        throw new Error(
          'fakeMcpHost: the CSP recorder did not run in the App (its CSP blocked it?)',
        );
      return recorded;
    },
  };
}
