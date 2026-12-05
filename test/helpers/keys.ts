/**
 * Tab keys that reach every focusable element in every engine.
 *
 * WebKit on macOS follows Safari's default ("Press Tab to highlight each item" off): Tab moves
 * only between text fields and pop-up menus, skipping links, buttons and radios; Option+Tab
 * reaches everything. Keyboard users turn the setting on (or use Option+Tab), so tests that walk
 * links and buttons press Option+Tab in WebKit. Chromium and Firefox keep the plain keys.
 */
const ua = navigator.userAgent;
export const isWebKit = /AppleWebKit/.test(ua) && !/Chrome|Chromium|Firefox/.test(ua);
export const TAB = isWebKit ? 'Alt+Tab' : 'Tab';
export const SHIFT_TAB = isWebKit ? 'Alt+Shift+Tab' : 'Shift+Tab';

/**
 * Blur and move the sequential focus navigation starting point to the top of the page, so the
 * next Tab reaches the first focusable element. A plain `blur()` leaves the starting point where
 * it was (WebKit even starts from a selection an earlier test made), and Tab can then leave the
 * page altogether.
 */
export function focusFromTop(): void {
  const start = document.createElement('button');
  start.style.cssText = 'position: fixed; inset: 0 auto auto 0';
  document.body.prepend(start);
  start.focus();
  start.remove();
}
