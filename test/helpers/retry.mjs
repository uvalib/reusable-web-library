// Retries for the Node tests that drive real browsers (mcp-app*.test.mjs, testing.test.mjs):
// a failing test runs again UVALIB_TEST_RETRIES times (a whole number, default 0). Only the
// release and nightly workflows set it (1), against one-off timing failures on GitHub's runners;
// local runs and pull requests stay strict. node:test has no retries of its own (Node 24's
// --test-rerun-failures reruns a whole command from a state file, and Node 24.1 lacks it).
//
// Each file wraps its own calls, `const test = (name, ...rest) => nodeTest(name, ...rest.slice(0, -1), retrying(rest.at(-1)))`:
// node:test records a test's file from where test() is called, so the call stays in the file.
//
// Each failed attempt and each pass on a retry is a diagnostic under the test (the spec reporter
// prints it); the pass is `[uvalib-retry] passed on retry N: <name>`, which
// scripts/report/node-reporter.mjs records (`retried`) and scripts/report/retries.mjs lists.
// A test that fails every attempt fails with the last attempt's error. Cleanups registered with
// t.after() run once, after the last attempt.

export const RETRIES = Number.parseInt(process.env.UVALIB_TEST_RETRIES ?? '', 10) || 0;

/** Wraps a test function: runs it again after a failure, up to `retries` more times. */
export function retrying(fn, retries = RETRIES) {
  if (!(retries > 0) || typeof fn !== 'function') return fn;
  return async (t) => {
    for (let attempt = 0; ; attempt++) {
      try {
        await fn(t);
      } catch (err) {
        if (attempt >= retries) throw err;
        const why = String(err?.message ?? err).split('\n')[0];
        t.diagnostic(`[uvalib-retry] attempt ${attempt + 1} failed, retrying: ${why}`);
        continue;
      }
      if (attempt) t.diagnostic(`[uvalib-retry] passed on retry ${attempt}: ${t.name}`);
      return;
    }
  };
}
