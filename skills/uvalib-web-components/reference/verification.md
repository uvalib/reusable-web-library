# Full-page verification

Before finishing, load the page in a browser (or test) and confirm:

1. Check every rendered tag with `customElements.get(tagName)`. A footerless page using `site-page.js#defer-footer` may leave `site-footer` undefined until it is needed.
2. Exactly one `<main>` in the page, including inside open shadow roots (shadow mode puts it in `site-page`'s shadow root), and exactly one skip link.
3. No `<script>`/`<link>` URL contains `/web-components/latest/` or `/cdn-v`; the URL pins `v1` or `vX.Y.Z`.
4. No console errors and no failed network requests for the component files (including `v1/uvalib-alerts.js` from the alerts CDN, unless `no-alerts` is set).
5. Accessibility, as in [reference/accessibility-testing.md](accessibility-testing.md):
   - axe-core in Playwright, with Lighthouse's rules forced on plus the WCAG 2.1/2.2 AA and best-practice tags, reports **no violations at any impact level** on every page you changed, at desktop and phone widths, after the components upgrade (and in each open state: menus, dialogs, errors);
   - Lighthouse CI scores accessibility 1 (and layout shift ≤ 0.05) on those pages;
   - a keyboard-only pass (visible focus, skip link, Escape closes, focus returns) and a screen reader spot check found no problems.
     If you cannot run one of these, say so explicitly instead of reporting the page as accessible.
6. `no-shadow-dom` appears only where the host CSS is meant to own the styling.
7. A full header shows the library main navigation (unless the site deliberately set `no-main-nav`), and the page has no second hand-built copy of it.
8. `color-scheme-switch` appears only where the user asked for dark mode and the site's own content supports it; if it is set, the page passes the axe test in both Light and Dark.
9. A sub-site's name is `site-name` on `<site-page>`, not a hand-built title bar; buttons and search boxes in the content use the `.uvalib-button` / `.uvalib-input` / `.uvalib-search-form` classes, toggles carry `aria-pressed`, and every field has a label.
10. With analytics: no hand-written listener duplicates what the components already report, host-page tracking uses `data-uvalib-track`, and no event name holds a title, URL, search text or personal data.
11. The page has the Library favicon (the `<link rel="icon">` tag to `…/v1/icons/favicon.ico` with `sizes="16x16 32x32 48x48"`, or `<site-page favicon>`) or the site's own, no request for `/favicon.ico` fails, and no hand-made Library icon was added.
