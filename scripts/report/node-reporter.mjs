// A node:test reporter that records every test's outcome in reports/node.json, for the
// test report (scripts/test-report.mjs). It prints nothing: `pnpm test:node` runs it beside
// the spec reporter.
import { mkdirSync, writeFileSync } from 'node:fs';
import { relative } from 'node:path';

/** What test/helpers/retry.mjs says under a test that passed only on a retry. */
const RETRY_NOTE = /^\[uvalib-retry\] passed on retry (\d+): (.*)$/s;

export default async function* jsonReporter(source) {
  const tests = [];
  const retried = new Map(); // "file\0name" → retries
  for await (const { type, data } of source) {
    if (type === 'test:diagnostic' && data.file) {
      const m = RETRY_NOTE.exec(data.message ?? '');
      if (m) retried.set(`${relative(process.cwd(), data.file)}\0${m[2]}`, Number(m[1]));
      continue;
    }
    if (type !== 'test:pass' && type !== 'test:fail') continue;
    if (data.details?.type === 'suite' || !data.file) continue;
    tests.push({
      file: relative(process.cwd(), data.file),
      name: data.name,
      status: data.skip || data.todo ? 'skipped' : type === 'test:pass' ? 'passed' : 'failed',
      ms: Math.round(data.details?.duration_ms ?? 0),
    });
  }
  for (const t of tests) {
    const n = retried.get(`${t.file}\0${t.name}`);
    if (n && t.status === 'passed') t.retried = n;
  }
  mkdirSync('reports', { recursive: true });
  writeFileSync('reports/node.json', JSON.stringify({ runner: 'node:test', tests }, null, 1));
}
