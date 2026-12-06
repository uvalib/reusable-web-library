// Engine and platform checks with no side effects (engine.ts patches WebKit when imported).
const ua = navigator.userAgent;

/** Playwright's WebKit (Safari's engine). */
export const isWebKitEngine =
  /AppleWebKit/.test(ua) && !/\b(Chrome|Chromium|HeadlessChrome)\//.test(ua);

/** Playwright's engine on Linux (CI), whose fonts and system colours differ from macOS's. */
// navigator.platform, not the user agent: Playwright's WebKit reports a Mac user agent on Linux.
export const isLinux = /^Linux/.test(navigator.platform) && !/\bAndroid\b/.test(ua);

/**
 * Whether the emulated forced-colours palette is a contrast theme: its Highlight and
 * HighlightText at 4.5:1 or more. Playwright's Firefox, and WebKit on Linux, keep the desktop's
 * selection colours (white on #3399ff, 2.9:1; white on #3484e4, 3.8:1), which no contrast theme
 * uses, so a test of contrast in forced colours checks only that those system colours are used.
 * Call it with forced colours active.
 */
export function forcedHighlightIsContrastTheme(doc: Document = document): boolean {
  const win = doc.defaultView!;
  const rgb = (c: string) => {
    const probe = doc.body.appendChild(doc.createElement('span'));
    probe.style.color = c;
    const m = win
      .getComputedStyle(probe)
      .color.match(/[\d.]+/g)!
      .map(Number);
    probe.remove();
    return m.slice(0, 3);
  };
  const lum = (c: string) => {
    const [r, g, b] = rgb(c).map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [a, b] = [lum('Highlight'), lum('HighlightText')];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) >= 4.5;
}

/** Playwright's Chromium. */
export const isChromium = /\b(Chrome|Chromium|HeadlessChrome)\//.test(ua);
