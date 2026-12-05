// Which browser engine the tests run in (UVALIB_BROWSERS, web-test-runner.config.mjs), for the
// few places where an engine differs in a way users don't depend on.
const ua = navigator.userAgent;

/** Playwright's Firefox. */
export const isFirefox = /\bFirefox\//.test(ua);
/** Playwright's WebKit (Safari's engine). */
export const isWebKit = /AppleWebKit/.test(ua) && !/\b(Chrome|Chromium|HeadlessChrome)\//.test(ua);

/**
 * The key that moves focus to the next element of any kind. WebKit on macOS, like Safari with
 * its default settings, tabs only between text fields and pop-up menus; Option-Tab reaches
 * buttons and links too.
 */
export const TAB = isWebKit ? 'Alt+Tab' : 'Tab';
export const SHIFT_TAB = isWebKit ? 'Alt+Shift+Tab' : 'Shift+Tab';

/**
 * WebKit shares one style resolver between shadow roots that adopt the same stylesheets, and
 * re-evaluates its media queries on a viewport change only while a connected shadow root uses
 * it. Tests remove every fixture before the next test resizes, so a component created after
 * the resize laid out for the old width (`@media (max-width: 992px)` still matching at
 * 1280px). In WebKit, every distinct list of stylesheets a shadow root adopts is also adopted
 * by a hidden, always-connected shadow root, which keeps that resolver current. (Users only
 * meet this if every instance of a component is gone while the window is resized.) Imported
 * for this side effect by the tests that resize.
 */
function keepShadowMediaQueriesCurrent(): void {
  const desc = Object.getOwnPropertyDescriptor(ShadowRoot.prototype, 'adoptedStyleSheets');
  if (!desc?.set) return;
  const ids = new WeakMap<CSSStyleSheet, number>();
  const keepers = new Map<string, ShadowRoot>();
  const own = new WeakSet<ShadowRoot>();
  let next = 0;
  let box: HTMLElement | undefined;
  Object.defineProperty(ShadowRoot.prototype, 'adoptedStyleSheets', {
    ...desc,
    set(this: ShadowRoot, sheets: CSSStyleSheet[]) {
      desc.set!.call(this, sheets);
      if (own.has(this) || !sheets.length) return;
      const key = [...sheets]
        .map((s) => {
          if (!ids.has(s)) ids.set(s, ++next);
          return ids.get(s);
        })
        .join(',');
      if (keepers.has(key)) return;
      if (!box) {
        box = document.createElement('div');
        box.setAttribute('aria-hidden', 'true');
        box.style.cssText =
          'position:fixed;inset:0 auto auto 0;inline-size:0;block-size:0;overflow:hidden;pointer-events:none';
        document.documentElement.append(box);
      }
      const host = box.appendChild(document.createElement('span'));
      const root = host.attachShadow({ mode: 'open' });
      own.add(root);
      desc.set!.call(root, [...sheets]);
      root.append(document.createElement('span'));
      keepers.set(key, root);
    },
  });
}
if (isWebKit) keepShadowMediaQueriesCurrent();
