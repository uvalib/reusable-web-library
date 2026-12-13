/**
 * `@uvalib/web-components/testing`: the accessibility and analytics test setup every library
 * site needs, for Playwright (npm only; not in the CDN build). Nothing here imports Playwright:
 * each helper takes your test's `page`. `strictAxe` needs `@axe-core/playwright` (an optional
 * peer dependency), loaded only when it runs.
 */
import { LIGHTHOUSE_RULES, STRICT_AXE_TAGS } from './lighthouse-rules.js';

export { LIGHTHOUSE_RULES, STRICT_AXE_TAGS };

/** The parts of a Playwright `Route` these helpers use. */
export interface TestRoute {
  request(): { url(): string };
  fulfill(response: { status?: number; contentType?: string; body?: string }): Promise<void>;
}

/** The parts of a Playwright `Frame` the upgrade wait uses (a Playwright `Frame` is one). */
export interface TestFrame {
  evaluate<R, A>(fn: (arg: A) => R | Promise<R>, arg: A): Promise<R>;
  waitForFunction<A>(
    fn: (arg: A) => unknown,
    arg: A,
    options?: { timeout?: number },
  ): Promise<unknown>;
}

/** The parts of a Playwright `Page` these helpers use (a Playwright `Page` is one). */
export interface TestPage extends TestFrame {
  route(url: (url: URL) => boolean, handler: (route: TestRoute) => unknown): Promise<unknown>;
  addInitScript(script: { content: string }): Promise<unknown>;
  /** Used only to find a frame by selector (`frame: 'iframe'`). */
  waitForSelector?(
    selector: string,
    options?: { timeout?: number },
  ): Promise<{ contentFrame(): Promise<TestFrame | null> } | null>;
}

/** One axe violation, as `@axe-core/playwright` reports it (the fields used here). */
export interface AxeViolation {
  id: string;
  impact?: string | null;
  help?: string;
  nodes: { target: unknown[] }[];
}

/** An `@axe-core/playwright` `AxeBuilder` (the methods used here). */
export interface AxeBuilderLike {
  options(options: object): AxeBuilderLike;
  /** A selector, or a frame path (`['iframe', 'main']`: `main` inside that frame). */
  include(selector: string | string[]): AxeBuilderLike;
  exclude(selector: string | string[]): AxeBuilderLike;
  analyze(): Promise<{ violations: AxeViolation[] }>;
}

/** The `AxeBuilder` class. */
export type AxeBuilderClass = new (options: { page: never }) => AxeBuilderLike;

export interface WaitForUpgradeOptions {
  /**
   * The elements to wait for. Default `site-page`; inside a `frame`, every custom element in
   * it (a name with a hyphen, in its document and open shadow roots).
   */
  selector?: string;
  /** Milliseconds before giving up (Playwright's default otherwise). */
  timeout?: number;
  /**
   * Wait inside this frame instead of the page (an MCP App in its iframe): a CSS selector for the
   * `<iframe>` in the page (found with `page.waitForSelector`, Playwright's), or a Playwright
   * `Frame`. In a frame the wait also lasts until its document has loaded and at least one
   * matching element is there, since the App may still be starting.
   */
  frame?: string | TestFrame;
}

/** Elements matching `sel` (`null`: every custom element, open shadow roots included). Runs in the page. */
function pending(arg: { sel: string | null; atLeastOne: boolean }): boolean {
  const XHTML = 'http://www.w3.org/1999/xhtml'; // inline: the function runs in the page
  const found: Element[] = [];
  const walk = (root: Document | ShadowRoot) => {
    for (const el of root.querySelectorAll(arg.sel ?? '*')) {
      if (arg.sel !== null || (el.localName.includes('-') && el.namespaceURI === XHTML))
        found.push(el);
      if (arg.sel === null && el.shadowRoot) walk(el.shadowRoot);
    }
  };
  if (arg.atLeastOne && document.readyState !== 'complete') return false;
  walk(document);
  if (arg.atLeastOne && !found.length) return false;
  return found.every((el) => !!customElements.get(el.localName));
}

/** Wait for every matching element's `updateComplete`. Runs in the page. */
function rendered(arg: { sel: string | null }): Promise<undefined> {
  const XHTML = 'http://www.w3.org/1999/xhtml'; // inline: the function runs in the page
  const found: Element[] = [];
  const walk = (root: Document | ShadowRoot) => {
    for (const el of root.querySelectorAll(arg.sel ?? '*')) {
      if (arg.sel !== null || (el.localName.includes('-') && el.namespaceURI === XHTML))
        found.push(el);
      if (arg.sel === null && el.shadowRoot) walk(el.shadowRoot);
    }
  };
  walk(document);
  return Promise.all(
    found.map((el) => (el as Element & { updateComplete?: Promise<unknown> }).updateComplete),
  ).then(() => undefined);
}

/** The names of the custom elements still undefined. Runs in the page. */
function undefinedNames(arg: { sel: string | null }): string[] {
  const XHTML = 'http://www.w3.org/1999/xhtml'; // inline: the function runs in the page
  const names = new Set<string>();
  const walk = (root: Document | ShadowRoot) => {
    for (const el of root.querySelectorAll(arg.sel ?? '*')) {
      const custom = el.localName.includes('-') && el.namespaceURI === XHTML;
      if ((arg.sel !== null || custom) && !customElements.get(el.localName))
        names.add(el.localName);
      if (arg.sel === null && el.shadowRoot) walk(el.shadowRoot);
    }
  };
  walk(document);
  return [...names];
}

async function frameOf(page: TestPage, frame: string | TestFrame, timeout?: number) {
  if (typeof frame !== 'string') return frame;
  if (!page.waitForSelector)
    throw new Error(
      `waitForUpgrade: finding the frame "${frame}" needs a Playwright Page (waitForSelector); pass its Frame instead`,
    );
  const handle = await page.waitForSelector(frame, timeout === undefined ? {} : { timeout });
  const found = await handle?.contentFrame();
  if (!found) throw new Error(`waitForUpgrade: "${frame}" is not a frame`);
  return found;
}

/**
 * Wait until every element matching `selector` (default `site-page`) is defined and has
 * rendered (`updateComplete`), so tests see the upgraded page, not the markup before the
 * components render. Returns at once when none is on the page. With `frame`, it waits inside
 * that iframe instead (by default for every custom element in it, at least one).
 */
export async function waitForUpgrade(
  page: TestPage,
  { selector, timeout, frame }: WaitForUpgradeOptions = {},
): Promise<void> {
  const target = frame === undefined ? page : await frameOf(page, frame, timeout);
  // The page keeps its old default; a frame waits for its App's custom elements.
  const sel = selector ?? (frame === undefined ? 'site-page' : null);
  if (frame === undefined) {
    await target.waitForFunction(
      (s: string) =>
        [...document.querySelectorAll(s)].every((el) => !!customElements.get(el.localName)),
      sel!,
      timeout === undefined ? {} : { timeout },
    );
    await target.evaluate(
      (s: string) =>
        Promise.all(
          [...document.querySelectorAll(s)].map(
            (el) => (el as Element & { updateComplete?: Promise<unknown> }).updateComplete,
          ),
        ).then(() => undefined),
      sel!,
    );
    return;
  }
  try {
    await target.waitForFunction(
      pending,
      { sel, atLeastOne: true },
      timeout === undefined ? {} : { timeout },
    );
  } catch (err) {
    const names = await target.evaluate(undefinedNames, { sel }).catch(() => []);
    throw new Error(
      `waitForUpgrade: the frame's ${sel ?? 'custom elements'} did not upgrade` +
        (names.length ? ` (not defined: ${names.join(', ')})` : ' (none found)'),
      { cause: err },
    );
  }
  await target.evaluate(rendered, { sel });
}

export interface StrictAxeOptions {
  /** Audit only these selectors (page-level rules then do not run). */
  include?: string | string[];
  /**
   * Leave these out: third-party widgets you cannot change. Exclude the smallest selector,
   * say why, and never the library's own elements.
   */
  exclude?: string | string[];
  /** The `AxeBuilder` class, when you import `@axe-core/playwright` yourself. */
  AxeBuilder?: AxeBuilderClass;
  /**
   * Audit inside this iframe only (an MCP App in its host's frame): a CSS selector for the
   * `<iframe>`. `include` and `exclude` then name elements inside the frame, and the upgrade
   * wait looks inside it (for every custom element there) unless `upgrade` says otherwise.
   */
  frame?: string;
  /**
   * What `waitForUpgrade` waits for first (default `site-page`, or the frame's custom elements
   * with `frame`), or `false` for no wait.
   */
  upgrade?: WaitForUpgradeOptions | false;
  /**
   * With `frame` only: what the App's page is checked against. A transparent App (as the MCP
   * connector directory asks) shows its host's card through the frame, but axe cannot see through
   * a cross-origin frame and takes its page as white. `'host'`: the host page's computed
   * background behind the `<iframe>` (its ancestors' backgrounds, else the host's canvas in its
   * colour scheme); or any CSS colour (`'#212121'`). Painted on the frame's root element for the
   * run (an inline `!important` background colour) and taken off after, even when axe fails.
   * Where the App's root paints its own opaque background (say an opaque fallback) nothing is
   * painted; a see-through one is laid over the backdrop.
   */
  backdrop?: 'host' | (string & {});
}

const AXE_PACKAGE = '@axe-core/playwright';

async function loadAxeBuilder(): Promise<AxeBuilderClass> {
  let mod: Record<string, unknown>;
  try {
    // A variable specifier: the package is optional, and resolved only when strictAxe runs.
    mod = (await import(/* @vite-ignore */ AXE_PACKAGE)) as Record<string, unknown>;
  } catch (cause) {
    const code = (cause as { code?: string }).code;
    if (code !== 'ERR_MODULE_NOT_FOUND' && code !== 'MODULE_NOT_FOUND') throw cause;
    throw new Error(
      `strictAxe needs ${AXE_PACKAGE}: install it (npm i -D ${AXE_PACKAGE}), ` +
        'or pass its AxeBuilder class as { AxeBuilder }.',
      { cause },
    );
  }
  let builder = (mod.default ?? mod.AxeBuilder) as unknown;
  if (builder && typeof builder !== 'function') {
    const inner = builder as Record<string, unknown>;
    builder = inner.default ?? inner.AxeBuilder;
  }
  if (typeof builder !== 'function') throw new Error(`${AXE_PACKAGE} has no AxeBuilder export`);
  return builder as AxeBuilderClass;
}

/**
 * The host page's background behind the iframe matching `sel`: each ancestor's background,
 * composited from the nearest opaque one (else the canvas: `Canvas` in the root's colour
 * scheme), as an `rgb()` colour. Runs in the page.
 */
function hostBackdrop(sel: string): string | null {
  const frame = document.querySelector(sel);
  if (!frame) return null;
  // A computed colour as RGBA through a 1×1 canvas (any colour syntax the browser computes).
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  const rgba = (c: string): number[] => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = '#000';
    ctx.fillStyle = c;
    ctx.fillRect(0, 0, 1, 1);
    const d = ctx.getImageData(0, 0, 1, 1).data;
    return [d[0]!, d[1]!, d[2]!, d[3]! / 255];
  };
  const layers: number[][] = [];
  // The <iframe> element's own background first: it sits right behind the frame's page.
  for (let el: Element | null = frame; el; el = el.parentElement) {
    const c = rgba(getComputedStyle(el).backgroundColor);
    if (c[3]! > 0) layers.push(c);
    if (c[3]! >= 1) break;
  }
  if (!layers.length || layers[layers.length - 1]![3]! < 1) {
    // The canvas: the system colour in the root's colour scheme.
    const probe = document.createElement('span');
    probe.style.setProperty('background-color', 'Canvas');
    probe.style.setProperty('position', 'absolute');
    probe.style.setProperty('visibility', 'hidden');
    probe.style.setProperty('forced-color-adjust', 'none');
    document.documentElement.append(probe);
    layers.push([...rgba(getComputedStyle(probe).backgroundColor).slice(0, 3), 1]);
    probe.remove();
  }
  // Composite from the bottom (opaque) layer up.
  let out = layers.pop()!;
  for (let top = layers.pop(); top; top = layers.pop())
    out = [0, 1, 2].map((i) => top![i]! * top![3]! + out[i]! * (1 - top![3]!)).concat(1);
  return `rgb(${out.slice(0, 3).map(Math.round).join(' ')})`;
}

/**
 * Paint `color` on the frame's root, under the root's own background if it has a see-through
 * one; returns the inline value it had (`null`: not a colour, `false`: the root is opaque, so
 * nothing shows through and nothing is painted). Runs in the frame.
 */
function paintBackdrop(color: string): [string, string] | null | false {
  const root = document.documentElement;
  // The colour as the browser computes it (light-dark(), var(), system colours …) on a probe.
  const probe = document.createElement('span');
  probe.style.setProperty('position', 'absolute');
  probe.style.setProperty('visibility', 'hidden');
  probe.style.setProperty('forced-color-adjust', 'none');
  probe.style.setProperty('background-color', color);
  if (!color.trim() || !probe.style.getPropertyValue('background-color')) return null;
  root.append(probe);
  const resolved = getComputedStyle(probe).backgroundColor;
  probe.remove();
  const own = getComputedStyle(root).backgroundColor;
  // Both colours through a 1×1 canvas: the backdrop, then the root's own over it.
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  let paint = resolved;
  if (ctx) {
    const opaque = (c: string) => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = 'rgba(0, 0, 0, 0)';
      ctx.fillStyle = c;
      ctx.fillRect(0, 0, 1, 1);
      return ctx.getImageData(0, 0, 1, 1).data[3] === 255;
    };
    if (opaque(own)) return false;
    // A transparent root passes the body's background to the canvas: an opaque body covers it.
    const root0 = own === 'rgba(0, 0, 0, 0)' || own === 'transparent';
    const rootImage = getComputedStyle(root).backgroundImage;
    if (root0 && rootImage === 'none' && document.body) {
      if (opaque(getComputedStyle(document.body).backgroundColor)) return false;
    }
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = resolved;
    ctx.fillRect(0, 0, 1, 1);
    ctx.fillStyle = own;
    ctx.fillRect(0, 0, 1, 1);
    const d = ctx.getImageData(0, 0, 1, 1).data;
    paint = `rgb(${d[0]} ${d[1]} ${d[2]} / ${d[3]! / 255})`;
  }
  const s = root.style;
  const prev: [string, string] = [
    s.getPropertyValue('background-color'),
    s.getPropertyPriority('background-color'),
  ];
  s.setProperty('background-color', paint, 'important');
  return prev;
}

/** Put back the root's inline background colour. Runs in the frame. */
function unpaintBackdrop(prev: [string, string]): void {
  const s = document.documentElement.style;
  if (prev[0]) s.setProperty('background-color', prev[0], prev[1]);
  else s.removeProperty('background-color');
  if (!document.documentElement.getAttribute('style'))
    document.documentElement.removeAttribute('style');
}

const list = (v: string | string[] | undefined): string[] =>
  v === undefined ? [] : Array.isArray(v) ? v : [v];

/**
 * axe at least as strict as Lighthouse: the WCAG 2.0/2.1/2.2 A and AA and best-practice tags
 * plus every rule Lighthouse turns on (`LIGHTHOUSE_RULES`), after `waitForUpgrade`. Returns
 * axe's results; fail on every impact level, minor included:
 * `expect(formatViolations((await strictAxe(page)).violations)).toEqual([])`.
 * For an MCP App in a test host's iframe: `strictAxe(page, { frame: 'iframe' })` audits the
 * frame only (a plain run also reports the host page's markup and compares landmarks across both
 * documents). Inside a frame axe does not run `html-has-lang` or `document-title`. A
 * transparent App: `strictAxe(page, { frame: 'iframe', backdrop: 'host' })` checks its contrast
 * on the host page's background (or `backdrop: '#212121'`, any colour).
 */
export async function strictAxe(
  page: TestPage,
  { include, exclude, AxeBuilder, frame, upgrade, backdrop }: StrictAxeOptions = {},
): Promise<{ violations: AxeViolation[] }> {
  if (backdrop !== undefined && !frame)
    throw new Error(`strictAxe: backdrop needs frame (the App's <iframe>)`);
  if (upgrade !== false) await waitForUpgrade(page, frame ? { frame, ...upgrade } : upgrade);
  if (backdrop === undefined || !frame)
    return runAxe(page, { include, exclude, AxeBuilder, frame });
  const color = backdrop === 'host' ? await page.evaluate(hostBackdrop, frame) : backdrop;
  if (color === null)
    throw new Error(`strictAxe: no "${frame}" in the page to take the backdrop from`);
  const target = await frameOf(page, frame);
  const prev = await target.evaluate(paintBackdrop, color);
  if (prev === null) throw new Error(`strictAxe: backdrop "${color}" is not a CSS colour`);
  try {
    return await runAxe(page, { include, exclude, AxeBuilder, frame });
  } finally {
    if (prev) await target.evaluate(unpaintBackdrop, prev).catch(() => {});
  }
}

async function runAxe(
  page: TestPage,
  { include, exclude, AxeBuilder, frame }: StrictAxeOptions,
): Promise<{ violations: AxeViolation[] }> {
  const Builder = AxeBuilder ?? (await loadAxeBuilder());
  let builder = new Builder({ page: page as never }).options({
    runOnly: { type: 'tag', values: [...STRICT_AXE_TAGS] },
    rules: Object.fromEntries(LIGHTHOUSE_RULES.map((id) => [id, { enabled: true }])),
  });
  // Inside a frame, each selector is a frame path: [the iframe, the element in it].
  const inFrame = (s: string): string | string[] => (frame ? [frame, s] : s);
  const includes = list(include).map(inFrame);
  // The frame's own document, not the <iframe> element in the host page.
  if (frame && !includes.length) includes.push([frame, 'html']);
  for (const s of includes) builder = builder.include(s);
  for (const s of list(exclude)) builder = builder.exclude(inFrame(s));
  return builder.analyze();
}

/** Violations as one line each, `<impact> <rule>: <targets>`, for a readable failure. */
export function formatViolations(violations: AxeViolation[]): string[] {
  return violations.map(
    (v) =>
      `${v.impact ?? 'unknown'} ${v.id}: ${v.nodes.map((n) => (n.target as unknown[]).flat(Infinity).join(' ')).join(', ')}`,
  );
}

export interface StubMatomoOptions {
  /**
   * Give the page this Matomo site id: set as `matomo-id` on each `<site-page>` without one,
   * and as `matomoid` on each `<site-analytics>` / `<uvalib-analytics>` without one, before
   * they upgrade. Leave it out when the served page has its id already.
   */
  siteId?: number | string;
}

/** The init script `stubMatomo` adds for `siteId`. */
function siteIdScript(id: string): string {
  return `(() => {
  const id = ${JSON.stringify(id)};
  const set = () => {
    for (const el of document.querySelectorAll('site-page:not([matomo-id])'))
      el.setAttribute('matomo-id', id);
    for (const el of document.querySelectorAll(
      'site-analytics:not([matomoid]), uvalib-analytics:not([matomoid])',
    ))
      el.setAttribute('matomoid', id);
  };
  new MutationObserver(set).observe(document, { childList: true, subtree: true });
})();`;
}

/**
 * Keep Matomo off the network: any `…/matomo.js` is answered with an empty script (so
 * `window._paq` stays the queue the page built, for `matomoQueue`) and any `…/matomo.php`
 * with 204. With `siteId`, the page gets that Matomo id. Call it before `page.goto`.
 */
export async function stubMatomo(
  page: TestPage,
  { siteId }: StubMatomoOptions = {},
): Promise<void> {
  await page.route(
    (url) => /\/matomo\.(js|php)$/.test(url.pathname),
    (route) =>
      new URL(route.request().url()).pathname.endsWith('.js')
        ? route.fulfill({ status: 200, contentType: 'text/javascript', body: '' })
        : route.fulfill({ status: 204, body: '' }),
  );
  if (siteId !== undefined) await page.addInitScript({ content: siteIdScript(String(siteId)) });
}

/** One Matomo command, such as `['trackSiteSearch', 'rotunda', 'Keyword', 4]`. */
export type MatomoCommand = unknown[];

/**
 * A copy of the page's Matomo queue (`window._paq`), empty when there is none; a function in
 * it (a callback command) is `'[function]'`. With `stubMatomo` nothing replays the queue, so
 * every page view, site search and event the page sent is there, in order.
 */
export async function matomoQueue(page: TestPage): Promise<MatomoCommand[]> {
  return page.evaluate(
    (fn: string) =>
      JSON.parse(
        JSON.stringify((window as Window & { _paq?: unknown[] })._paq ?? [], (_k, v: unknown) =>
          typeof v === 'function' ? fn : v,
        ),
      ) as MatomoCommand[],
    '[function]',
  );
}

export { fakeMcpHost, MCP_APP_CSP } from './mcp-host.js';
export type {
  FakeMcpHost,
  FakeMcpHostOptions,
  FakeMcpHostState,
  FakeToolAnswer,
  HostFrame,
  HostPage,
  HostRoute,
} from './mcp-host.js';
