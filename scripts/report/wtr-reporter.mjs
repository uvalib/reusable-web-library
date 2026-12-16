// A web-test-runner reporter that records every browser test's outcome in
// reports/browser.json, for the test report (scripts/test-report.mjs). It prints nothing;
// web-test-runner.config.mjs runs it beside the default reporter.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { relative } from 'node:path';
import { lastProgress } from '../../test/helpers/progress-plugin.mjs';

// The results file: reports/browser.json, or another for a rerun (scripts/rerun-hung.mjs).
const OUT = process.env.UVALIB_BROWSER_REPORT || 'reports/browser.json';
const MAIN = OUT === 'reports/browser.json';
/** A session web-test-runner gave up on: the page stopped answering (a hang, not a failure). */
const HUNG = /did not finish within/;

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
    start() {
      if (MAIN) rmSync('reports/hung.json', { force: true });
    },
    onTestRunFinished({ sessions }) {
      const tests = [];
      // reports/hung.json: the files whose page hung, and how many other sessions failed, for
      // scripts/rerun-hung.mjs (which reruns them only when nothing else failed).
      const hung = [];
      let otherFailures = 0;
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
        if ((session.errors ?? []).some((e) => HUNG.test(e?.message ?? ''))) {
          const last = lastProgress(session.id);
          hung.push({ file, group, browser, lastTest: last?.title ?? null });
          console.error(
            `[uvalib-hung] ${file} (${[browser, group].filter(Boolean).join(', ')}) stopped answering` +
              (last
                ? `; the last test it started: "${last.title}", ${Math.round((Date.now() - last.at) / 1000)}s ago.`
                : '; it reported no test start (add reportProgress() to the file to know which).'),
          );
        } else if (!session.passed) otherFailures++;
      }
      mkdirSync('reports', { recursive: true });
      writeFileSync(OUT, JSON.stringify({ runner: 'web-test-runner (Chromium)', tests }, null, 1));
      if (MAIN && hung.length)
        writeFileSync('reports/hung.json', JSON.stringify({ hung, otherFailures }, null, 1));
    },
  };
}
