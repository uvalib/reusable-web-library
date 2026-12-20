---
name: uvalib-web-components-development
description: Develop and maintain the @uvalib/web-components library in uvalib/reusable-web-library. Use for component source changes, browser regression tests, npm and CDN entry points, bundle budgets, generated documentation, dependency upkeep, and releases.
---

# Maintain UVA Library web components

Work in the [uvalib/reusable-web-library source checkout](https://github.com/uvalib/reusable-web-library). Verify its root contains `package.json` for `@uvalib/web-components`, `src/`, `scripts/`, and `test/`. If the skill is installed elsewhere, locate the source checkout or, when the task calls for one, clone it into the workspace. Repository paths and commands below are relative to that checkout. The release reference is relative to this skill folder. For building a site with the published components, use `uvalib-web-components`.

## Change a component

- Read the component class, its registration entry, nearest tests, and playground usage before editing. Under `src/components/<tag>/` the PascalCase file exports the Lit class and the `<tag>.ts` entry calls the shared `define` from `src/base/define.ts`. Keep registration in the entry and preserve the non-registering package root in `src/index.ts`. Use `.js` specifiers for TypeScript source imports, as in the adjacent files.
- Treat attributes, properties, defaults, events and their detail, slots, parts, CSS custom properties, and import paths as public contracts. Preserve existing markup, property assignment before upgrade, and composed/bubbling event behavior where applicable. Put API documentation in the class JSDoc so it reaches the Custom Elements Manifest. For a new public tag, check `package.json` exports and side effects, `vite.config.ts` CDN entries, `src/index.ts` class and type exports when appropriate, and the playground catalog and presets under `site/src/`. Keep opt-in features such as slides on their dedicated entry.
- Use `src/base/UvalibElement.ts` and neighboring components for shadow DOM and documented light DOM support. `no-shadow-dom` and `no-style` are set before first connection. Keep light styles scoped through the existing helpers and keep `hidden` effective in both modes. For author children, preserve node identity and ordering where required, use the existing source-children patterns, and isolate each instance's queries and IDs. Test styled and unstyled siblings or nested hosts when touching style scoping.
- Reuse the existing `--uva-*` role tokens and documented theming hooks. Preserve light and opt-in dark rendering. For interactions, prefer native elements and verify keyboard activation, accessible names, semantics, visible focus, and focus restoration as applicable. Check open, expanded, loading, empty, and error states that the change affects. Include narrow and wide layouts and reduced motion when the behavior depends on them.
- Render data as text through Lit bindings. Validate untrusted navigation targets with `src/base/safe-href.ts` against the owning document's base URI. Apply the allowlist appropriate to other URL sinks and inspect existing CSP and Trusted Types coverage when changing script or markup handling. For async data, handle disconnect, stale results, and failed requests using the surrounding fetch and host-data conventions.
- Use the shared helpers in `src/base/analytics.ts` for telemetry. Preserve Do Not Track, Global Privacy Control, page and ancestor opt-outs, and the distinction between visitor actions and programmatic updates. Prefer fixed category/action names and counts or positions. Keep personal or patron data, typed text, record titles, and URLs out of new event payloads. Preserve existing opt-in search and URL-state controls when editing search components.

## Measure delivery cost

- Keep optional modules and data behind the condition that uses them and preserve existing failure and fallback behavior. See the slides stage and floorplan routing for dynamic imports and the floorplan tests for lazy-load assertions. Check the actual CDN import graph as well as the source. An eager dependency elsewhere in the graph can pull a dynamic chunk into the first load.
- After `pnpm build`, run `node scripts/bundle-sizes.mjs` and `node --test test/size-budget.test.mjs`. `test/size-budgets.json` covers manifest entries with their chunks, with separate initial and lazy budgets for entries in `SPLIT`. `test/scenario-budgets.json` limits gzip bytes and requests, counting a file shared across entries once. Add coverage for new CDN entries and explain measured changes when a budget needs adjusting. `docs/page-delivery.md` and `docs/package-sizes.md` explain the measurements.
- Assess the production dependency graph and first-load cost before adding a runtime dependency. Preserve npm and CDN behavior and any optional peer boundary. For dependency changes, use the audit commands in [the maintenance reference](reference/verification-and-release.md).

## Verify and synchronize

Use the Node version in `.nvmrc` and pnpm version in `package.json`.

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
pnpm lint
pnpm test
```

`pnpm test` builds npm and CDN artifacts, builds the test site at `/dist-site/`, and runs Node and Chromium suites. For focused browser tests after building, use `pnpm test:browser --group default --files test/uvalib-dialog.test.ts` with the relevant path. Run named time-zone groups via `--group timezone` or `--group timezone-tokyo` when changing date logic. `pnpm test:browser:all` also needs Firefox and WebKit installed.

Use Web Test Runner and Open WC fixtures for browser regressions. For relevant cases, exercise both render modes, verify the observable behavior and wait for `updateComplete` or the specific async result. Reuse keyboard helpers and the fixture routes under `test/helpers/` so tests remain independent of live services. Use `expectNoAxeViolations` for component states and `expectNoPageAxeViolations` for complete pages. For a page or delivery change, also exercise the built entry and consider `pnpm lhci` for the affected playground pages.

`pnpm build:npm` regenerates the manifest and the tracked component reference in `README.md` and `skills/uvalib-web-components/reference/components.md`. Change JSDoc at the source and review the generated diff. Update hand-written usage guides and playground presets where behavior changes. See [the maintenance reference](reference/verification-and-release.md) for distribution checks, dependency audits and the release procedure.
