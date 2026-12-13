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

const list = (v: string | string[] | undefined): string[] =>
  v === undefined ? [] : Array.isArray(v) ? v : [v];

/**
 * axe at least as strict as Lighthouse: the WCAG 2.0/2.1/2.2 A and AA and best-practice tags
 * plus every rule Lighthouse turns on (`LIGHTHOUSE_RULES`), after `waitForUpgrade`. Returns
 * axe's results; fail on every impact level, minor included:
 * `expect(formatViolations((await strictAxe(page)).violations)).toEqual([])`.
 * For an MCP App in a test host's iframe: `strictAxe(page, { frame: 'iframe' })` audits the
 * frame only (a plain run also reports the host page's markup and compares landmarks across both
 * documents). Inside a frame axe does not run `html-has-lang` or `document-title`.
 */
export async function strictAxe(
  page: TestPage,
  { include, exclude, AxeBuilder, frame, upgrade }: StrictAxeOptions = {},
): Promise<{ violations: AxeViolation[] }> {
  if (upgrade !== false) await waitForUpgrade(page, frame ? { frame, ...upgrade } : upgrade);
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
