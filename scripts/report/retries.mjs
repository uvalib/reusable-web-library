// Lists the tests that passed only on a retry (UVALIB_TEST_RETRIES, set by the release and
// nightly workflows), from reports/node.json and reports/browser.json, so a flaky test is seen
// rather than hidden by its retry. Prints the list; on GitHub Actions also writes it to the job's
// step summary and adds a warning annotation for each test, shown on the run's page. Exits 0:
// a test that failed every attempt has already failed the test step.
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (name) => {
  const file = join('reports', name);
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).tests : null;
};
const node = read('node.json');
const browser = read('browser.json');
const retried = [
  ...(node ?? []).filter((t) => t.retried).map((t) => ({ ...t, where: 'node' })),
  ...(browser ?? [])
    .filter((t) => t.retried)
    .map((t) => ({ ...t, where: [t.browser, t.group].filter(Boolean).join(', ') || 'browser' })),
];

const line = (t) => `${t.file} (${t.where}): ${t.name} (passed on retry ${t.retried})`;
const missing = [!node && 'node.json', !browser && 'browser.json'].filter(Boolean);
if (retried.length) {
  console.log(`${retried.length} test(s) passed only on a retry (flaky):`);
  for (const t of retried) console.log(`  ${line(t)}`);
} else console.log('No test needed a retry.');
if (missing.length) console.log(`(Not found: reports/${missing.join(', reports/')}.)`);

if (process.env.GITHUB_ACTIONS) {
  const esc = (s) => String(s).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
  for (const t of retried)
    console.log(
      `::warning file=${esc(t.file)},title=Flaky test (passed on retry)::${esc(line(t))}`,
    );
  const summary = process.env.GITHUB_STEP_SUMMARY;
  if (summary) {
    const cell = (s) => String(s).replace(/\|/g, '\\|');
    const md = retried.length
      ? [
          `### ${retried.length} test(s) passed only on a retry`,
          '',
          'Flaky: each failed once and passed when run again. Fix or report them.',
          '',
          '| File | Where | Test | Retries |',
          '| --- | --- | --- | --- |',
          ...retried.map(
            (t) => `| ${cell(t.file)} | ${cell(t.where)} | ${cell(t.name)} | ${t.retried} |`,
          ),
        ]
      : ['### No test needed a retry'];
    if (missing.length) md.push('', `Not found: reports/${missing.join(', reports/')}.`);
    appendFileSync(summary, `${md.join('\n')}\n`);
  }
}
