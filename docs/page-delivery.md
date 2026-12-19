# Page delivery and performance

Reassessed against main at `78056fd` (package version 1.31.0). Use `pnpm build`, then `node scripts/bundle-sizes.mjs` for all current sizes. The Node suite checks [page budgets](../test/scenario-budgets.json) alongside the existing [entry and lazy-chunk limits](../test/size-budgets.json). Each scenario sums level-9 gzip bytes per unique file and counts requests on a cold cache. These totals exclude data, fonts, external services and HTTP overhead.

## Footer loading (#128)

Normal `site-page.js` starts registering the footer at module evaluation, even with no page mounted. Existing users can continue to wait for `customElements.whenDefined('site-footer')`. On a tool page that uses native modules and has no standalone footer, opt in as the playground does.

```html
<link rel="stylesheet" href="./cdn/base.css" />
<script type="module" src="./cdn/site-page.js#defer-footer"></script>
<site-page no-footer>…</site-page>
```

Use one registration entry per document. The browser exposes the fragment through `import.meta.url` while fetching the same file with the same integrity hash. Bundlers may remove fragments or rewrite module URLs. Use the ordinary entry with a bundler. To use a standalone footer independently, import `site-footer.js` directly.

The opt-in entry starts the import on the first update of a page needing a footer, including when `no-footer` is removed. The hidden element and its original pre-footer content stay in place. Print still hides the footer unless chrome is requested and the footer is enabled. The page remains usable if the import fails. A failed module load is logged once and requires a reload to retry.

| Page with default alerts | Files | Gzip bytes |
| --- | ---: | ---: |
| Ordinary entry with or without `no-footer` | 18 | 55,312 |
| Opt-in with `no-footer` | 17 | 48,614 |
| Opt-in after showing the footer | 18 | 55,312 |

On main, the footer added 6,841 bytes to the original 42,235-byte static graph. After compaction it adds 6,698 bytes. [Browser tests](../test/page-delivery.test.mjs) compare observed module URLs with the budget graphs in both DOM modes.

## Production output (#126 and #129)

Run `node scripts/benchmark-cdn.mjs` with the lockfile dependencies. It builds identical sources twice in a temporary directory with Vite's production library settings, source maps and legal comments. Only compact code generation changes. The shared row counts files used by at least two of the three static entries and is already included in the combination.

| Scenario | Files | Formatted gzip bytes | Compact gzip bytes |
| --- | ---: | ---: | ---: |
| Static page | 12 | 42,511 | 39,700 |
| Static page, card and copy | 21 | 56,071 | 52,101 |
| Shared subset | 3 | 10,720 | 9,566 |
| Default page with alerts and footer | 18 | 59,196 | 55,312 |
| Default page, card and copy | 24 | 71,156 | 66,393 |
| Slides before the optional stage | 4 | 29,552 | 27,484 |

Compact output saves 3,970 gzip bytes (7.1%) on the static combination. Vite emits dependency notices and maps during the build. The manifest runs last to hash the final files. The tests verify SHA-384 hashes, transitive imports including backtick literals, a diagnostic mapped to its TypeScript line, Lit and three.js license markers, browser registration and tree shaking through the separate npm entry.

## Early CSS and the cascade (#127)

Keep linking `base.css` before first paint. The early sheet includes controls and role defaults. The global sheet installed by `site-page` adds accessibility rules and comes after document styles. A matching URL, version or even identical rule text cannot establish that those rules have the same effect in both positions.

Run `node --test test/page-delivery.test.mjs` after building. The Chromium fixture uses a heading and paragraph, a host reset after the early link, no alerts or footer, and blocked external services. It compares top-level CSSOM text and measures the median of 25 synchronous parses of the matching rules. The shift column sums layout-shift entries without recent input during the short upgrade window. Timings and shifts are diagnostics, sensitive to the fixture and browser.

| Mode | Matching / adopted rules | Unique linked rules | Median parse | Shift with early CSS | Shift without link |
| --- | ---: | ---: | ---: | ---: | ---: |
| Shadow | 148 / 153 | 281 | 0.3 ms | 0.0148 | 0.0167 |
| Light | 148 / 153 | 281 | 0.3 ms | 0.0148 | 0.0167 |

Removing just the matching rules in the test changed the computed body margin from 0 to 19 px in both modes. The host reset won. Keep the existing once-per-document installation. The tests also exercise delayed, mismatched and offline CSS, the legacy `site-style` modes and the explicit `no-global-styles` opt-out. Hosts choosing that opt-out take responsibility for page styles, tokens, fonts and accessibility rules.

See [package measurements](package-sizes.md) and [Lit update profiles](lit-updates.md) for the other audit results.
