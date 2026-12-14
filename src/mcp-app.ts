/**
 * MCP App wiring (issues #77, #78): one call that connects an App view built with this library to
 * its host the same way every time. Its own entry (`@uvalib/web-components/mcp-app.js`), not in
 * the package root, and it imports nothing from the MCP Apps SDK: pass it the SDK's `App`.
 *
 *   import { App } from '@modelcontextprotocol/ext-apps';
 *   import { connectMcpApp } from '@uvalib/web-components/mcp-app.js';
 *
 *   const app = new App({ name: 'UVA Library: Item details', version: '1.0.0' }, {}, { autoResize: true });
 *   app.ontoolresult = (result) => render(result.structuredContent);
 *   const { disconnect } = connectMcpApp(app, { ready: app.connect(), resetOnToolResult: true });
 *
 * It follows the host's light or dark theme, puts the host's safe-area insets on `<html>` as CSS
 * variables, routes every `uvalib-navigate` (web pages to `app.openLink`, files the App holds to
 * `app.downloadFile`), says so when the host refuses either, and never lets a `javascript:` link
 * run.
 *
 * Contributed by the UVA Library MCP server team (uvalib/mcp-server: the item-details App's
 * app-shell.js, links.js and safe-area.js), ported with their tests.
 */
import { setColorScheme } from './base/color-scheme.js';
import { applyHostStyles, type HostStyles } from './base/host-styles.js';
import { listenForLinks, type NavigateDetail } from './base/navigate.js';

/** The host context fields this helper reads (the SDK's `McpUiHostContext` has more). */
export interface McpHostContext {
  theme?: 'light' | 'dark' | string;
  safeAreaInsets?: { top: number; right: number; bottom: number; left: number };
  styles?: unknown;
  [key: string]: unknown;
}

/** An `ui/download-file` request's params: `{ contents: [EmbeddedResource] }` (MCP Apps 2.0). */
export interface McpDownloadRequest {
  contents: {
    type: 'resource';
    resource: { uri: string; mimeType: string } & ({ blob: string } | { text: string });
  }[];
}

type HostResult = { isError?: boolean; [key: string]: unknown } | void | undefined;

/**
 * What this helper uses of the SDK's `App` (@modelcontextprotocol/ext-apps), described by shape so
 * the package does not depend on the SDK or its version. Every member is optional: a missing one
 * is treated as "the host cannot".
 */
export interface McpAppLike {
  openLink?(params: { url: string }): Promise<HostResult> | HostResult;
  downloadFile?(params: McpDownloadRequest): Promise<HostResult> | HostResult;
  getHostContext?(): McpHostContext | undefined;
  getHostCapabilities?(): { openLinks?: object; downloadFile?: object } | undefined;
  /** `'toolresult'` (its handler gets the tool result) is used only with `resetOnToolResult`. */
  addEventListener?(
    event: 'hostcontextchanged' | 'toolresult',
    handler: (ctx: McpHostContext) => void,
  ): void;
  removeEventListener?(
    event: 'hostcontextchanged' | 'toolresult',
    handler: (ctx: McpHostContext) => void,
  ): void;
  /** The single handler of SDKs without `addEventListener` (chained, not replaced). */
  onhostcontextchanged?: unknown;
  /** Ditto, for `resetOnToolResult` (chained, and still chained when the App sets it later). */
  ontoolresult?: unknown;
}

/**
 * What `connectMcpApp` returns: `disconnect()` itself (so `const disconnect = connectMcpApp(…)`
 * works as before), with `disconnect` and `resetLinkStatus` as properties (so `const {
 * disconnect, resetLinkStatus } = connectMcpApp(…)` works too).
 */
export interface McpAppConnection {
  /** Remove everything the helper added (the theme stays as it is). */
  (): void;
  /** The same function. */
  disconnect(): void;
  /**
   * Start over for a new view (issue #86): the outcome of every link or file still waiting for
   * the host's answer is dropped (no `onLinkRefused`, no message), and the helper's message, shown
   * or about to be, is removed (the App's own content in the status region stays). Call it when
   * the App renders a new record, or pass `resetOnToolResult: true`. Links activated afterwards
   * are handled as usual. Does nothing after `disconnect()`.
   */
  resetLinkStatus(): void;
}

/** Why a link was not opened or a file not saved. */
export interface LinkRefused {
  /** `'open'`: a web page the host would not open; `'download'`: a file it would not save. */
  kind: 'open' | 'download';
  /** The page's address (for `'open'`); `null` for a file (never its `data:` URL). */
  url: string | null;
  /** The link's `download` attribute (a file name, `''`), or `null`. */
  download: string | null;
  /**
   * `'declined'`: the host answered `isError` (the person said no, a blocked domain);
   * `'failed'`: the request threw or failed (no host, a lost connection);
   * `'unsupported'`: no host has answered yet (`ready` has not resolved), the host has no such
   * capability, or the file can't be sent (a `blob:` URL, a malformed `data:` URL, a file on the
   * frame's own origin).
   */
  reason: 'declined' | 'failed' | 'unsupported';
}

export interface ConnectMcpAppOptions {
  /** Gets the safe-area variables; default `document.documentElement`. Its document is the App's. */
  root?: HTMLElement;
  /**
   * The SDK's `app.connect()` promise: when it resolves, the host's first context (theme, insets)
   * is applied, and links go to the host from then on (before, they are refused: no host has
   * answered). Without it, the context is read at once (call the helper after `await
   * app.connect()`), and only changes are followed.
   */
  ready?: PromiseLike<unknown>;
  /** Called with each refusal. With it, the built-in message is not shown. */
  onLinkRefused?: (info: LinkRefused) => void;
  /**
   * Where the built-in message goes: an element (given `role="status"` and `aria-atomic="true"` if
   * it has no role), `null` for no message, or by default the document's
   * `[data-uva-link-status]`, else a `<div role="status">` added at the end of `<body>`.
   */
  status?: Element | null;
  /** Called with the whole host context, at first and on each change (after the theme is set). */
  onHostContext?: (ctx: McpHostContext) => void;
  /**
   * The host's styles, by `applyHostStyles` (base.js) with the host context's `styles`, at first
   * and whenever the host's theme or styles change: `true` takes the host's neutral colours where
   * they meet WCAG AA; `'check-only'` keeps UVA's colours (`{ colors: false }`). Either way, with
   * `<html data-uva-transparent>` the page paints no background in each scheme where UVA's colours
   * meet WCAG AA on the host's. Default: neither (the UVA look). `disconnect()` undoes it.
   */
  hostStyles?: boolean | 'check-only';
  /**
   * `resetLinkStatus()` whenever the host delivers a tool result (`ui/notifications/tool-result`),
   * for an App that renders each result as a new view: a refusal of the last view's link then never
   * shows under the new one (issue #86). An App whose render is asynchronous (or that renders a
   * record fetched with `callServerTool`) calls `resetLinkStatus()` when the new view is shown. With the SDK's `addEventListener('toolresult')` (it runs
   * after the App's `ontoolresult`, whenever that is set); else the SDK's `ontoolresult` is
   * chained, the reset first, and stays chained when the App sets it later. Default `false`.
   */
  resetOnToolResult?: boolean;
}

/** A `data:` URL's content: `{ mimeType, blob }` (base64) or `{ mimeType, text }` (UTF-8 text). */
export type DataUrlContent =
  { mimeType: string; blob: string } | { mimeType: string; text: string };

const HTTP = /^https?:$/;
const SIDES = ['top', 'right', 'bottom', 'left'] as const;

/** Bytes from a string of Latin-1 code units, and back to base64. */
const toBase64 = (bytes: Uint8Array): string => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000)
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};

/** Percent-decoding to bytes (the URL standard's: a `%` not followed by two hex digits stays). */
function percentDecode(input: string): Uint8Array {
  const utf8 = new TextEncoder().encode(input);
  const out: number[] = [];
  const hex = (b: number) =>
    b >= 0x30 && b <= 0x39
      ? b - 0x30
      : b >= 0x41 && b <= 0x46
        ? b - 0x37
        : b >= 0x61 && b <= 0x66
          ? b - 0x57
          : -1;
  for (let i = 0; i < utf8.length; i++) {
    const b = utf8[i];
    if (b === 0x25 && i + 2 < utf8.length) {
      const hi = hex(utf8[i + 1]);
      const lo = hex(utf8[i + 2]);
      if (hi >= 0 && lo >= 0) {
        out.push(hi * 16 + lo);
        i += 2;
        continue;
      }
    }
    out.push(b);
  }
  return Uint8Array.from(out);
}

/** Forgiving base64 (the HTML standard's), canonical and padded; `null` when it is not base64. */
function canonicalBase64(bytes: Uint8Array): string | null {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  s = s.replace(/[\t\n\f\r ]/g, '');
  if (s.length % 4 === 0) s = s.replace(/={1,2}$/, '');
  if (s.length % 4 === 1 || /[^A-Za-z0-9+/]/.test(s)) return null;
  try {
    return btoa(atob(s));
  } catch {
    return null;
  }
}

/**
 * A `data:` URL's content (issue #78), as the fetch standard reads one: `data:[type][;param=…]*
 * [;base64],data`, parameters (`charset=utf-8`) allowed. Base64 gives `{ mimeType, blob }`
 * (default `application/octet-stream`), canonical; percent-encoded text gives `{ mimeType, text }`
 * (default `text/plain`) when it is UTF-8 (or ASCII) text, else its bytes as a `blob`. `mimeType`
 * is the type without its parameters. `null` for anything else, or base64 that is not.
 */
export function parseDataUrl(href: string | null | undefined): DataUrlContent | null {
  // The fragment is not part of the data (the URL standard).
  const match = /^\s*data:([^,]*),([^#]*)/is.exec(href ?? '');
  if (!match) return null;
  const params = match[1].split(';').map((p) => p.trim());
  const type = params.shift()!.toLowerCase();
  const base64 = params.length > 0 && params.at(-1)!.toLowerCase() === 'base64';
  if (base64) params.pop();
  const charset = params
    .map((p) => /^charset=(.*)$/i.exec(p)?.[1].replace(/^"|"$/g, '').toLowerCase())
    .find((c) => c !== undefined);
  const valid = /^[\w!#$&^.+-]+\/[\w!#$&^.+-]+$/.test(type);
  const bytes = percentDecode(match[2]);
  if (base64) {
    const blob = canonicalBase64(bytes);
    return blob === null ? null : { mimeType: valid ? type : 'application/octet-stream', blob };
  }
  const mimeType = valid ? type : 'text/plain';
  if (!charset || ['utf-8', 'utf8', 'us-ascii', 'ascii'].includes(charset)) {
    try {
      return {
        mimeType,
        text: new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes),
      };
    } catch {
      /* not UTF-8: keep the bytes */
    }
  }
  return { mimeType, blob: toBase64(bytes) };
}

/**
 * A download's file name for its `file:///` URI: the `download` attribute without any folder part,
 * control characters dropped, and `download` when nothing (or only `.` or `..`) is left.
 */
export function downloadName(download: string | null | undefined): string {
  const name = (
    String(download ?? '')
      .split(/[\\/]/)
      .pop() ?? ''
  )
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim();
  return !name || name === '.' || name === '..' ? 'download' : name;
}

/**
 * The `app.downloadFile` params for a file the App holds as a `data:` URL (issue #78): `{ contents:
 * [{ type: 'resource', resource: { uri: 'file:///<name>', mimeType, blob | text } }] }`, the MCP
 * Apps request (ext-apps 2.0's `McpUiDownloadFileRequest`). `null` when `href` is not a `data:` URL
 * this can read.
 */
export function downloadRequest(
  href: string | null | undefined,
  download: string | null | undefined,
): McpDownloadRequest | null {
  const data = parseDataUrl(href);
  if (!data) return null;
  const uri = `file:///${encodeURIComponent(downloadName(download))}`;
  return { contents: [{ type: 'resource', resource: { uri, ...data } }] };
}

/** Where a `uvalib-navigate` goes. */
export type LinkRoute =
  | { kind: 'open'; url: string }
  | { kind: 'download'; params: McpDownloadRequest }
  | { kind: 'refuse-download' }
  | { kind: 'ignore' };

/**
 * Where a `uvalib-navigate` goes (`detail` is the event's): a file the App holds (`download` set,
 * a `data:` URL) to `app.downloadFile`; an http(s) page (a `target="_blank"` link, a file on a
 * server) to `app.openLink`, unless it is on the frame's own origin (`frameOrigin`, the frame URL's
 * `location.origin`: a sandbox address that means nothing to the person) or carries a user name or
 * password; any other download can't be sent (`refuse-download`); anything else (`mailto:`, `tel:`)
 * is left (`ignore`).
 */
export function routeLink(
  detail: Pick<NavigateDetail, 'href' | 'download'> | null | undefined,
  frameOrigin: string | null | undefined = globalThis.location?.origin,
): LinkRoute {
  const href = detail?.href ?? '';
  const download = detail?.download ?? null;
  const isDownload = download !== null;
  if (isDownload) {
    const params = downloadRequest(href, download);
    if (params) return { kind: 'download', params };
  }
  let url: URL | null = null;
  try {
    url = new URL(href);
  } catch {
    /* not absolute */
  }
  const web =
    url !== null &&
    HTTP.test(url.protocol) &&
    !url.username &&
    !url.password &&
    (!frameOrigin || frameOrigin === 'null' || url.origin !== frameOrigin);
  if (web) return { kind: 'open', url: url!.href };
  return isDownload ? { kind: 'refuse-download' } : { kind: 'ignore' };
}

/** Write the host's safe-area insets as `--uva-safe-area-*` (px; 0 when missing or not positive). */
function applySafeArea(root: HTMLElement, insets: McpHostContext['safeAreaInsets'] | null): void {
  for (const side of SIDES) {
    const value = Number(insets?.[side]);
    root.style.setProperty(
      `--uva-safe-area-${side}`,
      `${Number.isFinite(value) && value > 0 ? value : 0}px`,
    );
  }
}

/**
 * Chain `reset` before an older SDK's single `ontoolresult` handler, the App's own handler kept,
 * including one it sets later: an own accessor on `app` whose setter keeps the App's handler and
 * whose getter gives the chain (an SDK setter, if any, is given the chain once). Returns the undo;
 * a property that can't be wrapped is left alone (`resetLinkStatus()` still works).
 */
function chainToolResult(app: McpAppLike, reset: () => void): () => void {
  type Handler = (this: unknown, result: unknown) => void;
  let own = app.ontoolresult as Handler | undefined;
  const wrap = (h: () => Handler | undefined): Handler =>
    function (this: unknown, result: unknown) {
      reset();
      const handler = h();
      if (typeof handler === 'function') handler.call(this, result);
    };
  // What an SDK setter is given: the reset, then the App's handler of the moment.
  const chained = wrap(() => own);
  // What reading it gives: the reset, then the App's handler as it is now, so an App that wraps
  // what it reads (`const prev = app.ontoolresult`) never calls itself.
  let read: { h: Handler | undefined; f: Handler } | undefined;
  const get = () => {
    if (!read || read.h !== own) {
      const h = own;
      read = { h, f: wrap(() => h) };
    }
    return read.f;
  };
  const set = (v: unknown) => {
    own = v as Handler | undefined;
  };
  // The nearest descriptor: the App's own property, or the SDK's on its prototype.
  const saved = Object.getOwnPropertyDescriptor(app, 'ontoolresult');
  let found = saved;
  for (
    let o = Object.getPrototypeOf(app) as object | null;
    o && !found;
    o = Object.getPrototypeOf(o)
  )
    found = Object.getOwnPropertyDescriptor(o, 'ontoolresult');
  const setter = found?.set;
  try {
    Object.defineProperty(app, 'ontoolresult', { get, set, configurable: true, enumerable: true });
  } catch {
    return () => {}; // frozen, or not configurable
  }
  setter?.call(app, chained); // the SDK dispatches to what its setter was given
  return () => {
    if (Object.getOwnPropertyDescriptor(app, 'ontoolresult')?.get !== get) return; // not ours now
    delete (app as { ontoolresult?: unknown }).ontoolresult;
    try {
      if (saved)
        Object.defineProperty(
          app,
          'ontoolresult',
          'value' in saved ? { ...saved, value: own } : saved,
        );
      if (setter) setter.call(app, own);
      else if (!saved && (!found || found.writable) && own !== undefined) app.ontoolresult = own;
    } catch {
      /* a property that won't take it back: left as it is */
    }
  };
}

/** The App each document is connected to, so a second call replaces the first. */
const connected = new WeakMap<Document, McpAppConnection>();

/** Whether connectMcpApp has said that zod is not jitless (issue #88): once per page. */
let warnedEval = false;

/**
 * Warn once if zod is not jitless now (issue #88). What can be told without importing zod: zod 4
 * keeps its configuration on `globalThis.__zod_globalConfig`, and by the time an App connects the
 * SDK's `App` constructor has set `jitless` (unless the App asked for `allowUnsafeEval: true`).
 * So `jitless` still off means zod will compile validators with eval, which an App frame's CSP
 * blocks. Whether zod already tried eval while the SDK loaded, before the constructor ran (the
 * usual mistake), cannot be told here: the constructor has set `jitless` by now either way, and
 * zod keeps that first attempt's outcome to itself. `@uvalib/web-components/mcp-app/jitless.js`,
 * imported first, prevents it, and warns itself when it is imported too late.
 */
function warnIfEval(win: Window) {
  const zod = (win as unknown as { __zod_globalConfig?: { jitless?: unknown } }).__zod_globalConfig;
  if (warnedEval || !zod || typeof zod !== 'object' || zod.jitless === true) return;
  warnedEval = true;
  console.warn(
    "connectMcpApp: zod is not jitless, so it will try eval, which an MCP App frame's CSP blocks (a securitypolicyviolation). Import '@uvalib/web-components/mcp-app/jitless.js' before the MCP Apps SDK, and leave the App's allowUnsafeEval off.",
  );
}

/**
 * Connect an MCP App view to its host (issue #77). Pass the SDK's `App`; returns `disconnect()`,
 * which removes everything this added (the theme stays as it is), with `disconnect` and
 * `resetLinkStatus` as its properties (`McpAppConnection`).
 *
 * - Theme: `setColorScheme('system')` at once, then the host's `theme` (light or dark), at first and
 *   on every change.
 * - Safe area: `--uva-safe-area-top`, `-right`, `-bottom`, `-left` on `root` (px), at first and on
 *   every change. Pad your view by them.
 * - Links: puts `data-uva-embedded` on `<html>` if it is missing, and listens for `uvalib-navigate`
 *   on the window, after your own listeners on `document`: one that cancels the event first takes
 *   over. Each event is canceled (the frame stays put) and routed by `routeLink`; a refusal calls
 *   `onLinkRefused` or shows the built-in message. Only the latest link's outcome is shown, and
 *   only until the App starts over for a new view: `resetLinkStatus()`, or `resetOnToolResult`
 *   (issue #86).
 * - `javascript:` links never run (`uvalib-navigate` leaves them to the browser, and an App frame's
 *   CSP allows inline script).
 *
 * Create the `App` with `{ autoResize: true }` (the SDK's default) so the host sizes the frame to
 * the content.
 */
export function connectMcpApp(
  app: McpAppLike,
  options: ConnectMcpAppOptions = {},
): McpAppConnection {
  const root = options.root ?? document.documentElement;
  const doc = root.ownerDocument;
  const win = doc.defaultView ?? window;
  connected.get(doc)?.();
  warnIfEval(win);
  let live = true;
  const cleanups: (() => void)[] = [];

  // Theme and safe area: the system's until the host says.
  setColorScheme('system', doc);
  applySafeArea(root, null);
  cleanups.push(() => SIDES.forEach((s) => root.style.removeProperty(`--uva-safe-area-${s}`)));
  const html = doc.documentElement;
  if (!html.hasAttribute('data-uva-embedded')) {
    html.setAttribute('data-uva-embedded', '');
    cleanups.push(() => html.removeAttribute('data-uva-embedded'));
  }

  const hostStyles = (ctx: McpHostContext) => {
    if (!options.hostStyles) return;
    applyHostStyles((ctx.styles ?? undefined) as HostStyles | undefined, {
      document: doc,
      colors: options.hostStyles !== 'check-only',
    });
  };
  if (options.hostStyles) cleanups.push(() => applyHostStyles(null, { document: doc }));
  const applyContext = (ctx: McpHostContext | undefined | null) => {
    if (!live || !ctx) return;
    if ('theme' in ctx) setColorScheme(ctx.theme, doc);
    if ('safeAreaInsets' in ctx) applySafeArea(root, ctx.safeAreaInsets ?? null);
    hostStyles(ctx);
    options.onHostContext?.(ctx);
  };
  // A change carries only what changed; the SDK merges it into getHostContext() first.
  const onChange = (changed: McpHostContext) => {
    if (!live) return;
    const whole = app.getHostContext?.() ?? changed;
    if ('theme' in changed) setColorScheme(changed.theme, doc);
    if ('safeAreaInsets' in changed) applySafeArea(root, changed.safeAreaInsets ?? null);
    // The theme too: without the host's backgrounds, the shown scheme's backdrop is read.
    if ('styles' in changed || 'theme' in changed) hostStyles(whole);
    options.onHostContext?.(whole);
  };
  if (app.addEventListener && app.removeEventListener) {
    app.addEventListener('hostcontextchanged', onChange);
    cleanups.push(() => app.removeEventListener!('hostcontextchanged', onChange));
  } else {
    // An older SDK: chain the single handler, keeping the App's own.
    const previous = app.onhostcontextchanged as ((ctx: McpHostContext) => void) | undefined;
    const chained = (ctx: McpHostContext) => {
      if (typeof previous === 'function') previous(ctx);
      onChange(ctx);
    };
    app.onhostcontextchanged = chained;
    cleanups.push(() => {
      if (app.onhostcontextchanged === chained) app.onhostcontextchanged = previous;
    });
  }
  // Until `ready` resolves no host has answered: a link is refused at once rather than sent into
  // a handshake that may never finish (the SDK's request would wait for its timeout).
  let hostReady = !options.ready;
  if (options.ready) {
    Promise.resolve(options.ready).then(
      () => {
        hostReady = true;
        applyContext(app.getHostContext?.());
      },
      () => {
        /* no host answered: keep following the system theme, and refuse links */
      },
    );
  } else applyContext(app.getHostContext?.());

  // The built-in refusal message: a status region that is there before it speaks.
  let status: Element | null = null;
  const useStatus = !options.onLinkRefused && options.status !== null;
  if (useStatus) {
    status = options.status ?? doc.querySelector('[data-uva-link-status]');
    if (!status) {
      const made = doc.createElement('div');
      made.setAttribute('data-uva-link-status', '');
      status = made;
      const add = () => {
        if (live) (doc.body ?? html).append(made);
      };
      if (doc.body) add();
      else doc.addEventListener('DOMContentLoaded', add, { once: true });
      cleanups.push(() => made.remove());
    }
    if (!status.hasAttribute('role')) status.setAttribute('role', 'status');
    if (!status.hasAttribute('aria-atomic')) status.setAttribute('aria-atomic', 'true');
  }
  let shown = 0;
  let mine: Element | null = null; // the message this helper put there, if it is still there
  let timer: number | undefined;
  const clearMine = () => {
    shown++;
    win.clearTimeout(timer);
    if (mine?.parentNode === status) mine!.remove();
    mine = null;
  };
  const say = (info: LinkRefused) => {
    if (!status) return;
    const p = doc.createElement('p');
    p.className = 'uvalib-message uvalib-message--info';
    if (info.kind === 'open' && info.url) {
      p.append("The link couldn't be opened from here. Its address: ");
      const address = doc.createElement('span');
      address.style.overflowWrap = 'anywhere'; // CSSOM: allowed under a strict CSP
      address.textContent = info.url;
      p.append(address);
    } else p.append("The file couldn't be saved from here.");
    // Its last message taken out first, the new one put in on a later task: the same message twice
    // is announced twice. The App's own messages in a shared region are left alone.
    const target = status;
    clearMine();
    const at = shown;
    timer = win.setTimeout(() => {
      if (!live || at !== shown) return;
      target.replaceChildren(p);
      mine = p;
    }, 50);
  };

  // Links: the host opens pages and saves files; only the latest activation's outcome is shown.
  let activation = 0;
  const onNavigate = (event: Event) => {
    if (event.defaultPrevented) return; // the App's own listener took it
    event.preventDefault(); // the frame stays put
    const detail = (event as CustomEvent<NavigateDetail>).detail;
    const route = routeLink(detail, win.location?.origin);
    if (route.kind === 'ignore') return;
    const at = ++activation;
    if (status) clearMine();
    const kind = route.kind === 'open' ? 'open' : 'download';
    const refuse = (reason: LinkRefused['reason']) => {
      if (!live || at !== activation) return;
      const info: LinkRefused = {
        kind,
        url: route.kind === 'open' ? route.url : null,
        download: detail?.download ?? null,
        reason,
      };
      if (options.onLinkRefused) options.onLinkRefused(info);
      else say(info);
    };
    if (route.kind === 'refuse-download') return refuse('unsupported');
    const caps = app.getHostCapabilities?.();
    const method = route.kind === 'open' ? app.openLink : app.downloadFile;
    const capability = route.kind === 'open' ? 'openLinks' : 'downloadFile';
    if (!hostReady || !method || (caps && !caps[capability])) return refuse('unsupported');
    let request: Promise<HostResult> | HostResult;
    try {
      request =
        route.kind === 'open' ? app.openLink!({ url: route.url }) : app.downloadFile!(route.params);
    } catch {
      return refuse('failed');
    }
    Promise.resolve(request).then(
      (result) => {
        if (result && result.isError) refuse('declined');
      },
      () => refuse('failed'),
    );
  };
  win.addEventListener('uvalib-navigate', onNavigate);
  cleanups.push(() => win.removeEventListener('uvalib-navigate', onNavigate));

  // Start over for a new view (issue #86): pending answers are dropped, the helper's message goes.
  const resetLinkStatus = () => {
    if (!live) return;
    activation++;
    if (status) clearMine();
  };
  if (options.resetOnToolResult) {
    const onResult = () => resetLinkStatus();
    let listening = false;
    if (app.addEventListener && app.removeEventListener) {
      try {
        app.addEventListener('toolresult', onResult);
        listening = true;
        cleanups.push(() => app.removeEventListener!('toolresult', onResult));
      } catch {
        /* an App object that only knows 'hostcontextchanged': chain ontoolresult instead */
      }
    }
    if (!listening) cleanups.push(chainToolResult(app, onResult));
  }

  // javascript: links never run, however they are spelled (the parsed URL's protocol).
  const blockScript = (event: Event) => {
    for (const t of event.composedPath()) {
      const el = t as Element;
      if (el.nodeType !== 1 || (el.localName !== 'a' && el.localName !== 'area')) continue;
      const href =
        el.getAttribute('href') ?? el.getAttributeNS('http://www.w3.org/1999/xlink', 'href');
      if (href === null) return;
      try {
        if (new URL(href, el.baseURI).protocol === 'javascript:') event.preventDefault();
      } catch {
        /* not a URL: the browser goes nowhere */
      }
      return;
    }
  };
  // Checked twice: before anything else (capture), and last (the window, bubble phase), in case a
  // handler on the way changed the href.
  for (const type of ['click', 'auxclick']) {
    doc.addEventListener(type, blockScript, true);
    win.addEventListener(type, blockScript);
    cleanups.push(() => {
      doc.removeEventListener(type, blockScript, true);
      win.removeEventListener(type, blockScript);
    });
  }
  // uvalib-navigate is fired by the library's document listener: make sure it is there even in a
  // view that uses no component.
  listenForLinks(doc);

  const disconnect = (() => {
    if (!live) return;
    live = false;
    for (const undo of cleanups.reverse()) undo();
    if (connected.get(doc) === disconnect) connected.delete(doc);
  }) as McpAppConnection;
  disconnect.disconnect = disconnect;
  disconnect.resetLinkStatus = resetLinkStatus;
  connected.set(doc, disconnect);
  return disconnect;
}
