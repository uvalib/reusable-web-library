import { esbuildPlugin } from '@web/dev-server-esbuild';
import { defaultReporter } from '@web/test-runner';
import { playwrightLauncher } from '@web/test-runner-playwright';
import { interceptAlerts } from './test/helpers/alerts-intercept.mjs';
import { interceptAnalytics } from './test/helpers/analytics-intercept.mjs';
import { interceptBento } from './test/helpers/bento-intercept.mjs';
import { interceptEvents } from './test/helpers/events-intercept.mjs';
import { hoursClockPlugin, interceptHours } from './test/helpers/hours-intercept.mjs';
import { interceptMainNav } from './test/helpers/main-nav-intercept.mjs';
import { interceptStatic } from './test/helpers/static-intercept.mjs';
import { pagefindFixturePlugin } from './test/helpers/pagefind-fixture.mjs';
import { progressPlugin } from './test/helpers/progress-plugin.mjs';
import { jsonReporter } from './scripts/report/wtr-reporter.mjs';

const TZ_FILES = 'test/**/*-tz.test.ts';
const NEW_YORK_TZ_FILES = [
  'test/library-hours-tz.test.ts',
  'test/events-section-tz.test.ts',
  'test/bento-box-tz.test.ts',
  'test/uvalib-time-slots-tz.test.ts',
  'test/uvalib-loan-status-tz.test.ts',
];

/**
 * A launcher (Chromium by default) whose every context routes the alerts CDN, the library-hours,
 * events and search-results (bento-box) endpoints, the main-nav test hosts, Matomo (a stub
 * matomo.js) and static.lib.virginia.edu (dark mode's logo) to
 * local fixtures, so no test reaches the network for any of them. Service workers
 * are blocked so every request, including from the playground's preview frames, goes
 * through the routes (a worker's own fetches would not).
 */
const launcher = (product, options = {}) =>
  playwrightLauncher({
    product,
    createBrowserContext: ({ browser }) =>
      // Events and bento last: their routes must be tried before hours-intercept's
      // catch-alls for LibCal and the JSON:API index.
      interceptBento(
        interceptEvents(
          interceptStatic(
            interceptAnalytics(
              interceptAlerts(
                interceptHours(
                  interceptMainNav(browser.newContext({ serviceWorkers: 'block', ...options })),
                ),
              ),
            ),
          ),
        ),
      ),
  });

/**
 * The engines to run: Chromium unless UVALIB_BROWSERS names others, comma-separated
 * (`chromium,firefox,webkit`, or `all`). `pnpm test:browser:all` runs all three; each needs
 * its Playwright build installed (`pnpm exec playwright install firefox webkit`).
 */
const ENGINES = ['chromium', 'firefox', 'webkit'];
const requested = (process.env.UVALIB_BROWSERS || 'chromium')
  .split(',')
  .map((b) => b.trim().toLowerCase())
  .filter(Boolean);
const engines = requested.includes('all') ? ENGINES : requested;
for (const e of engines) {
  if (!ENGINES.includes(e))
    throw new Error(`UVALIB_BROWSERS: unknown engine "${e}" (${ENGINES.join(', ')} or all)`);
}
const browsers = (options = {}) => engines.map((e) => launcher(e, options));

/**
 * Retries: UVALIB_TEST_RETRIES (a whole number, default 0) runs a failing test again that many
 * times. Only the release and nightly workflows set it (1), against one-off timing failures on
 * GitHub's runners; local runs and pull requests stay strict. A test that passed only on a retry
 * is still reported: RETRY_PROBE logs `[uvalib-retry] passed on retry N: <title>` from the page
 * (the default reporter prints it under the file), the JSON reporter marks the test `retried`,
 * and scripts/report/retries.mjs lists them in the job log and summary.
 */
const retries = Number.parseInt(process.env.UVALIB_TEST_RETRIES ?? '', 10) || 0;
if (retries < 0) throw new Error('UVALIB_TEST_RETRIES: a whole number of retries');
const RETRY_PROBE = `<script>(() => {
  let runner;
  // Set by the mocha framework (autorun) as it starts the run, before any test has run.
  Object.defineProperty(window, '__WTR_MOCHA_RUNNER__', {
    configurable: true,
    get: () => runner,
    set(r) {
      runner = r;
      r.on('pass', (test) => {
        const n = test.currentRetry();
        if (n > 0) console.log('[uvalib-retry] passed on retry ' + n + ': ' + test.titlePath().join(' › '));
      });
    },
  });
})();</script>`;

export default {
  nodeResolve: true,
  // The usual output, plus reports/browser.json for the test report (scripts/test-report.mjs).
  reporters: [defaultReporter(), jsonReporter()],
  filterBrowserLogs: (log) =>
    !log.args.some((a) => typeof a === 'string' && a.includes('Lit is in dev mode')),
  plugins: [
    esbuildPlugin({ ts: true, tsconfig: './tsconfig.json' }),
    hoursClockPlugin(),
    // A tiny Pagefind index, built locally at start-up and served at /pagefind-demo/.
    pagefindFixturePlugin(),
    progressPlugin(),
  ],
  // Full-page axe runs take close to mocha's 2s default when the whole suite runs in
  // parallel, which made them flaky; suites that mount whole pages still set more.
  testFramework: { config: { timeout: 5000, retries } },
  ...(retries && {
    testRunnerHtml: (testFramework) =>
      `<!DOCTYPE html><html><head></head><body>${RETRY_PROBE}<script type="module" src="${testFramework}"></script></body></html>`,
  }),
  // Each file's time limit, from its first test (web-test-runner arms it per session; the
  // default, 2 minutes, is too short on a busy machine). presets.test.ts, the longest, takes about 3 minutes in one engine; a
  // page that hangs (WebKit has, a few times) is given up on after this, and on CI rerun once
  // by scripts/rerun-hung.mjs. UVALIB_FILE_TIMEOUT (ms) overrides it, e.g. to test that path.
  testsFinishTimeout:
    Number.parseInt(process.env.UVALIB_FILE_TIMEOUT ?? '', 10) ||
    Math.max(600_000, 300_000 * engines.length),
  // Opening a test page (default 30s) and its first test reporting in (default 20s). With all
  // three engines, each time-zone group starts its own browsers while the main group's are busy,
  // and Firefox then took over 30s to open a page ("unable to create and start a test page",
  // NS_BINDING_ABORTED as the retry cancelled the first load). A hang still fails, later.
  browserStartTimeout: 120_000,
  testsStartTimeout: 60_000,
  files: ['test/**/*.test.ts', `!${TZ_FILES}`],
  browsers: browsers(),
  groups: [
    {
      // Time-zone-sensitive tests: a browser context west of UTC.
      name: 'timezone',
      files: TZ_FILES,
      browsers: browsers({ timezoneId: 'America/New_York' }),
    },
    {
      // The library-hours and events time-zone tests again, far east of UTC: dates are
      // computed in America/New_York whatever the browser's own zone.
      name: 'timezone-tokyo',
      files: NEW_YORK_TZ_FILES,
      browsers: browsers({ timezoneId: 'Asia/Tokyo' }),
    },
  ],
};
