// A web-test-runner reporter that records every browser test's outcome in
// reports/browser.json, for the test report (scripts/test-report.mjs). It prints nothing;
// web-test-runner.config.mjs runs it beside the default reporter.
import { mkdirSync, writeFileSync } from 'node:fs';
import { relative } from 'node:path';

/** What web-test-runner.config.mjs's retry probe logs for a test that passed on a retry. */
const RETRY_LOG = /^\[uvalib-retry\] passed on retry (\d+): (.*)$/s;

/** Flattens a session's suites into [{ name: 'suite › test', … }]. */
function flatten(suite, prefix = []) {
  const path = suite.name ? [...prefix, suite.name] : prefix;
  return [
    ...(suite.tests ?? []).map((t) => ({
      name: [...path, t.name].join(' › '),
      status: t.skipped ? 'skipped' : t.passed ? 'passed' : 'failed',
      ms: Math.round(t.duration ?? 0),
    })),
    ...(suite.suites ?? []).flatMap((s) => flatten(s, path)),
  ];
}

export function jsonReporter() {
  return {
    onTestRunFinished({ sessions }) {
      const tests = [];
      for (const session of sessions) {
        const file = relative(process.cwd(), session.testFile);
        const group =
          session.group?.name && session.group.name !== 'default' ? session.group.name : '';
        const results = session.testResults ? flatten(session.testResults) : [];
        // Tests that passed only on a retry (UVALIB_TEST_RETRIES), as the page logged them.
        const retried = new Map();
        for (const args of session.logs ?? []) {
          const m = typeof args?.[0] === 'string' && RETRY_LOG.exec(args[0]);
          if (m) retried.set(m[2], Number(m[1]));
        }
        for (const r of results) if (retried.has(r.name)) r.retried = retried.get(r.name);
        // A file that failed to load has no results, only errors: count it as one failure.
        if (!results.length && !session.passed)
          results.push({ name: '(the file failed to run)', status: 'failed', ms: 0 });
        const browser = session.browser?.name ?? '';
        for (const r of results) tests.push({ file, group, browser, ...r });
      }
      mkdirSync('reports', { recursive: true });
      writeFileSync(
        'reports/browser.json',
        JSON.stringify({ runner: 'web-test-runner (Chromium)', tests }, null, 1),
      );
    },
  };
}
